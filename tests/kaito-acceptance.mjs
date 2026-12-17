// 东马快斗 / DASH 独立验收（QA 自写，不复用 tests/kaito.test.mjs 的断言/夹具）。
// 运行：node tests/kaito-acceptance.mjs
//
// 说明：
//  - ENGINE 段只验证引擎/数据规则本身；
//  - GATE 段是“正常玩法可达性”检查：当前 Kaito 仍 locked、无 ultra 模板、六组羁绊无专属事件。
//    它们与主代理已知口径有关，失败不代表引擎规则写错，但代表“按正常玩法端到端可验收”尚不成立。
//  - 退出码：默认只看 ENGINE（GATE 固定现状失败不阻断回归）；加 --strict-gate 时 GATE 失败也返回 1。
//  - 不写存档、不改数据。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDatabase, ultraFor, ultraByName } from '../js/core/data.js';
import { Run } from '../js/core/run.js';
import { Battle } from '../js/core/battle.js';
import { Rng } from '../js/core/rng.js';
import { protagonistUnlocked, canTrialHost, unlockProtagonist } from '../js/core/meta.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) {
  raw[name] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
}
const db = buildDatabase(raw);
const enc = (id) => db.encounters.find((e) => e.id === id);
const CFG = db.config;
const CARDS = new Map(db.cards);
const BOND_IDS = ['kaito_mizuki', 'kaito_elly', 'kaito_hijikata', 'kaito_sean', 'kaito_kiba', 'kaito_tomioka'];
const MECH_IDS = ['dash_bird3', 'dash_bird2', 'dash_bird1', 'dash_mothership'];

const results = [];
let currentGroup = '';
const STRICT_GATE = process.argv.includes('--strict-gate');
function group(name) {
  currentGroup = name;
}
function check(name, cond, detail = '') {
  results.push({ kind: 'ENGINE', group: currentGroup, name, ok: !!cond, detail: cond ? '' : String(detail ?? '') });
}
function gate(name, cond, detail = '') {
  results.push({ kind: 'GATE', group: 'GATE 正常玩法可达性', name, ok: !!cond, detail: cond ? '' : String(detail ?? '') });
}
const ids = (pile) => pile.map((c) => c.id);
const sorted = (arr) => [...arr].sort();
const sum = (arr) => arr.reduce((n, x) => n + x, 0);

// ---------------- 夹具（独立实现，不 import kaito.test.mjs） ----------------
function newFight(seed, mechId, opts = {}) {
  const run = new Run(db, seed, {
    protagonist: 'toma_kaito',
    mechId,
    passives: opts.passives || [],
    bonds: opts.bonds || [],
    scenarioId: opts.scenarioId || 'glory',
  });
  for (const id of opts.advanced || []) {
    run.budget = 100000;
    if (!run.unlockBondAbility(id)) throw new Error(`测试夹具：无法解锁进阶 ${id}`);
  }
  if (opts.setupRun) opts.setupRun(run);
  const b = new Battle({
    run,
    encounter: opts.encounter || enc(opts.encounterId || 'e1_gorzan'),
    db,
    rng: new Rng(seed * 131 + 7),
  });
  b.start();
  // 确定性：默认全部命中、不暴击、不触发 20% 麻痹（rng 0.5）。
  b.critChanceOf = () => 0;
  b.hitChance = () => 1;
  b.rng.next = () => 0.5;
  return { run, b };
}

function plainFoes(b, patch = {}) {
  for (const e of b.enemies) {
    Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: [], moves: e.moves || [] }, patch);
  }
  return b.enemies[0];
}

function putHand(b, cardIds, opts = {}) {
  b.piles.hand = cardIds.map((id, i) => ({ uid: `qa-hand-${b.uidSeq || 0}-${i}-${Math.random().toString(36).slice(2, 8)}`, id, mode: opts.mode || (b.phase === 'tiga' ? 'tiga' : 'vehicle') }));
  const actor = b.actor;
  actor.energy = opts.energy ?? 99;
  return b;
}

function clearFx(b) {
  b.fx = [];
  b.log = [];
}

const dmgFx = (b, targetUid = null) =>
  b.fx.filter((f) => f.kind === 'damage' && (targetUid == null || f.target === targetUid));
const assistFx = (b, id) => b.fx.filter((f) => f.kind === 'assist' && f.id === id);
const bondFx = (b, name) => b.fx.filter((f) => f.kind === 'bond' && f.name === name);
const sumDamageBySource = (b, source) =>
  sum(dmgFx(b).filter((f) => (f.sources || []).includes(source)).map((f) => f.amount));

// ============================================================
group('A 数据契约：四机 / 八卡 / 六羁绊 / 当前锁定状态');
// ============================================================
{
  const px = CFG.protagonists.find((p) => p.id === 'toma_kaito');
  check('A1 东马快斗存在且为四机路线', !!px && px.ultraman === '麦克斯奥特曼' && px.mechs.length === 4, JSON.stringify({ ultraman: px?.ultraman, mechs: px?.mechs }));
  check('A2 沿用当前阶段：locked=true / enabled=false / 无 ultra 字段 / 无麦克斯模板', px.locked === true && px.enabled === false && !Object.hasOwn(px, 'ultra') && ultraByName(db, '麦克斯奥特曼') === null, JSON.stringify({ locked: px.locked, enabled: px.enabled, ultra: px.ultra, template: ultraByName(db, '麦克斯奥特曼')?.name }));
  check('A3 被动文案齐备（五项）', px.passives.length === 5 && px.passives.every((k) => CFG.passiveInfo?.[k]?.name && CFG.passiveInfo?.[k]?.desc), px.passives.join(','));
  check('A4 立绘存在', fs.existsSync(path.join(root, px.art)), px.art);

  const specs = [
    { id: 'dash_bird3', name: 'DASH飞鸟3号', tier: 1, stats: [135, 3, 5, 3], assist: ['dash_bird3_assist', '莱萨枪电击'], deck: ['vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'dash_broadside_missiles'], special: ['dash_broadside_missiles'] },
    { id: 'dash_bird2', name: 'DASH飞鸟2号', tier: 2, stats: [155, 3, 5, 3], assist: ['dash_bird2_assist', '德林杰枪援护射击'], deck: ['vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'dash_ray_wingblade', 'dash_ray_wingblade'], special: ['dash_ray_wingblade'] },
    { id: 'dash_bird1', name: 'DASH飞鸟1号', tier: 3, stats: [175, 3, 5, 4], assist: ['dash_bird1_assist', 'DASH杜卡迪机车援护突进'], deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'solid_shot', 'missile', 'dash_energy_burst', 'dash_energy_burst', 'dash_melee_switch'], special: ['dash_melee_switch', 'dash_energy_burst', 'dash_cutting_blade'] },
    { id: 'dash_mothership', name: 'DASH母舰', tier: 4, stats: [205, 4, 5, 4], assist: ['dash_mothership_assist', 'DASH阿尔法三栖作战支援'], deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'dash_ragnarok_missile', 'dash_attack_switch'], special: ['dash_attack_switch', 'dash_ragnarok_missile', 'dash_final_laser'] },
  ];
  for (const s of specs) {
    const m = CFG.mechs.find((x) => x.id === s.id);
    const ok =
      m &&
      m.name === s.name &&
      m.tier === s.tier &&
      m.maxHp === s.stats[0] &&
      m.energy === s.stats[1] &&
      m.draw === s.stats[2] &&
      m.fuelBase === s.stats[3] &&
      JSON.stringify(m.deck) === JSON.stringify(s.deck) &&
      JSON.stringify(m.special) === JSON.stringify(s.special) &&
      m.assist?.id === s.assist[0] &&
      m.assist?.name === s.assist[1] &&
      m.deck.length === 10 &&
      m.deck.every((id) => CARDS.has(id)) &&
      !m.fuelTransform;
    check(`A5 ${s.id} 四维/卡组/特殊卡/协战（${s.stats.join('/')}）`, ok, JSON.stringify({ tier: m?.tier, maxHp: m?.maxHp, energy: m?.energy, draw: m?.draw, fuelBase: m?.fuelBase, deck: m?.deck, special: m?.special, assist: m?.assist?.id }));
  }
  const b1 = CFG.mechs.find((m) => m.id === 'dash_bird1');
  const ms = CFG.mechs.find((m) => m.id === 'dash_mothership');
  check('A6 飞鸟1号另一模式协战/模式元数据', b1.assistAlt?.id === 'dash_bird1_assist_melee' && b1.assistAlt?.name === 'DASH杜卡迪机车援护突进' && b1.variants?.[0]?.from === 'dash_energy_burst' && b1.variants?.[0]?.id === 'dash_cutting_blade' && b1.modeSwitchCard === 'dash_melee_switch');
  check('A7 母舰另一模式协战/模式元数据', ms.assistAlt?.id === 'dash_mothership_assist_attack' && ms.assistAlt?.name === 'DASH阿尔法三栖作战支援' && ms.variants?.[0]?.from === 'dash_ragnarok_missile' && ms.variants?.[0]?.id === 'dash_final_laser' && ms.modeSwitchCard === 'dash_attack_switch');

  const cardSpecs = {
    dash_broadside_missiles: { name: '两舷导弹', type: 'attack', cost: 2, dt: 'firepower', effects: [{ type: 'damage', amount: 10, times: 2 }], exhaust: false, once: false },
    dash_ray_wingblade: { name: '切割射线翼刃', type: 'attack', cost: 2, dt: 'physical', effects: [{ type: 'damage', amount: 19 }], exhaust: false, once: false },
    dash_melee_switch: { name: '切换近战模式', type: 'skill', cost: 1, effects: [{ type: 'dash_bird1_switch', form: 'melee' }], exhaust: false, once: false },
    dash_energy_burst: { name: '能量波爆击', type: 'attack', cost: 2, dt: 'light', effects: [{ type: 'damage', amount: 22 }], exhaust: false, once: false },
    dash_cutting_blade: { name: '切割光线翼片', type: 'attack', cost: 2, dt: 'physical', effects: [{ type: 'damage', amount: 22 }], exhaust: false, once: false },
    dash_attack_switch: { name: '切换攻击模式', type: 'skill', cost: 1, effects: [{ type: 'dash_mothership_switch', form: 'attack' }], exhaust: false, once: false },
    dash_ragnarok_missile: { name: '空对空诸神黄昏导弹', type: 'attack', cost: 2, dt: 'firepower', effects: [{ type: 'damage', amount: 16 }], exhaust: false, once: false },
    dash_final_laser: { name: '最终极限激光炮', type: 'attack', cost: 3, dt: 'light', effects: [{ type: 'damage', amount: 32 }], exhaust: true, once: true },
  };
  for (const [id, s] of Object.entries(cardSpecs)) {
    const c = CARDS.get(id);
    const ok =
      c &&
      c.name === s.name &&
      c.type === s.type &&
      c.cost === s.cost &&
      (s.dt === undefined || c.damageType === s.dt) &&
      JSON.stringify(c.effects) === JSON.stringify(s.effects) &&
      !!c.exhaust === s.exhaust &&
      !!c.oncePerBattle === s.once &&
      c.mode === 'vehicle' &&
      typeof c.text === 'string' &&
      c.text.length > 0 &&
      fs.existsSync(path.join(root, c.art || ''));
    check(`A8 ${id} 费用/类型/效果/消耗/限次/卡图`, ok, JSON.stringify({ cost: c?.cost, type: c?.type, dt: c?.damageType, effects: c?.effects, exhaust: c?.exhaust, oncePerBattle: c?.oncePerBattle, art: c?.art }));
  }
  // 八张专属卡恰好这八张（不要求其它系统没有复用同名，只确认专属集完整）
  const dashCards = db.cardList.filter((c) => c.mode === 'vehicle' && (c.id.startsWith('dash_') || c.id.startsWith('kaito_')));
  check('A9 专属卡集合恰为 8 张', dashCards.length === 8 && dashCards.every((c) => cardSpecs[c.id]), ids(dashCards).join(','));

  const bondChecks = [
    ['kaito_mizuki', '每回合首次受到不良状态影响后', '获得 1 层锐视', '麦克斯阶段每回合首次攻击命中拥有强化状态的敌人', '3 点伤害'],
    ['kaito_elly', '每回合首次抽牌后', '手牌中存在技能卡', '每回合首次使用技能卡后', '3 点护盾'],
    ['kaito_hijikata', '每回合首次使用防御卡后', '3 点护盾', '每回合首次使用机体特殊卡后', '下一张攻击卡额外造成 3 点伤害'],
    ['kaito_sean', '每回合首次使用技能卡后', '下一张攻击卡额外造成 3 点伤害', '机体阶段使用特殊攻击卡命中', '5 点伤害'],
    ['kaito_kiba', '每回合首次受到攻击后', '仍有耐久', '每场战斗首次使用防御卡时', '5 点护盾'],
    ['kaito_tomioka', '机体阶段每回合首次使用机体特殊卡后', '3 点护盾', '低于 50%', '10%'],
  ];
  for (const [id, ...phrases] of bondChecks) {
    const bond = db.bonds.get(id);
    const text = `${bond?.desc || ''} ${bond?.abilityDesc || ''}`;
    check(`A10 ${id} 普通+进阶文案存在且含关键限定`, !!bond && bond.protagonist === 'toma_kaito' && bond.abilityName && phrases.every((p) => text.includes(p)), `${bond?.desc} | ${bond?.abilityDesc}`);
  }
  check('A11 六组羁绊齐全且无额外机制字段', BOND_IDS.every((id) => db.bonds.get(id)) && db.bondList.filter((b) => b.protagonist === 'toma_kaito').length === 6);
}

// ============================================================
group('B 飞鸟3号：两舷导弹 + 莱萨枪电击');
// ============================================================
{
  {
    const { b } = newFight(7001, 'dash_bird3');
    const foe = plainFoes(b);
    putHand(b, ['dash_broadside_missiles']);
    clearFx(b);
    const r = b.playCard(0, foe.uid);
    const d = dmgFx(b, foe.uid);
    check('B1 两舷导弹 2 费、10×2 火力、共 20 伤害', r.ok && foe.hp === 980 && d.length === 2 && d.every((f) => f.amount === 10 && f.type === 'firepower'), JSON.stringify({ ok: r.ok, hp: foe.hp, dmg: d.map((f) => [f.amount, f.type]) }));
    check('B2 两舷导弹不附加异常/非消耗', Object.keys(foe.statuses).length === 0 && b.piles.exhaust.length === 0 && b.piles.discard.some((c) => c.id === 'dash_broadside_missiles'), JSON.stringify({ statuses: foe.statuses, exhaust: ids(b.piles.exhaust), discard: ids(b.piles.discard) }));
  }
  {
    const { b } = newFight(7002, 'dash_bird3');
    const foe = plainFoes(b);
    putHand(b, ['dash_broadside_missiles']);
    b.rng.next = () => 0.1; // 20% 判定成功
    clearFx(b);
    b.playCard(0, foe.uid);
    check('B3 莱萨枪：20% 成功→麻痹 1 回合；同一张多段卡只判定一次', foe.statuses.paralyze === 1 && b.kaitoDashBird3AssistUsed === true && assistFx(b, 'dash_bird3_assist').length === 1, JSON.stringify({ paralyze: foe.statuses.paralyze, used: b.kaitoDashBird3AssistUsed, assist: assistFx(b, 'dash_bird3_assist').length }));
    clearFx(b);
    putHand(b, ['laser']);
    b.rng.next = () => 0.1;
    b.playCard(0, foe.uid);
    check('B4 同场第二张攻击命中不再判定/不叠加麻痹', foe.statuses.paralyze === 1 && assistFx(b, 'dash_bird3_assist').length === 0, JSON.stringify({ paralyze: foe.statuses.paralyze, assist: assistFx(b, 'dash_bird3_assist').length }));
    // 麻痹跳过该敌人下一次行动并只持续 1 回合
    clearFx(b);
    const turnCount0 = foe.turnCount;
    b.enemyPhase();
    check('B5 麻痹 1 回合：敌方本次行动被跳过并消耗', foe.turnCount === turnCount0 && !foe.statuses.paralyze, JSON.stringify({ turnCount: foe.turnCount, paralyze: foe.statuses.paralyze }));
  }
  {
    const { b } = newFight(7003, 'dash_bird3');
    const foe = plainFoes(b);
    putHand(b, ['laser']);
    b.rng.next = () => 0.5; // 判定失败
    clearFx(b);
    b.playCard(0, foe.uid);
    check('B6 判定失败也消耗本场首次机会且不麻痹', foe.statuses.paralyze === undefined && b.kaitoDashBird3AssistUsed === true && assistFx(b, 'dash_bird3_assist').length === 1, JSON.stringify({ paralyzed: !!foe.statuses.paralyze, used: b.kaitoDashBird3AssistUsed }));
    clearFx(b);
    putHand(b, ['laser']);
    b.rng.next = () => 0.1;
    b.playCard(0, foe.uid);
    check('B7 判定失败后同场不再补判', foe.statuses.paralyze === undefined && assistFx(b, 'dash_bird3_assist').length === 0, JSON.stringify({ paralyzed: !!foe.statuses.paralyze }));
  }
  {
    const { b } = newFight(7004, 'dash_bird3');
    const foe = plainFoes(b);
    b.hitChance = () => 0; // 首张攻击全 miss
    putHand(b, ['laser']);
    clearFx(b);
    b.playCard(0, foe.uid);
    const afterMiss = { used: b.kaitoDashBird3AssistUsed, dmg: foe.hp };
    b.hitChance = () => 1;
    b.rng.next = () => 0.1;
    putHand(b, ['laser']);
    b.playCard(0, foe.uid);
    check('B8 攻击未命中不消耗本场首次机会（首张 miss，后续命中仍判定）', afterMiss.used === false && afterMiss.dmg === 1000 && foe.statuses.paralyze === 1 && b.kaitoDashBird3AssistUsed === true, JSON.stringify({ afterMiss, paralyze: foe.statuses.paralyze }));
  }
  {
    const { b } = newFight(7005, 'dash_bird3');
    const foe = plainFoes(b);
    putHand(b, ['laser']);
    b.rng.next = () => 0.1;
    clearFx(b);
    b.playCard(0, foe.uid);
    b.beginPlayerTurn();
    // 麻痹在敌方阶段已消耗——这里验证下一场战斗重开一次判定机会
    const next = new Battle({ run: b.run, encounter: enc('e1_gorzan'), db, rng: new Rng(1) });
    next.start();
    next.critChanceOf = () => 0;
    next.hitChance = () => 1;
    next.rng.next = () => 0.1;
    const nf = next.enemies[0];
    Object.assign(nf, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {} });
    next.piles.hand = [{ uid: 'qa-next-bird3', id: 'laser', mode: 'vehicle' }];
    next.v.energy = 99;
    next.playCard(0, nf.uid);
    check('B9 新战斗重置莱萨枪“每场一次”机会', next.kaitoDashBird3AssistUsed === true && nf.statuses.paralyze === 1, JSON.stringify({ used: next.kaitoDashBird3AssistUsed, paralyze: nf.statuses.paralyze }));
  }
}

// ============================================================
group('C 飞鸟2号：切割射线翼刃 + 德林杰枪援护射击');
// ============================================================
{
  {
    const { b } = newFight(7101, 'dash_bird2');
    const foe = plainFoes(b);
    putHand(b, ['dash_ray_wingblade']);
    b.rng.next = () => 0.5;
    clearFx(b);
    b.playCard(0, foe.uid);
    const d = dmgFx(b, foe.uid);
    check('C1 切割射线翼刃 2 费、19 物理、单段、不额外附加状态/增伤、非消耗', d.length === 2 && d[0].amount === 19 && d[0].type === 'physical' && d[0].sources.length === 0 && d[1].amount === 3 && d[1].sources.includes('德林杰枪援护射击') && Object.keys(foe.statuses).length === 0 && b.piles.exhaust.length === 0 && b.piles.discard.some((c) => c.id === 'dash_ray_wingblade'), JSON.stringify({ dmg: d.map((f) => [f.amount, f.type, f.sources]), statuses: foe.statuses, exhaust: ids(b.piles.exhaust) }));
    check('C2 首张攻击命中追加 1 次 3 点火伤（翼刃 19 + 德林杰 3 = 22）', foe.hp === 978 && sumDamageBySource(b, '德林杰枪援护射击') === 3 && dmgFx(b).filter((f) => (f.sources || []).includes('德林杰枪援护射击')).every((f) => f.type === 'firepower') && assistFx(b, 'dash_bird2_assist').length === 1, JSON.stringify({ hp: foe.hp, bySource: sumDamageBySource(b, '德林杰枪援护射击'), assist: assistFx(b, 'dash_bird2_assist').length }));
    clearFx(b);
    putHand(b, ['laser']);
    b.playCard(0, foe.uid);
    check('C3 同回合第二个攻击命中不再追加（仅 7 光线）', foe.hp === 971 && assistFx(b, 'dash_bird2_assist').length === 0, JSON.stringify({ hp: foe.hp, assist: assistFx(b, 'dash_bird2_assist').length }));
    b.beginPlayerTurn();
    clearFx(b);
    putHand(b, ['laser']);
    b.playCard(0, foe.uid);
    check('C4 下回合首次攻击命中重新追加 3 火（7+3）', foe.hp === 961 && assistFx(b, 'dash_bird2_assist').length === 1, JSON.stringify({ hp: foe.hp, assist: assistFx(b, 'dash_bird2_assist').length }));
  }
  {
    const { b } = newFight(7102, 'dash_bird2');
    const foe = plainFoes(b);
    putHand(b, ['vulcan']);
    clearFx(b);
    b.playCard(0, foe.uid);
    const fire = dmgFx(b).filter((f) => (f.sources || []).includes('德林杰枪援护射击'));
    check('C5 多段卡（火神炮 3×6）只追加一次 3 火，不按段数重复', foe.hp === 1000 - 18 - 3 && fire.length === 1 && fire[0].amount === 3 && dmgFx(b, foe.uid).length === 4, JSON.stringify({ hp: foe.hp, dmg: dmgFx(b).map((f) => [f.amount, f.type]), fireCount: fire.length }));
    check('C6 追加伤害不会递归再次触发协战/其他命中效果', b.kaitoDashBird2AssistTurn === b.playerTurns && assistFx(b, 'dash_bird2_assist').length === 1 && b.piles.exhaust.length === 0, JSON.stringify({ marker: b.kaitoDashBird2AssistTurn, turn: b.playerTurns, assist: assistFx(b, 'dash_bird2_assist').length }));
  }
  {
    const { b } = newFight(7103, 'dash_bird2');
    const foe = plainFoes(b);
    b.hitChance = () => 0;
    putHand(b, ['laser']);
    clearFx(b);
    b.playCard(0, foe.uid);
    const afterMiss = { hp: foe.hp, marker: b.kaitoDashBird2AssistTurn };
    b.hitChance = () => 1;
    putHand(b, ['laser']);
    b.playCard(0, foe.uid);
    check('C7 首个攻击全 miss 不消耗本回合首次机会、不追加；后续命中仍追加', afterMiss.hp === 1000 && afterMiss.marker === -1 && foe.hp === 1000 - 7 - 3 && assistFx(b, 'dash_bird2_assist').length === 1, JSON.stringify({ afterMiss, hp: foe.hp }));
  }
}

// ============================================================
group('D 飞鸟1号：默认/近战与模式切换');
// ============================================================
{
  // D1 默认模式：首次物理命中给盾；非物理不触发；每回合一次
  {
    const { b } = newFight(7201, 'dash_bird1');
    const foe = plainFoes(b);
    check('D1 初始默认模式与默认协战', b.dashBird1Form === 'default' && b.assistId() === 'dash_bird1_assist' && b.v.block === 0);
    putHand(b, ['vulcan']); clearFx(b); b.playCard(0, foe.uid); // 3×6 火力
    check('D2 火神炮（火力）命中不给默认协战护盾', b.v.block === 0 && assistFx(b, 'dash_bird1_assist').length === 0, JSON.stringify({ block: b.v.block }));
    putHand(b, ['laser']); b.playCard(0, foe.uid); // 光线
    check('D3 激光炮（光线）命中不给默认协战护盾', b.v.block === 0 && assistFx(b, 'dash_bird1_assist').length === 0, JSON.stringify({ block: b.v.block }));
    putHand(b, ['solid_shot']); clearFx(b); b.playCard(0, foe.uid); // 8 物理
    check('D4 默认模式首次物理命中：+3 护盾，且不改变本体伤害（8）', b.v.block === 3 && assistFx(b, 'dash_bird1_assist').length === 1 && sumDamageBySource(b, 'DASH杜卡迪机车援护突进') === 0, JSON.stringify({ block: b.v.block, assist: assistFx(b, 'dash_bird1_assist').length }));
    const marker = b.kaitoDash1AssistTurn;
    putHand(b, ['solid_shot']); clearFx(b); b.playCard(0, foe.uid);
    check('D5 同回合第二个物理命中不再给盾', b.v.block === 3 && assistFx(b, 'dash_bird1_assist').length === 0 && b.kaitoDash1AssistTurn === marker, JSON.stringify({ block: b.v.block }));
    b.beginPlayerTurn(); clearFx(b);
    putHand(b, ['solid_shot']); b.playCard(0, foe.uid);
    check('D6 下一回合首次物理命中重新给 3 盾（回合开始清空护盾）', b.v.block === 3 && assistFx(b, 'dash_bird1_assist').length === 1, JSON.stringify({ block: b.v.block }));
  }
  // D2 切换：三牌堆替换、资源不动、次数不重置
  {
    const { run, b } = newFight(7202, 'dash_bird1');
    const foe = plainFoes(b);
    // 真实先用掉本回合默认协战，记录 marker/block
    putHand(b, ['solid_shot']); clearFx(b); b.playCard(0, foe.uid);
    const marker = b.kaitoDash1AssistTurn;
    const runDeckBefore = run.deck.length;
    // 准备手牌 / 抽牌堆 / 弃牌堆 / 消耗堆
    b.piles.hand = [
      { uid: 'qa-sw', id: 'dash_melee_switch', mode: 'vehicle' },
      { uid: 'qa-h-eb', id: 'dash_energy_burst', mode: 'vehicle' },
      { uid: 'qa-h-laser', id: 'laser', mode: 'vehicle' },
    ];
    b.piles.draw = [
      { uid: 'qa-d-eb', id: 'dash_energy_burst', mode: 'vehicle' },
      { uid: 'qa-d-laser', id: 'laser', mode: 'vehicle' },
    ];
    b.piles.discard = [
      { uid: 'qa-x-eb', id: 'dash_energy_burst', mode: 'vehicle' },
      { uid: 'qa-x-solid', id: 'solid_shot', mode: 'vehicle' },
    ];
    b.piles.exhaust = [{ uid: 'qa-e-eb', id: 'dash_energy_burst', mode: 'vehicle' }];
    b.v.hp = 100;
    b.v.energy = 2;
    b.fuel = 2;
    b.v.block = 3;
    b.rng.next = () => 0.5;
    clearFx(b);
    const r = b.playCard(0);
    check('D7 切换牌成功打出：模式/协战/run 持久模式同步为近战', r.ok && b.dashBird1Form === 'melee' && b.assistId() === 'dash_bird1_assist_melee' && b.assist.name === 'DASH杜卡迪机车援护突进' && run.dashBird1Form === 'melee' && run.currentAssist?.id === 'dash_bird1_assist_melee', JSON.stringify({ ok: r.ok, form: b.dashBird1Form, assist: b.assistId(), runForm: run.dashBird1Form, runAssist: run.currentAssist?.id }));
    check('D8 切换同步替换手牌/抽牌堆/弃牌堆全部「能量波爆击」为「切割光线翼片」', JSON.stringify(ids(b.piles.hand)) === JSON.stringify(['dash_cutting_blade', 'laser']) && JSON.stringify(ids(b.piles.draw)) === JSON.stringify(['dash_cutting_blade', 'laser']) && JSON.stringify(sorted(ids(b.piles.discard))) === JSON.stringify(sorted(['dash_cutting_blade', 'solid_shot', 'dash_melee_switch'])), JSON.stringify({ hand: ids(b.piles.hand), draw: ids(b.piles.draw), discard: ids(b.piles.discard) }));
    check('D9 不替换消耗堆/不恢复耐久/能量/燃油/护盾（只扣 1 费）', JSON.stringify(ids(b.piles.exhaust)) === JSON.stringify(['dash_energy_burst']) && b.v.hp === 100 && b.v.energy === 1 && b.fuel === 2 && b.v.block === 3 && b.v.maxHp === 175, JSON.stringify({ exhaust: ids(b.piles.exhaust), hp: b.v.hp, energy: b.v.energy, fuel: b.fuel, block: b.v.block }));
    check('D10 切换不重置协战本回合次数，不额外推进回合', b.kaitoDash1AssistTurn === marker && b.playerTurns === marker, JSON.stringify({ marker, turn: b.playerTurns, now: b.kaitoDash1AssistTurn }));
    check('D11 run.deck 同步替换（2 张→切割光线翼片），总数不变、旧卡不残留', run.deck.length === runDeckBefore && run.deck.filter((c) => c.id === 'dash_cutting_blade').length === 2 && !run.deck.some((c) => c.id === 'dash_energy_burst'), JSON.stringify(run.deck.map((c) => c.id)));
    // 同回合已用过协战：切近战后物理命中不再追加
    putHand(b, ['dash_cutting_blade']); b.rng.next = () => 0.5; clearFx(b); b.playCard(0, foe.uid);
    const dmgAfterSwitchSameTurn = sum(dmgFx(b, foe.uid).map((f) => f.amount));
    check('D12 同回合先用过默认协战，切近战后物理命中不追加 3（共用次数）', dmgAfterSwitchSameTurn === 22 && assistFx(b, 'dash_bird1_assist_melee').length === 0, JSON.stringify({ dmg: dmgAfterSwitchSameTurn, assist: assistFx(b, 'dash_bird1_assist_melee').length }));
    // 下一回合近战模式首张物理命中：22+3
    b.beginPlayerTurn(); putHand(b, ['dash_cutting_blade']); b.rng.next = () => 0.5; clearFx(b); b.playCard(0, foe.uid);
    check('D13 下一回合近战首次物理命中：额外 3 物理（22+3=25），不给盾', sum(dmgFx(b, foe.uid).map((f) => f.amount)) === 25 && sumDamageBySource(b, 'DASH杜卡迪机车援护突进') === 3 && b.v.block === 0 && assistFx(b, 'dash_bird1_assist_melee').length === 1, JSON.stringify({ dmg: dmgFx(b).map((f) => [f.amount, f.type, f.sources]), block: b.v.block }));
    // 同回合第二次物理命中不再追加
    putHand(b, ['dash_cutting_blade']); clearFx(b); b.playCard(0, foe.uid);
    check('D14 近战模式同回合第二次物理命中不再追加', sum(dmgFx(b, foe.uid).map((f) => f.amount)) === 22 && assistFx(b, 'dash_bird1_assist_melee').length === 0, JSON.stringify({ dmg: sum(dmgFx(b).map((f) => f.amount)) }));
  }
  // D3 跨战斗 / 存档 / 旧档 / 补给池 / 非恢复
  {
    const { run, b } = newFight(7203, 'dash_bird1');
    plainFoes(b);
    b.v.energy = 9;
    b.piles.hand = [{ uid: 'qa-sw2', id: 'dash_melee_switch', mode: 'vehicle' }];
    b.playCard(0);
    check('D15 切换后补给池只给当前模式卡（含切割、不含能量波）', (() => { const o = run.supplyOptions(run.rng, 999); return o.includes('dash_cutting_blade') && !o.includes('dash_energy_burst'); })(), JSON.stringify(run.supplyOptions(run.rng, 999)));
    // 跨战斗：不恢复 run 耐久；模式/牌堆保持
    run.vehicleHp = 77;
    const next = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(7203) });
    next.start();
    next.critChanceOf = () => 0;
    next.hitChance = () => 1;
    next.rng.next = () => 0.5;
    const allIds = [...next.piles.hand, ...next.piles.draw, ...next.piles.discard, ...next.piles.exhaust].map((c) => c.id);
    check('D16 新战斗保留近战模式/近战协战/替换后牌堆；只从 run.vehicleHp 继承耐久（不白回满）', next.dashBird1Form === 'melee' && next.assistId() === 'dash_bird1_assist_melee' && next.v.hp === 77 && allIds.includes('dash_cutting_blade') && !allIds.includes('dash_energy_burst'), JSON.stringify({ form: next.dashBird1Form, assist: next.assistId(), hp: next.v.hp, allIds }));
    // 新战斗第一回合近战物理命中 → +3 物理
    const nf = plainFoes(next);
    next.piles.hand = [{ uid: 'qa-next-cb', id: 'dash_cutting_blade', mode: 'vehicle' }];
    next.v.energy = 9;
    clearFx(next);
    next.playCard(0, nf.uid);
    check('D17 新战斗第一回合近战物理命中仍追加 3（新模式生效）', nf.hp === 1000 - 25 && sumDamageBySource(next, 'DASH杜卡迪机车援护突进') === 3, JSON.stringify({ hp: nf.hp, dmg: dmgFx(next).map((f) => [f.amount, f.sources]) }));
    // 存档往返
    const restored = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
    check('D18 存档往返保留近战模式、run.deck、当前协战', restored.dashBird1Form === 'melee' && restored.currentAssist?.id === 'dash_bird1_assist_melee' && restored.deck.filter((c) => c.id === 'dash_cutting_blade').length === 2 && !restored.deck.some((c) => c.id === 'dash_energy_burst'), JSON.stringify({ form: restored.dashBird1Form, deck: restored.deck.map((c) => c.id), assist: restored.currentAssist?.id }));
    // 旧档缺字段：按牌堆推断
    const old = JSON.parse(JSON.stringify(run.toJSON()));
    delete old.dashBird1Form;
    delete old.dashMothershipForm;
    const oldRestored = Run.fromJSON(db, old);
    check('D19 旧档缺模式字段：牌堆含「切割光线翼片」时推断为近战并保持同步', oldRestored.dashBird1Form === 'melee' && oldRestored.currentAssist?.id === 'dash_bird1_assist_melee' && oldRestored.deck.filter((c) => c.id === 'dash_cutting_blade').length === 2 && !oldRestored.deck.some((c) => c.id === 'dash_energy_burst'), JSON.stringify({ form: oldRestored.dashBird1Form, deck: oldRestored.deck.map((c) => c.id) }));
  }
  // D4 已处于近战模式仍可打出：不改模式、不重置、不恢复、不重复替换
  {
    const { run, b } = newFight(7204, 'dash_bird1');
    plainFoes(b);
    b.v.energy = 9;
    b.piles.hand = [{ uid: 'qa-sw3', id: 'dash_melee_switch', mode: 'vehicle' }];
    b.playCard(0);
    // 真实打一张物理触发后，再打切换牌
    b.beginPlayerTurn();
    putHand(b, ['solid_shot']); clearFx(b); b.playCard(0, b.enemies[0].uid);
    const marker = b.kaitoDash1AssistTurn;
    b.v.hp = 111; b.fuel = 1; b.v.energy = 5; b.v.block = 4;
    const deckIds = JSON.stringify(run.deck.map((c) => c.id));
    putHand(b, ['dash_melee_switch'], { energy: 5 }); clearFx(b);
    const r = b.playCard(0);
    check('D20 已处于近战模式再次打出切换牌：仍可打出并付 1 费，但不改模式/资源/协战次数/牌堆', r.ok && b.dashBird1Form === 'melee' && b.v.energy === 4 && b.v.hp === 111 && b.fuel === 1 && b.v.block === 4 && b.kaitoDash1AssistTurn === marker && JSON.stringify(run.deck.map((c) => c.id)) === deckIds && b.viewCard({ id: 'dash_melee_switch' }).text.includes('已处于近战模式'), JSON.stringify({ ok: r.ok, energy: b.v.energy, hp: b.v.hp, fuel: b.fuel, block: b.v.block, marker, form: b.dashBird1Form, text: b.viewCard({ id: 'dash_melee_switch' }).text }));
    check('D21 重复切换不新增替换/不产生第二张切割牌', run.deck.filter((c) => c.id === 'dash_cutting_blade').length === 2, JSON.stringify(run.deck.map((c) => c.id)));
  }
}

// ============================================================
group('E 母舰：默认/攻击模式、最终极限激光炮');
// ============================================================
{
  // E1 默认模式技能护盾与回合重置
  {
    const { b } = newFight(7301, 'dash_mothership');
    const foe = plainFoes(b);
    check('E1 初始默认模式与默认协战', b.dashMothershipForm === 'default' && b.assistId() === 'dash_mothership_assist' && b.v.block === 0);
    putHand(b, ['evade']); clearFx(b); b.playCard(0, foe.uid);
    check('E2 默认模式首次技能：防御机动 8 + 母舰 3 = 11 护盾', b.v.block === 11 && assistFx(b, 'dash_mothership_assist').length === 1, JSON.stringify({ block: b.v.block, assist: assistFx(b, 'dash_mothership_assist').length }));
    const marker = b.kaitoCarrierAssistTurn;
    putHand(b, ['evade']); clearFx(b); b.playCard(0, foe.uid);
    check('E3 同回合第二个技能不再给盾（8 + 11 = 19）', b.v.block === 19 && assistFx(b, 'dash_mothership_assist').length === 0 && b.kaitoCarrierAssistTurn === marker, JSON.stringify({ block: b.v.block }));
    b.beginPlayerTurn(); clearFx(b);
    putHand(b, ['laser']); b.playCard(0, foe.uid);
    const afterAttack = { block: b.v.block, assist: assistFx(b, 'dash_mothership_assist').length, marker: b.kaitoCarrierAssistTurn };
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('E4 默认模式非技能（攻击）不触发也不消耗机会；回合开始清盾后首次技能重新触发（8+3=11）', afterAttack.block === 0 && afterAttack.assist === 0 && b.v.block === 11 && assistFx(b, 'dash_mothership_assist').length === 1, JSON.stringify({ afterAttack, block: b.v.block }));
  }
  // E2 切换：替换 + 资源/计数不动
  {
    const { run, b } = newFight(7302, 'dash_mothership');
    const foe = plainFoes(b);
    putHand(b, ['evade']); clearFx(b); b.playCard(0, foe.uid); // 触发默认协战：block 11, marker set
    const marker = b.kaitoCarrierAssistTurn;
    const deckBefore = run.deck.length;
    b.piles.hand = [
      { uid: 'qa-sw', id: 'dash_attack_switch', mode: 'vehicle' },
      { uid: 'qa-h-rag', id: 'dash_ragnarok_missile', mode: 'vehicle' },
      { uid: 'qa-h-laser', id: 'laser', mode: 'vehicle' },
    ];
    b.piles.draw = [
      { uid: 'qa-d-rag', id: 'dash_ragnarok_missile', mode: 'vehicle' },
      { uid: 'qa-d-laser', id: 'laser', mode: 'vehicle' },
    ];
    b.piles.discard = [
      { uid: 'qa-x-rag', id: 'dash_ragnarok_missile', mode: 'vehicle' },
      { uid: 'qa-x-solid', id: 'solid_shot', mode: 'vehicle' },
    ];
    b.piles.exhaust = [{ uid: 'qa-e-rag', id: 'dash_ragnarok_missile', mode: 'vehicle' }];
    b.v.hp = 100; b.v.energy = 2; b.fuel = 2; b.v.block = 11;
    b.rng.next = () => 0.5;
    clearFx(b);
    const r = b.playCard(0);
    check('E5 切换成功：模式/协战/run 持久模式同步为攻击', r.ok && b.dashMothershipForm === 'attack' && b.assistId() === 'dash_mothership_assist_attack' && b.assist.name === 'DASH阿尔法三栖作战支援' && run.dashMothershipForm === 'attack' && run.currentAssist?.id === 'dash_mothership_assist_attack', JSON.stringify({ ok: r.ok, form: b.dashMothershipForm, assist: b.assistId(), runForm: run.dashMothershipForm }));
    check('E6 切换同步替换手牌/抽牌堆/弃牌堆全部「空对空诸神黄昏导弹」为「最终极限激光炮」', JSON.stringify(ids(b.piles.hand)) === JSON.stringify(['dash_final_laser', 'laser']) && JSON.stringify(ids(b.piles.draw)) === JSON.stringify(['dash_final_laser', 'laser']) && JSON.stringify(sorted(ids(b.piles.discard))) === JSON.stringify(sorted(['dash_final_laser', 'solid_shot', 'dash_attack_switch'])), JSON.stringify({ hand: ids(b.piles.hand), draw: ids(b.piles.draw), discard: ids(b.piles.discard) }));
    check('E7 切换不替换消耗堆/不恢复耐久能量燃油护盾（只扣 1 费）', JSON.stringify(ids(b.piles.exhaust)) === JSON.stringify(['dash_ragnarok_missile']) && b.v.hp === 100 && b.v.energy === 1 && b.fuel === 2 && b.v.block === 11 && b.v.maxHp === 205, JSON.stringify({ exhaust: ids(b.piles.exhaust), hp: b.v.hp, energy: b.v.energy, fuel: b.fuel, block: b.v.block }));
    check('E8 切换不重置协战本回合次数、不推进回合', b.kaitoCarrierAssistTurn === marker && b.playerTurns === marker, JSON.stringify({ marker, turn: b.playerTurns, now: b.kaitoCarrierAssistTurn }));
    check('E9 run.deck 同步替换为 1 张最终极限激光炮、无诸神黄昏残留、总数不变', run.deck.length === deckBefore && run.deck.filter((c) => c.id === 'dash_final_laser').length === 1 && !run.deck.some((c) => c.id === 'dash_ragnarok_missile'), JSON.stringify(run.deck.map((c) => c.id)));
    // 同回合已触发默认协战：切攻击后首次光线命中不再给盾（共用次数）
    putHand(b, ['laser']); clearFx(b); b.playCard(0, foe.uid);
    check('E10 攻击模式首次光线命中：因本回合默认协战已用，不再给盾（共用每回合一次）', b.v.block === 11 && assistFx(b, 'dash_mothership_assist_attack').length === 0, JSON.stringify({ block: b.v.block, attackAssist: assistFx(b, 'dash_mothership_assist_attack').length }));
    // 当前已用攻击协战：再打激光 32 + 无盾
    clearFx(b); putHand(b, ['dash_final_laser']); b.rng.next = () => 0.5; b.playCard(0, foe.uid);
    check('E11 最终极限激光炮：3 费 32 光线、消耗、触发一次每场限用登记', sum(dmgFx(b, foe.uid).map((f) => f.amount)) === 32 && dmgFx(b, foe.uid)[0]?.type === 'light' && b.piles.exhaust.some((c) => c.id === 'dash_final_laser') && b.cardsUsedOncePerBattle.has('dash_final_laser'), JSON.stringify({ dmg: dmgFx(b).map((f) => [f.amount, f.type]), exhaust: ids(b.piles.exhaust), used: [...b.cardsUsedOncePerBattle] }));
    // 再次拿到最终炮：不能再打
    putHand(b, ['dash_final_laser']); b.rng.next = () => 0.5; clearFx(b);
    const c = b.canPlay(0);
    const r2 = b.playCard(0, foe.uid);
    check('E12 最终极限激光炮每场限用一次（再次入手 canPlay=false / 无法再结算）', c.ok === false && /每场战斗限用一次/.test(c.reason || '') && r2.ok === false && b.piles.exhaust.filter((x) => x.id === 'dash_final_laser').length === 1, JSON.stringify({ canPlay: c, play: r2, exhaust: ids(b.piles.exhaust) }));
    b.beginPlayerTurn();
    putHand(b, ['dash_final_laser']);
    check('E13 跨回合仍限用一次（下回合仍 canPlay=false）', b.canPlay(0).ok === false && /每场战斗限用一次/.test(b.canPlay(0).reason || ''), JSON.stringify(b.canPlay(0)));
    // 新战斗重置限次、模式与牌堆保留
    const next = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(7302) });
    next.start();
    next.critChanceOf = () => 0; next.hitChance = () => 1; next.rng.next = () => 0.5;
    const allIds = [...next.piles.hand, ...next.piles.draw, ...next.piles.discard, ...next.piles.exhaust].map((c) => c.id);
    check('E14 新战斗保留攻击模式/攻击协战/最终炮牌堆，且每场限次重置', next.dashMothershipForm === 'attack' && next.assistId() === 'dash_mothership_assist_attack' && next.cardsUsedOncePerBattle.size === 0 && allIds.includes('dash_final_laser') && !allIds.includes('dash_ragnarok_missile'), JSON.stringify({ form: next.dashMothershipForm, assist: next.assistId(), used: next.cardsUsedOncePerBattle.size, allIds }));
    plainFoes(next);
    next.piles.hand = [{ uid: 'qa-next-laser', id: 'dash_final_laser', mode: 'vehicle' }];
    next.v.energy = 99;
    const nf = next.enemies[0];
    clearFx(next);
    const nres = next.playCard(0, nf.uid);
    check('E15 新战斗可再次使用一次最终极限激光炮（32 光线）', nres.ok && nf.hp === 968 && next.cardsUsedOncePerBattle.has('dash_final_laser'), JSON.stringify({ ok: nres.ok, hp: nf.hp }));
  }
  // E3 切换作为新回合第一张牌：不触发默认技能协战；随后首次光线命中可触发攻击协战
  {
    const { b } = newFight(7303, 'dash_mothership');
    const foe = plainFoes(b);
    b.v.block = 0;
    putHand(b, ['dash_attack_switch', 'laser']); clearFx(b); b.playCard(0);
    const afterSwitch = { block: b.v.block, form: b.dashMothershipForm, carrier: b.kaitoCarrierAssistTurn };
    b.v.energy = 9;
    b.piles.hand = [{ uid: 'qa-l1', id: 'laser', mode: 'vehicle' }];
    clearFx(b); b.playCard(0, foe.uid);
    check('E16 新回合第一张打切换：结算后为攻击模式→不触发默认技能协战；随后首次光线命中→+3 盾', afterSwitch.block === 0 && afterSwitch.form === 'attack' && afterSwitch.carrier === -1 && b.v.block === 3 && assistFx(b, 'dash_mothership_assist_attack').length === 1, JSON.stringify({ afterSwitch, blockAfterHit: b.v.block, attackAssist: assistFx(b, 'dash_mothership_assist_attack').length }));
    clearFx(b); b.piles.hand = [{ uid: 'qa-l2', id: 'laser', mode: 'vehicle' }]; b.playCard(0, foe.uid);
    check('E17 同回合第二次光线命中不再给盾', b.v.block === 3 && assistFx(b, 'dash_mothership_assist_attack').length === 0, JSON.stringify({ block: b.v.block }));
    b.beginPlayerTurn();
    // 攻击模式：非光线不触发；首次光线触发；下回合重置
    putHand(b, ['vulcan']); clearFx(b); b.playCard(0, foe.uid);
    const blockAfterVulcan = b.v.block;
    putHand(b, ['laser']); clearFx(b); b.playCard(0, foe.uid);
    const blockAfterFirstLight = b.v.block;
    putHand(b, ['laser']); clearFx(b); b.playCard(0, foe.uid);
    check('E18 攻击模式：火神炮（火力）不触发；首个光线命中 +3 盾；第二个光线不再加', blockAfterVulcan === 0 && blockAfterFirstLight === 3 && b.v.block === 3 && assistFx(b, 'dash_mothership_assist_attack').length === 0, JSON.stringify({ blockAfterVulcan, blockAfterFirstLight, blockNow: b.v.block }));
    b.beginPlayerTurn();
    putHand(b, ['laser']); clearFx(b); b.playCard(0, foe.uid);
    check('E19 下回合首次光线命中重新 +3 盾', b.v.block === 3 && assistFx(b, 'dash_mothership_assist_attack').length === 1, JSON.stringify({ block: b.v.block }));
  }
  // E4 攻击模式已触发的共享计数：继续用另一模式效果检验不被重置
  {
    const { b } = newFight(7304, 'dash_mothership');
    const foe = plainFoes(b);
    b.v.block = 0;
    putHand(b, ['dash_attack_switch']); b.playCard(0); // 切攻击，无协战
    putHand(b, ['laser']); clearFx(b); b.v.energy = 9; b.playCard(0, foe.uid); // 攻击协战 +3
    const marker = b.kaitoCarrierAssistTurn;
    putHand(b, ['evade']); b.v.energy = 9; clearFx(b); b.playCard(0, foe.uid); // 攻击模式下技能不触发默认；护盾 +8
    const blockAfterEvade = b.v.block;
    putHand(b, ['laser']); b.v.energy = 9; clearFx(b); b.playCard(0, foe.uid);
    check('E20 攻击模式已触发后：技能牌不得再触发默认协战；随后光线不再加盾（计数未重置）', blockAfterEvade === 11 && b.v.block === 11 && b.kaitoCarrierAssistTurn === marker && assistFx(b, 'dash_mothership_assist_attack').length === 0 && assistFx(b, 'dash_mothership_assist').length === 0, JSON.stringify({ blockAfterEvade, blockNow: b.v.block, marker, now: b.kaitoCarrierAssistTurn }));
  }
  // E5 默认模式诸神黄昏导弹：16 火力、2 费、非消耗、未换前可用；攻击模式下最终炮替换
  {
    const { b } = newFight(7305, 'dash_mothership');
    const foe = plainFoes(b);
    putHand(b, ['dash_ragnarok_missile']); clearFx(b);
    const r = b.playCard(0, foe.uid);
    check('E21 空对空诸神黄昏导弹：2 费 16 火力、非消耗、不附加异常', r.ok && foe.hp === 984 && dmgFx(b, foe.uid).length === 1 && dmgFx(b, foe.uid)[0].type === 'firepower' && b.piles.exhaust.length === 0 && b.piles.discard.some((c) => c.id === 'dash_ragnarok_missile') && Object.keys(foe.statuses).length === 0, JSON.stringify({ hp: foe.hp, dmg: dmgFx(b).map((f) => [f.amount, f.type]), exhaust: ids(b.piles.exhaust) }));
  }
  // E6 已处于攻击模式再打切换牌：仍可打出，付 1 费，不重置/不恢复/不额外替换
  {
    const { run, b } = newFight(7306, 'dash_mothership');
    plainFoes(b);
    b.v.energy = 9;
    b.piles.hand = [{ uid: 'qa-sw3', id: 'dash_attack_switch', mode: 'vehicle' }];
    b.playCard(0);
    b.beginPlayerTurn();
    putHand(b, ['laser']); clearFx(b); b.playCard(0, b.enemies[0].uid); // 触发攻击协战，marker 设置
    const marker = b.kaitoCarrierAssistTurn;
    b.v.hp = 100; b.fuel = 1; b.v.energy = 5; b.v.block = 3;
    const deckIds = JSON.stringify(run.deck.map((c) => c.id));
    putHand(b, ['dash_attack_switch'], { energy: 5 }); clearFx(b);
    const r = b.playCard(0);
    check('E22 已处于攻击模式再次打切换牌：仍付 1 费，但不改模式/资源/协战次数/牌堆', r.ok && b.dashMothershipForm === 'attack' && b.v.energy === 4 && b.v.hp === 100 && b.fuel === 1 && b.v.block === 3 && b.kaitoCarrierAssistTurn === marker && JSON.stringify(run.deck.map((c) => c.id)) === deckIds && b.viewCard({ id: 'dash_attack_switch' }).text.includes('已处于攻击模式'), JSON.stringify({ ok: r.ok, energy: b.v.energy, hp: b.v.hp, fuel: b.fuel, block: b.v.block, marker, form: b.dashMothershipForm }));
    putHand(b, ['laser']); b.v.energy = 9; clearFx(b); b.playCard(0, b.enemies[0].uid);
    check('E23 重复切换不重置本回合攻击协战（后续光线仍不给盾）', b.v.block === 3 && assistFx(b, 'dash_mothership_assist_attack').length === 0, JSON.stringify({ block: b.v.block }));
  }
  // E7 切换后变身：模式/已用限次不被重置；新战斗恢复限次
  {
    const { run, b } = newFight(7307, 'dash_mothership');
    plainFoes(b);
    b.v.energy = 9;
    b.piles.hand = [{ uid: 'qa-sw4', id: 'dash_attack_switch', mode: 'vehicle' }];
    b.playCard(0);
    b.piles.hand = [{ uid: 'qa-fl4', id: 'dash_final_laser', mode: 'vehicle' }];
    b.v.energy = 9;
    b.playCard(0, b.enemies[0].uid);
    b.transform();
    check('E24 变身后模式仍为攻击、本场最终炮已用记录不重置', b.dashMothershipForm === 'attack' && b.assistId() === 'dash_mothership_assist_attack' && b.cardsUsedOncePerBattle.has('dash_final_laser') && run.dashMothershipForm === 'attack', JSON.stringify({ form: b.dashMothershipForm, assist: b.assistId(), used: [...b.cardsUsedOncePerBattle] }));
    const next = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(7307) });
    next.start();
    check('E25 下一场战斗恢复每场限次、仍为攻击模式', next.dashMothershipForm === 'attack' && next.cardsUsedOncePerBattle.size === 0 && next.piles.draw.concat(next.piles.hand).some((c) => c.id === 'dash_final_laser'), JSON.stringify({ form: next.dashMothershipForm, used: next.cardsUsedOncePerBattle.size }));
  }
}

// ============================================================
group('F 六组羁绊：普通①与进阶②逐条');
// ============================================================
{
  // F1 小石川瑞希
  {
    const { b } = newFight(7401, 'dash_bird3', { bonds: ['kaito_mizuki'] });
    plainFoes(b);
    check('F1 小石川① 起始无锐视', b.v.statuses.keen_sight === undefined);
    b.addStatus(b.v, 'strength', 1); // 增益，不是不良状态
    check('F2 小石川① 增益不触发、也不消耗每回合首次', b.v.statuses.keen_sight === undefined && b.kaitoMizukiDebuffTurn === -1, JSON.stringify({ keen: b.v.statuses.keen_sight, mark: b.kaitoMizukiDebuffTurn }));
    b.addStatus(b.v, 'imbalance', 1);
    check('F3 小石川① 每回合首次受到不良状态→1 层锐视', b.v.statuses.keen_sight === 1 && b.kaitoMizukiDebuffTurn === b.playerTurns, JSON.stringify({ keen: b.v.statuses.keen_sight }));
    const count = b.v.statuses.keen_sight;
    b.addStatus(b.v, 'intel', 1);
    check('F4 小石川① 同回合第二个不良状态不再给', b.v.statuses.keen_sight === count, JSON.stringify({ keen: b.v.statuses.keen_sight }));
    b.beginPlayerTurn();
    delete b.v.statuses.keen_sight;
    b.addStatus(b.v, 'weak', 1);
    check('F5 小石川① 下一回合首次不良状态再次给', b.v.statuses.keen_sight === 1, JSON.stringify({ keen: b.v.statuses.keen_sight }));
    // 未解锁进阶时，麦克斯阶段攻击强化敌人不 +3
    b.transform();
    b.tiga.statuses = {};
    const foe = plainFoes(b, { statuses: { strength: 2 } });
    putHand(b, ['t_punch'], { mode: 'tiga' });
    clearFx(b);
    b.playCard(0, foe.uid);
    check('F6 小石川② 未解锁进阶：麦克斯阶段命中强化敌人不额外 +3', foe.hp === 988 && bondFx(b, '你就是麦克斯').length === 0, JSON.stringify({ hp: foe.hp, fx: bondFx(b, '你就是麦克斯').length }));
  }
  {
    const { b } = newFight(7402, 'dash_bird3', { bonds: ['kaito_mizuki'], advanced: ['kaito_mizuki'] });
    const foe = plainFoes(b, { statuses: { strength: 2 } });
    // 机体阶段不触发
    putHand(b, ['vulcan']); clearFx(b); b.playCard(0, foe.uid);
    const vehicleDmg = sum(dmgFx(b, foe.uid).map((f) => f.amount || 0));
    check('F7 小石川② 机体阶段命中强化敌人不触发', vehicleDmg === 18 && bondFx(b, '你就是麦克斯').length === 0, JSON.stringify({ dmg: vehicleDmg, fx: bondFx(b, '你就是麦克斯').length }));
    // 进入麦克斯阶段
    b.transform();
    b.tiga.statuses = {};
    const f2 = plainFoes(b, { statuses: { strength: 2 } });
    putHand(b, ['t_punch'], { mode: 'tiga' }); clearFx(b);
    b.playCard(0, f2.uid);
    check('F8 小石川② 麦克斯阶段首次攻击命中强化敌人：12+3=15（1 次）', f2.hp === 985 && bondFx(b, '你就是麦克斯').length === 1 && b.kaitoMizukiBuffedHitTurn === b.playerTurns, JSON.stringify({ hp: f2.hp, fx: bondFx(b, '你就是麦克斯').length }));
    const before = f2.hp;
    putHand(b, ['t_punch'], { mode: 'tiga' }); clearFx(b); b.playCard(0, f2.uid);
    check('F9 小石川② 同回合第二次命中不再额外', f2.hp === before - 12 && bondFx(b, '你就是麦克斯').length === 0, JSON.stringify({ hpBefore: before, hpAfter: f2.hp }));
    // 多段 + 下回合重置
    b.beginPlayerTurn();
    b.tiga.statuses = {};
    const beforeMulti = f2.hp;
    putHand(b, ['t_slice'], { mode: 'tiga' }); clearFx(b); b.playCard(0, f2.uid);
    check('F10 小石川② 多段卡（6×3）只追加一次 3，下回合重置', f2.hp === beforeMulti - 18 - 3 && bondFx(b, '你就是麦克斯').length === 1, JSON.stringify({ hpBefore: beforeMulti, hpAfter: f2.hp, fx: bondFx(b, '你就是麦克斯').length }));
    // 无强化状态不触发、不消耗机会
    b.beginPlayerTurn();
    b.tiga.statuses = {};
    f2.statuses = {};
    putHand(b, ['t_punch'], { mode: 'tiga' }); clearFx(b); b.playCard(0, f2.uid);
    const afterPlain = { hp: f2.hp, mark: b.kaitoMizukiBuffedHitTurn };
    f2.statuses = { power_block: 5 };
    putHand(b, ['t_punch'], { mode: 'tiga' }); clearFx(b); b.playCard(0, f2.uid);
    check('F11 小石川② 无强化不触发且不消耗机会；power（自动护盾）算强化状态', afterPlain.hp === f2.hp + 12 + 3 || f2.hp === afterPlain.hp - 15, JSON.stringify({ afterPlain, now: f2.hp }));
    check('F12 小石川① 在麦克斯阶段同样触发（无阶段限制）', (() => { b.tiga.statuses = {}; b.addStatus(b.tiga, 'imbalance', 1); return b.tiga.statuses.keen_sight === 1; })(), JSON.stringify(b.tiga.statuses));
  }
  {
    // 普通+进阶同时：无阶段限制的①与限麦克斯阶段的②都生效
    const { b } = newFight(7403, 'dash_bird3', { bonds: ['kaito_mizuki'], advanced: ['kaito_mizuki'] });
    b.transform();
    b.tiga.statuses = {};
    b.addStatus(b.tiga, 'imbalance', 1);
    const keen = b.tiga.statuses.keen_sight;
    const foe = plainFoes(b, { statuses: { strength: 2 } });
    putHand(b, ['t_punch'], { mode: 'tiga' }); clearFx(b); b.playCard(0, foe.uid);
    check('F13 小石川 普通①+进阶②叠加：受不良得锐视 且 命中强化 +3（15）', keen === 1 && foe.hp === 985 && bondFx(b, '你就是麦克斯').length === 1, JSON.stringify({ keen, hp: foe.hp }));
  }
  // F2 艾莉
  {
    const { b } = newFight(7411, 'dash_bird3', {
      bonds: ['kaito_elly'],
      setupRun: (run) => {
        run.deck = Array.from({ length: 10 }, (_, i) => ({ id: i < 9 ? 'evade' : 'solid_shot' }));
      },
    });
    check('F14 艾莉① 起手抽到含技能卡 → 锐视 +1（本回合首次抽牌已检查）', b.v.statuses.keen_sight === 1 && b.kaitoEllyDrawTurn === b.playerTurns, JSON.stringify({ keen: b.v.statuses.keen_sight, mark: b.kaitoEllyDrawTurn }));
    // 无进阶：技能不给额外护盾
    plainFoes(b);
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F15 艾莉② 未解锁进阶：技能牌只结算本体（8 盾，无 +3）', b.v.block === 8, JSON.stringify({ block: b.v.block }));
  }
  {
    const { b } = newFight(7412, 'dash_bird3', {
      bonds: ['kaito_elly'],
      advanced: ['kaito_elly'],
      setupRun: (run) => {
        run.deck = Array.from({ length: 10 }, () => ({ id: 'solid_shot' }));
      },
    });
    // 起手无技能 → 不得锐视；同回合第二次抽到技能也不补判
    check('F16 艾莉① 起手无技能 → 不得锐视，但首次抽牌机会已消耗', b.v.statuses.keen_sight === undefined && b.kaitoEllyDrawTurn === b.playerTurns, JSON.stringify({ keen: b.v.statuses.keen_sight, mark: b.kaitoEllyDrawTurn }));
    b.piles.hand = [];
    b.piles.draw = [{ uid: 'qa-evd1', id: 'evade', mode: 'vehicle' }];
    clearFx(b);
    b.drawCards(1);
    check('F17 艾莉① 首次抽牌无技能后，本回合后续抽到技能也不补判', b.piles.hand.some((c) => c.id === 'evade') && b.v.statuses.keen_sight === undefined && bondFx(b, 'AI分析').length === 0, JSON.stringify({ hand: ids(b.piles.hand), keen: b.v.statuses.keen_sight }));
    // 下回合首次抽牌（含技能）重新判定
    b.piles.hand = [];
    b.piles.draw = [1, 2, 3, 4, 5].map((i) => ({ uid: `qa-nt-${i}`, id: i === 1 ? 'evade' : 'solid_shot', mode: 'vehicle' }));
    b.beginPlayerTurn();
    check('F18 艾莉① 下一回合首次抽牌含技能 → 重新获得锐视', b.v.statuses.keen_sight === 1 && b.kaitoEllyDrawTurn === b.playerTurns, JSON.stringify({ hand: ids(b.piles.hand), keen: b.v.statuses.keen_sight, mark: b.kaitoEllyDrawTurn }));
    // 进阶②：首次技能 +3 盾；同回合第二次不加；非技能不消耗机会；下回合重置
    b.v.block = 0;
    plainFoes(b);
    putHand(b, ['solid_shot']); clearFx(b); b.playCard(0, b.enemies[0].uid);
    check('F19 艾莉② 非技能攻击不触发、不消耗每回合首次', b.v.block === 0 && b.kaitoEllySkillTurn === -1, JSON.stringify({ block: b.v.block, mark: b.kaitoEllySkillTurn }));
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F20 艾莉② 每回合首次技能：8+3=11 护盾', b.v.block === 11 && b.kaitoEllySkillTurn === b.playerTurns && bondFx(b, '你一定可以').length === 1, JSON.stringify({ block: b.v.block, fx: bondFx(b, '你一定可以').length }));
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F21 艾莉② 同回合第二个技能不再加盾（11+8=19）', b.v.block === 19 && bondFx(b, '你一定可以').length === 0, JSON.stringify({ block: b.v.block }));
    b.beginPlayerTurn();
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F22 艾莉② 下一回合首次技能重新 +3（11）', b.v.block === 11 && bondFx(b, '你一定可以').length === 1, JSON.stringify({ block: b.v.block }));
    // 麦克斯阶段不限阶段：合成一张三阶段技能牌
    b.transform();
    b.tiga.statuses = {};
    b.tiga.block = 0;
    putHand(b, ['evade'], { mode: 'tiga' }); clearFx(b); b.playCard(0);
    check('F23 艾莉② 麦克斯阶段同样生效（8+3=11，不额外限阶段）', b.tiga.block === 11 && bondFx(b, '你一定可以').length === 1, JSON.stringify({ block: b.tiga.block, fx: bondFx(b, '你一定可以').length }));
  }
  // F3 土方茂
  {
    const { b } = newFight(7421, 'dash_bird3', { bonds: ['kaito_hijikata'] });
    plainFoes(b);
    // 非防御技能
    putHand(b, ['max_galaxy_charge']); clearFx(b); b.playCard(0);
    check('F24 土方① 非防御技能不触发', b.v.block === 0 && bondFx(b, '令人感动的心意').length === 0, JSON.stringify({ block: b.v.block }));
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F25 土方① 首次防御卡：8+3=11 护盾', b.v.block === 11 && bondFx(b, '令人感动的心意').length === 1 && b.kaitoHijikataDefenseTurn === b.playerTurns, JSON.stringify({ block: b.v.block, fx: bondFx(b, '令人感动的心意').length }));
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F26 土方① 同回合第二次防御不再加（11+8=19）', b.v.block === 19 && bondFx(b, '令人感动的心意').length === 0, JSON.stringify({ block: b.v.block }));
    b.beginPlayerTurn();
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F27 土方① 下一回合重置（8+3=11）', b.v.block === 11 && bondFx(b, '令人感动的心意').length === 1, JSON.stringify({ block: b.v.block }));
    // 无进阶：首次特殊卡不设置下一张攻击加伤
    b.beginPlayerTurn();
    putHand(b, ['dash_broadside_missiles']); b.rng.next = () => 0.5; clearFx(b); b.playCard(0, b.enemies[0].uid);
    check('F28 土方② 未解锁进阶：机体特殊卡不设置下一张攻击 +3', b.kaitoNextAttackBonuses.length === 0, JSON.stringify(b.kaitoNextAttackBonuses));
  }
  {
    const { b } = newFight(7422, 'dash_bird3', { bonds: ['kaito_hijikata'], advanced: ['kaito_hijikata'] });
    const foe = plainFoes(b);
    putHand(b, ['laser']); clearFx(b); b.playCard(0, foe.uid);
    check('F29 土方② 非机体特殊卡（普通攻击）不触发', b.kaitoNextAttackBonuses.length === 0 && foe.hp === 993, JSON.stringify({ bonuses: b.kaitoNextAttackBonuses, hp: foe.hp }));
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    check('F30 土方② 每回合首次机体特殊卡后：下一张攻击卡待结算 +3（不回溯本张）', JSON.stringify(b.kaitoNextAttackBonuses) === JSON.stringify([{ amount: 3, name: '我们自己也要战斗' }]) && foe.hp === 973, JSON.stringify({ bonuses: b.kaitoNextAttackBonuses, hp: foe.hp }));
    // 中间插技能不清除待结算
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F31 待结算 +3 不会被技能牌消耗或清除', b.kaitoNextAttackBonuses.length === 1 && b.v.block === 11, JSON.stringify({ bonuses: b.kaitoNextAttackBonuses, block: b.v.block }));
    putHand(b, ['vulcan']); clearFx(b); b.playCard(0, foe.uid);
    check('F32 下一张多段攻击只额外 +3 一次（18+3=21）并清空待结算', foe.hp === 973 - 21 && bondFx(b, '我们自己也要战斗').length === 1 && sumDamageBySource(b, '我们自己也要战斗') === 3 && b.kaitoNextAttackBonuses.length === 0, JSON.stringify({ hp: foe.hp, dmg: dmgFx(b).map((f) => [f.amount, f.sources]), bonuses: b.kaitoNextAttackBonuses }));
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    check('F33 同回合第二张机体特殊卡不再设置 +3', b.kaitoNextAttackBonuses.length === 0, JSON.stringify(b.kaitoNextAttackBonuses));
    b.beginPlayerTurn();
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    check('F34 下一回合首次机体特殊卡重新设置 +3', b.kaitoNextAttackBonuses.length === 1, JSON.stringify(b.kaitoNextAttackBonuses));
    check('F35 未使用的下一张攻击 +3 不跨回合保留', (() => { b.beginPlayerTurn(); return b.kaitoNextAttackBonuses.length === 0; })(), JSON.stringify(b.kaitoNextAttackBonuses));
  }
  {
    // 机体特殊“技能卡”（切换）也计入土方②
    const { b } = newFight(7423, 'dash_bird1', { bonds: ['kaito_hijikata'], advanced: ['kaito_hijikata'] });
    plainFoes(b);
    putHand(b, ['dash_melee_switch']); clearFx(b); b.playCard(0);
    check('F36 土方②「机体特殊卡」包含切换类特殊技能（设置 +3，并在同回合不重复）', b.kaitoNextAttackBonuses.length === 1 && b.kaitoNextAttackBonuses[0].amount === 3, JSON.stringify(b.kaitoNextAttackBonuses));
  }
  // F4 希恩
  {
    const { b } = newFight(7431, 'dash_bird3', { bonds: ['kaito_sean'] });
    plainFoes(b);
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F37 希恩① 每回合首次技能→下一张攻击 +3', JSON.stringify(b.kaitoNextAttackBonuses) === JSON.stringify([{ amount: 3, name: '天才的灵感' }]) && b.kaitoSeanSkillTurn === b.playerTurns, JSON.stringify(b.kaitoNextAttackBonuses));
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F38 希恩① 同回合第二个技能不再给', b.kaitoNextAttackBonuses.length === 1, JSON.stringify(b.kaitoNextAttackBonuses));
    putHand(b, ['vulcan']); clearFx(b); b.playCard(0, b.enemies[0].uid);
    check('F39 希恩① 下一张多段攻击只额外 +3 一次，之后清空', b.enemies[0].hp === 1000 - 21 && bondFx(b, '天才的灵感').length === 1 && b.kaitoNextAttackBonuses.length === 0, JSON.stringify({ hp: b.enemies[0].hp, fx: bondFx(b, '天才的灵感').length }));
    // 待结算不跨回合
    b.beginPlayerTurn();
    putHand(b, ['evade']); b.playCard(0);
    const pending = b.kaitoNextAttackBonuses.length;
    b.beginPlayerTurn();
    check('F40 希恩① 未使用待结算不跨回合', pending === 1 && b.kaitoNextAttackBonuses.length === 0, JSON.stringify({ pending, after: b.kaitoNextAttackBonuses }));
    // 未解锁进阶：特殊攻击不 +5
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, b.enemies[0].uid);
    const specialDmg = sum(dmgFx(b, b.enemies[0].uid).filter((f) => !(f.sources || []).includes('天才的灵感')).map((f) => f.amount || 0));
    check('F41 希恩② 未解锁进阶：特殊攻击命中不 +5', specialDmg === 20 && bondFx(b, 'A.G. MASER').length === 0, JSON.stringify({ specialDmg }));
  }
  {
    const { b } = newFight(7432, 'dash_bird3', { bonds: ['kaito_sean'], advanced: ['kaito_sean'] });
    const foe = plainFoes(b);
    // 普通攻击不触发 MASER
    putHand(b, ['laser']); clearFx(b); b.playCard(0, foe.uid);
    check('F42 希恩② 非特殊攻击不触发 MASER（仅 7）', foe.hp === 993 && bondFx(b, 'A.G. MASER').length === 0, JSON.stringify({ hp: foe.hp }));
    // 特殊攻击命中：20+5=25（多段只一次）
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    check('F43 希恩② 机体阶段特殊攻击命中：20+5=25，每回合最多一次', foe.hp === 968 && bondFx(b, 'A.G. MASER').length === 1 && sumDamageBySource(b, 'A.G. MASER') === 5 && dmgFx(b).filter((f) => (f.sources || []).includes('A.G. MASER')).length === 1, JSON.stringify({ hp: foe.hp, fx: bondFx(b, 'A.G. MASER').length, dmg: dmgFx(b).map((f) => [f.amount, f.sources]) }));
    // 同回合第二次特殊攻击不加
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    check('F44 希恩② 同回合第二次特殊攻击不再 +5', foe.hp === 948 && bondFx(b, 'A.G. MASER').length === 0, JSON.stringify({ hp: foe.hp }));
    // 第一张特殊攻击 miss：不触发、不消耗每回合机会；后续命中仍触发
    b.beginPlayerTurn();
    b.hitChance = () => 0;
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    const missState = { hp: foe.hp, mark: b.kaitoSeanMaserTurn, turn: b.playerTurns };
    b.hitChance = () => 1;
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    check('F45 希恩② 特殊攻击全 miss 不触发且不消耗机会；后续命中仍 +5（25）', missState.hp === 948 && missState.mark !== missState.turn && foe.hp === 948 - 25 && bondFx(b, 'A.G. MASER').length === 1, JSON.stringify({ missState, hp: foe.hp }));
    // 非特殊攻击先命中不消耗机会，之后特殊攻击仍触发
    b.beginPlayerTurn();
    b.hitChance = () => 1;
    putHand(b, ['vulcan']); clearFx(b); b.playCard(0, foe.uid);
    const afterNormal = { hp: foe.hp, mark: b.kaitoSeanMaserTurn, turn: b.playerTurns };
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    check('F46 希恩② 先普通攻击命中不消耗机会，随后特殊攻击仍 +5', afterNormal.hp === 948 - 25 - 18 && afterNormal.mark !== afterNormal.turn && foe.hp === afterNormal.hp - 25 && bondFx(b, 'A.G. MASER').length === 1, JSON.stringify({ afterNormal, hp: foe.hp }));
    // 特殊技能（切换牌）不触发 MASER；特殊攻击才触发
    b.beginPlayerTurn();
    b.hitChance = () => 1;
    putHand(b, ['dash_attack_switch']); clearFx(b); b.playCard(0);
    const afterSkill = { mark: b.kaitoSeanMaserTurn, hp: foe.hp, turn: b.playerTurns };
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    check('F47 希恩② 机体特殊技能（切换牌）不触发 MASER；但作为技能仍触发希恩①待结算 +3，随后特殊攻击 20+3+5=28', afterSkill.mark !== afterSkill.turn && foe.hp === afterSkill.hp - 28 && bondFx(b, 'A.G. MASER').length === 1 && sumDamageBySource(b, '天才的灵感') === 3, JSON.stringify({ afterSkill, hp: foe.hp, dmg: dmgFx(b).map((f) => [f.amount, f.sources]) }));
  }
  {
    // 麦克斯阶段特殊攻击卡：不触发 MASER（阶段限定）；希恩①仍生效
    const { b } = newFight(7433, 'dash_bird3', { bonds: ['kaito_sean'], advanced: ['kaito_sean'] });
    b.transform();
    b.tiga.statuses = {};
    const foe = plainFoes(b);
    putHand(b, ['evade'], { mode: 'tiga' }); clearFx(b); b.playCard(0);
    check('F48 希恩① 麦克斯阶段仍生效应（不限阶段）', b.kaitoNextAttackBonuses.length === 1, JSON.stringify(b.kaitoNextAttackBonuses));
    b.tiga.energy = 99;
    b.piles.hand = [{ uid: 'qa-tiga-special', id: 'dash_broadside_missiles', mode: 'tiga' }];
    b.critChanceOf = () => 0;
    clearFx(b);
    b.playCard(0, foe.uid);
    check('F49 希恩② 麦克斯阶段即使打出机体特殊攻击卡也不触发 MASER（阶段限定）', foe.hp === 1000 - 20 - 3 && bondFx(b, 'A.G. MASER').length === 0, JSON.stringify({ hp: foe.hp, dmg: dmgFx(b).map((f) => [f.amount, f.sources]) }));
  }
  // F5 木庭
  {
    const { b } = newFight(7441, 'dash_bird3', { bonds: ['kaito_kiba'] });
    const foe = plainFoes(b);
    b.v.hp = 100; b.v.block = 0;
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    check('F50 木庭① 每回合首次受到敌方攻击后仍有耐久→力量 +1', b.v.hp === 90 && b.v.statuses.strength === 1, JSON.stringify({ hp: b.v.hp, str: b.v.statuses.strength }));
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    check('F51 木庭① 同回合第二次受击不再给力量', b.v.statuses.strength === 1, JSON.stringify({ str: b.v.statuses.strength }));
    // 非攻击伤害不触发，不消耗
    b.beginPlayerTurn(); b.v.hp = 100;
    b.dealDamage(b.v, 5, {});
    const afterNonAttack = { hp: b.v.hp, str: b.v.statuses.strength };
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    check('F52 木庭① 非攻击伤害不触发、不消耗机会；随后首次攻击仍给力量', afterNonAttack.hp === 95 && afterNonAttack.str === 1 && b.v.hp === 85 && b.v.statuses.strength === 2, JSON.stringify({ afterNonAttack, hp: b.v.hp, str: b.v.statuses.strength }));
    // 护盾全吸收也算受到攻击
    b.beginPlayerTurn(); b.v.hp = 100; b.v.block = 20;
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    check('F53 木庭① 护盾完全吸收仍算“受到攻击”，给 1 力量', b.v.hp === 100 && b.v.statuses.strength === 3, JSON.stringify({ hp: b.v.hp, block: b.v.block, str: b.v.statuses.strength }));
    // 多段：只给一次
    b.beginPlayerTurn(); b.v.hp = 100; b.v.block = 0;
    for (let i = 0; i < 3; i++) b.dealDamage(b.v, 2, { attack: true, attacker: foe, type: 'physical', multiHit: true });
    check('F54 木庭① 敌方多段攻击只触发一次力量', b.v.hp === 94 && b.v.statuses.strength === 4, JSON.stringify({ hp: b.v.hp, str: b.v.statuses.strength }));
    // 玩家攻击不触发
    b.beginPlayerTurn(); b.v.hp = 100; b.v.block = 0; b.v.statuses = {};
    putHand(b, ['laser']); clearFx(b); b.playCard(0, foe.uid);
    check('F55 木庭① 玩家攻击不触发', b.v.statuses.strength === undefined, JSON.stringify({ str: b.v.statuses.strength }));
    // 致命一击：耐久归零则不给力量
    b.beginPlayerTurn(); b.v.hp = 5; b.v.block = 0;
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    check('F56 木庭① 受到致命攻击后无耐久→不给力量', b.v.hp === 0 && b.v.statuses.strength === undefined, JSON.stringify({ hp: b.v.hp, str: b.v.statuses.strength }));
    // 未进阶：每场首次防御不给 +5
    const f2 = newFight(7442, 'dash_bird3', { bonds: ['kaito_kiba'] }).b;
    plainFoes(f2);
    putHand(f2, ['evade']); clearFx(f2); f2.playCard(0);
    check('F57 木庭② 未解锁进阶：防御卡只给本体 8 盾（无 +5）', f2.v.block === 8, JSON.stringify({ block: f2.v.block }));
  }
  {
    const { b } = newFight(7443, 'dash_bird3', { bonds: ['kaito_kiba'], advanced: ['kaito_kiba'] });
    plainFoes(b);
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F58 木庭② 每场战斗首次防御：8+5=13 护盾', b.v.block === 13 && bondFx(b, '即便人类并不完美').length === 1, JSON.stringify({ block: b.v.block, fx: bondFx(b, '即便人类并不完美').length }));
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F59 木庭② 同回合第二次防御不再 +5（13+8=21）', b.v.block === 21 && bondFx(b, '即便人类并不完美').length === 0, JSON.stringify({ block: b.v.block }));
    b.beginPlayerTurn();
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F60 木庭② 下回合防御不再 +5（仍 8）', b.v.block === 8 && bondFx(b, '即便人类并不完美').length === 0, JSON.stringify({ block: b.v.block }));
    // 变身不重置每场首次
    b.transform();
    b.tiga.block = 0;
    putHand(b, ['evade'], { mode: 'tiga' }); clearFx(b); b.playCard(0);
    check('F61 木庭② 变身不重置“每场首次防御 +5”', b.tiga.block === 8, JSON.stringify({ block: b.tiga.block }));
    // 新战斗重置，且木庭①在麦克斯阶段生效（不限阶段）
    const next = new Battle({ run: b.run, encounter: enc('e1_gorzan'), db, rng: new Rng(7444) });
    next.start(); next.critChanceOf = () => 0; next.hitChance = () => 1; next.rng.next = () => 0.5;
    plainFoes(next);
    next.piles.hand = [{ uid: 'qa-kiba-new', id: 'evade', mode: 'vehicle' }];
    next.v.energy = 99;
    next.playCard(0);
    check('F62 木庭② 新战斗重置每场首次（8+5=13）', next.v.block === 13, JSON.stringify({ block: next.v.block }));
    next.beginPlayerTurn();
    next.transform();
    next.tiga.statuses = {};
    next.tiga.hp = next.tiga.maxHp; next.tiga.block = 0;
    next.dealDamage(next.tiga, 10, { attack: true, attacker: next.enemies[0], type: 'physical' });
    check('F63 木庭① 麦克斯阶段仍生效（首次受击→力量 +1）', next.tiga.statuses.strength === 1 && next.tiga.hp === next.tiga.maxHp - 10, JSON.stringify({ str: next.tiga.statuses.strength, hp: next.tiga.hp }));
  }
  // F6 富冈
  {
    const { b } = newFight(7451, 'dash_bird3', { bonds: ['kaito_tomioka'] });
    const foe = plainFoes(b);
    putHand(b, ['laser']); clearFx(b); b.playCard(0, foe.uid);
    check('F64 富冈① 非机体特殊卡不触发', b.v.block === 0, JSON.stringify({ block: b.v.block }));
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('F65 富冈① 机体特殊卡才触发；非特殊技能不给（仅有本体 8 盾）', b.v.block === 8, JSON.stringify({ block: b.v.block }));
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    check('F66 富冈① 机体阶段每回合首次机体特殊卡：+3 护盾', b.v.block === 11 && bondFx(b, '亲自出击').length === 1, JSON.stringify({ block: b.v.block, fx: bondFx(b, '亲自出击').length }));
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    check('F67 富冈① 同回合第二次特殊卡不再 +3', b.v.block === 11 && bondFx(b, '亲自出击').length === 0, JSON.stringify({ block: b.v.block }));
    b.beginPlayerTurn();
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    check('F68 富冈① 下回合首次特殊卡重新 +3', b.v.block === 3 && bondFx(b, '亲自出击').length === 1, JSON.stringify({ block: b.v.block }));
    // 未进阶：低耐久首次受击不减伤
    b.beginPlayerTurn(); b.v.hp = 50; b.v.block = 0;
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    check('F69 富冈② 未解锁进阶：低耐久受击不减伤（10）', b.v.hp === 40, JSON.stringify({ hp: b.v.hp }));
    // 特殊“技能卡”（切换）算机体特殊卡
    const m = newFight(7452, 'dash_mothership', { bonds: ['kaito_tomioka'] }).b;
    plainFoes(m); m.v.block = 0;
    putHand(m, ['dash_attack_switch']); clearFx(m); m.playCard(0);
    check('F70 富冈① 切换类特殊技能也算机体特殊卡（+3 盾；不触发母舰默认技能协战）', m.v.block === 3 && bondFx(m, '亲自出击').length === 1, JSON.stringify({ block: m.v.block, fx: bondFx(m, '亲自出击').length }));
    // 麦克斯阶段特殊攻击不触发富冈①（阶段限定）
    b.transform(); b.tiga.statuses = {}; b.tiga.block = 0;
    b.tiga.energy = 99;
    b.piles.hand = [{ uid: 'qa-tomi-tiga', id: 'dash_broadside_missiles', mode: 'tiga' }];
    clearFx(b); b.playCard(0, foe.uid);
    check('F71 富冈① 麦克斯阶段即使打出机体特殊卡也不给盾（机体阶段限定）', b.tiga.block === 0 && bondFx(b, '亲自出击').length === 0, JSON.stringify({ block: b.tiga.block, fx: bondFx(b, '亲自出击').length }));
  }
  {
    const { b } = newFight(7453, 'dash_bird3', { bonds: ['kaito_tomioka'], advanced: ['kaito_tomioka'] });
    const foe = plainFoes(b);
    // hp 68/135 不低，不减伤
    b.v.block = 0; b.v.hp = 68;
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    check('F72 富冈② 耐久不低于 50%：不减伤（10），也不消耗本回合减伤机会', b.v.hp === 58 && b.kaitoTomiokaMitigationTurn === -1, JSON.stringify({ hp: b.v.hp, mark: b.kaitoTomiokaMitigationTurn }));
    // 现在 58 < 67.5：下一次受击 10→9
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    check('F73 富冈② 低于 50% 时每回合首次受击伤害 -10%（10→9）', b.v.hp === 49 && b.kaitoTomiokaMitigationTurn === b.playerTurns, JSON.stringify({ hp: b.v.hp }));
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    check('F74 富冈② 同回合后续受击不再减伤（10）', b.v.hp === 39, JSON.stringify({ hp: b.v.hp }));
    b.beginPlayerTurn(); b.v.block = 0; b.v.hp = 60;
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical', multiHit: true });
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical', multiHit: true });
    check('F75 富冈② 下回合重置；多段敌方攻击只第一段减伤（9+10）', b.v.hp === 41, JSON.stringify({ hp: b.v.hp }));
    // 非攻击伤害不消耗减伤
    b.beginPlayerTurn(); b.v.hp = 60; b.v.block = 0;
    b.dealDamage(b.v, 5, {});
    const afterSelf = { hp: b.v.hp, mark: b.kaitoTomiokaMitigationTurn, turn: b.playerTurns };
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    check('F76 富冈② 非攻击伤害不触发/不消耗；随后首次攻击仍 -10%', afterSelf.hp === 55 && afterSelf.mark !== afterSelf.turn && b.v.hp === 46, JSON.stringify({ afterSelf, hp: b.v.hp }));
    // 护盾全吸收：仍消耗本回合减伤机会（伤害先减后挡）
    b.beginPlayerTurn(); b.v.hp = 60; b.v.block = 9;
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    const afterBlocked = { hp: b.v.hp, block: b.v.block, mark: b.kaitoTomiokaMitigationTurn, turn: b.playerTurns };
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    check('F77 富冈② 首击（10→9）被 9 护盾全吸收也消耗减伤机会；同回合第二次 10 不再减', afterBlocked.hp === 60 && afterBlocked.block === 0 && afterBlocked.mark === afterBlocked.turn && b.v.hp === 50, JSON.stringify({ afterBlocked, hp: b.v.hp, block: b.v.block }));
    // 麦克斯阶段仍生效
    b.beginPlayerTurn(); b.transform(); b.tiga.statuses = {}; b.tiga.block = 0;
    b.tiga.hp = Math.floor(b.tiga.maxHp * 0.4);
    const tBefore = b.tiga.hp;
    b.dealDamage(b.tiga, 10, { attack: true, attacker: foe, type: 'physical' });
    check('F78 富冈② 麦克斯阶段同样生效（40% 耐久 10→9）', b.tiga.hp === tBefore - 9, JSON.stringify({ before: tBefore, after: b.tiga.hp }));
  }
}

// ============================================================
group('G 叠加、同事件多项、无递归、阶段覆盖、普通+进阶同时生效');
// ============================================================
{
  // G1 母舰全羁绊（普通+进阶）：防御技能同事件累加、各守次数
  {
    const { b } = newFight(7501, 'dash_mothership', { bonds: BOND_IDS, advanced: BOND_IDS });
    const foe = plainFoes(b);
    b.v.statuses = {}; // 去掉起手艾莉锐视，隔离
    b.v.block = 0;
    putHand(b, ['evade', 'laser']); clearFx(b);
    const r = b.playCard(0, foe.uid);
    const expectedBlock = 8 + 3 /* Elly② */ + 3 /* Hijikata① */ + 5 /* Kiba② */ + 3 /* mothership default */;
    check('G1 防御技能同事件：艾莉②3+土方①3+木庭②5+母舰默认3 与本体 8 正常累加（=22）', r.ok && b.v.block === expectedBlock && b.kaitoNextAttackBonuses.length === 1 && b.kaitoNextAttackBonuses[0].name === '天才的灵感' && b.kaitoEllySkillTurn === b.playerTurns && b.kaitoHijikataDefenseTurn === b.playerTurns && b.kaitoKibaDefenseUsed === true && b.kaitoCarrierAssistTurn === b.playerTurns && b.kaitoTomiokaSpecialTurn === -1, JSON.stringify({ block: b.v.block, expectedBlock, bonuses: b.kaitoNextAttackBonuses, flags: { elly: b.kaitoEllySkillTurn, hijiDef: b.kaitoHijikataDefenseTurn, kibaDef: b.kaitoKibaDefenseUsed, carrier: b.kaitoCarrierAssistTurn, tomi: b.kaitoTomiokaSpecialTurn } }));
    putHand(b, ['laser']); clearFx(b); b.playCard(0, foe.uid);
    check('G2 下一张光线攻击：7+3=10；母舰默认模式不按光线命中给盾，护盾保持 22；额外伤害不递归', foe.hp === 990 && b.v.block === 22 && bondFx(b, '天才的灵感').length === 1 && b.kaitoNextAttackBonuses.length === 0 && assistFx(b, 'dash_mothership_assist_attack').length === 0, JSON.stringify({ hp: foe.hp, block: b.v.block, bonFx: bondFx(b, '天才的灵感').length }));
    // 下回合：切换牌作为首张。艾莉②3 + 富冈①3 = 6；土方②+希恩① 各 3（2 条）；母舰默认不触发；木庭② 已用
    b.beginPlayerTurn(); b.v.block = 0;
    putHand(b, ['dash_attack_switch']); clearFx(b); b.playCard(0);
    check('G3 下回合切换牌首张：艾莉②+富冈①=6 盾；土方②+希恩①各 1 条下一张攻击 +3；默认技能协战不触发', b.v.block === 6 && b.kaitoNextAttackBonuses.length === 2 && b.kaitoNextAttackBonuses.every((x) => x.amount === 3) && b.kaitoCarrierAssistTurn !== b.playerTurns && b.kaitoTomiokaSpecialTurn === b.playerTurns && b.kaitoHijikataSpecialTurn === b.playerTurns && b.kaitoSeanSkillTurn === b.playerTurns, JSON.stringify({ block: b.v.block, bonuses: b.kaitoNextAttackBonuses, carrier: b.kaitoCarrierAssistTurn }));
    // 最终激光炮：32 + 3 + 3 + MASER 5 = 43；攻击模式光线命中 +3 盾；只 MASER 一次
    const foe2 = plainFoes(b);
    putHand(b, ['dash_final_laser']); clearFx(b); b.rng.next = () => 0.5;
    const preview = b.previewCard(0, foe2.uid);
    const r2 = b.playCard(0, foe2.uid);
    check('G4 最终极限激光炮叠加：预览=实际=32+3+3+5=43，且只 1 次 MASER / 1 次额外伤害', preview.ok && preview.normal.total === 43 && r2.ok && foe2.hp === 1000 - 43 && bondFx(b, 'A.G. MASER').length === 1 && sumDamageBySource(b, 'A.G. MASER') === 5 && bondFx(b, '我们自己也要战斗').length === 1 && bondFx(b, '天才的灵感').length === 1 && b.kaitoNextAttackBonuses.length === 0, JSON.stringify({ preview: preview.normal?.total, hp: foe2.hp, maser: bondFx(b, 'A.G. MASER').length, dmg: dmgFx(b).map((f) => [f.amount, f.sources]) }));
    check('G5 最终炮攻击模式光线命中：+3 盾（护盾 6+3=9）；已用次数登记/消耗', b.v.block === 9 && b.cardsUsedOncePerBattle.has('dash_final_laser') && b.piles.exhaust.some((c) => c.id === 'dash_final_laser') && assistFx(b, 'dash_mothership_assist_attack').length === 1, JSON.stringify({ block: b.v.block, used: [...b.cardsUsedOncePerBattle], exhaust: ids(b.piles.exhaust) }));
    check('G6 额外伤害/额外护盾未再次触发 A.G. MASER、协战或下一张攻击加伤（无递归）', bondFx(b, 'A.G. MASER').length === 1 && assistFx(b, 'dash_mothership_assist_attack').length === 1, JSON.stringify({ maser: bondFx(b, 'A.G. MASER').length, attackAssist: assistFx(b, 'dash_mothership_assist_attack').length }));
  }
  // G2 全羁绊普通未进阶：进阶②全部不生效，普通①仍生效
  {
    const { b } = newFight(7502, 'dash_bird3', { bonds: BOND_IDS });
    const foe = plainFoes(b);
    b.v.block = 0;
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    // evade 是技能+防御：艾莉②未进阶→无；土方①+3；木庭②未进阶→无；母舰不适用
    check('G7 仅普通（无进阶）：艾莉②/木庭②不加盾，土方①仍 +3（=11）', b.v.block === 11 && bondFx(b, '你一定可以').length === 0 && bondFx(b, '即便人类并不完美').length === 0 && bondFx(b, '令人感动的心意').length === 1, JSON.stringify({ block: b.v.block }));
    check('G8 仅普通：土方②未进阶不产生额外待结算；希恩①（普通）仍正常产生 1 条 +3', b.kaitoNextAttackBonuses.length === 1 && b.kaitoNextAttackBonuses[0].name === '天才的灵感', JSON.stringify(b.kaitoNextAttackBonuses));
    putHand(b, ['dash_broadside_missiles']); clearFx(b); b.playCard(0, foe.uid);
    check('G9 仅普通：希恩②不触发 MASER、富冈①仍 +3 盾、木庭②已用但不生效（0 额外）', bondFx(b, 'A.G. MASER').length === 0 && b.v.block === 14 && bondFx(b, '亲自出击').length === 1, JSON.stringify({ block: b.v.block, maser: bondFx(b, 'A.G. MASER').length }));
    // 低耐久不减伤
    b.beginPlayerTurn(); b.v.hp = 50; b.v.block = 0;
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    check('G10 仅普通：富冈②未进阶不触发减伤', b.v.hp === 40, JSON.stringify({ hp: b.v.hp }));
  }
  // G3 飞鸟2号全羁绊+进阶：多源增伤在特殊攻击上同时生效、只结算一次
  {
    const { b } = newFight(7503, 'dash_bird2', { bonds: BOND_IDS, advanced: BOND_IDS });
    const foe = plainFoes(b);
    b.v.statuses = {}; b.v.block = 0;
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    // evade：艾莉②3 + 土方①3 + 木庭②5 + 本体8 = 19；希恩① 待结算 3
    check('G11 飞鸟2号全羁绊：防御技能 8+3+3+5=19；希恩①待结算 3；土方②不因防御触发', b.v.block === 19 && b.kaitoNextAttackBonuses.length === 1 && b.kaitoNextAttackBonuses[0].name === '天才的灵感', JSON.stringify({ block: b.v.block, bonuses: b.kaitoNextAttackBonuses }));
    putHand(b, ['dash_ray_wingblade']); clearFx(b); b.playCard(0, foe.uid);
    // 19 本体 + 3 希恩① + 5 MASER + 3 德林杰 = 30；不加土方②（未用特殊卡）
    check('G12 翼刃（特殊攻击）同事件：本体19+希恩①3+MASER5+德林杰3=30；各只一次，不递归；土方②只挂下一张、不回溯本张', foe.hp === 970 && bondFx(b, '天才的灵感').length === 1 && bondFx(b, 'A.G. MASER').length === 1 && assistFx(b, 'dash_bird2_assist').length === 1 && bondFx(b, '我们自己也要战斗').length === 1 && b.kaitoNextAttackBonuses.length === 1 && b.kaitoNextAttackBonuses[0].name === '我们自己也要战斗' && sumDamageBySource(b, '德林杰枪援护射击') === 3 && sumDamageBySource(b, 'A.G. MASER') === 5 && sumDamageBySource(b, '我们自己也要战斗') === 0, JSON.stringify({ hp: foe.hp, dmg: dmgFx(b).map((f) => [f.amount, f.sources]), assists: assistFx(b, 'dash_bird2_assist').length, bonuses: b.kaitoNextAttackBonuses }));
  }
  // G4 待结算 +3 在攻击卡 miss 时仍结算（与既有“下一张攻击卡”类追击口径一致；是否存在设计疑问见报告）
  {
    const { b } = newFight(7504, 'dash_bird3', { bonds: ['kaito_sean'] });
    const foe = plainFoes(b);
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    b.hitChance = () => 0;
    putHand(b, ['laser']); clearFx(b); b.playCard(0, foe.uid);
    check('G13 待结算“下一张攻击卡 +3”在攻击卡全 miss 时仍作为独立伤害结算（3）并被消耗', foe.hp === 997 && bondFx(b, '天才的灵感').length === 1 && b.kaitoNextAttackBonuses.length === 0 && dmgFx(b, foe.uid).length === 1, JSON.stringify({ hp: foe.hp, dmg: dmgFx(b).map((f) => [f.amount, f.sources]) }));
  }
  // G5 阶段覆盖：不限阶段羁绊在麦克斯阶段生效；限机体阶段的不生效（已经逐条覆盖，此处补土方②在麦克斯阶段）
  {
    const { b } = newFight(7505, 'dash_bird3', { bonds: BOND_IDS, advanced: BOND_IDS });
    b.transform();
    b.tiga.statuses = {}; b.tiga.hp = b.tiga.maxHp; b.tiga.block = 0;
    const foe = plainFoes(b);
    // 麦克斯阶段：用一张 Kaito 特殊攻击卡（合成手牌）——希恩②/富冈① 不应触发，但土方②/希恩①不限阶段应触发
    b.tiga.energy = 99;
    b.piles.hand = [{ uid: 'qa-tiga-spec', id: 'dash_broadside_missiles', mode: 'tiga' }];
    b.critChanceOf = () => 0;
    clearFx(b);
    b.playCard(0, foe.uid);
    check('G14 麦克斯阶段：希恩②不触发 MASER、富冈①不给盾；土方②（不限阶段）仍设置 +3 待结算', foe.hp === 980 && bondFx(b, 'A.G. MASER').length === 0 && bondFx(b, '亲自出击').length === 0 && b.tiga.block === 0 && b.kaitoNextAttackBonuses.length === 1 && b.kaitoNextAttackBonuses[0].name === '我们自己也要战斗', JSON.stringify({ hp: foe.hp, block: b.tiga.block, bonuses: b.kaitoNextAttackBonuses, maser: bondFx(b, 'A.G. MASER').length }));
  }
}

// ============================================================
group('H 跨战斗 / 存档 / 每场与每回合状态边界');
// ============================================================
{
  // H1 新战斗重置每场一次（木庭②/Kiba②、Bird3）而保留模式
  {
    const { run, b } = newFight(7601, 'dash_bird1', { bonds: ['kaito_kiba'], advanced: ['kaito_kiba'] });
    plainFoes(b);
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    check('H1 首场首次防御 +5（13）', b.v.block === 13);
    run.vehicleHp = 80;
    const next = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(7601) });
    next.start(); next.critChanceOf = () => 0; next.hitChance = () => 1; next.rng.next = () => 0.5;
    plainFoes(next);
    next.piles.hand = [{ uid: 'qa-h1', id: 'evade', mode: 'vehicle' }]; next.v.energy = 99;
    next.playCard(0);
    check('H2 每场战斗重置「首次防御」；跨战斗耐久不恢复（80 开战）', next.v.hp === 80 && next.v.block === 13, JSON.stringify({ hp: next.v.hp, block: next.v.block }));
  }
  // H2 Bird3 每场一次重置
  {
    const { run } = newFight(7602, 'dash_bird3');
    const next = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(7602) });
    next.start(); next.critChanceOf = () => 0; next.hitChance = () => 1; next.rng.next = () => 0.1;
    const f = next.enemies[0];
    Object.assign(f, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {} });
    next.piles.hand = [{ uid: 'qa-h2', id: 'laser', mode: 'vehicle' }]; next.v.energy = 99;
    next.playCard(0, f.uid);
    check('H3 每场战斗重置莱萨枪机会（新战斗首次命中可再麻痹）', next.kaitoDashBird3AssistUsed === true && f.statuses.paralyze === 1 && next.kaitoDashBird3AssistUsed !== undefined, JSON.stringify({ paralyze: f.statuses.paralyze }));
  }
  // H3 每回合标记各用 playerTurns：同一回合切换形态不清零（跨形态保持一次）
  {
    const { b } = newFight(7603, 'dash_bird3', { bonds: ['kaito_kiba'], advanced: ['kaito_kiba'] });
    const foe = plainFoes(b);
    putHand(b, ['evade']); clearFx(b); b.playCard(0);
    b.v.hp = 100; b.v.block = 0;
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    const str = b.v.statuses.strength;
    b.transform();
    check('H4 变身不重置本场/本回合战斗内标记（力量随状态继承；未设置强制清理）', str === 1 && b.tiga.statuses.strength === 1, JSON.stringify({ str, tigaStr: b.tiga.statuses.strength }));
  }
  // H4 母舰存档往返/旧档推断
  {
    const { run, b } = newFight(7604, 'dash_mothership');
    plainFoes(b);
    b.v.energy = 9;
    b.piles.hand = [{ uid: 'qa-h4', id: 'dash_attack_switch', mode: 'vehicle' }];
    b.playCard(0);
    const saved = JSON.parse(JSON.stringify(run.toJSON()));
    const restored = Run.fromJSON(db, saved);
    check('H5 母舰存档往返：攻击模式/run.deck/当前协战保留', restored.dashMothershipForm === 'attack' && restored.currentAssist?.id === 'dash_mothership_assist_attack' && restored.deck.some((c) => c.id === 'dash_final_laser') && !restored.deck.some((c) => c.id === 'dash_ragnarok_missile'), JSON.stringify({ form: restored.dashMothershipForm, deck: restored.deck.map((c) => c.id) }));
    const old = JSON.parse(JSON.stringify(run.toJSON()));
    delete old.dashMothershipForm; delete old.dashBird1Form;
    const oldR = Run.fromJSON(db, old);
    check('H6 母舰旧档缺字段：按牌堆含最终极限激光炮推断攻击模式', oldR.dashMothershipForm === 'attack' && oldR.currentAssist?.id === 'dash_mothership_assist_attack' && oldR.deck.some((c) => c.id === 'dash_final_laser') && !oldR.deck.some((c) => c.id === 'dash_ragnarok_missile'), JSON.stringify({ form: oldR.dashMothershipForm, deck: oldR.deck.map((c) => c.id) }));
  }
  // H5 模式切换不产生永久成长/额外资源
  {
    const { run, b } = newFight(7605, 'dash_bird1');
    plainFoes(b);
    const before = { maxHp: run.vehicleMaxHp, hp: run.vehicleHp, fuelMax: run.fuelMax, up: JSON.stringify(run.vehicleUp), deck: run.deck.length };
    b.v.energy = 9;
    b.piles.hand = [{ uid: 'qa-h5', id: 'dash_melee_switch', mode: 'vehicle' }];
    b.playCard(0);
    const after = { maxHp: run.vehicleMaxHp, hp: run.vehicleHp, fuelMax: run.fuelMax, up: JSON.stringify(run.vehicleUp), deck: run.deck.length };
    check('H7 切换不产生永久成长/不额外加耐久上限/燃料上限/强化/牌数', JSON.stringify(before) === JSON.stringify(after), JSON.stringify({ before, after }));
  }
}

// ============================================================
group('J 预览 vs 实际');
// ============================================================
{
  // J1 飞鸟2号首次攻击：预览 18+3=21，不消耗机会/不改状态；实际 21
  {
    const { b } = newFight(7701, 'dash_bird2');
    const foe = plainFoes(b);
    putHand(b, ['vulcan']);
    const before = { hp: foe.hp, marker: b.kaitoDashBird2AssistTurn, hand: ids(b.piles.hand) };
    const p = b.previewCard(0, foe.uid);
    const afterPreview = { hp: foe.hp, marker: b.kaitoDashBird2AssistTurn, hand: ids(b.piles.hand) };
    b.playCard(0, foe.uid);
    check('J1 飞鸟2号预览=实际=21（18+3）；预览不修改真实战斗、不消耗协战机会', p.ok && p.normal.total === 21 && before.hp === afterPreview.hp && before.marker === afterPreview.marker && JSON.stringify(before.hand) === JSON.stringify(afterPreview.hand) && foe.hp === 979, JSON.stringify({ preview: p.normal?.total, hp: foe.hp, before, afterPreview }));
  }
  // J2 飞鸟1号近战：预览 22+3=25；不消耗机会
  {
    const { b } = newFight(7702, 'dash_bird1');
    const foe = plainFoes(b);
    b.v.energy = 9;
    b.piles.hand = [{ uid: 'qa-j2-sw', id: 'dash_melee_switch', mode: 'vehicle' }];
    b.playCard(0);
    b.beginPlayerTurn();
    putHand(b, ['dash_cutting_blade']);
    const markerBefore = b.kaitoDash1AssistTurn;
    const p = b.previewCard(0, foe.uid);
    const markerAfter = b.kaitoDash1AssistTurn;
    b.playCard(0, foe.uid);
    check('J2 飞鸟1号近战预览=实际=25（22+3）；预览不消耗近战协战机会', p.ok && p.normal.total === 25 && markerBefore === -1 && markerAfter === -1 && foe.hp === 975 && b.kaitoDash1AssistTurn === b.playerTurns, JSON.stringify({ preview: p.normal?.total, hp: foe.hp, markerBefore, markerAfter }));
  }
  // J3 两条待结算 +3 叠加：母舰首张切换牌（机体特殊技能）同时触发土方②+希恩① → 两张待结算，
  // 预览 vulcan 18+3+3=24；实际 24；预览不消耗待结算。
  {
    const { b } = newFight(7703, 'dash_mothership', { bonds: ['kaito_hijikata', 'kaito_sean'], advanced: ['kaito_hijikata', 'kaito_sean'] });
    putHand(b, ['dash_attack_switch']); b.playCard(0); // 特殊技能：土方② 与 希恩① 各挂 1 条 +3
    const f2 = plainFoes(b);
    putHand(b, ['vulcan']);
    const pendingBefore = JSON.stringify(b.kaitoNextAttackBonuses);
    const p = b.previewCard(0, f2.uid);
    const pendingAfterPreview = JSON.stringify(b.kaitoNextAttackBonuses);
    b.playCard(0, f2.uid);
    check('J3 两条“下一张攻击 +3”叠加：预览=实际=24（18+3+3），预览不消耗待结算', p.ok && p.normal.total === 24 && pendingBefore === pendingAfterPreview && JSON.parse(pendingBefore).length === 2 && f2.hp === 976 && b.kaitoNextAttackBonuses.length === 0, JSON.stringify({ preview: p.normal?.total, hp: f2.hp, pendingBefore, pendingAfterPreview }));
  }
  // J4 飞鸟2号特殊攻击 + MASER + 德林杰：预览 27=实际 27
  {
    const { b } = newFight(7704, 'dash_bird2', { bonds: ['kaito_sean'], advanced: ['kaito_sean'] });
    const foe = plainFoes(b);
    putHand(b, ['dash_ray_wingblade']);
    const p = b.previewCard(0, foe.uid);
    const markerBefore = b.kaitoSeanMaserTurn;
    b.playCard(0, foe.uid);
    check('J4 飞鸟2号特殊攻击预览=实际=27（19+MASER5+德林杰3）；预览不消耗 MASER 次数', p.ok && p.normal.total === 27 && markerBefore === -1 && foe.hp === 973 && bondFx(b, 'A.G. MASER').length === 1, JSON.stringify({ preview: p.normal?.total, hp: foe.hp, markerBefore }));
  }
  // J5 麦克斯阶段小石川②：预览 12+3=15；实际 15；预览不消耗机会
  {
    const { b } = newFight(7705, 'dash_bird3', { bonds: ['kaito_mizuki'], advanced: ['kaito_mizuki'] });
    b.transform();
    b.tiga.statuses = {};
    const foe = plainFoes(b, { statuses: { strength: 1 } });
    putHand(b, ['t_punch'], { mode: 'tiga' });
    const p = b.previewCard(0, foe.uid);
    const markBefore = b.kaitoMizukiBuffedHitTurn;
    b.playCard(0, foe.uid);
    check('J5 麦克斯阶段小石川②预览=实际=15（12+3）；预览不消耗每回合机会', p.ok && p.normal.total === 15 && markBefore === -1 && foe.hp === 985 && bondFx(b, '你就是麦克斯').length === 1, JSON.stringify({ preview: p.normal?.total, hp: foe.hp, markBefore }));
  }
  // J6 预览不消耗每场一次（最终炮）
  {
    const { b } = newFight(7706, 'dash_mothership');
    const foe = plainFoes(b);
    b.v.energy = 9;
    b.piles.hand = [{ uid: 'qa-j6-sw', id: 'dash_attack_switch', mode: 'vehicle' }];
    b.playCard(0);
    b.beginPlayerTurn();
    putHand(b, ['dash_final_laser']);
    clearFx(b);
    const p = b.previewCard(0, foe.uid);
    const afterPreview = { used: [...b.cardsUsedOncePerBattle], exhausted: ids(b.piles.exhaust), hp: foe.hp };
    b.playCard(0, foe.uid);
    check('J6 最终炮预览=32 且不登记每场已用/不消耗/不改血；实际 32（攻击模式首光线另 +3 盾，不计伤害）', p.ok && p.normal.total === 32 && afterPreview.used.length === 0 && afterPreview.exhausted.length === 0 && afterPreview.hp === 1000 && foe.hp === 968 && b.cardsUsedOncePerBattle.has('dash_final_laser') && b.v.block === 3, JSON.stringify({ preview: p.normal?.total, afterPreview, hp: foe.hp, block: b.v.block }));
  }
}

// ============================================================
group('K 已定口径边界（非缺陷，记录在案）');
// ============================================================
{
  // 富冈②：每次伤害结算时检查当前耐久是否 <50%；本回合第一次满足条件的受击段减 10% 并消耗机会。
  // 多段攻击最多仍只触发一次；若首段不满足、首段跨过 50% 线，则可能由同一次攻击的后段触发。
  {
    const { b } = newFight(7801, 'dash_bird3', { bonds: ['kaito_tomioka'], advanced: ['kaito_tomioka'] });
    const foe = plainFoes(b);
    b.v.hp = 70; // 70/135 > 50%（67.5）
    b.v.block = 0;
    const deltas = [];
    for (let i = 0; i < 3; i++) {
      const before = b.v.hp;
      b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical', multiHit: true });
      deltas.push(before - b.v.hp);
    }
    check(
      'K1 富冈②已定口径：多段攻击跨过 50% 线时，仅首个满足 <50% 的受击段减伤一次（10,9,10），同回合后续段不再减',
      JSON.stringify(deltas) === JSON.stringify([10, 9, 10]) && b.v.hp === 41 && b.kaitoTomiokaMitigationTurn === b.playerTurns && b.v.maxHp === 135,
      JSON.stringify({ hp: b.v.hp, maxHp: b.v.maxHp, deltas, mark: b.kaitoTomiokaMitigationTurn, turn: b.playerTurns })
    );
  }
}

// ============================================================
group('GATE 正常玩法可达性（失败=待用户确认的集成缺口，不是引擎断言）');
// ============================================================
{
  const meta = { protagonists: {}, light: 0 };
  const px = CFG.protagonists.find((p) => p.id === 'toma_kaito');
  const ev = raw.events.events;
  const kaitoEvents = ev.filter((e) => e.bond && BOND_IDS.includes(e.bond));
  const randomBondEvents = ev.filter((e) => (e.options || []).some((o) => (o.effects || []).some((x) => x.type === 'add_bond_random')));
  const kaitoRun = new Run(db, 9001, { protagonist: 'toma_kaito', mechId: 'dash_bird3', passives: [], bonds: [] });
  const pool = kaitoRun.eventPool();
  const kaitoEventPool = pool.filter((e) => e.bond && BOND_IDS.includes(e.bond));
  let unlockRes = null;
  try { unlockRes = unlockProtagonist(meta, db, 'toma_kaito', { free: true }); } catch (err) { unlockRes = { ok: false, reason: String(err) }; }
  gate('GATE-1 人间体在正常玩法中可选（已解锁或可解锁）', protagonistUnlocked(meta, db, 'toma_kaito') === true && unlockRes?.ok === true, JSON.stringify({ locked: px.locked, enabled: px.enabled, protagonistUnlocked: protagonistUnlocked(meta, db, 'toma_kaito'), unlock: unlockRes?.reason || unlockRes }));
  const scenarios = db.scenarios || raw.scenarios.scenarios || [];
  gate('GATE-2 任何剧本可免费试用（canTrialHost，需要已实装 ultra 模板）', scenarios.some((s) => canTrialHost(meta, db, s.id, 'toma_kaito')), JSON.stringify(scenarios.map((s) => [s.id, canTrialHost(meta, db, s.id, 'toma_kaito')])));
  const b = new Battle({ run: kaitoRun, encounter: enc('e1_gorzan'), db, rng: new Rng(9002) });
  b.start();
  b.transform();
  const ultra = ultraFor(db, 'toma_kaito');
  gate('GATE-3 变身后使用真正的“麦克斯奥特曼”模板（而非迪迦回退）', ultra?.name === '麦克斯奥特曼' && px.ultra !== undefined, JSON.stringify({ protagonistUltraField: px.ultra, ultraFor: ultra?.name, runUltra: kaitoRun.ultra?.name, tigaName: kaitoRun.tigaName, tigaForm: b.tiga?.form, forms: Object.keys(b.ultraCfg?.forms || {}), hand: ids(b.piles.hand) }));
  gate(`GATE-4 六组羁绊均有专属招募事件（当前 ${kaitoEvents.length}/6）`, kaitoEvents.length === 6, JSON.stringify({ events: kaitoEvents.map((e) => e.id), randomBondEvents: randomBondEvents.map((e) => e.id), kaitoEventPool: kaitoEventPool.map((e) => e.id) }));
  // 说明（不计入 pass/fail）：开局可选数 / 通用随机事件数。
  // 六组羁绊可从开局 bondPool 选择（T1–T4 上限 1/2/2/3）；无专属事件时只能靠通用随机事件「ruins」补足。
  console.log(`[GATE 说明] bondPool=${kaitoRun.bondPool.length}，maxBonds=${kaitoRun.maxBonds}，开局上限 T1–T4=1/2/2/3；通用随机羁绊事件=${JSON.stringify(randomBondEvents.map((e) => e.id))}`);
}

// ============================================================
// 输出
// ============================================================
const engine = results.filter((r) => r.kind === 'ENGINE');
const gates = results.filter((r) => r.kind === 'GATE');
const groupOrder = [...new Set(results.map((r) => r.group))];
for (const g of groupOrder) {
  const rs = results.filter((r) => r.group === g);
  const ok = rs.filter((r) => r.ok).length;
  console.log(`${ok === rs.length ? 'OK  ' : 'FAIL'} [${g}] ${ok}/${rs.length}`);
  for (const r of rs.filter((x) => !x.ok)) console.log(`     ✗ ${r.name}${r.detail ? `\n         ${r.detail}` : ''}`);
}
const ep = engine.filter((r) => r.ok).length;
const gf = gates.filter((r) => !r.ok).length;
console.log('\n================ 汇总 ================');
console.log(`ENGINE：${ep}/${engine.length} 通过，${engine.length - ep} 失败`);
console.log(`GATE    ：${gates.length - gf}/${gates.length} 通过，${gf} 失败（正常玩法可达性/待用户确认项）`);
console.log(`合计    ：${ep + gates.length - gf}/${results.length} 通过，${engine.length - ep + gf} 失败`);
if (engine.some((r) => !r.ok)) {
  console.log('\nENGINE 失败明细：');
  for (const r of engine.filter((x) => !x.ok)) console.log(`- ${r.group} :: ${r.name}\n  ${r.detail}`);
}
if (gf) {
  console.log('\nGATE 失败明细（非引擎规则错误，是当前交付状态与“正常玩法可用”之间的差距）：');
  for (const r of gates.filter((x) => !x.ok)) console.log(`- ${r.name}\n  ${r.detail}`);
}
const blocking = engine.some((r) => !r.ok) || (STRICT_GATE && gf > 0);
console.log(`\n退出码：${blocking ? 1 : 0}（默认仅 ENGINE 失败阻断；GATE 为待确认项${STRICT_GATE ? '，本次 --strict-gate 已将其升为阻断' : '，加 --strict-gate 可升为阻断'}）`);
process.exitCode = blocking ? 1 : 0;
