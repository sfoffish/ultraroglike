// MIRAI-KING-MIRACLE-QA-01 独立验收（QA）。
// 只读加载真实 data/*.json，以真实 Run / Battle / 卡牌实例验证新口径；不导入实现者测试夹具。
// 运行：node tests/king-miracle-acceptance.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

import { buildDatabase, cardView } from '../js/core/data.js';
import { Run } from '../js/core/run.js';
import { Battle } from '../js/core/battle.js';
import { Rng } from '../js/core/rng.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) {
  raw[name] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
}
const db = buildDatabase(raw);
const CFG = db.config;
const HOST = 'ohtori_gen';
const PASSIVE = 'king_miracle';
const SOURCE = '奥特之王的奇迹';

let passed = 0;
const failures = [];
let uidSeq = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (error) {
    failures.push({ name, error });
    console.log(`FAIL  ${name}`);
    console.log(`      ${String(error?.message || error).split('\n').join('\n      ')}`);
  }
}

function makeBattle(opts = {}) {
  const seed = opts.seed ?? 9101;
  const mechId = opts.mechId || 'mac_1';
  const run = new Run(db, seed, {
    protagonist: opts.protagonist || HOST,
    mechId,
    passives: opts.passives ?? [PASSIVE],
    bonds: opts.bonds || [],
    scenarioId: opts.scenarioId || 'glory',
  });
  const encounter = db.encounters.find((e) => e.id === (opts.encounterId || 'e1_gorzan'));
  const b = new Battle({ run, encounter, db, rng: new Rng(seed * 13 + 9) });
  b.start();
  b.critChanceOf = () => 0;
  b.enemyCritChance = () => 0;
  b.hitChance = () => 1;
  return { run, b };
}

function shape(e, patch) {
  Object.assign(e, {
    hp: 100, maxHp: 100, def: 0, spd: 0, block: 0, statuses: {}, tags: [], alive: true,
  }, patch);
  return e;
}
function realMove(enemyId, moveId) {
  return db.enemies.get(enemyId).moves.find((m) => m.id === moveId);
}
function realCard(id, extra = {}) {
  const def = db.cards.get(id);
  assert.ok(def, `缺少真实卡牌 ${id}`);
  return { uid: `kqa_${++uidSeq}`, id, mode: def.mode || 'vehicle', ...extra };
}
function putInHand(b, cardInst, extraEnergy = 0) {
  b.piles.hand = [cardInst];
  b.v.energy = extraEnergy || 10;
}
function playHand(b, targetUid) {
  const res = b.playCard(0, targetUid);
  assert.equal(res.ok, true, `真实卡牌打出失败：${res.reason}`);
  return res;
}
function damageEvents(b, source = SOURCE) {
  return b.fx.filter((f) => f.kind === 'damage' && (f.sources || []).includes(source));
}
function miraclePassiveFx(b) {
  return b.fx.filter((f) => f.kind === 'passive' && f.name === SOURCE);
}

// =====================================================================
// A. 数据/文案与纯效果口径
// =====================================================================

test('A1 真实被动注册：凤源第五被动为 king_miracle，旧“剩余护盾转伤害”文案已不在当前 desc', () => {
  const host = CFG.protagonists.find((p) => p.id === HOST);
  assert.equal(host.name, '凤源');
  assert.ok(host.passives.includes(PASSIVE));
  assert.equal(CFG.passiveInfo[PASSIVE].name, '奥特之王的奇迹');
  const desc = CFG.passiveInfo[PASSIVE].desc;
  for (const phrase of ['每名敌人每场战斗首次护盾被清零时', '记录', '该回合结束时', '等量伤害', '光线', '无视护盾', '附加伤害']) {
    assert.ok(desc.includes(phrase), `文案缺少口径关键词：${phrase}`);
  }
  assert.equal(/每一点护盾都变成|剩余护盾.*伤害|敌人的每一点护盾/.test(desc), false, '不应保留旧版描述');
});

test('A2 无该被动时：真实清盾不记录、不结算（避免误触发）', () => {
  const { b } = makeBattle({ passives: [], seed: 9110 });
  const e = shape(b.enemies[0], { block: 20 });
  b.dealDamage(e, 20, { type: 'physical' });
  assert.equal(e.block, 0);
  assert.equal(e.kingMiracleUsed, false);
  assert.equal(e.kingMiraclePending, 0);
  b.kingMiracle();
  assert.equal(e.hp, 100);
  assert.equal(damageEvents(b).length, 0);
});

test('A3 未发生清零：被动不清盾不转伤；真实 endTurn 也不再有旧版效果', () => {
  {
    const { b } = makeBattle({ seed: 9111 });
    const e = shape(b.enemies[0], { block: 30 });
    b.kingMiracle();
    assert.equal(e.block, 30, '仅调用被动不清空仍在的护盾');
    assert.equal(e.hp, 100, '没有清零事件不转伤');
    assert.equal(e.kingMiraclePending, 0);
    assert.equal(e.kingMiracleUsed, false);
    assert.equal(miraclePassiveFx(b).length, 0);
  }
  {
    const { b } = makeBattle({ seed: 9112 });
    const e = shape(b.enemies[0], { block: 30 });
    // 隔离敌方阶段原本就会执行的系统清盾（该清盾另有独立探针），只验证被动不再主动清盾。
    b.enemyPhase = () => {};
    b.endTurn();
    assert.equal(e.block, 30, '真实 endTurn 走到原 kingMiracle 时点后，未清零的30盾仍在');
    assert.equal(e.hp, 100);
    assert.equal(e.kingMiraclePending, 0);
    assert.equal(e.kingMiracleUsed, false);
  }
});

test('A4 首次 30→0：记录清零前值30，回合结束造成30且不再重复', () => {
  const { b } = makeBattle({ seed: 9113 });
  const e = shape(b.enemies[0], { hp: 100, block: 30 });
  b.dealDamage(e, 30, { type: 'physical' });
  assert.equal(e.block, 0);
  assert.equal(e.hp, 100, '本次伤害被30盾完全吸收');
  assert.equal(e.kingMiracleUsed, true);
  assert.equal(e.kingMiraclePending, 30);
  b.kingMiracle();
  assert.equal(e.hp, 70, '30点结算伤害');
  assert.equal(e.kingMiraclePending, 0, '结算后清 pending');
  assert.equal(e.block, 0);
  b.kingMiracle();
  assert.equal(e.hp, 70, '再次调用不重复结算');
});

test('A5 部分削减不记：30→10不触发，再10→0只记清零前剩余10（不是原30）', () => {
  const { b } = makeBattle({ seed: 9114 });
  const e = shape(b.enemies[0], { hp: 100, block: 30 });
  b.dealDamage(e, 20, { type: 'physical' });
  assert.equal(e.block, 10);
  assert.equal(e.hp, 100);
  assert.equal(e.kingMiracleUsed, false, '部分削减不算清零');
  assert.equal(e.kingMiraclePending, 0);
  b.kingMiracle();
  assert.equal(e.hp, 100, '未清零的回合被动无伤害');
  assert.equal(e.block, 10, '仍然带盾也不清盾');
  b.dealDamage(e, 10, { type: 'physical' });
  assert.equal(e.block, 0);
  assert.equal(e.kingMiraclePending, 10, '只记导致清零那次变化之前的10');
  assert.equal(e.kingMiracleUsed, true);
  b.kingMiracle();
  assert.equal(e.hp, 90);
});

test('A6 后续新盾仍按记录值 pierce 结算、不碰新盾；伤害为 light+pierce、非 attack、无防御折减', () => {
  const { b } = makeBattle({ seed: 9115 });
  const e = shape(b.enemies[0], { hp: 100, def: 999, block: 30 });
  b.dealDamage(e, 30, { type: 'physical' });
  assert.equal(e.kingMiraclePending, 30);
  b.gainBlock(e, 50);
  assert.equal(e.block, 50, '已获得新护盾');
  const original = b.dealDamage.bind(b);
  const calls = [];
  b.dealDamage = (target, amount, opts = {}) => {
    if ((opts.sources || []).includes(SOURCE)) calls.push({ target, amount, opts: { ...opts, sources: [...(opts.sources || [])] } });
    return original(target, amount, opts);
  };
  b.kingMiracle();
  assert.equal(calls.length, 1, '恰一次附加伤害调用');
  assert.equal(calls[0].target, e);
  assert.equal(calls[0].amount, 30, '金额是记录值30，不是当前50/剩余总盾');
  assert.equal(calls[0].opts.pierce, true);
  assert.equal(calls[0].opts.type, 'light');
  assert.equal(calls[0].opts.attack, undefined, '不是 attack:true 的攻击卡伤害');
  assert.equal(calls[0].opts.bond, undefined);
  assert.deepEqual(calls[0].opts.sources, [SOURCE]);
  assert.equal(e.hp, 70, '无视999防御/50新盾仍等量扣30');
  assert.equal(e.block, 50, '新获得的50盾完整保留');
  assert.equal(e.kingMiraclePending, 0);
  const ev = damageEvents(b);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].blocked, 0, '光线伤害未被新盾吸收');
  assert.equal(ev[0].type, 'light');
});

test('A7 回合结束前死亡：记录过也不结算、不再伤害尸体/pending清掉', () => {
  const { b } = makeBattle({ seed: 9116 });
  const e = shape(b.enemies[0], { hp: 10, block: 10 });
  b.dealDamage(e, 10, { type: 'physical' });
  assert.equal(e.kingMiraclePending, 10);
  assert.equal(e.hp, 10);
  b.dealDamage(e, 100, { pierce: true, type: 'physical' });
  assert.equal(e.hp, 0);
  assert.equal(e.alive, false);
  const beforeFx = damageEvents(b).length;
  b.kingMiracle();
  assert.equal(e.hp, 0, '死亡敌人不会再次结算/不会负血');
  assert.equal(e.kingMiraclePending, 0);
  assert.equal(damageEvents(b).length, beforeFx, '没有追加伤害事件');
});

// =====================================================================
// B. 每敌独立/每场重置/回合边界/系统清盾
// =====================================================================

test('B1 各敌独立、每敌每场只一次：A第二次清零不再记，B首次仍可独立结算', () => {
  const { b } = makeBattle({ encounterId: 'e1_gorzan_melba', seed: 9120 });
  const [a, c] = b.enemies;
  shape(a, { hp: 100, block: 10 });
  shape(c, { hp: 100, block: 6 });
  b.dealDamage(a, 10, { type: 'physical' });
  assert.equal(a.kingMiraclePending, 10);
  b.kingMiracle();
  assert.equal(a.hp, 90);
  assert.equal(c.hp, 100, 'c未清零不受伤');
  b.gainBlock(a, 8);
  b.dealDamage(a, 8, { type: 'physical' });
  assert.equal(a.block, 0);
  assert.equal(a.kingMiracleUsed, true);
  assert.equal(a.kingMiraclePending, 0, 'A第二次清零资格已耗尽，不再记');
  b.kingMiracle();
  assert.equal(a.hp, 90, 'A不二次受伤');
  b.dealDamage(c, 6, { type: 'physical' });
  assert.equal(c.kingMiraclePending, 6);
  b.kingMiracle();
  assert.equal(c.hp, 94, 'B的首次独立记6并结算');
  assert.equal(a.hp, 90, 'A不受B结算影响');
});

test('B2 每场 Battle 重置：同一 Run 新开 Battle 后资格/pending归零并再次可触发', () => {
  const { run, b } = makeBattle({ seed: 9121 });
  const e = shape(b.enemies[0], { block: 9 });
  b.dealDamage(e, 9, { type: 'physical' });
  b.kingMiracle();
  assert.equal(e.hp, 91);
  assert.equal(e.kingMiracleUsed, true);
  const b2 = new Battle({
    run, encounter: db.encounters.find((x) => x.id === 'e1_gorzan'), db, rng: new Rng(9122),
  });
  b2.start();
  b2.critChanceOf = () => 0;
  b2.enemyCritChance = () => 0;
  b2.hitChance = () => 1;
  const e2 = shape(b2.enemies[0], { block: 9 });
  assert.equal(e2.kingMiracleUsed, false, '新 Battle 应重置资格');
  assert.equal(e2.kingMiraclePending, 0, '新 Battle 应重置 pending');
  b2.dealDamage(e2, 9, { type: 'physical' });
  assert.equal(e2.kingMiraclePending, 9);
  assert.equal(e2.kingMiracleUsed, true);
  b2.kingMiracle();
  assert.equal(e2.hp, 91, '新战斗首次清零再次触发');
});

test('B3 每场而非每回合：第一回合未清零，下一回合（beginPlayerTurn）首次清零仍触发', () => {
  const { b } = makeBattle({ seed: 9123 });
  const e = shape(b.enemies[0], { block: 20 });
  b.kingMiracle();
  assert.equal(e.hp, 100);
  assert.equal(e.block, 20);
  b.beginPlayerTurn(); // 无清零，进入第2个玩家回合
  assert.ok(b.playerTurns >= 2);
  assert.equal(e.kingMiracleUsed, false, '第一回合没有清零，不应消耗资格');
  assert.equal(e.block, 20);
  b.dealDamage(e, 20, { type: 'physical' });
  assert.equal(e.kingMiraclePending, 20);
  b.kingMiracle();
  assert.equal(e.hp, 80);
});

test('B4 enemyPhase 开头系统清盾（真实 硬甲）不计；之后真实清盾仍是该场首次', () => {
  const { b } = makeBattle({ seed: 9124 });
  const e = shape(b.enemies[0], { hp: 1000, maxHp: 1000, block: 30 });
  const harden = realMove('gorzan', 'harden');
  e.plans = [harden];
  e.move = harden;
  b.enemyPhase();
  assert.equal(e.kingMiracleUsed, false, '系统30→0不应消耗首次资格');
  assert.equal(e.kingMiraclePending, 0);
  assert.ok(e.block > 0, '硬甲在系统清盾后重新获得护盾');
  const gained = e.block;
  b.kingMiracle();
  assert.equal(e.hp, 1000, '系统清盾不产生奇迹伤害');
  assert.equal(e.block, gained, '被动不清新盾');
  b.dealDamage(e, gained, { type: 'physical' });
  assert.equal(e.block, 0);
  assert.equal(e.kingMiraclePending, gained, '之后首次真实清零按当时值记录');
  assert.equal(e.kingMiracleUsed, true);
  b.kingMiracle();
  assert.equal(e.hp, 1000 - gained);
});

// =====================================================================
// C. 非伤害清盾路径（真实卡牌/协战/羁绊）
// =====================================================================

test('C1 strip_block（真实 UGM光线枪）：4盾直接削空记4；10盾先削至6未记，随后伤害清剩余只记6', () => {
  {
    const { b } = makeBattle({ seed: 9130 });
    const e = shape(b.enemies[0], { hp: 100, block: 4 });
    const card = realCard('ugm_laser_gun');
    putInHand(b, card, 3);
    playHand(b, e.uid);
    assert.equal(e.block, 0);
    assert.equal(e.kingMiracleUsed, true);
    assert.equal(e.kingMiraclePending, 4, '先削4到0，记清零前4');
    assert.equal(e.hp, 92, '随后真实8点伤害正常结算');
    b.kingMiracle();
    assert.equal(e.hp, 88);
  }
  {
    const { b } = makeBattle({ seed: 9131 });
    const e = shape(b.enemies[0], { hp: 100, block: 10 });
    const card = realCard('ugm_laser_gun');
    putInHand(b, card, 3);
    playHand(b, e.uid);
    assert.equal(e.block, 0);
    assert.equal(e.kingMiraclePending, 6, 'strip_block只削4→6不清零；是后续8伤害清6，记6不是原10');
    assert.equal(e.kingMiracleUsed, true);
    assert.equal(e.hp, 98, '8伤害中6被盾吸收，实伤2');
    b.kingMiracle();
    assert.equal(e.hp, 92);
  }
});

test('C2 strip_defense（真实 奥特十字攻击 效果）：20盾吃15伤到5不清零，再被strip清空，只记5', () => {
  const { b } = makeBattle({ seed: 9132 });
  const e = shape(b.enemies[0], { hp: 100, block: 20 });
  assert.equal(db.cards.get('s_cross_attack').effects.some((x) => x.type === 'strip_defense'), true);
  const view = cardView(db, { id: 's_cross_attack', mode: 'tiga' });
  b.applyEffects(view, e);
  assert.equal(e.block, 0);
  assert.equal(e.hp, 100, '真实奥特十字攻击15伤被盾吸收，未损血');
  assert.equal(e.kingMiraclePending, 5, '伤害后剩5，再由strip_defense清零，记5');
  assert.equal(e.kingMiracleUsed, true);
  b.kingMiracle();
  assert.equal(e.hp, 95);
});

test('C3 xig_geo_hack（真实 凤凰喷气机+对空间激光系统）：8→0先记8；10→8→2→0只记最后清零前2', () => {
  {
    const { b } = makeBattle({ mechId: 'xig_phoenix', seed: 9133 });
    assert.equal(b.assistId(), 'xig_geo_hack');
    const e = shape(b.enemies[0], { hp: 100, block: 8 });
    putInHand(b, realCard('xig_space_laser'), 3);
    playHand(b, e.uid);
    assert.equal(e.block, 0);
    assert.equal(e.kingMiraclePending, 8, '数据侵入的8点非伤害削减到0');
    assert.equal(e.kingMiracleUsed, true);
    assert.equal(e.hp, 82, '随后18点攻击伤害正常击中无盾目标');
    b.kingMiracle();
    assert.equal(e.hp, 74);
  }
  {
    const { b } = makeBattle({ mechId: 'xig_phoenix', seed: 9134 });
    const e = shape(b.enemies[0], { hp: 100, block: 10 });
    putInHand(b, realCard('xig_space_laser'), 3);
    playHand(b, e.uid);
    assert.equal(e.block, 0);
    assert.equal(e.kingMiraclePending, 2, '数据侵入8只削到2不清零，随后伤害清2，记2');
    assert.equal(e.kingMiracleUsed, true);
    assert.equal(e.hp, 84, '18伤害被剩余2吸收，实际损16');
    b.kingMiracle();
    assert.equal(e.hp, 82);
  }
});

test('C4 shiroganeBreak（真实羁绊）：25%触发清盾时记当时值并结算；未触发不清不记', () => {
  {
    const { b } = makeBattle({ bonds: ['shirogane'], seed: 9135 });
    const e = shape(b.enemies[0], { hp: 100, block: 10 });
    b.rng.next = () => 0; // 必过 <25 的触发
    b.shiroganeBreak();
    assert.equal(e.block, 0);
    assert.equal(e.kingMiraclePending, 10);
    assert.equal(e.kingMiracleUsed, true);
    b.kingMiracle();
    assert.equal(e.hp, 90);
  }
  {
    const { b } = makeBattle({ bonds: ['shirogane'], seed: 9136 });
    const e = shape(b.enemies[0], { hp: 100, block: 10 });
    b.rng.next = () => 0.99; // 未触发概率
    b.shiroganeBreak();
    assert.equal(e.block, 10, '未触发不清盾');
    assert.equal(e.kingMiraclePending, 0);
    assert.equal(e.kingMiracleUsed, false, '未触发不消耗资格');
    b.kingMiracle();
    assert.equal(e.hp, 100);
    b.rng.next = () => 0;
    b.shiroganeBreak();
    assert.equal(e.block, 0);
    assert.equal(e.kingMiraclePending, 10, '之后真正触发仍可记');
    b.kingMiracle();
    assert.equal(e.hp, 90);
  }
});

// =====================================================================
// D. MAC鲨鱼号顺序/自身护盾仍正确（真实 凤源 麦基一号）
// =====================================================================

test('D1 未清零50盾：鲨鱼号先按当前50转出15自身盾；奇迹不清50盾不造成伤害；敌方阶段前15盾确实生效', () => {
  const { b } = makeBattle({ mechId: 'mac_1', seed: 9140 });
  assert.equal(b.assistId(), 'mac_shark');
  const e = shape(b.enemies[0], { hp: 1000, maxHp: 1000, block: 50 });
  const claw = realMove('gorzan', 'claw');
  e.plans = [claw];
  e.move = claw;
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  let atEnemyPhase = null;
  const originalEnemyPhase = b.enemyPhase.bind(b);
  b.enemyPhase = () => {
    atEnemyPhase = {
      playerBlock: b.v.block, enemyBlock: e.block, enemyHp: e.hp, pending: e.kingMiraclePending,
    };
    return originalEnemyPhase();
  };
  b.endTurn();
  assert.deepEqual(atEnemyPhase, { playerBlock: 15, enemyBlock: 50, enemyHp: 1000, pending: 0 },
    'tryMacSharkShield 先给玩家15盾；kingMiracle不碰仍存的敌方50盾，不转伤');
  assert.equal(e.hp, 1000, '未清零：奇迹零伤害');
  assert.equal(e.kingMiracleUsed, false);
  assert.equal(b.v.hp, b.v.maxHp - 1, '平衡后哥尔赞巨爪8×2总16；鲨鱼给的15盾吸收15，玩家实损1（ENEMY-MULTIHIT-BALANCE-01新基线）');
  assert.equal(e.block, 0, '这里归零是敌方阶段开头原有系统清盾，不是奇迹清盾');
});

test('D2 已清零无新盾：鲨鱼按当前0不给盾；奇迹按记录50 pierce结算；不把记录值当当前盾给鲨鱼', () => {
  const { b } = makeBattle({ mechId: 'mac_1', seed: 9141 });
  const e = shape(b.enemies[0], { hp: 1000, maxHp: 1000, block: 50 });
  b.v.block = 0;
  b.dealDamage(e, 50, { type: 'physical' });
  assert.equal(e.block, 0);
  assert.equal(e.kingMiraclePending, 50);
  let atEnemyPhase = null;
  b.enemyPhase = () => {
    atEnemyPhase = { playerBlock: b.v.block };
  };
  b.endTurn();
  assert.deepEqual(atEnemyPhase, { playerBlock: 0 }, '鲨鱼只按当前盾0给盾；不把已记的50当当前盾');
  assert.equal(e.hp, 950, '回合结束按记录50结算');
  assert.equal(e.kingMiraclePending, 0, '该次endTurn已结算');
});

test('D3 清零后新获30盾：鲨鱼只按当前新30给9盾；回合末统一结算按记录50 pierce且不碰新30盾（隔离系统清盾）', () => {
  const { b } = makeBattle({ mechId: 'mac_1', seed: 9142 });
  const e = shape(b.enemies[0], { hp: 1000, maxHp: 1000, block: 50 });
  b.v.block = 0;
  b.dealDamage(e, 50, { type: 'physical' });
  assert.equal(e.kingMiraclePending, 50);
  b.gainBlock(e, 30);
  assert.equal(e.block, 30);
  let atEnemyPhase = null;
  b.enemyPhase = () => {
    atEnemyPhase = { playerBlock: b.v.block };
  };
  b.endTurn();
  assert.deepEqual(atEnemyPhase, { playerBlock: 9 }, '鲨鱼从当前新30取得9，不是旧记录50');
  assert.equal(e.hp, 950);
  assert.equal(e.kingMiraclePending, 0);
  assert.equal(e.block, 30, '隔离敌方系统清盾后，奇迹结算50 pierce未碰新30盾');
});

// =====================================================================
// E. 回合收尾还有合法清盾事件时的同回合结算（回归探针）
// =====================================================================

test('E1 回合收尾：真实 杰罗号·火箭炮支援 打破4盾，记录4必须在本次 endTurn 完成结算', () => {
  const { b } = makeBattle({ mechId: 'mat_jiro', seed: 9150 });
  assert.equal(b.assistId(), 'mat_rocket');
  const e = shape(b.enemies[0], { hp: 1000, maxHp: 1000, block: 4, statuses: { poison: 1 } });
  e.plans = [];
  e.move = null;
  b.v.hp = 5000;
  b.fuel = 20;
  b.endTurn();
  // 真实收尾链：tryMatRocket打4伤害清4盾并记4；回合末统一结算必须覆盖该路径。
  assert.equal(e.kingMiracleUsed, true, '火箭炮支援清盾已记录资格');
  assert.equal(e.kingMiraclePending, 0, '同回合结束前应已结算，pending应为0');
  // STATUS-AUDIT-01 合法基线：火箭炮仍破4盾并记4结算，但敌方回合开始炙蚀1现会正常扣1并清层。
  assert.equal(e.hp, 995, '炙蚀1→-1；火箭炮4被盾吸收；奇迹再4：1000→995');
  assert.equal(e.statuses.poison, undefined, '该次真实endTurn也完成了炙蚀1→消失');
});

test('E2 回合收尾：真实 MG5 在敌方阶段后打破硬甲新盾，记录值必须在本次 endTurn 完成结算', () => {
  const { b } = makeBattle({ mechId: 'kurakof', seed: 9151 });
  assert.equal(b.assistId(), 'mg5');
  const e = shape(b.enemies[0], { hp: 1000, maxHp: 1000, block: 0 });
  const harden = realMove('gorzan', 'harden');
  e.plans = [harden];
  e.move = harden;
  b.v.hp = 5000;
  b.fuel = 20;
  b.endTurn();
  // 真实收尾链：敌方阶段先系统清盾→硬甲重新获得护盾→MG5打穿新盾并记下该值；统一结算必须覆盖。
  assert.equal(e.kingMiracleUsed, true, 'MG5清盾已记录资格');
  assert.equal(e.kingMiraclePending, 0, 'MG5清出的pending应在该次endTurn完成结算，不应留到下一回合');
  assert.equal(e.hp, 981, '1000 - MG5突破伤害10 - 奇迹结算9 = 981');
});

// =====================================================================
// F. FIX-02 三个结算出口与早退分支（独立真实数据探针）
// =====================================================================

test('F1 pendingTransform 非击杀：旧回合末先按记录15结算（hp20→5），再正常变身入奥特曼阶段', () => {
  const { b } = makeBattle({ seed: 9160 });
  const e = shape(b.enemies[0], { hp: 20, maxHp: 20, block: 15 });
  b.dealDamage(e, 15, { type: 'physical' });
  assert.equal(e.kingMiraclePending, 15);
  assert.equal(e.hp, 20);
  e.plans = [];
  e.move = null;
  b.pendingTransform = true;
  b.endTurn();
  assert.equal(e.hp, 5, '变身前的旧回合末已结算记录15');
  assert.equal(e.kingMiraclePending, 0);
  assert.equal(b.phase, 'tiga', '未击杀：结算后仍进入奥特曼阶段');
  assert.ok(b.tiga && b.tiga.hp > 0, '确实完成了变身');
});

test('F2 pendingTransform 击杀：旧回合末结算20击杀最后敌人，直接胜利且不进入变身', () => {
  const { b } = makeBattle({ seed: 9161 });
  const e = shape(b.enemies[0], { hp: 20, maxHp: 20, block: 20 });
  b.dealDamage(e, 20, { type: 'physical' });
  assert.equal(e.kingMiraclePending, 20);
  assert.equal(e.hp, 20);
  e.plans = [];
  e.move = null;
  b.pendingTransform = true;
  b.endTurn();
  assert.equal(e.hp, 0);
  assert.equal(e.alive, false);
  assert.equal(e.kingMiraclePending, 0);
  assert.equal(b.phase, 'won', '结算击杀应直接胜利');
  assert.ok(!b.tiga, '不应再变身');
});

test('F3 奥特曼时间耗尽出口：iwamotoBomb 先吞10盾破盾并记10，判负前按10结算，再进入lost', () => {
  const { run, b } = makeBattle({
    protagonist: 'go_hideki', mechId: 'falcon1', bonds: ['iwamoto'],
    passives: [PASSIVE], seed: 9162,
  });
  run.budget = 10000;
  assert.ok(run.unlockBondAbility('iwamoto'), '真实解锁 iwamoto 进阶');
  b.transform();
  const e = shape(b.enemies[0], { hp: 1000, maxHp: 1000, block: 10 });
  b.tiga.turnsLeft = 1;
  b.tiga.hp = b.tiga.maxHp;
  b.enemyPhase = () => {}; // 隔离系统清盾，让回合末的真实 iwamotoBomb 来打破10盾
  b.rng.next = () => 0;
  b.endTurn();
  assert.equal(e.block, 0);
  assert.equal(e.hp, 970, '1000 - 无重力弹突破盾的20伤害 - 奇迹记录10 = 970');
  assert.equal(e.kingMiraclePending, 0, '时间耗尽判负前应已结算');
  assert.equal(e.kingMiracleUsed, true);
  assert.equal(b.phase, 'lost', '结算后仍未获胜，按原规则时间耗尽负');
});

test('F4 lastStand 非击杀早退：绝不会逃避的回合末应先结算 pending20，再作最终负判定', () => {
  const { b } = makeBattle({ seed: 9163, passives: [PASSIVE, 'never_flee'] });
  const e = shape(b.enemies[0], { hp: 100, maxHp: 100, block: 20 });
  const claw = realMove('gorzan', 'claw');
  e.plans = [claw];
  e.move = claw;
  b.v.hp = 5;
  b.v.block = 0;
  b.dealDamage(e, 20, { type: 'physical' });
  assert.equal(e.block, 0);
  assert.equal(e.kingMiraclePending, 20);
  b.endTurn();
  assert.equal(b.v.hp, 0, '敌方巨爪确实触发了绝不逃避');
  assert.equal(b.lastStand, true);
  assert.equal(e.hp, 80, '回合末应结算记录20，而不是把pending留到已判负后');
  assert.equal(e.kingMiraclePending, 0);
  assert.equal(b.phase, 'lost', '结算后仍存活故最终负');
});

test('F5 lastStand 击杀早退：pending20足以击杀hp20的敌人时，先结算应直接胜利而非判负', () => {
  const { b } = makeBattle({ seed: 9164, passives: [PASSIVE, 'never_flee'] });
  const e = shape(b.enemies[0], { hp: 20, maxHp: 100, block: 20 });
  const claw = realMove('gorzan', 'claw');
  e.plans = [claw];
  e.move = claw;
  b.v.hp = 5;
  b.v.block = 0;
  b.dealDamage(e, 20, { type: 'physical' });
  assert.equal(e.block, 0);
  assert.equal(e.hp, 20);
  assert.equal(e.kingMiraclePending, 20);
  b.endTurn();
  assert.equal(b.lastStand, true, '玩家确实触发绝不逃避');
  assert.equal(e.hp, 0, '回合末光伤应击杀最后敌人');
  assert.equal(e.alive, false);
  assert.equal(e.kingMiraclePending, 0);
  assert.equal(b.phase, 'won', '奇迹结算击杀应优先于lastStand判负');
});

// =====================================================================
console.log('\n================ 汇总 ================');
console.log(`功能探针：${passed} passed / ${failures.length} failed（共 ${passed + failures.length} 个 test）`);
if (failures.length) {
  console.log('FAILURES:');
  for (const failure of failures) {
    console.log(` - ${failure.name}`);
    console.log(`   ${String(failure.error?.stack || failure.error).split('\n').slice(0, 4).join('\n   ')}`);
  }
  process.exitCode = 1;
} else {
  console.log('RESULT: 全部通过');
}
