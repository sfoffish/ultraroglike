// UGM-BALANCE-02 + HAWK3-ASSIST-01-QA · 同批数据改动独立验收
// 运行：node --test tests/ugm-hawk-balance-acceptance.mjs
// 只读产品，直接驱动真实 Battle/Run/配置；不修改 data/js/assets/docs。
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
const mech = (id) => db.config.mechs.find((m) => m.id === id);
const AMOEBA = 'amoeba_overflow';
const EVADES = (n, tag = 'qev') => Array.from({ length: n }, (_, i) => ({ uid: `${tag}${i}`, id: 'evade', mode: 'vehicle' }));

function battle(seed, opts = {}) {
  const run = new Run(db, seed, {
    protagonist: opts.protagonist || 'yamato_takeshi',
    mechId: opts.mechId || 'ugm_space7',
    passives: opts.passives || [],
    bonds: opts.bonds || [],
  });
  const b = new Battle({
    run,
    db,
    rng: new Rng(seed * 17 + 3),
    encounter: db.encounters.find((x) => x.id === (opts.encounterId || 'e1_gorzan')),
  });
  b.start();
  b.critChanceOf = () => 0;
  b.hitChance = () => 1;
  b.rng.next = () => 0.999;
  return { run, b };
}

function amebaCount(b) {
  return ['hand', 'draw', 'discard', 'exhaust'].reduce((n, k) => n + (b.piles[k] || []).filter((c) => c.id === AMOEBA).length, 0);
}

// ============ UGM 数据 / 文案 ============
test('UGM 数据：erosion删除hpPct且文案不再说4%最大耐久；手牌惩罚3/弃牌+1仍在；R1=20', () => {
  const ugm = mech('ugm_space7');
  assert.equal(Object.hasOwn(ugm.erosion, 'hpPct'), false, 'erosion 不应再有 hpPct');
  assert.equal(ugm.erosion.card, AMOEBA);
  assert.equal(ugm.erosion.handPenalty, 3);
  assert.equal(ugm.erosion.desc.includes('4%'), false, 'erosion desc 不应再说4%');
  assert.equal(ugm.erosion.desc.includes('最大耐久'), false);
  assert.ok(ugm.erosion.desc.includes('每回合结束时将 1 张外溢阿米巴加入弃牌堆'));
  assert.ok(ugm.erosion.desc.includes('每张仍在手牌中的外溢阿米巴使自身失去 3 点耐久'));
  assert.equal(db.config.mechs.filter((m) => m.erosion).map((m) => m.id).join(','), 'ugm_space7', '仅太空七号有侵蚀');

  const r1 = db.cards.get('ugm_r1_missile');
  const eff = r1.effects.find((e) => e.type === 'delayed_strike');
  assert.equal(eff.kind, 'r1_missile');
  assert.equal(eff.amount, 20, 'R1实际效果amount=20');
  assert.equal(eff.damageType, 'firepower');
  assert.ok(r1.text.includes('20 点火力伤害'));
  assert.equal(r1.text.includes('16'), false, 'R1文案无旧16');
  assert.ok(raw.cards.cards.some((c) => c.id === 'ugm_r1_missile' && JSON.stringify(c).includes('"amount":20')));

  const assist = ugm.assist;
  assert.equal(assist.id, 'ugm_space_support');
  assert.ok(assist.desc.includes('65%') && assist.desc.includes('30%'));
  for (const piece of ['3 层力量', '3 层能源', '3 层炮火', '3 层加速']) assert.ok(assist.desc.includes(piece), `UGM声援desc应写${piece}`);
  assert.ok(assist.desc.includes('各获得'));
  assert.ok(assist.desc.includes('随机移除') && assist.desc.includes('1 张外溢阿米巴'));
  assert.equal(assist.desc.includes('获得 1 层力量'), false, '旧1层力量文案已移除');
});

// ============ UGM 阿米巴侵蚀 ============
test('UGM 侵蚀真endTurn：0张手牌阿米巴血量不掉4%；弃牌仍+1；手牌两张各扣3并正常弃牌', () => {
  // 0 张手牌阿米巴：160→160（不再扣4%=6），弃牌仍+1
  {
    const { b } = battle(701);
    b.enemyAct = () => {};
    Object.assign(b.v, { maxHp: 160, hp: 160, block: 0, statuses: {} });
    b.piles.hand = []; b.piles.discard = []; b.piles.exhaust = [];
    b.piles.draw = EVADES(30, 'qzero');
    b.endTurn();
    assert.equal(b.v.hp, 160, '0张手牌阿米巴：无4%最大耐久损失、无兜底1损伤');
    assert.equal(b.piles.discard.filter((c) => c.id === AMOEBA).length, 1, '仍向弃牌堆加入1张阿米巴');
    assert.ok(b.fx.some((f) => f.kind === 'assist' && f.id === 'amoeba_erosion'));
  }
  // 2 张手牌阿米巴 + 1张其他：只扣2×3=6；原弃牌1 + 新加入1 + 2张手牌正常弃牌 = 4张
  {
    const { b } = battle(702);
    b.enemyAct = () => {};
    Object.assign(b.v, { maxHp: 160, hp: 100, block: 0, statuses: {} });
    b.piles.hand = [
      { uid: 'amH1', id: AMOEBA, mode: 'vehicle' },
      { uid: 'amH2', id: AMOEBA, mode: 'vehicle' },
      { uid: 'notAm', id: 'laser', mode: 'vehicle' },
    ];
    b.piles.discard = [{ uid: 'amOld', id: AMOEBA, mode: 'vehicle' }];
    b.piles.exhaust = [];
    b.piles.draw = EVADES(40, 'qtwo');
    b.endTurn();
    assert.equal(b.v.hp, 94, '手牌2张阿米巴：100→94（各扣3；不再额外4%）');
    assert.equal(b.piles.discard.filter((c) => c.id === AMOEBA).length, 4, '原弃牌1+回合新增1+手牌2正常弃牌=4');
    assert.equal(b.piles.hand.some((c) => c.id === AMOEBA), false, '手牌阿米巴回合末正常进入弃牌堆');
    assert.equal(b.piles.discard.some((c) => c.id === 'laser'), true, '其他手牌照常弃');
    const erosionLoss = b.fx.filter((f) => f.kind === 'damage' && f.sources?.includes('外溢阿米巴')).reduce((n, f) => n + f.amount, 0);
    assert.equal(erosionLoss, 6, '实际伤害记录=每张3，共2张');
  }
});

test('UGM 侵蚀不影响其他机体：普通机体持有 amoeba 手牌不触发侵蚀的3点/新增', () => {
  const { b } = battle(703, { mechId: 'falcon1', protagonist: 'daigo' });
  b.enemyAct = () => {};
  assert.equal(b.mech.erosion, undefined);
  Object.assign(b.v, { maxHp: 160, hp: 100, block: 0, statuses: {} });
  b.piles.hand = [
    { uid: 'otherAm1', id: AMOEBA, mode: 'vehicle' },
    { uid: 'otherAm2', id: AMOEBA, mode: 'vehicle' },
  ];
  b.piles.discard = []; b.piles.exhaust = [];
  b.piles.draw = EVADES(30, 'qother');
  b.endTurn();
  assert.equal(b.v.hp, 100, '非太空七号不因手牌阿米巴扣耐久');
  assert.equal(b.piles.discard.filter((c) => c.id === AMOEBA).length, 2, '只正常弃掉原有2张，不额外新增');
});

// ============ UGM R-1 导弹 ============
test('UGM R1在途：真playCard→不立即伤；真endTurn→下一回合开始全体各20；炮火/暴击照常用普通规则', () => {
  // 基准：全体存活敌人各掉20，且只是延迟到下一回合开始。
  {
    const { b } = battle(711, { encounterId: 'e1_gorzan_melba' });
    assert.ok(b.enemies.length >= 2);
    b.enemyAct = () => {};
    for (const e of b.enemies) Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {}, alive: true });
    b.v.statuses = {}; b.v.energy = 99;
    b.piles.hand = [{ uid: 'r1q', id: 'ugm_r1_missile', mode: 'vehicle' }];
    b.piles.exhaust = [];
    const before = b.enemies.map((e) => e.hp);
    const r = b.playCard(0);
    assert.equal(r.ok, true);
    assert.deepEqual(b.enemies.map((e) => e.hp), before, '打出的当回合不立即伤');
    assert.equal(b.pendingTurnStart.length, 1);
    assert.equal(b.pendingTurnStart[0].amount, 20);
    assert.equal(b.piles.exhaust.some((c) => c.id === 'ugm_r1_missile'), true, 'R1使用后消耗');
    b.endTurn();
    assert.equal(b.pendingTurnStart.length, 0, '下一回合开始已结算');
    assert.deepEqual(b.enemies.map((e) => e.hp), before.map((n) => n - 20), '每个敌人各20火力，共命中全体');
  }
  // 普通炮火+4：先出火力整备得fresh炮火4，再出R1；下一回合每敌24（证明走normal firepower，不是写死20）。
  {
    const { b } = battle(712, { encounterId: 'e1_gorzan_melba' });
    b.enemyAct = () => {};
    for (const e of b.enemies) Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {}, alive: true });
    b.v.statuses = {}; b.v.energy = 99;
    b.piles.hand = [
      { uid: 'r1_fp_tune', id: 'fire_tune', mode: 'vehicle' },
      { uid: 'r1_fp_missile', id: 'ugm_r1_missile', mode: 'vehicle' },
    ];
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.v.statuses.firepower, 4);
    assert.equal(b.playCard(0).ok, true);
    const before = b.enemies.map((e) => e.hp);
    b.endTurn();
    assert.equal(b.v.statuses.firepower, 4, '前一出牌的炮火fresh未在当回合掉');
    assert.deepEqual(b.enemies.map((e) => e.hp), before.map((n) => n - 24), '20基础 + 4炮火 = 每敌24');
  }
  // 暴击：令下一回合导弹的vehicleDamage正常必暴击，伤害应等于调用普通vehicleDamage的基准（不另写死）。
  {
    const { b } = battle(713, { encounterId: 'e1_gorzan_melba' });
    b.enemyAct = () => {};
    for (const e of b.enemies) Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {}, alive: true });
    b.v.statuses = {}; b.v.energy = 99;
    b.piles.hand = [{ uid: 'r1_crit', id: 'ugm_r1_missile', mode: 'vehicle' }];
    assert.equal(b.playCard(0).ok, true);
    const e0 = b.enemies[0];
    const normalCrit = b.vehicleDamage(20, e0, 'firepower'); // 此时crit函数仍0
    b.critChanceOf = () => 100;
    const critDamage = b.vehicleDamage(20, e0, 'firepower');
    assert.ok(critDamage > normalCrit, '暴击伤害应高于普通伤害');
    assert.equal(b.critChanceOf(b.v), 100);
    b.endTurn();
    assert.deepEqual(b.enemies.map((e) => e.hp), [1000 - critDamage, 1000 - critDamage], `必暴击时全体按普通vehicleDamage暴击结果=${critDamage}`);
  }
});

// ============ UGM 的声援 ============
test('UGM声援：真playCard首次65%→四状态各3且fresh、随机移除一张；二次30%叠到各6仍fresh；随后正常衰减', () => {
  const { b } = battle(721);
  b.enemyAct = () => {};
  const e = b.enemies[0]; Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  Object.assign(b.v, { maxHp: 160, hp: 110, block: 0, statuses: {}, energy: 99 });
  b.piles.hand = [{ uid: 'ugm_sd1', id: 'self_destruct', mode: 'vehicle' }];
  b.piles.discard = [{ uid: 'ugm_am_c', id: AMOEBA, mode: 'vehicle' }];
  b.piles.exhaust = [];
  b.piles.draw = [...EVADES(30, 'qugm'), { uid: 'ugm_am_d1', id: AMOEBA, mode: 'vehicle' }, { uid: 'ugm_am_d2', id: AMOEBA, mode: 'vehicle' }, { uid: 'ugm_am_d3', id: AMOEBA, mode: 'vehicle' }];
  const keys = ['strength', 'energy', 'firepower', 'haste'];
  const am0 = amebaCount(b);
  assert.equal(am0, 4);

  let r = b.playCard(0, e.uid);
  assert.equal(r.ok, true);
  assert.equal(b.v.hp, 100, '110-10：高于30%且≤65%(104)，只触发第一次');
  assert.equal(b.ugmSpaceSupport65Used, true);
  assert.equal(b.ugmSpaceSupport30Used, false);
  for (const k of keys) {
    assert.equal(b.v.statuses[k], 3, `65%：${k} 3层`);
    assert.equal(b.v.freshStatuses.has(k), true, `65%：${k} 出牌中触发应fresh`);
  }
  assert.equal(amebaCount(b), am0 - 1, '65%声援随机移除1张阿米巴');
  assert.ok(b.fx.some((f) => f.kind === 'assist' && f.id === 'ugm_space_support' && ['力量 +3', '能源 +3', '炮火 +3', '加速 +3', '移除 1 张阿米巴'].every((part) => f.text.includes(part))), '声援反馈准确列出四状态各+3+移除1张');

  b.endTurn();
  for (const k of keys) assert.equal(b.v.statuses[k], 3, `65%声援fresh：当回合endTurn仍3（${k}）`);
  assert.equal(b.v.hp, 100, '侵蚀仅新增弃牌阿米巴，本回合手牌无阿米巴不掉血');
  assert.equal(amebaCount(b), am0, '侵蚀在回合末又正常+1张阿米巴');

  // 第二个阈值：下一回合出牌再次自损10，50→40（≤48=30%），四状态3→6且再次fresh，再移除1张。
  b.v.hp = 50; b.v.energy = 99; b.v.block = 0;
  b.piles.hand = [{ uid: 'ugm_sd2', id: 'self_destruct', mode: 'vehicle' }];
  const amBefore2 = amebaCount(b);
  r = b.playCard(0, e.uid);
  assert.equal(r.ok, true);
  assert.equal(b.v.hp, 40);
  assert.equal(b.ugmSpaceSupport65Used, true, '65%已用不重复');
  assert.equal(b.ugmSpaceSupport30Used, true, '首次降至30%以下触发第二次');
  for (const k of keys) {
    assert.equal(b.v.statuses[k], 6, `30%叠加：${k} 3+3=6`);
    assert.equal(b.v.freshStatuses.has(k), true, `30%声援：${k} 仍fresh`);
  }
  assert.equal(amebaCount(b), amBefore2 - 1, '30%声援再随机移除1张阿米巴');
  b.endTurn();
  for (const k of keys) assert.equal(b.v.statuses[k], 6, `30%声援fresh：当回合endTurn仍6（${k}）`);
  // 再损血不跨已触发阈值重复加
  const stable = Object.fromEntries(keys.map((k) => [k, b.v.statuses[k]]));
  b.applyDirectLoss(b.v, 5, 'qa');
  for (const k of keys) assert.equal(b.v.statuses[k], stable[k], `${k}：已触发的声援不重复`);
  b.endTurn();
  for (const k of keys) assert.equal(b.v.statuses[k], 5, `下一次endTurn正常6→5（${k}）`);
  // 注意第二/三次 endTurn 会由侵蚀补充阿米巴；手牌里的抽牌可能含 ameba? 仅确认没有触发第三次声援层数重复即可。
});

test('UGM声援：非该机不触发；UGM的65%/30%各只一次且空牌堆移除不崩溃', () => {
  // 非太空七号即使血量跨两个阈值也无状态/无移除
  const other = battle(731, { mechId: 'falcon1', protagonist: 'daigo' }).b;
  Object.assign(other.v, { maxHp: 160, hp: 160, block: 0, statuses: {} });
  other.applyDirectLoss(other.v, 60, 'qa');
  assert.equal(other.ugmSpaceSupport65Used, false);
  assert.equal(other.ugmSpaceSupport30Used, false);
  for (const k of ['strength', 'energy', 'firepower', 'haste']) assert.equal(other.v.statuses[k], undefined, `非该机不应获得${k}`);
  // 太空七号：无任何阿米巴时仍给3状态且不崩
  const { b } = battle(732);
  b.piles.hand = []; b.piles.discard = []; b.piles.draw = EVADES(10, 'qnone'); b.piles.exhaust = [];
  Object.assign(b.v, { maxHp: 160, hp: 160, block: 0, statuses: {} });
  b.applyDirectLoss(b.v, 60, 'qa');
  assert.equal(b.ugmSpaceSupport65Used, true);
  for (const k of ['strength', 'energy', 'firepower', 'haste']) assert.equal(b.v.statuses[k], 3);
  assert.equal(b.fx.some((f) => f.kind === 'assist' && f.id === 'ugm_space_support'), true);
});

// ============ HAWK3 数据 / 图鉴来源 / 派生 deck ============
test('HAWK3 数据：assist=地底战车能源支援，deck9张且仅1张艾梅利姆，无windom；三号改完全不动', () => {
  const hawk3 = mech('hawk3');
  const expectedDeck = ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'hawk_alpha_beam', 'hawk_emerium'];
  assert.deepEqual(hawk3.deck, expectedDeck, 'hawk3 deck顺序/张数应为最终9张');
  assert.equal(hawk3.deck.length, 9);
  assert.equal(hawk3.deck.filter((id) => id === 'hawk_emerium').length, 1);
  assert.equal(hawk3.deck.includes('hawk_windom'), false, 'hawk3不再有 hawk_windom');
  assert.deepEqual(hawk3.special, ['hawk_emerium']);
  assert.equal(hawk3.name, '奥特飞鹰三号');
  assert.deepEqual(hawk3.assist, {
    id: 'ground_tank_energy_support',
    name: '地底战车能源支援',
    desc: '卡组获得一张「艾梅利姆能量供给」（1 费：为自身赋予 6 层能源）。',
  });
  assert.equal(JSON.stringify(hawk3).includes('hawk_windom'), false);
  assert.equal(JSON.stringify(hawk3).includes('乌英达姆'), false);
  assert.equal(JSON.stringify(hawk3).includes('地底战车能源支援'), true);
  const em = db.cards.get('hawk_emerium');
  assert.equal(em.name, '艾梅利姆能量供给');
  assert.equal(em.cost, 1);
  assert.equal(em.mode, 'vehicle');
  assert.equal(em.text, '为自身赋予 6 层能源。');
  assert.deepEqual(em.effects, [{ type: 'status_self', status: 'energy', amount: 6 }]);
  // 三号改（以及乌英达姆电击）完全保持原样。
  const kai = mech('hawk3_kai');
  assert.deepEqual(kai.deck, ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'hawk_missile', 'hawk_windom', 'hawk_windom']);
  assert.equal(kai.deck.length, 10);
  assert.equal(kai.deck.filter((id) => id === 'hawk_windom').length, 2);
  assert.equal(kai.deck.includes('hawk_emerium'), false);
  assert.equal(kai.deck.includes('hawk_missile'), true);
  assert.deepEqual(kai.special, ['hawk_missile']);
  assert.equal(kai.assist.id, 'windom');
  assert.equal(kai.assist.name, '乌英达姆');
  assert.ok(kai.assist.desc.includes('乌英达姆电击'));
  assert.equal(kai.assist.desc.includes('艾梅利姆'), false);
  assert.equal(kai.assist.desc.includes('地底战车'), false);
});

test('HAWK3 Run派生与图鉴数据源：run.deck 9张且currentAssist为新协战；旧id无js引用；Codex源显示新名称', () => {
  const run = new Run(db, 88001, { protagonist: 'dan_moroboshi', mechId: 'hawk3', bonds: [], passives: [] });
  assert.equal(run.deck.length, 9, '派生run.deck=9张');
  assert.deepEqual(run.deck.map((c) => c.id), ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'hawk_alpha_beam', 'hawk_emerium']);
  assert.equal(run.currentAssist.id, 'ground_tank_energy_support');
  assert.equal(run.currentAssist.name, '地底战车能源支援');
  assert.equal(run.currentAssist.desc.includes('艾梅利姆能量供给'), true);
  assert.equal(run.deck.some((c) => c.id === 'hawk_windom'), false);
  const kaiRun = new Run(db, 88002, { protagonist: 'dan_moroboshi', mechId: 'hawk3_kai', bonds: [], passives: [] });
  assert.equal(kaiRun.deck.length, 10);
  assert.equal(kaiRun.currentAssist.id, 'windom');
  assert.equal(kaiRun.deck.filter((c) => c.id === 'hawk_windom').length, 2);
  // 图鉴不是单独的硬编码表：codex mech列表来自 config.mechs 的 name + assist.name，mechDetail desc来自m.assist.desc。
  const codexSource = fs.readFileSync(path.join(root, 'js/ui/screens/codex.js'), 'utf8');
  assert.ok(codexSource.includes('(db.config.mechs || []).map'));
  assert.ok(codexSource.includes('sub: m.assist ? m.assist.name'));
  assert.ok(codexSource.includes("m.assist?.desc || ''"));
  // js 无旧 assist id或本协战卡id硬编码分支；全部由数据驱动即可用于三号。
  const jsFiles = [];
  function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) jsFiles.push(p); } }
  walk(path.join(root, 'js'));
  for (const id of ['ground_tank_energy_support', 'hawk3_assist', 'windom']) {
    const hits = jsFiles.filter((p) => fs.readFileSync(p, 'utf8').includes(id));
    assert.deepEqual(hits, [], `js不应硬编码旧/新协战id ${id}`);
  }
  // 旧“两张乌英达姆电击/乌英达姆协战”文案仅属于三号改；三号 data 内不存在。
  assert.equal(JSON.stringify(mech('hawk3')).includes('两张'), false);
});

test('HAWK3 真实Battle：能量支援卡6层能源可出牌生效，fresh撑过当回合；三号改牌堆保留两张windom', () => {
  // 用实际 Battle 的起始手牌/牌堆检查派生卡存在，并消费新协战卡验证描述中的“6层能源”。
  const { b } = battle(881, { mechId: 'hawk3', protagonist: 'dan_moroboshi' });
  const allCards = () => ['hand', 'draw', 'discard', 'exhaust'].flatMap((k) => b.piles[k].map((c) => c.id));
  assert.equal(allCards().filter((id) => id === 'hawk_emerium').length, 1, 'Battle初始牌堆里恰好1张艾梅利姆');
  assert.equal(allCards().filter((id) => id === 'hawk_windom').length, 0, 'Battle初始牌堆无windom电击');
  assert.equal(allCards().length, 9, '战斗初始牌堆总数9');
  const e = b.enemies[0]; Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {} });
  b.enemyAct = () => {};
  b.v.statuses = {}; b.v.energy = 99;
  b.piles.hand = [{ uid: 'qa_em', id: 'hawk_emerium', mode: 'vehicle' }];
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.statuses.energy, 6, '艾梅利姆能量供给：自身获得6层能源');
  assert.equal(b.v.freshStatuses.has('energy'), true, '卡牌的6层能源属于出牌获得，当回合fresh');
  b.endTurn();
  assert.equal(b.v.statuses.energy, 6, '出牌当回合endTurn后仍6层（next会衰减）');
  b.endTurn();
  assert.equal(b.v.statuses.energy, 5, '下一次endTurn正常6→5');
  // 三号改牌堆仍是旧10张带2张windom；其助手仍windom。
  const { b: kb } = battle(882, { mechId: 'hawk3_kai', protagonist: 'dan_moroboshi' });
  const kaiCards = ['hand', 'draw', 'discard', 'exhaust'].flatMap((k) => kb.piles[k].map((c) => c.id));
  assert.equal(kaiCards.length, 10);
  assert.equal(kaiCards.filter((id) => id === 'hawk_windom').length, 2);
  assert.equal(kaiCards.includes('hawk_emerium'), false);
});
