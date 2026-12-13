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

test('剧本数据：四条剧本各两档难度，星星只有名字', () => {
  const glory = scenario('glory');
  assert.ok(glory, '应有「致以辉煌的人」');
  assert.equal(glory.enabled, true);
  assert.deepEqual(glory.difficulties.map((d) => d.id), ['normal', 'hard']);
  assert.equal(difficulty('glory', 'hard').requires, 'normal', '困难要简单通关后解锁');

  const frontier = scenario('frontier');
  assert.equal(frontier.enabled, true, '探寻新领域已开放');
  assert.deepEqual(frontier.difficulties.map((d) => d.id), ['normal', 'hard']);
  assert.equal(difficulty('frontier', 'hard').requires, 'normal');
  assert.ok(difficulty('frontier', 'normal').clearText.includes('暂时的'));
  assert.ok(difficulty('frontier', 'hard').clearText.includes('新的时代'));

  const stars = scenario('five_stars');
  assert.ok(stars, '应有「散落在银河的五颗星」');
  assert.equal(stars.enabled, true, '五颗星已开放');
  assert.deepEqual(stars.difficulties.map((d) => d.id), ['normal', 'hard']);
  assert.equal(difficulty('five_stars', 'hard').requires, 'normal');

  const peace = scenario('peace');
  assert.ok(peace, '应有「为了爱好和平的众人」');
  assert.equal(peace.enabled, true, '为了爱好和平的众人已开放');
  assert.deepEqual(peace.difficulties.map((d) => d.id), ['normal', 'hard']);
  assert.equal(difficulty('peace', 'hard').requires, 'normal', '困难要简单通关后解锁');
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
  for (const n of ['卡蜜拉', '希特拉', '达拉姆', '希特拉与达拉姆', '佐加·群']) {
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
  run.actIndex = 3; // 真实流程里这三场都发生在第四幕
  run.ensureAct();

  const road = newBattle(run, 'e4_hudra');
  assert.equal(road.noTransformOnCrash, true);
  road.dealDamage(road.v, 999, { attack: true, attacker: road.enemies[0] });
  assert.equal(road.phase, 'lost', '道中坠机应当直接判负');
  assert.equal(road.pendingTransform, false, '不应该给变身机会');
  assert.equal(road.crashNoTransform, true);
  assert.ok(road.log.some((l) => l.includes('神光棒')), `迪迦线缘由应是神光棒成灰：${road.log.join(' / ')}`);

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

test('探寻新领域：三幕打完即通关，三段首领各就各位', () => {
  assert.deepEqual(difficulty('frontier', 'normal').acts, ['f1', 'f2', 'f3']);
  assert.deepEqual(difficulty('frontier', 'hard').acts, ['f1', 'f2', 'f3', 'f4']);

  const run = newRun(difficulty('frontier', 'normal').acts, { scenarioId: 'frontier' });
  assert.equal(run.act.title, '要塞不能上浮');
  assert.equal(run.act.boss, 'f1_boss');
  assert.deepEqual(enc('f1_boss').enemies, ['reicubas']);

  run.advanceAct();
  assert.equal(run.act.title, '并未结束的比赛');
  assert.deepEqual(enc('f2_boss').enemies, ['monera', 'deathfacer']);

  run.advanceAct();
  assert.equal(run.act.title, '膨胀的欲望');
  assert.deepEqual(enc('f3_boss').enemies, ['terranoid', 'neo_geiger']);

  assert.equal(run.advanceAct(), true, '第三幕结束即通关');
  assert.equal(run.victory, true);
});

test('探寻新领域 · 困难：第四幕太阳系毁灭，古兰斯菲亚是最终战', () => {
  const run = newRun(difficulty('frontier', 'hard').acts, { scenarioId: 'frontier', difficulty: 'hard' });
  assert.equal(run.actCount, 4);
  run.advanceAct();
  run.advanceAct();
  run.advanceAct();
  assert.equal(run.act.title, '太阳系毁灭');
  assert.equal(run.act.boss, 'f4_boss');
  assert.equal(enc('f4_boss').kind, 'final');
  assert.deepEqual(enc('f4_boss').enemies, ['grand_sphere']);
  assert.equal(run.advanceAct(), true, '第四幕打完才通关');
});

test('遭遇按剧本分池：两条剧本互不串味', () => {
  const gloryRun = newRun(difficulty('glory', 'normal').acts);
  const gloryIds = [];
  for (let row = 0; row < 5; row++) {
    for (const type of ['battle', 'elite']) {
      const e = gloryRun.encounterFor({ type, row });
      if (e) gloryIds.push(e.id);
    }
  }
  assert.ok(gloryIds.length > 0);
  assert.ok(gloryIds.every((id) => !id.startsWith('f')), `致以辉煌的人不该出斯菲亚怪：${gloryIds.join(',')}`);

  const frontierRun = newRun(difficulty('frontier', 'normal').acts, { scenarioId: 'frontier' });
  const frontierIds = [];
  for (let row = 0; row < 8; row++) {
    const e = frontierRun.encounterFor({ type: 'battle', row });
    if (e) frontierIds.push(e.id);
  }
  assert.ok(frontierIds.length > 0);
  assert.ok(frontierIds.every((id) => id.startsWith('f1_')), `第一幕只该出斯菲亚遭遇：${frontierIds.join(',')}`);
});

test('太阳系毁灭：第四幕道中坠机不变身，古兰斯菲亚战保留变身', () => {
  const act4 = db.encounters.filter((e) => (e.scenario || 'glory') === 'frontier' && e.act === 4);
  for (const e of act4.filter((x) => x.kind !== 'final')) {
    assert.equal(e.noTransformOnCrash, true, `${e.id} 应当不给变身机会`);
  }
  assert.equal(enc('f4_boss').noTransformOnCrash, undefined, '首领战保留变身');

  const run = newRun(difficulty('frontier', 'hard').acts, { scenarioId: 'frontier', difficulty: 'hard' });
  run.actIndex = 3;
  run.ensureAct();

  const road = newBattle(run, 'f4_beast');
  assert.equal(road.noTransformOnCrash, true);
  road.dealDamage(road.v, 999, { attack: true, attacker: road.enemies[0] });
  assert.equal(road.phase, 'lost', '道中坠机直接判负');
  assert.equal(road.pendingTransform, false);
  assert.equal(road.crashNoTransform, true);
  assert.ok(road.log.some((l) => l.includes('权藤')), `戴拿线缘由应是权藤参谋：${road.log.join(' / ')}`);

  const finalB = newBattle(run, 'f4_boss');
  finalB.dealDamage(finalB.v, 999, { attack: true, attacker: finalB.enemies[0] });
  assert.equal(finalB.pendingTransform, true, '古兰斯菲亚战仍然可以变身');
  assert.notEqual(finalB.phase, 'lost');
});

test('探寻新领域 · 编成：奈奥扎尔斯单打或与希尔巴贡同场，三幕强敌换成撒旦拉布摩斯', () => {
  assert.deepEqual(enc('f2_nezaros').enemies, ['nezaros']);
  assert.deepEqual(enc('f3_nezaros').enemies, ['nezaros']);
  assert.deepEqual(enc('f4_nezaros').enemies, ['nezaros'], '奈奥扎尔斯会单独出现');
  assert.deepEqual(enc('f4_duo').enemies, ['nezaros', 'silvergon'], '也会和希尔巴贡一起出现');

  assert.deepEqual(enc('f3_satan').enemies, ['satan_lovemos']);
  assert.equal(enc('f3_satan').kind, 'elite', '第三幕强敌是撒旦拉布摩斯');
  assert.ok(!db.encounters.some((e) => e.id === 'f3_gregore'), '第三幕不再用古雷格尔人当强敌');

  const monsWithSilvergon = db.encounters.filter((e) => e.enemies.includes('mons') && e.enemies.includes('silvergon'));
  assert.equal(monsWithSilvergon.length, 0, '莫斯阿甲不再和希尔巴贡同场');
});

test('散落在银河的五颗星：三幕首领与第四幕强博王', () => {
  assert.deepEqual(difficulty('five_stars', 'normal').acts, ['s1', 's2', 's3']);
  assert.deepEqual(difficulty('five_stars', 'hard').acts, ['s1', 's2', 's3', 's4']);

  const run = newRun(difficulty('five_stars', 'normal').acts, { scenarioId: 'five_stars' });
  assert.equal(run.act.title, '打击侵略');
  assert.deepEqual(enc('s1_boss').enemies, ['zetton']);
  run.advanceAct();
  assert.equal(run.act.title, '暗杀赛文');
  assert.deepEqual(enc('s2_boss').enemies, ['guts', 'guts'], '噶次星人成对出现');
  run.advanceAct();
  assert.equal(run.act.title, '宇宙战争');
  assert.deepEqual(enc('s3_boss').enemies, ['black_king', 'nackle'], '布莱克王与纳克尔星人同场');
  assert.equal(run.advanceAct(), true, '三幕打完即通关');
});

test('五颗星 · 强敌与第四幕：希波利特星人、强博王', () => {
  assert.deepEqual(enc('s1_elite').enemies, ['gomora']);
  assert.deepEqual(enc('s2_elite').enemies, ['king_joe']);
  assert.deepEqual(enc('s3_elite').enemies, ['bemstar']);
  assert.deepEqual(enc('s4_elite').enemies, ['hipporit']);
  for (const id of ['s1_elite', 's2_elite', 's3_elite', 's4_elite']) {
    assert.equal(enc(id).kind, 'elite', `${id} 应当是强敌`);
  }

  const run = newRun(difficulty('five_stars', 'hard').acts, { scenarioId: 'five_stars', difficulty: 'hard' });
  run.actIndex = 3;
  run.ensureAct();
  assert.equal(run.act.title, '你是未来的艾斯');
  assert.equal(enc('s4_boss').kind, 'final');
  assert.deepEqual(enc('s4_boss').enemies, ['jumbo_king']);

  const roster = new Set(db.encounters.filter((e) => e.scenario === 'five_stars').flatMap((e) => e.enemies));
  for (const id of [
    'baltan', 'bemular', 'dada',
    'mecha_seven', 'dino_tank', 'pandon',
    'takkong', 'saurus_king', 'seagorath', 'seamons',
    'ace_killer', 'doragori', 'vakishim',
  ]) {
    assert.ok(roster.has(id), `五颗星缺少怪兽 ${id}`);
  }
});

test('四幕道中一律不给变身：迪迦 / 戴拿 / 五颗星', () => {
  const lines = [
    { scenarioId: 'glory', acts: difficulty('glory', 'hard').acts, keyWord: '神光棒' },
    { scenarioId: 'frontier', acts: difficulty('frontier', 'hard').acts, keyWord: '权藤' },
    { scenarioId: 'five_stars', acts: difficulty('five_stars', 'hard').acts, keyWord: '哥哥们' },
    { scenarioId: 'peace', acts: difficulty('peace', 'hard').acts, keyWord: '奥特兄弟' },
  ];
  for (const line of lines) {
    const run = newRun(line.acts, { scenarioId: line.scenarioId, difficulty: 'hard' });
    run.actIndex = 3;
    run.ensureAct();
    const runActs = db.encounters.filter(
      (e) => (e.scenario || 'glory') === line.scenarioId && e.act === 4 && e.kind !== 'final'
    );
    assert.ok(runActs.length > 0, `${line.scenarioId} 应当有第四幕道中`);
    for (const e of runActs) assert.equal(e.noTransformOnCrash, true, `${e.id} 应当不给变身`);
    assert.equal(run.act.noTransformText.includes(line.keyWord), true, `${line.scenarioId} 的缘由文案不对`);
  }
});

test('道中补给：五张候选卡只从本机自有牌与补给池里抽', () => {
  const pool = new Set(db.config.supplyPool);
  for (const id of pool) assert.ok(db.cards.has(id), `补给池里的卡不存在：${id}`);

  const run = newRun(difficulty('five_stars', 'normal').acts, { scenarioId: 'five_stars' });
  const opts = run.supplyOptions(new Rng(42));
  assert.equal(opts.length, 5, '固定给 5 张');
  assert.equal(new Set(opts).size, 5, '不能重复');

  const own = new Set((run.mech.deck || []).concat([...pool]));
  for (const id of opts) assert.ok(own.has(id), `候选卡 ${id} 不该出现`);

  // 换一台机体后，别的机体的特有卡也不该混进来
  const kura = newRun(difficulty('five_stars', 'normal').acts, { mechId: 'kurakof' });
  const kuraOpts = kura.supplyOptions(new Rng(7));
  const foreign = new Set();
  for (const m of db.config.mechs) {
    if (m.id === 'kurakof') continue;
    for (const id of m.special || []) foreign.add(id);
  }
  for (const id of kuraOpts) assert.ok(!foreign.has(id), `混进了别机体的特有卡：${id}`);

  // 新卡都在补给池里
  for (const id of [
    'fire_tune', 'phys_train', 'param_tune', 'fuel_save', 'strong_beam', 'anesthetic',
    'armor_patch', 'tactical_read', 'empty_magazine',
    'twin_cannon', 'incendiary', 'emergency_armor', 'tactical_reload', 'preburn',
    'toxic_injector',
  ]) {
    assert.ok(pool.has(id), `补给池缺少 ${id}`);
  }

  // 按需求核对过的数值
  assert.equal(db.cards.get('fuel_save').cost, 1, '燃油节约 1 费');
  const patch = db.cards.get('armor_patch');
  assert.equal(patch.effects.find((e) => e.type === 'block').amount, 5);
  assert.equal(patch.effects.find((e) => e.type === 'heal_pct').amount, 3);
  assert.equal(db.cards.get('empty_magazine').cost, 2);
});

test('探寻新领域 · 第一幕：斯菲亚只留单体，火焰哥尔赞当强敌，姑获鸟后移', () => {
  const act1 = db.encounters.filter((e) => (e.scenario || 'glory') === 'frontier' && e.act === 1);
  const act1Enemies = new Set(act1.flatMap((e) => e.enemies));
  assert.ok(!act1Enemies.has('sphere_beast'), '第一幕不该出奈奥达兰比尔');
  assert.ok(!act1Enemies.has('sphere_shell'), '第一幕不该出姑获鸟');
  // 斯菲亚只留单体：第一幕任何遭遇里最多一只球体
  for (const e of act1) {
    const spheres = e.enemies.filter((id) => id === 'sphere').length;
    assert.ok(spheres <= 1, `${e.id} 不该出现斯菲亚群体`);
  }
  const elite = act1.filter((e) => e.kind === 'elite');
  assert.equal(elite.length, 1);
  assert.deepEqual(elite[0].enemies, ['boss_gorzan'], '第一幕强敌是火焰哥尔赞');

  const act2 = db.encounters.filter((e) => e.scenario === 'frontier' && e.act === 2);
  assert.ok(act2.some((e) => e.kind === 'elite' && e.enemies.includes('sphere_shell')), '姑获鸟应该在第二幕');
  assert.ok(act2.some((e) => e.kind === 'normal' && e.enemies.includes('boss_gorzan')), '火焰哥尔赞也在第二幕');
  assert.ok(act2.some((e) => e.enemies.includes('sphere_beast')), '奈奥达兰比尔应该在第二幕');
});

test('为了爱好和平的众人：三幕通关，四幕关底各就各位', () => {
  assert.deepEqual(difficulty('peace', 'normal').acts, ['p1', 'p2', 'p3']);
  assert.deepEqual(difficulty('peace', 'hard').acts, ['p1', 'p2', 'p3', 'p4']);

  const run = newRun(difficulty('peace', 'normal').acts, { scenarioId: 'peace' });
  assert.equal(run.act.title, '超越奥特兄弟');
  assert.deepEqual(enc('p1_boss').enemies, ['tyrant']);
  run.advanceAct();
  assert.equal(run.act.title, '狮子座的战士');
  assert.deepEqual(enc('p2_boss').enemies, ['alien_magma', 'red_giras', 'black_giras'], '马格马星人与双基拉斯同场');
  run.advanceAct();
  assert.equal(run.act.title, '清除负能量');
  assert.deepEqual(enc('p3_boss').enemies, ['minazma', 'punazma'], '负能量双胞胎同场');
  assert.equal(run.advanceAct(), true, '三幕打完即通关');
  assert.equal(run.victory, true);

  const hard = newRun(difficulty('peace', 'hard').acts, { scenarioId: 'peace', difficulty: 'hard' });
  hard.actIndex = 3;
  hard.ensureAct();
  assert.equal(hard.act.title, '奥特物语');
  assert.equal(enc('p4_boss').kind, 'final');
  assert.deepEqual(enc('p4_boss').enemies, ['grand_king']);
});

test('为了爱好和平的众人 · 强敌名册：每一幕的强敌都能在遭遇里遇到', () => {
  const roster = {
    1: ['moruoa', 'birdon', 'bemstar_taro', 'astromons', 'samekujira'],
    2: ['alien_babarue', 'silvabulme', 'nova', 'alien_kettle'],
    3: ['gymaira', 'daron', 'mecha_giras', 'ho', 'red_king', 'delusion_seven'],
    4: ['alien_emperor', 'enmargo', 'baltan_elite', 'silvabulme', 'baltan_elite'],
  };
  for (const [act, ids] of Object.entries(roster)) {
    const actNo = Number(act);
    const elites = db.encounters.filter((e) => e.scenario === 'peace' && e.act === actNo && e.kind === 'elite');
    assert.ok(elites.length >= 4, `第${actNo}幕应有多个强敌遭遇`);
    const covered = new Set(elites.flatMap((e) => e.enemies));
    for (const id of ids) assert.ok(covered.has(id), `第${actNo}幕的强敌缺少 ${id}`);
    for (const e of elites) for (const id of e.enemies) assert.ok(db.enemies.has(id), `${e.id} 引用未知敌人 ${id}`);
  }
  // 第四幕的巴尔坦出现两次：单独一次，和希尔巴布尔美一起一次
  const p4 = db.encounters.filter((e) => e.scenario === 'peace' && e.act === 4 && e.kind === 'elite');
  assert.ok(p4.some((e) => e.enemies.length === 1 && e.enemies[0] === 'baltan_elite'), '巴尔坦应该单独出现');
  assert.ok(
    p4.some((e) => e.enemies.includes('baltan_elite') && e.enemies.includes('silvabulme')),
    '巴尔坦也会和希尔巴布尔美同场'
  );
  // 第一幕的贝蒙斯坦是泰罗线那只，不能沿用五颗星第三幕的高数值个体
  assert.notEqual(enc('p1_bemstar').enemies[0], 'bemstar');
  // 第四幕道中补给与普通战都按幕分池，不会串到别的剧本
  for (const e of db.encounters.filter((x) => x.scenario === 'peace')) {
    assert.ok(e.id.startsWith('p'), `和平剧本的遭遇 id 应以 p 开头：${e.id}`);
  }
});





