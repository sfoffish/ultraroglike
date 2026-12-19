// MIRAI-SHINGO-QA-01 独立验收（QA）。
// 只读加载真实 data/*.json，用真实 Run / Battle / meta 入口；不导入实现者测试的夹具或断言。
// 运行：node tests/mirai-shingo-acceptance.mjs
// 说明：卡牌实例由真实卡牌定义在本进程内创建/移动，用于控制抽牌与触发时序；不写存档、数据或仓库文件。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

import { buildDatabase, cardView } from '../js/core/data.js';
import {
  emptyMeta,
  unlockProtagonist,
  protagonistUnlocked,
  mechList,
  ownedMechIds,
  currentMech,
  orderedProtagonists,
} from '../js/core/meta.js';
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

const MIRAI = 'hibi_mirai';
const SAKOMIZU = 'sakomizu_shingo';
const METEOR_MECHS = [
  'gan_wing', 'gan_loader', 'gan_booster', 'gan_strike_phoenix', 'sakomizu_phoenix', 'sakomizu_phoenix_nest',
];
const ALL_PILES = ['hand', 'draw', 'discard', 'exhaust', 'tigaDraw', 'tigaDiscard'];

let passed = 0;
const failures = [];
const warnings = [];
let groupName = '';
function group(name) {
  groupName = name;
  console.log(`\n== ${name} ==`);
}
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (error) {
    failures.push({ group: groupName, name, error });
    console.log(`FAIL  ${name}`);
    console.log(`      ${String(error?.message || error).split('\n').join('\n      ')}`);
  }
}
function warn(message) {
  warnings.push(message);
  console.log(`WARN  ${message}`);
}

const enc = (id) => db.encounters.find((e) => e.id === id);
const hero = (id) => CFG.protagonists.find((p) => p.id === id);
const mechDef = (id) => CFG.mechs.find((m) => m.id === id);
const enemyDef = (id) => db.enemies.get(id);
const realMove = (enemyId, moveId) => enemyDef(enemyId).moves.find((m) => m.id === moveId);

let uidSeq = 0;
function card(id, extra = {}) {
  const def = db.cards.get(id);
  assert.ok(def, `真实卡牌不存在：${id}`);
  return { uid: `qa_${++uidSeq}`, id, mode: def.mode || 'vehicle', ...extra };
}
function cards(b) {
  return ALL_PILES.flatMap((zone) => b.piles[zone] || []);
}
function countId(b, id) {
  return cards(b).filter((c) => c.id === id).length;
}
function pileOf(b, inst) {
  for (const zone of ALL_PILES) {
    if ((b.piles[zone] || []).includes(inst)) return zone;
  }
  return null;
}
function moveToZone(b, inst, zone) {
  for (const old of ALL_PILES) {
    const pile = b.piles[old];
    if (!pile) continue;
    const i = pile.indexOf(inst);
    if (i >= 0) pile.splice(i, 1);
  }
  if (!b.piles[zone]) b.piles[zone] = [];
  b.piles[zone].push(inst);
  return inst;
}
function takeExisting(b, id, dest = 'hand') {
  const found = cards(b).find((c) => c.id === id);
  assert.ok(found, `牌堆中找不到真实实例：${id}`);
  return moveToZone(b, found, dest);
}
function onlyUniqueUids(b) {
  const list = cards(b).map((c) => c.uid);
  assert.equal(new Set(list).size, list.length, '牌堆实例 uid 必须唯一');
}

function newFight(protagonist, mechId, opts = {}) {
  const seed = opts.seed ?? 7101;
  const run = new Run(db, seed, {
    protagonist,
    mechId,
    bonds: opts.bonds || [],
    passives: opts.passives || [],
    ...(opts.scenarioId ? { scenarioId: opts.scenarioId } : {}),
  });
  if (opts.advanced?.length) {
    run.budget = 10000;
    for (const id of opts.advanced) {
      assert.ok(run.unlockBondAbility(id), `通过真实 budget 解锁进阶失败：${id}`);
    }
  }
  const encounter = enc(opts.encounterId || 'e1_gorzan');
  const b = new Battle({ run, encounter, db, rng: new Rng(seed * 19 + 5) });
  b.start();
  // 仅关闭随机暴击 / 让命中可复现；不替换实现或夹具。
  b.critChanceOf = () => 0;
  b.enemyCritChance = () => 0;
  b.hitChance = () => 1;
  return { run, b };
}

function foe(b, patch = {}) {
  const e = b.enemies[0];
  Object.assign(e, {
    hp: 1000000, maxHp: 1000000, def: 0, block: 0, spd: 0,
    statuses: {}, alive: true,
  }, patch);
  return e;
}
function quietBattle(b, { hp = 5000, fuel = 20 } = {}) {
  // 让长时序跨回合流转不被早期坠机 / 退场所打断；不改变本场要检查的流星状态机。
  for (const e of b.enemies) {
    e.hp = 1000000;
    e.maxHp = 1000000;
    e.def = 0;
    e.block = 0;
    e.spd = 0;
    e.alive = true;
    e.statuses = {};
  }
  b.v.hp = hp;
  b.fuel = fuel;
  b.v.block = 0;
  return b;
}
function giveHand(b, list) {
  b.piles.hand = list;
}
function playInst(b, inst, targetUid) {
  const i = b.piles.hand.indexOf(inst);
  assert.ok(i >= 0, '要打出的实例不在手牌中');
  const res = b.playCard(i, targetUid);
  assert.equal(res.ok, true, `playCard 失败：${res.reason}`);
  return res;
}
function setEnemyPlans(b, e, move) {
  e.move = move;
  e.plans = [move];
}
function useActualUnlock(b, mechId) {
  // 使用真实机体初始牌组/抽牌堆里的同一张解禁牌，只把它移到手牌；不凭空补卡。
  const unlock = takeExisting(b, mechDef(mechId).meteor.unlock, 'hand');
  b.v.energy = 99;
  playInst(b, unlock, b.enemies[0]?.uid);
  return unlock;
}

// =====================================================================
group('1. 数据总闸 / 新卡与旧数据');
// =====================================================================

test('buildDatabase 无警告；新增两张 meteor 效果已注册（真实模板可加载）', () => {
  assert.deepEqual(db.warnings, []);
  assert.ok(db.cards.has('meteor_unlock'));
  assert.ok(db.cards.has('meteor_rearm'));
  assert.equal(cardView(db, { id: 'meteor_unlock' }).unreducible, true);
  assert.equal(cardView(db, { id: 'meteor_rearm' }).unreducible, true);
  assert.equal(cardView(db, { id: 'final_meteor' }).unreducible, true);
});

test('新卡恰为 19 张；名称与原始定稿方向相符，效果类型被 buildDatabase 识别', () => {
  const expected = {
    rapid_fire_cannon: '速射机炮', pulse_ray: '脉冲射线', gatling_detonator: '加特林引爆器',
    brave_crusher_ray: '英勇粉碎射线', phoenix_strike: '流星技术·凤凰强袭', miclas_brute: '米克拉斯蛮力',
    miclas_brute_shock: '米克拉斯蛮力电击', windom_beam: '乌英达姆光束', windom_flame: '乌英达姆火焰放射',
    meteor_spacium_missile: '流星技术·斯卑修姆弹头导弹', meteor_blinger_fan: '流星技术·布灵格扇',
    meteor_spiral_wall: '流星技术·螺旋防御墙', meteor_phoenix_miracle: '流星技术·凤凰奇迹',
    spacium_warhead_volley: '斯卑修姆弹头弹齐射', twin_rapid_cannon: '联装速射机炮',
    phoenix_cannon: '凤凰加农炮', meteor_unlock: '流星技术解禁', meteor_rearm: '流星技术二次解禁',
    phantom_flight: '幻影飞行',
  };
  assert.equal(Object.keys(expected).length, 19);
  for (const [id, name] of Object.entries(expected)) {
    const def = db.cards.get(id);
    assert.ok(def, `缺少新卡 ${id}`);
    assert.equal(def.name, name, `${id} 名称`);
    assert.ok(Array.isArray(def.effects) && def.effects.length > 0, `${id} 应有效果`);
    for (const effect of def.effects) assert.equal(typeof effect.type, 'string', `${id} 效果类型`);
  }
  // 关键字段：3 费 / 消耗 / 每场一次 / 不可减费；幻影飞行 1 费 3 加速。
  for (const id of ['meteor_unlock', 'meteor_rearm']) {
    const c = db.cards.get(id);
    assert.equal(c.cost, 3, id);
    assert.equal(c.exhaust, true, id);
    assert.equal(c.oncePerBattle, true, id);
    assert.equal(c.unreducible, true, id);
  }
  assert.equal(db.cards.get('phantom_flight').cost, 1);
  assert.equal(db.cards.get('phantom_flight').type, 'skill');
  assert.deepEqual(db.cards.get('phantom_flight').effects, [{ type: 'status_self', status: 'haste', amount: 3 }]);
  assert.equal(db.cards.get('final_meteor').cost, 3);
  assert.equal(db.cards.get('final_meteor').unreducible, true);
});

test('19 张新卡 art 文件存在性（缺失只记美术待完成，不冒充功能通过）', () => {
  const ids = [
    'rapid_fire_cannon', 'pulse_ray', 'gatling_detonator', 'brave_crusher_ray', 'phoenix_strike',
    'miclas_brute', 'miclas_brute_shock', 'windom_beam', 'windom_flame', 'meteor_spacium_missile',
    'meteor_blinger_fan', 'meteor_spiral_wall', 'meteor_phoenix_miracle', 'spacium_warhead_volley',
    'twin_rapid_cannon', 'phoenix_cannon', 'meteor_unlock', 'meteor_rearm', 'phantom_flight',
  ];
  assert.equal(ids.length, 19);
  const missing = ids.filter((id) => !fs.existsSync(path.join(root, db.cards.get(id).art)));
  if (missing.length) warn(`美术待完成：新增 19 张卡中 ${missing.length} 张 art 文件当前不存在（${missing.join(', ')}）`);
  else console.log('INFO  19/19 新卡 art 文件已存在');
});

// =====================================================================
group('2. 两名主角的选择 / 初始机体 / 羁绊池（真实 meta）');
// =====================================================================

test('真实 meta：10000 光粒子可依次解锁两人，各扣 600；锁定与不足以实际函数为准', () => {
  const meta = emptyMeta();
  meta.light = 10000;
  for (const id of [MIRAI, SAKOMIZU]) {
    assert.equal(hero(id).locked, false, `${id} locked`);
    assert.equal(hero(id).unlockCost, 600, `${id} 原始解锁费`);
    assert.equal(protagonistUnlocked(meta, db, id), false, `${id} 解锁前`);
    const res = unlockProtagonist(meta, db, id);
    assert.deepEqual(res, { ok: true, cost: 600 }, `${id} unlockProtagonist`);
    assert.equal(protagonistUnlocked(meta, db, id), true, `${id} 解锁后`);
    assert.deepEqual(meta.protagonists[id].owned, [hero(id).mechs[0]], `${id} 初始拥有 T1`);
    assert.deepEqual(meta.protagonists[id].passives, [hero(id).passives[0]], `${id} 初始被动`);
  }
  assert.equal(meta.light, 8800);
  const ordered = orderedProtagonists(meta, db, 'glory');
  for (const id of [MIRAI, SAKOMIZU]) assert.ok(ordered.slice(0, 3).some((p) => p.id === id), `${id} 应排进已解锁组`);
  const poor = emptyMeta();
  poor.light = 599;
  for (const id of [MIRAI, SAKOMIZU]) {
    assert.equal(unlockProtagonist(poor, db, id).ok, false);
    assert.equal(protagonistUnlocked(poor, db, id), false);
  }
});

test('真实 meta：每人 mechList 四台且按 T1→T4，currentMech 初始为正确 T1', () => {
  const expected = {
    [MIRAI]: ['gan_wing', 'gan_loader', 'gan_booster', 'gan_strike_phoenix'],
    [SAKOMIZU]: ['sakomizu_cross', 'sakomizu_phoenix', 'sakomizu_hyper_vtol', 'sakomizu_phoenix_nest'],
  };
  for (const [id, ids] of Object.entries(expected)) {
    const meta = emptyMeta();
    meta.light = 10000;
    assert.equal(unlockProtagonist(meta, db, id).ok, true);
    const list = mechList(db, id);
    assert.deepEqual(list.map((m) => m.id), ids, `${id} mechList`);
    assert.deepEqual(list.map((m) => m.tier), [1, 2, 3, 4], `${id} tier 顺序`);
    assert.deepEqual(ownedMechIds(meta, db, id), [ids[0]], `${id} 解锁后仅初始 T1`);
    assert.equal(currentMech(meta, db, id).id, ids[0], `${id} currentMech`);
    const run = new Run(db, 8101, { protagonist: id });
    assert.equal(run.mechId, ids[0], `${id} 新 Run 默认 T1`);
    assert.equal(run.mech.id, ids[0]);
    assert.equal(run.mech.name, mechDef(ids[0]).name);
    assert.deepEqual(run.deck.map((c) => c.id), mechDef(ids[0]).deck, `${id} Run 初始牌组来自真实 T1`);
    assert.equal(run.name, hero(id).name);
    assert.deepEqual(run.passives, [hero(id).passives[0]], `${id} Run 默认第一条被动`);
    const b = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(99) });
    assert.doesNotThrow(() => b.start(), `${id} 真实主角开局`);
    assert.equal(b.v.maxHp, mechDef(ids[0]).maxHp);
    assert.equal(b.phase, 'vehicle');
  }
});

test('真实 bondPool：各恰 6 组、互不串线；12 条记录共 24 条普通/进阶描述', () => {
  const expected = {
    [MIRAI]: ['mirai_ryu', 'mirai_george', 'mirai_marina', 'mirai_midori', 'mirai_teppei', 'mirai_sakomizu'],
    [SAKOMIZU]: ['sakomizu_mirai', 'sakomizu_toriyama', 'sakomizu_misaki', 'sakomizu_serizawa', 'sakomizu_fujisawa', 'sakomizu_takenaka'],
  };
  for (const [id, ids] of Object.entries(expected)) {
    const run = new Run(db, 8102, { protagonist: id });
    assert.equal(run.maxBonds, 6, `${id} maxBonds`);
    assert.deepEqual(run.bondPool.map((b) => b.id), ids, `${id} bondPool`);
    assert.ok(run.bondPool.every((b) => b.protagonist === id));
    for (const b of run.bondPool) {
      assert.ok(b.name?.includes('·') && b.desc?.length > 0 && b.abilityName?.length > 0 && b.abilityDesc?.length > 0, `${b.id} 四条文案`);
    }
    const other = id === MIRAI ? 'sakomizu_mirai' : 'mirai_sakomizu';
    assert.equal(run.addBond(other), false, `${id} 不能拿到对方羁绊 ${other}`);
    assert.equal(run.bonds.length, 0);
  }
  const all = raw.bonds.bonds;
  assert.equal(db.bondList.length, 102, '既有 93 条 + 凤源六条 + 大空大地追加三条');
  assert.equal(db.bondList.filter((b) => [MIRAI, SAKOMIZU].includes(b.protagonist)).length, 12);
  assert.equal(all.length, 102);
});

test('两人各 5 项被动：名称/描述/费用与旧配置原文一致（未被新机体覆盖）', () => {
  const expected = {
    [MIRAI]: {
      passives: ['excellent_rookie', 'protected_something', 'future_days', 'flame_pattern', 'turayga_gun'],
      costs: [0, 120, 200, 320, 480],
    },
    [SAKOMIZU]: {
      passives: ['someday', 'director_duty', 'ultraman_wish', 'together', 'heartfelt_words'],
      costs: [0, 120, 200, 320, 480],
    },
  };
  const info = {
    excellent_rookie: ['优秀新人', '造成的伤害 +1，受到的伤害 -1。'],
    protected_something: ['保护了些什么', '战斗开始时，获得 2 层护盾强化。'],
    future_days: ['未来的每一天', '每回合开始时，有 40% 几率获得 2 回合加速。'],
    flame_pattern: ['火焰的图案', '使用攻击卡时，有 40% 几率对敌方施加 1 层炙蚀。'],
    turayga_gun: ['珍藏的图拉依伽枪', '奥特曼形态下每次耐久耗尽时，失去 1 个持续回合，恢复 10% 最大耐久，并在当回合手牌加入 1 张「伙伴的思念」：0 费，获得 1 回合爆发、10 点护盾，对敌方单体造成 15 点伤害。'],
    someday: ['终有一日', '战斗结束时获得的经费 +20%。'],
    director_duty: ['总监的责任', '获得羁绊时，有 33% 几率直接解锁该羁绊的进阶。'],
    ultraman_wish: ['回应奥特曼的期盼', '机体牌组追加 1 张「最终流星技术」：3 费，获得 2 回合爆发、2 回合弹药充足，自身获得 10 层炙蚀；第三、四幕关底战时增益 +1 回合、炙蚀 +100 层。'],
    together: ['一起去吧', '获得能源时，额外获得 1 层能源。'],
    heartfelt_words: ['衷心的话语', '能源大于 4 时，力量与炮火每回合不再衰减。'],
  };
  for (const [id, exp] of Object.entries(expected)) {
    const def = hero(id);
    assert.deepEqual(def.passives, exp.passives, `${id} passives`);
    assert.deepEqual(def.passiveCosts, exp.costs, `${id} passiveCosts`);
    assert.equal(def.passives.length, 5);
    for (const key of exp.passives) {
      assert.deepEqual(CFG.passiveInfo[key], { name: info[key][0], desc: info[key][1] }, `${id}/${key}`);
    }
  }
});

// =====================================================================
group('3. 八台真实机体配置 / 六台流星初始牌组 / 两张非流星');
// =====================================================================

const MECH_EXPECT = {
  gan_wing: {
    name: '雁-飞翼号', tier: 1, maxHp: 135, energy: 3, draw: 5, fuelBase: 3,
    deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'rapid_fire_cannon', 'miclas_brute', 'meteor_unlock', 'laser'],
    special: ['rapid_fire_cannon', 'meteor_unlock', 'meteor_spacium_missile'],
    meteor: { unlock: 'meteor_unlock', replace: ['rapid_fire_cannon'], cards: ['meteor_spacium_missile'] },
  },
  gan_loader: {
    name: '雁-装载号', tier: 2, maxHp: 155, energy: 3, draw: 5, fuelBase: 3,
    deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'pulse_ray', 'miclas_brute_shock', 'meteor_unlock', 'laser'],
    special: ['pulse_ray', 'meteor_unlock', 'meteor_blinger_fan'],
    meteor: { unlock: 'meteor_unlock', replace: ['pulse_ray'], cards: ['meteor_blinger_fan'] },
  },
  gan_booster: {
    name: '雁-推进号', tier: 3, maxHp: 180, energy: 3, draw: 5, fuelBase: 4,
    deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'gatling_detonator', 'windom_beam', 'meteor_unlock', 'laser'],
    special: ['gatling_detonator', 'meteor_unlock', 'meteor_spiral_wall'],
    meteor: { unlock: 'meteor_unlock', replace: ['gatling_detonator'], cards: ['meteor_spiral_wall'] },
  },
  gan_strike_phoenix: {
    name: '雁-强袭凤凰号', tier: 4, maxHp: 205, energy: 4, draw: 5, fuelBase: 4,
    deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'brave_crusher_ray', 'windom_flame', 'meteor_unlock'],
    special: ['brave_crusher_ray', 'phoenix_strike', 'meteor_unlock'],
    meteor: { unlock: 'meteor_unlock', replace: ['brave_crusher_ray'], cards: ['phoenix_strike'] },
  },
  sakomizu_cross: {
    name: '十字号', tier: 1, maxHp: 120, energy: 3, draw: 5, fuelBase: 3,
    deck: ['vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'spacium_warhead_volley', 'spacium_warhead_volley'],
    special: ['spacium_warhead_volley'],
  },
  sakomizu_phoenix: {
    name: '凤凰号', tier: 2, maxHp: 140, energy: 3, draw: 5, fuelBase: 3,
    deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'twin_rapid_cannon', 'meteor_unlock', 'meteor_rearm'],
    special: ['twin_rapid_cannon', 'meteor_unlock', 'meteor_rearm', 'meteor_blinger_fan', 'meteor_spacium_missile'],
    meteor: { unlock: 'meteor_unlock', rearm: 'meteor_rearm', replace: ['twin_rapid_cannon'], cards: ['meteor_blinger_fan', 'meteor_spacium_missile'] },
  },
  sakomizu_hyper_vtol: {
    name: '超光速喷气威托', tier: 3, maxHp: 160, energy: 3, draw: 5, fuelBase: 4,
    deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'spark8_cover', 'spark8_cover'],
    special: ['spark8_cover'],
  },
  sakomizu_phoenix_nest: {
    name: '凤凰巢', tier: 4, maxHp: 180, energy: 4, draw: 5, fuelBase: 4,
    deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'phoenix_cannon', 'meteor_unlock'],
    special: ['phoenix_cannon', 'meteor_unlock', 'meteor_phoenix_miracle'],
    meteor: { unlock: 'meteor_unlock', replace: ['phoenix_cannon'], cards: ['meteor_phoenix_miracle'] },
  },
};

test('八台新机体名称 / 阶级 / 耐久与建议一致，八套牌组与特殊卡引用齐全（BALANCE-BATCH-01 四台未来机11张）', () => {
  assert.equal(CFG.mechs.length, 64);
  for (const [id, exp] of Object.entries(MECH_EXPECT)) {
    const m = mechDef(id);
    assert.ok(m, `缺少机体 ${id}`);
    for (const key of ['name', 'tier', 'maxHp', 'energy', 'draw', 'fuelBase']) assert.equal(m[key], exp[key], `${id}.${key}`);
    assert.deepEqual(m.deck, exp.deck, `${id}.deck`);
    assert.deepEqual(m.special, exp.special, `${id}.special`);
    assert.equal(m.deck.length, hero(MIRAI).mechs.includes(id) ? 11 : 10, `${id} 初始牌组：BALANCE-BATCH-01 后未来四机11张，迫水四机仍10张`);
    for (const cid of [...m.deck, ...m.special]) assert.ok(db.cards.has(cid), `${id} 引用了不存在的卡 ${cid}`);
    assert.ok(m.assist?.id && m.assist?.name && m.assist?.desc, `${id} 协战配置`);
  }
  assert.deepEqual(hero(MIRAI).mechs, Object.keys(MECH_EXPECT).slice(0, 4));
  assert.deepEqual(hero(SAKOMIZU).mechs, Object.keys(MECH_EXPECT).slice(4));
});

test('六台流星机体 meteor 配置完全对应；强袭凤凰号 brave→凤凰强袭、凤凰号额外有 rearm', () => {
  const actualMeteor = CFG.mechs.filter((m) => m.meteor).map((m) => m.id).sort();
  assert.deepEqual(actualMeteor, [...METEOR_MECHS].sort());
  for (const id of METEOR_MECHS) {
    const m = mechDef(id);
    assert.deepEqual(m.meteor, MECH_EXPECT[id].meteor, `${id}.meteor`);
    assert.equal(m.meteor.unlock, 'meteor_unlock');
    assert.equal(m.deck.filter((x) => x === 'meteor_unlock').length, 1, `${id} 初始牌组恰一张解禁`);
    assert.ok(m.special.includes('meteor_unlock'), `${id} special 包含解禁`);
  }
  assert.deepEqual(mechDef('gan_strike_phoenix').meteor.replace, ['brave_crusher_ray']);
  assert.deepEqual(mechDef('gan_strike_phoenix').meteor.cards, ['phoenix_strike']);
  assert.equal(mechDef('sakomizu_phoenix').meteor.rearm, 'meteor_rearm');
  assert.equal(mechDef('sakomizu_phoenix').deck.filter((x) => x === 'meteor_rearm').length, 1);
  assert.ok(mechDef('sakomizu_phoenix').special.includes('meteor_rearm'));
  for (const id of METEOR_MECHS.filter((x) => x !== 'sakomizu_phoenix')) assert.equal(mechDef(id).meteor.rearm, undefined);
});

test('十字号 / 超光速喷气威托无 meteor、无解禁卡、无流星专属卡；非目标旧牌组未动', () => {
  for (const id of ['sakomizu_cross', 'sakomizu_hyper_vtol']) {
    const m = mechDef(id);
    assert.equal(m.meteor, undefined, `${id} meteor 必须不存在`);
    const allCards = [...m.deck, ...m.special];
    assert.equal(allCards.some((x) => /meteor_unlock|meteor_rearm|phantom_flight|meteor_[a-z_]+/.test(x)), false, `${id} 不应含流星卡`);
  }
});

// =====================================================================
group('4. 六台真实流星机体：解禁时点、换卡、幻影飞行');
// =====================================================================

test('六台真实机体各自实际 3 费打出初始解禁牌：悬置→下一回合窗口→到期，只换正确目标', () => {
  for (const mechId of METEOR_MECHS) {
    const spec = MECH_EXPECT[mechId].meteor;
    const { run, b } = newFight(MIRAI, mechId, { seed: 8200 + METEOR_MECHS.indexOf(mechId) });
    const e = b.enemies[0];
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    const before = cards(b).length;
    const unlock = takeExisting(b, 'meteor_unlock', 'hand');
    b.v.energy = 10;
    assert.equal(b.costOf(unlock), 3, `${mechId} 解禁基础费`);
    const deckJson = JSON.stringify(run.deck);
    playInst(b, unlock, e.uid);
    assert.equal(b.v.energy, 7, `${mechId} 实际扣 3`);
    assert.equal(b.meteorUnlockUsed, 1, `${mechId} used`);
    assert.equal(b.meteorPending, true, `${mechId} 只悬置`);
    assert.equal(b.meteorActive, false, `${mechId} 当回合不提前生效`);
    assert.ok(b.piles.exhaust.includes(unlock), `${mechId} 解禁进消耗堆`);
    assert.equal(countId(b, 'phantom_flight'), 0, `${mechId} 悬置时无幻影`);
    assert.equal(cards(b).length, before, `${mechId} 出消耗牌不复制`);

    // 下回合开始才激活（回合间随机攻击不作为断言对象）。
    b.endTurn();
    assert.equal(b.meteorActive, true, `${mechId} 下一回合激活`);
    assert.equal(b.meteorPending, false, `${mechId} pending cleared`);
    assert.equal(b.meteorUnlockUsed, 1);
    assert.equal(b.meteorUnlockLimit, 1);
    assert.equal(countId(b, 'phantom_flight'), 1, `${mechId} 固定一张幻影`);
    const phantom = cards(b).find((c) => c.id === 'phantom_flight');
    assert.equal(phantom.meteorPhantom, true);
    assert.equal(phantom.temp, true);
    if (spec.replace.length) {
      for (const old of spec.replace) assert.equal(countId(b, old), 0, `${mechId} ${old} 应全换走`);
      for (const mid of spec.cards) assert.ok(countId(b, mid) >= 1, `${mechId} 应出现 ${mid}`);
      if (mechId === 'sakomizu_phoenix') {
        assert.equal(countId(b, 'meteor_blinger_fan'), 1);
        assert.equal(countId(b, 'meteor_spacium_missile'), 1, '一张原卡 + 一张额外临时卡 = 2 张专属');
      } else {
        assert.equal(countId(b, spec.cards[0]), 1, `${mechId} 一张原卡原地变一张`);
      }
    } else {
      assert.equal(cards(b).filter((c) => /^meteor_(?!unlock$|rearm$)/.test(c.id)).length, 0, '强袭凤凰号不凭空生专属攻击卡');
    }
    onlyUniqueUids(b);
    assert.equal(JSON.stringify(run.deck), deckJson, `${mechId} 不改 run.deck`);
    for (const mid of spec.cards) assert.equal(run.deck.some((c) => c.id === mid), false, `${mechId} 临时卡不入 run.deck`);
    for (const ph of cards(b).filter((c) => c.id === 'phantom_flight')) assert.equal(run.deck.some((c) => c.id === ph.id), false);
  }
});

test('未解禁 / 仅悬置 / 窗口到期后：真实攻击照常命中；非流星机体注入解禁也不激活', () => {
  {
    const { run, b } = newFight(MIRAI, 'gan_wing');
    const e = b.enemies[0];
    foe(b, { hp: 1000, maxHp: 1000, spd: 0 });
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    b.v.hp = b.v.maxHp;
    b.enemyAct(e);
    assert.equal(b.v.hp, b.v.maxHp - 16, '未解禁的 8×2 实伤（ENEMY-MULTIHIT-BALANCE-01 哥尔赞巨爪已平衡）');
    const unlock = takeExisting(b, 'meteor_unlock', 'hand');
    b.v.energy = 10;
    playInst(b, unlock, e.uid);
    assert.equal(b.meteorPending, true);
    b.v.hp = b.v.maxHp;
    b.v.block = 0;
    b.enemyAct(e);
    assert.equal(b.v.hp, b.v.maxHp - 16, '待机当回合仍不回避8×2');
    b.v.hp = b.v.maxHp;
    b.v.block = 0;
    b.endTurn();
    assert.equal(b.meteorActive, true, '下回合开始激活');
    assert.equal(b.v.hp, b.v.maxHp - 16, '进入窗口前的敌方阶段仍会命中8×2，窗口不从待机当回合提前生效');
    // ENEMY-FIRE-POISON-01 合法新基线：真实rollIntent可能抽到带炙蚀的火焰招；本用例只验流星闪避多段。
    // 固定回无异常效果的巨爪，避免敌方随机火焰的非攻击炙蚀（即使闪避也仍结算）混入HP断言。
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    b.v.hp = b.v.maxHp;
    b.v.block = 0;
    b.enemyAct(e);
    assert.equal(b.v.hp, b.v.maxHp, '窗口内真实攻击被回避');
    b.endTurn();
    assert.equal(b.meteorActive, false, '该回合敌方阶段后到期');
    assert.equal(b.v.hp, b.v.maxHp, '窗口包含该回合敌方阶段，攻击被回避');
    b.v.hp = b.v.maxHp;
    b.v.block = 0;
    b.enemyAct(e);
    assert.equal(b.v.hp, b.v.maxHp - 16, '状态结束后恢复受击8×2');
    assert.equal(countId(b, 'phantom_flight'), 0);
  }
  for (const mechId of ['sakomizu_cross', 'sakomizu_hyper_vtol']) {
    const { run, b } = newFight(SAKOMIZU, mechId);
    const e = b.enemies[0];
    foe(b, { hp: 1000, maxHp: 1000, spd: 0 });
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    const illegal = card('meteor_unlock');
    b.piles.hand.push(illegal);
    b.v.energy = 10;
    playInst(b, illegal, e.uid);
    assert.equal(b.meteorPending, false, '非流星机体不进入待机');
    assert.equal(b.meteorActive, false);
    b.v.hp = b.v.maxHp;
    b.v.block = 0;
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    b.endTurn();
    assert.equal(b.meteorActive, false);
    assert.equal(countId(b, 'phantom_flight'), 0);
    assert.equal(b.v.hp, b.v.maxHp - 16, `${mechId} 不会 100% 回避（真实巨爪8×2命中）`);
  }
});

test('窗口 100% 回避多段（真实 巨爪 8×2）；非攻击 debuff 按口径仍结算', () => {
  const { b } = newFight(MIRAI, 'gan_wing');
  const e = foe(b);
  quietBattle(b);
  b.enemies[0].statuses = {};
  const claw = realMove('gorzan', 'claw');
  const cold = realMove('black_giras', 'cold');
  setEnemyPlans(b, e, claw);
  useActualUnlock(b, 'gan_wing');
  b.endTurn();
  assert.equal(b.meteorActive, true);
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  b.v.statuses = {};
  const before = b.v.hp;
  b.enemyAct(e);
  assert.equal(b.v.hp, before, '真实多段攻击全部回避');
  assert.equal(b.v.block, 0, '无其他护盾羁绊时不受击');
  assert.equal(b.fx.filter((f) => f.kind === 'assist' && f.id === 'meteor_technology').length >= 1, true);

  setEnemyPlans(b, e, cold);
  b.v.statuses = {};
  const hp2 = b.v.hp;
  b.enemyAct(e);
  assert.equal(b.v.hp, hp2, '带 debuff 的攻击伤害仍被回避');
  assert.equal(b.v.statuses.weak, 2, '非攻击效果仍按实现口径施加（记录口径，不当作闪避免疫）');

  setEnemyPlans(b, e, realMove('gorzan', 'lava'));
  b.v.statuses = {};
  const enemyFirepower = e.statuses.firepower || 0;
  const hp3 = b.v.hp;
  b.enemyAct(e);
  assert.equal(b.v.hp, hp3, '带自身强化效果的真实熔岩射线伤害仍被回避');
  assert.equal(e.statuses.firepower, enemyFirepower + 1, '敌方招式附带的自身增益仍结算（记录口径）');
});

test('幻影飞行：1 费真实出牌 +3 加速；用后同窗口不再补，变身后也不复活；未用则变身保留同一实例', () => {
  {
    const { b } = newFight(MIRAI, 'gan_wing');
    const e = foe(b);
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    useActualUnlock(b, 'gan_wing');
    b.endTurn();
    const ph = cards(b).find((c) => c.id === 'phantom_flight');
    assert.ok(ph);
    b.v.energy = 2;
    assert.equal(b.costOf(ph), 1);
    const beforeHaste = b.v.statuses.haste || 0;
    playInst(b, ph, e.uid);
    assert.equal(b.v.statuses.haste, beforeHaste + 3, '真实卡获得 3 层加速');
    assert.equal(countId(b, 'phantom_flight'), 0);
    assert.equal(b.ensureMeteorPhantom(), false);
    assert.equal(countId(b, 'phantom_flight'), 0, '用后不补');
    b.transform();
    assert.equal(countId(b, 'phantom_flight'), 0, '用后变身的 drawTigaHand 也不再补');
    b.endTurn();
    assert.equal(countId(b, 'phantom_flight'), 0);
  }
  {
    const { b } = newFight(MIRAI, 'gan_wing');
    const e = foe(b);
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    useActualUnlock(b, 'gan_wing');
    b.endTurn();
    const ph = cards(b).find((c) => c.id === 'phantom_flight');
    assert.ok(ph);
    const uid = ph.uid;
    b.transform();
    assert.equal(b.meteorActive, true, '窗口在变身后继续');
    const h = cards(b).filter((c) => c.id === 'phantom_flight');
    assert.equal(h.length, 1, '未用的幻影只保留一张');
    assert.equal(h[0].uid, uid, '同一实例');
    assert.equal(b.ensureMeteorPhantom(), false, '手牌已有同一实例时不重复放入');
    assert.equal(cards(b).filter((c) => c.id === 'phantom_flight').length, 1);
    b.endTurn();
    assert.equal(b.meteorActive, false);
    assert.equal(countId(b, 'phantom_flight'), 0);
  }
});

// =====================================================================
group('5. 换卡实例身份 / 四堆恢复 / 结束清理');
// =====================================================================

test('真实凤凰号换卡：原牌活动在任意一堆，都原地换 id、无复制无丢失，到期完整恢复', () => {
  for (const zone of ['hand', 'draw', 'discard', 'exhaust']) {
    const { run, b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { seed: 8300 + ['hand', 'draw', 'discard', 'exhaust'].indexOf(zone) });
    const e = b.enemies[0];
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    const original = cards(b).find((c) => c.id === 'twin_rapid_cannon');
    const uid = original.uid;
    moveToZone(b, original, zone);
    const unlock = takeExisting(b, 'meteor_unlock', 'hand');
    b.v.energy = 10;
    const deckJson = JSON.stringify(run.deck);
    playInst(b, unlock, e.uid);
    b.endTurn();
    assert.equal(b.meteorActive, true, zone);
    const all = cards(b);
    const sameUid = all.filter((c) => c.uid === uid);
    assert.equal(sameUid.length, 1, `${zone}: 原实例 uid 恰一个`);
    assert.equal(sameUid[0], original, `${zone}: 是同一对象`);
    assert.equal(original.id, 'meteor_blinger_fan', `${zone}: 原实例 id 被换`);
    assert.equal(sameUid[0].temp, undefined, `${zone}: 原实例仍是永久卡`);
    assert.equal(countId(b, 'twin_rapid_cannon'), 0, `${zone}: 原卡全部换出`);
    assert.equal(countId(b, 'meteor_blinger_fan'), 1, `${zone}: 一张布灵格扇`);
    assert.equal(countId(b, 'meteor_spacium_missile'), 1, `${zone}: 一张额外弹头导弹`);
    const extra = all.find((c) => c.id === 'meteor_spacium_missile');
    assert.notEqual(extra, original);
    assert.notEqual(extra.uid, uid);
    assert.equal(extra.temp, true);
    assert.equal(extra.meteorTemp, true);
    onlyUniqueUids(b);
    assert.equal(countId(b, 'phantom_flight'), 1);
    assert.equal(JSON.stringify(run.deck), deckJson, `${zone}: run.deck 不被污染`);
    b.endTurn();
    assert.equal(b.meteorActive, false, zone);
    assert.equal(countId(b, 'twin_rapid_cannon'), 1, `${zone}: 恢复一张原卡`);
    assert.equal(countId(b, 'meteor_blinger_fan'), 0, zone);
    assert.equal(countId(b, 'meteor_spacium_missile'), 0, zone);
    assert.equal(countId(b, 'phantom_flight'), 0, zone);
    const after = cards(b).filter((c) => c.uid === uid);
    assert.equal(after.length, 1, `${zone}: 恢复仍同实例`);
    assert.equal(after[0], original);
    assert.equal(original.id, 'twin_rapid_cannon');
    onlyUniqueUids(b);
    assert.ok(run.deck.some((c) => c.id === 'twin_rapid_cannon'));
    assert.equal(JSON.stringify(run.deck), deckJson);
  }
});

test('真实凤凰号：被换原卡在窗口内打出仍可恢复；额外临时卡用后不返还', () => {
  const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { seed: 8310 });
  const e = foe(b);
  quietBattle(b);
  setEnemyPlans(b, e, realMove('gorzan', 'claw'));
  const original = cards(b).find((c) => c.id === 'twin_rapid_cannon');
  useActualUnlock(b, 'sakomizu_phoenix');
  b.endTurn();
  assert.equal(b.meteorActive, true);
  assert.equal(original.id, 'meteor_blinger_fan');
  const temp = cards(b).find((c) => c.id === 'meteor_spacium_missile' && c.meteorTemp);
  moveToZone(b, original, 'hand');
  b.v.energy = 10;
  playInst(b, original, e.uid);
  assert.ok(b.piles.discard.includes(original), '非消耗原卡打出后进弃牌堆');
  if (temp) {
    moveToZone(b, temp, 'hand');
    b.v.energy = 10;
    playInst(b, temp, e.uid);
    assert.equal(cards(b).includes(temp), false, '临时卡打出后不留弃牌/消耗堆');
  }
  b.endTurn();
  assert.equal(b.meteorActive, false);
  assert.ok(cards(b).includes(original), '打出过的原卡不丢失');
  assert.equal(original.id, 'twin_rapid_cannon');
  assert.equal(countId(b, 'meteor_blinger_fan') + countId(b, 'meteor_spacium_missile') + countId(b, 'phantom_flight'), 0);
  assert.equal(countId(b, 'twin_rapid_cannon'), 1);
});

test('胜利 / 主动 finish 都清理窗口；新战斗无窗口、次数、换卡、幻影残留', () => {
  {
    const { run, b } = newFight(MIRAI, 'gan_wing', { seed: 8320 });
    const e = b.enemies[0];
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    useActualUnlock(b, 'gan_wing');
    b.endTurn();
    assert.equal(b.meteorActive, true);
    b.enemies.forEach((enemy) => { enemy.hp = 0; enemy.alive = false; });
    b.checkEnd();
    assert.equal(b.phase, 'won');
    assert.equal(b.meteorActive, false, '胜利清窗口');
    assert.equal(countId(b, 'phantom_flight'), 0);
    assert.equal(countId(b, 'meteor_spacium_missile'), 0);
    assert.equal(countId(b, 'rapid_fire_cannon'), 1, '胜利恢复原特殊卡');
    assert.ok(!run.deck.some((c) => ['phantom_flight', 'meteor_spacium_missile'].includes(c.id)));
    b.finish();
    const b2 = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(888) });
    b2.start();
    assert.equal(b2.meteorActive, false);
    assert.equal(b2.meteorPending, false);
    assert.equal(b2.meteorUnlockUsed, 0);
    assert.equal(b2.meteorUnlockLimit, 1);
    assert.equal(cards(b2).filter((c) => ['phantom_flight', 'meteor_spacium_missile'].includes(c.id)).length, 0);
    assert.deepEqual(b2.piles.hand.concat(b2.piles.draw, b2.piles.discard, b2.piles.exhaust).filter((c) => c.id === 'rapid_fire_cannon').length, 1);
  }
  {
    const { run, b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { seed: 8321 });
    const e = b.enemies[0];
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    useActualUnlock(b, 'sakomizu_phoenix');
    b.endTurn();
    assert.equal(b.meteorActive, true);
    b.finish();
    assert.equal(b.meteorActive, false, '主动 finish 清窗口');
    assert.equal(b.meteorPending, false);
    assert.equal(countId(b, 'phantom_flight') + countId(b, 'meteor_blinger_fan') + countId(b, 'meteor_spacium_missile'), 0);
    assert.equal(countId(b, 'twin_rapid_cannon'), 1);
    assert.ok(!run.deck.some((c) => ['phantom_flight', 'meteor_blinger_fan', 'meteor_spacium_missile'].includes(c.id)));
  }
  {
    const { b } = newFight(MIRAI, 'gan_wing', { seed: 8322 });
    const e = b.enemies[0];
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    const unlock = takeExisting(b, 'meteor_unlock', 'hand');
    b.v.energy = 10;
    playInst(b, unlock, e.uid);
    assert.equal(b.meteorPending, true);
    b.finish();
    assert.equal(b.meteorPending, false, '待机中 finish 也清 pending');
    assert.equal(b.meteorActive, false);
  }
});

// =====================================================================
group('6. 凤凰号二次解禁：两种顺序、两次窗口、第三次拒绝');
// =====================================================================

function assertCleanPhoenix(b, run, phase) {
  assert.equal(countId(b, 'meteor_unlock'), 1, `${phase}: 解禁仍只有一张`);
  assert.equal(countId(b, 'meteor_rearm'), 1, `${phase}: 二次解禁仍只有一张`);
  assert.equal(countId(b, 'twin_rapid_cannon') + countId(b, 'meteor_blinger_fan'), 1, `${phase}: 原特卡/替换卡恰一张实例`);
  onlyUniqueUids(b);
  assert.equal(run.deck.filter((c) => c.id === 'meteor_unlock').length, 1);
  assert.equal(run.deck.filter((c) => c.id === 'meteor_rearm').length, 1);
}

test('凤凰号先解禁后二次：3 费消耗每场一次，返还同一张解禁，两次后第三次拒绝，rearm 不重用', () => {
  const { run, b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { seed: 8401 });
  const e = foe(b);
  quietBattle(b);
  setEnemyPlans(b, e, realMove('gorzan', 'claw'));
  const unlock = takeExisting(b, 'meteor_unlock', 'hand');
  const rearm = takeExisting(b, 'meteor_rearm', 'hand');
  assert.equal(cards(b).filter((c) => ['meteor_unlock', 'meteor_rearm'].includes(c.id)).length, 2);
  b.v.energy = 10;
  assert.equal(b.costOf(unlock), 3);
  assert.equal(b.costOf(rearm), 3);
  playInst(b, unlock, e.uid);
  assert.equal(b.v.energy, 7, '解禁真实扣 3');
  assert.equal(b.meteorPending, true);
  assert.equal(b.meteorUnlockUsed, 1);
  assert.equal(b.meteorUnlockLimit, 1);
  assert.ok(b.piles.exhaust.includes(unlock));
  playInst(b, rearm, e.uid);
  assert.equal(b.v.energy, 4, '二次解禁真实扣 3');
  assert.equal(b.meteorUnlockLimit, 2, '上限 1→2');
  assert.equal(b.meteorUnlockUsed, 1);
  assert.equal(b.meteorActive, false, 'rearm 不提前开窗');
  assert.equal(b.meteorPending, true, '原有 pending 保持');
  assert.ok(b.piles.exhaust.includes(rearm));
  assert.ok(b.piles.exhaust.includes(unlock), 'pending 中不立刻复制/返还');
  assert.equal(b.cardsUsedOncePerBattle.has('meteor_rearm'), true);
  assertCleanPhoenix(b, run, '首次悬置');

  b.endTurn();
  assert.equal(b.meteorActive, true, '第一窗口');
  assert.equal(b.meteorUnlockUsed, 1);
  assert.ok(b.piles.exhaust.includes(unlock), '第一窗口内解禁仍只在消耗堆');
  assert.equal(countId(b, 'meteor_unlock'), 1);
  b.endTurn();
  assert.equal(b.meteorActive, false, '第一窗口到期');
  assert.ok(b.piles.hand.includes(unlock), '此时才从消耗堆返还同一张解禁');
  assert.ok(!b.piles.exhaust.includes(unlock));
  assert.ok(b.piles.exhaust.includes(rearm), 'rearm 不返还');
  assertCleanPhoenix(b, run, '第一窗口结束');

  b.v.energy = 10;
  playInst(b, unlock, e.uid);
  assert.equal(b.v.energy, 7);
  assert.equal(b.meteorUnlockUsed, 2);
  assert.equal(b.meteorPending, true);
  assert.ok(b.piles.exhaust.includes(unlock));
  b.endTurn();
  assert.equal(b.meteorActive, true, '第二窗口');
  assert.equal(b.meteorUnlockUsed, 2);
  b.endTurn();
  assert.equal(b.meteorActive, false, '第二窗口到期');
  assert.equal(b.meteorPending, false);
  assert.ok(b.piles.exhaust.includes(unlock), '第二次用后不再返还');
  assert.equal(b.piles.hand.includes(unlock), false);
  assertCleanPhoenix(b, run, '第二窗口结束');

  // 无合法第三张：人为把一张同名卡塞进手，专用次数门仍要拒绝实际 playCard。
  const forcedUnlock = card('meteor_unlock');
  b.piles.hand.push(forcedUnlock);
  b.v.energy = 99;
  const idx = b.piles.hand.indexOf(forcedUnlock);
  const denied = b.canPlay(idx);
  assert.equal(denied.ok, false);
  assert.match(denied.reason, /次数已用尽/);
  const res = b.playCard(idx, e.uid);
  assert.equal(res.ok, false);
  assert.equal(b.v.energy, 99, '被拒时不扣能量');
  assert.equal(b.meteorUnlockUsed, 2);
  assert.equal(b.meteorPending, false);
  b.piles.hand.splice(b.piles.hand.indexOf(forcedUnlock), 1);
  assertCleanPhoenix(b, run, '第三次拒绝');

  const forcedRearm = card('meteor_rearm');
  b.piles.hand.push(forcedRearm);
  b.v.energy = 99;
  const reused = b.playCard(b.piles.hand.indexOf(forcedRearm), e.uid);
  assert.equal(reused.ok, false, '同场第二次二次解禁被 oncePerBattle 拒绝');
  assert.match(reused.reason, /每场战斗限用一次/);
  b.piles.hand.splice(b.piles.hand.indexOf(forcedRearm), 1);
});

test('凤凰号先二次后解禁：rearm 先只涨上限；第一窗口结束返还解禁，再开第二窗口，最多两次', () => {
  const { run, b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { seed: 8402 });
  const e = foe(b);
  quietBattle(b);
  setEnemyPlans(b, e, realMove('gorzan', 'claw'));
  const unlock = takeExisting(b, 'meteor_unlock', 'hand');
  const rearm = takeExisting(b, 'meteor_rearm', 'hand');
  b.v.energy = 10;
  playInst(b, rearm, e.uid);
  assert.equal(b.v.energy, 7, 'rearm 真实扣 3');
  assert.equal(b.meteorUnlockLimit, 2);
  assert.equal(b.meteorUnlockUsed, 0);
  assert.equal(b.meteorActive, false);
  assert.equal(b.meteorPending, false);
  assert.ok(b.piles.hand.includes(unlock), '尚未使用解禁，不应抓回/复制');
  assert.ok(b.piles.exhaust.includes(rearm));
  assert.equal(countId(b, 'meteor_unlock'), 1);
  playInst(b, unlock, e.uid);
  assert.equal(b.v.energy, 4);
  assert.equal(b.meteorUnlockUsed, 1);
  assert.equal(b.meteorPending, true);
  b.endTurn();
  assert.equal(b.meteorActive, true, '第一窗口');
  assert.equal(b.meteorUnlockUsed, 1);
  b.endTurn();
  assert.equal(b.meteorActive, false);
  assert.ok(b.piles.hand.includes(unlock), '第一次窗口结束返还解禁');
  assert.ok(!b.piles.hand.includes(rearm));
  assertCleanPhoenix(b, run, '第一窗口到期');
  b.v.energy = 10;
  playInst(b, unlock, e.uid);
  assert.equal(b.v.energy, 7);
  assert.equal(b.meteorUnlockUsed, 2);
  b.endTurn();
  assert.equal(b.meteorActive, true, '第二窗口');
  b.endTurn();
  assert.equal(b.meteorActive, false, '第二窗口到期');
  assert.equal(b.meteorPending, false);
  assert.ok(b.piles.exhaust.includes(unlock));
  assert.equal(b.piles.hand.includes(unlock), false);
  assertCleanPhoenix(b, run, '第二窗口到期');
  const forced = card('meteor_unlock');
  b.piles.hand.push(forced);
  b.v.energy = 99;
  assert.equal(b.playCard(b.piles.hand.indexOf(forced), e.uid).ok, false, '第三次仍被拒');
  b.piles.hand.splice(b.piles.hand.indexOf(forced), 1);
});

// =====================================================================
group('7. 24 条真实羁绊效果：未来 6 组');
// =====================================================================

test('mirai_ryu：首次攻击命中 +1 力量（多段只一次、下回合再触发）；首次入奥特曼 +5 盾', () => {
  {
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_ryu'], seed: 8501 });
    const e = foe(b);
    b.v.energy = 30;
    giveHand(b, [card('vulcan'), card('laser')]);
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(b.v.statuses.strength, 1, '多段火神炮只触发一次力量');
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(b.v.statuses.strength, 1, '同回合第二张不再触发');
    b.beginPlayerTurn();
    b.v.energy = 30;
    giveHand(b, [card('laser')]);
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(b.v.statuses.strength, 2, '下回合首次命中再次触发');
  }
  {
    const plain = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_ryu'], seed: 8502 });
    plain.b.transform();
    assert.equal(plain.b.tiga.block, 0, '未解锁进阶不应获得护盾');
    const adv = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_ryu'], advanced: ['mirai_ryu'], seed: 8503 });
    adv.b.v.block = 0;
    adv.b.transform();
    assert.equal(adv.b.tiga.block, 5, '首次进入奥特曼阶段 +5 盾');
  }
});

test('mirai_george：首次远程攻击卡命中 +3（火/光、多段只一次、物理不算、下回合重置）；首次防御卡后 +1 锐视', () => {
  {
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_george'], seed: 8504 });
    const e = foe(b);
    b.v.energy = 30;
    giveHand(b, [card('vulcan'), card('laser'), card('solid_shot')]);
    let hp = e.hp;
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(hp - e.hp, 18 + 3, '火神炮 6×3 只追加一次 3');
    hp = e.hp;
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(hp - e.hp, 7, '同回合第二次远程命中不再追加');
    hp = e.hp;
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(hp - e.hp, 8, '物理实心弹不是远程，不会获得 +3');
    b.beginPlayerTurn();
    b.v.energy = 30;
    giveHand(b, [card('laser')]);
    hp = e.hp;
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(hp - e.hp, 7 + 3, '下一回合规置后可再次触发');
    b.beginPlayerTurn();
    b.v.energy = 30;
    giveHand(b, [card('solid_shot'), card('laser')]);
    hp = e.hp;
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(hp - e.hp, 8, '新回合先打物理仍不触发');
    hp = e.hp;
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(hp - e.hp, 7 + 3, '物理不消耗本回合远程首次，随后首次光线追加 3');
  }
  {
    const plain = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_george'], seed: 8505 });
    plain.b.v.energy = 20;
    giveHand(plain.b, [card('evade')]);
    playInst(plain.b, plain.b.piles.hand[0]);
    assert.equal(plain.b.v.statuses.keen_sight, undefined, '未进阶 AMIGO 不生效');
    const adv = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_george'], advanced: ['mirai_george'], seed: 8506 });
    adv.b.v.energy = 20;
    giveHand(adv.b, [card('evade'), card('evade')]);
    playInst(adv.b, adv.b.piles.hand[0]);
    assert.equal(adv.b.v.statuses.keen_sight, 1);
    adv.b.v.energy = 20;
    playInst(adv.b, adv.b.piles.hand[0]);
    assert.equal(adv.b.v.statuses.keen_sight, 1, '同回合第二次防御卡不叠加');
  }
});

test('mirai_marina：首次受真实敌方攻击后 +1 锐视（多段一次）；首次成功闪避抽 1（无进阶不抽）', () => {
  {
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_marina'], seed: 8507 });
    const e = foe(b);
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    b.v.hp = b.v.maxHp;
    b.enemyAct(e);
  assert.equal(b.v.statuses.keen_sight, 1, '8×2 只 +1 锐视');
    b.v.hp = b.v.maxHp;
    b.enemyAct(e);
    assert.equal(b.v.statuses.keen_sight, 1, '同回合第二击不再叠加');
  }
  {
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_marina'], seed: 8508 });
    const e = foe(b);
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    const marker = card('laser');
    b.piles.draw = [marker];
    b.piles.discard = [];
    b.v.hp = b.v.maxHp;
    b.nextEnemyDodgeChances = [100, 100];
    b.enemyAct(e);
    assert.equal(b.v.hp, b.v.maxHp, '燕子式闪避确实成功');
    assert.ok(!b.piles.hand.includes(marker), '未解锁进阶：闪避成功但不抽牌');
    const marker2 = card('laser');
    b.piles.draw = [marker2];
    b.enemyAct(e);
    assert.ok(!b.piles.hand.includes(marker2), '每回合只抽一次');
  }
  {
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_marina'], advanced: ['mirai_marina'], seed: 8509 });
    const e = foe(b);
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    const marker = card('laser');
    b.piles.draw = [marker];
    b.piles.discard = [];
    b.v.hp = b.v.maxHp;
    b.nextEnemyDodgeChances = [100, 100];
    b.enemyAct(e);
    assert.ok(b.piles.hand.includes(marker), '进阶：首次成功闪避抽 1（多段一次）');
    const marker2 = card('laser');
    b.piles.draw = [marker2];
    b.enemyAct(e);
    assert.ok(!b.piles.hand.includes(marker2), '同回合第二次闪避不再抽');
  }
  {
    // 流星技术窗口的 100% 回避也必须走同一个成功闪避事件，而不是绕过羁绊。
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_marina'], advanced: ['mirai_marina'], seed: 85091 });
    const e = foe(b);
    quietBattle(b);
    useActualUnlock(b, 'gan_wing');
    b.endTurn();
    assert.equal(b.meteorActive, true);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    const marker = card('laser');
    const marker2 = card('laser');
    b.piles.draw = [marker, marker2];
    b.piles.discard = [];
    const hp = b.v.hp = b.v.maxHp;
    const handBefore = b.piles.hand.length;
    b.enemyAct(e);
    assert.equal(b.v.hp, hp, '流星窗口回避真实多段');
    assert.equal(b.piles.hand.length, handBefore + 1, '本次多段攻击只抽一张');
    assert.equal(b.piles.draw.length, 1, '抽牌堆恰少一张（真实抽牌而非伪造计数）');
    assert.equal(b.piles.hand.includes(marker) || b.piles.hand.includes(marker2), true, '抽到的是刚放入的真实牌');
    const handAfter = b.piles.hand.length;
    b.enemyAct(e);
    assert.equal(b.v.hp, hp, '同一窗口第二次攻击也回避');
    assert.equal(b.piles.hand.length, handAfter, '同回合第二次成功闪避不再抽牌');
    assert.equal(b.piles.draw.length, 1, '抽牌堆没有再次减少');
  }
});

test('mirai_midori：首次获得护盾额外 +2 不递归；第 4 玩家回合首 +1 能量、每场一次', () => {
  {
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_midori'], seed: 8510 });
    b.v.block = 0;
    b.gainBlock(b.v, 5);
    assert.equal(b.v.block, 7, '5 + 2，若递归会继续膨胀');
    b.gainBlock(b.v, 5);
    assert.equal(b.v.block, 12, '同回合第二次只加基础 5');
    assert.equal(b.fx.filter((f) => f.kind === 'bond' && f.name === '勇气的咒语').length, 1);
  }
  {
    const plain = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_midori'], seed: 8511 });
    for (let i = 0; i < 4; i += 1) plain.b.beginPlayerTurn();
    assert.equal(plain.b.v.statuses.energy, undefined, '未进阶不触发四分钟');
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_midori'], advanced: ['mirai_midori'], seed: 8512 });
    while (b.playerTurns < 4) {
      if (b.playerTurns === 3) assert.equal(b.v.statuses.energy, undefined, '第三回合前尚无能源');
      b.beginPlayerTurn();
    }
    assert.equal(b.playerTurns, 4);
    assert.equal(b.v.statuses.energy, 1, '第 4 个玩家回合开始 +1 层能源');
    b.beginPlayerTurn();
    assert.equal(b.v.statuses.energy, 1, '每场一次，不因第 5 回合再加');
  }
});

test('mirai_teppei：首次打有强化敌人 +3 不递归；首次技能后 +3 盾每回合一次', () => {
  {
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_teppei'], seed: 8513 });
    const e = foe(b);
    e.statuses = { strength: 2 };
    b.v.energy = 30;
    giveHand(b, [card('vulcan'), card('vulcan')]);
    let hp = e.hp;
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(hp - e.hp, 18 + 3, '真实火神炮 6×3 多段只额外 +3，不递归');
    hp = e.hp;
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(hp - e.hp, 18, '同回合第二次攻击不再额外');
  }
  {
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_teppei'], advanced: ['mirai_teppei'], seed: 8514 });
    b.v.energy = 30;
    b.v.block = 0;
    giveHand(b, [card('evade'), card('evade')]);
    playInst(b, b.piles.hand[0]);
    assert.equal(b.v.block, 11, '真实防御机动 8 + 羁绊 3；不自递归');
    b.v.energy = 30;
    playInst(b, b.piles.hand[0]);
    assert.equal(b.v.block, 19, '同回合第二张技能只加基础 8');
  }
});

test('mirai_sakomizu：首次防御卡 +1 力量；首次命中时有先用技能则 +1 护盾强化（每回合一次）', () => {
  {
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_sakomizu'], seed: 8515 });
    b.v.energy = 30;
    giveHand(b, [card('evade'), card('evade')]);
    playInst(b, b.piles.hand[0]);
    assert.equal(b.v.statuses.strength, 1);
    b.v.energy = 30;
    playInst(b, b.piles.hand[0]);
    assert.equal(b.v.statuses.strength, 1, '每回合一次');
  }
  {
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_sakomizu'], advanced: ['mirai_sakomizu'], seed: 8516 });
    const e = foe(b);
    b.v.energy = 30;
    giveHand(b, [card('evade'), card('vulcan'), card('vulcan')]);
    playInst(b, b.piles.hand[0]);
    assert.equal(b.v.statuses.dexterity, undefined, '只使用技能未命中还不给');
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(b.v.statuses.dexterity, 1, '真实多段攻击只给一次护盾强化');
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(b.v.statuses.dexterity, 1, '同回合第二次攻击命中不再叠加');
  }
  {
    const { b } = newFight(MIRAI, 'gan_wing', { bonds: ['mirai_sakomizu'], advanced: ['mirai_sakomizu'], seed: 8517 });
    const e = foe(b);
    b.v.energy = 30;
    giveHand(b, [card('laser')]);
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(b.v.statuses.dexterity, undefined, '未先用技能不触发进阶');
  }
});

// =====================================================================
group('8. 24 条真实羁绊效果：迫水 6 组');
// =====================================================================

test('sakomizu_mirai：首次防御卡 +1 锐视；进阶战斗开始 +3 护盾', () => {
  {
    const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_mirai'], seed: 8520 });
    b.v.energy = 30;
    giveHand(b, [card('evade'), card('evade')]);
    playInst(b, b.piles.hand[0]);
    assert.equal(b.v.statuses.keen_sight, 1);
    b.v.energy = 30;
    playInst(b, b.piles.hand[0]);
    assert.equal(b.v.statuses.keen_sight, 1, '每回合一次');
  }
  {
    const plain = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_mirai'], seed: 8521 });
    assert.equal(plain.b.v.block, 0, '未进阶无开场护盾');
    const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_mirai'], advanced: ['sakomizu_mirai'], seed: 8522 });
    assert.equal(b.v.block, 3, '战斗开始 +3 护盾');
    b.applyMiraiShingoStartBonds();
    assert.equal(b.v.block, 3, '同场不重复发');
  }
});

test('sakomizu_toriyama：回合结束未用攻击卡 +3 盾（攻击回合不发）；每场首次技能后 +1 锐视', () => {
  {
    const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_toriyama'], seed: 8523 });
    b.v.block = 0;
    b.usedAttackCardThisTurn = false;
    b.applyEndTurnBonds();
    assert.equal(b.v.block, 3, '未用攻击卡时回合结束 +3');
    b.v.block = 0;
    b.usedAttackCardThisTurn = true;
    b.applyEndTurnBonds();
    assert.equal(b.v.block, 0, '用了攻击卡的回合不发');
  }
  {
    const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_toriyama'], advanced: ['sakomizu_toriyama'], seed: 8524 });
    b.v.energy = 30;
    giveHand(b, [card('evade'), card('evade')]);
    playInst(b, b.piles.hand[0]);
    assert.equal(b.v.statuses.keen_sight, 1);
    b.v.energy = 30;
    playInst(b, b.piles.hand[0]);
    assert.equal(b.v.statuses.keen_sight, 1, '第二张技能同场不再给（每场一次）');
  }
});

test('sakomizu_misaki：首次真实受 debuff +3 盾；首次特殊卡后 +1 能源，同回合第二次不再加', () => {
  {
    const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_misaki'], seed: 8525 });
    b.v.block = 0;
    b.addStatus(b.v, 'weak', 1);
    assert.equal(b.v.block, 3, '真实 debuff 施加成功 → +3 盾');
    assert.equal(b.v.statuses.weak, 1);
    b.addStatus(b.v, 'weak', 1);
    assert.equal(b.v.statuses.weak, 2, 'debuff 仍正常叠加');
    assert.equal(b.v.block, 3, '同回合第二次不再给盾');
  }
  {
    const dummy = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_misaki'], advanced: ['sakomizu_misaki'], seed: 8526 });
    dummy.b.v.energy = 10;
    giveHand(dummy.b, [card('phantom_flight')]);
    playInst(dummy.b, dummy.b.piles.hand[0]);
    assert.equal(dummy.b.v.statuses.energy, undefined, '不在 mech.special 的幻影飞行不算特殊卡');
    const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_misaki'], advanced: ['sakomizu_misaki'], seed: 8527 });
    const e = foe(b);
    b.v.energy = 30;
    giveHand(b, [card('twin_rapid_cannon'), card('twin_rapid_cannon')]);
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(b.v.statuses.energy, 1, '特殊卡后 +1 层能源');
    b.v.energy = 30;
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(b.v.statuses.energy, 1, '同回合第二次特殊卡不再加');
  }
});

test('sakomizu_serizawa：首次真实受攻击后 +1 力量（多段一次）；每场首次击杀 +5 盾', () => {
  {
    const { b } = newFight(SAKOMIZU, 'sakomizu_cross', { bonds: ['sakomizu_serizawa'], seed: 8528 });
    const e = foe(b);
    quietBattle(b);
    setEnemyPlans(b, e, realMove('gorzan', 'claw'));
    b.v.hp = b.v.maxHp;
    b.enemyAct(e);
  assert.equal(b.v.statuses.strength, 1, '多段 8×2 只 +1 力量');
    b.v.hp = b.v.maxHp;
    b.enemyAct(e);
    assert.equal(b.v.statuses.strength, 1, '同回合第二击不再加');
  }
  {
    const plain = newFight(SAKOMIZU, 'sakomizu_cross', { bonds: ['sakomizu_serizawa'], encounterId: 'e1_gorzan_melba', seed: 8529 });
    const [a, c] = plain.b.enemies;
    Object.assign(a, { hp: 1, maxHp: 1, def: 0, block: 0, statuses: {}, alive: true });
    Object.assign(c, { hp: 1, maxHp: 1, def: 0, block: 0, statuses: {}, alive: true });
    plain.b.v.energy = 20;
    giveHand(plain.b, [card('laser'), card('laser')]);
    playInst(plain.b, plain.b.piles.hand[0], a.uid);
    assert.equal(plain.b.v.block, 0, '未进阶击杀不 grant');
    const { b } = newFight(SAKOMIZU, 'sakomizu_cross', { bonds: ['sakomizu_serizawa'], advanced: ['sakomizu_serizawa'], encounterId: 'e1_gorzan_melba', seed: 8530 });
    const [a2, c2] = b.enemies;
    for (const e of [a2, c2]) Object.assign(e, { hp: 1, maxHp: 1, def: 0, block: 0, statuses: {}, alive: true });
    b.v.energy = 20;
    giveHand(b, [card('laser'), card('laser')]);
    playInst(b, b.piles.hand[0], a2.uid);
    assert.equal(b.v.block, 5, '本场首次击杀 +5 盾');
    b.v.energy = 20;
    playInst(b, b.piles.hand[0], c2.uid);
    assert.equal(b.v.block, 5, '第二次击杀不再给盾');
  }
});

test('sakomizu_fujisawa：首次特殊卡 -1 费（打出才消耗）；进阶首次特殊卡命中 +3，不递归', () => {
  {
    const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_fujisawa'], seed: 8531 });
    const e = foe(b);
    b.v.energy = 10;
    giveHand(b, [card('twin_rapid_cannon'), card('twin_rapid_cannon')]);
    assert.equal(b.costOf(b.piles.hand[0]), 1, '真实特殊卡 2→1');
    assert.equal(b.costOf(b.piles.hand[1]), 1, '只是查看报价不消耗机会');
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(b.v.energy, 9, '实际扣折后 1');
    assert.equal(b.costOf(b.piles.hand[0]), 2, '本场首次用后恢复原价');
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(b.v.energy, 7);
  }
  {
    const plain = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_fujisawa'], seed: 8532 });
    const e = foe(plain.b);
    plain.b.v.energy = 30;
    giveHand(plain.b, [card('twin_rapid_cannon')]);
    let hp = e.hp;
    playInst(plain.b, plain.b.piles.hand[0], e.uid);
    assert.equal(hp - e.hp, 8 * 3, '未进阶无 +3');
    const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_fujisawa'], advanced: ['sakomizu_fujisawa'], seed: 8533 });
    const e2 = foe(b);
    b.v.energy = 30;
    giveHand(b, [card('twin_rapid_cannon'), card('meteor_blinger_fan')]);
    hp = e2.hp;
    playInst(b, b.piles.hand[0], e2.uid);
    assert.equal(hp - e2.hp, 8 * 3 + 3, '特殊卡命中一次额外 3，不递归');
    hp = e2.hp;
    b.v.energy = 30;
    playInst(b, b.piles.hand[0], e2.uid);
    // 第二张是真实特殊卡（布灵格扇，物理）：本体 10+8；炮火 1 不影响物理。
    assert.equal(hp - e2.hp, 10 + 8, '同回合第二次特殊卡命中不再 +3');
  }
});

test('sakomizu_takenaka：首次真实跌破 50% +1 护盾强化；首次 3 费特殊卡返还 1 点能量（低费不消耗机会）', () => {
  {
    // 用没有"受击给盾"协战的十字号隔离本羁绊，避免凤凰的涂装干扰血量断言。
    const { b } = newFight(SAKOMIZU, 'sakomizu_cross', { bonds: ['sakomizu_takenaka'], seed: 8534 });
    const e = foe(b);
    b.v.hp = Math.floor(b.v.maxHp / 2);
    b.v.statuses = {};
    b.dealDamage(b.v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.ok(b.v.hp * 2 < b.v.maxHp);
    assert.equal(b.v.statuses.dexterity, 1, '跌破 50% 当次给 1 层护盾强化');
    const hp = b.v.hp;
    b.dealDamage(b.v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(b.v.hp, hp - 1);
    assert.equal(b.v.statuses.dexterity, 1, '本场只触发一次');
  }
  {
    const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_takenaka'], advanced: ['sakomizu_takenaka'], seed: 8535 });
    const e = foe(b);
    b.v.energy = 40;
    giveHand(b, [card('twin_rapid_cannon'), card('meteor_rearm'), card('meteor_unlock')]);
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(b.v.energy, 38, '2 费特殊卡只付基础 2 费，不触发返还，也不消耗首次 3+ 机会');
    assert.equal(b.v.statuses.energy, undefined);
    b.v.energy = 40;
    playInst(b, b.piles.hand[0], e.uid);
    // brief 用字为“返还1点能量”，不是“获得1层能源”。返还应立即增加可支配的 actor.energy。
    assert.equal(b.v.energy, 38, '3 费特殊卡扣 3 后应返还 1 点可支配能量：40-3+1=38');
    assert.equal(b.v.statuses.energy, undefined, '不应改成增加“能源”增益层');
    b.v.energy = 40;
    playInst(b, b.piles.hand[0], e.uid);
    assert.equal(b.v.energy, 37, '每场一次：第二张 3 费特殊卡只扣 3，不再返还');
    assert.equal(b.v.statuses.energy, undefined);

    // 「一起去吧」只响应“获得能源状态”；返还行动能量不应被它额外放大。
    const wt = newFight(SAKOMIZU, 'sakomizu_phoenix', {
      bonds: ['sakomizu_takenaka'], advanced: ['sakomizu_takenaka'], passives: ['together'], seed: 8536,
    });
    const ew = foe(wt.b);
    wt.b.v.energy = 20;
    giveHand(wt.b, [card('meteor_rearm')]);
    playInst(wt.b, wt.b.piles.hand[0], ew.uid);
    assert.equal(wt.b.v.energy, 18, '返回 1 点行动能量：20-3+1=18，不被一起去吧再额外加');
    assert.equal(wt.b.v.statuses.energy, undefined, '不产生能源状态');
  }
});

// =====================================================================
group('9. 四个真实 GUYS 协战钩子');
// =====================================================================

test('十字号·防卫军战斗机群：每回合首次攻击命中 +3 火力，多段一次、下回合重置', () => {
  const { b } = newFight(SAKOMIZU, 'sakomizu_cross', { seed: 8601 });
  const e = foe(b);
  b.v.energy = 30;
  giveHand(b, [card('vulcan'), card('laser')]);
  let hp = e.hp;
  playInst(b, b.piles.hand[0], e.uid);
  assert.equal(hp - e.hp, 18 + 3, '真实火神炮 6×3 多段只触一次协战');
  hp = e.hp;
  playInst(b, b.piles.hand[0], e.uid);
  assert.equal(hp - e.hp, 7, '同回合第二击无追加');
  b.beginPlayerTurn();
  b.v.energy = 30;
  giveHand(b, [card('laser')]);
  hp = e.hp;
  playInst(b, b.piles.hand[0], e.uid);
  assert.equal(hp - e.hp, 7 + 3, '下回合首次命中再次触发');
});

test('凤凰号·凤凰的涂装：真实多段受击当回合只触一次 +3 盾（首段后得到可吸收后续）', () => {
  const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { seed: 8602 });
  const e = foe(b);
  quietBattle(b);
  setEnemyPlans(b, e, realMove('gorzan', 'claw'));
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  b.enemyAct(e);
  assert.equal(b.v.hp, b.v.maxHp - 13, '8×2：第一段实伤 8，触发新护盾3后第二段吸收3实伤5，总损13');
  assert.equal(b.v.block, 0);
  assert.equal(b.fx.filter((f) => f.kind === 'assist' && f.id === 'phoenix_paint').length, 1, '多段只发一次盾');
  b.enemyAct(e);
  assert.equal(b.fx.filter((f) => f.kind === 'assist' && f.id === 'phoenix_paint').length, 1, '同回合第二击不再发');
});

test('超光速喷气威托·超光速移动装置：真实一次多段受击后只 +1 加速', () => {
  const { b } = newFight(SAKOMIZU, 'sakomizu_hyper_vtol', { seed: 8603 });
  const e = foe(b);
  quietBattle(b);
  setEnemyPlans(b, e, realMove('gorzan', 'claw'));
  b.v.hp = b.v.maxHp;
  b.v.statuses = {};
  b.enemyAct(e);
  assert.equal(b.v.statuses.haste, 1, '两段受击只一层加速');
  b.v.hp = b.v.maxHp;
  b.enemyAct(e);
  assert.equal(b.v.statuses.haste, 1, '同回合第二击不再加');
});

test('凤凰巢·新流星技术·次元溶解器：每场首次光线攻击命中 +8，非光线不消耗，每场一次', () => {
  const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix_nest', { seed: 8604 });
  const e = foe(b);
  b.v.energy = 40;
  giveHand(b, [card('vulcan'), card('laser'), card('laser')]);
  let hp = e.hp;
  playInst(b, b.piles.hand[0], e.uid);
  assert.equal(hp - e.hp, 18, '火力火神炮不触发也不消耗光线首次');
  hp = e.hp;
  playInst(b, b.piles.hand[0], e.uid);
  assert.equal(hp - e.hp, 7 + 8, '首次真实光线命中 +8');
  hp = e.hp;
  playInst(b, b.piles.hand[0], e.uid);
  assert.equal(hp - e.hp, 7, '每场一次，第二次光线不再加');
});

// =====================================================================
group('10. 减费隔离 / 已知遗留 / 汇总');
// =====================================================================

test('普通减费全覆盖：空仓 / 本回合抽牌 / 下一张牌 / 优马第四张 / MAT 保底 / 藤泽麻美都不作用于三张不可减费牌', () => {
  const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_fujisawa'], seed: 8701 });
  const protectedIds = ['meteor_unlock', 'meteor_rearm', 'final_meteor'];
  const plainSpecial = card('twin_rapid_cannon');
  assert.equal(cardView(db, plainSpecial).unreducible, false);
  b.costDown = 2;
  for (const id of protectedIds) assert.equal(b.costOf(card(id)), 3, `空仓减费 ${id}`);
  assert.equal(b.costOf(card('twin_rapid_cannon')), 0, '普通特殊卡可减至 0');
  b.costDown = 0;
  for (const id of protectedIds) {
    const inst = card(id, { discount: 2, discountTurn: b.turn });
    assert.equal(b.costOf(inst), 3, `单卡折扣 ${id}`);
  }
  assert.equal(b.costOf(card('twin_rapid_cannon', { discount: 2, discountTurn: b.turn })), 0);
  b.nextCardDiscount = 2;
  for (const id of protectedIds) assert.equal(b.costOf(card(id)), 3, `下一张牌减费 ${id}`);
  assert.equal(b.costOf(card('twin_rapid_cannon')), 0);
  b.nextCardDiscount = 0;
  b.passives.runYuma = true;
  b.cardsPlayedThisTurn = 3;
  for (const id of protectedIds) assert.equal(b.costOf(card(id)), 3, `优马第4张 ${id}`);
  b.passives.runYuma = false;
  b.cardsPlayedThisTurn = 0;
  b.passives.matSalute = true;
  b.fuel = 1;
  for (const id of protectedIds) assert.equal(b.costOf(card(id)), 3, `MAT保底 ${id}`);
  b.fuel = 20;
  b.passives.matSalute = false;
  // 藤泽麻美已挂在本场：三张仍 3，普通特殊卡仍可减 1。
  for (const id of protectedIds) assert.equal(b.costOf(card(id)), 3, `藤泽麻美 ${id}`);
  assert.equal(b.costOf(card('twin_rapid_cannon')), 1);
  // 实际扣能量门槛：2 点能量 + 各种普通减费也打不出 3 费解禁。
  b.costDown = 3;
  b.nextCardDiscount = 1;
  const u = card('meteor_unlock');
  b.piles.hand = [u];
  b.v.energy = 2;
  const cp = b.canPlay(0);
  assert.equal(cp.ok, false, '需 3 点实际能量');
  assert.match(cp.reason, /能量不足/);
  b.v.energy = 3;
  assert.equal(b.canPlay(0).ok, true);
});

test('藤泽麻美减费机会不被不可减费牌消费：真实打出解禁 / 二次解禁 / 最终流星仍各付 3，之后普通特殊卡仍可 -1', () => {
  for (const [id, idx] of [['meteor_unlock', 0], ['meteor_rearm', 1], ['final_meteor', 2]]) {
    const { b } = newFight(SAKOMIZU, 'sakomizu_phoenix', { bonds: ['sakomizu_fujisawa'], seed: 8702 + idx });
    const e = foe(b);
    const protectedCard = card(id);
    const twin = card('twin_rapid_cannon');
    b.piles.hand = [protectedCard, twin];
    b.v.energy = 10;
    assert.equal(b.costOf(protectedCard), 3, `${id} 报价 3`);
    playInst(b, protectedCard, e.uid);
    assert.equal(b.v.energy, 7, `${id} 实际扣 3`);
    assert.equal(b.costOf(twin), 1, `${id} 没有消耗藤泽的首次普通特殊卡减费`);
    assert.equal(b.oncePerBattleKeys.has('sakomizu_fujisawa_discount'), false, `${id} 不应记已消费`);
  }
});

test('用户已确认遗留（只记录）：两位缺正式 ultra 绑定，实际变身回退现有迪迦模板；不在本轮判失败', () => {
  for (const id of [MIRAI, SAKOMIZU]) {
    const def = hero(id);
    assert.equal(def.ultra, undefined);
    const run = new Run(db, 8801, { protagonist: id, passives: [] });
    assert.equal(run.ultra.name, '迪迦奥特曼', `${id} 当前回退模板`);
    assert.equal(run.tigaName, def.ultraman, `${id} 显示名沿用设定文本`);
  }
});

// =====================================================================
// 汇总
// =====================================================================
console.log('\n================ 汇总 ================');
console.log(`功能断言组：${passed} passed / ${failures.length} failed（共 ${passed + failures.length} 个 test）`);
console.log(`WARN（未计为功能失败）：${warnings.length}`);
for (const warning of warnings) console.log(` - ${warning}`);
if (failures.length) {
  console.log('FAILURES:');
  for (const failure of failures) {
    console.log(` - [${failure.group}] ${failure.name}`);
    console.log(`   ${String(failure.error?.stack || failure.error).split('\n').slice(0, 5).join('\n   ')}`);
  }
  process.exitCode = 1;
} else {
  console.log('RESULT: 功能探针全部通过；WARN 项需单独跟进（美术等）。');
}
