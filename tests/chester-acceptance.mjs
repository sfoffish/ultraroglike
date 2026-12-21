// CHESTER-Q1 · 独立验收脚本（QA；不复用 engine.test.mjs 的断言）
// 运行：node tests/chester-acceptance.mjs
// 使用内存中的测试替身（正式数据仍 locked、无 nexus 模板）；不修改任何产品代码/数据。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { buildDatabase, cardView, ultraList } from '../js/core/data.js';
import { Run } from '../js/core/run.js';
import { Battle } from '../js/core/battle.js';
import { Rng } from '../js/core/rng.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const key of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) {
  raw[key] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${key}.json`), 'utf8'));
}
const dbReal = buildDatabase(raw);
// 仅本进程内：给两位仍锁定的宿主克隆一个可用 ultra 模板；不触碰 dbReal/raw/正式数据。
const db = {
  ...dbReal,
  config: {
    ...dbReal.config,
    protagonists: dbReal.config.protagonists.map((p) =>
      p.id === 'himeya_jun' || p.id === 'chigusa_ren' ? { ...p, ultra: 'ultraman' } : p),
  },
};
const enc = (id) => db.encounters.find((e) => e.id === id);
const norm = (s) => String(s ?? '').replace(/\s+/g, '');

let passed = 0;
const failures = [];
function check(name, condition, detail = '') {
  if (condition) {
    passed++;
    console.log(`PASS  ${name}`);
  } else {
    failures.push({ name, detail });
    console.log(`FAIL  ${name}${detail ? ` :: ${detail}` : ''}`);
  }
}
function checkEq(name, actual, expected) {
  const ok = isDeepStrictEqual(actual, expected);
  check(name, ok, ok ? '' : `实际=${JSON.stringify(actual)} 期望=${JSON.stringify(expected)}`);
}
function info(message) {
  console.log(`INFO  ${message}`);
}

let handSeq = 0;
function giveHand(b, ids) {
  b.piles.hand = ids.map((id) => ({ uid: `qa_${++handSeq}`, id, mode: b.phase === 'tiga' ? 'tiga' : 'vehicle' }));
  if (b.actor) b.actor.energy = 99;
}
function plainFoe(b, patch = {}) {
  const e = b.enemies[0];
  Object.assign(e, { hp: 5000, maxHp: 5000, def: 0, block: 0, statuses: {}, tags: [], isPlayer: false }, patch);
  return e;
}
function startBattle(dbx, run, encounter, seed = 7) {
  const b = new Battle({ run, encounter, db: dbx, rng: new Rng(seed) });
  b.start();
  b.critChanceOf = () => 0;
  return b;
}
function newQBattle(dbx, seed, protagonist, mechId, extra = {}) {
  const run = extra.run || new Run(dbx, seed, {
    protagonist,
    mechId,
    bonds: extra.bonds || [],
    passives: extra.passives || [],
  });
  if (extra.abilities) {
    for (const id of extra.abilities) run.bondAbilities.push(id);
  }
  const b = startBattle(dbx, run, extra.encounter || enc('e1_gorzan'), seed * 3 + 1);
  return { run, b };
}
function killAll(b, attacker) {
  for (const e of [...b.aliveEnemies()]) b.dealDamage(e, 999999, { attack: true, attacker });
}

// ---------- 0. 正式数据范围边界（不因替身/验收而改变） ----------
for (const id of ['himeya_jun', 'chigusa_ren']) {
  const p = dbReal.config.protagonists.find((x) => x.id === id);
  check(`${id} 正式配置仍 locked:true / enabled:false / 内容制作中 / 无 ultra`,
    p?.locked === true && p?.enabled === false && p?.lockNote === '内容制作中' && p?.ultra === undefined);
}
check('正式 config 无 nexus 模板；ultraList 为 13 个（加入杰克、艾斯、泰罗、雷欧与高斯）', !Object.keys(dbReal.config).some((k) => /nexus/i.test(k)) && ultraList(dbReal).length === 13);
check('正式敌人没有任何 异生兽 标签（本轮只与 fixture 验证）',
  [...dbReal.enemies.values()].every((e) => !(e.tags || []).includes('异生兽')));
const newBondIds = new Set(['chigusa_nonomiya', 'chigusa_komon', 'chigusa_nagi', 'chigusa_kirazawa', 'chigusa_umimoto',
  'chigusa_mizuhara', 'himeya_sera', 'himeya_komon', 'himeya_nagi', 'himeya_kirazawa', 'himeya_sakuta', 'himeya_negoro']);
check('切斯特相关羁绊的招募事件已补齐', [...newBondIds].every((id) => dbReal.eventList.some((e) => e.bond === id)));
check('正式 6 张新卡 art 文件存在', ['abylock_missile', 'strike_vanisher', 'mega_cannon_vanisher',
  'ultimate_vanisher_charge', 'ultimate_vanisher_shot', 'hyper_strike_vanisher']
  .every((id) => fs.existsSync(path.join(root, 'assets/art/cards', `${id}.png`))));

// ---------- 1. 旧档兼容 / 新字段往返 ----------
{
  const baseRun = new Run(dbReal, 9101, { protagonist: 'daigo', mechId: 'falcon1' });
  const saved = baseRun.toJSON();
  const old = JSON.parse(JSON.stringify(saved));
  delete old.bondProgress;
  delete old.ultraHp;
  const oldLoaded = Run.fromJSON(dbReal, old);
  check('旧档缺 bondProgress / ultraHp 仍可加载', Boolean(oldLoaded));
  checkEq('旧档缺省 bondProgress = {}', oldLoaded?.bondProgress, {});
  check('旧档缺省 ultraHp = null', oldLoaded?.ultraHp === null);
  check('SAVE_VERSION 未升级（仍为 2）', saved.v === 2 && old.v === 2);
  const oldRound = Run.fromJSON(dbReal, JSON.parse(JSON.stringify(oldLoaded.toJSON())));
  checkEq('旧档加载后再往返保持空进度/空耐久', { bondProgress: oldRound.bondProgress, ultraHp: oldRound.ultraHp },
    { bondProgress: {}, ultraHp: null });
  const nr = new Run(db, 9102, { protagonist: 'himeya_jun', mechId: 'chester_hyper_strike', passives: [] });
  nr.ultraHp = 55;
  nr.bondProgress = { himeya_negoro: { species: ['gorzan', 'zoga'] }, chigusa_umimoto: { victories: 2 } };
  const payload = nr.toJSON();
  check('新存档写出 bondProgress 字段', 'bondProgress' in payload);
  const rt = Run.fromJSON(db, JSON.parse(JSON.stringify(payload)));
  checkEq('新字段往返：ultraHp/bondProgress', { ultraHp: rt.ultraHp, bondProgress: rt.bondProgress },
    { ultraHp: 55, bondProgress: { himeya_negoro: { species: ['gorzan', 'zoga'] }, chigusa_umimoto: { victories: 2 } } });
  const bad = JSON.parse(JSON.stringify(payload));
  bad.bondProgress = { chigusa_umimoto: { victories: '3' }, himeya_negoro: { species: ['zoga', 7, 'zoga', ''] } };
  const fixed = Run.fromJSON(db, bad);
  checkEq('bondProgress 坏类型安全归一化', fixed.bondProgress,
    { chigusa_umimoto: { victories: 0 }, himeya_negoro: { species: ['zoga'] } });
}

// ---------- 2. 测试替身端到端：变身/继承/最终 Boss/充能清除/胜利治疗 ----------
{
  const run = new Run(db, 9201, { protagonist: 'himeya_jun', mechId: 'chester_hyper_strike', passives: [] });
  run.ultraHp = 7;
  const b = startBattle(db, run, enc('e1_gorzan'), 9202);
  b.fuel = 0;
  b.beginPlayerTurn();
  check('真实切斯特 T4：燃油耗尽直接变身、不补给、不坠毁',
    b.phase === 'tiga' && b.refueling === false && b.forcedTransform === false);
  check('替身确为内存模板而非默认迪迦', b.ultraCfg === db.config.ultraman && b.ultraCfg !== db.config.tiga);
  checkEq('非最终战从 ultraHp 继承（min 上限）', b.tiga.hp, Math.min(run.tigaMaxHp, 7));
  b.tiga.hp = 77;
  killAll(b, b.tiga);
  check('奥特曼阶段击败敌人→won', b.phase === 'won');
  b.finish();
  checkEq('finish 同步 ultraHp = 77', run.ultraHp, 77);
  const restored = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
  checkEq('存档往返保留 ultraHp=77', restored.ultraHp, 77);
  const next = startBattle(db, restored, enc('e1_gorzan'), 9203);
  next.fuel = 0;
  next.beginPlayerTurn();
  check('下一场燃油耗尽接续变身并继承 77 耐久', next.phase === 'tiga' && next.tiga.hp === 77);

  const chargeRun = new Run(db, 9204, { protagonist: 'himeya_jun', mechId: 'chester_hyper_strike', passives: [] });
  const cb = startBattle(db, chargeRun, enc('e1_gorzan'), 9205);
  cb.v.statuses.ultimate_ray_charge = 1;
  cb.v.freshStatuses = new Set(['ultimate_ray_charge']);
  cb.fuel = 0;
  cb.beginPlayerTurn();
  check('终极射线充能在变身时清除（不继承至奥特曼）',
    cb.phase === 'tiga' && cb.tiga.statuses.ultimate_ray_charge === undefined && cb.v.statuses.ultimate_ray_charge === undefined);

  for (const [host, eid] of [['himeya_jun', 'e3_final'], ['himeya_jun', 'e4_final'],
    ['chigusa_ren', 'e3_final'], ['chigusa_ren', 'e4_final']]) {
    const fr = new Run(db, 9210, { protagonist: host, mechId: 'chester_hyper_strike', passives: [] });
    fr.ultraHp = 7;
    const fb = startBattle(db, fr, enc(eid), 9211);
    fb.fuel = 0;
    fb.beginPlayerTurn();
    check(`${host}/${eid} 变身时奈克瑟斯回满`, fb.phase === 'tiga' && fb.tiga.hp === fb.tiga.maxHp && fb.tiga.hp === fr.tigaMaxHp);
  }
}

// ---------- 3. 测试替身端到端：T4 机体胜利治疗 + 海本普通/进阶链 ----------
{
  const run = new Run(db, 9230, { protagonist: 'himeya_jun', mechId: 'chester_hyper_strike', passives: [] });
  run.ultraHp = 100;
  const b = startBattle(db, run, enc('e1_gorzan'), 9231);
  killAll(b, b.v);
  check('机体阶段击败敌人→won 且未进入奥特曼', b.phase === 'won' && b.tiga == null);
  b.finish();
  const max = run.tigaMaxHp;
  const t4 = Math.max(1, Math.floor((max * 3) / 100));
  checkEq('T4 机体阶段胜利恢复 3% 奈克瑟斯最大耐久', run.ultraHp, Math.min(max, 100 + t4));
  const after = run.ultraHp;
  b.finish();
  checkEq('finish 重复调用不重复治疗', run.ultraHp, after);
  const nullRun = new Run(db, 9232, { protagonist: 'himeya_jun', mechId: 'chester_hyper_strike', passives: [] });
  const nb = startBattle(db, nullRun, enc('e1_gorzan'), 9233);
  killAll(nb, nb.v);
  nb.finish();
  check('ultraHp 未初始化（null）时 3% 治疗无收益且保持 null', nullRun.ultraHp === null);

  const cr = new Run(db, 9240, { protagonist: 'chigusa_ren', mechId: 'chester_hyper_strike', passives: [], bonds: ['chigusa_umimoto'] });
  cr.bondAbilities.push('chigusa_umimoto');
  const cmax = cr.tigaMaxHp;
  const start = Math.floor(cmax * 0.49);
  cr.ultraHp = start;
  const cb = startBattle(db, cr, enc('e1_gorzan'), 9241);
  killAll(cb, cb.v);
  cb.finish();
  const adv = Math.max(1, Math.floor((cmax * 6) / 100));
  const umi = Math.max(1, Math.floor((cmax * 2) / 100));
  const ct4 = Math.max(1, Math.floor((cmax * 3) / 100));
  let expected = Math.min(cmax, start + ct4 + umi);
  checkEq('同次机体胜利：T4 3% + 海本普通 2% 按治疗前快照叠加', cr.ultraHp, expected);
  check('finish 不代替 recordVictory 计数海本进阶', cr.bondProgress?.chigusa_umimoto === undefined);
  for (let i = 1; i <= 3; i++) {
    cr.recordVictory();
    if (i === 3) expected = Math.min(cmax, expected + adv);
    check(`海本进阶：第 ${i} 胜计数=${i}，${i === 3 ? '第 3 胜恢复 6%' : '前两胜不治疗'}`,
      cr.bondProgress.chigusa_umimoto.victories === i && cr.ultraHp === expected,
      `victories=${cr.bondProgress?.chigusa_umimoto?.victories} hp=${cr.ultraHp} expected=${expected}`);
  }
  const crLoaded = Run.fromJSON(db, JSON.parse(JSON.stringify(cr.toJSON())));
  crLoaded.recordVictory();
  check('海本进阶计数跨存档保留：第 4 胜不重复治疗，计数=4',
    crLoaded.bondProgress.chigusa_umimoto.victories === 4 && crLoaded.ultraHp === expected);

  const kr = new Run(db, 9250, { protagonist: 'chigusa_ren', mechId: 'chester_assault', passives: [], bonds: ['chigusa_komon'] });
  kr.bondAbilities.push('chigusa_komon');
  kr.ultraHp = 100;
  const kb = startBattle(db, kr, enc('e1_gorzan'), 9251);
  kb.fuel = 0;
  kb.beginPlayerTurn();
  kb.tiga.hp = 100;
  killAll(kb, kb.tiga);
  kb.finish();
  const kmax = kr.tigaMaxHp;
  checkEq('千树怜·孤门进阶：奥特曼阶段胜利恢复 4%',
    kr.ultraHp, Math.min(kmax, 100 + Math.max(1, Math.floor((kmax * 4) / 100))));
  const kv = new Run(db, 9252, { protagonist: 'chigusa_ren', mechId: 'chester_assault', passives: [], bonds: ['chigusa_komon'] });
  kv.bondAbilities.push('chigusa_komon');
  kv.ultraHp = 100;
  const kvb = startBattle(db, kv, enc('e1_gorzan'), 9253);
  killAll(kvb, kvb.v);
  kvb.finish();
  check('千树怜·孤门进阶：机体阶段胜利不触发 4%', kv.ultraHp === 100);
}

// ---------- 4. 卡牌与机体机制独立复核 ----------
{
  // T4 加油！：燃油=1 攻击卡 +20%（Math.round），非攻击上下文/协战追加不加
  const { b } = newQBattle(db, 9301, 'himeya_jun', 'chester_hyper_strike');
  const foe = plainFoe(b);
  b.attackCardDamageContext = true;
  b.fuel = 2;
  const d2 = b.vehicleDamage(7, foe, 'light');
  b.fuel = 1;
  const d1 = b.vehicleDamage(7, foe, 'light');
  const dAssist = b.vehicleDamage(7, foe, 'light', { assistBonus: true });
  b.attackCardDamageContext = false;
  const dOther = b.vehicleDamage(7, foe, 'light');
  checkEq('T4 燃油=1 攻击卡 7→8（四舍五入 +20%）、燃油=2 正常', { d2, d1 }, { d2: 7, d1: 8 });
  checkEq('T4 增幅不作用于协战追加/非攻击卡上下文', { dAssist, dOther }, { dAssist: 7, dOther: 7 });

  // 终极射线充能/射击
  const { b: cb } = newQBattle(db, 9302, 'himeya_jun', 'chester_hyper_strike');
  const cf = plainFoe(cb);
  cb.piles.discard = [];
  cb.piles.draw = [{ uid: 'qcd1', id: 'laser', mode: 'vehicle' }, { uid: 'qcd2', id: 'evade', mode: 'vehicle' }];
  cb.piles.hand = [{ uid: 'qcg1', id: 'ultimate_vanisher_charge', mode: 'vehicle' }];
  cb.v.energy = 99;
  check('终极射线充能可打出', cb.playCard(0, cf.uid).ok === true);
  check('充能获得状态并抽 2 张', cb.v.statuses.ultimate_ray_charge === 1 && cb.piles.hand.length === 2);
  cb.piles.hand = [{ uid: 'qcg2', id: 'ultimate_vanisher_charge', mode: 'vehicle' }];
  cb.piles.draw = [{ uid: 'qcd3', id: 'laser', mode: 'vehicle' }, { uid: 'qcd4', id: 'evade', mode: 'vehicle' }];
  cb.piles.discard = [];
  cb.v.energy = 99;
  const secondCharge = cb.playCard(0, cf.uid);
  check('充能每场战斗限用一次（第二次被拒绝）', secondCharge.ok === false && cb.v.statuses.ultimate_ray_charge === 1 && cb.piles.hand.length === 1);
  cb.decayStatuses(cb.v);
  check('充能跨回合保留（不衰减）', cb.v.statuses.ultimate_ray_charge === 1);
  giveHand(cb, ['ultimate_vanisher_shot']);
  const beforeShot = cf.hp;
  check('终极射线射击有充能可打出', cb.playCard(0, cf.uid).ok === true);
  check('有充能：伤害 55、消耗充能、非消耗', beforeShot - cf.hp === 55 && cb.v.statuses.ultimate_ray_charge === undefined &&
    cb.piles.discard.some((c) => c.id === 'ultimate_vanisher_shot') && !cb.piles.exhaust.some((c) => c.id === 'ultimate_vanisher_shot'));
  const { b: sb } = newQBattle(db, 9303, 'himeya_jun', 'chester_hyper_strike');
  const sf = plainFoe(sb);
  giveHand(sb, ['ultimate_vanisher_shot']);
  sb.playCard(0, sf.uid);
  check('无充能：终极射线射击伤害 30', sf.hp === 5000 - 30);

  // 超级突入射击：光明额外炙蚀
  const { b: hb } = newQBattle(db, 9304, 'chigusa_ren', 'chester_hyper_strike');
  hb.v.statuses.light = 1;
  const hf = plainFoe(hb);
  giveHand(hb, ['hyper_strike_vanisher']);
  hb.hitChance = () => 1;
  hb.playCard(0, hf.uid);
  check('超级突入射击：20 伤害 +2 装甲破损 +1 失衡 +光明额外 2 炙蚀',
    hf.hp === 5000 - 20 && hf.statuses.vulnerable === 2 && hf.statuses.imbalance === 1 && hf.statuses.poison === 2);
  const { b: hb2 } = newQBattle(db, 9305, 'chigusa_ren', 'chester_hyper_strike');
  const hf2 = plainFoe(hb2);
  giveHand(hb2, ['hyper_strike_vanisher']);
  hb2.hitChance = () => 1;
  hb2.playCard(0, hf2.uid);
  check('超级突入射击：无光明不施加炙蚀', hf2.statuses.poison === undefined && hf2.statuses.vulnerable === 2);
}

// ---------- 5. T1–T3 机体的独立时序检查 ----------
{
  // T1：带异生兽 fixture；致命命中消耗本回合首次机会
  const dbBeast = { ...db, enemies: new Map(db.enemies) };
  dbBeast.enemies.set('qa_space_beast', { ...dbBeast.enemies.get('gorzan'), id: 'qa_space_beast', name: 'QA异生兽', tags: ['异生兽'], hp: [5, 5] });
  check('测试 fixture 异生兽标签已准备', Boolean(dbBeast.config.tags?.['异生兽']));
  const t1Run = new Run(dbBeast, 9401, { protagonist: 'himeya_jun', mechId: 'chester_assault', passives: [] });
  const t1b = startBattle(dbBeast, t1Run, { id: 'qa_t1_beasts', name: 'QA T1', kind: 'normal', enemies: ['qa_space_beast', 'qa_space_beast'] }, 9402);
  const [b1, b2] = t1b.enemies;
  Object.assign(b1, { hp: 5, maxHp: 5, def: 0, block: 0, statuses: {} });
  Object.assign(b2, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {} });
  giveHand(t1b, ['laser']);
  t1b.hitChance = () => 1;
  t1b.playCard(0, b1.uid);
  check('T1 致命命中击杀第一只异生兽后不转火追加、本次机会已消耗', b1.alive === false && b2.hp === 1000);
  giveHand(t1b, ['laser']);
  t1b.playCard(0, b2.uid);
  check('T1 同回合后续命中异生兽不再追加 5 火伤', b2.hp === 993);

  const t1Run2 = new Run(dbBeast, 9403, { protagonist: 'himeya_jun', mechId: 'chester_assault', passives: [] });
  const t1b2 = startBattle(dbBeast, t1Run2, { id: 'qa_t1_beasts2', name: 'QA T1-2', kind: 'normal', enemies: ['qa_space_beast', 'gorzan'] }, 9404);
  const beast = t1b2.enemies.find((e) => e.tags.includes('异生兽'));
  const normal = t1b2.enemies.find((e) => !e.tags.includes('异生兽'));
  Object.assign(beast, { hp: 500, maxHp: 500, def: 0, block: 0, statuses: {} });
  Object.assign(normal, { hp: 500, maxHp: 500, def: 0, block: 0, statuses: {} });
  giveHand(t1b2, ['laser']);
  t1b2.hitChance = () => 1;
  t1b2.playCard(0, normal.uid);
  const nAfter = normal.hp;
  giveHand(t1b2, ['laser']);
  t1b2.playCard(0, beast.uid);
  check('T1 命中非异生兽不消耗机会；随后首次命中异生兽 7+5=12', nAfter === 493 && beast.hp === 488);

  // T2：冻结/眩晕/石化/麻痹在对应惩罚前清除
  for (const status of ['freeze', 'stun', 'petrify', 'paralyze']) {
    const { b: tb } = newQBattle(db, 9410, 'chigusa_ren', 'chester_combine');
    tb.v.statuses = { [status]: 2 };
    tb.v.energy = 0;
    tb.rng.next = () => 0;
    tb.beginPlayerTurn();
    check(`T2 ${status} 整类清除且先于能量/硬控限制判定`,
      tb.v.statuses[status] === undefined && tb.v.energy === tb.v.energyMax,
      `status=${tb.v.statuses[status]} energy=${tb.v.energy}/${tb.v.energyMax}`);
  }
  const { b: t2m } = newQBattle(db, 9411, 'chigusa_ren', 'chester_combine');
  t2m.v.statuses = { weak: 3, stall: 1, ultimate_ray_charge: 1 };
  t2m.rng.pick = (keys) => (keys.includes('weak') ? 'weak' : keys[0]);
  t2m.beginPlayerTurn();
  check('T2 只清随机一种 debuff 的全部层数，buff/充能不受影响',
    t2m.v.statuses.weak === undefined && t2m.v.statuses.stall === 1 && t2m.v.statuses.ultimate_ray_charge === 1);

  // T3：真实抽牌后按当前费用选一张攻击卡 -1；跨回合恢复
  const { b: t3b } = newQBattle(db, 9420, 'chigusa_ren', 'chester_mega_cannon');
  t3b.piles.hand = [];
  t3b.piles.discard = [];
  t3b.piles.draw = [
    { uid: 'qa_t3_laser', id: 'laser', mode: 'vehicle' },
    { uid: 'qa_t3_laser2', id: 'laser', mode: 'vehicle' },
    { uid: 'qa_t3_evade', id: 'evade', mode: 'vehicle' },
    { uid: 'qa_t3_missile', id: 'missile', mode: 'vehicle' },
    { uid: 'qa_t3_mega', id: 'mega_cannon_vanisher', mode: 'vehicle' },
  ];
  t3b.rng.pick = (list) => list.find((x) => x.id === 'mega_cannon_vanisher') || list[0];
  t3b.beginPlayerTurn();
  const discounted = t3b.piles.hand.filter((x) => x.discount === 1);
  check('T3 抽牌后仅一张当前费用≥2 的攻击卡减 1 费',
    discounted.length === 1 && discounted[0].id === 'mega_cannon_vanisher' && discounted[0].discountTurn === t3b.turn);
  check('T3 被选卡实际费用按当前费用 -1', discounted.length === 1 && t3b.costOf(discounted[0]) === cardView(db, discounted[0]).cost - 1);
  check('T3 未选中的低费攻击卡/技能卡没有被减费',
    t3b.piles.hand.filter((x) => x.id === 'laser' || x.id === 'evade').every((x) => x.discount === undefined));
  if (discounted[0]) {
    t3b.turn += 1;
    check('T3 减费仅本回合有效，下回合恢复原价', t3b.costOf(discounted[0]) === cardView(db, discounted[0]).cost);
  }
  const { b: t3none } = newQBattle(db, 9421, 'chigusa_ren', 'chester_mega_cannon');
  giveHand(t3none, ['laser', 'evade']);
  check('T3 无合格卡不触发/不报错', t3none.applyChesterPrecog() == null);
}

// ---------- 6. 12 条羁绊：普通 + 进阶同时生效 / 阶段 / 上限 / 非递归抽查 ----------
{
  // 千树怜·野野宫瑞生
  {
    const { b } = newQBattle(db, 9501, 'chigusa_ren', 'chester_combine',
      { bonds: ['chigusa_nonomiya'], abilities: ['chigusa_nonomiya'] });
    b.v.hp = Math.floor(b.v.maxHp * 0.3);
    b.v.statuses = { weak: 2, stall: 1 };
    b.rng.pick = (keys) => (keys.includes('weak') ? 'weak' : keys[0]);
    b.beginPlayerTurn();
    check('千树怜·野野宫：T2 成功清除弱化给 6 盾，低耐久 +25% → 共 8 盾（普通+进阶）',
      b.v.statuses.weak === undefined && b.v.block === 8, `block=${b.v.block}`);
  }
  // 千树怜·孤门一辉（普通：光明累计；进阶：奥特曼阶段胜利 4%）
  {
    const { run, b } = newQBattle(db, 9502, 'chigusa_ren', 'chester_assault',
      { bonds: ['chigusa_komon'], abilities: ['chigusa_komon'] });
    run.ultraHp = 100;
    b.addStatus(b.v, 'light', 4);
    check('千树怜·孤门普通：累计光明 4 回合 → 1 层能源状态', b.v.statuses.energy === 1);
    b.fuel = 0;
    b.beginPlayerTurn();
    b.tiga.hp = 100;
    killAll(b, b.tiga);
    b.finish();
    const heal = Math.max(1, Math.floor((run.tigaMaxHp * 4) / 100));
    checkEq('千树怜·孤门进阶：奥特曼阶段胜利 4% 治疗（与普通同场同时生效）',
      run.ultraHp, Math.min(run.tigaMaxHp, 100 + heal));
  }
  // 千树怜·西条凪（普通：<50% 闪避；进阶：尾回合命中回血）
  {
    const { b } = newQBattle(db, 9503, 'chigusa_ren', 'chester_assault',
      { bonds: ['chigusa_nagi'], abilities: ['chigusa_nagi'] });
    const foe = b.enemies[0];
    foe.atk = 0;
    foe.move = { id: 'qa_enemy_attack', name: 'QA测试攻击', intent: 'attack', damage: 10 };
    foe.plans = [foe.move];
    b.v.hp = Math.floor(b.v.maxHp * 0.4);
    const before = b.v.hp;
    b.rng.next = () => 0.05;
    b.enemyAct(foe);
    check('千树怜·西条普通：耐久<50% 时整次敌方攻击 10% 闪避成功', b.v.hp === before);
    b.v.hp = b.v.maxHp - 10;
    b.fuel = 1;
    const f2 = plainFoe(b);
    giveHand(b, ['vulcan']);
    b.hitChance = () => 1;
    b.playCard(0, f2.uid);
    check('千树怜·西条进阶：最后燃油回合 3 段命中回 3 耐久', b.v.hp === b.v.maxHp - 7);
  }
  // 千树怜·吉良泽优（普通：每回合一次；进阶：光明+目标至少两种 debuff 每卡 +3）
  {
    const { b } = newQBattle(db, 9504, 'chigusa_ren', 'chester_assault',
      { bonds: ['chigusa_kirazawa'], abilities: ['chigusa_kirazawa'] });
    b.v.statuses.light = 1;
    b.addStatus(b.v, 'weak', 1);
    b.addStatus(b.v, 'stall', 1);
    check('千树怜·吉良普通：每回合首次成功受 debuff 得 1 战术分析，第二次不叠加',
      b.v.statuses.power_draw === 1);
    // 清除为验证普通效果而手动施加的自身干扰/凝滞，避免其减伤干扰进阶伤害断言。
    delete b.v.statuses.weak;
    delete b.v.statuses.stall;
    const foe = plainFoe(b, { statuses: { weak: 1, imbalance: 1 } });
    giveHand(b, ['vulcan']);
    b.hitChance = () => 1;
    b.playCard(0, foe.uid);
    const extra = b.fx.filter((f) => f.kind === 'damage' && f.sources?.includes('怜，相信光！'));
    check('千树怜·吉良进阶：光明+2 种 debuff 多段攻击只追加一次 3 伤害且不递归',
      foe.hp === 5000 - 18 - 3 && extra.length === 1, `hp=${foe.hp} extra=${extra.length}`);
  }
  // 千树怜·水原沙罗（普通：异生兽强化每实例一次；进阶：光明下 debuff -1 / 到 0 不施加）
  {
    const dbBeast = { ...db, enemies: new Map(db.enemies) };
    dbBeast.enemies.set('qa_beast2', { ...dbBeast.enemies.get('gorzan'), id: 'qa_beast2', name: 'QA异生兽2', tags: ['异生兽'], hp: [100, 100] });
    const run = new Run(dbBeast, 9505, { protagonist: 'chigusa_ren', mechId: 'chester_assault', passives: [], bonds: ['chigusa_mizuhara'] });
    run.bondAbilities.push('chigusa_mizuhara');
    run.spaceBeastPending = 2;
    const b = startBattle(dbBeast, run, { id: 'qa_beast2_enc', name: 'QA异生兽2', kind: 'normal', enemies: ['qa_beast2'] }, 9506);
    const once = b.v.statuses.power_draw;
    check('千树怜·水原普通：pending=2 兑现也只给 1 层战术分析', once === 1, String(once));
    run.spaceBeastPending = 2;
    b.applySpaceBeastSpawn(b.enemies[0]);
    check('千树怜·水原普通：同一异生兽实例不重复触发', b.v.statuses.power_draw === 1);
    b.v.statuses.light = 1;
    b.addStatus(b.v, 'weak', 1);
    const zero = b.v.statuses.weak === undefined;
    b.addStatus(b.v, 'weak', 2);
    b.addStatus(b.v, 'strength', 2);
    check('千树怜·水原进阶：光明下 debuff-1（1→0 不施加，2→1），增益不变',
      zero && b.v.statuses.weak === 1 && b.v.statuses.strength === 2);
  }
  // 姬矢准·塞拉（普通：暴击累计；进阶：实际治疗 50% 盾）
  {
    const { b } = newQBattle(db, 9507, 'himeya_jun', 'chester_assault',
      { bonds: ['himeya_sera'], abilities: ['himeya_sera'] });
    b.transform();
    b.tiga.hp = b.tiga.maxHp - 10;
    b.tiga.block = 0;
    b.heal(b.tiga, 10);
    check('姬矢准·塞拉进阶：实际治疗 10 → 5 盾（floor 50%）', b.tiga.block === 5);
    const foe = plainFoe(b);
    b.critChanceOf = () => 100;
    b.hitChance = () => 1;
    for (let i = 0; i < 3; i++) {
      giveHand(b, ['u_mist_slash']);
      b.playCard(0, foe.uid);
    }
    check('姬矢准·塞拉普通：暴击累计 3 次跨形态（奥特曼阶段）得 1 战术分析',
      b.tiga.statuses.power_draw === 1);
  }
  // 姬矢准·孤门一辉（普通：5 张光线攻击卡→光明；进阶：<30% 回合开始力量/能源）
  {
    const { b } = newQBattle(db, 9508, 'himeya_jun', 'chester_assault',
      { bonds: ['himeya_komon'], abilities: ['himeya_komon'] });
    b.v.hp = Math.floor(b.v.maxHp * 0.2);
    b.beginPlayerTurn();
    check('姬矢准·孤门进阶：耐久<30% 回合开始获得力量/能源各 1', b.v.statuses.strength === 1 && b.v.statuses.energy === 1);
    const foe = plainFoe(b);
    b.hitChance = () => 1;
    for (let i = 0; i < 5; i++) {
      giveHand(b, ['laser']);
      b.playCard(0, foe.uid);
    }
    check('姬矢准·孤门普通：累计 5 张光线攻击卡 → 1 回合光明（与进阶同时生效）', b.v.statuses.light === 1);
  }
  // 姬矢准·西条凪（普通：未命中锐视上限 2；进阶：首次暴击 8 盾）
  {
    const { b } = newQBattle(db, 9509, 'himeya_jun', 'chester_assault',
      { bonds: ['himeya_nagi'], abilities: ['himeya_nagi'] });
    const foe = plainFoe(b);
    b.critChanceOf = () => 100;
    b.hitChance = () => 1;
    giveHand(b, ['laser']);
    b.playCard(0, foe.uid);
    check('姬矢准·西条进阶：每回合首次暴击得 8 盾', b.v.block === 8);
    b.critChanceOf = () => 0;
    b.hitChance = () => 0;
    b.rng.next = () => 0.5;
    giveHand(b, ['vulcan']);
    b.playCard(0, foe.uid);
    check('姬矢准·西条普通：多段攻击全部未命中，锐视累计每回合最多 2 层',
      b.v.statuses.keen_sight === 2 && b.v.block === 8);
  }
  // 姬矢准·吉良泽优（普通：仅奥特曼阶段受击；进阶：首个带盾目标无视 25%）
  {
    const { b } = newQBattle(db, 9510, 'himeya_jun', 'chester_assault',
      { bonds: ['himeya_kirazawa'], abilities: ['himeya_kirazawa'] });
    const foe = plainFoe(b, { block: 40 });
    b.attackCardDamageContext = true;
    b.dealDamage(foe, 50, { attack: true, attacker: b.v, type: 'light' });
    b.attackCardDamageContext = false;
    check('姬矢准·吉良进阶：每回合首次命中带盾敌人该次无视 25% 护盾（40 盾吸收 30、突破 20）',
      foe.hp === 5000 - 20 && foe.block === 10, `hp=${foe.hp} block=${foe.block}`);
    b.transform();
    b.tiga.hp = b.tiga.maxHp;
    b.tiga.block = 0;
    const hit = plainFoe(b);
    b.attackCardDamageContext = true;
    b.dealDamage(b.tiga, 10, { attack: true, attacker: b.enemies[0], type: 'physical' });
    b.dealDamage(b.tiga, 10, { attack: true, attacker: b.enemies[0], type: 'physical' });
    b.dealDamage(b.tiga, 10, { attack: true, attacker: b.enemies[0], type: 'physical' });
    b.attackCardDamageContext = false;
    check('姬矢准·吉良普通：仅奥特曼阶段累计敌方命中 3 次 → 1 战术分析（机体阶段未计）',
      b.tiga.statuses.power_draw === 1, `power_draw=${b.tiga.statuses.power_draw}`);
  }
  // 姬矢准·佐久田惠（普通：休整节点；进阶：完整回合无 HP 损失）
  {
    const run = new Run(db, 9511, { protagonist: 'himeya_jun', mechId: 'chester_assault', passives: [], bonds: ['himeya_sakuta'] });
    run.bondAbilities.push('himeya_sakuta');
    const rest = [...run.maps[0].nodes.values()].find((n) => n.type === 'rest');
    check('休整节点存在于第 1 幕地图', Boolean(rest));
    if (rest) {
      run.availableNodes = () => [rest.id];
      run.ultraHp = 1;
      run.travel(rest.id);
      const heal5 = Math.max(1, Math.floor((run.tigaMaxHp * 5) / 100));
      checkEq('姬矢准·佐久田普通：进入休整节点恢复奈克瑟斯 5% 最大耐久', run.ultraHp, Math.min(run.tigaMaxHp, 1 + heal5));
      const b = startBattle(db, run, enc('e1_gorzan'), 9512);
      b.v.hp = b.v.maxHp - 30;
      b.v.block = 999;
      const before = b.v.hp;
      b.endTurn();
      const heal1 = Math.max(1, Math.floor((b.v.maxHp * 1) / 100));
      checkEq('姬矢准·佐久田进阶：整回合无 HP 损失，回合结束恢复 1%', b.v.hp, before + heal1);
    }
  }
  // 姬矢准·根来甚藏（普通：种类记录跨战斗；进阶：每卡 +5 不递归）
  {
    const [idA, idB] = [...db.enemies.keys()].slice(0, 2);
    const run = new Run(db, 9520, { protagonist: 'himeya_jun', mechId: 'chester_assault', passives: [], bonds: ['himeya_negoro'] });
    run.bondAbilities.push('himeya_negoro');
    const b = startBattle(db, run, { id: 'qa_negoro', name: 'QA根来', kind: 'normal', enemies: [idA, idB] }, 9521);
    const e0 = b.enemies[0];
    Object.assign(e0, { hp: 5000, maxHp: 5000, def: 0, block: 100, statuses: { strength: 1 } });
    giveHand(b, ['laser']);
    b.hitChance = () => 1;
    b.playCard(0, e0.uid);
    const extra = b.fx.filter((f) => f.kind === 'damage' && f.sources?.includes('你在和什么东西战斗'));
    check('姬矢准·根来进阶：命中带力量敌人每卡 +5 且不吃盾、只触发一次',
      e0.hp === 5000 - 5 && e0.block === 93 && extra.length === 1, `hp=${e0.hp} block=${e0.block} extra=${extra.length}`);
    killAll(b, b.v);
    checkEq('姬矢准·根来普通：击杀 2 种新敌人 → 记录并 +15 经费',
      { species: [...(run.bondProgress?.himeya_negoro?.species || [])].sort(), budget: run.budget },
      { species: [idA, idB].sort(), budget: 15 });
    const restored = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
    checkEq('姬矢准·根来普通：种类记录跨存档保留', [...restored.bondProgress.himeya_negoro.species].sort(), [idA, idB].sort());
  }
}

// ---------- 汇总 ----------
const total = passed + failures.length;
console.log(`\nSUMMARY checks=${total} passed=${passed} failed=${failures.length}`);
if (failures.length) {
  console.log('FAILURES:');
  for (const f of failures) console.log(` - ${f.name}${f.detail ? `: ${f.detail}` : ''}`);
  console.log('RESULT FAIL: 独立验收存在失败项');
  process.exit(1);
}
console.log('RESULT PASS: 独立验收全部通过');
