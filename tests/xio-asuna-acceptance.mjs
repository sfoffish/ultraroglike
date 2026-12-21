// XIO-ASUNA-REDO-QA-01 独立验收（QA）。
// 只读加载真实 data/*.json，以真实 Run / Battle / 真实 XIO 机体与敌方数据独立验证。
// 运行：node tests/xio-asuna-acceptance.mjs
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
const XIO = 'xio_asuna';
const MULTI = 'e1_gorzan_melba';

let passed = 0;
const failures = [];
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

function newRun(opts = {}) {
  const run = new Run(db, opts.seed ?? 9401, {
    protagonist: opts.protagonist || HOST,
    mechId: opts.mechId || 'xio_alpha',
    bonds: opts.bonds || [],
    passives: opts.passives ?? [],
  });
  return run;
}
function unlockAsuna(run) {
  run.budget = Math.max(run.budget || 0, run.bondAbilityCost);
  assert.ok(run.unlockBondAbility(XIO), '真实 unlockBondAbility(xio_asuna) 应成功');
}
function newFight(opts = {}) {
  const run = newRun(opts);
  if (opts.advanced) unlockAsuna(run);
  const encounter = db.encounters.find((x) => x.id === (opts.encounterId || MULTI));
  const b = new Battle({ run, encounter, db, rng: new Rng((opts.seed ?? 9401) * 19 + 7) });
  b.start();
  b.critChanceOf = () => 0;
  b.enemyCritChance = () => 0;
  b.hitChance = () => 1;
  return { run, b };
}

function durable(b, hp = 100000) {
  for (const e of b.enemies) {
    Object.assign(e, { hp, maxHp: hp, def: 0, spd: 0, block: 0, statuses: {}, alive: true });
  }
  return b;
}
function clearAlly(b) {
  for (const e of b.enemies) delete e.statuses.ally;
}
function allyTotal(b) {
  return b.enemies.reduce((sum, e) => sum + (e.statuses.ally || 0), 0);
}
function allyHolders(b) {
  return b.enemies.filter((e) => (e.statuses.ally || 0) > 0);
}
function scriptRng(b, sequence, fallback = 0.5) {
  const calls = [];
  b.rng.next = () => {
    const value = sequence.length ? sequence.shift() : fallback;
    calls.push(value);
    return value;
  };
  return calls;
}
function bondCount(b, name) {
  return b.fx.filter((f) => f.kind === 'bond' && f.name === name).length;
}
const ABILITY_NAME = '和你一起追逐这个梦想';

// =====================================================================
// A. 数据契约
// =====================================================================

test('A1 xio_asuna全字段/文案与用户设定一致；旧名/旧说明/旧触发/旧效果无残留', () => {
  const x = raw.bonds.bonds.find((b) => b.id === XIO);
  assert.ok(x, '存在 xio_asuna');
  assert.equal(x.id, XIO);
  assert.equal(x.protagonist, HOST);
  assert.equal(x.name, '山濑明日奈·地狱训练');
  assert.equal(x.glyph, '奈');
  assert.equal(x.role, 'XIO 实战队员');
  assert.equal(norm(x.desc), '人间体体格+1。');
  assert.equal(x.trigger, 'passive');
  assert.deepEqual(x.effects, [{ type: 'upgrade', kind: 'human', key: 'physique', amount: 1 }]);
  assert.equal(x.abilityName, '和你一起追逐这个梦想');
  assert.equal(norm(x.abilityDesc), '回合结束时，若场上怪兽大于1，有25%几率给其中一只施加同战1回合。');
  assert.deepEqual(x.abilityEffects, []);
  const rawX = JSON.stringify(x);
  for (const old of ['格斗家的支援', '明日奈的训练', 'combat_start', 'status_self', 'strength']) {
    assert.equal(rawX.includes(old), false, `xio_asuna 不应残留旧字段/旧文本 ${old}`);
  }
  const allJson = JSON.stringify(raw.bonds);
  assert.equal(allJson.includes('格斗家的支援'), false, '总 bonds 不应残留旧名1');
  assert.equal(allJson.includes('明日奈的训练'), false, '总 bonds 不应残留旧名2');
});

test('A2 总数108、daichi恰6条、风间渡/神木正太郎未改', () => {
  const list = raw.bonds.bonds;
  assert.equal(list.length, 108);
  assert.deepEqual(list.filter((b) => b.protagonist === HOST).map((b) => b.id),
    ['xio_asuna', 'xio_kazama', 'xio_kamiki', 'xio_guruman', 'xio_sayuri', 'xio_rui']);
  const kazama = db.bonds.get('xio_kazama');
  assert.deepEqual(
    { name: kazama.name, desc: kazama.desc, trigger: kazama.trigger, effects: kazama.effects, abilityName: kazama.abilityName, abilityDesc: kazama.abilityDesc, abilityEffects: kazama.abilityEffects },
    {
      name: '风间渡·现场应援',
      desc: '战斗开始时，获得 1 层护盾强化。',
      trigger: 'combat_start',
      effects: [{ type: 'status_self', status: 'dexterity', amount: 1 }],
      abilityName: '不让你孤军奋战',
      abilityDesc: '人间体操纵 +1。',
      abilityEffects: [{ type: 'upgrade', kind: 'human', key: 'control', amount: 1 }],
    },
  );
  const kamiki = db.bonds.get('xio_kamiki');
  assert.deepEqual(
    { name: kamiki.name, desc: kamiki.desc, trigger: kamiki.trigger, effects: kamiki.effects, abilityName: kamiki.abilityName, abilityDesc: kamiki.abilityDesc, abilityEffects: kamiki.abilityEffects },
    {
      name: '神木正太郎·队长的判断',
      desc: '战斗开始时，获得 1 层战术分析。',
      trigger: 'combat_start',
      effects: [{ type: 'status_self', status: 'power_draw', amount: 1 }],
      abilityName: '并非打倒，而是理解',
      abilityDesc: '机体防护 +1。',
      abilityEffects: [{ type: 'upgrade', kind: 'vehicle', key: 'armor', amount: 1 }],
    },
  );
});

// =====================================================================
// B. 普通①：真实 daichi 的体格/耐久/获得时点/进阶/存档
// =====================================================================

test('B1 真实大地四台机体：不带/带 xio_asuna，physique 0→1，tigaMaxHp按公式上升，vehicleMaxHp不动', () => {
  const rows = [];
  const scale = db.config.human.physiqueScale;
  for (const mechId of ['xio_alpha', 'xio_beta', 'xio_gamma', 'xio_ultimate']) {
    const base = newRun({ mechId, bonds: [], passives: [], seed: 9410 });
    const buff = newRun({ mechId, bonds: [XIO], passives: [], seed: 9410 });
    assert.equal(base.humanUp.physique, 0, `${mechId} 无羁绊体格0`);
    assert.equal(buff.humanUp.physique, 1, `${mechId} 带羁绊体格1`);
    assert.equal(buff.humanUp.control, 0);
    assert.equal(buff.humanUp.aim, 0);
    assert.equal(buff.vehicleMaxHp, base.vehicleMaxHp, '体格不直接改机体最大耐久');
    const expected = Math.floor(buff.vehicleMaxHp * buff.ultra.hpMultiplier * (1 + (scale / 100) * 1));
    assert.equal(buff.tigaMaxHp, expected, `${mechId} tigaMaxHp 按体格公式`);
    assert.ok(buff.tigaMaxHp > base.tigaMaxHp, `${mechId} 带羁绊奥特曼最大耐久应上升`);
    rows.push(`${mechId}:${base.tigaMaxHp}->${buff.tigaMaxHp}`);
  }
  console.log(`INFO  体质+1的奥特曼最大耐久实测: ${rows.join(', ')}`);
});

test('B2 中局通过真实 addBond 获得同样 +1 体格；重复 addBond 返回 false 且不重复 +1', () => {
  const run = newRun({ bonds: ['xio_kazama', 'xio_kamiki'], passives: [], seed: 9411 });
  assert.equal(run.humanUp.physique, 0);
  const before = run.tigaMaxHp;
  assert.equal(run.addBond(XIO), true, '可正常招募到第三位 XIO 羁绊');
  assert.equal(run.humanUp.physique, 1, 'addBond 即刻 +1 体格');
  assert.equal(run.humanUp.control, 0);
  assert.equal(run.humanUp.aim, 0);
  assert.ok(run.bonds.includes(XIO));
  const after = run.tigaMaxHp;
  const expected = Math.floor(run.vehicleMaxHp * run.ultra.hpMultiplier * (1 + (db.config.human.physiqueScale / 100) * 1));
  assert.equal(after, expected);
  assert.ok(after > before);
  assert.equal(run.addBond(XIO), false, '已拥有不能重复 addBond');
  assert.equal(run.humanUp.physique, 1, '重复获得不叠加体格');
  assert.equal(run.tigaMaxHp, after);
});

test('B3 真实 unlockBondAbility 只加进阶资格：abilityEffects为空，不再加体格/不乱改耐久', () => {
  const run = newRun({ bonds: [XIO], passives: [], seed: 9412 });
  assert.equal(run.humanUp.physique, 1);
  const hpBefore = run.tigaMaxHp;
  run.budget = 50;
  assert.equal(run.canUnlockBondAbility(XIO), false, '预算不足不能进阶');
  assert.equal(run.unlockBondAbility(XIO), null);
  assert.equal(run.humanUp.physique, 1, '未成功解锁不改体格');
  run.budget = run.bondAbilityCost;
  assert.equal(run.canUnlockBondAbility(XIO), true);
  assert.ok(run.unlockBondAbility(XIO), '正常解锁进阶');
  assert.equal(run.bondAbilities.includes(XIO), true);
  assert.equal(run.humanUp.physique, 1, '进阶没有第二次+1体格');
  assert.equal(run.humanUp.control, 0);
  assert.equal(run.humanUp.aim, 0);
  assert.equal(run.tigaMaxHp, hpBefore, '进阶不额外改变奥特曼最大耐久');
  assert.equal(run.unlockBondAbility(XIO), null, '已解锁再调用不重复');
  assert.equal(run.humanUp.physique, 1);
});

test('B4 Run.toJSON→JSON→Run.fromJSON 与连续两次往返：physique仍1、tigaMaxHp一致，不发生重复+1', () => {
  const run = newRun({ bonds: [XIO], passives: [], seed: 9413 });
  assert.equal(run.humanUp.physique, 1);
  assert.equal(run.tigaMaxHp, 312, 'xio_alpha实测：260 + 体格1×20% = 312');
  const saved = JSON.parse(JSON.stringify(run.toJSON()));
  assert.deepEqual(saved.humanUp, { physique: 1, control: 0, aim: 0 });
  assert.deepEqual(saved.bonds, [XIO]);
  const loaded1 = Run.fromJSON(db, saved);
  assert.ok(loaded1);
  assert.deepEqual(loaded1.humanUp, { physique: 1, control: 0, aim: 0 }, '首次读档不变成2');
  assert.equal(loaded1.tigaMaxHp, run.tigaMaxHp, '首次读档最大耐久保持312');
  assert.deepEqual(loaded1.bonds, [XIO]);
  const loaded2 = Run.fromJSON(db, JSON.parse(JSON.stringify(loaded1.toJSON())));
  assert.deepEqual(loaded2.humanUp, { physique: 1, control: 0, aim: 0 }, '二次往返仍1');
  assert.equal(loaded2.tigaMaxHp, 312);
  const loaded3 = Run.fromJSON(db, JSON.parse(JSON.stringify(loaded2.toJSON())));
  assert.equal(loaded3.humanUp.physique, 1, '三次往返仍不累计');
});

test('B5 真实开局旧“战斗开始+1力量”已消失：仅xio_asuna及以上三XIO都无多余strength', () => {
  for (const bonds of [[XIO], ['xio_asuna', 'xio_kazama', 'xio_kamiki']]) {
    const { run, b } = newFight({ bonds, passives: [], seed: 9414 });
    assert.equal(run.humanUp.physique, 1);
    assert.equal(b.v.statuses.strength, undefined, `${bonds.length}条XIO羁绊开局不应有旧力量+1`);
    assert.equal(b.fx.some((f) => f.kind === 'bond' && ['格斗家的支援', '明日奈的训练'].includes(f.name)), false);
  }
  const bare = newFight({ bonds: [], passives: [], seed: 9415 });
  assert.equal(bare.b.v.statuses.strength, undefined, '无xio_asuna对照也无力量');
});

// =====================================================================
// C. 进阶②：概率边界、RNG短路、随机目标、一次一只、无伤害、阶段/跨回合
// =====================================================================

test('C1 概率边界：rng=0.25恰不触发、0.99不触发，均只掷1次且无pick；0必触发（共2次RNG）', () => {
  for (const [value, shouldTrigger] of [[0.25, false], [0.99, false]]) {
    const { b } = newFight({ bonds: [XIO], advanced: true, seed: 9420 });
    durable(b);
    const calls = scriptRng(b, [value]);
    b.applyXigEndTurnBonds();
    assert.equal(calls.length, 1, `rng=${value}: 仅概率判定一次，不调用pick`);
    assert.equal(allyTotal(b), 0, `rng=${value}: 不触发`);
    if (!shouldTrigger) assert.equal(bondCount(b, ABILITY_NAME), 0);
  }
  {
    const { b } = newFight({ bonds: [XIO], advanced: true, seed: 9421 });
    durable(b);
    const calls = scriptRng(b, [0, 0.5]);
    b.applyXigEndTurnBonds();
    assert.deepEqual(calls, [0, 0.5], '成功时一次概率+一次pick');
    assert.equal(allyTotal(b), 1, 'rng=0必触发且仅1层');
    assert.equal(bondCount(b, ABILITY_NAME), 1);
  }
});

test('C2 成功时恰给1只、目标服从 rng.pick；每个敌人独立可验证：第二次换目标仍只给该只', () => {
  {
    const { b } = newFight({ bonds: [XIO], advanced: true, seed: 9422 });
    durable(b);
    const [e0, e1] = b.aliveEnemies();
    assert.equal(b.aliveEnemies().length, 2);
    const calls = scriptRng(b, [0, 0.99]);
    b.applyXigEndTurnBonds();
    assert.equal(calls.length, 2);
    assert.equal(e0.statuses.ally, undefined, 'rng.pick=0.99取到第二个');
    assert.equal(e1.statuses.ally, 1);
    assert.equal(allyHolders(b).length, 1, '恰一只');
    assert.equal(allyTotal(b), 1, '恰一层');
  }
  {
    const { b } = newFight({ bonds: [XIO], advanced: true, seed: 9423 });
    durable(b);
    const [e0, e1] = b.aliveEnemies();
    scriptRng(b, [0, 0]);
    b.applyXigEndTurnBonds();
    assert.equal(e0.statuses.ally, 1, 'rng.pick=0取到第一个');
    assert.equal(e1.statuses.ally, undefined);
    assert.equal(allyHolders(b).length, 1);
  }
});

test('C3 触发不造成伤害/不递归：敌方/玩家HP、block、alive不变，无damage fx，只1条同战+1条羁绊fx', () => {
  const { b, run } = newFight({ bonds: [XIO], advanced: true, seed: 9424 });
  durable(b);
  const hp0 = b.enemies.map((e) => e.hp);
  b.v.hp = b.v.maxHp = 500;
  b.v.block = 17;
  const playerHp0 = b.v.hp;
  const playerBlock0 = b.v.block;
  const damage0 = b.fx.filter((f) => f.kind === 'damage').length;
  scriptRng(b, [0, 0.99]);
  b.applyXigEndTurnBonds();
  assert.deepEqual(b.enemies.map((e) => e.hp), hp0, '敌人未受任何伤害');
  assert.equal(b.v.hp, playerHp0);
  assert.equal(b.v.block, playerBlock0);
  assert.equal(b.enemies.every((e) => e.alive), true);
  assert.equal(b.fx.filter((f) => f.kind === 'damage').length, damage0, '没有新增伤害fx');
  assert.equal(bondCount(b, ABILITY_NAME), 1, '未递归多次触发');
  assert.equal(allyTotal(b), 1);
  assert.equal(run.humanUp.physique, 1, '回合效果不改普通体格收益');
});

test('C4 仅1只存活（另一只已死）不触发且完全不调用rng.next（不消耗概率/不pick）', () => {
  const { b } = newFight({ bonds: [XIO], advanced: true, seed: 9425 });
  durable(b);
  const [e0, e1] = b.enemies;
  e1.alive = false;
  e1.hp = 0;
  assert.equal(b.aliveEnemies().length, 1);
  const calls = scriptRng(b, [0, 0.5]);
  b.applyXigEndTurnBonds();
  assert.equal(calls.length, 0, '存活敌人<=1应在掷骰前短路');
  assert.equal(allyTotal(b), 0, '唯一存活敌人也不获得同战');
  assert.equal(e0.statuses.ally, undefined);
  assert.equal(e1.statuses.ally, undefined);
  assert.equal(bondCount(b, ABILITY_NAME), 0);
});

test('C5 无羁绊 / 仅普通未解锁进阶：即使rng=0、≥2存活也不触发，且不消耗RNG（条件短路）', () => {
  {
    const { b, run } = newFight({ bonds: [], passives: [], seed: 9426 });
    durable(b);
    assert.equal(run.humanUp.physique, 0);
    const calls = scriptRng(b, [0, 0.5]);
    b.applyXigEndTurnBonds();
    assert.equal(calls.length, 0, '无羁绊不进入判定、不耗RNG');
    assert.equal(allyTotal(b), 0);
  }
  {
    const { b, run } = newFight({ bonds: [XIO], passives: [], seed: 9427 });
    durable(b);
    assert.equal(run.humanUp.physique, 1, '只持普通①：体格仍+1');
    assert.equal(run.bondAbilities.includes(XIO), false);
    const calls = scriptRng(b, [0, 0.5]);
    b.applyXigEndTurnBonds();
    assert.equal(calls.length, 0, '未解锁进阶在概率判定前短路、不耗RNG');
    assert.equal(allyTotal(b), 0, '只持普通不解锁进阶时不触发同战');
    assert.equal(bondCount(b, ABILITY_NAME), 0);
  }
});

test('C6 机体阶段与奥特曼阶段都触发：真实方法在vehicle与transform后均给予ally1', () => {
  {
    const { b } = newFight({ bonds: [XIO], advanced: true, seed: 9428 });
    durable(b);
    assert.equal(b.phase, 'vehicle');
    scriptRng(b, [0, 0.99]);
    b.applyXigEndTurnBonds();
    assert.equal(allyTotal(b), 1, '机体阶段触发');
  }
  {
    const { b } = newFight({ bonds: [XIO], advanced: true, seed: 9429 });
    durable(b);
    b.transform();
    assert.equal(b.phase, 'tiga');
    assert.equal(b.actor, b.tiga);
    scriptRng(b, [0, 0.99]);
    b.applyXigEndTurnBonds();
    assert.equal(allyTotal(b), 1, '奥特曼阶段同样触发');
    assert.equal(bondCount(b, ABILITY_NAME), 1);
  }
});

test('C7 连续两回合各可触发（非每场一次）：真实endTurn两次，两次都成功触发羁绊fx', () => {
  const { b } = newFight({ bonds: [XIO], advanced: true, seed: 9430 });
  durable(b);
  b.v.hp = b.v.maxHp = 5000;
  b.fuel = 20;
  b.rng.next = () => 0; // 既是成功概率也选择第一只target；两次回合都可靠命中。
  b.endTurn();
  assert.equal(bondCount(b, ABILITY_NAME), 1, '第1个真实endTurn触发并给同战');
  assert.ok(b.aliveEnemies().length > 1, '两敌仍存活以继续第二回合');
  b.rng.next = () => 0;
  b.endTurn();
  assert.equal(bondCount(b, ABILITY_NAME), 2, '第2个真实endTurn仍可再触发（不是每场一次）');
});

test('C8 同战真实语义：被施加ally的敌人攻击时转火同伴，玩家不受伤；decayStatuses后1回合到期', () => {
  const { b } = newFight({ bonds: [XIO], advanced: true, seed: 9431 });
  durable(b);
  const [e0, e1] = b.enemies;
  b.v.hp = b.v.maxHp = 5000;
  b.v.block = 0;
  scriptRng(b, [0, 0]); // 选第一只 e0（哥尔赞）
  b.applyXigEndTurnBonds();
  assert.equal(e0.statuses.ally, 1, 'e0实际获得同战1层');
  assert.equal(e1.statuses.ally, undefined);
  const otherHp0 = e1.hp;
  const vHp0 = b.v.hp;
  e0.move = db.enemies.get('gorzan').moves.find((m) => m.id === 'claw');
  b.rng.next = () => 0.5; // 只剩一个同伴目标，pick固定取到e1
  b.enemyAct(e0);
  assert.ok(e1.hp < otherHp0, '同战敌人把攻击打向同伴e1');
  assert.equal(b.v.hp, vHp0, '玩家未被该次攻击命中');
  assert.equal(bondCount(b, ABILITY_NAME), 1, '同战攻击本身不递归触发羁绊');
  b.decayStatuses(e0);
  assert.equal(e0.statuses.ally, undefined, '同战1回合在自然衰减后清除');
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
