// DASH-ALPHA-01-QA：DASH母舰普通⇄攻击可逆切换 + 海陆/空中支援独立真实Battle探针。
// 只读产品；运行 node --test tests/dash-alpha-01-acceptance.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDatabase, cardView } from '../js/core/data.js';
import { Run } from '../js/core/run.js';
import { Battle } from '../js/core/battle.js';
import { Rng } from '../js/core/rng.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) raw[name] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
const db = buildDatabase(raw);
const card = (id) => raw.cards.cards.find((c) => c.id === id);
const enc = (id) => raw.encounters.encounters?.find((e) => e.id === id) || raw.encounters.find((e) => e.id === id) || db.encounters.find((e) => e.id === id);
let uid = 0;

function fight(seed, opts = {}) {
  const { mechId = 'dash_mothership', form = 'default', bonds = [], advanced = [], passives = [] } = opts;
  const run = new Run(db, seed, { protagonist: 'toma_kaito', mechId, bonds, passives });
  if (advanced.length) {
    run.budget = 100000;
    for (const id of advanced) assert.ok(run.unlockBondAbility(id), `unlock ${id}`);
  }
  if (opts.setup) opts.setup(run);
  if (form === 'attack') assert.equal(run.setDashMothershipForm('attack'), true);
  const b = new Battle({ run, encounter: enc('e1_gorzan') || db.encounters.find((e) => e.id === 'e1_gorzan'), db, rng: new Rng(seed * 7 + 1) });
  b.start();
  b.critChanceOf = () => 0;
  b.hitChance = () => 1;
  b.rng.next = () => 0.999;
  b.takeFx();
  return { run, b };
}
function foe(b, patch = {}) {
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: [], alive: true }, patch);
  return e;
}
function put(b, ids, mode = 'vehicle') {
  b.piles.hand = ids.map((id) => ({ uid: `dash-qa-${++uid}`, id, mode }));
  b.actor.energy = 99;
}
function fxOf(b, kind, contains) { return b.fx.filter((f) => f.kind === kind && (!contains || JSON.stringify(f).includes(contains))); }
function airFx(b) { return b.fx.filter((f) => f.kind === 'damage' && (f.sources || []).includes('DASH阿尔法空中支援')); }

test('A1 数据：海陆/空中支援名称文案、双向模式说明、切换卡text更新且id/effects不变、旧名无残留', () => {
  const m = raw.config.mechs.find((x) => x.id === 'dash_mothership');
  assert.equal(m.assist.id, 'dash_mothership_assist');
  assert.equal(m.assist.name, 'DASH阿尔法海陆支援');
  assert.match(m.assist.desc, /每回合首次使用战术卡时，获得 3 点护盾/);
  assert.match(m.assist.desc, /战术卡：不造成伤害也不施加护盾的卡/);
  assert.match(m.assist.desc, /两种模式共用每回合一次/);
  assert.equal(m.assistAlt.id, 'dash_mothership_assist_attack');
  assert.equal(m.assistAlt.name, 'DASH阿尔法空中支援');
  assert.match(m.assistAlt.desc, /每回合首次用光线攻击命中敌人时，对其造成 3 点伤害/);
  assert.match(m.assistAlt.desc, /两种模式共用每回合一次/);
  for (const text of [m.modeNote, m.variants[0].note, m.variants[0].tag]) {
    assert.ok(text);
  }
  for (const phrase of ['普通模式', '切换攻击模式', '恢复普通模式', '不恢复耐久、能量、燃油', '不重置协战触发次数', '模式跨战斗保留']) {
    assert.ok(m.modeNote.includes(phrase), `modeNote: ${phrase}`);
  }
  assert.ok(m.variants[0].note.includes('恢复普通模式') && m.variants[0].note.includes('切回普通模式'));
  assert.ok(m.desc.includes('普通模式') && m.desc.includes('攻击模式'));
  assert.equal(m.assist.id !== m.assistAlt.id, true);
  const sw = card('dash_attack_switch');
  assert.equal(sw.id, 'dash_attack_switch'); assert.equal(sw.name, '切换攻击模式');
  assert.equal(sw.mode, 'vehicle'); assert.equal(sw.type, 'skill'); assert.equal(sw.cost, 1); assert.equal(sw.rarity, 'rare');
  assert.equal(sw.art, 'assets/art/cards/dash_attack_switch.png'); assert.equal(sw.glyph, '攻');
  assert.deepEqual(sw.effects, [{ type: 'dash_mothership_switch', form: 'attack' }]);
  assert.ok(sw.text.includes('攻击模式下此卡变为「恢复普通模式」并切回普通模式'));
  const oldName = 'DASH阿尔法三栖作战支援';
  assert.equal(JSON.stringify(raw.config).includes(oldName), false);
  assert.equal(JSON.stringify(raw.cards).includes(oldName), false);
  for (const rel of ['js/core/battle.js', 'js/core/run.js', 'js/core/data.js', 'js/ui/screens/battle.js', 'js/ui/screens/upgrade.js', 'js/ui/screens/codex.js']) {
    assert.equal(fs.readFileSync(path.join(root, rel), 'utf8').includes(oldName), false, rel);
  }
});

test('B1 默认→攻击：三堆/playing/run.deck/协战/view 全部切换；资源不回复、次数不重置、exhaust不换', () => {
  const { run, b } = fight(6001);
  const e = foe(b);
  assert.equal(run.dashMothershipForm, 'default');
  assert.equal(b.dashMothershipForm, 'default');
  assert.equal(b.assistId(), 'dash_mothership_assist');
  assert.equal(b.assist.name, 'DASH阿尔法海陆支援');
  assert.equal(run.currentAssist.id, 'dash_mothership_assist');
  assert.equal(b.viewCard({ id: 'dash_attack_switch' }).name, '切换攻击模式');
  assert.ok(b.viewCard({ id: 'dash_attack_switch' }).text.includes('切换至攻击模式'));
  const sw = { uid: 'qa-sw', id: 'dash_attack_switch', mode: 'vehicle' };
  const ragH = { uid: 'rag-h', id: 'dash_ragnarok_missile', mode: 'vehicle' };
  const ragD = { uid: 'rag-d', id: 'dash_ragnarok_missile', mode: 'vehicle' };
  const ragX = { uid: 'rag-x', id: 'dash_ragnarok_missile', mode: 'vehicle' };
  const ragE = { uid: 'rag-e', id: 'dash_ragnarok_missile', mode: 'vehicle' };
  b.piles.hand = [sw, ragH, { uid: 'laser-h', id: 'laser', mode: 'vehicle' }];
  b.piles.draw = [ragD, { uid: 'laser-d', id: 'laser', mode: 'vehicle' }];
  b.piles.discard = [ragX, { uid: 'ev-x', id: 'evade', mode: 'vehicle' }];
  b.piles.exhaust = [ragE];
  b.v.hp = 100; b.v.energy = 9; b.fuel = 2; b.v.block = 0;
  const marker = b.kaitoCarrierAssistTurn;
  b.takeFx();
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.dashMothershipForm, 'attack');
  assert.equal(b.assistId(), 'dash_mothership_assist_attack');
  assert.equal(b.assist.name, 'DASH阿尔法空中支援');
  assert.equal(run.dashMothershipForm, 'attack');
  assert.equal(run.currentAssist.id, 'dash_mothership_assist_attack');
  assert.equal(b.v.hp, 100, '不回复耐久');
  assert.equal(b.v.energy, 8, '只扣切换牌1费，不额外回能');
  assert.equal(b.fuel, 2, '不回复燃油');
  assert.equal(b.v.block, 0, '切攻击后不触发海陆支援');
  assert.equal(b.kaitoCarrierAssistTurn, marker, '不重置/不消耗共用次数');
  assert.equal(ragH.id, 'dash_final_laser'); assert.equal(ragD.id, 'dash_final_laser'); assert.equal(ragX.id, 'dash_final_laser');
  assert.equal(ragE.id, 'dash_ragnarok_missile', 'exhaust 不转换');
  assert.deepEqual(b.piles.hand.map((x) => x.id), ['dash_final_laser', 'laser']);
  assert.deepEqual(b.piles.draw.map((x) => x.id), ['dash_final_laser', 'laser']);
  assert.deepEqual(b.piles.discard.map((x) => x.id).sort(), ['dash_attack_switch', 'dash_final_laser', 'evade'].sort());
  assert.deepEqual(b.piles.exhaust.map((x) => x.id), ['dash_ragnarok_missile']);
  assert.equal(b.piles.discard.includes(sw), true);
  assert.ok(run.deck.some((x) => x.id === 'dash_final_laser') && !run.deck.some((x) => x.id === 'dash_ragnarok_missile'));
  const av = b.viewCard({ id: 'dash_attack_switch' });
  assert.equal(av.name, '恢复普通模式');
  for (const phrase of ['恢复普通模式', '最终极限激光炮', '空对空诸神黄昏导弹', '海陆支援', '不恢复耐久、能量、燃油', '不重置协战触发次数', '模式跨战斗保留']) assert.ok(av.text.includes(phrase), `attack view text: ${phrase}`);
  assert.equal(av.text.includes('已处于攻击模式'), false);
  b.piles.hand.push({ uid: 'qa-sw-canplay', id: 'dash_attack_switch', mode: 'vehicle' });
  const can = b.canPlay(b.piles.hand.length - 1);
  assert.equal(can.ok, true);
  assert.equal(can.view.name, '恢复普通模式');
  b.piles.hand.pop();
  assert.equal(fxOf(b, 'assist', '"id":"dash_mothership_assist"').length, 0, '未触发海陆支援');
  // 真实打最终极限激光炮：32 + 空中支援3，进 exhaust，记每场一次
  b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(1000 - e.hp, 35, '最终炮32 + 空中支援3');
  assert.equal(b.v.block, 0, '空中支援不是给盾');
  assert.ok(b.piles.exhaust.some((c) => c.id === 'dash_final_laser'));
  assert.equal(b.cardsUsedOncePerBattle.has('dash_final_laser'), true);
  assert.ok(b.kaitoCarrierAssistTurn === b.playerTurns, '空中支援占用共用次数');
  // 由攻击→普通实际回合仍用同一张正在飞回的切换牌 sw
  const di = b.piles.discard.indexOf(sw);
  assert.ok(di >= 0, '向前切换的同一张牌在弃牌堆');
  b.piles.discard.splice(di, 1);
  const finH = { uid: 'fin-h2', id: 'dash_final_laser', mode: 'vehicle' };
  const finD = { uid: 'fin-d2', id: 'dash_final_laser', mode: 'vehicle' };
  const finX = { uid: 'fin-x2', id: 'dash_final_laser', mode: 'vehicle' };
  b.piles.hand = [sw, finH];
  b.piles.draw = [finD, { uid: 'laser-d2', id: 'laser', mode: 'vehicle' }];
  b.piles.discard = [finX, { uid: 'ev-x2', id: 'evade', mode: 'vehicle' }];
  const exhaustBefore = b.piles.exhaust.map((x) => x.id);
  const activeFinBefore = 3; // hand1 + draw1 + discard1
  b.v.hp = 100; b.v.energy = 7; b.fuel = 2; b.v.block = 17;
  const usedBefore = [...b.cardsUsedOncePerBattle].sort();
  const markerBefore = b.kaitoCarrierAssistTurn;
  b.takeFx();
  assert.equal(b.playCard(0).ok, true, '攻击模式同一张切换牌可回普通');
  assert.equal(b.dashMothershipForm, 'default');
  assert.equal(run.dashMothershipForm, 'default');
  assert.equal(b.assistId(), 'dash_mothership_assist');
  assert.equal(b.assist.name, 'DASH阿尔法海陆支援');
  assert.equal(run.currentAssist.id, 'dash_mothership_assist');
  assert.equal(b.v.hp, 100); assert.equal(b.v.energy, 6, '只扣切换费1'); assert.equal(b.fuel, 2); assert.equal(b.v.block, 17, '本回合次数已用，回普通模式不再触发海陆');
  assert.equal(b.kaitoCarrierAssistTurn, markerBefore, '次数标记不变');
  assert.deepEqual([...b.cardsUsedOncePerBattle].sort(), usedBefore, '每场记录不重置');
  assert.equal(finH.id, 'dash_ragnarok_missile'); assert.equal(finD.id, 'dash_ragnarok_missile'); assert.equal(finX.id, 'dash_ragnarok_missile');
  assert.deepEqual(b.piles.hand.map((x) => x.id), ['dash_ragnarok_missile']);
  assert.deepEqual(b.piles.draw.map((x) => x.id), ['dash_ragnarok_missile', 'laser']);
  assert.deepEqual(b.piles.discard.map((x) => x.id).sort(), ['dash_attack_switch', 'dash_ragnarok_missile', 'evade'].sort());
  assert.deepEqual(b.piles.exhaust.map((x) => x.id), exhaustBefore, 'exhaust完全不动');
  assert.ok(b.piles.exhaust.filter((x) => x.id === 'dash_final_laser').length >= 1);
  assert.equal(b.piles.exhaust.filter((x) => x.id === 'dash_ragnarok_missile').length, 1, '只保留原exhaust导弹，无额外导弹');
  const activeRagCount = b.piles.hand.concat(b.piles.draw, b.piles.discard).filter((x) => x.id === 'dash_ragnarok_missile').length;
  assert.equal(activeRagCount, activeFinBefore, '三堆按原实例数量反转，不额外生成导弹');
  assert.ok(run.deck.some((x) => x.id === 'dash_ragnarok_missile') && !run.deck.some((x) => x.id === 'dash_final_laser'));
  const back = b.viewCard({ id: 'dash_attack_switch' });
  assert.equal(back.name, '切换攻击模式'); assert.ok(back.text.includes('切换至攻击模式'));
  put(b, ['dash_final_laser']);
  assert.equal(b.canPlay(0).ok, false);
  assert.match(b.canPlay(0).reason, /每场战斗限用一次/);
});

test('B2 可反复往返、direct playingCard映射、幂等guard、新战保留、存档推断与dash_bird1单向不变', () => {
  const { run, b } = fight(6002);
  assert.equal(run.setDashMothershipForm('default'), false, '已在普通幂等false');
  // 反复两轮
  for (let i = 0; i < 2; i++) {
    put(b, ['dash_attack_switch', 'dash_ragnarok_missile']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.dashMothershipForm, 'attack'); assert.deepEqual(b.piles.hand.map((x) => x.id), ['dash_final_laser']);
    put(b, ['dash_attack_switch', 'dash_final_laser']);
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.dashMothershipForm, 'default'); assert.deepEqual(b.piles.hand.map((x) => x.id), ['dash_ragnarok_missile']);
    assert.equal(run.setDashMothershipForm('default'), false);
  }
  const p = { uid: 'playing', id: 'dash_ragnarok_missile', mode: 'vehicle' };
  b.playingCard = p;
  assert.equal(b.switchDashMothershipForm('attack'), true); assert.equal(p.id, 'dash_final_laser');
  assert.equal(b.switchDashMothershipForm('attack'), false, '同形态幂等false，不重复换');
  assert.equal(b.switchDashMothershipForm('default'), true); assert.equal(p.id, 'dash_ragnarok_missile');
  b.playingCard = null;

  // 当前攻击模式跨战斗保留
  assert.equal(run.setDashMothershipForm('attack'), true);
  assert.equal(run.setDashMothershipForm('attack'), false);
  assert.ok(run.deck.some((x) => x.id === 'dash_final_laser') && !run.deck.some((x) => x.id === 'dash_ragnarok_missile'));
  assert.equal(run.currentAssist.id, 'dash_mothership_assist_attack');
  const bAttack = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(600201) });
  bAttack.start(); bAttack.takeFx();
  assert.equal(bAttack.dashMothershipForm, 'attack'); assert.equal(bAttack.assistId(), 'dash_mothership_assist_attack');
  assert.equal(bAttack.assist.name, 'DASH阿尔法空中支援');
  const ap = [...bAttack.piles.hand, ...bAttack.piles.draw, ...bAttack.piles.discard, ...bAttack.piles.exhaust].map((x) => x.id);
  assert.ok(ap.includes('dash_final_laser') && !ap.includes('dash_ragnarok_missile'));
  assert.equal(bAttack.cardsUsedOncePerBattle.size, 0, '新战每场一次记录重置');
  // 存档攻击态不被反向误改
  const saved = JSON.parse(JSON.stringify(run.toJSON()));
  const restored = Run.fromJSON(db, saved);
  assert.equal(restored.dashMothershipForm, 'attack');
  assert.equal(restored.currentAssist.id, 'dash_mothership_assist_attack');
  assert.ok(restored.deck.some((x) => x.id === 'dash_final_laser'));
  assert.equal(restored.deck.some((x) => x.id === 'dash_ragnarok_missile'), false);
  assert.equal(restored.setDashMothershipForm('default'), true);
  assert.ok(restored.deck.some((x) => x.id === 'dash_ragnarok_missile') && !restored.deck.some((x) => x.id === 'dash_final_laser'));
  // 旧档缺字段：按 deck 推断 attack/default
  const oldAttack = JSON.parse(JSON.stringify(saved)); delete oldAttack.dashMothershipForm;
  const ra = Run.fromJSON(db, oldAttack);
  assert.equal(ra.dashMothershipForm, 'attack'); assert.ok(ra.deck.some((x) => x.id === 'dash_final_laser'));
  assert.equal(run.setDashMothershipForm('default'), true, '原 run 切回普通模式供另存');
  assert.ok(run.deck.some((x) => x.id === 'dash_ragnarok_missile') && !run.deck.some((x) => x.id === 'dash_final_laser'));
  const defaultSaved = JSON.parse(JSON.stringify(run.toJSON()));
  assert.equal(defaultSaved.dashMothershipForm, 'default');
  assert.ok(defaultSaved.deck.some((x) => x.id === 'dash_ragnarok_missile'));
  const oldDefault = JSON.parse(JSON.stringify(defaultSaved)); delete oldDefault.dashMothershipForm;
  const rd = Run.fromJSON(db, oldDefault);
  assert.equal(rd.dashMothershipForm, 'default'); assert.ok(rd.deck.some((x) => x.id === 'dash_ragnarok_missile') && !rd.deck.some((x) => x.id === 'dash_final_laser'));
  // 新战回普通模式
  run.setDashMothershipForm('default');
  const bDefault = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(600202) });
  bDefault.start(); bDefault.takeFx();
  assert.equal(bDefault.dashMothershipForm, 'default'); assert.equal(bDefault.assistId(), 'dash_mothership_assist');
  const dp = [...bDefault.piles.hand, ...bDefault.piles.draw, ...bDefault.piles.discard, ...bDefault.piles.exhaust].map((x) => x.id);
  assert.ok(dp.includes('dash_ragnarok_missile') && !dp.includes('dash_final_laser'));
  // 飞鸟1号仍单向近战，不受母舰反向map影响
  const bird = new Run(db, 6003, { protagonist: 'toma_kaito', mechId: 'dash_bird1', bonds: [], passives: [] });
  assert.equal(bird.setDashBird1Form('default'), false);
  assert.equal(bird.setDashBird1Form('melee'), true);
  assert.equal(bird.dashBird1Form, 'melee');
  assert.ok(bird.deck.some((x) => x.id === 'dash_cutting_blade') && !bird.deck.some((x) => x.id === 'dash_energy_burst'));
  assert.equal(bird.setDashBird1Form('default'), false, '飞鸟1号不能切回默认');
  assert.equal(bird.dashBird1Form, 'melee');
  assert.equal(bird.setDashMothershipForm('default'), false, '母舰反向map不适用于飞鸟1号');
  assert.ok(bird.deck.some((x) => x.id === 'dash_cutting_blade'));
});

test('C1 海陆支援：真实战术卡每回合首次+3盾；block/伤害卡不触发不消耗；第二次不再；下回合重置', () => {
  const { b } = fight(6011);
  const e = foe(b); b.v.block = 0; b.v.statuses = {};
  assert.equal(b.kaitoCarrierAssistTurn, -1);
  assert.equal(b.isTacticalCard(b.viewCard({ id: 'weakness_scout' })), true);
  assert.equal(b.isTacticalCard(b.viewCard({ id: 'phys_train' })), true);
  assert.equal(b.isTacticalCard(b.viewCard({ id: 'evade' })), false, '有block非战术');
  assert.equal(b.isTacticalCard(b.viewCard({ id: 'laser' })), false, '有伤害非战术');
  assert.equal(b.isTacticalCard(b.viewCard({ id: 'e_crescent' })), false, '八分光轮伤害+护盾非战术');
  assert.equal(b.isTacticalCard({ effects: [{ type: 'silver_eagle_dash', amount: 3 }] }), false);
  assert.equal(b.isTacticalCard({ effects: [{ type: 'delayed_strike', amount: 3 }] }), false);
  // 非战术防御：护盾只有本体8，不消耗
  put(b, ['evade']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.v.block, 8); assert.equal(b.kaitoCarrierAssistTurn, -1);
  assert.equal(fxOf(b, 'assist', 'DASH阿尔法海陆支援').length, 0);
  // 非战术光线攻击：不触发海陆，不消耗
  put(b, ['laser']); const hp0 = e.hp; b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(hp0 - e.hp, 7); assert.equal(b.v.block, 8); assert.equal(b.kaitoCarrierAssistTurn, -1);
  // 首张战术卡 +3盾
  put(b, ['weakness_scout']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.v.block, 11, '8 + 3');
  assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
  const sea = fxOf(b, 'assist', 'DASH阿尔法海陆支援');
  assert.equal(sea.length, 1); assert.match(sea[0].text, /护盾 \+3/);
  // 同回合第二张战术卡不再
  put(b, ['phys_train']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.v.block, 11); assert.equal(fxOf(b, 'assist', 'DASH阿尔法海陆支援').length, 0);
  // 下回合重置：开始清盾后首张战术卡再次+3
  b.beginPlayerTurn(); b.takeFx();
  put(b, ['weakness_scout']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.v.block, 3); assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
  assert.equal(fxOf(b, 'assist', 'DASH阿尔法海陆支援').length, 1);
  // 只有抽牌、无伤害无护盾的战术卡也属于战术卡（真实出牌）
  const d = fight(6012); const de = foe(d.b); d.b.v.block = 0;
  assert.equal(d.b.isTacticalCard(d.b.viewCard({ id: 'tactical_read' })), true);
  put(d.b, ['tactical_read']); d.b.takeFx();
  assert.equal(d.b.playCard(0, de.uid).ok, true);
  assert.equal(d.b.v.block, 3, '抽牌类战术卡同样触发海陆 +3盾');
  assert.equal(fxOf(d.b, 'assist', 'DASH阿尔法海陆支援').length, 1);
});

test('C2 切换牌按结算后当前模式：普通→攻击不触发海陆/不耗次数；攻击→普通若本回合未用则+3盾且此后不再', () => {
  // 普通 → 攻击：不触发海陆，也不消耗共用机会
  let { b } = fight(6021);
  let e = foe(b); b.v.block = 0; put(b, ['dash_attack_switch']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.dashMothershipForm, 'attack');
  assert.equal(b.v.block, 0); assert.equal(b.kaitoCarrierAssistTurn, -1);
  assert.equal(fxOf(b, 'assist', 'DASH阿尔法海陆支援').length, 0);
  // 随后该回合首次光线命中吃空中支援
  put(b, ['laser']); const hp0 = e.hp; b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(hp0 - e.hp, 10); assert.equal(airFx(b).length, 1); assert.equal(b.v.block, 0);
  // 攻击 → 普通：若本回合未用，则这张无伤害无护盾卡结算后协战已是海陆 → +3盾
  ({ b } = fight(6022, { form: 'attack' }));
  e = foe(b); b.v.block = 0; put(b, ['dash_attack_switch']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.dashMothershipForm, 'default');
  assert.equal(b.assistId(), 'dash_mothership_assist');
  assert.equal(b.v.block, 3, '已确认口径：恢复普通模式结算后触发海陆 +3盾');
  assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
  assert.equal(fxOf(b, 'assist', 'DASH阿尔法海陆支援').length, 1);
  // 同回合此后工具卡/战术卡不再加
  put(b, ['weakness_scout']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.v.block, 3); assert.equal(fxOf(b, 'assist', 'DASH阿尔法海陆支援').length, 0);
});

test('D1 空中支援：攻击模式首次光线命中→对敌额外3伤害、非盾；多段只一次；同回合二次不再；下回合重置', () => {
  const { b } = fight(6031, { form: 'attack' });
  const e = foe(b); b.v.block = 0;
  assert.equal(b.assistId(), 'dash_mothership_assist_attack');
  assert.equal(b.assist.name, 'DASH阿尔法空中支援');
  put(b, ['laser']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(1000 - e.hp, 10, '激光7 + 支援3光线伤害');
  assert.equal(b.v.block, 0, '不是+护盾');
  assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
  let air = airFx(b);
  assert.equal(air.length, 1); assert.equal(air[0].amount, 3); assert.equal(air[0].type, 'light');
  assert.equal(fxOf(b, 'assist', '"id":"dash_mothership_assist_attack"').length, 1);
  // 同回合第二次光线只本体7
  put(b, ['laser']); let hp0 = e.hp; b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(hp0 - e.hp, 7); assert.equal(airFx(b).length, 0); assert.equal(b.v.block, 0);
  // 下回合：两段12×2=24只追加一次3 =>27
  b.beginPlayerTurn(); b.takeFx(); put(b, ['mac2_laser_missile']); hp0 = e.hp; b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(hp0 - e.hp, 27, '两段24+只一次3');
  air = airFx(b); assert.equal(air.length, 1); assert.equal(air[0].amount, 3);
});

test('D2 空中支援：非光线不触发不消耗；未命中不触发不消耗，之后光线命中仍触发', () => {
  const { b } = fight(6032, { form: 'attack' });
  const e = foe(b); b.v.block = 0; b.rng.next = () => 0.999;
  // 火神炮：火力伤害18，无支援、无消耗
  put(b, ['vulcan']); let hp0 = e.hp; b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(hp0 - e.hp, 18); assert.equal(b.kaitoCarrierAssistTurn, -1);
  assert.equal(airFx(b).length, 0); assert.equal(b.v.block, 0);
  // 光线未命中：不触发不消耗
  put(b, ['laser']); b.hitChance = () => 0; b.rng.next = () => 0.5; hp0 = e.hp; b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(e.hp, hp0); assert.equal(b.kaitoCarrierAssistTurn, -1);
  assert.equal(airFx(b).length, 0); assert.equal(b.v.block, 0);
  // 机会仍在：光线命中触发10
  put(b, ['laser']); b.hitChance = () => 1; b.rng.next = () => 0.999; hp0 = e.hp; b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(hp0 - e.hp, 10); assert.equal(airFx(b).length, 1); assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
});

test('D3 目标被本体击杀：不再产生额外3伤害，但共用机会按实现已消耗', () => {
  const { b } = fight(6033, { form: 'attack' });
  const e = foe(b, { hp: 7, maxHp: 1000 }); b.v.block = 0;
  put(b, ['laser']); b.takeFx();
  const r = b.playCard(0, e.uid);
  assert.equal(r.ok, true);
  assert.equal(e.alive, false, '7血被激光7本体击杀');
  assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns, '命中时已占用本回合机会');
  assert.equal(airFx(b).length, 0, '目标已死不产生3点实际伤害fx');
  assert.equal(b.v.block, 0);
  assert.equal(b.phase, 'won', '唯一敌人被击杀后战斗结束；机会标记已写入证实命中即消耗');
});

test('D4 额外伤害带assistBonus不递归：本体仅攻击一次，空中支援fx/damage一次；AG MASER不被光线支援误触', () => {
  const { b } = fight(6034, { form: 'attack', bonds: ['kaito_sean'], advanced: ['kaito_sean'] });
  const e = foe(b); b.v.block = 0; b.rng.next = () => 0.999;
  const hitLog = [];
  const originalHitBonds = b.applyKaitoHitBonds.bind(b);
  b.applyKaitoHitBonds = function (target, opts = {}, attacker = null) {
    hitLog.push({ attack: !!opts.attack, assistBonus: !!opts.assistBonus, bond: !!opts.bond, type: opts.type || null });
    return originalHitBonds(target, opts, attacker);
  };
  put(b, ['laser']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(1000 - e.hp, 10, '激光7 + 一次支援3；不是多次递归');
  assert.equal(airFx(b).length, 1);
  assert.equal(fxOf(b, 'damage', 'A.G. MASER').length, 0, '光线支援不触发MASER（MASER限本体火力攻击）');
  assert.equal(b.kaitoSeanMaserTurn, -1, '额外光线也未消耗MASER回合机会');
  assert.equal(b.kaitoNextAttackBonuses.length, 1, '普通怀特仅外卡使用后产生一条+3待发，不由额外伤害再产生');
  assert.equal(fxOf(b, 'assist', '"id":"dash_mothership_assist_attack"').length, 1);
  assert.equal(hitLog.length, 2, '仅本体命中一次 + 支援3伤害命中一次；支援那次带assistBonus=true被命中钩子开头拒绝，不再递归');
  assert.equal(hitLog[1].assistBonus, true); assert.equal(hitLog[1].type, 'light');
  // 结构证据：所有支援伤害opts.assistBonus=true，实际只有一次；再次用火神炮时MASER正常仅+5一次，无air
  put(b, ['vulcan']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  // 普通待发+3(18+3) + MASER5 =26；air不因火力触发
  assert.equal(airFx(b).length, 0);
  assert.equal(fxOf(b, 'damage', 'A.G. MASER').length, 1);
});

test('D5 两模式共享每回合一次：海陆先用→切攻击后光线无空中支援；空中先用→切回普通后战术/恢复牌均不再给盾；下回合重置', () => {
  // 默认先触发海陆，再切攻击：光线不再有空中3，也不再给盾
  let { b } = fight(6041);
  let e = foe(b); b.v.block = 0; b.rng.next = () => 0.999;
  put(b, ['weakness_scout']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.v.block, 3); assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
  put(b, ['dash_attack_switch']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.dashMothershipForm, 'attack'); assert.equal(b.v.block, 3, '切换本身不再额外给盾');
  put(b, ['laser']); let hp0 = e.hp; b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(hp0 - e.hp, 7, '本回合海陆已用，不触发空中支援');
  assert.equal(airFx(b).length, 0); assert.equal(b.v.block, 3);
  assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
  // 攻击先触发空中，再切回普通：恢复牌与后续战术牌均不触发海陆；下回合才重置
  ({ b } = fight(6042, { form: 'attack' }));
  e = foe(b); b.v.block = 0; b.rng.next = () => 0.999;
  put(b, ['laser']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(1000 - e.hp, 10); assert.equal(b.v.block, 0); assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
  put(b, ['dash_attack_switch']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.dashMothershipForm, 'default');
  assert.equal(b.v.block, 0, '本回合次数已用，恢复普通模式不给3盾');
  put(b, ['weakness_scout']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.v.block, 0, '同回合后续战术也不给');
  assert.equal(fxOf(b, 'assist', 'DASH阿尔法海陆支援').length, 0);
  b.beginPlayerTurn(); b.takeFx();
  put(b, ['weakness_scout']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.v.block, 3, '下回合重置后海陆可用');
  // 下回合再切攻击、光线命中：空中也可用（共享计数已随新回合重置）
  put(b, ['dash_attack_switch']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  // 注意上一张海陆已在同一新回合用掉，这里切攻击后仍应无空中；再下一回合验证空中可重置
  assert.equal(b.kaitoCarrierAssistTurn, b.playerTurns);
  put(b, ['laser']); b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(airFx(b).length, 0);
  b.beginPlayerTurn(); b.takeFx();
  put(b, ['laser']); hp0 = e.hp; b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(hp0 - e.hp, 10, '新回合空中支援重新可用');
  assert.equal(airFx(b).length, 1);
});

test('F 前端静态：母舰默认标签改“普通模式”，dash_bird1仍“默认模式”；codex/upgrade/battle文案已接线', () => {
  const battle = fs.readFileSync(path.join(root, 'js/ui/screens/battle.js'), 'utf8');
  const upgrade = fs.readFileSync(path.join(root, 'js/ui/screens/upgrade.js'), 'utf8');
  const codex = fs.readFileSync(path.join(root, 'js/ui/screens/codex.js'), 'utf8');
  assert.ok(battle.includes("b.dashMothershipForm === 'attack' ? '攻击模式' : '普通模式'"));
  assert.ok(upgrade.includes("mech.altModeName || '攻击模式' : '普通模式'"));
  assert.ok(codex.includes("m.id === 'dash_mothership' ? '普通模式' : '默认模式'"));
  assert.ok(codex.includes('${baseName}卡槽'));
  assert.ok(codex.includes('dashModeDeckSections'));
});
