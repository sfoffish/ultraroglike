// BALANCE-BATCH-01-QA independent engine/data probe (does not import the implementer tests).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDatabase, cardView } from '../js/core/data.js';
import { Rng } from '../js/core/rng.js';
import { Run } from '../js/core/run.js';
import { Battle } from '../js/core/battle.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) {
  raw[name] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
}
const db = buildDatabase(raw);
const card = (id) => db.cards.get(id);
let uidN = 0;

function fight({ protagonist = 'daigo', mechId = 'xio_alpha', seed = 1, bonds = [], passives = [], advanced = [], setup, ultraman } = {}) {
  const run = new Run(db, seed, { protagonist, mechId, bonds, passives, ...(ultraman ? { ultraman } : {}) });
  if (advanced.length) {
    run.budget = 100000;
    for (const id of advanced) assert.ok(run.unlockBondAbility(id), `advanced unlocked: ${id}`);
  }
  if (setup) setup(run);
  const b = new Battle({ run, encounter: db.encounters.find((e) => e.id === 'e1_gorzan'), db, rng: new Rng(seed * 7 + 1) });
  b.start();
  b.critChanceOf = () => 0;
  b.hitChance = () => 1;
  b.rng.next = () => 0.99;
  b.takeFx();
  return { run, b };
}
function foe(b, patch = {}) {
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: [], alive: true }, patch);
  return e;
}
function hand(b, ids, mode = 'vehicle') {
  b.piles.hand = ids.map((id) => ({ uid: `qa-${++uidN}`, id, mode }));
  b.actor.energy = 99;
}
function deal(b, id, target, mode = 'vehicle') {
  hand(b, [id], mode);
  const e = target || foe(b);
  b.takeFx();
  const before = e.hp;
  const r = b.playCard(0, e.uid);
  assert.equal(r.ok, true, `${id} playable${r.reason ? ': ' + r.reason : ''}`);
  return { hpLoss: before - e.hp, fx: b.takeFx() };
}
const fu = (fx, name) => fx.filter((f) => f.kind === 'followup' && (!name || f.name === name));

test('01 数据契约：爱迪/赛文/初代改名数值、新隐藏卡、追击一次性字段、光能卡', () => {
  const k = card('e_kick');
  assert.equal(k.name, '四百文飞踢');
  assert.deepEqual(k.effects, [{ type: 'damage', amount: 11 }]);
  assert.equal(k.damageType, 'physical');
  assert.deepEqual(k.followup, { card: 'e_monsalt_kick', require: { advancedBondsAbove: 3 } });
  assert.match(k.text, /11 点物理伤害/);
  assert.match(k.text, /进阶羁绊大于 3/);
  const mk = card('e_monsalt_kick');
  assert.equal(mk.name, '蒙萨尔特飞踢');
  assert.equal(mk.mode, 'tiga'); assert.equal(mk.form, 'eighty');
  assert.equal(mk.type, 'attack'); assert.equal(mk.cost, 0); assert.equal(mk.damageType, 'physical');
  assert.equal(mk.hidden, true); assert.equal(mk.unplayable, true); assert.equal(mk.art, undefined);
  assert.equal(raw.config.mechs.some((m) => (m.deck || []).includes('e_monsalt_kick') || (m.special || []).includes('e_monsalt_kick')), false, '隐藏追击卡不进入任何初始牌组/特殊卡池');
  assert.deepEqual(mk.effects, [{ type: 'damage', amount: 15 }, { type: 'status_enemy', status: 'vulnerable', amount: 1, chance: 60 }]);
  assert.equal(k.art, undefined, '爱迪专属卡沿用 glyph');
  assert.equal(card('e_crescent').name, '八分光轮');
  assert.equal(card('e_crescent').form, 'eighty');
  for (const key of ['mode', 'type', 'rarity', 'cost', 'damageType', 'effects']) {
    assert.deepEqual(card('e_crescent')[key], card('u_slice')[key], `八分光轮与初代 ${key} 相同`);
  }
  assert.equal(card('e_courage').name, '学生的声援');
  assert.deepEqual(card('e_courage').effects, [{ type: 'status_self', status: 'strength', amount: 1 }, { type: 'status_self', status: 'energy', amount: 1 }]);
  assert.equal(card('e_guard').name, '奥特V字屏障');
  assert.deepEqual(card('e_guard').effects, [{ type: 'block', amount: 12 }]);
  const oldNames = ['爱迪飞踢', '月牙光刃', '人类的勇气', '爱迪屏障'];
  for (const old of oldNames) assert.equal(raw.cards.cards.some((c) => c.name === old), false, `旧卡名不在 data: ${old}`);
  assert.deepEqual(card('u_mist_slash').effects, [{ type: 'damage', amount: 9 }, { type: 'status_enemy', status: 'vulnerable', amount: 1, chance: 15 }]);
  assert.equal(card('u_mist_slash').text.includes('15%'), true);
  const axe = card('s_phantom_axe');
  assert.equal(axe.damageType, 'physical');
  assert.deepEqual(axe.effects, [{ type: 'damage', amount: 6, times: 3 }, { type: 'status_enemy', status: 'vulnerable', amount: 1, chance: 20 }]);
  assert.equal(axe.hidden, true); assert.equal(axe.unplayable, true);
  assert.equal(raw.config.seven.hpMultiplier, 1.8);

  const charge = card('ultimate_vanisher_charge');
  assert.equal(charge.name, '终极射线充能');
  assert.deepEqual(charge.effects, [{ type: 'status_self', status: 'ultimate_ray_charge', amount: 1 }, { type: 'draw', amount: 2 }]);
  assert.equal(charge.exhaust, true); assert.equal(charge.oncePerBattle, true); assert.equal(charge.cost, 1);
  const st = raw.config.statuses.ultimate_ray_charge;
  assert.equal(st.name, '光能');
  assert.equal(Object.hasOwn(st, 'maxStacks'), false);
  assert.equal(st.clearOnTransform, true);
  assert.equal(st.decay, false);
  const shot = card('ultimate_vanisher_shot');
  assert.deepEqual(shot.effects, [{ type: 'damage', amount: 30, boostIfSelfStatus: 'ultimate_ray_charge', boostAmount: 55, consumeSelfStatus: true }]);
  assert.notEqual(shot.exhaust, true);
});

test('02 爱迪追击：真实Battle 11/15伤害、羁绊3 vs 4、60%边界、一次性、transform不清、新战重置', () => {
  function setup(n, seed = 10) {
    const { run, b } = fight({ protagonist: 'yamato_takeshi', passives: [], seed });
    b.transform(); b.takeFx();
    run.bondAbilities = Array.from({ length: n }, (_, i) => `qa-bond-${i}`);
    const e = foe(b);
    b.rng.next = () => 0.99;
    return { run, b, e };
  }
  let { run, b, e } = setup(3);
  let before = e.hp;
  hand(b, ['e_kick'], 'tiga'); b.tiga.energy = 5; b.takeFx();
  let r = b.playCard(0, e.uid); assert.equal(r.ok, true);
  let fx = b.takeFx();
  assert.equal(before - e.hp, 11, '羁绊=3 严格不大于3：只本体11');
  assert.equal(fu(fx).length, 0);
  assert.equal(b.followupUsedThisBattle.has('e_monsalt_kick'), false, '条件未满足不消耗一次性');
  // 条件满足后同一场还能首次触发
  run.bondAbilities.push('qa-bond-3');
  before = e.hp; hand(b, ['e_kick'], 'tiga'); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true); fx = b.takeFx();
  assert.equal(before - e.hp, 26, '=4：本体11+蒙萨尔特15');
  assert.deepEqual(fu(fx).map((x) => x.name), ['蒙萨尔特飞踢']);
  assert.ok(b.followupUsedThisBattle.has('e_monsalt_kick'));
  // 同条件再次满足，仍只有本体
  before = e.hp; hand(b, ['e_kick'], 'tiga'); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true); fx = b.takeFx();
  assert.equal(before - e.hp, 11);
  assert.equal(fu(fx).length, 0, '同场第二张四百文不再追');
  // transform 不清：新形态周期里仍已用
  b.tiga.turnsLeft = 4; b.takeFx();
  // 新战斗重置（新 Battle 对象）
  const second = new Battle({ run, encounter: db.encounters.find((x) => x.id === 'e1_gorzan'), db, rng: new Rng(99) });
  second.start(); second.takeFx(); second.critChanceOf = () => 0; second.hitChance = () => 1; second.rng.next = () => 0.99;
  if (!second.tiga) { second.transform(); second.takeFx(); }
  assert.equal(second.followupUsedThisBattle.size, 0, '新战斗重置');
  const e2 = foe(second); before = e2.hp; hand(second, ['e_kick'], 'tiga'); second.takeFx();
  second.playCard(0, e2.uid); fx = second.takeFx();
  assert.equal(before - e2.hp, 26, '新战斗再次可追');
  assert.equal(fu(fx).length, 1);
  // 60%边界：0.59触发，0.60抵抗；都是15的追击伤害
  for (const value of [0.59, 0.6]) {
    const q = setup(4, value === 0.59 ? 41 : 42);
    q.b.rng.next = () => value;
    const hp0 = q.e.hp; hand(q.b, ['e_kick'], 'tiga'); q.b.takeFx();
    q.b.playCard(0, q.e.uid); const f = q.b.takeFx();
    assert.equal(hp0 - q.e.hp, 26, `${value}: 11+15`);
    assert.deepEqual(fu(f).map((x) => x.name), ['蒙萨尔特飞踢']);
    if (value === 0.59) assert.equal(q.e.statuses.vulnerable, 1, '0.59<60 破甲1');
    else assert.equal(q.e.statuses.vulnerable, undefined, '0.60>=60 不破甲');
  }
  // 隐藏卡不可直接打
  const h = setup(4, 44);
  hand(h.b, ['e_monsalt_kick'], 'tiga');
  assert.equal(h.b.canPlay(0).ok, false, '隐藏追击卡不可直接打出');
  assert.equal(h.b.playCard(0, h.e.uid).ok, false);
});

test('03 八分光轮、断雾斩15%、幻影冰斧6×3与20%、赛文1.8/tigaMaxHp', () => {
  const { run, b } = fight({ protagonist: 'yamato_takeshi', passives: [], seed: 51 });
  b.transform(); b.takeFx(); const e = foe(b);
  b.tiga.block = 0; const before = e.hp;
  hand(b, ['e_crescent'], 'tiga'); b.tiga.energy = 5; b.takeFx();
  const res = b.playCard(0, e.uid); assert.equal(res.ok, true);
  assert.equal(before - e.hp, 12);
  assert.equal(b.tiga.block, 8);
  assert.equal(b.tiga.energy, 3, '2费');
  // 初代 u_slice 的真实数值对照
  const u = fight({ protagonist: 'daigo', passives: [], seed: 52 });
  u.b.transform(); u.b.takeFx(); const ue = foe(u.b); u.b.tiga.block = 0; const uh0 = ue.hp;
  hand(u.b, ['u_slice'], 'tiga'); u.b.tiga.energy = 5; u.b.takeFx();
  assert.equal(u.b.playCard(0, ue.uid).ok, true);
  assert.equal(uh0 - ue.hp, 12); assert.equal(u.b.tiga.block, 8);
  // 断雾斩机会边界15%
  for (const value of [0.149, 0.15]) {
    const q = fight({ passives: [], seed: value === 0.149 ? 61 : 62 });
    q.b.transform(); q.b.takeFx(); const t = foe(q.b); q.b.rng.next = () => value;
    const x = deal(q.b, 'u_mist_slash', t, 'tiga');
    assert.equal(x.hpLoss, 9);
    if (value === 0.149) assert.equal(t.statuses.vulnerable, 1, '14.9% < 15% 破甲1');
    else assert.equal(t.statuses.vulnerable, undefined, '15% 不触发（rng*100>=chance）');
  }
  // 幻影冰斧 true seven form，三连6，机会20%
  for (const value of [0.19, 0.2]) {
    const q = fight({ protagonist: 'custom', ultraman: '奥特赛文', mechId: 'hawk1_alpha', passives: [], seed: value === 0.19 ? 71 : 72 });
    // 自定义主角选择赛文（沿用引擎支持的自定义路径）
    assert.equal(q.b.run.protagonist, 'custom');
    q.b.transform(); q.b.takeFx();
    assert.equal(q.b.tiga.form, 'seven');
    const t = foe(q.b); q.b.rng.next = () => value;
    // 幻影冰斧是 hidden/unplayable 的追击卡，不能直接出牌；这里直接走它真实的 applyEffects 结算。
    q.b.takeFx(); const h0 = t.hp;
    q.b.applyEffects(cardView(q.b.db, { id: 's_phantom_axe' }), t);
    const x = { hpLoss: h0 - t.hp, fx: q.b.takeFx() };
    assert.equal(x.hpLoss, 18, '6×3总共18');
    assert.equal(x.fx.filter((f) => f.kind === 'damage' && f.amount === 6).length >= 3, true, '至少3段6点');
    if (value === 0.19) assert.equal(t.statuses.vulnerable, 1, '19%<20 破甲1');
    else assert.equal(t.statuses.vulnerable, undefined, '20% 不触发');
  }
  const seven = new Run(db, 77, { protagonist: 'dan_moroboshi', mechId: 'hawk1_alpha', passives: [], bonds: [] });
  assert.equal(seven.ultra.hpMultiplier, 1.8);
  const expected = Math.floor(seven.vehicleMaxHp * 1.8 * (1 + (db.config.human.physiqueScale / 100) * seven.humanUp.physique));
  assert.equal(seven.tigaMaxHp, expected);
  assert.equal(seven.tigaMaxHp, Math.floor(seven.vehicleMaxHp * 1.8), '基础体格0时');
  assert.ok(expected < Math.floor(seven.vehicleMaxHp * 2), '不再沿用旧的×2');
  const sb = new Battle({ run: seven, encounter: db.encounters.find((x) => x.id === 'e1_gorzan'), db, rng: new Rng(78) });
  sb.start(); sb.takeFx(); sb.transform(); sb.takeFx();
  assert.equal(sb.tiga.maxHp, expected, '真实变身耐久');
});

test('04 其他追击同样一次性：冰斧系共用幻影冰斧；不同追击独立；新战重置', () => {
  function axes(seed) {
    const q = fight({ protagonist: 'custom', ultraman: '奥特赛文', mechId: 'hawk1_alpha', passives: [], seed });
    q.b.transform(); q.b.takeFx();
    assert.equal(q.b.tiga.form, 'seven');
    q.b.rng.next = () => 0.99;
    const t = foe(q.b); q.b.tiga.energy = 20;
    q.b.piles.hand = [
      { uid: `ax-${seed}-1`, id: 's_ice_axe', mode: 'tiga' },
      { uid: `ax-${seed}-2`, id: 's_psycho_axe', mode: 'tiga' },
      { uid: `ax-${seed}-3`, id: 's_ice_axe', mode: 'tiga' },
    ];
    q.b.takeFx();
    q.b.playCard(0, t.uid); assert.equal(fu(q.b.takeFx()).length, 0, '第一张不断连');
    q.b.playCard(0, t.uid); let f = q.b.takeFx();
    assert.deepEqual(fu(f).map((x) => x.name), ['幻影冰斧'], '第二张跨冰斧类型连续触发');
    assert.ok(q.b.followupUsedThisBattle.has('s_phantom_axe'));
    q.b.playCard(0, t.uid); f = q.b.takeFx();
    assert.equal(fu(f).length, 0, '第三张不再触发同一追击卡');
    return q;
  }
  const q = axes(81);
  // 新战重置
  const q2 = new Battle({ run: q.run, encounter: db.encounters.find((x) => x.id === 'e1_gorzan'), db, rng: new Rng(1234) });
  q2.start(); q2.takeFx(); q2.critChanceOf = () => 0; q2.hitChance = () => 1; q2.rng.next = () => 0.99;
  if (!q2.tiga) { q2.transform(); q2.takeFx(); }
  assert.equal(q2.followupUsedThisBattle.size, 0, '新战斗记录归零');
  const t2 = foe(q2); q2.tiga.energy = 20;
  q2.piles.hand = [{ uid: 'newax1', id: 's_ice_axe', mode: 'tiga' }, { uid: 'newax2', id: 's_ice_axe', mode: 'tiga' }];
  q2.takeFx(); q2.playCard(0, t2.uid); q2.takeFx(); q2.playCard(0, t2.uid);
  assert.deepEqual(fu(q2.takeFx()).map((x) => x.name), ['幻影冰斧'], '新战可重新追一次');
});

test('05 艾莉普通：手牌含block不触发且消耗机会、无block触发、空手、二次抽不判、下回合重置', () => {
  const base = { protagonist: 'toma_kaito', mechId: 'xio_alpha', passives: [], bonds: ['kaito_elly'], seed: 101 };
  let q = fight({ ...base, setup: (r) => { r.deck = Array.from({ length: 10 }, (_, i) => ({ uid: `elly-b-${i}`, id: 'evade', mode: 'vehicle' })); } });
  assert.equal(q.b.v.statuses.keen_sight, undefined, '起手全护盾卡：不+锐视');
  assert.equal(q.b.kaitoEllyDrawTurn, q.b.playerTurns, '第一次失败已消耗本回合机会');
  // 即使第二次抽牌前清掉全部护盾手牌、抽到无block也不判
  q.b.piles.hand = [{ uid: 'elly-l1', id: 'laser', mode: 'vehicle' }];
  q.b.piles.draw = [{ uid: 'elly-l2', id: 'laser', mode: 'vehicle' }, { uid: 'elly-l3', id: 'laser', mode: 'vehicle' }];
  q.b.drawCards(1);
  assert.equal(q.b.v.statuses.keen_sight, undefined, '本回合第二次抽牌不再判定');
  // 下回合重置：牌堆全无block
  q.b.piles.hand = []; q.b.piles.discard = [];
  q.b.piles.draw = Array.from({ length: 20 }, (_, i) => ({ uid: `elly-nd-${i}`, id: 'laser', mode: 'vehicle' }));
  q.b.beginPlayerTurn(); q.b.takeFx();
  assert.equal(q.b.v.statuses.keen_sight, 1, '下回合首次抽无block：锐视+1');
  assert.equal(q.b.kaitoEllyDrawTurn, q.b.playerTurns);

  q = fight({ ...base, seed: 102, setup: (r) => { r.deck = Array.from({ length: 10 }, (_, i) => ({ uid: `elly-n-${i}`, id: 'laser', mode: 'vehicle' })); } });
  assert.equal(q.b.v.statuses.keen_sight, 1, '起手全无block：锐视+1');
  // 含一张攻击卡但效果带 block，也算“带护盾的卡”
  q = fight({ ...base, seed: 103 });
  q.b.v.statuses = {}; q.b.kaitoEllyDrawTurn = -1;
  q.b.piles.hand = [{ uid: 'block-attack', id: 'e_crescent', mode: 'tiga' }];
  assert.equal(q.b.tryKaitoAfterDraw(), false, '攻击卡若效果含block也算护盾卡');
  assert.equal(q.b.v.statuses.keen_sight, undefined);
  assert.equal(q.b.kaitoEllyDrawTurn, q.b.playerTurns);
  // 空手：没有带护盾卡 => 触发
  q.b.v.statuses = {}; q.b.kaitoEllyDrawTurn = -1; q.b.piles.hand = [];
  assert.equal(q.b.tryKaitoAfterDraw(), true, '空手也属于不存在护盾卡');
  assert.equal(q.b.v.statuses.keen_sight, 1);
  // 第一次成功也消耗：同回合给第二张无护盾也不再加
  q.b.piles.hand = [{ uid: 'elly-after', id: 'laser', mode: 'vehicle' }];
  assert.equal(q.b.tryKaitoAfterDraw(), false);
  assert.equal(q.b.v.statuses.keen_sight, 1, '每回合只+1次');
});

test('06 怀特普通：首次攻击自身不吃+3，下一张攻击+3，再下一张不加，下回合重置', () => {
  const { b } = fight({ protagonist: 'toma_kaito', mechId: 'xio_alpha', passives: [], bonds: ['kaito_sean'], seed: 111 });
  const e = foe(b); b.rng.next = () => 0.99;
  let x = deal(b, 'laser', e);
  assert.equal(x.hpLoss, 7, '触发攻击自身不吃+3');
  assert.equal(b.kaitoNextAttackBonuses.length, 1);
  assert.equal(x.fx.filter((f) => f.kind === 'bond' && f.name === '天才的灵感').length, 1);
  x = deal(b, 'laser', e);
  assert.equal(x.hpLoss, 10, '下一张攻击7+3');
  assert.equal(b.kaitoNextAttackBonuses.length, 0);
  x = deal(b, 'laser', e);
  assert.equal(x.hpLoss, 7, '同回合第三张不加');
  // 新回合首张仍不加；技能不消费“下一张攻击”的待发加伤
  b.beginPlayerTurn(); b.takeFx();
  x = deal(b, 'laser', e); assert.equal(x.hpLoss, 7, '新一回合首张攻击再次自身7');
  assert.equal(b.kaitoNextAttackBonuses.length, 1);
  hand(b, ['evade', 'laser'], 'vehicle'); b.v.energy = 99;
  assert.equal(b.playCard(0, e.uid).ok, true, '技能可打');
  assert.equal(b.kaitoNextAttackBonuses.length, 1, '技能不消耗下一张攻击奖');
  const f2 = foe(b); // 新目标，避免之前 hp 变更/状态影响
  b.piles.hand = [{ uid: 'sean-last', id: 'laser', mode: 'vehicle' }]; b.takeFx();
  assert.equal(b.playCard(0, f2.uid).ok, true);
  assert.equal(1000 - f2.hp, 10, '技能后下一张攻击仍+3');
  // 下回合重置：结束/开始后第一张仍7
  b.beginPlayerTurn(); b.takeFx();
  const e3 = foe(b); b.rng.next = () => 0.99;
  x = deal(b, 'laser', e3);
  assert.equal(x.hpLoss, 7, '下回合首张仍不吃+3');
  assert.ok(x.fx.some((f) => f.kind === 'bond' && f.name === '天才的灵感'), '下回合可重新触发');
});

test('07 怀特进阶 A.G. MASER：首次火力攻击命中+5，多段一次；技能/非火力不触发不消耗；下回合重置', () => {
  const opts = { protagonist: 'toma_kaito', mechId: 'xio_alpha', passives: [], bonds: ['kaito_sean'], advanced: ['kaito_sean'], seed: 121 };
  let q = fight(opts); let e = foe(q.b); q.b.rng.next = () => 0.99;
  const startTurn = q.b.playerTurns;
  let x = deal(q.b, 'vulcan', e);
  assert.equal(x.hpLoss, 23, '火神炮6×3=18，+5只一次（不是+15）');
  assert.equal(x.fx.filter((f) => f.kind === 'bond' && f.name === 'A.G. MASER').length, 1, '多段只触发一次');
  assert.equal(q.b.kaitoSeanMaserTurn, startTurn);
  assert.equal(q.b.kaitoNextAttackBonuses.length, 1, '普通怀特同时给下一张+3（独立）');
  // 同回合第二张火力攻击命中有普通+3，不应再有MASER +5
  const hp2 = e.hp; x = deal(q.b, 'vulcan', e);
  assert.equal(hp2 - e.hp, 21, '第二张=18+普通3，无再次+5');
  assert.equal(x.fx.filter((f) => f.kind === 'bond' && f.name === 'A.G. MASER').length, 0);
  // 下回合重置：先技能，再火力 -> 仍+5一次
  q.b.beginPlayerTurn(); q.b.takeFx(); e = foe(q.b); q.b.rng.next = () => 0.99;
  x = deal(q.b, 'evade', e, 'vehicle');
  assert.equal(x.fx.filter((f) => f.kind === 'bond' && f.name === 'A.G. MASER').length, 0, '技能不触发MASER');
  assert.equal(q.b.kaitoSeanMaserTurn !== q.b.playerTurns, true, '技能不消耗机会');
  x = deal(q.b, 'vulcan', e);
  assert.equal(x.hpLoss, 23, '技能后的首张火力仍+5');
  // 新一场/新回合：先非火力攻击 -> 不触发不消耗；再火力 -> +5（并兑现普通+3）
  q.b.beginPlayerTurn(); q.b.takeFx(); e = foe(q.b); q.b.rng.next = () => 0.99;
  x = deal(q.b, 'laser', e);
  assert.equal(x.hpLoss, 7, '光线攻击不触发MASER');
  assert.equal(x.fx.filter((f) => f.kind === 'bond' && f.name === 'A.G. MASER').length, 0);
  assert.equal(q.b.kaitoSeanMaserTurn !== q.b.playerTurns, true, '非火力没有消耗MASER机会');
  x = deal(q.b, 'vulcan', e);
  assert.equal(x.hpLoss, 26, '18 + 普通怀特3 + MASER5');
  assert.ok(x.fx.some((f) => f.kind === 'bond' && f.name === 'A.G. MASER'));
  // 未命中不触发不消耗：同一回合改回必中，下一张火力仍可+5。
  q.b.beginPlayerTurn(); q.b.takeFx(); e = foe(q.b); q.b.rng.next = () => 0.99;
  q.b.hitChance = () => 0;
  x = deal(q.b, 'vulcan', e);
  assert.equal(x.hpLoss, 0, '全段未命中');
  assert.equal(x.fx.filter((f) => f.kind === 'bond' && f.name === 'A.G. MASER').length, 0, '未命中不触发MASER');
  assert.equal(q.b.kaitoSeanMaserTurn !== q.b.playerTurns, true, '未命中不消耗机会');
  q.b.hitChance = () => 1;
  x = deal(q.b, 'vulcan', e);
  assert.equal(x.hpLoss, 26, '同回合命中后仍+5，且兑现首攻未命中已经产生的普通怀特+3');
  assert.ok(x.fx.some((f) => f.kind === 'bond' && f.name === 'A.G. MASER'));
  // 未进阶：不触发MASER
  const plain = fight({ ...opts, advanced: [], seed: 122 }); const pe = foe(plain.b); plain.b.rng.next = () => 0.99;
  x = deal(plain.b, 'vulcan', pe);
  assert.equal(x.hpLoss, 18, '未进阶只有本体');
  assert.equal(x.fx.filter((f) => f.kind === 'bond' && f.name === 'A.G. MASER').length, 0);
});

test('08 终极射线充能：耗1、抽2、exhaust/oncePerBattle真实出牌一次；光能可叠、跨回合留、新战清', () => {
  const { run, b } = fight({ protagonist: 'hibi_mirai', mechId: 'gan_wing', passives: [], seed: 131 });
  const e = foe(b);
  b.v.statuses = {};
  b.piles.hand = [{ uid: 'uc1', id: 'ultimate_vanisher_charge', mode: 'vehicle' }, { uid: 'uc2', id: 'ultimate_vanisher_charge', mode: 'vehicle' }];
  b.piles.draw = [{ uid: 'ud1', id: 'laser', mode: 'vehicle' }, { uid: 'ud2', id: 'evade', mode: 'vehicle' }, { uid: 'ud3', id: 'missile', mode: 'vehicle' }];
  b.piles.discard = []; b.piles.exhaust = [];
  b.v.energy = 5; b.takeFx();
  const r = b.playCard(0, e.uid); assert.equal(r.ok, true);
  assert.equal(b.v.energy, 4, '费用1');
  assert.equal(b.v.statuses.ultimate_ray_charge, 1);
  assert.equal(b.piles.hand.length, 3, '剩同名1 + 抽2');
  assert.equal(b.piles.exhaust.filter((c) => c.id === 'ultimate_vanisher_charge').length, 1, '用后进消耗堆');
  assert.equal(b.cardsUsedOncePerBattle.has('ultimate_vanisher_charge'), true);
  const idx2 = b.piles.hand.findIndex((c) => c.id === 'ultimate_vanisher_charge');
  assert.ok(idx2 >= 0);
  assert.equal(b.canPlay(idx2).ok, false, '第二张同回合/同场不可再打');
  assert.equal(b.playCard(idx2, e.uid).ok, false);
  assert.equal(b.v.statuses.ultimate_ray_charge, 1, '被拒的第二张不加层');
  b.addStatus(b.v, 'ultimate_ray_charge', 2);
  assert.equal(b.v.statuses.ultimate_ray_charge, 3, '光能可叠到3，不受旧maxStacks限制');
  b.decayStatuses(b.v);
  assert.equal(b.v.statuses.ultimate_ray_charge, 3, 'decayStatuses不扣');
  // 下一玩家回合仍保留
  b.beginPlayerTurn(); b.takeFx();
  assert.equal(b.v.statuses.ultimate_ray_charge, 3, '跨回合保留');
  const idxNextTurn = b.piles.hand.findIndex((c) => c.id === 'ultimate_vanisher_charge');
  assert.ok(idxNextTurn >= 0, '第二张同名卡仍在下一回合手牌中');
  assert.equal(b.canPlay(idxNextTurn).ok, false, '每场一次跨回合仍拒绝');
  // 同一 run 新 Battle 不继承
  const nb = new Battle({ run, encounter: db.encounters.find((x) => x.id === 'e1_gorzan'), db, rng: new Rng(132) });
  nb.start(); nb.takeFx();
  assert.equal(nb.v.statuses.ultimate_ray_charge, undefined, '新战不继承光能');
  nb.v.statuses = {}; nb.v.energy = 5;
  nb.piles.hand = [{ uid: 'new-uc', id: 'ultimate_vanisher_charge', mode: 'vehicle' }];
  nb.piles.draw = [{ uid: 'new-d', id: 'laser', mode: 'vehicle' }, { uid: 'new-e', id: 'evade', mode: 'vehicle' }];
  nb.piles.discard = []; nb.piles.exhaust = [];
  assert.equal(nb.playCard(0, nb.enemies[0].uid).ok, true, '新战斗每场一次重置，可再次使用');
  assert.equal(nb.v.statuses.ultimate_ray_charge, 1);
});

test('09 光能变身：0/1/2/3层 turnsLeft+turnsMax +n，状态变身清且不进Tiga；跨战清已由08验', () => {
  for (const n of [0, 1, 2, 3]) {
    const { b, run } = fight({ protagonist: 'daigo', passives: [], seed: 140 + n });
    const base = run.tigaTurns;
    if (n) { b.v.statuses.ultimate_ray_charge = n; b.v.freshStatuses = new Set(['ultimate_ray_charge']); }
    b.takeFx(); b.transform(); const fx = b.takeFx();
    assert.equal(b.tiga.turnsLeft, base + n, `${n}层 turnsLeft`);
    assert.equal(b.tiga.turnsMax, base + n, `${n}层 turnsMax同步`);
    assert.equal(b.tiga.statuses.ultimate_ray_charge, undefined, '奥特曼不出生带光能');
    assert.equal(b.v.statuses.ultimate_ray_charge, undefined, '机体光能变身清除');
    if (n) assert.ok(b.log.some((l) => l.includes(`存在的回合 +${n}`)), '日志披露加回合');
    if (!n) assert.equal(b.log.some((l) => l.includes('存在的回合 +')), false, '0层不加回合');
  }
});

test('10 终极射线射击：无光能30；1/2/3层都固定55（非叠加/非指数），用后清全部；非消耗，跨回合仍保持', () => {
  for (const n of [null, 1, 2, 3]) {
    const { b } = fight({ protagonist: 'hibi_mirai', mechId: 'gan_wing', passives: [], seed: 160 + (n || 0) });
    const e = foe(b);
    b.v.statuses = {}; if (n != null) b.addStatus(b.v, 'ultimate_ray_charge', n);
    const x = deal(b, 'ultimate_vanisher_shot', e);
    assert.equal(x.hpLoss, n == null ? 30 : 55, `${n}层伤害`);
    assert.equal(b.v.statuses.ultimate_ray_charge, undefined, '有光能则使用后全部清');
    assert.equal(b.piles.discard.some((c) => c.id === 'ultimate_vanisher_shot'), true, '射击进弃牌堆（非消耗）');
    assert.equal(b.piles.exhaust.some((c) => c.id === 'ultimate_vanisher_shot'), false);
    if (n != null) assert.ok(x.fx.filter((f) => f.kind === 'damage').length >= 1);
  }
  // 不跨回合：有状态先整回合保留，后续射击仍55；此处仅验证光能不被 endTurn 清。
  const { b } = fight({ protagonist: 'hibi_mirai', mechId: 'gan_wing', passives: [], seed: 170 });
  b.v.statuses = { ultimate_ray_charge: 2 };
  b.endTurn(); b.takeFx();
  // 敌方行动/下一回合不导致光能消失（仍存活的情况下）
  if (b.v && b.v.hp > 0) assert.equal(b.v.statuses.ultimate_ray_charge, 2, '完整回合结束仍保留2');
  // transform 不清追击记录（用真实 transform() 核验；不要求先有追击卡）。
  const tb = fight({ protagonist: 'daigo', passives: [], seed: 171 });
  tb.b.followupUsedThisBattle.add('t_timer_flash_radiant'); tb.b.takeFx();
  tb.b.transform(); tb.b.takeFx();
  assert.ok(tb.b.tiga, 'transform 后确有奥特曼阶段');
  assert.ok(tb.b.followupUsedThisBattle.has('t_timer_flash_radiant'), 'transform 后已用追击卡记录仍在');
});

test('11 未来四机 deck 11张/激光炮+1/强袭凤凰号导弹×2，协战卡仍在，其他核心卡数值未动', () => {
  assert.deepEqual(raw.config.mechs.find((m) => m.id === 'gan_wing').deck, [
    'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'rapid_fire_cannon', 'miclas_brute', 'meteor_unlock', 'laser',
  ]);
  assert.deepEqual(raw.config.mechs.find((m) => m.id === 'gan_loader').deck, [
    'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'pulse_ray', 'miclas_brute_shock', 'meteor_unlock', 'laser',
  ]);
  assert.deepEqual(raw.config.mechs.find((m) => m.id === 'gan_booster').deck, [
    'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'gatling_detonator', 'windom_beam', 'meteor_unlock', 'laser',
  ]);
  const strike = raw.config.mechs.find((m) => m.id === 'gan_strike_phoenix');
  assert.equal(strike.deck.length, 11);
  assert.equal(strike.deck.filter((id) => id === 'laser').length, 2);
  assert.equal(strike.deck.filter((id) => id === 'missile').length, 2);
  assert.equal(strike.deck.includes('phoenix_strike'), false);
  assert.ok(strike.deck.includes('brave_crusher_ray'));
  assert.ok(strike.deck.includes('windom_flame'));
  assert.deepEqual(strike.special, ['brave_crusher_ray', 'phoenix_strike', 'meteor_unlock']);
  assert.deepEqual(strike.meteor, { unlock: 'meteor_unlock', replace: ['brave_crusher_ray'], cards: ['phoenix_strike'] });
  for (const [id, assistCard] of [['gan_wing', 'miclas_brute'], ['gan_loader', 'miclas_brute_shock'], ['gan_booster', 'windom_beam'], ['gan_strike_phoenix', 'windom_flame']]) {
    const m = raw.config.mechs.find((x) => x.id === id);
    assert.equal(m.deck.length, 11, `${id} 11张`);
    assert.ok(m.deck.includes(assistCard), `${id} 协战怪兽卡仍在初始deck: ${assistCard}`);
    assert.ok(m.deck.includes('meteor_unlock'));
  }
  assert.equal(card('phoenix_strike').name, '流星技术·凤凰强袭');
  assert.deepEqual(card('phoenix_strike').effects, [{ type: 'damage', amount: 26 }, { type: 'status_enemy', status: 'poison', amount: 3 }]);
  assert.equal(card('phoenix_strike').cost, 3); assert.equal(card('phoenix_strike').damageType, 'firepower');
  assert.equal(card('phoenix_strike').art, 'assets/art/cards/phoenix_strike.png');
  assert.equal(card('brave_crusher_ray').name, '英勇粉碎射线');
  assert.deepEqual(card('brave_crusher_ray').effects, [{ type: 'damage', amount: 30 }, { type: 'status_enemy', status: 'vulnerable', amount: 2 }]);
  assert.equal(card('brave_crusher_ray').damageType, 'light');
  assert.match(card('brave_crusher_ray').text, /强袭凤凰号.*机体光束/);
  assert.equal(/梦比优斯|梦比|Mebius/i.test(card('brave_crusher_ray').text), false);
  // 主数值未动的抽样
  assert.equal(card('laser').cost, 1); assert.equal(card('laser').effects[0].amount, 7);
  assert.equal(card('missile').cost, 2); assert.deepEqual(card('missile').effects, [{ type: 'damage_all', amount: 6, times: 2 }]);
  assert.equal(card('vulcan').cost, 2); assert.deepEqual(card('vulcan').effects, [{ type: 'damage', amount: 6, times: 3 }]);
  assert.deepEqual(card('meteor_unlock').effects.find((e) => e.type === 'meteor_unlock'), { type: 'meteor_unlock' });
});

test('12 流星技术真Battle：初始 deck 无凤凰强袭；流星状态 brave_crusher_ray 原地→流星技术·凤凰强袭；结束恢复', () => {
  const { run, b } = fight({ protagonist: 'hibi_mirai', mechId: 'gan_strike_phoenix', passives: [], seed: 181 });
  assert.equal(run.deck.length, 11);
  assert.equal(run.deck.filter((c) => c.id === 'phoenix_strike').length, 0);
  assert.equal(run.deck.filter((c) => c.id === 'brave_crusher_ray').length, 1);
  assert.equal(run.deck.filter((c) => c.id === 'missile').length, 2);
  // 让原 brave 实例在手里、另一个丢到 draw，并给 meteor_unlock（不依赖起手随机）
  const brave = { uid: 'qa-brave', id: 'brave_crusher_ray', mode: 'vehicle' };
  b.piles.hand = [brave, { uid: 'qa-mu', id: 'meteor_unlock', mode: 'vehicle' }];
  b.piles.draw = []; b.piles.discard = []; b.piles.exhaust = [];
  // 直接进入真实替换窗口（unlock卡条件另由原测试覆盖）
  assert.equal(typeof b.startMeteorWindow, 'function');
  assert.equal(b.startMeteorWindow(), true);
  assert.equal(b.meteorActive, true);
  assert.equal(brave.id, 'phoenix_strike', '同一实例被替换为流星专属卡');
  assert.ok(b.meteorSwapped.some((r) => r.inst === brave && r.originalId === 'brave_crusher_ray'));
  assert.equal(b.piles.hand.some((c) => c.id === 'brave_crusher_ray'), false);
  assert.equal(b.piles.hand.filter((c) => c.id === 'phoenix_strike').length, 1);
  const fv = cardView(db, brave);
  assert.equal(fv.name, '流星技术·凤凰强袭');
  // 结束窗口恢复原实例、移除临时卡
  b.endMeteorWindow();
  assert.equal(b.meteorActive, false);
  assert.equal(brave.id, 'brave_crusher_ray', '窗口结束原地恢复');
  assert.equal(b.piles.hand.some((c) => c.id === 'phoenix_strike'), false);
  assert.equal(b.piles.hand.includes(brave), true);
});

test('13 多张不同追击卡同场各一次：闪耀计时器闪光后，另一张高速移动仍可独立触发', () => {
  const { b } = fight({ protagonist: 'daigo', passives: [], seed: 182 });
  b.transform(); b.takeFx();
  b.tiga.statuses.light = 1; b.tiga.energy = 99; b.rng.next = () => 0.99;
  const e = foe(b);
  b.piles.hand = [
    { uid: 'qa-ze1', id: 't_zepellion', mode: 'tiga' },
    { uid: 'qa-ze2', id: 't_zepellion', mode: 'tiga' },
  ];
  b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.deepEqual(fu(b.takeFx()).map((x) => x.name), ['闪耀计时器闪光']);
  assert.ok(b.followupUsedThisBattle.has('t_timer_flash_radiant'));
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(fu(b.takeFx()).length, 0, '同一追击卡第二次不追');
  b.switchForm('sky'); b.tiga.speed = 5; b.tiga.energy = 99; b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'qa-fl', id: 't_lampart', mode: 'tiga' }]; b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.deepEqual(fu(b.takeFx()).map((x) => x.name), ['高速移动'], '不同followup card id独立计一次');
  assert.ok(b.followupUsedThisBattle.has('t_timer_flash_radiant') && b.followupUsedThisBattle.has('t_high_speed_move'));
});

test('14 ABYLOCK-DESC-01：描述精确新值、effects未变、仍非消耗', () => {
  const c = card('abylock_missile');
  assert.equal(c.name, '阿比洛克导弹');
  assert.equal(c.text, '对指定敌人造成 8×3 点火力伤害；全部命中时，对其施加 2 层炙蚀。');
  assert.deepEqual(c.effects, [
    { type: 'damage', amount: 8, times: 3 },
    { type: 'status_enemy', status: 'poison', amount: 2, requireAllHits: true, onlyOriginalTarget: true },
  ]);
  assert.equal(Object.hasOwn(c, 'exhaust'), false, '非消耗仍不写 exhaust');
  assert.equal(c.cost, 2); assert.equal(c.damageType, 'firepower');
  const dist = JSON.parse(fs.readFileSync(path.join(root, 'dist/data/cards.json'), 'utf8')).cards.find((x) => x.id === 'abylock_missile');
  assert.equal(dist.text, c.text, 'dist 文案与源码精确一致');
  assert.deepEqual(dist.effects, c.effects, 'dist effects 与源码一致');
  assert.equal(Object.hasOwn(dist, 'exhaust'), false, 'dist 仍非消耗');
});

test('15 HAWK-LASER-CHARGE-01：高能激光28伤害、真实出牌给机体crit_up=15，source/dist一致', () => {
  const c = card('hawk_high_laser');
  assert.equal(c.text, '造成 28 点光线伤害，并获得 15 层蓄力。');
  assert.deepEqual(c.effects, [{ type: 'damage', amount: 28 }, { type: 'status_self', status: 'crit_up', amount: 15 }]);
  assert.equal(c.cost, 3); assert.equal(c.type, 'attack'); assert.equal(c.damageType, 'light');
  assert.equal(c.art, 'assets/art/cards/hawk_high_laser.png');
  const dist = JSON.parse(fs.readFileSync(path.join(root, 'dist/data/cards.json'), 'utf8')).cards.find((x) => x.id === 'hawk_high_laser');
  assert.equal(dist.text, c.text); assert.deepEqual(dist.effects, c.effects);
  const { b } = fight({ protagonist: 'dan_moroboshi', mechId: 'hawk1_alpha', passives: [], seed: 190 });
  b.rng.next = () => 0.99; const e = foe(b); b.v.statuses = {};
  const before = e.hp;
  hand(b, ['hawk_high_laser']); b.takeFx();
  const r = b.playCard(0, e.uid); assert.equal(r.ok, true);
  assert.equal(before - e.hp, 28, '真实出牌造成28光线伤害');
  assert.equal(b.v.statuses.crit_up, 15, '真实 statuses.crit_up 恰为15（落在机体）');
});
