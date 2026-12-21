// OHTORI-GEN-BONDS-QA-01 独立验收（QA）。
// 只读加载真实 data/*.json，用真实 Run / Battle / 卡牌实例逐条验证凤源六组羁绊；
// 不导入实现者测试夹具或复用其断言。
// 运行：node tests/ohtori-bonds-acceptance.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

import { buildDatabase } from '../js/core/data.js';
import { Run } from '../js/core/run.js';
import { Battle } from '../js/core/battle.js';
import { Rng } from '../js/core/rng.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) {
  raw[name] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
}
const db = buildDatabase(raw);
const HOST = 'ohtori_gen';
const BONDS = [
  'ohtori_moroboshi', 'ohtori_momoko', 'ohtori_tooru',
  'ohtori_kaoru', 'ohtori_takeshi', 'ohtori_astra',
];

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

function newFight(opts = {}) {
  const seed = opts.seed ?? 9301;
  const run = new Run(db, seed, {
    protagonist: opts.protagonist || HOST,
    mechId: opts.mechId || 'mac_1',
    passives: opts.passives ?? [],
    bonds: opts.bonds || [],
  });
  if (opts.advanced?.length) {
    run.budget = 10000;
    for (const id of opts.advanced) {
      assert.ok(run.unlockBondAbility(id), `真实解锁进阶失败：${id}`);
    }
  }
  const encounter = db.encounters.find((x) => x.id === (opts.encounterId || 'e1_gorzan'));
  const b = new Battle({ run, encounter, db, rng: new Rng(seed * 17 + 3) });
  b.start();
  b.critChanceOf = () => 0;
  b.enemyCritChance = () => 0;
  b.hitChance = () => 1;
  return { run, b };
}

function shape(e, patch = {}) {
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, spd: 0, block: 0, statuses: {}, alive: true }, patch);
  return e;
}
function realCard(id, extra = {}) {
  const def = db.cards.get(id);
  assert.ok(def, `缺少真实卡 ${id}`);
  return { uid: `oq_${++uidSeq}`, id, mode: def.mode || 'vehicle', ...extra };
}
function realMove(enemyId, moveId) {
  return db.enemies.get(enemyId).moves.find((m) => m.id === moveId);
}
function playFromHand(b, id, targetUid = undefined) {
  const idx = b.piles.hand.findIndex((c) => c.id === id);
  assert.ok(idx >= 0, `手牌缺少真实卡 ${id}`);
  const res = b.playCard(idx, targetUid);
  assert.equal(res.ok, true, `playCard(${id}) 失败：${res.reason}`);
  return res;
}
function bondFxCount(b, name) {
  return b.fx.filter((f) => f.kind === 'bond' && f.name === name).length;
}
function recordSourceDamage(b, source) {
  const calls = [];
  const original = b.dealDamage.bind(b);
  b.dealDamage = (target, amount, opts = {}) => {
    if ((opts.sources || []).includes(source)) calls.push({ target, amount, opts: { ...opts, sources: [...opts.sources] } });
    return original(target, amount, opts);
  };
  return calls;
}

// =====================================================================
// A. 数据与角色边界
// =====================================================================

test('A1 六条记录与用户原文逐字一致（仅规整空格）：名称/普通名/普通desc/进阶名/进阶desc', () => {
  const normalize = (s) => String(s).replace(/\s+/g, '');
  const expected = {
    ohtori_moroboshi: {
      name: '诸星团·赛文已经不在了',
      desc: '战斗开始时，获得2层锐视。',
      abilityName: '你的生命不是你一个人的',
      abilityDesc: '每场战斗首次耐久低于30%时，获得10点护盾。',
    },
    ohtori_momoko: {
      name: '山口百子·梦见你来救我',
      desc: '每回合首次使用防御卡后，获得1层锐视。',
      abilityName: '我只想待在凤源君身边',
      abilityDesc: '每回合首次受到攻击后，获得3点护盾。',
    },
    ohtori_tooru: {
      name: '梅田通·保护妹妹的男子汉',
      desc: '战斗开始时，获得3点护盾。',
      abilityName: '反败为胜的水晶球',
      abilityDesc: '每场战斗首次耐久低于50%时，获得3层力量。',
    },
    ohtori_kaoru: {
      name: '梅田香·娇惯不是真的同情',
      desc: '每场战斗首次受到不良状态影响后，获得1层力量。',
      abilityName: '真正的妈妈不会不疼爱哥哥',
      abilityDesc: '自身耐久低于50%时，每回合开始时获得3点护盾。',
    },
    ohtori_takeshi: {
      name: '野村猛·俱乐部的同好',
      desc: '每回合首次使用攻击卡命中敌人后，获得1层锐视。',
      abilityName: '这已经不是正常的练习了',
      abilityDesc: '每场战斗首次使用特殊卡命中敌人时，额外造成5点羁绊伤害，并获得2层炮火。',
    },
    ohtori_astra: {
      name: '阿斯特拉·幸免于难的弟弟',
      desc: '战斗开始时，获得1层护盾强化。',
      abilityName: '昭和最强外援',
      abilityDesc: '进入奥特曼阶段后，每回合首次使用攻击卡命中敌人时，追加8点羁绊伤害。',
    },
  };
  const list = raw.bonds.bonds;
  assert.equal(list.length, 108, '羁绊总数 102→108（追加春野武藏六条）');
  assert.deepEqual(list.slice(93, 99).map((b) => b.id), BONDS, '凤源六条仍在追加前的尾部位置（索引93-98）及顺序');
  for (const [id, exp] of Object.entries(expected)) {
    const b = db.bonds.get(id);
    assert.ok(b, `缺少 ${id}`);
    assert.equal(b.id, id);
    assert.equal(b.protagonist, HOST);
    for (const key of ['name', 'desc', 'abilityName', 'abilityDesc']) {
      assert.equal(normalize(b[key]), normalize(exp[key]), `${id}.${key}`);
    }
    assert.equal(b.trigger, 'passive');
    assert.deepEqual(b.effects, []);
    assert.deepEqual(b.abilityEffects, []);
    assert.ok(b.glyph && b.role, `${id} 基础展示字段`);
  }
  assert.deepEqual(raw.bonds.bonds.slice(0, 93).map((b) => b.id).filter((id) => BONDS.includes(id)), []);
});

test('A2 凤源仍锁定且机体/被动未动；RUN bondPool恰六条凤源专属', () => {
  const h = db.config.protagonists.find((p) => p.id === HOST);
  assert.equal(h.name, '凤源');
  assert.equal(h.locked, true);
  assert.equal(h.enabled, false);
  assert.equal(h.unlockCost, 600);
  assert.deepEqual(h.passives, ['lion_eye', 'your_tears', 'king_miracle', 'seventh_brother', 'rising_sun']);
  assert.deepEqual(h.mechs, ['mac_f106', 'mac_3', 'mac_2', 'mac_1']);
  assert.equal(h.ultra, undefined);
  assert.equal(db.bondList.filter((b) => b.protagonist === HOST).length, 6);
  const run = new Run(db, 9302, { protagonist: HOST });
  assert.deepEqual(run.bondPool.map((b) => b.id), BONDS);
  assert.equal(run.maxBonds, 6);
});

// =====================================================================
// B. 三条开局普通效果与护盾强化顺序
// =====================================================================

test('B1 诸星团① / 梅田通① / 阿斯特拉①单独开局：锐视2 / 护盾3 / 护盾强化1（不额外给盾）', () => {
  {
    const { b } = newFight({ bonds: ['ohtori_moroboshi'], seed: 9310 });
    assert.equal(b.v.statuses.keen_sight, 2, '开局2层锐视');
    assert.equal(b.v.block, 0);
    assert.equal(b.v.statuses.dexterity, undefined);
  }
  {
    const { b } = newFight({ bonds: ['ohtori_tooru'], seed: 9311 });
    assert.equal(b.v.block, 3, '纯梅田通①开局3盾');
    assert.equal(b.v.statuses.dexterity, undefined, '无阿斯特拉时无护盾强化');
    assert.equal(b.v.statuses.keen_sight, undefined);
  }
  {
    const { b } = newFight({ bonds: ['ohtori_astra'], seed: 9312 });
    assert.equal(b.v.statuses.dexterity, 1, '开局1层护盾强化');
    assert.equal(b.v.block, 0, '护盾强化本身不给盾');
  }
});

test('B2 开局顺序：阿斯特拉①先应用，即使羁绊数组倒序，梅田通①也应为3+1=4盾；三条并存齐全', () => {
  {
    const { b } = newFight({ bonds: ['ohtori_tooru', 'ohtori_astra'], seed: 9313 });
    assert.equal(b.v.statuses.dexterity, 1);
    assert.equal(b.v.block, 4, '3点护盾 + 1层护盾强化 = 4');
  }
  {
    const { b } = newFight({ bonds: ['ohtori_tooru', 'ohtori_astra', 'ohtori_moroboshi'], seed: 9314 });
    assert.equal(b.v.statuses.keen_sight, 2);
    assert.equal(b.v.statuses.dexterity, 1);
    assert.equal(b.v.block, 4);
  }
  {
    const { b } = newFight({ bonds: [], seed: 9315 });
    assert.equal(b.v.block, 0);
    assert.equal(b.v.statuses.keen_sight, undefined);
    assert.equal(b.v.statuses.dexterity, undefined);
  }
});

// =====================================================================
// C. 三条低耐久进阶：严格阈值、一次、跨阈值同时触发、Tiga当前actor
// =====================================================================

test('C1 诸星团② <30%：30%临界不给，29%才给10盾；第二次不再给；变身后的tiga同样按30%判定', () => {
  {
    const { b } = newFight({ bonds: ['ohtori_moroboshi'], advanced: ['ohtori_moroboshi'], seed: 9320 });
    const e = shape(b.enemies[0]);
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 31, block: 0, statuses: {} });
    b.dealDamage(v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(v.hp, 30);
    assert.equal(v.block, 0, '恰好30%不触发');
    assert.equal(b.oncePerBattleKeys.has('ohtori_moroboshi_low30'), false, '临界不消耗资格');
    b.dealDamage(v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(v.hp, 29);
    assert.equal(v.block, 10, '低于30%给10盾');
    assert.equal(bondFxCount(b, '你的生命不是你一个人的'), 1);
    v.block = 0;
    b.dealDamage(v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(v.block, 0, '同一场第二次低于30%不再给');
    assert.equal(bondFxCount(b, '你的生命不是你一个人的'), 1);
  }
  {
    const { b } = newFight({ bonds: ['ohtori_moroboshi'], advanced: ['ohtori_moroboshi'], seed: 9321 });
    b.transform();
    const t = b.tiga;
    Object.assign(t, { maxHp: 100, hp: 31, block: 0, statuses: {} });
    b.dealDamage(t, 1, { attack: true, attacker: b.enemies[0], type: 'physical' });
    assert.equal(t.hp, 30);
    assert.equal(t.block, 0, 'tiga在30%临界不触发');
    b.dealDamage(t, 1, { attack: true, attacker: b.enemies[0], type: 'physical' });
    assert.equal(t.hp, 29);
    assert.equal(t.block, 10, '进入奥特曼阶段后当前actor低于30%也触发10盾');
  }
});

test('C2 梅田通② <50%：50%临界不给力量，49%才给3层；同场不重复；变身后当前actor也触发', () => {
  {
    const { b } = newFight({ bonds: ['ohtori_tooru'], advanced: ['ohtori_tooru'], seed: 9322 });
    const e = shape(b.enemies[0]);
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 51, block: 0, statuses: {} });
    b.dealDamage(v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(v.hp, 50);
    assert.equal(v.statuses.strength, undefined, '恰好50%不触发力量');
    assert.equal(b.oncePerBattleKeys.has('ohtori_tooru_low50'), false, '临界不消耗资格');
    b.dealDamage(v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(v.hp, 49);
    assert.equal(v.statuses.strength, 3, '低于50%给3层力量');
    assert.equal(bondFxCount(b, '反败为胜的水晶球'), 1);
    b.dealDamage(v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(v.statuses.strength, 3, '同场后续损失不再加');
    assert.equal(bondFxCount(b, '反败为胜的水晶球'), 1);
  }
  {
    const { b } = newFight({ bonds: ['ohtori_tooru'], advanced: ['ohtori_tooru'], seed: 9323 });
    b.transform();
    const t = b.tiga;
    Object.assign(t, { maxHp: 100, hp: 51, block: 0, statuses: {} });
    b.dealDamage(t, 1, { attack: true, attacker: b.enemies[0], type: 'physical' });
    assert.equal(t.hp, 50);
    assert.equal(t.statuses.strength, undefined);
    b.dealDamage(t, 1, { attack: true, attacker: b.enemies[0], type: 'physical' });
    assert.equal(t.hp, 49);
    assert.equal(t.statuses.strength, 3, '变身后当前actor低于50%也触发3力量');
  }
});

test('C3 梅田香② <50%：50%临界不给，49%回合开始给3盾；每回合可重复；变身后当前actor也生效', () => {
  {
    const { b } = newFight({ bonds: ['ohtori_kaoru'], advanced: ['ohtori_kaoru'], seed: 9324 });
    const e = shape(b.enemies[0]);
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 51, block: 0, statuses: {} });
    b.dealDamage(v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(v.hp, 50);
    assert.equal(v.block, 0, '恰好50%不触发护盾');
    b.beginPlayerTurn();
    assert.equal(v.block, 0, '50%回合开始不给盾');
    b.dealDamage(v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(v.hp, 49);
    assert.equal(v.block, 0, '低于50%不在受击瞬间给盾');
    b.beginPlayerTurn();
    assert.equal(v.block, 3, '低于50%回合开始给3盾');
    assert.equal(bondFxCount(b, '真正的妈妈不会不疼爱哥哥'), 1);
    v.block = 0;
    b.beginPlayerTurn();
    assert.equal(v.block, 3, '仍是低于50%，下一回合继续给3盾');
    assert.equal(bondFxCount(b, '真正的妈妈不会不疼爱哥哥'), 2);
  }
  {
    const { b } = newFight({ bonds: ['ohtori_kaoru'], advanced: ['ohtori_kaoru'], seed: 9325 });
    b.transform();
    const t = b.tiga;
    Object.assign(t, { maxHp: 100, hp: 51, block: 0, statuses: {} });
    b.dealDamage(t, 1, { attack: true, attacker: b.enemies[0], type: 'physical' });
    assert.equal(t.hp, 50);
    assert.equal(t.block, 0);
    b.dealDamage(t, 1, { attack: true, attacker: b.enemies[0], type: 'physical' });
    assert.equal(t.hp, 49);
    assert.equal(t.block, 0, '变身后受击瞬间不获得盾');
    b.beginPlayerTurn();
    assert.equal(t.block, 3, '变身后当前actor低于50%：回合开始获得3盾');
  }
});

test('C4 同一击从100%到20%：诸星团②10盾、梅田通②3力量；梅田香②改为下回合开始给盾', () => {
  const { b } = newFight({
    bonds: ['ohtori_moroboshi', 'ohtori_tooru', 'ohtori_kaoru'],
    advanced: ['ohtori_moroboshi', 'ohtori_tooru', 'ohtori_kaoru'],
    seed: 9326,
  });
  const e = shape(b.enemies[0]);
  const v = b.v;
  Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: {} }); // 清掉梅田通①的开局3盾以便精确看跨阈值收益
  b.dealDamage(v, 80, { attack: true, attacker: e, type: 'physical' });
  assert.equal(v.hp, 20);
  assert.equal(v.statuses.strength, 3, '梅田通② +3力量');
  assert.equal(v.block, 10, '诸星团②10盾；梅田香②不在受击瞬间给盾');
  assert.equal(bondFxCount(b, '你的生命不是你一个人的'), 1);
  assert.equal(bondFxCount(b, '反败为胜的水晶球'), 1);
  assert.equal(bondFxCount(b, '真正的妈妈不会不疼爱哥哥'), 0);
  b.beginPlayerTurn();
  assert.equal(v.block, 3, '回合开始：梅田香②补3盾');
  assert.equal(bondFxCount(b, '真正的妈妈不会不疼爱哥哥'), 1);
});

test('C5 新 Battle 重置一次性的低耐久羁绊（同一Run）；梅田香改为回合开始给盾', () => {
  const { run, b } = newFight({
    bonds: ['ohtori_moroboshi', 'ohtori_tooru', 'ohtori_kaoru'],
    advanced: ['ohtori_moroboshi', 'ohtori_tooru', 'ohtori_kaoru'], seed: 9327,
  });
  const e = shape(b.enemies[0]);
  Object.assign(b.v, { maxHp: 100, hp: 31, block: 0, statuses: {} });
  b.dealDamage(b.v, 2, { attack: true, attacker: e, type: 'physical' }); // →29，同时低于 50% 与 30%
  assert.equal(b.v.block, 10, '诸星团②10盾；梅田香改为回合开始给盾');
  assert.equal(b.v.statuses.strength, 3);
  const b2 = new Battle({ run, encounter: db.encounters.find((x) => x.id === 'e1_gorzan'), db, rng: new Rng(9328) });
  b2.start();
  b2.critChanceOf = () => 0; b2.enemyCritChance = () => 0; b2.hitChance = () => 1;
  const e2 = shape(b2.enemies[0]);
  Object.assign(b2.v, { maxHp: 100, hp: 51, block: 0, statuses: {} });
  b2.dealDamage(b2.v, 2, { attack: true, attacker: e2, type: 'physical' }); // →49，再次跨过50
  assert.equal(b2.v.block, 0, '新Battle受击瞬间不触发梅田香②');
  assert.equal(b2.v.statuses.strength, 3, '新Battle再次给梅田通②力量');
  b2.beginPlayerTurn();
  assert.equal(b2.v.block, 3, '新Battle下一回合开始给梅田香②盾');
});

// =====================================================================
// D1-D4. 每回合/受击/不良状态
// =====================================================================

test('D1 山口百子①每回合首次防御卡后+1锐视：先打非防御卡不消耗，同回合第二张防御不再加，下回合重触发', () => {
  const { b } = newFight({ bonds: ['ohtori_momoko'], seed: 9330 });
  const e = shape(b.enemies[0]);
  b.v.energy = 20;
  b.piles.hand = [realCard('laser'), realCard('evade'), realCard('evade')];
  playFromHand(b, 'laser', e.uid);
  assert.equal(b.v.statuses.keen_sight, undefined, '攻击卡不触发、不消耗防御卡首次');
  playFromHand(b, 'evade');
  assert.equal(b.v.statuses.keen_sight, 1, '首张真实防御机动后+1锐视');
  playFromHand(b, 'evade');
  assert.equal(b.v.statuses.keen_sight, 1, '同回合第二张防御卡不再加');
  b.beginPlayerTurn();
  b.v.energy = 20;
  b.piles.hand = [realCard('evade')];
  playFromHand(b, 'evade');
  assert.equal(b.v.statuses.keen_sight, 2, '下回合首张防御卡重新触发');
});

test('D2 野村猛①每回合首次攻击卡命中+1锐视：多段只一次、同回合第二击不再、下回合重置；未命中不消耗', () => {
  {
    const { b } = newFight({ bonds: ['ohtori_takeshi'], seed: 9331 });
    const e = shape(b.enemies[0]);
    b.v.energy = 20;
    b.piles.hand = [realCard('vulcan'), realCard('laser')];
    playFromHand(b, 'vulcan', e.uid); // 真实6×3多段攻击卡
    assert.equal(b.v.statuses.keen_sight, 1, '多段只给一次锐视');
    playFromHand(b, 'laser', e.uid);
    assert.equal(b.v.statuses.keen_sight, 1, '同回合第二张攻击卡命中不再加');
    b.beginPlayerTurn();
    b.v.energy = 20;
    b.piles.hand = [realCard('vulcan')];
    playFromHand(b, 'vulcan', e.uid);
    assert.equal(b.v.statuses.keen_sight, 2, '下回合首次攻击命中重新触发');
  }
  {
    const { b } = newFight({ bonds: ['ohtori_takeshi'], seed: 9332 });
    const e = shape(b.enemies[0]);
    b.v.energy = 20;
    b.hitChance = () => 0;
    b.piles.hand = [realCard('laser')];
    playFromHand(b, 'laser', e.uid);
    assert.equal(b.v.statuses.keen_sight, undefined, '未命中的攻击卡不触发');
    assert.equal(b.oncePerTurnKeys.has('ohtori_takeshi_hit'), false, 'miss不消耗本回合首次命中机会');
    b.hitChance = () => 1;
    b.piles.hand = [realCard('laser')];
    playFromHand(b, 'laser', e.uid);
    assert.equal(b.v.statuses.keen_sight, 1, '之后首次命中仍可触发');
  }
});

test('D3 山口百子②每回合首次受击+3盾：完全格挡也算、多段只一次、同回合第二击不再、闪避不算、下回合重置', () => {
  {
    const { b } = newFight({ bonds: ['ohtori_momoko'], advanced: ['ohtori_momoko'], seed: 9333 });
    const e = shape(b.enemies[0]);
    b.v.hp = b.v.maxHp;
    b.v.block = 100;
    b.v.statuses = {};
    b.dealDamage(b.v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(b.v.hp, b.v.maxHp, '1伤完全被盾吸收');
    assert.equal(b.v.block, 102, '100-1后+3=102；完全格挡算受到攻击');
    assert.equal(bondFxCount(b, '我只想待在凤源君身边'), 1);
    b.dealDamage(b.v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(b.v.block, 101, '同回合第二次受击不再给盾');
    assert.equal(bondFxCount(b, '我只想待在凤源君身边'), 1);
    b.beginPlayerTurn();
    b.v.block = 0;
    b.v.hp = b.v.maxHp;
    b.dealDamage(b.v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(b.v.hp, b.v.maxHp - 1, '新回合未格挡的真实伤害');
    assert.equal(b.v.block, 3, '下回合首次受击重新触发+3盾');
  }
  {
    const { b } = newFight({ bonds: ['ohtori_momoko'], advanced: ['ohtori_momoko'], seed: 9334 });
    b.v.hp = b.v.maxHp;
    b.v.block = 0;
    b.v.statuses = {};
    const e = shape(b.enemies[0], { hp: 1000, maxHp: 1000, spd: 0, statuses: {} });
    const move = realMove('gorzan', 'claw');
    e.plans = [move];
    e.move = move;
    b.nextEnemyDodgeChances = [100];
    b.enemyAct(e);
    assert.equal(b.v.hp, b.v.maxHp, '真实巨爪被100%闪避');
    assert.equal(b.v.block, 0, '闪避不算受到攻击，不给3盾');
    assert.equal(bondFxCount(b, '我只想待在凤源君身边'), 0);
  }
});

test('D4 梅田香①每场首次实际受到不良状态后+1力量：抵消/免疫不算也不消耗、同场不重复、跨回合仍每场一次', () => {
  {
    const { b } = newFight({ bonds: ['ohtori_kaoru'], seed: 9335 });
    const v = b.v;
    v.statuses = { strength: 2 };
    b.addStatus(v, 'weakness', 1); // 虚弱(debuff)被力量抵消到0
    assert.equal(v.statuses.strength, 1);
    assert.equal(v.statuses.weakness, undefined, '被抵消未实际施加');
    assert.equal(bondFxCount(b, '娇惯不是真的同情'), 0, '抵消不算受到不良状态');
    assert.equal(b.oncePerBattleKeys.has('ohtori_kaoru_debuff'), false, '抵消不消耗资格');
    v.statuses = {};
    b.addStatus(v, 'vulnerable', 1);
    assert.equal(v.statuses.vulnerable, 1);
    assert.equal(v.statuses.strength, 1, '真正首次受debuff后+1力量');
    b.addStatus(v, 'weak', 1);
    assert.equal(v.statuses.strength, 1, '同场再次受到仍只+1');
    assert.equal(bondFxCount(b, '娇惯不是真的同情'), 1);
    b.beginPlayerTurn();
    b.addStatus(v, 'weak', 1);
    assert.equal(v.statuses.strength, 1, '跨回合也不重置（每场一次）');
  }
  {
    const { b } = newFight({ bonds: ['ohtori_kaoru'], passives: ['how_could_i_lose'], seed: 9336 });
    const v = b.v;
    v.statuses = {};
    b.addStatus(v, 'weak', 1); // 真实被动“怎么会认输”首次免疫一个debuff
    assert.equal(v.statuses.weak, undefined, '免疫成功，未施加');
    assert.equal(v.statuses.strength, undefined, '被免疫不算受到不良状态');
    assert.equal(b.oncePerBattleKeys.has('ohtori_kaoru_debuff'), false, '免疫不消耗梅田香①资格');
    b.addStatus(v, 'weak', 1); // 护盾已消耗，本次实际施加
    assert.equal(v.statuses.weak, 1);
    assert.equal(v.statuses.strength, 1, '免疫之后真正首次受到仍触发+1力量');
  }
});

// =====================================================================
// D5-D6. 两条命中附加伤害
// =====================================================================

test('D5 野村猛②特殊卡首次命中+5并+2炮火：真实本机多段特殊只一次、额外伤害为羁绊不递归、后续不重复', () => {
  const { b } = newFight({ mechId: 'mac_f106', bonds: ['ohtori_takeshi'], advanced: ['ohtori_takeshi'], seed: 9340 });
  assert.equal(b.assistId(), 'mac_sortie');
  const e = shape(b.enemies[0]);
  b.v.energy = 20;
  b.v.statuses = {};
  const source = '这已经不是正常的练习了';
  const extraCalls = recordSourceDamage(b, source);
  b.piles.hand = [realCard('missile_cluster'), realCard('missile_cluster'), realCard('laser')];
  let hp = e.hp;
  playFromHand(b, 'missile_cluster', e.uid);
  assert.equal(hp - e.hp, 38, '首段5+额外5，获得2炮火后余下4段各7');
  assert.equal(b.v.statuses.firepower, 2, '首次特殊卡命中获得2层炮火');
  assert.equal(extraCalls.length, 1, '多段只追加一次');
  assert.equal(extraCalls[0].amount, 5);
  assert.equal(extraCalls[0].opts.bond, true, '是羁绊伤害');
  assert.equal(extraCalls[0].opts.extraDamage, true, '附加伤害标记防递归');
  assert.equal(extraCalls[0].opts.attack, true);
  assert.deepEqual(extraCalls[0].opts.sources, [source]);
  hp = e.hp;
  playFromHand(b, 'missile_cluster', e.uid);
  assert.equal(hp - e.hp, 35, '第二张特殊卡不再+5，5段吃2层炮火');
  assert.equal(extraCalls.length, 1, '未再调用追加伤害');
  hp = e.hp;
  playFromHand(b, 'laser', e.uid);
  assert.equal(hp - e.hp, 7, '普通攻击卡不吃+5');
});

test('D6 野村猛②不误触/不耗机会：非特殊攻击先打不消耗；非伤害特殊卡不触发；未命中的特殊攻击不消耗', () => {
  {
    const { b } = newFight({ mechId: 'mac_f106', bonds: ['ohtori_takeshi'], advanced: ['ohtori_takeshi'], seed: 9341 });
    const e = shape(b.enemies[0]);
    b.v.energy = 20;
    b.v.statuses = {};
    b.piles.hand = [realCard('laser'), realCard('missile_cluster')];
    let hp = e.hp;
    playFromHand(b, 'laser', e.uid);
    assert.equal(hp - e.hp, 7, '普通激光不追加5、不消耗机会');
    assert.equal(b.oncePerBattleKeys.has('ohtori_takeshi_special_hit'), false);
    hp = e.hp;
    playFromHand(b, 'missile_cluster', e.uid);
    assert.equal(hp - e.hp, 38, '随后首次特殊卡命中仍可+5并+2炮火，余下4段各+2');
  }
  {
    const { b } = newFight({ mechId: 'mac_1', bonds: ['ohtori_takeshi'], advanced: ['ohtori_takeshi'], seed: 9342 });
    const e = shape(b.enemies[0]);
    b.v.energy = 20;
    b.v.statuses = {};
    b.piles.hand = [realCard('photon_engine')];
    playFromHand(b, 'photon_engine');
    assert.equal(b.oncePerBattleKeys.has('ohtori_takeshi_special_hit'), false, '非伤害特殊技能未命中不消耗');
    b.v.energy = 20;
    b.piles.hand = [realCard('un105x_bomb')];
    let hp = e.hp;
    playFromHand(b, 'un105x_bomb', e.uid);
    assert.equal(hp - e.hp, 22 + 5, '之后首张命中敌人的特殊卡仍+5');
  }
  {
    const { b } = newFight({ mechId: 'mac_f106', bonds: ['ohtori_takeshi'], advanced: ['ohtori_takeshi'], seed: 9343 });
    const e = shape(b.enemies[0]);
    b.v.energy = 20;
    b.v.statuses = {};
    b.piles.hand = [realCard('missile_cluster'), realCard('missile_cluster')];
    b.hitChance = () => 0;
    playFromHand(b, 'missile_cluster', e.uid);
    assert.equal(e.hp, 1000, '未命中的特殊攻击不造成伤害');
    assert.equal(b.oncePerBattleKeys.has('ohtori_takeshi_special_hit'), false, 'miss不消耗首次命中');
    b.hitChance = () => 1;
    playFromHand(b, 'missile_cluster', e.uid);
    assert.equal(e.hp, 1000 - 38, '之后首次special命中触发5+5并获得2炮火，余下4段各+2');
  }
});

test('D7 阿斯特拉②仅奥特曼阶段/仅攻击卡/每回合一次：机体阶段命中不耗机会，Tiga先非攻击卡不耗，每回合首次攻击+8不递归', () => {
  const { b } = newFight({ bonds: ['ohtori_astra'], advanced: ['ohtori_astra'], seed: 9350 });
  const e = shape(b.enemies[0]);
  b.v.energy = 20;
  b.v.statuses = {};
  const source = '昭和最强外援';
  const extraCalls = recordSourceDamage(b, source);
  let hp = e.hp;
  b.piles.hand = [realCard('laser')];
  playFromHand(b, 'laser', e.uid);
  assert.equal(hp - e.hp, 7, '机体阶段攻击命中不追加8');
  assert.equal(extraCalls.length, 0);
  assert.equal(b.oncePerTurnKeys.has('ohtori_astra_tiga_hit'), false, '机体阶段命中不消耗本回合机会');

  b.transform();
  const t = b.tiga;
  t.energy = 99;
  t.statuses = {};
  b.piles.hand = [realCard('evade', { mode: 'tiga' })];
  playFromHand(b, 'evade');
  assert.equal(b.oncePerTurnKeys.has('ohtori_astra_tiga_hit'), false, 'Tiga阶段非攻击卡不触发也不消耗');
  assert.equal(extraCalls.length, 0);

  t.energy = 99;
  b.piles.hand = [realCard('t_punch'), realCard('t_punch')];
  hp = e.hp;
  playFromHand(b, 't_punch', e.uid);
  assert.equal(hp - e.hp, 12 + 8, 'Tiga阶段首次攻击卡命中：光芒拳击12+羁绊8');
  assert.equal(extraCalls.length, 1);
  assert.equal(extraCalls[0].amount, 8);
  assert.equal(extraCalls[0].opts.bond, true);
  assert.equal(extraCalls[0].opts.extraDamage, true);
  assert.equal(extraCalls[0].opts.attack, true);
  assert.deepEqual(extraCalls[0].opts.sources, [source]);
  hp = e.hp;
  playFromHand(b, 't_punch', e.uid);
  assert.equal(hp - e.hp, 12, '同回合第二次Tiga攻击卡不再+8');
  assert.equal(extraCalls.length, 1);

  b.beginPlayerTurn();
  b.tiga.energy = 99;
  b.tiga.statuses = {};
  b.piles.hand = [realCard('t_punch')];
  hp = e.hp;
  playFromHand(b, 't_punch', e.uid);
  assert.equal(hp - e.hp, 12 + 8, '下一回合首次Tiga攻击卡再次+8');
  assert.equal(extraCalls.length, 2);
});

// =====================================================================
// G. 未解锁进阶：六条进阶均不触发
// =====================================================================

test('G1 未解锁进阶：六条②全部不触发（普通①仍有效但不冒充进阶）', () => {
  {
    const { b } = newFight({ bonds: ['ohtori_moroboshi'], seed: 9360 });
    assert.equal(b.v.statuses.keen_sight, 2, '普通①仍生效');
    Object.assign(b.v, { maxHp: 100, hp: 31, block: 0, statuses: {} });
    b.dealDamage(b.v, 2, { attack: true, attacker: shape(b.enemies[0]), type: 'physical' });
    assert.equal(b.v.hp, 29);
    assert.equal(b.v.block, 0, '诸星团②未解锁不给10盾');
  }
  {
    const { b } = newFight({ bonds: ['ohtori_momoko'], seed: 9361 });
    const e = shape(b.enemies[0]);
    b.v.hp = b.v.maxHp; b.v.block = 0; b.v.statuses = {};
    b.dealDamage(b.v, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(b.v.block, 0, '山口百子②未解锁受击不给3盾');
  }
  {
    const { b } = newFight({ bonds: ['ohtori_tooru'], seed: 9362 });
    assert.equal(b.v.block, 3, '普通①开局3盾仍有效');
    Object.assign(b.v, { maxHp: 100, hp: 51, block: 0, statuses: {} });
    b.dealDamage(b.v, 2, { attack: true, attacker: shape(b.enemies[0]), type: 'physical' });
    assert.equal(b.v.hp, 49);
    assert.equal(b.v.statuses.strength, undefined, '梅田通②未解锁不给力量');
  }
  {
    const { b } = newFight({ bonds: ['ohtori_kaoru'], seed: 9363 });
    Object.assign(b.v, { maxHp: 100, hp: 51, block: 0, statuses: {} });
    b.dealDamage(b.v, 2, { attack: true, attacker: shape(b.enemies[0]), type: 'physical' });
    assert.equal(b.v.hp, 49);
    assert.equal(b.v.block, 0, '梅田香②未解锁不给盾');
    b.beginPlayerTurn();
    assert.equal(b.v.block, 0, '梅田香②未解锁，回合开始也不给3盾');
  }
  {
    const { b } = newFight({ mechId: 'mac_f106', bonds: ['ohtori_takeshi'], seed: 9364 });
    const e = shape(b.enemies[0]);
    b.v.energy = 20; b.v.statuses = {};
    b.piles.hand = [realCard('missile_cluster')];
    let hp = e.hp;
    playFromHand(b, 'missile_cluster', e.uid);
    assert.equal(hp - e.hp, 25, '野村猛②未解锁special命中不给+5');
  }
  {
    const { b } = newFight({ bonds: ['ohtori_astra'], seed: 9365 });
    const e = shape(b.enemies[0]);
    b.transform();
    b.tiga.energy = 99; b.tiga.statuses = {};
    b.piles.hand = [realCard('t_punch')];
    let hp = e.hp;
    playFromHand(b, 't_punch', e.uid);
    assert.equal(hp - e.hp, 12, '阿斯特拉②未解锁Tiga攻击命中不给+8');
  }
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
