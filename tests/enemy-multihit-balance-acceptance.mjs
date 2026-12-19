// ENEMY-MULTIHIT-BALANCE-01-QA
// Independent data-only audit: HEAD enemies.json (before) vs working tree (after).
// Run: node tests/enemy-multihit-balance-acceptance.mjs
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = 'data/enemies.json';
const curBytes = fs.readFileSync(path.join(root, rel));
const oldBytes = execFileSync('git', ['show', `HEAD:${rel}`], { cwd: root, maxBuffer: 20 * 1024 * 1024 });
const curDoc = JSON.parse(curBytes.toString('utf8'));
const oldDoc = JSON.parse(oldBytes.toString('utf8'));
const cur = curDoc.enemies;
const old = oldDoc.enemies;
const oldById = new Map(old.map((e) => [e.id, e]));
const isMulti = (m) => Number.isFinite(m.damage) && m.damage > 0 && Number.isFinite(m.times) && m.times >= 2;
const isSingle = (m) => Number.isFinite(m.damage) && m.damage > 0 && !(Number.isFinite(m.times) && m.times >= 2);
let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks += 1; console.log(`PASS  ${msg}`); };
const eq = (a, b, msg) => { assert.deepStrictEqual(a, b, msg); checks += 1; console.log(`PASS  ${msg}`); };

// ---------- Enumerate from current file and build the full independent calculation table. ----------
const rows = [];
for (const e of cur) {
  const multihit = e.moves.filter(isMulti);
  if (!multihit.length) continue;
  // ENEMY-FIRE/HIPPORIT 后续新增 capsule(10伤单段)会改变 hipporit 的平均值；本脚本复核上一轮历史基线时
  // 只用当时已存在的单段招式（ray18）。若用新capsule重算会把已授权保留的 flame12×2 错判为偏离旧公式10。
  const singles = e.moves.filter(isSingle).filter((m) => !(e.id === 'hipporit' && m.id === 'capsule'));
  const avg = singles.length ? singles.reduce((n, m) => n + m.damage, 0) / singles.length : null;
  for (const m of multihit) {
    // HIPPORIT-01 仅改名并保留 damage12×2：旧 tentacle 是今 flame 的数值基线。
    const oldMoveId = e.id === 'hipporit' && m.id === 'flame' ? 'tentacle' : m.id;
    const before = oldById.get(e.id)?.moves.find((x) => x.id === oldMoveId);
    assert.ok(before, `${e.id}.${m.id} existed in HEAD`);
    const extra = m.times === 2 ? 5 : 8;
    const target = avg == null ? null : avg + extra - e.spd;
    const predicted = avg == null ? before.damage + 1 : Math.round(target / m.times);
    const newTotal = m.damage * m.times;
    const oldTotal = before.damage * m.times;
    const error = target == null ? null : newTotal - target;
    rows.push({
      enemy: e.id, enemyName: e.name, spd: e.spd, move: m.id, moveName: m.name, times: m.times,
      oldDamage: before.damage, newDamage: m.damage, avg: avg == null ? null : +avg.toFixed(4),
      target: target == null ? null : +target.toFixed(4), predicted, newTotal, oldTotal,
      delta: newTotal - oldTotal, error: error == null ? null : +error.toFixed(4),
      changed: before.damage !== m.damage, nonBoss: e.id !== 'boss_gatanothor',
      noSingle: avg == null,
    });
  }
}

console.log('\nid\tenemy\tenemyName\tspd\tmove\tmoveName\ttimes\told→new\tavg\ttarget\ttotalOld→New\tdelta\terror\tchanged');
for (const r of rows) {
  console.log([
    rows.indexOf(r) + 1, r.enemy, r.enemyName, r.spd, r.move, r.moveName, r.times,
    `${r.oldDamage}→${r.newDamage}`, r.avg == null ? '无单段' : r.avg.toFixed(2),
    r.target == null ? '特殊+1' : r.target.toFixed(2), `${r.oldTotal}→${r.newTotal}`, r.delta == null ? '' : r.delta,
    r.error == null ? 'n/a' : r.error.toFixed(2), r.changed ? '改' : '不变',
  ].join('\t'));
}

// ---------- Counts and rule conformance for all 75. ----------
eq(rows.length, 75, '多段招式总数（damage>0 && times>=2）=75');
eq(new Set(rows.map((r) => r.enemy)).size, 73, '多段招式分布于73只怪兽');
eq(rows.filter((r) => r.enemy === 'boss_gatanothor').length, 1, '加坦杰厄仅1个多段招式：tentacle 10×3');
eq(rows.filter((r) => r.nonBoss).length, 74, '排除加坦杰厄后待审74个');
eq(rows.filter((r) => !r.nonBoss).map((r) => [r.move, r.oldDamage, r.newDamage, r.times]), [['tentacle', 10, 10, 3]], 'boss_gatanothor.tentacle 维持10×3，不参与公式改动');
eq(rows.filter((r) => r.nonBoss && r.changed).length, 54, '非boss实际改动=54');
eq(rows.filter((r) => r.nonBoss && !r.changed).length, 20, '非boss不变=20');
eq(rows.filter((r) => r.noSingle).map((r) => r.enemy), ['sunakage', 'qijiela', 'forgas'], '无任何单段招式的多段怪兽恰为宿那鬼/齐杰拉/弗加斯');
eq(rows.filter((r) => r.noSingle).map((r) => [r.enemy, r.oldDamage, r.newDamage, r.times]), [
  ['sunakage', 6, 7, 2], ['qijiela', 7, 8, 2], ['forgas', 5, 6, 2],
], '无单段3只各自每段+1：宿那鬼7×2、齐杰拉8×2、弗加斯6×2');
for (const r of rows.filter((x) => x.nonBoss)) {
  assert.equal(r.newDamage, r.predicted, `${r.enemy}.${r.move}: expected per-hit ${r.predicted}, got ${r.newDamage}`);
}
checks += 1; console.log('PASS  全部74个非boss新每段均=独立预测（2段round((avg+5-spd)/2)，3+段round((avg+8-spd)/times)，无单段old+1）');
eq(rows.filter((r) => r.nonBoss && r.changed).map((r) => `${r.enemy}.${r.move}`).sort(), rows.filter((r) => r.nonBoss && r.predicted !== r.oldDamage).map((r) => `${r.enemy}.${r.move}`).sort(), '实际改动清单54项 == 独立规则推出应改清单');

const errors = rows.filter((r) => r.nonBoss && r.error != null);
const maxAbs = Math.max(...errors.map((r) => Math.abs(r.error)));
const over1 = errors.filter((r) => Math.abs(r.error) > 1);
eq(maxAbs, 1.5, '非boss最大绝对误差=1.5');
eq(over1.map((r) => [r.enemy, r.move, r.error, r.changed]), [['gymaira', 'tentacle', 1.5, false]], '唯一|误差|>1是未改的奇玛伊拉.tentacle(+1.5)；其余全部±≤1');
ok(errors.filter((r) => r !== over1[0]).every((r) => Math.abs(r.error) <= 1), '除奇玛伊拉.tentacle舍入项外全部误差±≤1');
{
  const g = rows.find((r) => r.enemy === 'gymaira' && r.move === 'tentacle');
  eq([g.avg, g.target, g.predicted, g.oldDamage, g.newDamage, g.newTotal, g.error, g.changed], [11.5, 19.5, 7, 7, 7, 21, 1.5, false], '奇玛伊拉.tentacle：avg11.5，目标19.5，Math.round(6.5)=7，旧值已是7故不改；3段整数固有最大偏差±1.5，合理');
  const gg = rows.find((r) => r.enemy === 'gymaira' && r.move === 'claw');
  eq([gg.oldDamage, gg.newDamage, gg.target, gg.newTotal, gg.error, gg.changed], [9, 8, 16.5, 16, -0.5, true], '奇玛伊拉另一多段claw独立按同avg11.5：9→8，误差-0.5');
}

// ---------- Mandated / seeded positive-negative samples. ----------
const pick = (enemy, move) => rows.find((r) => r.enemy === enemy && r.move === move);
{
  const g = pick('gorzan', 'claw');
  eq([g.spd, g.oldDamage, g.newDamage, g.avg, g.target, g.oldTotal, g.newTotal, g.error, g.changed], [-3, 5, 8, 8, 16, 10, 16, 0, true], '正例 哥尔赞 巨爪：spd-3/2段 5→8；avg8+(5-(-3))=16，新总16');
  const h = pick('hudra', 'rush');
  eq([h.spd, h.times, h.oldDamage, h.newDamage, h.avg, h.target, h.oldTotal, h.newTotal, h.error, h.changed], [7, 3, 7, 5, 14, 15, 21, 15, 0, true], '正例 希特拉 疾风连击：spd7/3段 7→5；avg14+(8-7)=15，新总15');
  const z = pick('zoga', 'swoop');
  eq([z.spd, z.times, z.oldDamage, z.newDamage, z.target, z.newTotal, z.error, z.changed], [4, 4, 3, 3, 13, 12, -1, false], '反例/不变 佐加 4段俯冲按3段公式：avg9+(8-4)=13；round(13/4)=3，旧值已3故不变，总12误差-1');
  const zs = pick('zoga_swarm', 'dive');
  eq([zs.spd, zs.times, zs.oldDamage, zs.newDamage, zs.target, zs.newTotal, zs.error, zs.changed], [6, 4, 4, 3, 11, 12, 1, true], '正例 佐加·群 4段俯冲按3段公式：avg9+(8-6)=11；round(11/4)=3，4→3，总12误差+1');
  const n1 = pick('nova', 'sickle'), n2 = pick('nova', 'tentacle');
  eq([n1.oldDamage, n1.newDamage, n1.target, n1.newTotal, n1.error, n2.oldDamage, n2.newDamage, n2.target, n2.newTotal, n2.error], [9, 8, 16, 16, 0, 7, 6, 19, 18, -1], '诺巴两个多段均独立按同一avg11：2段9→8/target16；3段7→6/target19/误差-1');
}
{
  // Deterministic shuffle derived from current file hash, seeded 32-bit xorshift.
  let state = crypto.createHash('sha256').update(curBytes).digest().readUInt32LE(0) || 1;
  const next = () => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state; };
  const pool = rows.filter((r) => r.nonBoss);
  for (let i = pool.length - 1; i > 0; i--) { const j = next() % (i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const sample = [];
  const seenSpd = new Set(); const seenTimes = new Set();
  for (const r of pool) {
    const stillNeedCoverage = sample.length < 12 || seenSpd.size < 8 || ![2, 3, 4].every((t) => seenTimes.has(t));
    if (!stillNeedCoverage) break;
    sample.push(r); seenSpd.add(r.spd); seenTimes.add(r.times);
  }
  console.log(`\n随机抽测${sample.length}个（seed=sha256(enemies)[0..3]，补足至>=8种spd及2/3/4段覆盖）:`);
  for (const r of sample) console.log(`SAMPLE ${r.enemyName}.${r.moveName} spd=${r.spd} ${r.times}段 ${r.oldDamage}×${r.times}→${r.newDamage}×${r.times} target=${r.target == null ? '特殊+1' : r.target.toFixed(2)} err=${r.error == null ? 'n/a' : r.error.toFixed(2)} ${r.changed ? '改' : '不变'}`);
  ok(sample.length >= 12, `随机抽测>=8个（实际抽测${sample.length}个不同多段招式）`);
  ok(new Set(sample.map((r) => r.spd)).size >= 8, `随机抽测覆盖>=8种不同spd（实际${new Set(sample.map((r) => r.spd)).size}种）`);
  eq([...new Set(sample.map((r) => r.times))].sort(), [2, 3, 4], '随机抽测覆盖2段/3段/4段');
  for (const r of sample) assert.equal(r.newDamage, r.predicted, `sample ${r.enemy}.${r.move}`);
  checks += 1; console.log(`PASS  随机抽测${sample.length}项均匹配独立预设新值/总伤/误差`);
}

// ---------- Scope / exact diff / no inadvertent non-damage edits. ----------
const bossOld = oldById.get('boss_gatanothor'), bossNew = cur.find((e) => e.id === 'boss_gatanothor');
eq(JSON.stringify(bossNew), JSON.stringify(bossOld), 'boss_gatanothor整只对象（含键序）逐字等同HEAD，完全未动');
eq(bossNew.moves.find((m) => m.id === 'tentacle'), {
  id: 'tentacle', name: '触手', intent: 'attack', damage: 10, times: 3,
  target: 'self', statuses: [{ status: 'strength', amount: 1 }], weight: 30,
}, '加坦杰厄触手仍10×3且其字段完整未改（target/statuses/weight等均保持）');
eq(cur.map((e) => e.id), old.map((e) => e.id), '怪物ID与数组顺序未动');
eq(cur.length, old.length, '怪物总数未动=87');
// ENEMY-FIRE-POISON-01 + HIPPORIT-01 是后续合法数据任务：不再用「整库非damage完全如HEAD」的旧全局断言。
// 重建上一个已验收快照（HEAD + 本脚本已审计的 damage），用它圈定后续任务只触碰授权怪兽。
// 上一轮改数值时 hipporit.tentacle 12×2 今改名为 flame 12×2：数值同形，旧基线仍可作为多段基准。
const priorAfterMultihit = JSON.parse(JSON.stringify(oldDoc));
for (const oe of priorAfterMultihit.enemies) for (const om of oe.moves) {
  const cm = cur.find((e) => e.id === oe.id)?.moves.find((m) => m.id === om.id);
  if (cm) om.damage = cm.damage;
}
const fireTouchedEnemyIds = [
  'gorzan', 'kyriel', 'boss_gorzan', 'kyriel_flame', 'boss_kyriel', 'enomina', 'himala', 'mons',
  'satan_lovemos', 'zetton', 'pandon', 'takkong', 'black_king', 'doragori', 'vakishim', 'hipporit',
  'jumbo_king', 'tyrant', 'birdon', 'astromons', 'red_giras', 'gymaira', 'alien_emperor',
];
const touchedByLaterTask = cur.filter((e, i) => JSON.stringify(e) !== JSON.stringify(priorAfterMultihit.enemies[i])).map((e) => e.id);
eq(touchedByLaterTask, fireTouchedEnemyIds, '后续 ENEMY-FIRE/HIPPORIT 数据任务只改动授权的23只怪兽，无其它怪兽被触碰');
ok(
  cur.filter((e) => !fireTouchedEnemyIds.includes(e.id)).every((e) => JSON.stringify(e) === JSON.stringify(priorAfterMultihit.enemies.find((x) => x.id === e.id))),
  '其余64只怪兽（含多段数值/键序/statuses等）与上一验收快照完全一致；ENEMY-FIRE授权变更由 enemy-fire-poison-acceptance 细查'
);
{
  // Read-only release mirror is intentionally stale until the later release build; do not claim F1/F2-style verification here.
  const dist = path.join(root, 'dist');
  if (fs.existsSync(dist)) {
    const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
    const enemyInDist = fs.existsSync(path.join(dist, rel)) && sha(fs.readFileSync(path.join(root, rel))) === sha(fs.readFileSync(path.join(dist, rel)));
    // 发布镜像由 game-rename F1/F2 与 final-build 独立门禁严格计数；本历史数值脚本保持33条checks。
    if (enemyInDist) console.log('INFO  enemies发布镜像与源码同hash（release已重建；严格dist/zip门禁见game-rename F1/F2）');
    else console.log('SKIP  dist enemies镜像：dist尚未随 ENEMY-FIRE/HIPPORIT 重建；release后重跑，旧dist不当缺陷');
  }
}
{
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const knowledge = fs.readFileSync(path.join(root, 'agents/ultraroglike/knowledge.md'), 'utf8');
  ok(/加坦杰厄[\s\S]{0,100}触手 10×3/.test(readme), 'README:278 加坦杰厄触手仍写10×3（正确保留，未误改）');
  ok(typeof knowledge === 'string', 'knowledge可读；本轮只报告文档是否需维护，不改文档');
  console.log('DOC_NOTE 说明：README仅第278行列出加坦杰厄敌方多段数值（正确保留）；未发现其它敌方多段旧数值清单。知识库未记录本轮新公式/新表，如需文档化由内容/文档方补；不属数值缺陷。');
}

const meta = {
  generatedAt: new Date().toISOString(), source: rel,
  oldSha: crypto.createHash('sha256').update(oldBytes).digest('hex'),
  newSha: crypto.createHash('sha256').update(curBytes).digest('hex'),
  totalEnemies: cur.length, multihitMoves: rows.length, multihitEnemies: new Set(rows.map((r) => r.enemy)).size,
  changed: rows.filter((r) => r.nonBoss && r.changed).length,
  unchanged: rows.filter((r) => r.nonBoss && !r.changed).length,
  maxAbsError: maxAbs, rows,
};
const outDir = path.join(root, '.tmp/enemy-multihit-qa');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'audit.json'), JSON.stringify(meta, null, 2));
console.log(`\nSUMMARY checks=${checks} passed=${checks} failed=0 multihit=${meta.multihitMoves} enemies=${meta.multihitEnemies} changed=${meta.changed} unchanged=${meta.unchanged} maxAbsError=${maxAbs}`);
console.log('RESULT: 全部通过');
