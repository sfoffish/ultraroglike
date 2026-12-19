// 东马快斗 / DASH 机体、专属卡与六组羁绊的独立验收测试。
// 运行：node --test tests/kaito.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDatabase, ultraByName } from '../js/core/data.js';
import { Run } from '../js/core/run.js';
import { Battle } from '../js/core/battle.js';
import { Rng } from '../js/core/rng.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) {
  raw[name] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
}
const db = buildDatabase(raw);
const enc = (id) => db.encounters.find((e) => e.id === id);
const MECHS = ['dash_bird3', 'dash_bird2', 'dash_bird1', 'dash_mothership'];
const BONDS = ['kaito_mizuki', 'kaito_elly', 'kaito_hijikata', 'kaito_sean', 'kaito_kiba', 'kaito_tomioka'];

function kaitoBattle(seed, mechId, opts = {}) {
  const run = new Run(db, seed, {
    protagonist: 'toma_kaito',
    mechId,
    passives: opts.passives || [],
    bonds: opts.bonds || [],
    ...(opts.run || {}),
  });
  if (opts.advanced?.length) {
    run.budget = 100000;
    for (const id of opts.advanced) {
      assert.ok(run.unlockBondAbility(id), `解锁 ${id} 的进阶羁绊`);
    }
  }
  if (opts.setup) opts.setup(run);
  const b = new Battle({
    run,
    encounter: opts.encounter || enc('e1_gorzan'),
    db,
    rng: new Rng(seed * 7 + 1),
  });
  b.start();
  b.critChanceOf = () => 0;
  return { run, b };
}

function plainFoe(b, patch = {}) {
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: [] }, patch);
  return e;
}

function putHand(b, ids, mode = 'vehicle') {
  b.piles.hand = ids.map((id, i) => ({ uid: `kaito-hand-${i}`, id, mode }));
  b.actor.energy = 99;
}

const damageFrom = (b, source) =>
  b.fx.filter((f) => f.kind === 'damage' && (f.sources || []).includes(source));
const assistFx = (b, id) => b.fx.filter((f) => f.kind === 'assist' && f.id === id);

test('东马快斗数据契约：四阶 DASH 机体、八张专属卡、六组双效果羁绊；仍锁定且无麦克斯模板', () => {
  const cfg = db.config;
  const p = cfg.protagonists.find((x) => x.id === 'toma_kaito');
  assert.ok(p, '东马快斗存在');
  assert.equal(p.locked, true, '沿用当前角色进度：仍为内容制作中');
  assert.equal(p.enabled, false);
  assert.equal(p.lockNote, '内容制作中');
  assert.equal(Object.hasOwn(p, 'ultra'), false, '不写入正式麦克斯模板');
  assert.equal(ultraByName(db, p.ultraman), null, '麦克斯模板未注册');
  assert.ok(!Object.keys(cfg).some((k) => /^max$|max_ultra/i.test(k)), '不新增麦克斯模板');
  assert.deepEqual(p.mechs, MECHS, '四阶 DASH 机体顺序');
  assert.equal(p.passives.length, 5);

  const specs = [
    { id: 'dash_bird3', name: 'DASH飞鸟3号', tier: 1, maxHp: 135, energy: 3, draw: 5, fuelBase: 3,
      deck: ['vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'dash_broadside_missiles'],
      special: ['dash_broadside_missiles'], assist: ['dash_bird3_assist', '莱萨枪电击'] },
    { id: 'dash_bird2', name: 'DASH飞鸟2号', tier: 2, maxHp: 155, energy: 3, draw: 5, fuelBase: 3,
      deck: ['vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'dash_ray_wingblade', 'dash_ray_wingblade'],
      special: ['dash_ray_wingblade'], assist: ['dash_bird2_assist', '德林杰枪援护射击'] },
    { id: 'dash_bird1', name: 'DASH飞鸟1号', tier: 3, maxHp: 175, energy: 3, draw: 5, fuelBase: 4,
      deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'solid_shot', 'missile', 'dash_energy_burst', 'dash_energy_burst', 'dash_melee_switch'],
      special: ['dash_melee_switch', 'dash_energy_burst', 'dash_cutting_blade'], assist: ['dash_bird1_assist', 'DASH杜卡迪机车援护突进'] },
    { id: 'dash_mothership', name: 'DASH母舰', tier: 4, maxHp: 205, energy: 4, draw: 5, fuelBase: 4,
      deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'dash_ragnarok_missile', 'dash_attack_switch'],
      special: ['dash_attack_switch', 'dash_ragnarok_missile', 'dash_final_laser'], assist: ['dash_mothership_assist', 'DASH阿尔法海陆支援'] },
  ];
  for (const s of specs) {
    const m = cfg.mechs.find((x) => x.id === s.id);
    assert.ok(m, `机体 ${s.id}`);
    assert.equal(m.name, s.name);
    assert.equal(m.tier, s.tier);
    assert.equal(m.maxHp, s.maxHp);
    assert.equal(m.energy, s.energy);
    assert.equal(m.draw, s.draw);
    assert.equal(m.fuelBase, s.fuelBase);
    assert.equal(m.fuelTransform, undefined, 'DASH 不采用夜袭队燃油变身');
    assert.deepEqual(m.deck, s.deck, `${s.id} 初始卡组`);
    assert.equal(m.deck.length, 10);
    assert.deepEqual(m.special, s.special, `${s.id} 特有卡/替换卡清单`);
    assert.equal(m.assist.id, s.assist[0]);
    assert.equal(m.assist.name, s.assist[1]);
    for (const id of m.deck) assert.ok(db.cards.has(id), `${s.id} 卡组卡牌 ${id} 存在`);
  }
  const bird1 = cfg.mechs.find((x) => x.id === 'dash_bird1');
  assert.equal(bird1.assistAlt.id, 'dash_bird1_assist_melee');
  assert.equal(bird1.assistAlt.name, 'DASH杜卡迪机车援护突进');
  assert.equal(bird1.altModeName, '近战模式');
  assert.equal(bird1.modeSwitchCard, 'dash_melee_switch');
  assert.deepEqual(bird1.variants.map((v) => [v.id, v.from, v.tag]), [['dash_cutting_blade', 'dash_energy_burst', '近战模式']]);
  const ship = cfg.mechs.find((x) => x.id === 'dash_mothership');
  assert.equal(ship.assistAlt.id, 'dash_mothership_assist_attack');
  assert.equal(ship.assistAlt.name, 'DASH阿尔法空中支援');
  assert.equal(ship.altModeName, '攻击模式');
  assert.equal(ship.modeSwitchCard, 'dash_attack_switch');
  assert.deepEqual(ship.variants.map((v) => [v.id, v.from, v.tag]), [['dash_final_laser', 'dash_ragnarok_missile', '攻击模式']]);
  assert.ok(bird1.assistAlt.desc.includes('额外造成 3 点物理伤害'));
  assert.ok(ship.assistAlt.desc.includes('光线攻击命中敌人时，对其造成 3 点伤害'));
  assert.ok(ship.assist.desc.includes('每回合首次使用战术卡时，获得 3 点护盾'));
  assert.ok(ship.assist.desc.includes('不造成伤害也不施加护盾的卡'));
  assert.ok(bird1.modeNote.includes('不恢复耐久、能量、燃油，不重置协战触发次数，战斗结束后保留当前模式'));
  assert.ok(ship.modeNote.includes('不恢复耐久、能量、燃油，不重置协战触发次数；模式跨战斗保留'));
  assert.ok(ship.modeNote.includes('恢复普通模式'));

  const cardSpecs = {
    dash_broadside_missiles: { name: '两舷导弹', type: 'attack', cost: 2, damageType: 'firepower', glyph: '舷', effects: [{ type: 'damage', amount: 10, times: 2 }], exhaust: false },
    dash_ray_wingblade: { name: '切割射线翼刃', type: 'attack', cost: 2, damageType: 'physical', glyph: '刃', effects: [{ type: 'damage', amount: 19 }], exhaust: false },
    dash_melee_switch: { name: '切换近战模式', type: 'skill', cost: 1, glyph: '近', effects: [{ type: 'dash_bird1_switch', form: 'melee' }], exhaust: false },
    dash_energy_burst: { name: '能量波爆击', type: 'attack', cost: 2, damageType: 'light', glyph: '爆', effects: [{ type: 'damage', amount: 22 }], exhaust: false },
    dash_cutting_blade: { name: '切割光线翼片', type: 'attack', cost: 2, damageType: 'physical', glyph: '片', effects: [{ type: 'damage', amount: 22 }], exhaust: false },
    dash_attack_switch: { name: '切换攻击模式', type: 'skill', cost: 1, glyph: '攻', effects: [{ type: 'dash_mothership_switch', form: 'attack' }], exhaust: false },
    dash_ragnarok_missile: { name: '空对空诸神黄昏导弹', type: 'attack', cost: 2, damageType: 'firepower', glyph: '诸', effects: [{ type: 'damage', amount: 16 }], exhaust: false },
    dash_final_laser: { name: '最终极限激光炮', type: 'attack', cost: 3, damageType: 'light', glyph: '终', effects: [{ type: 'damage', amount: 32 }], exhaust: true },
  };
  for (const [id, s] of Object.entries(cardSpecs)) {
    const c = db.cards.get(id);
    assert.ok(c, `卡牌 ${id}`);
    assert.equal(c.name, s.name);
    assert.equal(c.mode, 'vehicle');
    assert.equal(c.type, s.type);
    assert.equal(c.cost, s.cost);
    assert.equal(c.glyph, s.glyph);
    if (s.damageType) assert.equal(c.damageType, s.damageType);
    assert.deepEqual(c.effects, s.effects, `${id} 效果`);
    assert.equal(Boolean(c.exhaust), s.exhaust, `${id} 消耗`);
    assert.equal(c.art, `assets/art/cards/${id}.png`);
    assert.ok(c.text && c.text.trim().length > 0);
  }
  const laser = db.cards.get('dash_final_laser');
  assert.equal(laser.oncePerBattle, true, '最终极限激光炮标记每场限用一次');
  assert.ok(laser.text.includes('使用后消耗') && laser.text.includes('每场战斗限用一次'));
  assert.ok(db.cards.get('dash_energy_burst').text.includes('22 点光线伤害'));
  assert.ok(db.cards.get('dash_cutting_blade').text.includes('22 点物理伤害'));
  assert.ok(!db.cards.get('dash_ray_wingblade').effects.some((e) => e.type === 'status_enemy'), '翼刃不附加状态/增伤');
  assert.ok(!db.cards.get('dash_broadside_missiles').effects.some((e) => e.type === 'status_enemy'), '两舷导弹不附加异常状态');
  assert.ok(db.cards.get('dash_melee_switch').text.includes('手牌、抽牌堆、弃牌堆'));
  assert.ok(db.cards.get('dash_attack_switch').text.includes('手牌、抽牌堆、弃牌堆'));

  const bonds = db.bondList.filter((x) => x.protagonist === 'toma_kaito');
  assert.deepEqual(bonds.map((x) => x.id), BONDS, '六组 DASH 羁绊');
  const bondSpecs = {
    kaito_mizuki: ['小石川瑞希·人类有纠正自己错误的决心', '人类有纠正自己错误的决心', '你就是麦克斯'],
    kaito_elly: ['艾莉·AI分析', 'AI分析', '你一定可以'],
    kaito_hijikata: ['土方茂·令人感动的心意', '令人感动的心意', '我们自己也要战斗'],
    kaito_sean: ['希恩·怀特·天才的灵感', '天才的灵感', 'A.G. MASER'],
    kaito_kiba: ['木庭健次郎·即便人类并不完美', '即便人类并不完美', '即便人类并不完美'],
    kaito_tomioka: ['富冈贤三·亲自出击', '亲自出击', '做出痛苦抉择的责任'],
  };
  for (const b of bonds) {
    const [name, , abilityName] = bondSpecs[b.id];
    assert.equal(b.name, name);
    assert.equal(b.abilityName, abilityName);
    assert.equal(b.trigger, 'passive');
    assert.deepEqual(b.effects, []);
    assert.deepEqual(b.abilityEffects, []);
    assert.ok(b.desc.trim() && b.abilityDesc.trim(), `${b.id} 普通与进阶文案均存在`);
    assert.ok(b.glyph && b.role);
  }
  assert.ok(db.bondList.find((b) => b.id === 'kaito_mizuki').desc.includes('每回合首次受到不良状态影响后，获得 1 层锐视'));
  assert.ok(db.bondList.find((b) => b.id === 'kaito_elly').desc.includes('每回合首次抽牌后，若手牌中不存在带护盾的卡，获得 1 层锐视'));
  assert.ok(db.bondList.find((b) => b.id === 'kaito_hijikata').desc.includes('每回合首次使用防御卡后，获得 3 点护盾'));
  assert.ok(db.bondList.find((b) => b.id === 'kaito_sean').desc.includes('每回合首次使用攻击卡后，下一张攻击卡额外造成 3 点伤害'));
  assert.ok(db.bondList.find((b) => b.id === 'kaito_sean').abilityDesc.includes('机体阶段每回合首次使用火力攻击卡命中敌人时，额外造成 5 点伤害'));
  assert.ok(db.bondList.find((b) => b.id === 'kaito_kiba').desc.includes('每回合首次受到攻击后，若自身仍有耐久，获得 1 层力量'));
  assert.ok(db.bondList.find((b) => b.id === 'kaito_tomioka').desc.includes('机体阶段每回合首次使用机体特殊卡后，获得 3 点护盾'));
  assert.equal(db.warnings.length, 0, db.warnings.join('\n'));
});

test('DASH飞鸟3号：两舷导弹 10×2 火力、不附加异常；莱萨枪每场首次命中 20% 麻痹只判一次', () => {
  {
    const { b } = kaitoBattle(5001, 'dash_bird3');
    const foe = plainFoe(b);
    putHand(b, ['dash_broadside_missiles']);
    b.rng.next = () => 0; // 全部命中 + 20% 判定成功
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(foe.hp, 980, '10×2 火力伤害');
    assert.equal(foe.statuses.paralyze, 1, '20% 判定成功：麻痹 1 回合');
    assert.equal(b.kaitoDashBird3AssistUsed, true);
    assert.equal(b.piles.exhaust.length, 0, '两舷导弹非消耗');
    assert.ok(b.piles.discard.some((c) => c.id === 'dash_broadside_missiles'));
    assert.equal(assistFx(b, 'dash_bird3_assist').length, 1);
    // 同场第二张攻击卡命中不再判定麻痹
    delete foe.statuses.paralyze;
    putHand(b, ['dash_broadside_missiles']);
    b.rng.next = () => 0;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(foe.hp, 960);
    assert.equal(foe.statuses.paralyze, undefined, '每场只触发一次，第二次攻击不再麻痹');
    assert.equal(assistFx(b, 'dash_bird3_assist').length, 1);
  }
  {
    const { b } = kaitoBattle(5002, 'dash_bird3');
    const foe = plainFoe(b);
    putHand(b, ['dash_broadside_missiles']);
    b.rng.next = () => 0.5; // 两段都命中，但 20% 判定失败
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(foe.hp, 980);
    assert.equal(foe.statuses.paralyze, undefined);
    assert.equal(b.kaitoDashBird3AssistUsed, true, '判定失败也消耗本场首次机会');
  }
});

test('DASH飞鸟2号：德林杰枪每回合首次攻击命中追加 3 点火伤；多段只追加一次', () => {
  const { b } = kaitoBattle(5003, 'dash_bird2');
  const foe = plainFoe(b);
  putHand(b, ['vulcan']);
  // 预览与实际结算一致：首张攻击含必触发的德林杰 3 火伤，且预览不消耗协战机会
  const preview = b.previewCard(0, foe.uid);
  assert.equal(preview.ok, true);
  assert.equal(preview.normal.total, 21, '预览：火神炮 18 + 德林杰 3');
  assert.equal(foe.hp, 1000, '预览不改动真实战斗');
  assert.equal(b.kaitoDashBird2AssistTurn, -1, '预览不消耗首次协战');
  b.rng.next = () => 0; // 6×3 全部命中
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 979, '火神炮 18 + 德林杰 3 火伤（多段只追加一次）');
  assert.equal(assistFx(b, 'dash_bird2_assist').length, 1);
  assert.equal(damageFrom(b, '德林杰枪援护射击').length, 1);
  assert.equal(damageFrom(b, '德林杰枪援护射击')[0].type, 'firepower');
  // 同回合第二张攻击卡不再追加
  putHand(b, ['laser']);
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 972, '第二张仅造成 7 点光线伤害');
  // 下一回合首次攻击命中恢复追加
  b.beginPlayerTurn();
  putHand(b, ['laser']);
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 962, '7 + 3 = 10');
  assert.equal(assistFx(b, 'dash_bird2_assist').length, 2);
});

test('DASH飞鸟1号：默认模式首次物理命中给 3 盾；切换近战同步替换三堆卡牌，资源与协战次数不变，模式跨战斗保留', () => {
  const { run, b } = kaitoBattle(5004, 'dash_bird1');
  const foe = plainFoe(b);
  assert.equal(b.dashBird1Form, 'default');
  assert.equal(b.assistId(), 'dash_bird1_assist');

  // 默认模式：物理命中 -> +3 护盾；同回合第二张物理不再给
  b.piles.hand = [{ uid: 'sw0', id: 'dash_attack_switch', mode: 'vehicle' }];
  b.v.energy = 2;
  assert.equal(b.playCard(0).ok, true, '非防御、非本机切换牌不会给默认协战护盾');
  assert.equal(b.v.block, 0);
  b.piles.hand = [
    { uid: 'solid0', id: 'solid_shot', mode: 'vehicle' },
    { uid: 'solid1', id: 'solid_shot', mode: 'vehicle' },
  ];
  b.v.energy = 9;
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 992);
  assert.equal(b.v.block, 3, '默认模式首次物理攻击命中：护盾 +3');
  const marker = b.kaitoDash1AssistTurn;
  assert.equal(marker, b.playerTurns);
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 984);
  assert.equal(b.v.block, 3, '同回合第二次物理命中不再给盾');

  // 准备切换场景：耐久 / 能量 / 燃油与所有牌堆
  b.piles.hand = [
    { uid: 'sw-h', id: 'dash_melee_switch', mode: 'vehicle' },
    { uid: 'eb-h', id: 'dash_energy_burst', mode: 'vehicle' },
  ];
  b.piles.draw = [
    { uid: 'eb-d', id: 'dash_energy_burst', mode: 'vehicle' },
    { uid: 'laser-d', id: 'laser', mode: 'vehicle' },
  ];
  b.piles.discard = [
    { uid: 'eb-x', id: 'dash_energy_burst', mode: 'vehicle' },
    { uid: 'keep-x', id: 'solid_shot', mode: 'vehicle' },
  ];
  b.piles.exhaust = [{ uid: 'eb-e', id: 'dash_energy_burst', mode: 'vehicle' }];
  b.v.hp = 100;
  b.v.energy = 2;
  b.fuel = 2;
  assert.equal(b.playCard(0).ok, true, '切换至近战模式');
  assert.equal(b.dashBird1Form, 'melee');
  assert.equal(b.assistId(), 'dash_bird1_assist_melee');
  assert.equal(b.assist.name, 'DASH杜卡迪机车援护突进');
  assert.equal(run.dashBird1Form, 'melee');
  assert.equal(run.currentAssist.id, 'dash_bird1_assist_melee');
  assert.equal(b.v.hp, 100, '不恢复耐久');
  assert.equal(b.v.energy, 1, '只支付切换牌 1 费，不恢复能量');
  assert.equal(b.fuel, 2, '不恢复燃油');
  assert.equal(b.v.block, 3, '切换本身不增加/重置护盾');
  assert.equal(b.kaitoDash1AssistTurn, marker, '不重置协战触发次数');
  assert.equal(b.playerTurns, marker, '仍在同一回合');

  // 手牌 / 抽牌堆 / 弃牌堆替换；消耗堆按需求不动
  assert.deepEqual(b.piles.hand.map((c) => c.id), ['dash_cutting_blade']);
  assert.deepEqual(b.piles.draw.map((c) => c.id), ['dash_cutting_blade', 'laser']);
  assert.deepEqual(b.piles.discard.map((c) => c.id).sort(), ['dash_melee_switch', 'dash_cutting_blade', 'solid_shot'].sort());
  assert.deepEqual(b.piles.exhaust.map((c) => c.id), ['dash_energy_burst']);
  assert.ok(!b.piles.discard.some((c) => c.id === 'dash_energy_burst'));
  assert.ok(run.deck.some((c) => c.id === 'dash_cutting_blade'));
  assert.ok(!run.deck.some((c) => c.id === 'dash_energy_burst'), 'Run 持久卡组同步替换');

  // 同回合已用过协战：切近战后的物理命中不追加 3（共用每回合一次）
  putHand(b, ['dash_cutting_blade']);
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 962, '同回合仅 22，不因切换重置触发近战追伤');
  // 下一回合首次物理命中：近战模式追加 3 物理
  b.beginPlayerTurn();
  putHand(b, ['dash_cutting_blade']);
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 937, '22 + 近战追伤 3');
  assert.equal(assistFx(b, 'dash_bird1_assist_melee').length, 1);

  // 近战状态下再次使用切换牌：不改变模式、不重置资源/次数
  const before = {
    hp: b.v.hp,
    fuel: b.fuel,
    marker: b.kaitoDash1AssistTurn,
    form: b.dashBird1Form,
  };
  b.piles.hand = [{ uid: 'sw2', id: 'dash_melee_switch', mode: 'vehicle' }];
  b.v.energy = 5;
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.energy, 4, '再次使用仍支付 1 费');
  assert.equal(b.v.hp, before.hp);
  assert.equal(b.fuel, before.fuel);
  assert.equal(b.kaitoDash1AssistTurn, before.marker);
  assert.equal(b.dashBird1Form, before.form);
  assert.ok(b.viewCard({ id: 'dash_melee_switch' }).text.includes('已处于近战模式'));

  // 补给池只提供当前模式的卡
  const options = run.supplyOptions(run.rng, 999);
  assert.ok(options.includes('dash_cutting_blade'));
  assert.ok(!options.includes('dash_energy_burst'));

  // 存档 / 读档与下一场战斗保留近战模式
  const restored = Run.fromJSON(db, run.toJSON());
  assert.equal(restored.dashBird1Form, 'melee');
  assert.equal(restored.currentAssist.id, 'dash_bird1_assist_melee');
  assert.ok(restored.deck.some((c) => c.id === 'dash_cutting_blade'));
  assert.ok(!restored.deck.some((c) => c.id === 'dash_energy_burst'));
  const next = new Battle({ run: restored, encounter: enc('e1_gorzan'), db, rng: new Rng(500499) });
  next.start();
  assert.equal(next.dashBird1Form, 'melee');
  assert.equal(next.assistId(), 'dash_bird1_assist_melee');
  const allPiles = [...next.piles.hand, ...next.piles.draw, ...next.piles.discard, ...next.piles.exhaust].map((c) => c.id);
  assert.ok(allPiles.includes('dash_cutting_blade'));
  assert.ok(!allPiles.includes('dash_energy_burst'));
});

test('DASH母舰：普通⇄攻击可逆切换，三堆同步交换、exhaust不动、资源与次数不重置、viewCard 双向', () => {
  const { run, b } = kaitoBattle(5005, 'dash_mothership');
  const foe = plainFoe(b);
  assert.equal(b.dashMothershipForm, 'default');
  assert.equal(b.assistId(), 'dash_mothership_assist');
  assert.equal(b.assist.name, 'DASH阿尔法海陆支援');
  assert.equal(run.currentAssist.name, 'DASH阿尔法海陆支援');
  const defaultView = b.viewCard({ id: 'dash_attack_switch' });
  assert.equal(defaultView.name, '切换攻击模式');
  assert.ok(defaultView.text.includes('切换至攻击模式'));

  // 普通 → 攻击：三堆 + 正在打出的卡由 forward map 替换
  b.piles.hand = [
    { uid: 'sw', id: 'dash_attack_switch', mode: 'vehicle' },
    { uid: 'rag-h', id: 'dash_ragnarok_missile', mode: 'vehicle' },
    { uid: 'laser-h', id: 'laser', mode: 'vehicle' },
  ];
  b.piles.draw = [
    { uid: 'rag-d', id: 'dash_ragnarok_missile', mode: 'vehicle' },
    { uid: 'laser-d', id: 'laser', mode: 'vehicle' },
  ];
  b.piles.discard = [
    { uid: 'rag-x', id: 'dash_ragnarok_missile', mode: 'vehicle' },
    { uid: 'old-x', id: 'evade', mode: 'vehicle' },
  ];
  // 预先放一张在 exhaust：切换不得触碰 exhaust
  b.piles.exhaust = [{ uid: 'rag-e', id: 'dash_ragnarok_missile', mode: 'vehicle' }];
  b.v.hp = 100;
  b.v.energy = 9;
  b.fuel = 2;
  b.v.block = 0;
  b.rng.next = () => 0.999;
  assert.equal(b.kaitoCarrierAssistTurn, -1);
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.dashMothershipForm, 'attack');
  assert.equal(b.assistId(), 'dash_mothership_assist_attack');
  assert.equal(b.assist.name, 'DASH阿尔法空中支援');
  assert.equal(run.dashMothershipForm, 'attack');
  assert.equal(run.currentAssist.id, 'dash_mothership_assist_attack');
  assert.equal(b.v.hp, 100, '不恢复耐久');
  assert.equal(b.v.energy, 8, '只支付切换牌 1 费，不恢复能量');
  assert.equal(b.fuel, 2, '不恢复燃油');
  assert.equal(b.v.block, 0, '普通→攻击这张牌结算后已不在普通模式，不触发海陆支援');
  assert.equal(b.kaitoCarrierAssistTurn, -1, '切换不消耗/不重置协战次数');
  assert.deepEqual(b.piles.hand.map((c) => c.id), ['dash_final_laser', 'laser']);
  assert.deepEqual(b.piles.draw.map((c) => c.id), ['dash_final_laser', 'laser']);
  assert.deepEqual(b.piles.discard.map((c) => c.id).sort(), ['dash_attack_switch', 'dash_final_laser', 'evade'].sort());
  assert.deepEqual(b.piles.exhaust.map((c) => c.id), ['dash_ragnarok_missile'], 'exhaust 不被触碰');
  assert.ok(run.deck.some((c) => c.id === 'dash_final_laser'));
  assert.ok(!run.deck.some((c) => c.id === 'dash_ragnarok_missile'));
  const attackView = b.viewCard({ id: 'dash_attack_switch' });
  assert.equal(attackView.name, '恢复普通模式');
  assert.ok(attackView.text.includes('最终极限激光炮') && attackView.text.includes('空对空诸神黄昏导弹'));
  assert.ok(attackView.text.includes('海陆支援'));
  assert.ok(attackView.text.includes('不恢复耐久、能量、燃油，不重置协战触发次数，模式跨战斗保留'));
  assert.ok(!attackView.text.includes('已处于攻击模式'));
  b.piles.hand.push({ uid: 'sw-check', id: 'dash_attack_switch', mode: 'vehicle' });
  assert.equal(b.canPlay(2).view.name, '恢复普通模式', 'canPlay 的动态 view 也使用 viewCard 的名称');
  b.piles.hand.pop();
  assert.ok(!b.fx.some((f) => f.kind === 'assist' && f.id === 'dash_mothership_assist'), '普通→攻击不触发海陆支援');
  let shipOptions = run.supplyOptions(run.rng, 999);
  assert.ok(shipOptions.includes('dash_final_laser'));
  assert.ok(!shipOptions.includes('dash_ragnarok_missile'));

  // 攻击模式首次光线命中：空中支援 3 点伤害（不是护盾）并占掉本回合共用次数
  const foeHp0 = foe.hp;
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe.uid).ok, true, '最终极限激光炮（手牌 index0）');
  assert.equal(foe.hp, foeHp0 - 32 - 3, '32 光线 + 空中支援 3 伤害');
  assert.equal(b.v.block, 0, '空中支援不再给盾');
  assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns, '空中支援占用共用每回合次数');
  assert.ok(b.piles.exhaust.some((c) => c.id === 'dash_final_laser'), '激光炮使用后进 exhaust');
  assert.equal(b.cardsUsedOncePerBattle.has('dash_final_laser'), true);

  // 攻击 → 普通：此次不打新的光线命中，改打切换牌；exhaust 不得换回导弹
  b.piles.hand = [
    { uid: 'sw-back', id: 'dash_attack_switch', mode: 'vehicle' },
    { uid: 'fin-h', id: 'dash_final_laser', mode: 'vehicle' },
  ];
  b.piles.draw = [
    { uid: 'fin-d', id: 'dash_final_laser', mode: 'vehicle' },
    { uid: 'laser-d2', id: 'laser', mode: 'vehicle' },
  ];
  b.piles.discard = [
    { uid: 'fin-x', id: 'dash_final_laser', mode: 'vehicle' },
    { uid: 'ev-x2', id: 'evade', mode: 'vehicle' },
  ];
  const exhaustBefore = b.piles.exhaust.map((c) => c.id);
  const marker = b.kaitoCarrierAssistTurn;
  b.v.hp = 100;
  b.v.energy = 4;
  b.fuel = 2;
  b.v.block = 17;
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0).ok, true, '恢复普通模式');
  assert.equal(b.dashMothershipForm, 'default');
  assert.equal(b.assistId(), 'dash_mothership_assist');
  assert.equal(b.assist.name, 'DASH阿尔法海陆支援');
  assert.equal(run.dashMothershipForm, 'default');
  assert.equal(run.currentAssist.id, 'dash_mothership_assist');
  assert.equal(b.v.hp, 100);
  assert.equal(b.v.energy, 3, '只支付切换牌 1 费');
  assert.equal(b.fuel, 2);
  assert.equal(b.v.block, 17, '本回合协战次数已用：恢复普通模式这张战术卡不再加 3 盾');
  assert.equal(b.kaitoCarrierAssistTurn, marker, '切换不重置协战次数');
  assert.equal(b.cardsUsedOncePerBattle.has('dash_final_laser'), true, '不重置每场一次记录');
  assert.deepEqual(b.piles.exhaust.map((c) => c.id), exhaustBefore, 'exhaust 保持不动（已消耗的最终极限激光炮仍在 exhaust）');
  assert.ok(b.piles.exhaust.some((c) => c.id === 'dash_final_laser'));
  assert.equal(b.piles.exhaust.filter((c) => c.id === 'dash_ragnarok_missile').length, 1);
  assert.deepEqual(b.piles.hand.map((c) => c.id), ['dash_ragnarok_missile']);
  assert.deepEqual(b.piles.draw.map((c) => c.id), ['dash_ragnarok_missile', 'laser']);
  assert.deepEqual(b.piles.discard.map((c) => c.id).sort(), ['dash_attack_switch', 'dash_ragnarok_missile', 'evade'].sort());
  assert.ok(run.deck.some((c) => c.id === 'dash_ragnarok_missile'));
  assert.ok(!run.deck.some((c) => c.id === 'dash_final_laser'));
  const backView = b.viewCard({ id: 'dash_attack_switch' });
  assert.equal(backView.name, '切换攻击模式');
  assert.ok(backView.text.includes('切换至攻击模式'));
  shipOptions = run.supplyOptions(run.rng, 999);
  assert.ok(shipOptions.includes('dash_ragnarok_missile'));
  assert.ok(!shipOptions.includes('dash_final_laser'));
  // 每场一次记录不因恢复普通模式而重置
  putHand(b, ['dash_final_laser']);
  assert.equal(b.canPlay(0).ok, false);
  assert.match(b.canPlay(0).reason, /每场战斗限用一次/);

  // 允许再次往返：普通→攻击→普通
  b.v.energy = 9;
  b.piles.hand = [
    { uid: 'sw-a2', id: 'dash_attack_switch', mode: 'vehicle' },
    { uid: 'rag-a2', id: 'dash_ragnarok_missile', mode: 'vehicle' },
  ];
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.dashMothershipForm, 'attack');
  assert.deepEqual(b.piles.hand.map((c) => c.id), ['dash_final_laser']);
  b.v.energy = 9;
  b.piles.hand = [
    { uid: 'sw-d2', id: 'dash_attack_switch', mode: 'vehicle' },
    { uid: 'fin-d2', id: 'dash_final_laser', mode: 'vehicle' },
  ];
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.dashMothershipForm, 'default');
  assert.deepEqual(b.piles.hand.map((c) => c.id), ['dash_ragnarok_missile']);
});

test('DASH母舰：模式跨战斗保留、新战斗按 run.deck 当前模式；fromJSON attack 存档 final 不被反向误改', () => {
  const run = new Run(db, 5007, { protagonist: 'toma_kaito', mechId: 'dash_mothership' });
  assert.equal(run.currentAssist.id, 'dash_mothership_assist');
  assert.equal(run.setDashMothershipForm('default'), false, '已是普通模式');
  assert.equal(run.setDashMothershipForm('attack'), true);
  assert.equal(run.setDashMothershipForm('attack'), false, '重复进入攻击模式沿用 guard');
  assert.ok(run.deck.some((c) => c.id === 'dash_final_laser'));
  assert.ok(!run.deck.some((c) => c.id === 'dash_ragnarok_missile'));
  const attackBattle = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(500599) });
  attackBattle.start();
  assert.equal(attackBattle.dashMothershipForm, 'attack');
  assert.equal(attackBattle.assistId(), 'dash_mothership_assist_attack');
  assert.equal(attackBattle.assist.name, 'DASH阿尔法空中支援');
  assert.equal(attackBattle.cardsUsedOncePerBattle.size, 0, '新战斗重置每场一次');
  const attackPiles = [...attackBattle.piles.hand, ...attackBattle.piles.draw, ...attackBattle.piles.discard, ...attackBattle.piles.exhaust].map((c) => c.id);
  assert.ok(attackPiles.includes('dash_final_laser'));
  assert.ok(!attackPiles.includes('dash_ragnarok_missile'));

  // 切回普通模式后再开新 Battle：按 run.deck 的当前模式（导弹）
  assert.equal(run.setDashMothershipForm('default'), true);
  assert.equal(run.setDashMothershipForm('default'), false);
  assert.ok(run.deck.some((c) => c.id === 'dash_ragnarok_missile'));
  assert.ok(!run.deck.some((c) => c.id === 'dash_final_laser'));
  const defaultBattle = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(500600) });
  defaultBattle.start();
  assert.equal(defaultBattle.dashMothershipForm, 'default');
  assert.equal(defaultBattle.assistId(), 'dash_mothership_assist');
  assert.equal(defaultBattle.assist.name, 'DASH阿尔法海陆支援');
  const defaultPiles = [...defaultBattle.piles.hand, ...defaultBattle.piles.draw, ...defaultBattle.piles.discard, ...defaultBattle.piles.exhaust].map((c) => c.id);
  assert.ok(defaultPiles.includes('dash_ragnarok_missile'));
  assert.ok(!defaultPiles.includes('dash_final_laser'));

  // attack 存档 deck 中的 final laser 不应被 fromJSON 的反向 map 误改
  assert.equal(run.setDashMothershipForm('attack'), true);
  const saved = JSON.parse(JSON.stringify(run.toJSON()));
  const restored = Run.fromJSON(db, saved);
  assert.equal(restored.dashMothershipForm, 'attack');
  assert.equal(restored.currentAssist.id, 'dash_mothership_assist_attack');
  assert.ok(restored.deck.some((c) => c.id === 'dash_final_laser'), 'attack 存档仍为 final laser');
  assert.ok(!restored.deck.some((c) => c.id === 'dash_ragnarok_missile'), '不会被误反向为导弹');
  const old = JSON.parse(JSON.stringify(saved));
  delete old.dashMothershipForm;
  const restoredOld = Run.fromJSON(db, old);
  assert.equal(restoredOld.dashMothershipForm, 'attack', '旧档缺字段时按牌堆 final 推断 attack');
  assert.ok(restoredOld.deck.some((c) => c.id === 'dash_final_laser'));
});

test('DASH母舰·海陆支援：每回合首次战术卡（无伤害无护盾）+3 盾；非战术不消耗；切换牌按结算后当前模式', () => {
  {
    const { b } = kaitoBattle(5010, 'dash_mothership');
    const foe = plainFoe(b);
    b.hitChance = () => 1;
    b.rng.next = () => 0.999;
    // 带护盾的防御卡：不是战术卡，不触发、不消耗
    putHand(b, ['evade']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.v.block, 8, '防御机动带 block：仅卡牌护盾');
    assert.equal(b.kaitoCarrierAssistTurn, -1, '非战术卡不消耗协战机会');
    // 有伤害的攻击卡：不是战术卡，不触发、不消耗
    putHand(b, ['laser']);
    let hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 7, '普通模式光线攻击不触发空中支援');
    assert.equal(b.v.block, 8);
    assert.equal(b.kaitoCarrierAssistTurn, -1, '攻击卡不消耗海陆支援机会');
    // 首次战术卡（无伤害无护盾的技能卡）→ +3 盾
    putHand(b, ['weakness_scout', 'phys_train']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.v.block, 11, '8 + 海陆支援 3');
    assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
    assert.ok(b.fx.some((f) => f.kind === 'assist' && f.id === 'dash_mothership_assist' && f.name === 'DASH阿尔法海陆支援'));
    // 同回合第二张战术卡不再触发
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.v.block, 11, '同回合第二张战术卡不再 +3');
    // 下回合重置
    b.beginPlayerTurn();
    assert.equal(b.v.block, 0);
    putHand(b, ['weakness_scout']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.v.block, 3, '下回合首次战术卡再次 +3');
    assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
  }
  {
    // 普通模式打出切换攻击模式：结算后已成攻击模式，不触发海陆支援，也不消耗共用次数
    const { b } = kaitoBattle(5011, 'dash_mothership');
    putHand(b, ['dash_attack_switch']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.dashMothershipForm, 'attack');
    assert.equal(b.v.block, 0, '切换到攻击模式后不触发海陆支援');
    assert.equal(b.kaitoCarrierAssistTurn, -1, '未消耗协战次数');
    const foe = plainFoe(b);
    putHand(b, ['laser']);
    let hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 10, '同回合首次光线命中：7 + 空中支援 3');
    assert.equal(b.v.block, 0);
    assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
  }
  {
    // 攻击模式（本回合协战尚未触发）打出「恢复普通模式」：无伤害无护盾 → 结算后默认模式触发海陆支援 +3 盾
    const { b } = kaitoBattle(5012, 'dash_mothership', { setup: (run) => run.setDashMothershipForm('attack') });
    assert.equal(b.dashMothershipForm, 'attack');
    assert.equal(b.assistId(), 'dash_mothership_assist_attack');
    putHand(b, ['dash_attack_switch']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.dashMothershipForm, 'default');
    assert.equal(b.assistId(), 'dash_mothership_assist');
    assert.equal(b.v.block, 3, '恢复普通模式这张战术卡触发海陆支援 +3 盾');
    assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
    assert.equal(b.viewCard({ id: 'dash_attack_switch' }).name, '切换攻击模式');
  }
});

test('DASH母舰·空中支援：攻击模式每回合首次光线命中对目标追加 3 光线伤害（不是护盾）；多段只一次；两种模式共用次数', () => {
  const mk = (seed) => kaitoBattle(seed, 'dash_mothership', { setup: (run) => run.setDashMothershipForm('attack') }).b;
  {
    const b = mk(5020);
    const foe = plainFoe(b);
    assert.equal(b.assistId(), 'dash_mothership_assist_attack');
    assert.equal(b.assist.name, 'DASH阿尔法空中支援');
    b.hitChance = () => 1;
    b.rng.next = () => 0.999;
    putHand(b, ['laser']);
    let hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 10, '激光炮 7 + 空中支援 3 伤害');
    assert.equal(b.v.block, 0, '空中支援不再给护盾');
    assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
    const support = b.fx.filter((f) => f.kind === 'damage' && (f.sources || []).includes('DASH阿尔法空中支援'));
    assert.equal(support.length, 1);
    assert.equal(support[0].amount, 3);
    assert.equal(support[0].type, 'light');
    // 同回合第二次光线命中不再触发
    putHand(b, ['laser']);
    hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 7, '同回合第二次光线命中不再追加');
    // 下回合：多段光线攻击只触发一次
    b.beginPlayerTurn();
    b.takeFx();
    putHand(b, ['mac2_laser_missile']);
    hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 12 * 2 + 3, '两段 12×2 + 只一次 3');
    assert.equal(b.fx.filter((f) => f.kind === 'damage' && (f.sources || []).includes('DASH阿尔法空中支援')).length, 1);
  }
  {
    // 非光线、未命中均不触发/不消耗；之后光线命中触发
    const b = mk(5021);
    const foe = plainFoe(b);
    b.hitChance = () => 1;
    b.rng.next = () => 0.999;
    putHand(b, ['vulcan']);
    let hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 18, '火力攻击不触发空中支援');
    assert.equal(b.kaitoCarrierAssistTurn, -1, '非光线不消耗机会');
    putHand(b, ['laser']);
    b.hitChance = () => 0;
    b.rng.next = () => 0.5;
    hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(foe.hp, hp0, '未命中不掉血');
    assert.equal(b.kaitoCarrierAssistTurn, -1, '未命中不消耗机会');
    putHand(b, ['laser']);
    b.hitChance = () => 1;
    b.rng.next = () => 0.999;
    hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 10, '之后首次光线命中触发 7+3');
  }
  {
    // 默认模式先触发海陆支援 → 同回合切攻击模式后光线命中不再触发空中支援（共用次数）
    const { b } = kaitoBattle(5022, 'dash_mothership');
    const foe = plainFoe(b);
    b.hitChance = () => 1;
    b.rng.next = () => 0.999;
    putHand(b, ['weakness_scout']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.v.block, 3);
    putHand(b, ['dash_attack_switch']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.dashMothershipForm, 'attack');
    putHand(b, ['laser']);
    const hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 7, '本回合次数已由海陆支援用掉，空中支援不触发');
    assert.equal(b.v.block, 3, '空中支援不再 +3 盾');
  }
  {
    // 攻击模式先触发空中支援 → 同回合切回普通模式也不触发海陆支援（共用次数）；下回合重置后可触发
    const b = mk(5023);
    const foe = plainFoe(b);
    b.hitChance = () => 1;
    b.rng.next = () => 0.999;
    putHand(b, ['laser']);
    let hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 10);
    assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
    putHand(b, ['dash_attack_switch']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.dashMothershipForm, 'default');
    assert.equal(b.v.block, 0, '本回合次数已用：恢复普通模式的战术卡也不触发海陆支援');
    putHand(b, ['weakness_scout']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.v.block, 0, '同回合第二张战术卡仍不触发');
    b.beginPlayerTurn();
    putHand(b, ['weakness_scout']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.v.block, 3, '下回合重置后海陆支援照常 +3');
  }
  {
    // 目标已死：本体击杀后不再产生 3 点追加伤害
    const b = mk(5024);
    const foe = plainFoe(b);
    b.hitChance = () => 1;
    b.rng.next = () => 0.999;
    foe.hp = 7;
    putHand(b, ['laser']);
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(foe.alive, false);
    assert.equal(b.fx.filter((f) => f.kind === 'damage' && (f.sources || []).includes('DASH阿尔法空中支援')).length, 0, '目标已死不追加');
  }
});

test('东马快斗羁绊·小石川瑞希：首次受不良状态给锐视；麦克斯阶段首次命中强化敌人额外 3 伤', () => {
  const { b } = kaitoBattle(5101, 'dash_bird3', { bonds: ['kaito_mizuki'], advanced: ['kaito_mizuki'] });
  const foe = plainFoe(b);
  // 机体阶段命中带强化敌人：不触发“你就是麦克斯”
  foe.statuses = { strength: 2 };
  putHand(b, ['solid_shot']);
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 992, '机体阶段不额外 +3');

  // 普通：每回合首次受到不良状态影响 -> 1 层锐视
  assert.equal(b.v.statuses.keen_sight, undefined);
  b.addStatus(b.v, 'imbalance', 1);
  assert.equal(b.v.statuses.keen_sight, 1);
  b.addStatus(b.v, 'intel', 1);
  assert.equal(b.v.statuses.keen_sight, 1, '同回合第二次不良状态不再给');
  b.beginPlayerTurn();
  delete b.v.statuses.keen_sight;
  b.addStatus(b.v, 'imbalance', 1);
  assert.equal(b.v.statuses.keen_sight, 1, '下回合首次再次给');

  // 麦克斯阶段：首次命中拥有强化状态的敌人额外 3；多段/后续命中不重复
  b.transform();
  b.tiga.statuses = {};
  const foe2 = plainFoe(b, { statuses: { strength: 1 } });
  putHand(b, ['solid_shot'], 'tiga');
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe2.uid).ok, true);
  assert.equal(foe2.hp, 1000 - 8 - 3, '麦克斯阶段首次命中强化敌人：8 + 3');
  assert.equal(damageFrom(b, '你就是麦克斯').length, 1);
  putHand(b, ['solid_shot'], 'tiga');
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe2.uid).ok, true);
  assert.equal(foe2.hp, 989 - 8, '同回合第二次命中不再额外');
  // 下一回合：首次命中带强化敌人再次触发
  b.beginPlayerTurn();
  putHand(b, ['solid_shot'], 'tiga');
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe2.uid).ok, true);
  assert.equal(foe2.hp, 981 - 8 - 3);
  // 无强化状态不触发
  b.beginPlayerTurn();
  foe2.statuses = {};
  putHand(b, ['solid_shot'], 'tiga');
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe2.uid).ok, true);
  assert.equal(foe2.hp, 970 - 8, '目标无强化状态不额外');
  // 麦克斯阶段被施加不良状态也触发普通效果
  delete b.tiga.statuses.keen_sight;
  b.addStatus(b.tiga, 'imbalance', 1);
  assert.equal(b.tiga.statuses.keen_sight, 1, '麦克斯阶段同样触发锐视');
});

test('东马快斗羁绊·艾莉：每回合首次抽牌后按有无护盾卡判定锐视；首次技能 +3 盾（仅进阶）', () => {
  // 起手抽牌全是护盾卡（evade effect type=block）：不给锐视，且本回合首次机会已消耗
  const { b: withBlock } = kaitoBattle(5201, 'dash_bird3', {
    bonds: ['kaito_elly'],
    setup: (run) => { run.deck = Array.from({ length: 10 }, (_, i) => ({ uid: `elly-deck-b${i}`, id: 'evade' })); },
  });
  assert.equal(withBlock.v.statuses.keen_sight, undefined, '起手有护盾卡：不给锐视');
  assert.equal(withBlock.kaitoEllyDrawTurn, withBlock.playerTurns, '首次抽牌后已判定并消耗本回合机会');
  withBlock.piles.hand = [{ uid: 'elly-x', id: 'laser', mode: 'vehicle' }];
  withBlock.piles.draw.push({ uid: 'elly-y', id: 'laser', mode: 'vehicle' });
  withBlock.drawCards(1);
  assert.equal(withBlock.v.statuses.keen_sight, undefined, '本回合第二次抽牌不再判定（即使此时手上/抽到已无护盾卡）');
  // 下回合重置：抽到全无护盾卡 → 给锐视
  withBlock.piles.hand = [];
  withBlock.piles.draw = Array.from({ length: 20 }, (_, i) => ({ uid: `elly-nd${i}`, id: 'laser', mode: 'vehicle' }));
  withBlock.piles.discard = [];
  withBlock.beginPlayerTurn();
  assert.equal(withBlock.v.statuses.keen_sight, 1, '下回合首次抽牌无护盾卡：锐视 +1');

  // 起手抽牌全是无 block 效果的攻击卡 → 给锐视
  const { b: noBlock } = kaitoBattle(5202, 'dash_bird3', {
    bonds: ['kaito_elly'],
    setup: (run) => { run.deck = Array.from({ length: 10 }, (_, i) => ({ uid: `elly-deck-n${i}`, id: 'laser' })); },
  });
  assert.equal(noBlock.v.statuses.keen_sight, 1, '起手全无护盾卡：锐视 +1');
  assert.equal(noBlock.kaitoEllyDrawTurn, noBlock.playerTurns);

  // 空手也算“没有带护盾的卡”
  const { b: emptyHand } = kaitoBattle(5203, 'dash_bird3', {
    bonds: ['kaito_elly'],
    setup: (run) => { run.deck = Array.from({ length: 10 }, (_, i) => ({ uid: `elly-deck-e${i}`, id: 'evade' })); },
  });
  assert.equal(emptyHand.v.statuses.keen_sight, undefined);
  emptyHand.piles.hand = [];
  emptyHand.kaitoEllyDrawTurn = -1;
  assert.equal(emptyHand.tryKaitoAfterDraw(), true, '空手也视为没有护盾卡');
  assert.equal(emptyHand.v.statuses.keen_sight, 1);

  // 进阶：每回合首次使用技能卡后 +3 盾；第二次不再给；下回合再给
  const adv = kaitoBattle(5204, 'dash_bird3', { bonds: ['kaito_elly'], advanced: ['kaito_elly'] });
  const ab = adv.b;
  delete ab.v.statuses.keen_sight;
  putHand(ab, ['evade']);
  assert.equal(ab.playCard(0).ok, true);
  assert.equal(ab.v.block, 11, '8 + 你一定可以 3');
  putHand(ab, ['evade']);
  assert.equal(ab.playCard(0).ok, true);
  assert.equal(ab.v.block, 19, '同回合第二个技能不再加 3');
  ab.beginPlayerTurn();
  putHand(ab, ['evade']);
  assert.equal(ab.playCard(0).ok, true);
  assert.equal(ab.v.block, 11, '下回合首次技能再次 +3');
  // 没有进阶时首次技能不给额外护盾
  const basic = kaitoBattle(5205, 'dash_bird3', { bonds: ['kaito_elly'] });
  delete basic.b.v.statuses.keen_sight;
  putHand(basic.b, ['evade']);
  assert.equal(basic.b.playCard(0).ok, true);
  assert.equal(basic.b.v.block, 8, '未解锁“你一定可以”时仅卡牌护盾 8');
});

test('东马快斗羁绊·土方茂：首次防御 +3 盾；首次机体特殊卡后下一张攻击卡 +3（每回合一次、多段只加一次）', () => {
  const { b } = kaitoBattle(5301, 'dash_bird3', { bonds: ['kaito_hijikata'], advanced: ['kaito_hijikata'] });
  const foe = plainFoe(b);
  // 普通：非防御技能不触发；首次防御 +3；第二次防御不给
  putHand(b, ['dash_attack_switch']);
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.block, 0, '非防御技能不触发令人感动的心意');
  putHand(b, ['evade']);
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.block, 11);
  putHand(b, ['evade']);
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.block, 19);
  b.beginPlayerTurn();

  // 进阶：普通攻击不设置待结算加伤
  putHand(b, ['laser']);
  b.rng.next = () => 0.999;
  b.playCard(0, foe.uid);
  assert.equal(b.kaitoNextAttackBonuses.length, 0);
  assert.equal(foe.hp, 993);
  // 首次机体特殊卡：本身先结算 10×2，之后设置下一张攻击卡 +3
  putHand(b, ['dash_broadside_missiles']);
  b.rng.next = () => 0;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 973, '两舷导弹 20');
  assert.deepEqual(b.kaitoNextAttackBonuses, [{ amount: 3, name: '我们自己也要战斗' }]);
  // 下一张多段攻击：额外 3 只兑现一次（18+3）
  putHand(b, ['vulcan']);
  b.rng.next = () => 0;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 952, '火神炮 18 + 额外 3');
  assert.equal(b.kaitoNextAttackBonuses.length, 0);
  assert.equal(damageFrom(b, '我们自己也要战斗').length, 1);
  // 同回合第二张机体特殊卡不再设置待结算加伤
  putHand(b, ['dash_broadside_missiles']);
  b.rng.next = () => 0;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 932);
  assert.equal(b.kaitoNextAttackBonuses.length, 0, '每回合只由首次机体特殊卡触发');
  // 下一回合重置
  b.beginPlayerTurn();
  putHand(b, ['dash_broadside_missiles']);
  b.rng.next = () => 0;
  b.playCard(0, foe.uid);
  assert.equal(b.kaitoNextAttackBonuses.length, 1, '下回合首次特殊卡重新触发');
});

test('东马快斗羁绊·希恩·怀特：首次使用攻击卡后下一张攻击卡 +3；A.G. MASER 机体阶段每回合首次火力攻击命中 +5', () => {
  // 普通：技能卡不再触发；首次攻击卡只给之后的攻击卡 +3，自身不吃
  {
    const { b } = kaitoBattle(5401, 'dash_bird3', { bonds: ['kaito_sean'] });
    const foe = plainFoe(b);
    b.hitChance = () => 1;
    b.rng.next = () => 0.999;
    putHand(b, ['evade']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.kaitoNextAttackBonuses.length, 0, '技能卡不是触发条件');
    putHand(b, ['laser']);
    let hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 7, '首次攻击卡本身不吃 +3');
    assert.deepEqual(b.kaitoNextAttackBonuses, [{ amount: 3, name: '天才的灵感' }], '给之后的下一张攻击卡 +3');
    putHand(b, ['vulcan']);
    hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 21, '火神炮 18 + 天才的灵感 3（多段只加一次）');
    assert.equal(b.kaitoNextAttackBonuses.length, 0);
    putHand(b, ['laser']);
    hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 7, '同回合第二张攻击卡不再设置加伤');
    assert.equal(b.kaitoNextAttackBonuses.length, 0);
    b.beginPlayerTurn();
    putHand(b, ['laser']);
    hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 7);
    assert.deepEqual(b.kaitoNextAttackBonuses, [{ amount: 3, name: '天才的灵感' }], '下回合首次攻击卡重新触发');
  }
  // 进阶 A.G. MASER：只认机体阶段 火力攻击卡；多段只 +5 一次；同回合首次；技能/非火力不消耗机会
  {
    const { b } = kaitoBattle(5402, 'dash_bird3', { bonds: ['kaito_sean'], advanced: ['kaito_sean'] });
    const foe = plainFoe(b);
    b.hitChance = () => 1;
    b.rng.next = () => 0.999;
    putHand(b, ['dash_broadside_missiles']); // 10×2 火力攻击
    let hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 25, '两舷导弹 20 + A.G. MASER 5');
    assert.equal(damageFrom(b, 'A.G. MASER').length, 1, '多段只额外 5 一次');
    assert.deepEqual(b.kaitoNextAttackBonuses, [{ amount: 3, name: '天才的灵感' }], '攻击后给下一张攻击 +3');
    putHand(b, ['dash_broadside_missiles']);
    hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 23, '同回合第二次火力攻击：只吃上一张天才的灵感 +3，不再有 MASER');
    assert.equal(damageFrom(b, 'A.G. MASER').length, 1);
    assert.equal(b.kaitoNextAttackBonuses.length, 0, '同回合第二次攻击不再设置天才的灵感');

    b.beginPlayerTurn();
    putHand(b, ['evade']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(damageFrom(b, 'A.G. MASER').length, 1, '技能卡不触发/不消耗 MASER 机会');
    putHand(b, ['laser']);
    hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 7, '非火力攻击不触发 MASER');
    assert.equal(damageFrom(b, 'A.G. MASER').length, 1, '非火力攻击不消耗 MASER 机会');
    assert.deepEqual(b.kaitoNextAttackBonuses, [{ amount: 3, name: '天才的灵感' }]);
    putHand(b, ['vulcan']);
    hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 18 + 3 + 5, '火神炮 18 + 天才的灵感 3 + MASER 5');
    assert.equal(damageFrom(b, 'A.G. MASER').length, 2, '此前只用掉第一回合那一次；本回合首次火力命中再次触发');
    putHand(b, ['dash_broadside_missiles']);
    hp0 = foe.hp;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(hp0 - foe.hp, 20, '同回合第二张火力攻击不再 +5');
    assert.equal(damageFrom(b, 'A.G. MASER').length, 2);
  }
});

test('东马快斗羁绊·木庭健次郎：首次受攻击后仍有耐久给 1 力量；每场首次防御 +5 盾（仅进阶），变身不重置', () => {
  const { b } = kaitoBattle(5501, 'dash_bird3', { bonds: ['kaito_kiba'], advanced: ['kaito_kiba'] });
  const foe = plainFoe(b);
  // 普通：首次受到攻击后仍有耐久 -> 力量 +1；同回合第二次不再给
  b.v.hp = 100;
  b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
  assert.equal(b.v.hp, 90);
  assert.equal(b.v.statuses.strength, 1);
  b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
  assert.equal(b.v.statuses.strength, 1, '同回合第二次受击不再给力量');
  // 非攻击伤害不触发
  b.beginPlayerTurn();
  b.dealDamage(b.v, 5, {});
  assert.equal(b.v.statuses.strength, 1, '非敌方攻击伤害不触发');
  // 护盾完全吸收仍算受到攻击；每回合首次
  b.v.hp = 100;
  b.v.block = 20;
  b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
  assert.equal(b.v.hp, 100);
  assert.equal(b.v.statuses.strength, 2, '护盾全吸收也计受到攻击');
  // 多段敌方攻击只触发一次
  b.beginPlayerTurn();
  b.v.hp = 100;
  b.v.block = 0;
  for (let i = 0; i < 3; i++) b.dealDamage(b.v, 2, { attack: true, attacker: foe, type: 'physical', multiHit: true });
  assert.equal(b.v.statuses.strength, 3, '多段只加一次力量');

  // 进阶：每场首次防御 +5；同回合第二张不再给；下回合不再给
  b.beginPlayerTurn();
  putHand(b, ['evade']);
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.block, 13, '8 + 每场首次防御额外 5');
  putHand(b, ['evade']);
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.block, 21, '第二次防御不再 +5');
  b.beginPlayerTurn();
  putHand(b, ['evade']);
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.block, 8, '每场只触发一次');

  // 变身不重置“每场首次防御”
  const t = kaitoBattle(5502, 'dash_bird3', { bonds: ['kaito_kiba'], advanced: ['kaito_kiba'] }).b;
  putHand(t, ['evade']);
  t.playCard(0);
  assert.equal(t.v.block, 13);
  t.transform();
  t.tiga.block = 0;
  putHand(t, ['evade'], 'tiga');
  t.playCard(0);
  assert.equal(t.tiga.block, 8, '变身不重置每场一次的额外 5 盾');
  // 麦克斯阶段普通效果也生效
  t.tiga.hp = t.tiga.maxHp;
  t.dealDamage(t.tiga, 10, { attack: true, attacker: plainFoe(t), type: 'physical' });
  assert.equal(t.tiga.statuses.strength, 1, '麦克斯阶段首次受攻击后给力量');
});

test('东马快斗羁绊·富冈贤三：机体阶段首次机体特殊卡 +3 盾；低于 50% 时每回合首次受击伤害 -10%', () => {
  const { b } = kaitoBattle(5601, 'dash_bird3', { bonds: ['kaito_tomioka'], advanced: ['kaito_tomioka'] });
  const foe = plainFoe(b);
  // 普通：特殊卡后 +3；同回合第二次不再给；非特殊卡不给；下回合重置
  putHand(b, ['laser']);
  b.rng.next = () => 0.999;
  b.playCard(0, foe.uid);
  assert.equal(b.v.block, 0, '非特殊卡不触发亲自出击');
  putHand(b, ['dash_broadside_missiles']);
  b.rng.next = () => 0;
  b.playCard(0, foe.uid);
  assert.equal(b.v.block, 3, '首次机体特殊卡后 +3 盾');
  putHand(b, ['dash_broadside_missiles']);
  b.rng.next = () => 0;
  b.playCard(0, foe.uid);
  assert.equal(b.v.block, 3, '同回合第二次特殊卡不再 +3');
  b.beginPlayerTurn();
  putHand(b, ['dash_broadside_missiles']);
  b.rng.next = () => 0;
  b.playCard(0, foe.uid);
  assert.equal(b.v.block, 3, '下回合首次特殊卡重新 +3');

  // 进阶：耐久低于 50% 时，每回合首次受击伤害 -10%（多段只第一段，下回合重置）
  b.beginPlayerTurn();
  b.v.block = 0;
  b.v.hp = 68; // 135 的一半以上
  b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
  assert.equal(b.v.hp, 58, '耐久不低于 50% 时不减伤');
  // 本次攻击后耐久已低于 50%：同回合下一次受击才符合条件
  b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
  assert.equal(b.v.hp, 49, '减去 10%：10 → 9');
  b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
  assert.equal(b.v.hp, 39, '同回合后续受击不再减伤');
  b.beginPlayerTurn();
  b.v.hp = 60;
  b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical', multiHit: true });
  b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical', multiHit: true });
  assert.equal(b.v.hp, 41, '多段攻击：第一段 9、第二段 10；每回合只减一次');
  b.beginPlayerTurn();
  b.v.hp = 20;
  b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
  assert.equal(b.v.hp, 11, '下回合首次再次减伤');
  // 自损 / 非攻击伤害不消耗减伤
  b.beginPlayerTurn();
  b.v.hp = 60;
  b.dealDamage(b.v, 5, {});
  assert.equal(b.v.hp, 55);
  b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
  assert.equal(b.v.hp, 46, '非攻击伤害不消耗；随后首次攻击仍 10% 减伤');
});

test('东马快斗羁绊叠加：同事件同类增益正常累加、每项守自己的次数；额外伤害不递归触发，模式切换不重置', () => {
  const all = [...BONDS];
  const { b } = kaitoBattle(5701, 'dash_mothership', { bonds: all, advanced: all });
  const foe = plainFoe(b);
  // 起手已由艾莉 AI 分析获得锐视；清掉便于隔离
  delete b.v.statuses.keen_sight;
  // 第一张牌是带护盾的防御卡：艾莉② +3、土方① +3、木庭② +5；带 block 不是战术卡，不触发海陆支援
  putHand(b, ['evade', 'laser']);
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(b.v.block, 19, '防御机动 8 + 艾莉 3 + 土方 3 + 木庭 5（母舰海陆支援不触发）');
  assert.equal(b.kaitoNextAttackBonuses.length, 0, '技能卡不再触发希恩①');
  // 首张攻击：只有 7（自身不吃后续加伤）；命中后希恩①才给下一张攻击 +3
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 993);
  assert.equal(b.v.block, 19);
  assert.deepEqual(b.kaitoNextAttackBonuses, [{ amount: 3, name: '天才的灵感' }]);
  // 下回合切攻击模式：艾莉② +3、富冈① +3；这张特殊卡触发土方②的“下一张攻击卡 +3”（希恩①不再是技能触发）
  b.beginPlayerTurn();
  b.v.block = 0;
  putHand(b, ['dash_attack_switch']);
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.block, 6, '切换牌本身：艾莉 3 + 富冈 3；普通→攻击结算后不触发海陆支援');
  assert.equal(b.kaitoNextAttackBonuses.length, 1);
  assert.deepEqual(b.kaitoNextAttackBonuses, [{ amount: 3, name: '我们自己也要战斗' }]);
  // 最终极限激光炮（光线攻击，不是火力）：主体 32 + 土方 3 + 空中支援 3 = 38；A.G. MASER 只认火力攻击不触发
  const foe2 = plainFoe(b);
  putHand(b, ['dash_final_laser']);
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe2.uid).ok, true);
  assert.equal(foe2.hp, 1000 - 32 - 3 - 3, '32 + 土方留下的 3 + 空中支援 3 伤害；不触发 MASER +5');
  assert.equal(b.v.block, 6, '空中支援是 3 点伤害，不再给盾');
  assert.ok(b.fx.some((f) => f.kind === 'assist' && f.id === 'dash_mothership_assist_attack'), '空中支援已触发');
  assert.equal(damageFrom(b, 'A.G. MASER').length, 0, 'A.G. MASER 只认火力攻击卡');
  assert.deepEqual(b.kaitoNextAttackBonuses, [{ amount: 3, name: '天才的灵感' }], '这张攻击命中后给下一张攻击卡 +3');
  assert.equal(assistFx(b, 'dash_bird2_assist').length, 0);
  assert.equal(b.cardsUsedOncePerBattle.has('dash_final_laser'), true);
});

test('东马快斗羁绊阶段覆盖：不限阶段的羁绊在麦克斯阶段生效；明确限定机体阶段的富冈①/希恩②不生效', () => {
  // 麦克斯阶段：艾莉②、土方①、木庭②、希恩①、小石川①、木庭①、富冈② 均按各自次数生效
  const { b } = kaitoBattle(5801, 'dash_bird3', { bonds: BONDS, advanced: BONDS });
  b.transform();
  b.tiga.statuses = {};
  b.tiga.hp = b.tiga.maxHp;
  const foe = plainFoe(b, { statuses: { strength: 2 } });
  // 小石川①：麦克斯阶段受到不良状态也给锐视
  b.addStatus(b.tiga, 'imbalance', 1);
  assert.equal(b.tiga.statuses.keen_sight, 1, '麦克斯阶段首次 debuff 给锐视');
  delete b.tiga.statuses.keen_sight;
  // 第一张手牌设为防御技能 evade：艾莉② 3 + 土方① 3 + 木庭② 5（每场首次）+ 8 = 19
  putHand(b, ['evade', 'solid_shot'], 'tiga');
  b.rng.next = () => 0.999;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  // 防御卡是技能卡：希恩① 已改为攻击卡触发，技能卡不再设置下一张加伤；小石川② 尚未触发
  assert.equal(b.tiga.block, 19, '8 + 艾莉 3 + 土方 3 + 木庭 5');
  assert.equal(b.kaitoNextAttackBonuses.length, 0, '技能卡不触发希恩①');
  // 攻击：物理 8 + 小石川② 3（敌人有强化状态）；这张攻击命中后才设置希恩①的下一张 +3
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 1000 - 8 - 3, '麦克斯阶段：8 + 你就是麦克斯 3；本次攻击自身吃不到后来的 +3');
  assert.deepEqual(b.kaitoNextAttackBonuses, [{ amount: 3, name: '天才的灵感' }], '攻击卡使用后给下一张攻击 +3（不要求机体阶段）');
  assert.equal(damageFrom(b, '你就是麦克斯').length, 1);
  // 木庭①：麦克斯阶段首次受攻击仍有耐久 -> 力量 +1
  b.tiga.block = 0;
  b.dealDamage(b.tiga, 10, { attack: true, attacker: foe, type: 'physical' });
  assert.equal(b.tiga.statuses.strength, 1, '麦克斯阶段首次受攻击给力量');
  // 富冈②：麦克斯阶段低耐久首次受击 -10%
  b.tiga.hp = Math.floor(b.tiga.maxHp * 0.4);
  b.beginPlayerTurn();
  b.tiga.hp = Math.floor(b.tiga.maxHp * 0.4);
  const before = b.tiga.hp;
  b.dealDamage(b.tiga, 10, { attack: true, attacker: foe, type: 'physical' });
  assert.equal(b.tiga.hp, before - 9, '麦克斯阶段低耐久首次受击 -10%');

  // 明确限定机体阶段的两个协战/羁绊：在麦克斯阶段即使手中出现机体特殊攻击卡也不触发
  const r = kaitoBattle(5802, 'dash_bird3', { bonds: ['kaito_tomioka', 'kaito_sean'], advanced: ['kaito_sean'] });
  r.b.transform();
  delete r.b.tiga.statuses.keen_sight;
  r.b.tiga.block = 0;
  const f2 = plainFoe(r.b);
  putHand(r.b, ['dash_broadside_missiles'], 'tiga');
  r.b.rng.next = () => 0;
  assert.equal(r.b.playCard(0, f2.uid).ok, true);
  assert.equal(f2.hp, 1000 - 20, '麦克斯阶段不触发 A.G. MASER +5');
  assert.equal(r.b.tiga.block, 0, '麦克斯阶段不触发富冈贤三“亲自出击”护盾');
  assert.equal(damageFrom(r.b, 'A.G. MASER').length, 0);
});

test('东马快斗存档与旧档：模式缺省安全回退，替换卡在牌堆中时自动推断当前模式', () => {
  const run = new Run(db, 5901, { protagonist: 'toma_kaito', mechId: 'dash_bird1' });
  const saved = run.toJSON();
  assert.equal(saved.dashBird1Form, 'default');
  assert.equal(saved.dashMothershipForm, 'default');
  const old = { ...saved, dashBird1Form: undefined, dashMothershipForm: undefined };
  run.setDashBird1Form('melee');
  old.deck = run.deck.map((c) => ({ ...c }));
  const restored = Run.fromJSON(db, old);
  assert.equal(restored.dashBird1Form, 'melee', '缺字段但牌堆已有替换卡时推断近战模式');
  assert.ok(restored.deck.some((c) => c.id === 'dash_cutting_blade'));
  assert.equal(restored.currentAssist.id, 'dash_bird1_assist_melee');

  const ship = new Run(db, 5902, { protagonist: 'toma_kaito', mechId: 'dash_mothership' });
  ship.setDashMothershipForm('attack');
  const oldShip = { ...ship.toJSON(), dashMothershipForm: undefined };
  const restoredShip = Run.fromJSON(db, oldShip);
  assert.equal(restoredShip.dashMothershipForm, 'attack');
  assert.equal(restoredShip.currentAssist.id, 'dash_mothership_assist_attack');
});
