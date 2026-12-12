// 剧本 / 难度 / 第四幕 的规则测试：跑法 npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDatabase } from '../js/core/data.js';
import { Run } from '../js/core/run.js';
import { Battle } from '../js/core/battle.js';
import { Rng } from '../js/core/rng.js';
import {
  emptyMeta,
  normalizeMeta,
  markScenarioCleared,
  isScenarioCleared,
  difficultyUnlocked,
} from '../js/core/meta.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) raw[name] = read(name);
const db = buildDatabase(raw);

const enc = (id) => db.encounters.find((e) => e.id === id);
const scenario = (id) => db.scenarios.find((s) => s.id === id);
const difficulty = (sid, did) => scenario(sid).difficulties.find((d) => d.id === did);

function newRun(acts, opts = {}) {
  return new Run(db, opts.seed || 7, { protagonist: 'daigo', bonds: ['rena'], acts, ...opts });
}

function newBattle(run, encounterId) {
  const b = new Battle({ run, encounter: enc(encounterId), db, rng: new Rng(20261212) });
  b.start();
  return b;
}

test('剧本数据：致以辉煌的人开放两档难度，另外两个只有名字', () => {
  const glory = scenario('glory');
  assert.ok(glory, '应有「致以辉煌的人」');
  assert.equal(glory.enabled, true);
  assert.deepEqual(glory.difficulties.map((d) => d.id), ['normal', 'hard']);
  assert.equal(difficulty('glory', 'hard').requires, 'normal', '困难要简单通关后解锁');

  for (const id of ['frontier', 'five_stars']) {
    const s = scenario(id);
    assert.ok(s, `应有剧本 ${id}`);
    assert.equal(s.enabled, false, `${s.name} 暂不开放`);
    assert.equal(s.name.length > 0, true);
  }
});

test('简单模式三幕：打完第三幕即通关', () => {
  const run = newRun(difficulty('glory', 'normal').acts);
  assert.equal(run.actCount, 3);
  assert.equal(run.act.id, 'act1');
  assert.equal(run.advanceAct(), false);
  assert.equal(run.advanceAct(), false);
  assert.equal(run.act.id, 'act3');
  assert.equal(run.act.boss, 'e3_final');
  assert.equal(run.advanceAct(), true, '第三幕之后应当通关');
  assert.equal(run.victory, true);
});

test('困难模式四幕：打完加坦杰厄还有第四幕', () => {
  const run = newRun(difficulty('glory', 'hard').acts, { difficulty: 'hard' });
  assert.equal(run.difficulty, 'hard');
  assert.equal(run.actCount, 4);
  assert.equal(run.advanceAct(), false);
  assert.equal(run.advanceAct(), false);
  assert.equal(run.advanceAct(), false, '第三幕结束不进结算，继续第四幕');
  assert.equal(run.act.id, 'act4');
  assert.equal(run.act.title, '超古代沉睡的光');
  assert.equal(run.act.boss, 'e4_final');
  assert.equal(run.victory, false);
  assert.equal(run.advanceAct(), true, '第四幕打完才通关');
});

test('第四幕遭遇：卡蜜拉/希特拉/达拉姆/佐加群/迪莫杰厄', () => {
  const act4 = db.encounters.filter((e) => e.act === 4);
  const names = act4.map((e) => e.name);
  for (const n of ['卡蜜拉·强敌', '希特拉', '达拉姆', '希特拉与达拉姆', '佐加·群']) {
    assert.ok(names.includes(n), `缺少遭遇：${n}`);
  }
  assert.ok(names.some((n) => n.includes('佐加·王')), '应有佐加·王');
  assert.equal(enc('e4_final').kind, 'final');
  assert.deepEqual(enc('e4_final').enemies, ['demogorgon']);
  for (const e of act4) {
    for (const id of e.enemies) assert.ok(db.enemies.has(id), `${e.id} 引用未知敌人 ${id}`);
  }
});

test('第四幕道中坠机不变身；迪莫杰厄战仍然可以变身', () => {
  const run = newRun(difficulty('glory', 'hard').acts);

  const road = newBattle(run, 'e4_hudra');
  assert.equal(road.noTransformOnCrash, true);
  road.dealDamage(road.v, 999, { attack: true, attacker: road.enemies[0] });
  assert.equal(road.phase, 'lost', '道中坠机应当直接判负');
  assert.equal(road.pendingTransform, false, '不应该给变身机会');

  // 第三幕加坦杰厄：坠机照旧变身
  const old = newBattle(run, 'e3_final');
  old.dealDamage(old.v, 999, { attack: true, attacker: old.enemies[0] });
  assert.equal(old.pendingTransform, true, '第三幕仍然正常变身');

  // 第四幕最终战：同样是 final，保留变身
  const finalB = newBattle(run, 'e4_final');
  finalB.dealDamage(finalB.v, 999, { attack: true, attacker: finalB.enemies[0] });
  assert.equal(finalB.pendingTransform, true);
  assert.notEqual(finalB.phase, 'lost');
});

test('魔超兽：攻击没有光明的角色时可能眩晕，有光明则不触发', () => {
  const demo = db.enemies.get('demogorgon');
  assert.ok(demo.tags.includes('魔超兽'));
  const tag = db.config.tags['魔超兽'];
  assert.ok(tag, 'config.tags 里应有魔超兽');
  assert.equal(tag.effects[0].type, 'on_attack');
  assert.equal(tag.effects[0].chance, 15);
  assert.equal(tag.effects[0].requireNoStatus, 'light');

  const run = newRun(difficulty('glory', 'hard').acts);
  const b = newBattle(run, 'e4_final');
  const boss = b.enemies[0];
  b.rng.next = () => 0; // 15% 必中

  b.dealDamage(b.v, 5, { attack: true, attacker: boss });
  assert.ok(b.v.statuses.stun > 0, '没有光明时应当被眩晕');

  delete b.v.statuses.stun;
  b.v.statuses.light = 1;
  b.dealDamage(b.v, 5, { attack: true, attacker: boss });
  assert.equal(b.v.statuses.stun, undefined, '有光明时不该眩晕');
});

test('剧本通关记录：简单通关后解锁困难', () => {
  const meta = emptyMeta();
  assert.equal(isScenarioCleared(meta, 'glory', 'normal'), false);
  assert.equal(difficultyUnlocked(meta, 'glory', difficulty('glory', 'normal')), true);
  assert.equal(difficultyUnlocked(meta, 'glory', difficulty('glory', 'hard')), false);

  assert.equal(markScenarioCleared(meta, 'glory', 'normal'), true);
  assert.equal(difficultyUnlocked(meta, 'glory', difficulty('glory', 'hard')), true);
  assert.equal(markScenarioCleared(meta, 'glory', 'normal'), false, '重复通关不重复写');

  const back = normalizeMeta(JSON.parse(JSON.stringify(meta)));
  assert.equal(isScenarioCleared(back, 'glory', 'normal'), true, '存档应保留通关记录');
});

test('老存档没有剧本字段时回退到简单三幕之外仍可用', () => {
  const run = newRun(difficulty('glory', 'hard').acts);
  const save = JSON.parse(JSON.stringify(run.toJSON()));
  delete save.scenarioId;
  delete save.difficulty;
  delete save.actIds;
  const back = Run.fromJSON(db, save);
  assert.ok(back);
  assert.equal(back.scenarioId, 'glory');
  assert.equal(back.difficulty, 'normal');
  assert.equal(back.actCount, db.acts.length, '没有幕序列时用全量幕');
});
