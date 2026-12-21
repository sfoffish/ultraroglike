// 春野武藏（高斯奥特曼）六组羁绊共 10 个运行时钩子的验收测试。
// 只读加载真实 data/*.json，经由真实 Run / Battle / 卡牌 / 敌人数据；概率用 rng stub 精确控制。
// 运行：node --test tests/cosmos-bonds.test.mjs（沙箱内可直接 node tests/cosmos-bonds.test.mjs）
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDatabase } from '../js/core/data.js';
import { Rng } from '../js/core/rng.js';
import { Battle } from '../js/core/battle.js';
import { Run } from '../js/core/run.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts']) {
  raw[name] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
}
const db = buildDatabase(raw);
const enc = (id) => db.encounters.find((e) => e.id === id);
const BOND_IDS = ['musashi_hiura', 'musashi_kazeki', 'musashi_doihara', 'musashi_morimoto', 'musashi_fujiwara', 'musashi_chaos'];
const BAD_POOL = ['weakness', 'stall', 'power_drain', 'out_of_ammo'];

let uidSeq = 0;
function inst(id) {
  const def = db.cards.get(id);
  assert.ok(def, `缺少真实卡牌 ${id}`);
  return { uid: `mb_${id}_${++uidSeq}`, id, mode: def.mode || 'vehicle' };
}

// 真实 Run + 真实 Battle；advanced 用真实 unlockBondAbility（扣 200 经费）解锁，不直接塞 bondAbilities。
function fight({ bonds = [], advanced = [], seed = 6101, encounterId = 'e1_gorzan', encounter, passives = [] } = {}) {
  const run = new Run(db, seed, {
    protagonist: 'haruno_musashi',
    mechId: 'falcon1',
    bonds: [...bonds],
    passives: [...passives],
  });
  if (advanced.length) {
    run.budget = 10000;
    for (const id of advanced) assert.ok(run.unlockBondAbility(id), `真实解锁进阶失败：${id}`);
  }
  const b = new Battle({ run, encounter: encounter || enc(encounterId), db, rng: new Rng(seed * 7 + 1) });
  b.start();
  b.critChanceOf = () => 0;
  b.enemyCritChance = () => 0;
  b.hitChance = () => 1;
  b.takeFx();
  return { run, b };
}

function toTiga(b) {
  b.transform();
  b.takeFx();
  return b;
}

function customEncounter(ids, kind = 'normal') {
  return { id: `musashi_bond_test_${kind}_${ids.join('_')}`, name: '武藏羁绊测试遭遇', kind, enemies: ids };
}

// 把敌人调成高耐久木桩：保证攻击不会击杀 / 不因残留状态影响断言。
function tank(b, i = 0, patch = {}) {
  const e = b.enemies[i];
  Object.assign(e, { hp: 5000, maxHp: 5000, def: 0, spd: 0, block: 0, alive: true, statuses: {}, tags: [] }, patch);
  return e;
}

// 记录 rng.pick 的入参；按 seq 依次返回（缺口时返回 list[0]）。
function pickSpy(b, seq = []) {
  const calls = [];
  let i = 0;
  b.rng.pick = (list) => {
    calls.push([...list]);
    const v = i < seq.length ? seq[i] : list[0];
    i += 1;
    return v;
  };
  return calls;
}

// =====================================================================
// 数据契约 + 核心已完成的卡欧斯②回归
// =====================================================================

test('武藏六组羁绊：passive / 空 effects / 文案与进阶齐全；卡欧斯②仍按 hasBond+hasAbility 精确替换', () => {
  const { run } = fight({ bonds: [] });
  for (const id of BOND_IDS) {
    const bond = db.bonds.get(id);
    assert.ok(bond, `缺羁绊 ${id}`);
    assert.equal(bond.protagonist, 'haruno_musashi');
    assert.equal(bond.trigger, 'passive');
    assert.deepEqual(bond.effects, []);
    assert.deepEqual(bond.abilityEffects, []);
    assert.ok(bond.abilityName, `${id} 有进阶名称`);
    assert.ok(bond.abilityDesc, `${id} 有进阶描述`);
    assert.ok(run.bondPool.some((x) => x.id === id), `${id} 在武藏 bondPool`);
  }
  assert.equal(run.maxBonds, 6);

  const moon = db.cards.get('cosmos_moonlight_wave');
  const kuz = db.cards.get('cosmos_kuzumiu_ray');
  const future = db.cards.get('cosmos_future_smash');
  const moonEx = moon.effects.find((e) => e.type === 'execute_low_hp');
  const kuzEx = kuz.effects.find((e) => e.type === 'execute_low_hp');
  assert.equal(moonEx.advancedOverride.bond, 'musashi_chaos');
  assert.equal(kuzEx.advancedOverride.bond, 'musashi_chaos');
  assert.equal(future.effects.some((e) => e.advancedOverride), false, '未来重击不挂卡欧斯②的替代');

  // 只有普通羁绊：基础档。中间态：仅进阶能力、没有普通羁绊也不生效。
  {
    const { b } = fight({ bonds: ['musashi_chaos'] });
    const p = b.executionProfile(moonEx);
    assert.equal(p.scope, 'single');
    assert.equal(p.excludeBoss, true);
    assert.equal(b.executionProfile(kuzEx).requireStatus, 'ally');
  }
  {
    const { run: r } = fight({ bonds: [] });
    r.bondAbilities.push('musashi_chaos'); // 异常存档形状：只有进阶、没有普通羁绊
    const b = new Battle({ run: r, encounter: enc('e1_gorzan'), db, rng: new Rng(3) });
    assert.equal(b.executionProfile(moonEx).scope, 'single', '无普通羁绊时不能触发进阶替代');
  }
  {
    const { b } = fight({ bonds: ['musashi_chaos'], advanced: ['musashi_chaos'] });
    assert.equal(b.executionProfile(moonEx).scope, 'all');
    assert.equal(b.executionProfile(moonEx).excludeBoss, false);
    assert.equal(b.executionProfile(kuzEx).requireStatus, null);
    assert.equal(b.executionProfile(kuzEx).excludeBoss, true);
  }
});

// =====================================================================
// 1) 日浦晴光
// =====================================================================

test('日浦① 托举勇者的天空：机体回合开始 30% 获得 1 点行动能量（不是 energy 状态）', () => {
  {
    const { b } = fight({ bonds: ['musashi_hiura'] });
    tank(b);
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.2999; };
    const max = b.v.energyMax;
    b.beginPlayerTurn();
    assert.equal(b.v.energy, max + 1, '刚过 30% 阈值：energy +1');
    assert.equal(b.v.energyMax, max, '不改 energyMax');
    assert.equal(b.v.statuses.energy, undefined, '不是能源状态');
    assert.equal(rolls, 1, '本回合只掷一次');
    assert.ok(b.fx.some((f) => f.kind === 'bond' && f.name === '托举勇者的天空'));
    b.takeFx();

    b.rng.next = () => 0.3;
    b.beginPlayerTurn();
    assert.equal(b.v.energy, b.v.energyMax, '恰好 30% 不触发，能量被重设为上限');

    b.rng.next = () => 0.2999;
    b.beginPlayerTurn();
    assert.equal(b.v.energy, b.v.energyMax + 1, '下回合仍可独立触发');
  }

  // start() 的第一回合也走同一钩子（beginPlayerTurn(first)）
  {
    const run = new Run(db, 6201, { protagonist: 'haruno_musashi', mechId: 'falcon1', bonds: ['musashi_hiura'], passives: [] });
    const b = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(3) });
    b.rng.next = () => 0.2999;
    b.start();
    assert.equal(b.v.energy, b.v.energyMax + 1, '战斗开始的首个机体回合也触发');
  }

  // 奥特曼阶段不触发
  {
    const { b } = fight({ bonds: ['musashi_hiura'] });
    toTiga(b);
    tank(b);
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.1; };
    b.beginPlayerTurn();
    assert.equal(b.tiga.energy, b.tiga.energyMax);
    assert.equal(rolls, 0, 'tiga 阶段连骰都不掷');
  }

  // 补给回合（beginPlayerTurn 在 applyTurnBonds 之前 early return）不触发
  {
    const { b } = fight({ bonds: ['musashi_hiura'] });
    b.fuel = 0;
    b.refueling = true;
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.1; };
    b.beginPlayerTurn();
    assert.equal(b.v.energy, 0);
    assert.equal(rolls, 0);
  }
});

test('日浦② 不依赖力量，也可以使自己变得更强：回合结束未用攻击卡时 50% 得 2 层护盾强化', () => {
  {
    const { b } = fight({ bonds: ['musashi_hiura'], advanced: ['musashi_hiura'] });
    tank(b);
    b.rng.next = () => 0.4999;
    b.applyEndTurnBonds();
    assert.equal(b.v.statuses.dexterity, 2);
    assert.equal(b.usedAttackCardThisTurn, false);
    assert.ok(b.fx.some((f) => f.kind === 'bond' && f.name === '不依赖力量，也可以使自己变得更强'));
  }
  {
    const { b } = fight({ bonds: ['musashi_hiura'], advanced: ['musashi_hiura'] });
    tank(b);
    b.rng.next = () => 0.5;
    b.applyEndTurnBonds();
    assert.equal(b.v.statuses.dexterity, undefined, '恰好 50% 不触发');
  }
  {
    const { b } = fight({ bonds: ['musashi_hiura'] });
    tank(b);
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.1; };
    b.applyEndTurnBonds();
    assert.equal(b.v.statuses.dexterity, undefined, '未解锁进阶不触发');
    assert.equal(rolls, 0);
  }
  {
    // 本回合使用了攻击卡（即使未命中 / 没伤害）——不触发、也不掷骰
    const { b } = fight({ bonds: ['musashi_hiura'], advanced: ['musashi_hiura'] });
    tank(b);
    b.v.energy = 99;
    b.piles.hand = [inst('laser')];
    b.rng.next = () => 0.1;
    b.playCard(0, b.enemies[0].uid);
    assert.equal(b.usedAttackCardThisTurn, true);
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.1; };
    b.applyEndTurnBonds();
    assert.equal(b.v.statuses.dexterity, undefined);
    assert.equal(rolls, 0, '用了攻击卡后连骰都不掷');

    // 下回合重置后可以再次判定
    b.beginPlayerTurn();
    b.rng.next = () => 0.4999;
    b.applyEndTurnBonds();
    assert.equal(b.v.statuses.dexterity, 2, '新回合未使用攻击卡可再次触发');
  }
  {
    // 只用技能 / 防御牌不算使用了攻击卡
    const { b } = fight({ bonds: ['musashi_hiura'], advanced: ['musashi_hiura'] });
    tank(b);
    b.v.energy = 99;
    b.piles.hand = [inst('evade')];
    b.rng.next = () => 0.4999;
    b.playCard(0);
    assert.equal(b.usedAttackCardThisTurn, false);
    b.applyEndTurnBonds();
    assert.equal(b.v.statuses.dexterity, 2);
  }
  {
    // 奥特曼阶段同样生效
    const { b } = fight({ bonds: ['musashi_hiura'], advanced: ['musashi_hiura'] });
    toTiga(b);
    b.tiga.statuses = {};
    b.rng.next = () => 0.4999;
    b.applyEndTurnBonds();
    assert.equal(b.tiga.statuses.dexterity, 2);
  }
});

// =====================================================================
// 2) 风吹圭介
// =====================================================================

test('风吹① 冷风吹向春光：每回合首次攻击卡后等概率 2 层力量 / 能源 / 炮火，效果在本卡结算后', () => {
  {
    const { b } = fight({ bonds: ['musashi_kazeki'] });
    tank(b);
    const calls = pickSpy(b, ['strength']);
    b.v.energy = 99;
    b.piles.hand = [inst('evade')];
    assert.equal(b.playCard(0).ok, true);
    assert.equal(calls.length, 0, '技能卡不消耗攻击卡的首次机会');
    assert.equal(b.oncePerTurnKeys.has('musashi_kazeki_first_attack'), false);

    b.v.energy = 99;
    b.piles.hand = [inst('laser')];
    b.rng.next = () => 0.1;
    const hpBefore = b.enemies[0].hp;
    const res = b.playCard(0, b.enemies[0].uid);
    assert.equal(res.ok, true);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0], ['strength', 'energy', 'firepower']);
    assert.equal(b.v.statuses.strength, 2);
    assert.equal(b.enemies[0].hp, hpBefore - 7, '本卡 damage 仍按 7 计算：新获得的力量不增强触发它的这张卡');
    assert.ok(b.oncePerTurnKeys.has('musashi_kazeki_first_attack'));

    // 同回合第二张攻击卡不再触发
    b.v.energy = 99;
    b.piles.hand = [inst('laser')];
    b.rng.next = () => 0.1;
    b.playCard(0, b.enemies[0].uid);
    assert.equal(calls.length, 1);
    assert.equal(b.v.statuses.strength, 2);

    // 下回合（包括变身等新 beginPlayerTurn）重新有机会
    b.beginPlayerTurn();
    b.v.energy = 99;
    b.piles.hand = [inst('laser')];
    const calls2 = pickSpy(b, ['firepower']);
    b.rng.next = () => 0.1;
    b.playCard(0, b.enemies[0].uid);
    assert.equal(calls2.length, 1);
    assert.equal(b.v.statuses.firepower, 2);
  }

  // 三选一映射：strength / energy / firepower（后者是状态，不是行动能量）
  for (let i = 0; i < 3; i += 1) {
    const { b } = fight({ bonds: ['musashi_kazeki'] });
    tank(b);
    const key = ['strength', 'energy', 'firepower'][i];
    const calls = pickSpy(b, [key]);
    b.rng.next = () => 0.1;
    b.v.energy = 99;
    b.piles.hand = [inst('laser')];
    b.playCard(0, b.enemies[0].uid);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0], ['strength', 'energy', 'firepower']);
    assert.equal(b.v.statuses[key], 2, `pick[${i}] → ${key}`);
    if (key === 'energy') assert.equal(b.v.energy, 98, '能源状态 ≠ 行动能量（只扣了激光炮的 1 点）');
  }

  // 多段攻击只触发一次（自动追击不重复触发）
  {
    const { b } = fight({ bonds: ['musashi_kazeki'] });
    tank(b);
    const calls = pickSpy(b, ['energy']);
    b.rng.next = () => 0.1;
    b.v.energy = 99;
    b.piles.hand = [inst('vulcan')];
    assert.equal(b.playCard(0, b.enemies[0].uid).ok, true);
    assert.equal(calls.length, 1, '3 段攻击也只触发一次');
    assert.equal(b.v.statuses.energy, 2);

    const { b: b2 } = fight({ bonds: ['musashi_kazeki'] });
    toTiga(b2);
    tank(b2);
    b2.tiga.statuses = { light: 1 };
    b2.tiga.turnsLeft = 3;
    const c2 = pickSpy(b2, ['strength']);
    b2.rng.next = () => 0.1;
    b2.tiga.energy = 99;
    b2.piles.hand = [inst('t_zepellion')];
    assert.equal(b2.playCard(0, b2.enemies[0].uid).ok, true);
    assert.ok(b2.followupUsedThisBattle.has('t_timer_flash_radiant'), '追击确实触发');
    assert.equal(c2.length, 1, '自动追击不额外触发风吹①');
  }

  // 奥特曼阶段：给当前 actor（tiga）
  {
    const { b } = fight({ bonds: ['musashi_kazeki'] });
    toTiga(b);
    tank(b);
    b.tiga.statuses = {};
    const calls = pickSpy(b, ['strength']);
    b.rng.next = () => 0.1;
    b.tiga.energy = 99;
    b.piles.hand = [inst('cosmos_luna_ray')];
    assert.equal(b.playCard(0, b.enemies[0].uid).ok, true);
    assert.equal(calls.length, 1);
    assert.equal(b.tiga.statuses.strength, 2);
  }
});

test('风吹② 这片光，我也想守住：每次成功回避可掷 30%，成功后本回合才占名额', () => {
  {
    const { b } = fight({ bonds: ['musashi_kazeki'] });
    tank(b);
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.1; };
    b.onDodgeSuccess(b.v, { name: '测试攻击' }, 'test');
    assert.equal(b.v.statuses.light, undefined, '未解锁进阶不触发');
    assert.equal(rolls, 0);
  }
  {
    const { b } = fight({ bonds: ['musashi_kazeki'], advanced: ['musashi_kazeki'] });
    tank(b);
    b.rng.next = () => 0.2999;
    b.onDodgeSuccess(b.v, { name: '测试攻击' }, 'ito_junkichi');
    assert.equal(b.v.statuses.light, 1, '获得的是光明 light');
    assert.equal(b.v.statuses.radiance, undefined, '不是光芒 radiance');
    assert.ok(b.oncePerTurnKeys.has('musashi_kazeki_light'));
    assert.ok(b.fx.some((f) => f.kind === 'bond' && f.name === '这片光，我也想守住'));
  }
  {
    const { b } = fight({ bonds: ['musashi_kazeki'], advanced: ['musashi_kazeki'] });
    tank(b);
    b.rng.next = () => 0.3;
    b.onDodgeSuccess(b.v, { name: '测试攻击' }, 'test');
    assert.equal(b.v.statuses.light, undefined, '恰好 30% 不触发');
    assert.equal(b.oncePerTurnKeys.has('musashi_kazeki_light'), false, '失败不占名额');
  }
  {
    const { b } = fight({ bonds: ['musashi_kazeki'], advanced: ['musashi_kazeki'] });
    tank(b);
    const seq = [0.3, 0.1];
    b.rng.next = () => (seq.length ? seq.shift() : 0.99);
    b.onDodgeSuccess(b.v, { name: '测试攻击' }, 'test');
    assert.equal(b.v.statuses.light, undefined, '第一次失败');
    assert.equal(b.oncePerTurnKeys.has('musashi_kazeki_light'), false);
    b.onDodgeSuccess(b.v, { name: '测试攻击' }, 'test');
    assert.equal(b.v.statuses.light, 1, '同回合第二次成功');
    assert.ok(b.oncePerTurnKeys.has('musashi_kazeki_light'));

    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.1; };
    b.onDodgeSuccess(b.v, { name: '测试攻击' }, 'test');
    assert.equal(rolls, 0, '成功后本回合不再掷骰');
    assert.equal(b.v.statuses.light, 1);

    b.beginPlayerTurn();
    b.rng.next = () => 0.1;
    b.onDodgeSuccess(b.v, { name: '测试攻击' }, 'test');
    assert.equal(b.v.statuses.light, 2, '下回合重置后可再次成功');
  }
  {
    const { b } = fight({ bonds: ['musashi_kazeki'], advanced: ['musashi_kazeki'] });
    tank(b);
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.1; };
    const other = { name: '不是玩家', statuses: {} };
    b.onDodgeSuccess(other, { name: '测试攻击' }, 'test');
    assert.equal(other.statuses.light, undefined, '非当前 actor 的 target 不触发');
    assert.equal(rolls, 0);
  }
  {
    // 负速度多段逐段 miss 不经过 onDodgeSuccess：不算“成功回避整次敌方攻击”
    const { b } = fight({ bonds: ['musashi_kazeki'], advanced: ['musashi_kazeki'] });
    tank(b);
    const e = b.enemies[0];
    const oldMove = e.move;
    e.move = { id: 'test_multi_miss', name: '测试连击', damage: 5, times: 2, intent: 'attack' };
    b.enemyMultiHitMiss = () => 1;
    b.rng.next = () => 0.1;
    const hpBefore = b.v.hp;
    b.enemyPhaseRunning = true;
    b.enemyAct(e);
    b.enemyPhaseRunning = false;
    e.move = oldMove;
    assert.equal(b.v.hp, hpBefore, '逐段全部落空');
    assert.equal(b.v.statuses.light, undefined);
    assert.equal(b.oncePerTurnKeys.has('musashi_kazeki_light'), false);
  }
});

// =====================================================================
// 3) 土井原勉
// =====================================================================

test('土井原① 我不是饭桶：每回合首次用任意卡后 40% 抽 1 张；失败也消耗首次', () => {
  {
    const { b } = fight({ bonds: ['musashi_doihara'] });
    tank(b);
    const drawBefore = b.piles.draw.length;
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.3999; };
    b.v.energy = 99;
    b.piles.hand = [inst('evade')];
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.piles.hand.length, 1, '打出 1 张后 drawCards(1) 抽回 1 张');
    assert.equal(b.piles.draw.length, drawBefore - 1);
    assert.equal(rolls, 1);
    assert.ok(b.fx.some((f) => f.kind === 'bond' && f.name === '我不是饭桶'));
    assert.ok(b.oncePerTurnKeys.has('musashi_doihara_first_card'));

    b.v.energy = 99;
    b.piles.hand = [inst('evade')];
    b.playCard(0);
    assert.equal(b.piles.hand.length, 0, '同回合第二张卡不再抽');
    assert.equal(rolls, 1, '第二张卡不再掷骰');
  }
  {
    const { b } = fight({ bonds: ['musashi_doihara'] });
    tank(b);
    b.rng.next = () => 0.4;
    b.v.energy = 99;
    b.piles.hand = [inst('evade')];
    b.playCard(0);
    assert.equal(b.piles.hand.length, 0, '恰好 40% 不抽牌');
    assert.ok(b.oncePerTurnKeys.has('musashi_doihara_first_card'), '失败也先占首次');

    b.rng.next = () => 0.1;
    b.v.energy = 99;
    b.piles.hand = [inst('evade')];
    b.playCard(0);
    assert.equal(b.piles.hand.length, 0, '首次失败后本回合后续卡不再补判');
  }
  {
    // canPlay 拒绝（能量不足）不算“使用卡牌”，不消耗首次机会
    const { b } = fight({ bonds: ['musashi_doihara'] });
    tank(b);
    b.v.energy = 0;
    b.piles.hand = [inst('evade')];
    const rejected = b.playCard(0);
    assert.equal(rejected.ok, false);
    assert.equal(b.oncePerTurnKeys.has('musashi_doihara_first_card'), false);

    b.v.energy = 99;
    b.rng.next = () => 0.3999;
    b.piles.hand = [inst('evade')];
    b.playCard(0);
    assert.equal(b.piles.hand.length, 1, '下一张成功使用的牌仍可触发');
  }
  {
    // 攻击牌也属于任意卡牌；抽牌受手牌上限约束但机会仍被消耗
    const { b } = fight({ bonds: ['musashi_doihara'] });
    tank(b);
    b.v.energy = 99;
    b.rng.next = () => 0.3999;
    b.piles.hand = [inst('laser')];
    assert.equal(b.playCard(0, b.enemies[0].uid).ok, true);
    assert.equal(b.piles.hand.length, 1, '攻击牌同样触发抽 1');

    const { b: b2 } = fight({ bonds: ['musashi_doihara'] });
    tank(b2);
    b2.piles.hand = Array.from({ length: b2.handLimit() }, () => inst('evade'));
    let rolls = 0;
    b2.rng.next = () => { rolls += 1; return 0.1; };
    b2.applyMusashiCardUseBonds({}, 'other', { cost: 0 });
    assert.equal(b2.piles.hand.length, b2.handLimit(), '手牌已满不会超过上限');
    assert.equal(rolls, 1, '仍掷了一次骰');
    assert.ok(b2.oncePerTurnKeys.has('musashi_doihara_first_card'));
  }
  {
    // 变身是新的玩家回合：奥特曼阶段也有每回合首次机会
    const { b } = fight({ bonds: ['musashi_doihara'] });
    toTiga(b);
    tank(b);
    b.rng.next = () => 0.3999;
    b.tiga.energy = 99;
    b.piles.hand = [inst('cosmos_luna_guard')];
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.piles.hand.length, 1, '奥特曼阶段同样抽 1');
    assert.ok(b.oncePerTurnKeys.has('musashi_doihara_first_card'));
  }
});

test('土井原② 只要肯去相信，梦想就会实现：每回合首次实付恰好 3 费的卡后 25% 返还 1 点行动能量', () => {
  {
    const { b } = fight({ bonds: ['musashi_doihara'], advanced: ['musashi_doihara'] });
    tank(b);
    b.rng.next = () => 0.2499;
    b.v.energy = 10;
    b.piles.hand = [inst('max_cannon')];
    assert.equal(b.playCard(0, b.enemies[0].uid).ok, true);
    assert.equal(b.v.energy, 8, '10 - 3 + 1 = 8');
    assert.equal(b.v.statuses.energy, undefined, '返还是行动能量，不是 energy 状态');
    assert.ok(b.fx.some((f) => f.kind === 'bond' && f.name === '只要肯去相信，梦想就会实现'));
    assert.ok(b.oncePerTurnKeys.has('musashi_doihara_cost3'));
  }
  {
    const { b } = fight({ bonds: ['musashi_doihara'], advanced: ['musashi_doihara'] });
    tank(b);
    b.rng.next = () => 0.25;
    b.v.energy = 10;
    b.piles.hand = [inst('max_cannon')];
    b.playCard(0, b.enemies[0].uid);
    assert.equal(b.v.energy, 7, '恰好 25% 不返还');
    assert.ok(b.oncePerTurnKeys.has('musashi_doihara_cost3'), '失败已消耗本回合首次');
  }
  {
    // 2 费牌不消耗首次；下一张 3 费牌仍可触发
    const { b } = fight({ bonds: ['musashi_doihara'], advanced: ['musashi_doihara'] });
    tank(b);
    b.rng.next = () => 0.9999;
    b.v.energy = 10;
    b.piles.hand = [inst('vulcan')];
    b.playCard(0, b.enemies[0].uid);
    assert.equal(b.v.energy, 8);
    assert.equal(b.oncePerTurnKeys.has('musashi_doihara_cost3'), false, '2 费牌不占 3 费首次');

    b.rng.next = () => 0.2499;
    b.v.energy = 10;
    b.piles.hand = [inst('max_cannon')];
    b.playCard(0, b.enemies[0].uid);
    assert.equal(b.v.energy, 8, '3 费牌成功返还');
  }
  {
    // 首次 3 费牌失败后，同回合第二张 3 费牌不再试
    const { b } = fight({ bonds: ['musashi_doihara'], advanced: ['musashi_doihara'] });
    tank(b);
    b.v.energy = 30;
    b.rng.next = () => 0.25;
    b.piles.hand = [inst('max_cannon')];
    b.playCard(0, b.enemies[0].uid);
    assert.equal(b.v.energy, 27, '第一张 3 费失败');

    b.rng.next = () => 0.0001;
    b.piles.hand = [inst('max_cannon')];
    b.playCard(0, b.enemies[0].uid);
    assert.equal(b.v.energy, 24, '第二张 3 费不再返还');
    assert.ok(b.oncePerTurnKeys.has('musashi_doihara_cost3'));
  }
  {
    // 折扣后实付 3→2 不触发
    const { b } = fight({ bonds: ['musashi_doihara'], advanced: ['musashi_doihara'] });
    tank(b);
    b.rng.next = () => 0.0001;
    b.v.energy = 10;
    b.costDown = 1;
    b.piles.hand = [inst('max_cannon')];
    b.playCard(0, b.enemies[0].uid);
    assert.equal(b.v.energy, 8, '实付 2：10 - 2，无返还');
    assert.equal(b.oncePerTurnKeys.has('musashi_doihara_cost3'), false, '实付 2 不占首次');
  }
  {
    // 4 费被减为实付 3 → 触发（临时测试卡，只住在 db.cards 的内存里，try/finally 恢复）
    const tempId = '__musashi_test_cost4';
    db.cards.set(tempId, {
      id: tempId,
      name: '测试四费卡',
      mode: 'vehicle',
      type: 'skill',
      rarity: 'common',
      cost: 4,
      glyph: '临',
      text: '获得 1 点护盾。',
      effects: [{ type: 'block', amount: 1 }],
    });
    try {
      const { b } = fight({ bonds: ['musashi_doihara'], advanced: ['musashi_doihara'] });
      tank(b);
      b.rng.next = () => 0.0001;
      b.v.energy = 10;
      b.nextCardDiscount = 1;
      b.piles.hand = [inst(tempId)];
      assert.equal(b.canPlay(0).cost, 3, '原价 4，减 1 后实付 3');
      assert.equal(b.playCard(0).ok, true);
      assert.equal(b.v.energy, 8, '按实付 3 扣费并返还 1');
      assert.ok(b.oncePerTurnKeys.has('musashi_doihara_cost3'));
    } finally {
      db.cards.delete(tempId);
    }
  }
  {
    // 未解锁进阶不触发
    const { b } = fight({ bonds: ['musashi_doihara'] });
    tank(b);
    b.rng.next = () => 0.0001;
    b.v.energy = 10;
    b.piles.hand = [inst('max_cannon')];
    b.playCard(0, b.enemies[0].uid);
    assert.equal(b.v.energy, 7);
    assert.equal(b.oncePerTurnKeys.has('musashi_doihara_cost3'), false);
  }
  {
    // 奥特曼阶段同样生效
    const { b } = fight({ bonds: ['musashi_doihara'], advanced: ['musashi_doihara'] });
    toTiga(b);
    tank(b);
    b.rng.next = () => 0.0001;
    b.tiga.energy = 10;
    b.piles.hand = [inst('cosmos_moonlight_wave')];
    assert.equal(b.playCard(0, b.enemies[0].uid).ok, true);
    assert.equal(b.tiga.energy, 8, 'tiga：10 - 3 + 1');
    assert.ok(b.oncePerTurnKeys.has('musashi_doihara_cost3'));
  }
  {
    // 行动能量可超过 energyMax（无上限口径）
    const { b } = fight({ bonds: ['musashi_doihara'], advanced: ['musashi_doihara'] });
    tank(b);
    b.rng.next = () => 0.0001;
    b.v.energyMax = 1;
    b.v.energy = 10;
    b.piles.hand = [inst('max_cannon')];
    b.playCard(0, b.enemies[0].uid);
    assert.equal(b.v.energy, 8);
    assert.ok(b.v.energy > b.v.energyMax, '返还后允许超过 energyMax');
  }
});

// =====================================================================
// 4) 森本绫乃
// =====================================================================

test('森本① Ager MAX的守望：燃油耗尽 40% 得 3 层炮火，所有来源走同一 onFuelExhausted，0→0 不再触发', () => {
  {
    const { b } = fight({ bonds: ['musashi_morimoto'] });
    tank(b);
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.3999; };
    b.onFuelExhausted();
    assert.equal(b.v.statuses.firepower, 3);
    assert.equal(rolls, 1);
    assert.ok(b.fx.some((f) => f.kind === 'bond' && f.name === 'Ager MAX的守望'));

    b.fuel = 1;
    b.rng.next = () => 0.1;
    b.onFuelExhausted();
    assert.equal(b.v.statuses.firepower, 6, '补给后再次耗尽可再触发（不是每场一次）');
  }
  {
    const { b } = fight({ bonds: ['musashi_morimoto'] });
    tank(b);
    b.rng.next = () => 0.4;
    b.onFuelExhausted();
    assert.equal(b.v.statuses.firepower, undefined, '恰好 40% 不触发');
  }
  {
    // 回合结束自然耗尽：正好在 decay 之后获得，当回合不衰减
    const { b } = fight({ bonds: ['musashi_morimoto'] });
    tank(b);
    b.fuel = 1;
    b.enemyPhase = () => {};
    b.rng.next = () => 0.3999;
    b.endTurn();
    assert.equal(b.fuel, 0);
    assert.equal(b.v.statuses.firepower, 3, '耗尽获得的炮火不会被当回合 decay 清掉');
    assert.ok(b.fx.some((f) => f.kind === 'bond' && f.name === 'Ager MAX的守望'));
  }
  {
    // 卡牌 fuel 效果：2 → 1 不触发（光子力引擎全开需要至少 2 燃油，不能连续打第二张）
    const { b } = fight({ bonds: ['musashi_morimoto'] });
    tank(b);
    b.fuel = 2;
    b.v.energy = 99;
    b.rng.next = () => 0.1;
    b.piles.hand = [inst('photon_engine')];
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.fuel, 1);
    assert.equal(b.v.statuses.firepower, undefined, '未到 0 不触发');
  }
  {
    // 敌方 drain 把燃油扣到 0：同样走 onFuelExhausted（真实数据：莫奈拉女王·女王触手）
    const { b } = fight({
      bonds: ['musashi_morimoto'],
      encounter: customEncounter(['monera']),
    });
    tank(b);
    const e = b.enemies[0];
    e.move = db.enemies.get('monera').moves.find((m) => m.id === 'tentacle');
    b.fuel = 1;
    b.enemyPhaseRunning = true;
    b.rng.next = () => 0.1; // 命中 / 暴击 0 / 50% drain / 40% 羁绊 都成功
    b.enemyAct(e);
    b.enemyPhaseRunning = false;
    assert.equal(b.fuel, 0);
    assert.equal(b.v.statuses.firepower, 3, '敌方 drain 耗尽的来源也触发');
  }
  {
    // 0 → 0：fuel 卡在 0 再扣一次不会触发
    const { b } = fight({ bonds: ['musashi_morimoto'] });
    tank(b);
    b.fuel = 0;
    b.v.energy = 99;
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.1; };
    b.piles.hand = [inst('photon_engine')];
    b.playCard(0);
    assert.equal(b.fuel, 0);
    assert.equal(b.v.statuses.firepower, undefined);
    assert.equal(rolls, 0, '0→0 连骰都不掷');
  }
  {
    // 变身继承 3 层炮火；奥特曼阶段 onFuelExhausted 直接 return 不触发
    const { b } = fight({ bonds: ['musashi_morimoto'] });
    tank(b);
    b.rng.next = () => 0.3999;
    b.onFuelExhausted();
    b.transform();
    assert.equal(b.tiga.statuses.firepower, 3, '炮火在变身时继承');
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.1; };
    b.onFuelExhausted();
    assert.equal(rolls, 0);
    assert.equal(b.tiga.statuses.firepower, 3);
  }
});

test('森本② 这只青蛙承载着我的信念：奥特曼阶段当前耐久严格低于 35% 时 30% 得 1 回合爆发', () => {
  {
    const { b } = fight({ bonds: ['musashi_morimoto'], advanced: ['musashi_morimoto'] });
    toTiga(b);
    b.tiga.maxHp = 1000;
    b.tiga.hp = 349;
    b.rng.next = () => 0.2999;
    b.beginPlayerTurn();
    assert.equal(b.tiga.statuses.burst, 1);
    assert.equal(b.tiga.statuses.strength, undefined);
    assert.ok(b.fx.some((f) => f.kind === 'bond' && f.name === '这只青蛙承载着我的信念'));
    // 刚获得的爆发不会追溯扣掉本回合已初始化的能量
    assert.equal(b.tiga.energy, b.tiga.energyMax + 1, '本回合 energy 不回溯减少');
    // 下回合仍低于 35% 可再次独立触发（无每场一次限制）
    b.rng.next = () => 0.2999;
    b.beginPlayerTurn();
    assert.equal(b.tiga.statuses.burst, 2);
    assert.equal(b.tiga.energy, b.tiga.energyMax, '下一回合按爆发后的上限回能');
  }
  {
    // 恰好 35% 不触发，且不掷骰（条件先于概率）
    const { b } = fight({ bonds: ['musashi_morimoto'], advanced: ['musashi_morimoto'] });
    toTiga(b);
    b.tiga.maxHp = 1000;
    b.tiga.hp = 350;
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.1; };
    b.beginPlayerTurn();
    assert.equal(b.tiga.statuses.burst, undefined);
    assert.equal(rolls, 0);
  }
  {
    // 恰好 30% 概率阈值不中
    const { b } = fight({ bonds: ['musashi_morimoto'], advanced: ['musashi_morimoto'] });
    toTiga(b);
    b.tiga.maxHp = 1000;
    b.tiga.hp = 349;
    b.rng.next = () => 0.3;
    b.beginPlayerTurn();
    assert.equal(b.tiga.statuses.burst, undefined);
  }
  {
    // 未解锁进阶、或不是奥特曼阶段均不触发
    {
      const { b } = fight({ bonds: ['musashi_morimoto'] });
      toTiga(b);
      b.tiga.maxHp = 1000;
      b.tiga.hp = 300;
      let rolls = 0;
      b.rng.next = () => { rolls += 1; return 0.1; };
      b.beginPlayerTurn();
      assert.equal(b.tiga.statuses.burst, undefined);
      assert.equal(rolls, 0);
    }
    {
      const { b } = fight({ bonds: ['musashi_morimoto'], advanced: ['musashi_morimoto'] });
      tank(b);
      b.v.maxHp = 1000;
      b.v.hp = 300;
      let rolls = 0;
      b.rng.next = () => { rolls += 1; return 0.1; };
      b.beginPlayerTurn();
      assert.equal(b.v.statuses.burst, undefined, '机体阶段不触发');
      assert.equal(rolls, 0);
    }
  }
  {
    // 判定在炙蚀 tick 之后：352/1000（未低于 35%）先吃 5 点炙蚀 → 347，随后 30% 成功
    const { b } = fight({ bonds: ['musashi_morimoto'], advanced: ['musashi_morimoto'] });
    toTiga(b);
    b.tiga.maxHp = 1000;
    b.tiga.hp = 352;
    b.tiga.statuses = { poison: 5 };
    b.rng.next = () => 0.2999;
    b.beginPlayerTurn();
    assert.equal(b.tiga.hp, 347, '炙蚀先结算');
    assert.equal(b.tiga.statuses.burst, 1, '用炙蚀后的当前耐久判定');
  }
});

// =====================================================================
// 5) 藤原树理
// =====================================================================

test('藤原① 被希望动摇的裁决者：每回合首次成功对敌施加同战后，全体敌人每名独立 2 层四选一不良', () => {
  {
    const { b } = fight({ bonds: ['musashi_fujiwara'] });
    const e = tank(b);
    const calls = pickSpy(b, ['stall']);
    b.addStatus(e, 'ally', 1);
    assert.equal(e.statuses.ally, 1);
    assert.equal(e.statuses.stall, 2);
    assert.deepEqual(calls, [BAD_POOL], '池为 weakness / stall / power_drain / out_of_ammo，不含 weak');
    assert.ok(b.oncePerTurnKeys.has('musashi_fujiwara_ally_first'));

    // 同回合第二次成功施加同战：不再触发①
    b.addStatus(e, 'ally', 1);
    assert.equal(calls.length, 1);
    assert.equal(e.statuses.stall, 2);

    // 下回合重置：再次成功施加同战 → 再次触发
    b.beginPlayerTurn();
    const calls2 = pickSpy(b, ['weakness']);
    b.addStatus(e, 'ally', 1);
    assert.equal(calls2.length, 1);
    assert.equal(e.statuses.weakness, 2, '新回合再触发①');
  }
  {
    // 三敌：每名独立 pick，目标也吃；只普通（未进阶）不会多触发②
    const { b } = fight({ bonds: ['musashi_fujiwara'], encounter: customEncounter(['gorzan', 'gorzan', 'gorzan']) });
    const [e1, e2, e3] = b.enemies.map((_, i) => tank(b, i));
    const calls = pickSpy(b, ['weakness', 'stall', 'power_drain']);
    b.addStatus(e1, 'ally', 1);
    assert.equal(calls.length, 3, '3 敌各 pick 一次（不是一次 pick 全员）');
    for (const c of calls) assert.deepEqual(c, BAD_POOL);
    assert.equal(e1.statuses.weakness, 2);
    assert.equal(e2.statuses.stall, 2);
    assert.equal(e3.statuses.power_drain, 2);
    for (const e of [e1, e2, e3]) assert.equal(e.statuses.weak, undefined, '不会使用 weak（干扰）');
  }
  {
    // 非 ally 状态：不触发、也不消耗首次
    const { b } = fight({ bonds: ['musashi_fujiwara'] });
    const e = tank(b);
    const calls = pickSpy(b, ['weakness']);
    b.addStatus(e, 'poison', 1);
    assert.equal(calls.length, 0);
    assert.equal(b.oncePerTurnKeys.has('musashi_fujiwara_ally_first'), false);
    b.addStatus(e, 'ally', 1);
    assert.equal(calls.length, 1, '随后首次 ally 成功仍能触发');
  }
  {
    // 各种“未成功”不消耗首次：amount 0 / 目标已死 / 玩家自己 / 敌方阶段
    const { b } = fight({ bonds: ['musashi_fujiwara'] });
    const e = tank(b);
    const calls = pickSpy(b, ['weakness']);
    b.addStatus(e, 'ally', 0);
    assert.equal(calls.length, 0);
    e.alive = false;
    b.addStatus(e, 'ally', 1);
    assert.equal(calls.length, 0);
    e.alive = true;
    delete e.statuses.ally;
    b.addStatus(b.v, 'ally', 1); // 玩家获得同战：不算“对敌人施加”
    assert.equal(calls.length, 0);
    b.enemyPhaseRunning = true;
    b.addStatus(e, 'ally', 1); // 敌方阶段来源不算
    b.enemyPhaseRunning = false;
    assert.equal(calls.length, 0);
    delete e.statuses.ally;
    assert.equal(b.oncePerTurnKeys.has('musashi_fujiwara_ally_first'), false, '未成功事件不消耗首次');

    b.addStatus(e, 'ally', 1);
    assert.equal(calls.length, 1, '首次真正成功才触发并占位');
    assert.equal(e.statuses.weakness, 2);
  }
  {
    // 被上限挡下（amount 被削到 0、addStatus 早退）不消耗首次
    const { b } = fight({ bonds: ['musashi_fujiwara'] });
    const e = tank(b);
    e.statuses.ally = 1;
    const cfg = db.config.statuses.ally;
    const prevMax = cfg.maxStacks;
    cfg.maxStacks = 1;
    try {
      const calls = pickSpy(b, ['weakness']);
      b.addStatus(e, 'ally', 1); // 已达 maxStacks=1 → addStatus 内部 amount→0 后 return
      assert.equal(calls.length, 0);
      assert.equal(b.oncePerTurnKeys.has('musashi_fujiwara_ally_first'), false);
    } finally {
      if (prevMax === undefined) delete cfg.maxStacks;
      else cfg.maxStacks = prevMax;
    }
    delete e.statuses.ally;
    const calls2 = pickSpy(b, ['stall']);
    b.addStatus(e, 'ally', 1);
    assert.equal(calls2.length, 1, '解除上限后首次成功仍触发');
  }
  {
    // 虚弱会与敌人已有的力量先抵消；这仍是“成功施加”（已过 addStatus 的写入点）并消耗首次
    const { b } = fight({ bonds: ['musashi_fujiwara'] });
    const e = tank(b);
    e.statuses.strength = 5;
    const calls = pickSpy(b, ['weakness']);
    b.addStatus(e, 'ally', 1);
    assert.equal(calls.length, 1);
    assert.equal(e.statuses.weakness, undefined, '2 层虚弱被 5 层力量完全抵消');
    assert.equal(e.statuses.strength, 3);
    assert.ok(b.oncePerTurnKeys.has('musashi_fujiwara_ally_first'));
  }
  {
    // 既有被动的 ally 施加也走同一钩子：因温柔而生的力量（gentle_power）在攻击卡里 addStatus
    const { b } = fight({
      bonds: ['musashi_fujiwara'],
      passives: ['gentle_power'],
      encounter: customEncounter(['gorzan', 'gorzan']),
    });
    const [e1, e2] = [tank(b, 0), tank(b, 1)];
    const calls = pickSpy(b, ['weakness', 'stall']);
    b.rng.next = () => 0.1; // 命中 / 15% gentle_power 都成功
    b.v.energy = 99;
    b.piles.hand = [inst('laser')];
    assert.equal(b.playCard(0, e1.uid).ok, true);
    assert.equal(b.passives.gentlePower, true);
    assert.equal(e1.statuses.ally, 1, 'gentle_power 已给目标施加同战');
    assert.equal(calls.length, 2, '藤原① 接管这次 addStatus 成功');
    assert.equal(e1.statuses.weakness, 2);
    assert.equal(e2.statuses.stall, 2);
  }
});

test('藤原② 怎么样？很甜哦：每次成功施加同战，除目标外每名存活敌人独立随机 1 层四选一', () => {
  {
    const { b } = fight({
      bonds: ['musashi_fujiwara'],
      advanced: ['musashi_fujiwara'],
      encounter: customEncounter(['gorzan', 'gorzan', 'gorzan']),
    });
    const [e1, e2, e3] = b.enemies.map((_, i) => tank(b, i));
    // 首次：① 3 次 pick（全体 2 层）+ ② 2 次 pick（除目标外 1 层）= 5 次
    const calls = pickSpy(b, ['weakness', 'stall', 'power_drain', 'out_of_ammo', 'weakness']);
    b.addStatus(e1, 'ally', 1);
    assert.equal(calls.length, 5, '① 3 次 + ② 2 次');
    for (const c of calls) assert.deepEqual(c, BAD_POOL);
    assert.equal(e1.statuses.weakness, 2, '目标只吃①的 2 层，②排除目标');
    assert.equal(e1.statuses.stall, undefined);
    assert.equal(e1.statuses.out_of_ammo, undefined);
    assert.equal(e2.statuses.stall, 2);
    assert.equal(e2.statuses.out_of_ammo, 1, '非目标第二次 pick 独立随机 +1');
    assert.equal(e3.statuses.power_drain, 2);
    assert.equal(e3.statuses.weakness, 1);
    assert.equal(b.musashiAllyProcDepth, false, 'guard 已复位');

    // 同回合第二次成功：① 不触发，② 仍然触发（每次成功都触发）
    const calls2 = pickSpy(b, ['stall', 'power_drain']);
    b.addStatus(e1, 'ally', 1);
    assert.equal(calls2.length, 2, '① 不再触发，② 每名其他敌人一次');
    assert.equal(e2.statuses.stall, 3, 'stall 2 + 1');
    assert.equal(e3.statuses.power_drain, 3, 'power_drain 2 + 1');
    assert.equal(e1.statuses.weakness, 2, '目标仍不被②添加');
    assert.equal(e1.statuses.stall, undefined);
  }
  {
    // 只有 1 名敌人：① 1 次 pick，② 无其他目标 → 不 pick、不报错
    const { b } = fight({ bonds: ['musashi_fujiwara'], advanced: ['musashi_fujiwara'] });
    const e = tank(b);
    const calls = pickSpy(b, ['out_of_ammo']);
    b.addStatus(e, 'ally', 1);
    assert.equal(calls.length, 1);
    assert.equal(e.statuses.out_of_ammo, 2);
    assert.equal(b.musashiAllyProcDepth, false);
  }
  {
    // 未解锁进阶：不触发②
    const { b } = fight({ bonds: ['musashi_fujiwara'], encounter: customEncounter(['gorzan', 'gorzan']) });
    const [e1, e2] = [tank(b, 0), tank(b, 1)];
    const calls = pickSpy(b, ['weakness', 'stall']);
    b.addStatus(e1, 'ally', 1);
    assert.equal(calls.length, 2, '仅① 的 2 个敌人');
    assert.equal(e1.statuses.weakness, 2);
    assert.equal(e2.statuses.stall, 2);
    assert.equal(e2.statuses.weakness, undefined);
    assert.equal(e1.statuses.stall, undefined);
  }
});

// =====================================================================
// 6) 卡欧斯
// =====================================================================

test('卡欧斯① 没有心的混沌：每回合开始两阶段各 20% 给随机一名存活敌人 1 层同战；无敌人不掷骰', () => {
  {
    const { b } = fight({ bonds: ['musashi_chaos'] });
    const e = tank(b);
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.1999; };
    const picked = [];
    b.rng.pick = (list) => { picked.push([...list]); return list[0]; };
    b.beginPlayerTurn();
    assert.equal(rolls, 1, '先掷 20%');
    assert.equal(picked.length, 1, '命中后才 pick 目标');
    assert.deepEqual(picked[0], [e], 'pick 入参是 aliveEnemies()');
    assert.equal(e.statuses.ally, 1);

    // 不是每场一次：同一敌人可连续两回合被选中、同战叠层
    b.rng.next = () => 0.1999;
    b.beginPlayerTurn();
    assert.equal(e.statuses.ally, 2, '每回合独立，同战叠加');
  }
  {
    // 恰好 20% 不中，且不消耗 pick
    const { b } = fight({ bonds: ['musashi_chaos'] });
    const e = tank(b);
    let picked = 0;
    b.rng.next = () => 0.2;
    b.rng.pick = () => { picked += 1; return null; };
    b.beginPlayerTurn();
    assert.equal(e.statuses.ally, undefined);
    assert.equal(picked, 0, '概率失败不 pick 目标');
  }
  {
    // 无存活敌人时不掷骰（也不 pick）
    const { b } = fight({ bonds: ['musashi_chaos'] });
    for (const e of b.enemies) e.alive = false;
    let rolls = 0;
    b.rng.next = () => { rolls += 1; return 0.1; };
    b.rng.pick = () => { throw new Error('无敌人时不应 pick'); };
    b.beginPlayerTurn();
    assert.equal(rolls, 0);
  }
  {
    // 只从存活敌人里选：死亡敌人不在 pick 入参
    const { b } = fight({ bonds: ['musashi_chaos'], encounter: customEncounter(['gorzan', 'gorzan']) });
    const [e1, e2] = [tank(b, 0), tank(b, 1)];
    e2.alive = false;
    b.rng.next = () => 0.1999;
    const picked = [];
    b.rng.pick = (list) => { picked.push([...list]); return list[0]; };
    b.beginPlayerTurn();
    assert.deepEqual(picked[0], [e1], '死亡敌人已被 aliveEnemies 过滤');
    assert.equal(e1.statuses.ally, 1);
    assert.equal(e2.statuses.ally, undefined);
  }
  {
    // 奥特曼阶段同样触发
    const { b } = fight({ bonds: ['musashi_chaos'] });
    toTiga(b);
    const e = tank(b);
    b.rng.next = () => 0.1999;
    b.rng.pick = (list) => list[0];
    b.beginPlayerTurn();
    assert.equal(e.statuses.ally, 1, 'tiga 阶段每回合开始也 20% 给同战');
  }
  {
    // start() 的首回合同样触发（start → beginPlayerTurn(true)）
    const run = new Run(db, 6301, { protagonist: 'haruno_musashi', mechId: 'falcon1', bonds: ['musashi_chaos'], passives: [] });
    const b = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(3) });
    b.rng.next = () => 0.1999;
    b.rng.pick = (list) => list[0];
    b.start();
    assert.equal(b.enemies[0].statuses.ally, 1, '战斗开始的第 1 回合也触发');
  }
});
