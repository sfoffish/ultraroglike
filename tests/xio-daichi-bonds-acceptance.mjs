// XIO-DAICHI-BONDS-02-QA：大空大地追加三条 XIO 羁绊的独立验收。
// 只读加载真实 data/*.json，通过真实 Run / Battle / 真实卡牌和敌方数据验证。
// 运行：node tests/xio-daichi-bonds-acceptance.mjs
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
const HOST = 'daichi';
const GURUMAN = 'xio_guruman';
const SAYURI = 'xio_sayuri';
const RUI = 'xio_rui';
const NEW_BONDS = [GURUMAN, SAYURI, RUI];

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
const norm = (s) => String(s).replace(/\s+/g, '');

function newFight(opts = {}) {
  const seed = opts.seed ?? 9501;
  const run = new Run(db, seed, {
    protagonist: opts.protagonist || HOST,
    mechId: opts.mechId || 'xio_alpha',
    bonds: opts.bonds || [],
    passives: opts.passives ?? [],
    ...(opts.ultraman ? { ultraman: opts.ultraman } : {}),
  });
  if (opts.advanced?.length) {
    run.budget = 10000;
    for (const id of opts.advanced) {
      assert.ok(run.unlockBondAbility(id), `真实解锁进阶失败：${id}`);
    }
  }
  const encounter = db.encounters.find((x) => x.id === (opts.encounterId || 'e1_gorzan'));
  const b = new Battle({ run, encounter, db, rng: new Rng(seed * 13 + 5) });
  b.start();
  b.critChanceOf = () => 0;
  b.enemyCritChance = () => 0;
  b.hitChance = () => 1;
  return { run, b };
}
function realCard(id, extra = {}) {
  const def = db.cards.get(id);
  assert.ok(def, `缺少真实卡 ${id}`);
  return { uid: `xq_${++uidSeq}`, id, mode: def.mode || 'vehicle', ...extra };
}
function plainFoe(b, patch = {}) {
  const e = b.enemies[0];
  Object.assign(e, { hp: 5000, maxHp: 5000, def: 0, spd: 0, block: 0, alive: true, statuses: {} }, patch);
  return e;
}
function playFromHand(b, id, targetUid = undefined) {
  const idx = b.piles.hand.findIndex((c) => c.id === id);
  assert.ok(idx >= 0, `手牌缺少真实卡 ${id}`);
  const res = b.playCard(idx, targetUid);
  assert.equal(res.ok, true, `playCard(${id}) 失败：${res.reason}`);
  return res;
}
function fxCount(b, kind, name) {
  return b.fx.filter((f) => f.kind === kind && f.name === name).length;
}
function fillDraw(mode, amount = 30) {
  const id = mode === 'tiga' ? 'x_guard' : 'evade';
  return Array.from({ length: amount }, () => realCard(id));
}
function drawFxCount(b) {
  return b.fx.filter((f) => f.kind === 'draw').length;
}

// =====================================================================
// A. 数据契约
// =====================================================================

test('A1 追加三条逐字段/逐字一致（空格规范化）：名称、desc、abilityName、abilityDesc、passive/空effects/空abilityEffects/daichi', () => {
  const expected = {
    xio_guruman: {
      name: '格尔曼博士·卡片研制',
      glyph: '格',
      role: 'XIO 研究员',
      desc: '每回合首次使用技能卡后，获得 1 层能源。',
      abilityName: '来了我们的奥特曼',
      abilityDesc: '每场战斗首次进入艾克斯奥特曼阶段时，获得 2 层炮火。',
    },
    xio_sayuri: {
      name: '橘小百合·XIO 协同作战',
      glyph: '橘',
      role: 'XIO 队长',
      desc: '每回合首次攻击异常状态敌人后，获得 1 层炮火。',
      abilityName: '不要放弃',
      abilityDesc: '每场战斗首次耐久低于 50% 时，获得 3 层力量和 3 层能源。',
    },
    xio_rui: {
      name: '高田琉依·与奥特曼的合照',
      glyph: '琉',
      role: 'XIO 队员',
      desc: '战斗开始或变身第一回合时，抽 1 张牌。',
      abilityName: '装有与大家合照的相框',
      abilityDesc: '进入奥特曼阶段时，获得 1 层护盾强化和 5 层锐视。',
    },
  };
  const keys = ['id', 'name', 'glyph', 'role', 'desc', 'trigger', 'effects', 'abilityName', 'abilityDesc', 'abilityEffects', 'protagonist'];
  for (const [id, exp] of Object.entries(expected)) {
    const x = raw.bonds.bonds.find((b) => b.id === id);
    assert.ok(x, `缺少 ${id}`);
    assert.deepEqual(Object.keys(x).sort(), [...keys].sort(), `${id} 字段齐全且无多余字段`);
    for (const key of ['name', 'glyph', 'role', 'desc', 'abilityName', 'abilityDesc']) {
      assert.equal(norm(x[key]), norm(exp[key]), `${id}.${key}`);
    }
    assert.equal(x.trigger, 'passive', `${id}.trigger`);
    assert.deepEqual(x.effects, [], `${id}.effects`);
    assert.deepEqual(x.abilityEffects, [], `${id}.abilityEffects`);
    assert.equal(x.protagonist, HOST, `${id}.protagonist`);
  }
  assert.deepEqual(raw.bonds.bonds.slice(99, 102).map((b) => b.id), NEW_BONDS, '旧 99 条之后的三条及顺序');
});

test('A2 总数108、daichi共6条（旧三条+新三条）；旧99前缀仍在原位；旧 XIO 四候选未变', () => {
  const list = raw.bonds.bonds;
  assert.equal(list.length, 108, '99→102→108（春野武藏六条再追加）');
  assert.equal(db.bondList.length, 108);
  assert.deepEqual(list.filter((b) => b.protagonist === HOST).map((b) => b.id),
    ['xio_asuna', 'xio_kazama', 'xio_kamiki', GURUMAN, SAYURI, RUI]);
  assert.equal(list.slice(0, 99).filter((b) => NEW_BONDS.includes(b.id)).length, 0, '新三条不在旧99前缀');
  assert.equal(list.slice(0, 99).length, 99);
  for (const id of ['xio_asuna', 'xio_kazama', 'xio_kamiki', 'ohtori_moroboshi', 'ohtori_astra', 'ohtori_takeshi']) {
    assert.ok(list.slice(0, 99).some((b) => b.id === id), `旧记录 ${id} 保留在原99中`);
  }
  const k = db.bonds.get('xio_kazama');
  assert.equal(k.name, '风间渡·现场应援');
  assert.equal(k.abilityName, '不让你孤军奋战');
  assert.equal(k.trigger, 'combat_start');
  const m = db.bonds.get('xio_kamiki');
  assert.equal(m.name, '神木正太郎·队长的判断');
  assert.equal(m.abilityName, '并非打倒，而是理解');
  assert.equal(m.trigger, 'combat_start');
});

// =====================================================================
// B. xio_guruman①：每回合首次技能卡→能源状态+1（非行动能量）
// =====================================================================

test('B1 格尔曼①机体阶段：攻击卡不耗首次机会；首张真实技能卡+1能源（行动能量仍付费用）；第二张同回合不加；下回合重置', () => {
  const { b } = newFight({ bonds: [GURUMAN], seed: 9510 });
  const e = plainFoe(b);
  b.v.energy = 10;
  b.v.statuses = {};
  b.piles.hand = [realCard('laser'), realCard('evade'), realCard('evade')];
  let before = b.v.energy;
  playFromHand(b, 'laser', e.uid);
  assert.equal(b.v.statuses.energy, undefined, '攻击卡不是技能卡：不加能源状态');
  assert.equal(b.v.energy, before - db.cards.get('laser').cost, '只是正常付攻击卡费用');
  assert.equal(b.oncePerTurnKeys.has('xio_guruman_skill'), false, '非技能卡不消耗本回合首次技能机会');
  before = b.v.energy;
  playFromHand(b, 'evade');
  assert.equal(b.v.statuses.energy, 1, '首次技能卡后获得1层能源状态');
  assert.equal(b.v.energy, before - db.cards.get('evade').cost, '只加能源状态，不直接返还/增加行动能量');
  assert.equal(fxCount(b, 'bond', '卡片研制'), 1);
  before = b.v.energy;
  playFromHand(b, 'evade');
  assert.equal(b.v.statuses.energy, 1, '同回合第二张技能卡不再加');
  assert.equal(b.v.energy, before - db.cards.get('evade').cost);
  assert.equal(fxCount(b, 'bond', '卡片研制'), 1);
  b.beginPlayerTurn();
  b.v.energy = 10;
  b.piles.hand = [realCard('evade')];
  playFromHand(b, 'evade');
  assert.equal(b.v.statuses.energy, 2, '下一回合首次技能卡重新触发→累计2层');
  assert.equal(fxCount(b, 'bond', '卡片研制'), 2);
});

test('B2 格尔曼①奥特曼阶段同样：真实Tiga技能卡x_guard首次+1能源状态，第二张不再加，下回合重置；也只加状态', () => {
  const { b } = newFight({ bonds: [GURUMAN], seed: 9511 });
  const e = plainFoe(b);
  b.transform();
  const t = b.tiga;
  t.energy = 30;
  t.statuses = {};
  b.piles.hand = [realCard('x_guard'), realCard('x_guard')];
  let before = t.energy;
  playFromHand(b, 'x_guard');
  assert.equal(t.statuses.energy, 1, 'Tiga首次技能卡后+1能源状态');
  assert.equal(t.energy, before - db.cards.get('x_guard').cost, '行动能量只付技能卡费用，没有被+1');
  assert.equal(fxCount(b, 'bond', '卡片研制'), 1);
  before = t.energy;
  playFromHand(b, 'x_guard');
  assert.equal(t.statuses.energy, 1, '同回合第二张Tiga技能卡不再加');
  assert.equal(t.energy, before - db.cards.get('x_guard').cost);
  assert.equal(fxCount(b, 'bond', '卡片研制'), 1);
  b.beginPlayerTurn();
  t.energy = 30;
  b.piles.hand = [realCard('x_guard')];
  playFromHand(b, 'x_guard');
  assert.equal(t.statuses.energy, 2, '下一回合首次Tiga技能卡重触发');
});

// =====================================================================
// C. xio_guruman②：首次进入 X 奥特曼阶段→炮火2
// =====================================================================

test('C1 格尔曼②：车辆阶段/无转型不触发不消费；真实transform首次进X给tiga炮火2；switchForm不加；再次进入钩子不叠加且已消耗首次', () => {
  const { run, b } = newFight({ bonds: [GURUMAN], advanced: [GURUMAN], seed: 9520 });
  assert.equal(run.ultra, db.config.x);
  assert.equal(b.v.statuses.firepower, undefined, '开局机体无炮火');
  b.applyXioTransformBonds(); // 车辆阶段直接误调入口
  assert.equal(b.v.statuses.firepower, undefined, '车辆阶段不触发');
  assert.equal(b.oncePerBattleKeys.has('xio_guruman_x_transform'), false, '车辆阶段不消耗首次机会');
  b.transform();
  assert.equal(b.phase, 'tiga');
  assert.equal(b.tiga.statuses.firepower, 2, '首次进入艾克斯奥特曼阶段获得2层炮火');
  assert.equal(b.v.statuses.firepower, undefined, '加在奥特曼actor而非旧机体');
  assert.equal(fxCount(b, 'bond', '来了我们的奥特曼'), 1);
  assert.equal(b.oncePerBattleKeys.has('xio_guruman_x_transform'), true);
  assert.equal(b.switchForm('x_beta'), true);
  assert.equal(b.tiga.statuses.firepower, 2, '真实形态切换不再次给炮火');
  b.applyXioTransformBonds();
  assert.equal(b.tiga.statuses.firepower, 2, '每场首次：重复进入钩子不再叠加');
  assert.equal(fxCount(b, 'bond', '来了我们的奥特曼'), 1);
});

test('C2 格尔曼②负例：同为大地但非X模板不触发/不耗首次；X模板未解锁进阶不触发/不耗首次', () => {
  {
    const { run, b } = newFight({ bonds: [GURUMAN], advanced: [GURUMAN], seed: 9521, ultraman: '戴拿奥特曼' });
    assert.notEqual(run.ultra, db.config.x);
    assert.equal(run.ultra.name, '戴拿奥特曼');
    b.transform();
    assert.equal(b.phase, 'tiga');
    assert.equal(b.tiga.statuses.firepower, undefined, '非X奥特曼模板不给炮火2');
    assert.equal(b.oncePerBattleKeys.has('xio_guruman_x_transform'), false, '非X不消耗首次资格');
    assert.equal(fxCount(b, 'bond', '来了我们的奥特曼'), 0);
  }
  {
    const { run, b } = newFight({ bonds: [GURUMAN], seed: 9522 });
    assert.equal(run.ultra, db.config.x);
    assert.equal(run.bondAbilities.includes(GURUMAN), false);
    b.transform();
    assert.equal(b.tiga.statuses.firepower, undefined, '有X模板和普通bond但未解锁进阶：不给炮火');
    assert.equal(b.oncePerBattleKeys.has('xio_guruman_x_transform'), false, '未解锁不消耗首次资格');
    assert.equal(fxCount(b, 'bond', '来了我们的奥特曼'), 0);
  }
});

// =====================================================================
// D. xio_sayuri①：攻击异常状态敌人命中→炮火1，每回合首次
// =====================================================================

test('D1 百合①正例：真实攻击带debuff敌人首次命中+1炮火；同回合第二击不加；真next回合首次重置；只加状态无额外伤害', () => {
  const { b } = newFight({ bonds: [SAYURI], seed: 9530 });
  const e = plainFoe(b, { statuses: { vulnerable: 1 } });
  b.v.energy = 30;
  b.v.statuses = {};
  b.piles.hand = [realCard('laser'), realCard('laser')];
  const dmgCalls = [];
  const orig = b.dealDamage.bind(b);
  b.dealDamage = (target, amount, opts = {}) => {
    dmgCalls.push({ target, amount, opts: { ...opts } });
    return orig(target, amount, opts);
  };
  playFromHand(b, 'laser', e.uid);
  assert.equal(b.v.statuses.firepower, 1, '首次攻击异常状态敌人命中后炮火+1');
  assert.equal(fxCount(b, 'bond', 'XIO 协同作战'), 1);
  assert.equal(dmgCalls.length, 1, '只结算激光本体一次伤害，不追加羁绊伤害');
  assert.equal(dmgCalls.every((c) => !c.opts.bond && !c.opts.extraDamage), true);
  playFromHand(b, 'laser', e.uid);
  assert.equal(b.v.statuses.firepower, 1, '同回合第二击命中不再加');
  assert.equal(fxCount(b, 'bond', 'XIO 协同作战'), 1);
  assert.equal(dmgCalls.length, 2, '第二击仍只有本体伤害');
  b.beginPlayerTurn();
  b.v.energy = 30;
  b.piles.hand = [realCard('laser')];
  playFromHand(b, 'laser', e.uid);
  assert.equal(b.v.statuses.firepower, 2, '下回合首次再触发→炮火累计2层');
  assert.equal(fxCount(b, 'bond', 'XIO 协同作战'), 2);
});

test('D2 百合①多段只一次、无debuff不触发不耗机会：真实vulcan三连命中有debuff target仅一次；无状态先命中不消耗，之后目标有状态仍触发', () => {
  {
    const { b } = newFight({ bonds: [SAYURI], seed: 9531 });
    const e = plainFoe(b, { statuses: { weak: 1 } });
    b.v.energy = 30;
    b.v.statuses = {};
    b.piles.hand = [realCard('vulcan')];
    const calls = [];
    const orig = b.dealDamage.bind(b);
    b.dealDamage = (target, amount, opts = {}) => {
      calls.push({ target, amount, opts: { ...opts } });
      return orig(target, amount, opts);
    };
    playFromHand(b, 'vulcan', e.uid);
    assert.equal(b.v.statuses.firepower, 1, '真实三连攻击也只加一次炮火');
    assert.equal(fxCount(b, 'bond', 'XIO 协同作战'), 1);
    assert.equal(calls.length, 3, '三连只产生本体三段伤害，无追加bond伤害调用');
    assert.equal(calls.every((c) => !c.opts.bond && !c.opts.extraDamage), true, '不通过额外伤害递归触发');
  }
  {
    const { b } = newFight({ bonds: [SAYURI], seed: 9532 });
    const e = plainFoe(b); // 无任何异常状态
    b.v.energy = 30;
    b.v.statuses = {};
    b.piles.hand = [realCard('laser'), realCard('laser')];
    playFromHand(b, 'laser', e.uid);
    assert.equal(b.v.statuses.firepower, undefined, '目标无debuff：首击不触发');
    assert.equal(b.oncePerTurnKeys.has('xio_sayuri_debuff_hit'), false, '目标无debuff：不消耗本回合首次机会');
    assert.equal(fxCount(b, 'bond', 'XIO 协同作战'), 0);
    b.addStatus(e, 'weak', 1);
    assert.equal(e.statuses.weak, 1);
    playFromHand(b, 'laser', e.uid);
    assert.equal(b.v.statuses.firepower, 1, '之后同一回合攻击异常状态敌人仍能首次触发');
  }
});

test('D3 百合①未命中不触发不消耗：真实激光miss后炮火无变化/无fx，之后命中带debuff敌人可触发；Tiga阶段同样生效', () => {
  {
    const { b } = newFight({ bonds: [SAYURI], seed: 9533 });
    const e = plainFoe(b, { statuses: { weak: 1 } });
    b.v.energy = 30;
    b.v.statuses = {};
    b.piles.hand = [realCard('laser'), realCard('laser')];
    b.hitChance = () => 0;
    playFromHand(b, 'laser', e.uid);
    assert.equal(e.hp, 5000, '第一击真实miss');
    assert.equal(b.v.statuses.firepower, undefined, 'miss不触发');
    assert.equal(b.oncePerTurnKeys.has('xio_sayuri_debuff_hit'), false, 'miss不消耗本回合首次机会');
    assert.equal(fxCount(b, 'bond', 'XIO 协同作战'), 0);
    b.hitChance = () => 1;
    playFromHand(b, 'laser', e.uid);
    assert.ok(e.hp < 5000);
    assert.equal(b.v.statuses.firepower, 1, '之后命中仍触发');
  }
  {
    const { b } = newFight({ bonds: [SAYURI], seed: 9534 });
    const e = plainFoe(b, { statuses: { weak: 1 } });
    b.transform();
    const t = b.tiga;
    t.energy = 30;
    t.statuses = {};
    b.piles.hand = [realCard('x_beam')];
    playFromHand(b, 'x_beam', e.uid);
    assert.equal(t.statuses.firepower, 1, 'Tiga阶段攻击带debuff敌人命中同样+1炮火');
    assert.equal(fxCount(b, 'bond', 'XIO 协同作战'), 1);
  }
});

// =====================================================================
// E. xio_sayuri②：每场首次严格<50%→当前actor力量3+能源3
// =====================================================================

test('E1 百合②阈值/一次：真实受到攻击100→50恰50%不触发不耗机会，再1伤→49%触发力量3+能源3；同场再损不重复', () => {
  const { run, b } = newFight({ bonds: [SAYURI], advanced: [SAYURI], seed: 9540 });
  assert.equal(run.bondAbilities.includes(SAYURI), true);
  const e = plainFoe(b);
  const v = b.v;
  Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: {} });
  b.dealDamage(v, 50, { attack: true, attacker: e, type: 'physical' });
  assert.equal(v.hp, 50);
  assert.equal(v.statuses.strength, undefined, '恰50%不触发力量');
  assert.equal(v.statuses.energy, undefined, '恰50%不触发能源');
  assert.equal(b.oncePerBattleKeys.has('xio_sayuri_low50'), false, '临界50%不消耗每场首次资格');
  assert.equal(fxCount(b, 'bond', '不要放弃'), 0);
  b.dealDamage(v, 1, { attack: true, attacker: e, type: 'physical' });
  assert.equal(v.hp, 49);
  assert.equal(v.statuses.strength, 3, '低于50%获得3层力量');
  assert.equal(v.statuses.energy, 3, '低于50%获得3层能源');
  assert.equal(fxCount(b, 'bond', '不要放弃'), 1);
  assert.equal(b.oncePerBattleKeys.has('xio_sayuri_low50'), true);
  b.dealDamage(v, 1, { attack: true, attacker: e, type: 'physical' });
  assert.equal(v.hp, 48);
  assert.equal(v.statuses.strength, 3, '同场后续损失不再加力量');
  assert.equal(v.statuses.energy, 3, '同场后续损失不再加能源');
  assert.equal(fxCount(b, 'bond', '不要放弃'), 1);
});

test('E2 百合②变身后tiga当前actor同样触发；未解锁进阶即使<50%也不触发', () => {
  {
    const { b } = newFight({ bonds: [SAYURI], advanced: [SAYURI], seed: 9541 });
    const e = plainFoe(b);
    b.transform();
    const t = b.tiga;
    Object.assign(t, { maxHp: 100, hp: 51, block: 0, statuses: {} });
    assert.equal(b.actor, t);
    b.dealDamage(t, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(t.hp, 50);
    assert.equal(t.statuses.strength, undefined);
    assert.equal(t.statuses.energy, undefined);
    b.dealDamage(t, 1, { attack: true, attacker: e, type: 'physical' });
    assert.equal(t.hp, 49);
    assert.equal(t.statuses.strength, 3, '变身当前actor tiga低于50%获得3力量');
    assert.equal(t.statuses.energy, 3, '变身当前actor tiga低于50%获得3能源');
    assert.equal(fxCount(b, 'bond', '不要放弃'), 1);
  }
  {
    const { run, b } = newFight({ bonds: [SAYURI], seed: 9542 });
    assert.equal(run.bondAbilities.includes(SAYURI), false);
    const e = plainFoe(b);
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 51, block: 0, statuses: {} });
    b.dealDamage(v, 2, { attack: true, attacker: e, type: 'physical' });
    assert.equal(v.hp, 49);
    assert.equal(v.statuses.strength, undefined, '未解锁进阶不给力量');
    assert.equal(v.statuses.energy, undefined, '未解锁进阶不给能源');
    assert.equal(b.oncePerBattleKeys.has('xio_sayuri_low50'), false);
    assert.equal(fxCount(b, 'bond', '不要放弃'), 0);
  }
});

test('E3 百合②攻击/主动lose_hp/直接损失路径：攻击路径E1已证实；真实self_destruct失10血、applyDirectLoss均触发', () => {
  {
    const { b } = newFight({ bonds: [SAYURI], advanced: [SAYURI], seed: 9543 });
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 51, block: 0, statuses: {} });
    b.applyDirectLoss(v, 2, 'QA直接损失');
    assert.equal(v.hp, 49);
    assert.equal(v.statuses.strength, 3, '直接损失跌破50%同样给3力量');
    assert.equal(v.statuses.energy, 3, '直接损失跌破50%同样给3能源');
    assert.equal(fxCount(b, 'bond', '不要放弃'), 1);
  }
  {
    const { b } = newFight({ bonds: [SAYURI], advanced: [SAYURI], seed: 9544 });
    const e = plainFoe(b);
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 55, block: 0, statuses: {}, energy: 10 });
    b.piles.hand = [realCard('self_destruct')];
    assert.equal(b.canPlay(0, e.uid).ok, true, '真实自爆突击hp55≥minHp11可打');
    playFromHand(b, 'self_destruct', e.uid);
    assert.equal(v.hp, 45, '自爆突击lose_hp10：55→45');
    assert.equal(v.statuses.strength, 3, '主动lose_hp跌破50%给3力量');
    assert.equal(v.statuses.energy, 3, '主动lose_hp跌破50%给3能源');
    assert.equal(fxCount(b, 'bond', '不要放弃'), 1);
  }
});

test('E4 百合②炙蚀路径：tickPoison从100→50恰临界不触发/不耗；从100→49触发+3力量+3能源', () => {
  const { b } = newFight({ bonds: [SAYURI], advanced: [SAYURI], seed: 9545 });
  const v = b.v;
  Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: { poison: 50 } });
  b.tickPoison(v);
  assert.equal(v.hp, 50, '炙蚀50伤害后恰50%');
  assert.equal(v.statuses.strength, undefined, '炙蚀到50%临界不触发');
  assert.equal(v.statuses.energy, undefined);
  assert.equal(b.oncePerBattleKeys.has('xio_sayuri_low50'), false);
  Object.assign(v, { hp: 100, statuses: { poison: 51 } });
  b.tickPoison(v);
  assert.equal(v.hp, 49, '炙蚀51伤害后49%');
  assert.equal(v.statuses.strength, 3, '炙蚀跌破50%给3力量');
  assert.equal(v.statuses.energy, 3, '炙蚀跌破50%给3能源');
  assert.equal(fxCount(b, 'bond', '不要放弃'), 1);
});

test('E5 百合②每场一次跨阶段：车辆先跌破50%触发后，同场transform到Tiga再损失不重复加力量/能源', () => {
  const { b } = newFight({ bonds: [SAYURI], advanced: [SAYURI], seed: 9546 });
  const e = plainFoe(b);
  const v = b.v;
  Object.assign(v, { maxHp: 100, hp: 51, block: 0, statuses: {} });
  b.dealDamage(v, 2, { attack: true, attacker: e, type: 'physical' });
  assert.equal(v.hp, 49);
  assert.equal(v.statuses.strength, 3);
  assert.equal(v.statuses.energy, 3);
  assert.equal(fxCount(b, 'bond', '不要放弃'), 1);
  b.transform();
  const t = b.tiga;
  Object.assign(t, { maxHp: 100, hp: 49, block: 0, statuses: { strength: 3, energy: 3 } });
  b.dealDamage(t, 1, { attack: true, attacker: e, type: 'physical' });
  assert.equal(t.hp, 48);
  assert.equal(t.statuses.strength, 3, '同场车辆阶段已触发，变身后当前actor再损不叠成6');
  assert.equal(t.statuses.energy, 3, '同场变身后能源仍3不叠成6');
  assert.equal(fxCount(b, 'bond', '不要放弃'), 1);
});

// =====================================================================
// F. xio_rui①：战斗开始/变身第一回合各抽1；普通回合不多；手牌上限正常
// =====================================================================

test('F1 琉依①车辆开局：同seed真实开局带/不带羁绊手牌与抽牌fx各恰多1；随后的普通车辆回合不再多抽', () => {
  const base = newFight({ bonds: [], seed: 9550 }).b;
  const rui = newFight({ bonds: [RUI], seed: 9550 }).b;
  assert.equal(rui.piles.hand.length, base.piles.hand.length + 1, '战斗开始首回合真实多抽1张');
  assert.equal(drawFxCount(rui), drawFxCount(base) + 1, 'draw fx也恰多1');
  assert.equal(fxCount(rui, 'bond', '与奥特曼的合照'), 1);
  assert.equal(fxCount(base, 'bond', '与奥特曼的合照'), 0);
  console.log(`INFO  开局手牌：无羁绊${base.piles.hand.length}张 / 有琉依${rui.piles.hand.length}张`);
  for (const b of [base, rui]) {
    b.piles.hand = [];
    b.piles.discard = [];
    b.piles.draw = fillDraw('vehicle', 30);
    b.nextTurnDrawBonus = 0;
    b.v.energy = 20;
  }
  base.beginPlayerTurn();
  rui.beginPlayerTurn();
  assert.equal(rui.piles.hand.length, base.piles.hand.length, '之后普通车辆回合不多抽');
  assert.equal(drawFxCount(rui) - drawFxCount(base), 1, '普通回合抽牌fx总数也不再多');
  assert.equal(fxCount(rui, 'bond', '与奥特曼的合照'), 1, '普通车辆回合不再触发羁绊文案/fx');
});

test('F2 琉依①变身首回合：真实transform带/不带羁绊手牌多1；随后普通Tiga回合/switchForm不再多抽', () => {
  const base = newFight({ bonds: [], seed: 9551 }).b;
  const rui = newFight({ bonds: [RUI], seed: 9551 }).b;
  base.transform();
  rui.transform();
  assert.equal(rui.piles.hand.length, base.piles.hand.length + 1, '变身第一回合真实多抽1张');
  assert.equal(fxCount(rui, 'bond', '与奥特曼的合照'), 2, '开局一次+transform一次，共两次');
  console.log(`INFO  Tiga首回合手牌：无羁绊${base.piles.hand.length}张 / 有琉依${rui.piles.hand.length}张`);
  for (const b of [base, rui]) {
    b.piles.hand = [];
    b.piles.tigaDiscard = [];
    b.piles.tigaDraw = fillDraw('tiga', 30);
    b.nextTurnDrawBonus = 0;
    b.tiga.energy = 20;
  }
  base.beginPlayerTurn();
  rui.beginPlayerTurn();
  assert.equal(rui.piles.hand.length, base.piles.hand.length, '之后普通Tiga回合不多抽');
  assert.equal(fxCount(rui, 'bond', '与奥特曼的合照'), 2, '普通Tiga回合不再多抽fx');
  // 重新建一对，验证 switchForm 的换牌重抽不带 xio_rui① 的“第一回合”奖励。
  const sb = newFight({ bonds: [], seed: 9552 }).b;
  const sr = newFight({ bonds: [RUI], seed: 9552 }).b;
  sb.transform(); sr.transform();
  assert.equal(sr.switchForm('x_beta'), true);
  assert.equal(sb.switchForm('x_beta'), true);
  assert.equal(sr.piles.hand.length, sb.piles.hand.length, 'switchForm重抽不再多1（仅开始/变身两次）');
});

test('F3 琉依①手牌上限：真实drawCards未越界；预置上限-1张手牌且首次奖励生效时仍恰好封顶，不溢出', () => {
  const { b } = newFight({ bonds: [RUI], seed: 9553 });
  const limit = b.handLimit();
  const before = limit - 1;
  b.piles.hand = Array.from({ length: before }, () => realCard('evade'));
  b.piles.discard = [];
  b.piles.draw = fillDraw('vehicle', 30);
  b.v.energy = 20;
  const draws0 = drawFxCount(b);
  b.beginPlayerTurn(true); // 首次分支带琉依抽牌奖励，drawCards内部必须按上限截断。
  assert.equal(b.piles.hand.length, limit, `预置${before}张→仍只补到上限${limit}，不溢出`);
  assert.equal(drawFxCount(b) - draws0, 1, '只实际抽到剩余1个空位');
  assert.equal(b.piles.hand.length <= b.handLimit(), true);
});

// =====================================================================
// G. xio_rui②：每次进入钩子给 Tiga dexterity1+keen_sight5
// =====================================================================

test('G1 琉依②：真实transform后tiga dex1+keen_sight5；switchForm不加；再次触发进入钩子叠加到2/10（无首次限制）', () => {
  const { b } = newFight({ bonds: [RUI], advanced: [RUI], seed: 9560 });
  assert.equal(b.v.statuses.dexterity, undefined, '车辆阶段不给护盾强化');
  assert.equal(b.v.statuses.keen_sight, undefined, '车辆阶段不给锐视');
  b.transform();
  const t = b.tiga;
  assert.equal(t.statuses.dexterity, 1, '进入奥特曼阶段获得1层护盾强化');
  assert.equal(t.statuses.keen_sight, 5, '进入奥特曼阶段获得5层锐视');
  assert.equal(fxCount(b, 'bond', '装有与大家合照的相框'), 1);
  assert.equal(b.switchForm('x_beta'), true);
  assert.equal(t.statuses.dexterity, 1, 'switchForm不算进入阶段：护盾强化保持1');
  assert.equal(t.statuses.keen_sight, 5, 'switchForm不再加锐视');
  assert.equal(fxCount(b, 'bond', '装有与大家合照的相框'), 1);
  b.applyXioTransformBonds();
  assert.equal(t.statuses.dexterity, 2, '重复进入钩子再次+1（没有每场/首次限制）');
  assert.equal(t.statuses.keen_sight, 10, '重复进入钩子再次+5锐视');
  assert.equal(fxCount(b, 'bond', '装有与大家合照的相框'), 2);
});

test('G2 琉依②负例：只持普通bond未解锁进阶时，vehicle与transform后均无dex/keen，重复hook也不生效', () => {
  const { run, b } = newFight({ bonds: [RUI], seed: 9561 });
  assert.equal(run.bondAbilities.includes(RUI), false);
  assert.equal(b.v.statuses.dexterity, undefined);
  assert.equal(b.v.statuses.keen_sight, undefined);
  b.transform();
  assert.equal(b.tiga.statuses.dexterity, undefined, '未解锁进阶不给护盾强化');
  assert.equal(b.tiga.statuses.keen_sight, undefined, '未解锁进阶不给锐视');
  b.applyXioTransformBonds();
  assert.equal(b.tiga.statuses.dexterity, undefined);
  assert.equal(b.tiga.statuses.keen_sight, undefined);
  assert.equal(fxCount(b, 'bond', '装有与大家合照的相框'), 0);
});

// =====================================================================
// H. 三条一起：真实同场组合触发，不互相截断
// =====================================================================

test('H1 三条新羁绊全持/全解锁：开局琉依多抽1；真实transform同时给炮火2+护盾强化1+锐视5且多抽1；机体阶段无进阶状态', () => {
  const { b } = newFight({ bonds: NEW_BONDS, advanced: NEW_BONDS, seed: 9570 });
  const base = newFight({ bonds: [], seed: 9570 }).b;
  assert.equal(b.piles.hand.length, base.piles.hand.length + 1, '开局琉依①生效');
  assert.equal(b.v.statuses.firepower, undefined, '机体阶段格尔曼②未触发');
  assert.equal(b.v.statuses.dexterity, undefined, '机体阶段琉依②未触发');
  assert.equal(b.v.statuses.keen_sight, undefined);
  base.transform();
  b.transform();
  assert.equal(b.piles.hand.length, base.piles.hand.length + 1, 'transform首回合琉依①生效');
  assert.equal(b.tiga.statuses.firepower, 2, '格尔曼②炮火2');
  assert.equal(b.tiga.statuses.dexterity, 1, '琉依②护盾强化1');
  assert.equal(b.tiga.statuses.keen_sight, 5, '琉依②锐视5');
  assert.equal(fxCount(b, 'bond', '来了我们的奥特曼'), 1);
  assert.equal(fxCount(b, 'bond', '装有与大家合照的相框'), 1);
  assert.equal(fxCount(b, 'bond', '与奥特曼的合照'), 2);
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
