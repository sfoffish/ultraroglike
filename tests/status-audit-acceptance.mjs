// STATUS-AUDIT-01-QA · 真实 Battle 行为独立验收（不调用 engine 测试 helper）
// 运行：node --test tests/status-audit-acceptance.mjs
// 覆盖 data/config.json statuses 的全部 33 个状态，并重点验本轮修复：
// 敌方炙蚀 tick / 情感到期 / 出牌 fresh / 失衡·弹药·吸血·反击 / 玩家侧旧规则不回归。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDatabase } from '../js/core/data.js';
import { Battle } from '../js/core/battle.js';
import { Run } from '../js/core/run.js';
import { Rng } from '../js/core/rng.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts']) {
  raw[name] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
}
const db = buildDatabase(raw);

function fight(seed = 1, opts = {}) {
  const run = new Run(db, seed, {
    protagonist: opts.protagonist || 'daigo',
    bonds: opts.bonds || [],
    mechId: opts.mechId,
    passives: opts.passives || [],
  });
  const b = new Battle({
    run,
    encounter: db.encounters.find((x) => x.id === (opts.encounterId || 'e1_gorzan')),
    db,
    rng: new Rng(seed * 11 + 5),
  });
  b.start();
  if (!opts.crit) b.critChanceOf = () => 0;
  b.hitChance = () => 1;
  b.rng.next = () => 0.999;
  return { run, b };
}

function foe(b, patch = {}) {
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, spd: 0, tags: [], statuses: {}, alive: true }, patch);
  return e;
}

const covered = new Set();
const results = [];
function probe(id, fn) {
  test(`STATUS ${id} · 真行为探针`, () => {
    fn();
    covered.add(id);
    results.push(id);
  });
}

// ---------- A. 增伤 / 减伤 / 乘区（12） ----------
probe('strength', () => {
  const { b } = fight(901); const e = foe(b); b.v.statuses = {};
  assert.equal(b.vehicleDamage(100, e, 'physical'), 100);
  b.v.statuses.strength = 2; // 独立层数，不走 engine helper
  assert.equal(b.vehicleDamage(100, e, 'physical'), 102, '力量：物理每层 +1');
  assert.equal(b.vehicleDamage(100, e, 'light'), 100, '力量不误加光线');
});

probe('weakness', () => {
  const { b } = fight(902); const e = foe(b); b.v.statuses = { weakness: 3 };
  assert.equal(b.vehicleDamage(100, e, 'physical'), 97, '虚弱：物理每层 -1');
  assert.equal(b.vehicleDamage(100, e, 'firepower'), 100, '虚弱不影响火力');
});

probe('energy', () => {
  const { b } = fight(903); const e = foe(b); b.v.statuses = { energy: 4 };
  assert.equal(b.vehicleDamage(100, e, 'light'), 104, '能源：光线每层 +1');
  assert.equal(b.vehicleDamage(100, e, 'physical'), 100, '能源不误加物理');
});

probe('power_drain', () => {
  const { b } = fight(904); const e = foe(b); b.v.statuses = { power_drain: 3 };
  assert.equal(b.vehicleDamage(100, e, 'light'), 97, '空能：光线每层 -1');
  assert.equal(b.vehicleDamage(100, e, 'firepower'), 100, '空能不误减火力');
});

probe('firepower', () => {
  const { b } = fight(905); const e = foe(b); b.v.statuses = { firepower: 3 };
  assert.equal(b.vehicleDamage(100, e, 'firepower'), 103, '炮火：火力每层 +1');
  assert.equal(b.vehicleDamage(100, e, 'physical'), 100, '炮火不误加物理');
});

probe('out_of_ammo', () => {
  const { b } = fight(906); const e = foe(b); b.v.statuses = { out_of_ammo: 4 };
  assert.equal(b.vehicleDamage(100, e, 'firepower'), 96, '弹尽：火力每层 -1');
  assert.equal(b.vehicleDamage(100, e, 'light'), 100, '弹尽不误减光线');
});

probe('weak', () => {
  const { b } = fight(907); const e = foe(b); b.v.statuses = { weak: 1 };
  assert.equal(b.vehicleDamage(80, e, 'physical'), 60, '干扰：造成伤害 ×0.75');
  assert.equal(b.v.statuses.weak, 1, '直接设置的状态不会凭空消失');
});

probe('vulnerable', () => {
  const { b } = fight(908); const e = foe(b, { statuses: { vulnerable: 1 } });
  assert.equal(b.vehicleDamage(101, e, 'physical'), 151, '装甲破损：受到伤害 +50%（floor）');
});

probe('freeze', () => {
  const { b } = fight(909); const e = foe(b, { hp: 1000, statuses: { freeze: 1 } });
  const hp0 = e.hp;
  b.dealDamage(e, 100, { attack: true, type: 'physical' });
  assert.equal(hp0 - e.hp, 125, '冻结：受到伤害 +25%');
  // 玩家侧能量：基础能量 -1，最低保 1；并消耗 1 层。
  b.v.energyMax = 4; b.v.statuses = { freeze: 1 };
  b.beginPlayerTurn();
  assert.equal(b.v.energy, 3, '冻结：玩家基础能量 -1');
  assert.equal(b.v.statuses.freeze, undefined, '冻结层数消耗');
});

probe('burst', () => {
  const { b } = fight(910); const e = foe(b);
  b.v.statuses = { burst: 2 };
  assert.equal(b.vehicleDamage(33, e, 'firepower'), 66, '爆发：造成伤害翻倍；多层不叠乘');
});

probe('light_sword', () => {
  const { b } = fight(911); const e = foe(b); b.v.statuses = { light_sword: 1 };
  assert.equal(b.vehicleDamage(20, e, 'physical'), 25, '光剑：物理伤害 ×1.25');
  assert.equal(b.vehicleDamage(20, e, 'firepower'), 20, '光剑不误加火力');
});

probe('light', () => {
  const { b } = fight(912); const e = foe(b, { def: 5 });
  b.v.statuses = {};
  assert.equal(b.vehicleDamage(100, e, 'physical'), 70, '基准：DEF5 减伤30%');
  b.addStatus(b.v, 'light', 1);
  assert.equal(b.vehicleDamage(100, e, 'physical'), 100, '光明：攻击无视防御');
  // 实现口径：玩家形态默认isLightAttuned；敌人只有带「光」词条才吃光明无视防御，普通敌人仅持有light不生效。
  const plain = foe(b, { def: 5, tags: [] }); b.addStatus(plain, 'light', 1);
  assert.equal(b.lightPiercesDefense(plain), false, '无光词条的普通敌人不吃light破防（文档未展开的实际口径）');
  const literal = foe(b, { def: 5, tags: ['光'] }); b.addStatus(literal, 'light', 1);
  assert.equal(b.lightPiercesDefense(literal), true, '带光词条的敌人吃light破防');
});

// ---------- B. 护盾 / 资源 / 暴击 / 速度 / 恢复（12） ----------
probe('dexterity', () => {
  const { b } = fight(921); b.v.statuses = {}; b.v.block = 0; b.gainBlock(b.v, 20);
  const base = b.v.block;
  b.v.block = 0; b.v.statuses = { dexterity: 3 }; b.gainBlock(b.v, 20);
  assert.equal(b.v.block, base + 3, '护盾强化：每次获得护盾 +层数');
});

probe('power_block', () => {
  const { b } = fight(922); b.v.statuses = { power_block: 4 }; b.v.block = 0;
  b.beginPlayerTurn();
  assert.equal(b.v.block, 4, '自动护盾：每回合开始获得等层护盾');
});

probe('power_draw', () => {
  const { b } = fight(923); const plain = fight(924).b;
  for (const [x, extra] of [[plain, 0], [b, 3]]) {
    x.v.statuses = extra ? { power_draw: extra } : {};
    x.piles.hand = []; x.piles.discard = [];
    x.piles.draw = Array.from({ length: 30 }, (_, i) => ({ uid: `qdraw${i}`, id: 'evade', mode: 'vehicle' }));
    x.beginPlayerTurn();
  }
  assert.equal(b.piles.hand.length - plain.piles.hand.length, 3, '战术分析：每回合多抽等量张');
});

probe('keen_sight', () => {
  const { b } = fight(925, { crit: true }); b.v.statuses = {};
  const base = b.critChanceOf(b.v);
  b.addStatus(b.v, 'keen_sight', 3);
  assert.equal(b.critChanceOf(b.v) - base, 15, '锐视：每层 +5% 暴击率');
});

probe('crit_up', () => {
  const { b } = fight(926, { crit: true }); b.v.statuses = {};
  const base = b.critChanceOf(b.v);
  b.addStatus(b.v, 'crit_up', 25);
  assert.equal(b.critChanceOf(b.v) - base, 25, '蓄力：暴击率 +数值%');
});

probe('haste', () => {
  const { b } = fight(927); b.v.statuses = {};
  const base = b.playerSpeed(); b.addStatus(b.v, 'haste', 3);
  assert.equal(b.playerSpeed() - base, 3, '加速：速度 +层数');
});

probe('stall', () => {
  const { b } = fight(928); b.v.statuses = {};
  const base = b.playerSpeed(); b.addStatus(b.v, 'stall', 2);
  assert.equal(b.playerSpeed() - base, -2, '凝滞：速度 -层数');
});

probe('imbalance', () => {
  // 机体 playerSpeed
  let { b } = fight(929); b.v.statuses = {};
  const pv = b.playerSpeed(); b.addStatus(b.v, 'imbalance', 2);
  assert.equal(b.playerSpeed(), pv - 1, '失衡：玩家机体速度 -1（层数1或2都只减1）');
  // 奥特曼 actorSpeed
  ({ b } = fight(9291)); b.transform(); b.tiga.statuses = {};
  const ta = b.actorSpeed(); b.addStatus(b.tiga, 'imbalance', 1);
  assert.equal(b.actorSpeed(), ta - 1, '失衡：奥特曼 actorSpeed 也 -1');
  // 敌人 speedOf
  ({ b } = fight(9292)); const e = foe(b, { spd: 5 }); b.v.statuses = {};
  assert.equal(b.speedOf(e), 5); b.addStatus(e, 'imbalance', 1);
  assert.equal(b.speedOf(e), 4, '失衡：敌人速度 -1');
});

probe('ammo', () => {
  let { b } = fight(930); b.v.statuses = { ammo: 1 };
  b.beginPlayerTurn();
  assert.equal(b.v.energy, b.v.energyMax + 1, '弹药充足：机体本回合能量 +1');
  ({ b } = fight(931)); b.transform(); b.tiga.statuses = { ammo: 1 };
  b.beginPlayerTurn();
  assert.equal(b.tiga.energy, b.tiga.energyMax + 1, '弹药充足：奥特曼形态同样 +1 能量');
});

probe('link', () => {
  const { b } = fight(932, { mechId: 'falcon1' }); const e = foe(b);
  b.v.statuses = { link: 1 }; b.v.hp = b.v.maxHp - 25; b.v.block = 0; b.v.energy = 99;
  b.piles.hand = [{ uid: 'qlink', id: 'evade', mode: 'vehicle' }];
  const hp0 = b.v.hp; const heal = Math.max(1, Math.round(b.v.maxHp * 0.005));
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.hp, hp0 + heal, '链接：使用卡牌回复最大耐久0.5%');
});

probe('lifesteal', () => {
  // 玩家实际攻击命中 & 只对 attack 生效
  let { b } = fight(933, { mechId: 'falcon1' }); let e = foe(b, { def: 0, block: 0 });
  b.v.statuses = { lifesteal: 1 }; b.v.hp = b.v.maxHp - 30; b.v.block = 0; b.v.energy = 99;
  b.piles.hand = [{ uid: 'ls1', id: 'laser', mode: 'vehicle' }];
  const hp0 = b.v.hp, ehpBefore = e.hp;
  assert.equal(b.playCard(0, e.uid).ok, true);
  const actual = ehpBefore - e.hp;
  assert.ok(actual > 0);
  assert.equal(b.v.hp, hp0 + Math.max(1, Math.ceil(actual * 0.3)), '玩家攻击吸血 = 实际伤害30%向上取整');
  const hp1 = b.v.hp; const ehp1 = e.hp;
  b.dealDamage(e, 9, { type: 'physical' });
  assert.equal(b.v.hp, hp1, '非 attack 伤害不触发玩家吸血');
  // opts.attacker 缺省时对敌方攻击解析为当前玩家actor（真实攻击来源），所以应正常吸血。
  const resolvedBefore = b.v.hp, eBeforeResolved = e.hp;
  b.dealDamage(e, 9, { attack: true });
  const resolvedLoss = eBeforeResolved - e.hp;
  assert.equal(b.v.hp, resolvedBefore + Math.max(1, Math.ceil(resolvedLoss * 0.3)), '缺省attacker解析为真实玩家actor，attack仍正常吸血');
  // 敌方作为解析得到的攻击者也可吸血；非攻击不吸
  ({ b } = fight(934)); e = foe(b, { hp: 500, maxHp: 1000 });
  e.statuses = { lifesteal: 1 }; b.v.statuses = {}; b.v.hp = b.v.maxHp; b.v.block = 0;
  const ehp0 = e.hp;
  b.dealDamage(b.v, 20, { attack: true, attacker: e, type: 'physical' });
  assert.equal(e.hp, ehp0 + Math.max(1, Math.ceil(20 * 0.3)), '敌方真实 attacker 攻击也按30%回复');
  const ehp2 = e.hp; b.dealDamage(b.v, 10, { attacker: e, type: 'physical' });
  assert.equal(e.hp, ehp2, '敌方非 attack 伤害不吸血');
});

probe('thorns', () => {
  // 玩家反击敌人攻击（50%）+ 敌方阶段末到期
  let { b } = fight(935, { mechId: 'falcon1' }); let e = foe(b);
  b.v.hp = 100; b.v.block = 0; b.v.statuses = { thorns: 1 };
  const eh0 = e.hp;
  b.dealDamage(b.v, 20, { attack: true, attacker: e, type: 'physical' });
  assert.equal(eh0 - e.hp, Math.ceil(20 * 0.5), '玩家反击：反弹本次伤害50%');
  assert.equal(b.v.statuses.thorns, 1, '敌方阶段前反击仍在');
  b.decayCounter();
  assert.equal(b.v.statuses.thorns, undefined, '机体阶段 decayCounter 正常到期');
  // 敌人反击：玩家卡牌攻击敌人本体也触发等量反击
  ({ b } = fight(936, { mechId: 'falcon1' })); e = foe(b, { hp: 500, maxHp: 500, def: 0, block: 0 });
  e.statuses = { thorns: 1 }; b.v.statuses = {}; b.v.hp = 100; b.v.block = 0; b.v.energy = 99;
  b.piles.hand = [{ uid: 'th1', id: 'laser', mode: 'vehicle' }];
  const php0 = b.v.hp, ehp0 = e.hp;
  assert.equal(b.playCard(0, e.uid).ok, true);
  const realDamage = ehp0 - e.hp;
  assert.ok(realDamage > 0);
  assert.equal(php0 - b.v.hp, realDamage, '敌人反击伤害等量于实际伤害');
  // 不递归：双方均有thorns+玩家有lifesteal，一次攻击只反一次，不无限弹
  ({ b } = fight(937, { mechId: 'falcon1' })); e = foe(b, { hp: 500, maxHp: 500, def: 0, block: 0 });
  e.statuses = { thorns: 1 }; b.v.statuses = { thorns: 1, lifesteal: 1 }; b.v.hp = 100; b.v.block = 0; b.v.energy = 99;
  b.piles.hand = [{ uid: 'th2', id: 'laser', mode: 'vehicle' }];
  const hpR = b.v.hp, ehpR = e.hp;
  assert.equal(b.playCard(0, e.uid).ok, true);
  const dealt = ehpR - e.hp, received = hpR - b.v.hp;
  const healed = b.v.hp > hpR - dealt ? b.v.hp - (hpR - dealt) : 0;
  assert.equal(dealt, 7, '只造成一次直接攻击7');
  assert.equal(received + healed, dealt, '敌方只反一次；玩家反击不对反伤再次触发');
  assert.ok(b.v.hp > hpR - dealt, '玩家本场有吸血回血，但未递归触发额外反伤');
});

// ---------- C. 持续伤 / 控制 / 特殊（9） ----------
probe('poison', () => {
  // 用户报障主链路：真实 endTurn，不直接调 tickPoison；每回合2→1→无。
  let { b } = fight(941); let e = foe(b, { hp: 100, maxHp: 100, statuses: { poison: 2 } });
  b.v.statuses = {}; b.v.hp = b.v.maxHp; b.enemyAct = () => {};
  b.endTurn();
  assert.equal(e.hp, 98, '敌方炙蚀2：第1次真实endTurn掉2');
  assert.equal(e.statuses.poison, 1, '炙蚀2→1');
  e.plans = []; e.move = null;
  b.endTurn();
  assert.equal(e.hp, 97, '第2次真实endTurn掉1');
  assert.equal(Object.hasOwn(e.statuses, 'poison'), false, '炙蚀1→消失');
  // 多动敌人也只 tick 一次
  ({ b } = fight(942)); e = foe(b, { hp: 100, maxHp: 100, statuses: { poison: 3 } });
  const qaAtk1 = { id: 'qa_multi_1', name: 'QA连击1', intent: 'attack', damage: 1, times: 1 };
  const qaAtk2 = { id: 'qa_multi_2', name: 'QA连击2', intent: 'attack', damage: 1, times: 1 };
  e.plans = [qaAtk1, qaAtk2]; e.move = qaAtk1; e.actions = 2;
  b.v.statuses = {}; b.enemyAct = () => {};
  b.endTurn();
  assert.equal(e.hp, 97, '两次行动的多动敌人：炙蚀只结算一次3点');
  assert.equal(e.statuses.poison, 2, '多动毒层也只减少1');
  // 毒死最后敌人：立即won，不出手、不算敌方攻击伤害
  ({ b } = fight(943)); e = foe(b, { hp: 2, maxHp: 2, statuses: { poison: 2 } });
  const lethalAtk = { id: 'qa_lethal', name: 'QA致命攻击', intent: 'attack', damage: 999, times: 1 };
  e.plans = [lethalAtk]; e.move = lethalAtk;
  b.v.statuses = { thorns: 1 }; b.v.hp = b.v.maxHp; b.v.block = 0;
  let enemyActs = 0; const realEnemyAct = b.enemyAct.bind(b);
  b.enemyAct = (x) => { enemyActs += 1; return realEnemyAct(x); };
  const hpBefore = b.v.hp;
  b.endTurn();
  assert.equal(e.alive, false, '炙蚀击杀敌人');
  assert.equal(b.phase, 'won', '毒死最后敌人→won');
  assert.equal(b.v.hp, hpBefore, '炙蚀击杀不能算敌方攻击伤害玩家');
  assert.equal(enemyActs, 0, '毒死后敌人不出手');
  assert.equal(b.fx.some((x) => x.kind === 'enemy_move'), false, '无敌方招式执行');
  assert.equal(b.v.statuses.thorns, 1, '反击未被不存在的攻击消耗');
  // 玩家侧仍每回合开始tick
  ({ b } = fight(944)); b.enemyAct = () => {}; b.v.hp = 100; b.v.statuses = { poison: 2 };
  b.endTurn();
  assert.equal(b.v.hp, 98, '玩家侧炙蚀2仍掉2');
  assert.equal(b.v.statuses.poison, 1, '玩家侧炙蚀2→1');
});

probe('intel', () => {
  const { b } = fight(945); const e = foe(b, { statuses: { intel: 2 } });
  b.enemyAct = () => {};
  b.endTurn();
  assert.equal(e.statuses.intel, 1, '情报透明：真实endTurn后2→1');
  b.endTurn();
  assert.equal(Object.hasOwn(e.statuses, 'intel'), false, '第2次真实endTurn到期消失');
});

probe('radiance', () => {
  const { b } = fight(946); b.v.statuses = {};
  b.addStatus(b.v, 'radiance', 1);
  b.addStatus(b.v, 'strength', 3);
  assert.equal(Object.hasOwn(b.v.statuses, 'strength'), false, '光芒：无法获得力量');
  // 已有力量不会被光芒抹掉（仅阻止获得）
  b.v.statuses = { strength: 2 }; b.addStatus(b.v, 'radiance', 1);
  b.addStatus(b.v, 'strength', 1);
  assert.equal(b.v.statuses.strength, 2, '已有力量保留，新的力量被拦截');
});

function enemySimpleTurn(seed, statusKey) {
  const { b } = fight(seed); const e = foe(b);
  const atk = { id: `qa_${statusKey}_atk`, name: 'QA攻击', intent: 'attack', damage: 7, times: 1 };
  e.statuses = { [statusKey]: 1 }; e.plans = [atk]; e.move = atk;
  b.v.statuses = {}; b.v.block = 0; b.v.hp = b.v.maxHp;
  return { b, e, atk };
}

probe('paralyze', () => {
  const { b, e } = enemySimpleTurn(947, 'paralyze'); const hp0 = b.v.hp;
  b.enemyPhase();
  assert.equal(b.v.hp, hp0, '麻痹：跳过行动');
  assert.equal(Object.hasOwn(e.statuses, 'paralyze'), false, '麻痹消耗1层');
  assert.ok(b.fx.some((x) => x.kind === 'skip' && x.target === e.uid && x.status === 'paralyze'));
});

probe('petrify', () => {
  const { b, e } = enemySimpleTurn(948, 'petrify'); const hp0 = b.v.hp;
  b.enemyPhase();
  assert.equal(b.v.hp, hp0, '石化：敌人跳过行动');
  assert.equal(Object.hasOwn(e.statuses, 'petrify'), false, '石化消耗1层');
  assert.ok(b.fx.some((x) => x.kind === 'skip' && x.target === e.uid && x.status === 'petrify'));
});

probe('stun', () => {
  const { b, e } = fight(949); const e0 = foe(b);
  const a1 = { id: 'qa_stun_a1', name: 'QA眩晕连击1', intent: 'attack', damage: 3, times: 1 };
  const a2 = { id: 'qa_stun_a2', name: 'QA眩晕连击2', intent: 'attack', damage: 3, times: 1 };
  Object.assign(e0, { statuses: { stun: 1 }, plans: [a1, a2], move: a1 });
  let acts = 0; b.enemyAct = () => { acts += 1; };
  b.v.statuses = {}; b.enemyPhase();
  assert.equal(acts, 1, '眩晕：多动敌人本回合只行动1次');
  assert.equal(Object.hasOwn(e0.statuses, 'stun'), false, '眩晕消耗');
  // 单动敌人则完全跳过
  const { b: b2 } = fight(950); const e2 = foe(b2, { statuses: { stun: 1 }, plans: [a1], move: a1 });
  let acts2 = 0; b2.enemyAct = () => { acts2 += 1; }; b2.v.statuses = {}; b2.enemyPhase();
  assert.equal(acts2, 0, '单动眩晕：整个回合跳过');
  assert.equal(Object.hasOwn(e2.statuses, 'stun'), false);
});

probe('weathering', () => {
  let { b } = fight(951); let e = foe(b, { hp: 100, maxHp: 100, statuses: { poison: 3, weathering: 1 } });
  b.v.statuses = {}; b.enemyAct = () => {};
  b.endTurn();
  assert.equal(e.hp, 94, '风化：炙蚀3变6（翻倍）');
  assert.equal(e.statuses.poison, 2, '炙蚀减1层');
  assert.equal(Object.hasOwn(e.statuses, 'weathering'), false, '风化在敌方回合结束-1到期');
  e.plans = []; e.move = null;
  b.endTurn();
  assert.equal(e.hp, 92, '风化消失后下一回合炙蚀2只掉2');
});

probe('ally', () => {
  const { b } = fight(952, { encounterId: 'e1_gorzan_melba' });
  assert.ok(b.enemies.length >= 2, '同战需要至少2个敌人');
  const [a1, a2] = b.enemies;
  Object.assign(a1, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: { ally: 1 } });
  Object.assign(a2, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  const atk = { id: 'qa_ally_atk', name: 'QA同战攻击', intent: 'attack', damage: 9, times: 1 };
  a1.move = atk; b.v.statuses = {}; b.v.hp = b.v.maxHp; b.v.block = 0;
  const php0 = b.v.hp, ahp0 = a2.hp;
  b.enemyAct(a1);
  assert.equal(b.v.hp, php0, '同战：矛头转向同伴，不打玩家');
  assert.ok(a2.hp < ahp0, '同战：同伴受到攻击伤害');
});

probe('ultimate_ray_charge', () => {
  const { b } = fight(953); b.v.statuses = { ultimate_ray_charge: 2 };
  const base = b.run.tigaTurns;
  b.transform();
  assert.equal(b.tiga.turnsLeft, base + 2, '光能：每层使奥特曼持续回合+1');
  assert.equal(Object.hasOwn(b.tiga.statuses, 'ultimate_ray_charge'), false, '光能：变身时清除不继承');
});

// ---------- D. 本轮专项修复：fresh / 对照（不是仅33项之和的表面数据检查） ----------
test('FIX fresh · 真 endTurn：出牌获得的炮火/力量/能源/加速/暴击/爆发/自干扰当回合不衰减，下次正常衰减', () => {
  const cases = [
    { id: 'fire_tune', key: 'firepower', amount: 4, next: 3, mode: 'vehicle' },
    { id: 'phys_train', key: 'strength', amount: 4, next: 3, mode: 'vehicle' },
    { id: 'param_tune', key: 'energy', amount: 4, next: 3, mode: 'vehicle' },
    { id: 'phantom_flight', key: 'haste', amount: 3, next: 2, mode: 'vehicle' },
    { id: 'hawk_high_laser', key: 'crit_up', amount: 15, next: 5, mode: 'vehicle' },
    { id: 's_strium_beam', key: 'burst', amount: 1, next: undefined, mode: 'tiga' },
    { id: 'delac_cannon', key: 'weak', amount: 1, next: undefined, mode: 'vehicle' },
  ];
  for (const c of cases) {
    const { b } = fight(961 + cases.indexOf(c), { mechId: 'falcon1' });
    const e = foe(b, { hp: 1000, maxHp: 1000, def: 0, block: 0 });
    b.enemyAct = () => {};
    if (c.mode === 'tiga') { b.transform(); b.tiga.statuses = {}; b.tiga.energy = 99; }
    else { b.v.statuses = {}; b.v.energy = 99; }
    b.piles.hand = [{ uid: `fresh_${c.id}`, id: c.id, mode: c.mode }];
    const r = c.mode === 'tiga' ? b.playCard(0, e.uid) : b.playCard(0, e.uid);
    assert.equal(r.ok, true, `${c.id} 应可出牌`);
    const actor = c.mode === 'tiga' ? b.tiga : b.v;
    assert.equal(actor.statuses[c.key], c.amount, `${c.id} 出牌后应有 ${c.key}=${c.amount}`);
    assert.equal(actor.freshStatuses?.has(c.key), true, `${c.id} 获得状态应标记 fresh`);
    b.endTurn();
    assert.equal((c.mode === 'tiga' ? b.tiga : b.v).statuses[c.key], c.amount, `${c.id}：当回合末 fresh 不衰减`);
    b.endTurn();
    assert.equal((c.mode === 'tiga' ? b.tiga : b.v).statuses[c.key], c.next, `${c.id}：下一次回合末正常衰减`);
  }
  // e_courage 1层力量+1层能源：fresh 撑过当回合，下一次才消失。
  const { b } = fight(9620); const e = foe(b, { def: 0, block: 0 }); b.enemyAct = () => {};
  b.transform(); b.tiga.statuses = {}; b.tiga.energy = 99;
  b.piles.hand = [{ uid: 'fresh_ec', id: 'e_courage', mode: 'tiga' }];
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.tiga.statuses.strength, 1); assert.equal(b.tiga.statuses.energy, 1);
  b.endTurn();
  assert.equal(b.tiga.statuses.strength, 1, '学生的声援：1层力量当回合仍在不消失');
  assert.equal(b.tiga.statuses.energy, 1, '学生的声援：1层能源当回合仍在不消失');
  // 下一回合再出牌无新 status_self，仅凭上一层耗尽即应消失；直接 endTurn 再一轮。
  b.endTurn();
  assert.equal(b.tiga.statuses.strength, undefined, '学生的声援：下一回合末力量1→消失');
  assert.equal(b.tiga.statuses.energy, undefined, '学生的声援：下一回合末能源1→消失');
});

test('FIX fresh对照 · 真开局被动 burst 不属于 playingCard，不在第一回合末被错误延长', () => {
  const { b } = fight(9621, { protagonist: 'toma_kaito', passives: ['grab_future'] });
  assert.ok(b.v.statuses.burst >= 1, '亲手抓住未来：真开局高耐久获得 burst');
  assert.notEqual(b.v.freshStatuses?.has('burst'), true, '开局被动 burst 不应被标 fresh');
  b.enemyAct = () => {};
  b.endTurn();
  assert.equal(Object.hasOwn(b.v.statuses, 'burst'), false, '真开局 burst 在当回合结束正常衰减消失（未被误延长）');
  // 纯非出牌上下文 addStatus 对照也正常当轮衰减。
  const q = fight(9622).b; q.v.statuses = {};
  q.addStatus(q.v, 'strength', 1);
  assert.notEqual(q.v.freshStatuses?.has('strength'), true);
  q.decayStatuses(q.v);
  assert.equal(q.v.statuses.strength, undefined, '非 playingCard 上下文状态仍按原规则衰减');
});

test('FIX decayCounter · 机体/Tiga阶段到期都使用当前actor（thorns不误清、Tiga也能到期）', () => {
  const { b } = fight(9623);
  b.v.statuses = { thorns: 2 };
  b.decayCounter();
  assert.equal(b.v.statuses.thorns, 1, '机体阶段 decayCounter 使用this.actor：thorns 2→1');
  b.v.statuses = {};
  b.transform(); b.tiga.statuses = { thorns: 2 };
  b.decayCounter();
  assert.equal(b.tiga.statuses.thorns, 1, 'Tiga阶段 decayCounter 使用this.actor：thorns 2→1');
});

test('AUDIT COMPLETE · 数据33状态全部被独立行为探针覆盖', () => {
  const ids = Object.keys(db.config.statuses).sort();
  const missing = ids.filter((id) => !covered.has(id));
  const unknown = [...covered].filter((id) => !ids.includes(id));
  assert.deepEqual(unknown, [], '无未知状态id');
  assert.deepEqual(missing, [], '33状态无遗漏');
  assert.equal(ids.length, 33, '配置状态总数33');
  assert.equal(covered.size, 33);
});
