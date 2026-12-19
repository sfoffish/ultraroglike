// 日比野未来 / 迫水真吾：流星技术核心 + 24 条羁绊 + 4 个迫水协战钩子（纯逻辑测试）。
// 真实数据从 data/*.json 读入；测试专用的 mx_* 卡 / 机体只存在于内存，不落盘。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDatabase, cardView } from '../js/core/data.js';
import { Rng } from '../js/core/rng.js';
import { Battle } from '../js/core/battle.js';
import { Run } from '../js/core/run.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) raw[name] = read(name);
const db = buildDatabase(raw);

function addCard(def) {
  if (db.cards.has(def.id)) return;
  const card = { name: def.id, mode: 'vehicle', type: 'skill', rarity: 'common', cost: 1, text: def.id, effects: [], ...def };
  db.cards.set(card.id, card);
  db.cardList.push(card);
}

// 流星技术 fixture
addCard({ id: 'mx_unlock', cost: 3, exhaust: true, oncePerBattle: true, unreducible: true, effects: [{ type: 'meteor_unlock' }] });
addCard({ id: 'mx_rearm', cost: 3, exhaust: true, oncePerBattle: true, unreducible: true, effects: [{ type: 'meteor_rearm' }] });
addCard({ id: 'mx_normal', cost: 1, effects: [{ type: 'block', amount: 5 }] });
addCard({ id: 'mx_meteor_a', cost: 1, effects: [{ type: 'block', amount: 6 }] });
addCard({ id: 'mx_meteor_b', cost: 1, effects: [{ type: 'block', amount: 7 }] });
addCard({ id: 'mx_plain', cost: 3, unreducible: false, effects: [{ type: 'block', amount: 3 }] });
if (!db.cards.has('phantom_flight')) {
  addCard({ id: 'phantom_flight', cost: 1, effects: [{ type: 'status_self', status: 'haste', amount: 3 }], text: '获得 3 层加速。' });
}

// 羁绊 / 协战 fixture：纯类型卡，避免被其它机制干扰
addCard({ id: 'mx_skill', cost: 1, effects: [{ type: 'speed_temp', amount: 1 }] });
addCard({ id: 'mx_defense', cost: 1, effects: [{ type: 'block', amount: 5 }] });
addCard({ id: 'mx_atk_light', cost: 1, type: 'attack', damageType: 'light', effects: [{ type: 'damage', amount: 5 }] });
addCard({ id: 'mx_atk_fire', cost: 1, type: 'attack', damageType: 'firepower', effects: [{ type: 'damage', amount: 5 }] });
addCard({ id: 'mx_atk_phys', cost: 1, type: 'attack', damageType: 'physical', effects: [{ type: 'damage', amount: 5 }] });
addCard({ id: 'mx_atk_multi', cost: 1, type: 'attack', damageType: 'firepower', effects: [{ type: 'damage', amount: 2, times: 3 }] });
addCard({ id: 'mx_special3', cost: 3, type: 'attack', damageType: 'light', effects: [{ type: 'damage', amount: 5 }] });
addCard({ id: 'mx_special1', cost: 1, effects: [{ type: 'speed_temp', amount: 1 }] });

const baseMech = db.config.mechs.find((m) => m.id === 'falcon1');

function addMech(id, extra) {
  const mech = {
    id,
    name: id,
    tier: 1,
    maxHp: 300,
    energy: 6,
    draw: 0,
    fuelBase: 5,
    deck: ['mx_skill', 'mx_defense', 'mx_atk_light', 'mx_atk_fire', 'mx_atk_phys', 'mx_atk_multi', 'mx_special3', 'mx_special1'],
    special: [],
    assist: null,
    variants: [],
    ...extra,
  };
  db.config.mechs.push(mech);
  return mech;
}

addMech('mx_bond_mech', { special: ['mx_special3', 'mx_special1'] });
addMech('mx_meteor_mech', {
  ...baseMech,
  id: 'mx_meteor_mech',
  name: 'mx_meteor_mech',
  maxHp: 300,
  deck: ['mx_normal', 'mx_unlock', 'mx_rearm', 'mx_plain', 'vulcan', 'laser', 'evade'],
  special: ['mx_normal'],
  assist: null,
  variants: [],
  meteor: { unlock: 'mx_unlock', rearm: 'mx_rearm', replace: ['mx_normal'], cards: ['mx_meteor_a', 'mx_meteor_b'] },
});
addMech('mx_meteor_short', {
  ...baseMech,
  id: 'mx_meteor_short',
  name: 'mx_meteor_short',
  maxHp: 300,
  deck: ['mx_normal', 'mx_unlock', 'mx_rearm', 'vulcan'],
  special: ['mx_normal'],
  assist: null,
  variants: [],
  meteor: { unlock: 'mx_unlock', rearm: 'mx_rearm', replace: ['mx_normal'], cards: ['mx_meteor_a', 'mx_meteor_b'] },
});
addMech('mx_empty_replace', {
  ...baseMech,
  id: 'mx_empty_replace',
  name: 'mx_empty_replace',
  maxHp: 300,
  deck: ['mx_normal', 'mx_unlock', 'vulcan', 'laser', 'evade'],
  special: ['mx_normal'],
  assist: null,
  variants: [],
  meteor: { unlock: 'mx_unlock', replace: [], cards: ['mx_meteor_a', 'mx_meteor_b'] },
});

function newBattle(seed, opts = {}) {
  const { mechId = 'mx_bond_mech', bonds = [], abilities = [], passives = [], protagonist = 'daigo', encounterId = 'e1_gorzan' } = opts;
  const run = new Run(db, seed, { protagonist, mechId, passives, bonds });
  run.bondAbilities = [...abilities];
  const encounter = db.encounters.find((e) => e.id === encounterId);
  const b = new Battle({ run, encounter, db, rng: new Rng(seed * 17 + 3) });
  b.start();
  // 不依赖随机暴击 / 敌方暴击；需要多段命中的用例自己再设 b.hitChance。
  b.critChanceOf = () => 0;
  b.enemyCritChance = () => 0;
  return { run, b };
}

const POKE = { id: 'mx_poke', name: '轻击', damage: 1, times: 1, intent: 'attack' };
const enemyCard = (uid, id, extra = {}) => ({ uid, id, mode: 'vehicle', ...extra });

function prepEnemy(b, move) {
  const e = b.enemies[0];
  e.hp = 999999;
  e.maxHp = 999999;
  e.def = 0;
  e.block = 0;
  e.spd = 0;
  e.statuses = {};
  e.plans = [move];
  e.move = move;
  return e;
}

const allPiles = (b) => ['hand', 'draw', 'discard', 'exhaust'].flatMap((z) => b.piles[z] || []);
const countId = (b, id) => allPiles(b).filter((c) => c.id === id).length;

// =====================================================================
// 一、流星技术（E-IMPL-01）
// =====================================================================

test('流星技术解禁：下回合开始进入窗口，覆盖玩家回合与随后敌方阶段后到期；100% 回避多段', () => {
  const { b } = newBattle(40001, { mechId: 'mx_meteor_mech' });
  prepEnemy(b, POKE);
  b.piles.hand = [enemyCard('u1', 'mx_unlock')];
  b.piles.draw = [];
  b.piles.discard = [];
  b.piles.exhaust = [];
  b.v.energy = 3;
  assert.equal(b.costOf(b.piles.hand[0]), 3);
  const res = b.playCard(0);
  assert.ok(res.ok);
  assert.equal(b.meteorPending, true, '打出后只是待机');
  assert.equal(b.meteorActive, false, '不是当回合生效');
  assert.ok(b.piles.exhaust.some((c) => c.id === 'mx_unlock'), '消耗卡进入消耗堆');
  assert.equal(b.piles.hand.filter((c) => c.id === 'phantom_flight').length, 0);
  // 待机中不许再打出第二张解禁
  b.piles.hand = [enemyCard('u2', 'mx_unlock')];
  b.v.energy = 3;
  const block = b.canPlay(0);
  assert.equal(block.ok, false);
  assert.match(block.reason, /待机|生效/);
  b.piles.hand = [];

  b.endTurn(); // 敌方轻击，随后进入下一回合 → 窗口启动
  assert.equal(b.turn, 2);
  assert.equal(b.meteorActive, true);
  assert.equal(b.meteorPending, false);
  const phantoms = b.piles.hand.filter((c) => c.id === 'phantom_flight');
  assert.equal(phantoms.length, 1, '窗口开始固定 1 张幻影飞行');
  assert.equal(phantoms[0].temp, true);
  assert.equal(phantoms[0].meteorTemp, true);
  assert.equal(b.piles.hand.filter((c) => c.id === 'mx_unlock').length, 0, '打出的解禁仍在消耗堆，没有复制回手');

  // 窗口内敌方三连击带一个非攻击效果：伤害全额回避，但 debuff 仍按原逻辑结算
  const multi = { id: 'mx_multi', name: '测试三连', damage: 8, times: 3, intent: 'attack', status: 'weak', amount: 1 };
  prepEnemy(b, multi);
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  const calls = [];
  const origHook = b.onDodgeSuccess;
  b.onDodgeSuccess = (...args) => {
    calls.push(args);
    return origHook.apply(b, args);
  };
  b.endTurn();
  assert.equal(b.v.hp, b.v.maxHp, '多段全部回避、无伤');
  assert.equal(b.v.block, 0);
  assert.equal(b.meteorActive, false, '敌方阶段结束后窗口到期');
  assert.equal(b.v.statuses.weak, 1, '非攻击类效果不因回避而取消');
  assert.deepEqual(calls.map((c) => c[2]), ['meteor_technology'], '整次敌方攻击只触发一次成功闪避事件');
  assert.equal(b.piles.hand.filter((c) => c.id === 'phantom_flight').length, 0, '窗口结束移除幻影飞行');

  // 同一套攻击在窗口外正常命中
  prepEnemy(b, { id: 'mx_multi', name: '测试三连', damage: 3, times: 3, intent: 'attack' });
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  b.v.statuses = {};
  const hp0 = b.v.hp;
  b.endTurn();
  assert.ok(b.v.hp < hp0, '窗口结束后不再 100% 回避');
});

test('流星技术换卡：replace→cards 跨四牌堆原地替换、记录原实例；到期完整恢复且不写回 run.deck', () => {
  const { run, b } = newBattle(40002, { mechId: 'mx_meteor_mech' });
  prepEnemy(b, POKE);
  b.piles.hand = [enemyCard('h1', 'mx_normal'), enemyCard('h2', 'evade')];
  b.piles.draw = [enemyCard('d1', 'mx_normal'), enemyCard('d2', 'mx_normal'), enemyCard('d3', 'laser'), enemyCard('d4', 'vulcan')];
  b.piles.discard = [enemyCard('x1', 'mx_normal')];
  b.piles.exhaust = [enemyCard('e1', 'mx_normal')];
  const originals = allPiles(b).filter((c) => c.id === 'mx_normal');
  assert.equal(originals.length, 5);
  const deckBefore = JSON.stringify(run.deck);
  b.meteorPending = true;
  b.beginPlayerTurn();
  assert.equal(b.meteorActive, true);
  const all = allPiles(b);
  assert.equal(all.filter((c) => c.id === 'mx_normal').length, 0, '普通特殊卡在窗口内全部被换走');
  assert.equal(all.filter((c) => c.id === 'mx_meteor_a').length, 3, '5 张原卡按顺序轮流替换为 a,b,a,b,a');
  assert.equal(all.filter((c) => c.id === 'mx_meteor_b').length, 2);
  assert.ok(originals.every((o) => all.includes(o) && o.id !== 'mx_normal'), '是同一批实例原地改 id，不是复制');
  assert.equal(all.filter((c) => c.id === 'phantom_flight').length, 1);
  b.ensureMeteorPhantom();
  b.ensureMeteorPhantom();
  assert.equal(allPiles(b).filter((c) => c.id === 'phantom_flight').length, 1, '同一窗口不重复生成幻影飞行');
  assert.equal(JSON.stringify(run.deck), deckBefore, 'run.deck 不被临时换卡污染');
  assert.ok(!run.deck.some((c) => ['phantom_flight', 'mx_meteor_a', 'mx_meteor_b'].includes(c.id)));

  // 在窗口内真的打出一张被换过的原卡（现在叫 mx_meteor_a），它会进弃牌堆
  const played = b.piles.hand.find((c) => originals.includes(c));
  assert.ok(played, '手牌中有被换过的原卡');
  b.v.energy = 5;
  const idx = b.piles.hand.indexOf(played);
  const res = b.playCard(idx);
  assert.ok(res.ok);
  assert.ok(allPiles(b).includes(played));
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  b.endTurn();
  assert.equal(b.meteorActive, false);
  const allAfter = allPiles(b);
  assert.equal(allAfter.filter((c) => c.id === 'mx_meteor_a' || c.id === 'mx_meteor_b').length, 0, '移除全部临时流星专属卡');
  assert.equal(allAfter.filter((c) => c.id === 'phantom_flight').length, 0);
  assert.equal(allAfter.filter((c) => c.id === 'mx_normal').length, 5, '5 张原卡完整恢复');
  assert.ok(originals.every((o) => allAfter.includes(o) && o.id === 'mx_normal'), '原实例全部找回并恢复 id');
  assert.equal(played.id, 'mx_normal', '窗口内打出的被换卡也恢复为原卡');
  assert.equal(JSON.stringify(run.deck), deckBefore);
});

test('流星技术换卡边界：cards 多于原卡时只补差额临时卡；replace 为空不凭空生成专属卡', () => {
  // cards 2 张、原卡只有 1 张 → 第 2 张作为临时卡追加到抽牌堆（开局即被抽到）
  {
    const { b } = newBattle(40003, { mechId: 'mx_meteor_short' });
    prepEnemy(b, POKE);
    b.piles.hand = [enemyCard('h1', 'mx_normal')];
    b.piles.draw = [];
    b.piles.discard = [];
    b.piles.exhaust = [];
    const original = b.piles.hand[0];
    b.meteorPending = true;
    b.beginPlayerTurn();
    assert.equal(b.meteorActive, true);
    const all = allPiles(b);
    assert.equal(all.filter((c) => c.id === 'mx_meteor_a').length, 1);
    assert.equal(all.filter((c) => c.id === 'mx_meteor_b').length, 1);
    assert.equal(original.id, 'mx_meteor_a', '第一张是原实例原地换 id');
    const extra = all.find((c) => c.id === 'mx_meteor_b');
    assert.ok(extra && extra.meteorTemp === true && extra.temp === true, '多出的 card 是临时实例');
    b.endTurn();
    assert.equal(b.meteorActive, false);
    assert.equal(countId(b, 'mx_normal'), 1, '原卡恢复');
    assert.equal(countId(b, 'mx_meteor_a') + countId(b, 'mx_meteor_b'), 0, '包括追加临时卡在内全部移除');
  }
  // replace 为空：保留接口，不生成任何流星专属卡，但窗口仍然生效并给幻影飞行
  {
    const { b } = newBattle(40004, { mechId: 'mx_empty_replace' });
    prepEnemy(b, POKE);
    b.piles.hand = [enemyCard('h1', 'mx_normal')];
    b.piles.draw = [];
    b.piles.discard = [];
    b.piles.exhaust = [];
    b.meteorPending = true;
    b.beginPlayerTurn();
    assert.equal(b.meteorActive, true);
    assert.equal(countId(b, 'mx_meteor_a') + countId(b, 'mx_meteor_b'), 0, 'replace 为空不会凭空生成专属卡');
    assert.equal(countId(b, 'mx_normal'), 1);
    assert.equal(countId(b, 'phantom_flight'), 1);
    b.endTurn();
    assert.equal(b.meteorActive, false);
    assert.equal(countId(b, 'mx_normal'), 1);
    assert.equal(countId(b, 'phantom_flight'), 0);
  }
});

test('幻影飞行：1 费、3 层加速；打出后同一窗口不再生成第二张；窗口结束清场', () => {
  const { run, b } = newBattle(40005, { mechId: 'mx_meteor_mech' });
  prepEnemy(b, POKE);
  b.piles.hand = [enemyCard('u1', 'mx_unlock')];
  b.piles.draw = [];
  b.piles.discard = [];
  b.piles.exhaust = [];
  b.v.energy = 3;
  assert.ok(b.playCard(0).ok);
  b.endTurn();
  const ph = b.piles.hand.find((c) => c.id === 'phantom_flight');
  assert.ok(ph);
  assert.equal(b.costOf(ph), 1);
  b.v.energy = 1;
  const res = b.playCard(b.piles.hand.indexOf(ph), b.enemies[0].uid);
  assert.ok(res.ok);
  assert.equal(b.v.statuses.haste, 3, '获得 3 层加速');
  assert.equal(countId(b, 'phantom_flight'), 0, '打出的临时卡不进弃牌 / 消耗堆');
  assert.equal(b.ensureMeteorPhantom(), false, '已打出的幻影飞行不会被补回');
  assert.equal(countId(b, 'phantom_flight'), 0, '同一窗口只生成一次');
  assert.ok(!run.deck.some((c) => c.id === 'phantom_flight'), '不写进正式牌组 / 存档');
  b.endTurn();
  assert.equal(b.meteorActive, false);
  assert.equal(countId(b, 'phantom_flight'), 0);
});

test('流星技术二次解禁（先解禁）：上限 1→2；窗口结束返还解禁牌；两次后第三次被拒；二次解禁不复制自己', () => {
  const { b } = newBattle(40006, { mechId: 'mx_meteor_mech' });
  prepEnemy(b, POKE);
  b.piles.hand = [enemyCard('u1', 'mx_unlock')];
  b.piles.draw = [];
  b.piles.discard = [];
  b.piles.exhaust = [];
  b.v.energy = 20;
  assert.ok(b.playCard(0).ok);
  assert.equal(b.meteorUnlockUsed, 1);
  assert.equal(b.meteorUnlockLimit, 1);
  b.endTurn();
  assert.equal(b.meteorActive, true);
  // 窗口内打出二次解禁
  b.piles.hand.push(enemyCard('r1', 'mx_rearm'));
  b.v.energy = 3;
  const ri = b.piles.hand.findIndex((c) => c.id === 'mx_rearm');
  assert.ok(b.playCard(ri).ok);
  assert.equal(b.meteorUnlockLimit, 2);
  assert.equal(b.meteorActive, true, '二次解禁不提前结束当前窗口');
  assert.equal(countId(b, 'mx_unlock'), 1, '解禁牌仍只在消耗堆中（没有当场复制）');
  b.endTurn(); // 窗口结束 → 解禁牌返还手牌
  assert.equal(b.meteorActive, false);
  assert.equal(b.meteorUnlockUsed, 1);
  const firstHandUnlock = b.piles.hand.find((c) => c.id === 'mx_unlock');
  assert.ok(firstHandUnlock, '消耗堆中的解禁牌返回手牌');
  assert.equal(countId(b, 'mx_unlock'), 1, '返还的是同一张，不复制');
  assert.equal(countId(b, 'mx_rearm'), 1);
  assert.ok(b.piles.exhaust.some((c) => c.id === 'mx_rearm'), '二次解禁不返还、不生成新的二次解禁');
  // 第二次解禁 → 第二个窗口
  b.v.energy = 3;
  assert.ok(b.playCard(b.piles.hand.indexOf(firstHandUnlock)).ok);
  assert.equal(b.meteorUnlockUsed, 2);
  assert.equal(b.meteorPending, true);
  b.endTurn();
  assert.equal(b.meteorActive, true, '第二次窗口开启');
  b.endTurn();
  assert.equal(b.meteorActive, false, '第二次窗口到期');
  assert.equal(b.meteorUnlockUsed, 2);
  assert.equal(countId(b, 'mx_unlock'), 1, '第二次打出后回到消耗堆，不再返还');
  assert.equal(countId(b, 'mx_rearm'), 1, '二次解禁仍只有原来那张');
  // 第三次（即使手里塞一张新的同名卡）被场次计数拒绝
  b.piles.hand.push(enemyCard('u3', 'mx_unlock'));
  b.v.energy = 99;
  const third = b.canPlay(b.piles.hand.findIndex((c) => c.id === 'mx_unlock'));
  assert.equal(third.ok, false);
  assert.match(third.reason, /次数已用尽/);
});

test('流星技术二次解禁（先二次）：上限先变 2，第一次窗口结束后返还解禁牌，再打第二次；全程最多 2 窗口', () => {
  const { b } = newBattle(40007, { mechId: 'mx_meteor_mech' });
  prepEnemy(b, POKE);
  b.piles.hand = [enemyCard('r1', 'mx_rearm'), enemyCard('u1', 'mx_unlock')];
  b.piles.draw = [];
  b.piles.discard = [];
  b.piles.exhaust = [];
  b.v.energy = 20;
  assert.ok(b.playCard(0).ok, '先打二次解禁');
  assert.equal(b.meteorUnlockLimit, 2);
  assert.equal(b.meteorUnlockUsed, 0);
  assert.equal(b.meteorPending, false);
  assert.equal(b.meteorActive, false);
  const ui = b.piles.hand.findIndex((c) => c.id === 'mx_unlock');
  assert.ok(ui >= 0, '解禁牌仍在手牌');
  assert.ok(b.playCard(ui).ok);
  assert.equal(b.meteorUnlockUsed, 1);
  b.endTurn(); // 第一个窗口
  assert.equal(b.meteorActive, true);
  b.endTurn(); // 窗口结束 → 第一次解禁牌返还
  assert.equal(b.meteorActive, false);
  const unlockBack = b.piles.hand.findIndex((c) => c.id === 'mx_unlock');
  assert.ok(unlockBack >= 0, '先二次解禁：第一次窗口结束后返还解禁牌');
  b.v.energy = 3;
  assert.ok(b.playCard(unlockBack).ok);
  assert.equal(b.meteorUnlockUsed, 2);
  b.endTurn();
  assert.equal(b.meteorActive, true);
  b.endTurn();
  assert.equal(b.meteorActive, false);
  assert.equal(countId(b, 'mx_unlock'), 1);
  assert.equal(countId(b, 'mx_rearm'), 1);
  b.piles.hand.push(enemyCard('u3', 'mx_unlock'));
  b.v.energy = 99;
  assert.equal(b.canPlay(b.piles.hand.findIndex((c) => c.id === 'mx_unlock')).ok, false, '不会出现第三次');
});

test('unreducible：cardView 透传；所有普通减费都不作用于解禁 / 二次解禁 / 最终流星技术', () => {
  assert.equal(cardView(db, { id: 'mx_unlock' }).unreducible, true);
  assert.equal(cardView(db, { id: 'mx_plain' }).unreducible, false);
  const { b } = newBattle(40008);
  const un = enemyCard('un', 'mx_unlock');
  const pl = enemyCard('pl', 'mx_plain');
  b.costDown = 2;
  assert.equal(b.costOf(un), 3);
  assert.equal(b.costOf(pl), 1);
  b.costDown = 0;
  un.discount = 2;
  un.discountTurn = b.turn;
  pl.discount = 2;
  pl.discountTurn = b.turn;
  assert.equal(b.costOf(un), 3);
  assert.equal(b.costOf(pl), 1);
  un.discount = 0;
  pl.discount = 0;
  b.nextCardDiscount = 2;
  assert.equal(b.costOf(un), 3);
  assert.equal(b.costOf(pl), 1);
  b.nextCardDiscount = 0;
  b.passives.runYuma = true;
  b.cardsPlayedThisTurn = 3;
  assert.equal(b.costOf(un), 3);
  assert.equal(b.costOf(pl), 2);
  b.passives.runYuma = false;
  b.cardsPlayedThisTurn = 0;
  b.passives.matSalute = true;
  b.fuel = 1;
  assert.equal(b.costOf(un), 3);
  assert.equal(b.costOf(pl), 1);
  // 真正出牌时的能量门槛也按基础费：2 能量付不起不可减费的解禁，但付得起被减过的普通卡
  const { b: b2 } = newBattle(40009);
  b2.piles.hand = [enemyCard('un', 'mx_unlock'), enemyCard('pl', 'mx_plain')];
  b2.v.energy = 2;
  b2.costDown = 2;
  assert.equal(b2.canPlay(0).ok, false, '不可减费卡仍需 3 能量');
  assert.equal(b2.canPlay(0).reason, '能量不足');
  assert.equal(b2.canPlay(1).ok, true, '普通卡正常吃到空仓减费');
  // 真实数据：三张被标记的卡在藤泽减费可用时仍是原价；非 unreducible 的特殊卡才减 1
  const { b: b3 } = newBattle(40010, { mechId: 'sakomizu_phoenix', bonds: ['sakomizu_fujisawa'] });
  const unlock = enemyCard('u', 'meteor_unlock');
  const rearm = enemyCard('r', 'meteor_rearm');
  const finalMeteor = enemyCard('f', 'final_meteor');
  const twin = enemyCard('t', 'twin_rapid_cannon');
  assert.equal(b3.costOf(unlock), 3);
  assert.equal(b3.costOf(rearm), 3);
  assert.equal(b3.costOf(finalMeteor), 3);
  assert.equal(b3.costOf(twin), 1, '普通特殊卡（2 费）吃到 -1');
  b3.costDown = 5;
  assert.equal(b3.costOf(unlock), 3, '空仓减费也不影响不可减费卡');
  assert.equal(b3.costOf(twin), 0, '普通特殊卡可以叠到 0');
});

test('流星技术窗口内 transform：窗口不提前断，幻影飞行同一实例保留；到期恢复原卡；战斗结束 / 新战斗无残留', () => {
  {
    const { b } = newBattle(40011, { mechId: 'mx_meteor_mech' });
    prepEnemy(b, POKE);
    b.piles.hand = [enemyCard('h1', 'mx_normal'), enemyCard('h2', 'mx_unlock')];
    b.piles.draw = [enemyCard('d1', 'mx_normal'), enemyCard('d2', 'laser')];
    b.piles.discard = [];
    b.piles.exhaust = [];
    b.v.energy = 9;
    assert.ok(b.playCard(b.piles.hand.findIndex((c) => c.id === 'mx_unlock')).ok);
    b.endTurn();
    assert.equal(b.meteorActive, true);
    assert.equal(countId(b, 'mx_normal'), 0);
    assert.equal(countId(b, 'mx_meteor_a') + countId(b, 'mx_meteor_b'), 2);
    const phantomUid = b.meteorPhantom.uid;
    b.transform();
    assert.equal(b.phase, 'tiga');
    assert.equal(b.meteorActive, true, '变身不清窗口');
    assert.equal(b.piles.hand.filter((c) => c.id === 'phantom_flight').length, 1);
    assert.ok(b.piles.hand.some((c) => c.uid === phantomUid), '幻影飞行仍是同一实例');
    assert.equal(countId(b, 'mx_meteor_a') + countId(b, 'mx_meteor_b'), 2, '被换原卡被挪到机体弃牌堆，不丢失');
    // 奥特曼阶段敌方多段攻击仍被 100% 回避
    prepEnemy(b, { id: 'mx_multi_t', name: '测试连击', damage: 9, times: 2, intent: 'attack' });
    b.tiga.hp = 999;
    b.tiga.block = 0;
    b.endTurn();
    assert.equal(b.meteorActive, false, '本回合（含变身后的奥特曼阶段）结束即到期');
    assert.equal(b.tiga.hp, 999, '奥特曼阶段也回避');
    assert.equal(countId(b, 'mx_normal'), 2, '原卡完整恢复');
    assert.equal(countId(b, 'mx_meteor_a') + countId(b, 'mx_meteor_b'), 0, '恢复原 id');
    assert.equal(countId(b, 'phantom_flight'), 0);
  }
  {
    const { b, run } = newBattle(40012, { mechId: 'mx_meteor_mech' });
    prepEnemy(b, POKE);
    b.piles.hand = [enemyCard('h1', 'mx_normal')];
    b.piles.draw = [];
    b.piles.discard = [];
    b.piles.exhaust = [];
    b.v.energy = 3;
    b.meteorPending = true;
    b.beginPlayerTurn();
    assert.equal(b.meteorActive, true);
    assert.equal(countId(b, 'mx_meteor_a'), 1);
    b.enemies.forEach((e) => { e.alive = false; e.hp = 0; });
    b.checkEnd();
    assert.equal(b.phase, 'won');
    assert.equal(b.meteorActive, false, '胜利时清掉窗口');
    assert.equal(countId(b, 'mx_meteor_a') + countId(b, 'mx_meteor_b'), 0);
    assert.equal(countId(b, 'phantom_flight'), 0);
    assert.equal(countId(b, 'mx_normal'), 1, '胜利也恢复原卡');
    b.finish();
    // 下一场战斗：新的 Battle 不继承窗口 / 次数 / 换卡 / 临时卡
    const b2 = new Battle({ run, encounter: db.encounters.find((e) => e.id === 'e1_gorzan'), db, rng: new Rng(99) });
    b2.start();
    assert.equal(b2.meteorActive, false);
    assert.equal(b2.meteorPending, false);
    assert.equal(b2.meteorUnlockUsed, 0);
    assert.equal(b2.meteorUnlockLimit, 1);
    assert.equal(allPiles(b2).filter((c) => ['phantom_flight', 'mx_meteor_a', 'mx_meteor_b'].includes(c.id)).length, 0);
    assert.ok(!run.deck.some((c) => ['phantom_flight', 'mx_meteor_a', 'mx_meteor_b'].includes(c.id)));
  }
});

test('没有 mech.meteor 的机体：解禁牌不启动窗口、不产生幻影飞行 / 换卡 / 回避', () => {
  const { b } = newBattle(40013, { mechId: 'mx_bond_mech' });
  prepEnemy(b, POKE);
  b.piles.hand = [enemyCard('u1', 'mx_unlock')];
  b.piles.draw = [];
  b.piles.discard = [];
  b.piles.exhaust = [];
  b.v.energy = 3;
  assert.ok(b.playCard(0).ok);
  assert.equal(b.meteorPending, false);
  assert.equal(b.meteorActive, false);
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  const hp0 = b.v.hp;
  b.endTurn();
  assert.equal(b.meteorActive, false);
  assert.equal(b.piles.hand.filter((c) => c.id === 'phantom_flight').length, 0);
  assert.ok(b.v.hp < hp0, '没有流星技术的机体照常受击');
});

test('通用辅助：oncePerTurn 同回合一次、beginPlayerTurn 重置；真实数据 6 台流星机体均有 unlock 卡', () => {
  const { b } = newBattle(40014);
  assert.equal(b.oncePerTurn('probe'), true);
  assert.equal(b.oncePerTurn('probe'), false);
  b.beginPlayerTurn();
  assert.equal(b.oncePerTurn('probe'), true);
  for (const id of ['gan_wing', 'gan_loader', 'gan_booster', 'gan_strike_phoenix', 'sakomizu_phoenix', 'sakomizu_phoenix_nest']) {
    const m = db.config.mechs.find((x) => x.id === id);
    assert.ok(m?.meteor?.unlock, id);
    assert.ok(db.cards.has(m.meteor.unlock), id);
  }
  for (const id of ['sakomizu_cross', 'sakomizu_hyper_vtol']) {
    assert.equal(db.config.mechs.find((x) => x.id === id)?.meteor, undefined, id);
  }
});

// =====================================================================
// 二、日比野未来 12 条羁绊
// =====================================================================

test('mirai_ryu：①首次攻击命中 +1 力量（每回合一次）；②首次进入奥特曼阶段 +5 护盾', () => {
  {
    const { b } = newBattle(42001, { bonds: ['mirai_ryu'] });
    prepEnemy(b, POKE);
    b.piles.hand = [enemyCard('a1', 'mx_atk_phys'), enemyCard('a2', 'mx_atk_phys')];
    b.v.energy = 20;
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.statuses.strength, 1);
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.statuses.strength, 1, '同一回合第二次命中不再触发');
    b.beginPlayerTurn(); // 重置每回合键，不经过 endTurn 避免力量衰减
    b.v.energy = 20;
    b.piles.hand = [enemyCard('a3', 'mx_atk_phys')];
    b.enemies[0].hp = 999999;
    b.enemies[0].def = 0;
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.statuses.strength, 2, '下一回合首次命中再次触发');
  }
  {
    const { b } = newBattle(42002, { bonds: ['mirai_ryu'], abilities: ['mirai_ryu'] });
    b.transform();
    assert.equal(b.tiga.block, 5);
    b.applyMiraiShingoTransformBonds();
    assert.equal(b.tiga.block, 5, '每场战斗首次进入奥特曼阶段只发一次');
  }
});

test('mirai_george：①远程攻击卡命中 +3（每回合一次，物理不算）；②防御卡后 +1 锐视（每回合一次）', () => {
  {
    const { b } = newBattle(42003, { bonds: ['mirai_george'] });
    const e = prepEnemy(b, POKE);
    b.piles.hand = [enemyCard('l1', 'mx_atk_light'), enemyCard('l2', 'mx_atk_light'), enemyCard('p1', 'mx_atk_phys')];
    b.v.energy = 20;
    b.hitChance = () => 1;
    const hp0 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp0 - e.hp, 8, '5 + 3 额外');
    const hp1 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp1 - e.hp, 5, '同回合第二次远程命中不额外');
    const hp2 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp2 - e.hp, 5, '物理攻击不算远程');
  }
  {
    const { b } = newBattle(42004, { bonds: ['mirai_george'], abilities: ['mirai_george'] });
    b.piles.hand = [enemyCard('d1', 'mx_defense'), enemyCard('d2', 'mx_defense')];
    b.v.energy = 20;
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.keen_sight, 1);
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.keen_sight, 1, '同回合第二次防御卡不再加');
  }
});

test('mirai_marina：①首次受到敌方攻击后 +1 锐视（多段只一次）；②每回合首次成功闪避抽 1 张', () => {
  {
    const { b } = newBattle(42005, { bonds: ['mirai_marina'] });
    prepEnemy(b, { id: 'mx_two', name: '两连击', damage: 1, times: 2, intent: 'attack' });
    b.v.hp = b.v.maxHp;
    b.endTurn();
    assert.equal(b.v.statuses.keen_sight, 1, '多段只触发一次');
  }
  {
    const { b } = newBattle(42006, { bonds: ['mirai_marina'], abilities: ['mirai_marina'] });
    prepEnemy(b, POKE);
    b.piles.hand = [];
    b.piles.draw = [enemyCard('dr', 'mx_skill')];
    b.piles.discard = [];
    b.nextEnemyDodgeChances = [100];
    b.endTurn();
    assert.ok(allPiles(b).some((c) => c.uid === 'dr'), '成功闪避后抽到牌');
  }
});

test('mirai_midori：①每回合首次获得护盾 +2（不递归）；②第 4 个玩家回合开始 +1 能源（每场一次）', () => {
  {
    const { b } = newBattle(42007, { bonds: ['mirai_midori'] });
    const before = b.v.block;
    b.gainBlock(b.v, 5);
    assert.equal(b.v.block, before + 7, '首次获得护盾额外 +2，且不会递归');
    b.gainBlock(b.v, 5);
    assert.equal(b.v.block, before + 12, '同回合第二次获得护盾只加基础量');
  }
  {
    const { b } = newBattle(42008, { bonds: ['mirai_midori'], abilities: ['mirai_midori'] });
    assert.equal(b.playerTurns, 1);
    b.beginPlayerTurn();
    b.beginPlayerTurn();
    assert.equal(b.playerTurns, 3);
    assert.equal(b.v.statuses.energy, undefined);
    b.beginPlayerTurn();
    assert.equal(b.playerTurns, 4);
    assert.equal(b.v.statuses.energy, 1, '第 4 个玩家回合开始获得 1 层能源');
    b.beginPlayerTurn();
    assert.equal(b.v.statuses.energy, 1, '每场最多一次');
  }
});

test('mirai_teppei：①首次攻击有强化状态的敌人 +3（每回合一次）；②首次使用技能卡后 +3 护盾（每回合一次，不递归）', () => {
  {
    const { b } = newBattle(42009, { bonds: ['mirai_teppei'] });
    const e = prepEnemy(b, POKE);
    e.statuses = { strength: 1 };
    b.piles.hand = [enemyCard('p1', 'mx_atk_phys'), enemyCard('p2', 'mx_atk_phys')];
    b.v.energy = 20;
    b.hitChance = () => 1;
    const hp0 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp0 - e.hp, 8, '5 + 3');
    const hp1 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp1 - e.hp, 5, '同回合第二次不加');
  }
  {
    const { b } = newBattle(42010, { bonds: ['mirai_teppei'], abilities: ['mirai_teppei'] });
    b.piles.hand = [enemyCard('s1', 'mx_skill'), enemyCard('s2', 'mx_skill')];
    b.v.energy = 20;
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.block, 3);
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.block, 3, '同回合第二次技能卡不再得护盾');
  }
});

test('mirai_sakomizu：①每回合首次使用防御卡后 +1 力量；②攻击卡首次命中时若本回合已用过技能卡 +1 护盾强化', () => {
  {
    const { b } = newBattle(42011, { bonds: ['mirai_sakomizu'] });
    b.piles.hand = [enemyCard('d1', 'mx_defense'), enemyCard('d2', 'mx_defense')];
    b.v.energy = 20;
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.strength, 1);
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.strength, 1, '同回合第二次防御卡不加');
  }
  {
    const { b } = newBattle(42012, { bonds: ['mirai_sakomizu'], abilities: ['mirai_sakomizu'] });
    prepEnemy(b, POKE);
    b.piles.hand = [enemyCard('s1', 'mx_skill'), enemyCard('a1', 'mx_atk_phys'), enemyCard('a2', 'mx_atk_phys')];
    b.v.energy = 20;
    b.hitChance = () => 1;
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.dexterity, undefined);
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.statuses.dexterity, 1);
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.statuses.dexterity, 1, '同回合第二次攻击命中不再加');
  }
  {
    const { b } = newBattle(42013, { bonds: ['mirai_sakomizu'], abilities: ['mirai_sakomizu'] });
    prepEnemy(b, POKE);
    b.piles.hand = [enemyCard('a1', 'mx_atk_phys')];
    b.v.energy = 20;
    b.hitChance = () => 1;
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.statuses.dexterity, undefined, '没先使用技能卡则不触发');
  }
});

// =====================================================================
// 三、迫水真吾 12 条羁绊
// =====================================================================

test('sakomizu_mirai：①每回合首次防御卡后 +1 锐视；②战斗开始时 +3 护盾', () => {
  {
    const { b } = newBattle(42101, { bonds: ['sakomizu_mirai'] });
    b.piles.hand = [enemyCard('d1', 'mx_defense'), enemyCard('d2', 'mx_defense')];
    b.v.energy = 20;
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.keen_sight, 1);
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.keen_sight, 1);
  }
  {
    const { b } = newBattle(42102, { bonds: ['sakomizu_mirai'], abilities: ['sakomizu_mirai'] });
    assert.equal(b.v.block, 3, '战斗开始获得 3 点护盾（未被回合开始清零）');
  }
});

test('sakomizu_toriyama：①回合结束未用攻击卡 +3 护盾；②每场首次技能卡后 +1 锐视', () => {
  {
    const { b } = newBattle(42103, { bonds: ['sakomizu_toriyama'] });
    b.v.block = 0;
    b.applyEndTurnBonds();
    assert.equal(b.v.block, 3);
    b.v.block = 0;
    b.usedAttackCardThisTurn = true;
    b.applyEndTurnBonds();
    assert.equal(b.v.block, 0, '本回合使用过攻击卡则不触发');
  }
  {
    const { b } = newBattle(42104, { bonds: ['sakomizu_toriyama'], abilities: ['sakomizu_toriyama'] });
    b.piles.hand = [enemyCard('s1', 'mx_skill')];
    b.v.energy = 20;
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.keen_sight, 1);
    b.beginPlayerTurn();
    b.piles.hand = [enemyCard('s2', 'mx_skill')];
    b.v.energy = 20;
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.keen_sight, 1, '下一回合再次使用技能卡也不触发（每场一次）');
  }
});

test('sakomizu_misaki：①每回合首次受到不良状态 +3 护盾（真实施加才触发）；②每回合首次特殊卡后 +1 能源', () => {
  {
    const { b } = newBattle(42105, { bonds: ['sakomizu_misaki'] });
    b.addStatus(b.v, 'weak', 1);
    assert.equal(b.v.block, 3);
    b.addStatus(b.v, 'weak', 1);
    assert.equal(b.v.block, 3, '同回合第二次不良状态不再给盾');
  }
  {
    const { b } = newBattle(42106, { bonds: ['sakomizu_misaki'], abilities: ['sakomizu_misaki'] });
    b.piles.hand = [enemyCard('s1', 'mx_special1'), enemyCard('s2', 'mx_special1')];
    b.v.energy = 20;
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.energy, 1);
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.energy, 1, '同回合第二次特殊卡不再加');
  }
});

test('sakomizu_serizawa：①每回合首次受到攻击后 +1 力量（多段只一次）；②每场首次击杀 +5 护盾（只一次）', () => {
  {
    const { b } = newBattle(42107, { bonds: ['sakomizu_serizawa'] });
    prepEnemy(b, { id: 'mx_two', name: '两连击', damage: 1, times: 2, intent: 'attack' });
    b.v.hp = b.v.maxHp;
    b.endTurn();
    assert.equal(b.v.statuses.strength, 1);
  }
  {
    const { b } = newBattle(42108, { bonds: ['sakomizu_serizawa'], abilities: ['sakomizu_serizawa'], encounterId: 'e1_gorzan_melba' });
    const foes = b.enemies;
    for (const e of foes) {
      e.hp = 1;
      e.maxHp = 1;
      e.def = 0;
      e.block = 0;
      e.alive = true;
    }
    b.piles.hand = [enemyCard('a1', 'mx_atk_phys'), enemyCard('a2', 'mx_atk_phys')];
    b.v.energy = 20;
    b.hitChance = () => 1;
    assert.ok(b.playCard(0, foes[0].uid).ok);
    assert.equal(b.v.block, 5);
    assert.ok(b.playCard(0, foes[1].uid).ok);
    assert.equal(b.v.block, 5, '每场首次击杀只给一次护盾');
  }
});

test('sakomizu_fujisawa：①每场首次特殊卡 -1 费（最低 0、不可减费卡排除、打出才消耗）；②每回合首次特殊卡命中 +3', () => {
  {
    const { b } = newBattle(42109, { bonds: ['sakomizu_fujisawa'], mechId: 'sakomizu_phoenix' });
    prepEnemy(b, POKE);
    const twin1 = enemyCard('t1', 'twin_rapid_cannon');
    const twin2 = enemyCard('t2', 'twin_rapid_cannon');
    b.piles.hand = [twin1, twin2];
    b.v.energy = 20;
    assert.equal(b.costOf(twin1), 1, '2 费特殊卡首次 -1');
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.energy, 19, '按折后 1 费实际扣能量');
    assert.equal(b.costOf(twin2), 2, '用后本场不再减');
    // 与已有减费字段叠加：base2 - costDown1 - fujisawa1 = 0
    const { b: b2 } = newBattle(42110, { bonds: ['sakomizu_fujisawa'], mechId: 'sakomizu_phoenix' });
    b2.costDown = 1;
    assert.equal(b2.costOf(enemyCard('t', 'twin_rapid_cannon')), 0, '叠加普通减费后最低 0');
  }
  {
    const { b } = newBattle(42111, { bonds: ['sakomizu_fujisawa'], abilities: ['sakomizu_fujisawa'] });
    const e = prepEnemy(b, POKE);
    b.piles.hand = [enemyCard('s1', 'mx_special3'), enemyCard('s2', 'mx_special3')];
    b.v.energy = 20;
    b.hitChance = () => 1;
    const hp0 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp0 - e.hp, 8, '5 + 3 额外');
    const hp1 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp1 - e.hp, 5, '同回合第二次特殊卡命中不额外');
  }
});

test('sakomizu_takenaka：①每场首次耐久低于 50% +1 护盾强化；②每场首次 3 费及以上特殊卡后返还 1 点能量（energy 资源，不是能源状态）', () => {
  {
    const { b } = newBattle(42112, { bonds: ['sakomizu_takenaka'] });
    prepEnemy(b, POKE);
    b.v.block = 0;
    b.dealDamage(b.v, 160, { attack: true, attacker: b.enemies[0] });
    assert.ok(b.v.hp * 2 < b.v.maxHp);
    assert.equal(b.v.statuses.dexterity, 1);
    b.dealDamage(b.v, 5, { attack: true, attacker: b.enemies[0] });
    assert.equal(b.v.statuses.dexterity, 1, '每场首次低于 50% 只给一次');
  }
  {
    const { b } = newBattle(42113, { bonds: ['sakomizu_takenaka'], abilities: ['sakomizu_takenaka'] });
    prepEnemy(b, POKE);
    b.piles.hand = [enemyCard('s1', 'mx_special1'), enemyCard('s3', 'mx_special3'), enemyCard('s4', 'mx_special3')];
    b.v.energy = 30;
    b.hitChance = () => 1;
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.energy, 29, '1 费特殊卡：只扣 1，不触发返还');
    assert.equal(b.v.statuses.energy, undefined, '1 费特殊卡不触发');
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.energy, 27, '3 费特殊卡：29 - 3 + 1 = 27，返还 1 点可出牌能量');
    assert.equal(b.v.statuses.energy, undefined, '返还是 energy 资源，不产生 energy 状态');
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.energy, 24, '每场一次：27 - 3 = 24，不再返还');
    assert.equal(b.v.statuses.energy, undefined, '仍然没有 energy 状态');
  }
  {
    // 与「一起去吧」并存：返还 energy 资源不经过 addStatus，不能被额外 +1 / 多给 1 层能源状态
    const { b } = newBattle(42114, { bonds: ['sakomizu_takenaka'], abilities: ['sakomizu_takenaka'], passives: ['together'] });
    prepEnemy(b, POKE);
    b.piles.hand = [enemyCard('s3', 'mx_special3')];
    b.v.energy = 20;
    b.hitChance = () => 1;
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.energy, 18, '20 - 3 + 1 = 18；只返还 1 点，不因一起去吧再 +1');
    assert.equal(b.v.statuses.energy, undefined, '一起去吧只响应获得能源状态，此处不触发');
  }
  {
    // QA 复现场景（真实凤凰号）：2 费特殊卡不触发；3 费 meteor_rearm 结算后返还 1 点 energy 资源
    const { b } = newBattle(42115, { bonds: ['sakomizu_takenaka'], abilities: ['sakomizu_takenaka'], mechId: 'sakomizu_phoenix' });
    prepEnemy(b, POKE);
    b.piles.hand = [enemyCard('t1', 'twin_rapid_cannon'), enemyCard('r1', 'meteor_rearm')];
    b.v.energy = 40;
    b.hitChance = () => 1;
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.energy, 38, '2 费 twin：40 - 2 = 38，不触发返还');
    assert.equal(b.v.statuses.energy, undefined);
    assert.ok(b.playCard(0, b.enemies[0].uid).ok);
    assert.equal(b.v.energy, 36, '3 费 meteor_rearm：38 - 3 + 1 = 36，返还到 energy 资源');
    assert.equal(b.v.statuses.energy, undefined, '不留下 energy 状态');
  }
});

// =====================================================================
// 四、4 个迫水协战钩子（真实机体 id）
// =====================================================================

test('协战 defense_fighter_group：十字号每回合首次攻击卡命中，追加 3 点火力（多段只触发一次）', () => {
  const { b } = newBattle(43001, { mechId: 'sakomizu_cross' });
  const e = prepEnemy(b, POKE);
  b.piles.hand = [enemyCard('a1', 'mx_atk_multi'), enemyCard('a2', 'mx_atk_multi')];
  b.v.energy = 30;
  b.hitChance = () => 1;
  const hp0 = e.hp;
  assert.ok(b.playCard(0, e.uid).ok);
  assert.equal(hp0 - e.hp, 9, '多段本体 2×3=6 + 协战 3（只一次）');
  const hp1 = e.hp;
  assert.ok(b.playCard(0, e.uid).ok);
  assert.equal(hp1 - e.hp, 6, '同回合第二张攻击卡不再追加');
});

test('协战 phoenix_paint：凤凰号每回合首次受到攻击后 +3 护盾；多段只触发一次', () => {
  const { b } = newBattle(43002, { mechId: 'sakomizu_phoenix' });
  const e = prepEnemy(b, { id: 'mx_two', name: '两连击', damage: 1, times: 2, intent: 'attack' });
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  b.enemyAct(e);
  assert.equal(b.v.hp, b.v.maxHp - 1, '第 2 段被刚获得的 3 护盾吸收');
  assert.equal(b.v.block, 2, '只获得一次 3 护盾：3-1=2');
  b.enemyAct(e);
  assert.equal(b.v.block, 0, '同回合第二次受到攻击不再触发（两段各 -1 被打掉，之后无新护盾）');
});

test('协战 superluminal_device：超光速喷气威托每回合首次受到攻击后 +1 加速；多段只一次', () => {
  const { b } = newBattle(43003, { mechId: 'sakomizu_hyper_vtol' });
  const e = prepEnemy(b, { id: 'mx_two', name: '两连击', damage: 1, times: 2, intent: 'attack' });
  b.v.hp = b.v.maxHp;
  b.enemyAct(e);
  assert.equal(b.v.statuses.haste, 1);
  b.enemyAct(e);
  assert.equal(b.v.statuses.haste, 1, '同回合第二次受到攻击不再触发');
});

test('协战 meteor_dimension_dissolver：凤凰巢每场战斗首次光线攻击命中 +8 光线伤害（非光线不消耗机会）', () => {
  const { b } = newBattle(43004, { mechId: 'sakomizu_phoenix_nest' });
  const e = prepEnemy(b, POKE);
  b.piles.hand = [enemyCard('f1', 'mx_atk_fire'), enemyCard('l1', 'mx_atk_light'), enemyCard('l2', 'mx_atk_light')];
  b.v.energy = 30;
  b.hitChance = () => 1;
  let hp0 = e.hp;
  assert.ok(b.playCard(0, e.uid).ok);
  assert.equal(hp0 - e.hp, 5, '火力攻击不触发');
  hp0 = e.hp;
  assert.ok(b.playCard(0, e.uid).ok);
  assert.equal(hp0 - e.hp, 13, '5 + 8 光线额外伤害');
  hp0 = e.hp;
  assert.ok(b.playCard(0, e.uid).ok);
  assert.equal(hp0 - e.hp, 5, '每场首次光线命中才触发一次');
});

// =====================================================================
// 五、真实数据 smoke（content 已落地：6 台流星机体的随机窗口 / 二次解禁）
// =====================================================================

test('真实数据 smoke：凤凰号解禁 → 换卡 → 幻影飞行 → 二次解禁 → 第二窗口 → 原卡恢复', () => {
  const unlocked = db.cardList.length > 0 && db.config.mechs.some((m) => m.id === 'sakomizu_phoenix' && m.meteor?.rearm);
  if (!unlocked) return; // 数据尚未落地时此 smoke 自动跳过（fixture 已覆盖全部通用机制）
  const { b } = newBattle(44001, { mechId: 'sakomizu_phoenix' });
  prepEnemy(b, POKE);
  b.piles.draw = [];
  b.piles.discard = [];
  b.piles.exhaust = [];
  b.piles.hand = [enemyCard('u1', 'meteor_unlock'), enemyCard('r1', 'meteor_rearm'), enemyCard('t1', 'twin_rapid_cannon')];
  b.v.energy = 20;
  assert.equal(b.costOf(b.piles.hand[2]), 2, '普通特殊卡 2 费');
  assert.equal(b.costOf(b.piles.hand[0]), 3, '流星技术解禁 3 费且不可减费');
  assert.equal(b.playCard(0, b.enemies[0].uid).ok, true);
  assert.equal(b.meteorPending, true);
  b.endTurn();
  assert.equal(b.meteorActive, true);
  assert.equal(countId(b, 'twin_rapid_cannon'), 0);
  assert.equal(countId(b, 'meteor_blinger_fan') + countId(b, 'meteor_spacium_missile'), 2, '1 张原卡 → 2 张流星专属卡');
  assert.equal(countId(b, 'phantom_flight'), 1);
  const ri = b.piles.hand.findIndex((c) => c.id === 'meteor_rearm');
  assert.ok(ri >= 0);
  b.v.energy = 3;
  assert.ok(b.playCard(ri).ok);
  assert.equal(b.meteorUnlockLimit, 2);
  b.endTurn();
  assert.equal(b.meteorActive, false);
  assert.equal(countId(b, 'twin_rapid_cannon'), 1);
  assert.equal(countId(b, 'meteor_blinger_fan') + countId(b, 'meteor_spacium_missile'), 0);
  const ui = b.piles.hand.findIndex((c) => c.id === 'meteor_unlock');
  assert.ok(ui >= 0, '二次解禁后解禁牌返回手牌');
  b.v.energy = 3;
  assert.ok(b.playCard(ui).ok);
  assert.equal(b.meteorUnlockUsed, 2);
  b.endTurn();
  assert.equal(b.meteorActive, true, '第二个流星技术窗口');
  b.endTurn();
  assert.equal(b.meteorActive, false);
  assert.equal(countId(b, 'twin_rapid_cannon'), 1);
  assert.equal(countId(b, 'phantom_flight'), 0);
});
