// 东马快斗 / DASH 与同阶机体的实际战斗对比（纯引擎口径，不写存档、不改正式数据）。
// 运行：node tests/dash-balance.mjs [每战种子数=12] [--json]
// 口径：
//  - 六条机体线各取 T1–T4；同一条线同一阶次使用同一套遭遇与种子；
//  - 每场使用真实 Battle / 实际卡牌与敌人行动；只统计机体阶段（机体耐久归零即记为战败，不靠替身奥特曼翻盘）；
//  - base = 不启用被动 / 羁绊 / 强化，仅机体、卡组与协战；
//  - full = 该人间体全部五项被动 + 本线全部六组羁绊（普通+进阶全开），不额外点机体/人间体强化；
//  - 敌方 AI 与玩家 AI 使用同一贪心评分（沿用 tests/balance.mjs 的 score 口径）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDatabase } from '../js/core/data.js';
import { Run } from '../js/core/run.js';
import { Battle } from '../js/core/battle.js';
import { Rng, hashSeed } from '../js/core/rng.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const key of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) {
  raw[key] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${key}.json`), 'utf8'));
}
const db = buildDatabase(raw);
const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json');
const SEEDS = Number(args.find((a) => /^\d+$/.test(a)) || 12);
const SEED0 = 8100;
const SAME_SUITE = Number((args.find((a) => a.startsWith('--same-suite=')) || '').split('=')[1] || 0);
const NO_SWITCH = args.includes('--no-switch');
const MODES = ['base', 'passives', 'full'];

const LINES = [
  { id: 'daigo', label: '飞燕', mechs: ['falcon1', 'falcon2', 'falcon_exj', 'yagdrasil'] },
  { id: 'go_hideki', label: 'MAT', mechs: ['mat_jiro', 'mat_airo1', 'mat_airo_space', 'mat_airo2'] },
  { id: 'ohtori_gen', label: 'MAC', mechs: ['mac_f106', 'mac_3', 'mac_2', 'mac_1'] },
  { id: 'yamato_takeshi', label: 'UGM', mechs: ['ugm_space7', 'ugm_sky', 'ugm_silver_eagle', 'ugm_mothership'] },
  { id: 'takayama_fujimiya', label: 'XIG', mechs: ['xig_swordfish', 'xig_phoenix', 'xig_adventure', 'xig_fighter_ex'] },
  { id: 'toma_kaito', label: 'DASH', mechs: ['dash_bird3', 'dash_bird2', 'dash_bird1', 'dash_mothership'] },
];

// T1/T2 用前两幕，T3/T4 用二、三幕（不包含 final；机体坠毁记为未胜）。
const SUITES = {
  1: ['e1_gorzan', 'e1_gorzan_melba', 'e1_gakuma_zoga', 'e1_elite_alpha', 'e1_boss'],
  2: ['e1_gorzan_melba', 'e1_elite_alpha_zoga', 'e1_boss', 'e2_flame', 'e2_elite_dark', 'e2_boss'],
  3: ['e2_flame_king', 'e2_elite_dark_zoga', 'e2_boss', 'e3_swarm_spawn', 'e3_spawn', 'e3_elite_priest'],
  4: ['e2_boss', 'e3_swarm_spawn', 'e3_spawn', 'e3_elite_priest', 's3_boss', 'p3_boss', 'f3_boss'],
};
const encById = new Map(db.encounters.map((e) => [e.id, e]));
for (const [tier, ids] of Object.entries(SUITES)) {
  for (const id of ids) {
    const e = encById.get(id);
    if (!e) throw new Error(`T${tier} 遭遇不存在：${id}`);
    if (e.kind === 'final') throw new Error(`T${tier} 不应包含 final 遭遇：${id}`);
  }
}
const suiteForTier = (tier) => SUITES[SAME_SUITE || tier];

function score(view, cost, incoming, enemies, missing) {
  let points = 0;
  for (const e of view.effects) {
    if (e.type.startsWith('damage')) {
      points += (e.amount ?? e.base ?? e.per ?? 6) * (e.times || 1) * (e.type === 'damage_all' ? enemies : 1);
    } else if (e.type === 'block') points += 1.3 * Math.min(incoming, e.amount);
    else if (e.type === 'heal') points += 1.5 * Math.min(missing, e.amount);
    else if (e.type === 'energy' || e.type === 'add_turns') points += 12 * e.amount;
    else if (e.type === 'draw') points += 4 * e.amount;
    else if (e.type === 'lose_turn') points -= 10;
    else if (e.type !== 'switch_form') points += 4;
  }
  return points / Math.max(0.5, cost);
}

// 模式切换牌的价值单独识别：让 AI 真正使用飞鸟1号/母舰以及银色雄鹰/麦基二号的形态机制，
// 已在目标形态时不再浪费能量重打切换牌；其他牌沿用通用贪心评分。
function switchCardValue(b, view) {
  const e = (view.effects || []).find((x) =>
    ['dash_bird1_switch', 'dash_mothership_switch', 'silver_eagle_switch', 'mac2_switch'].includes(x.type)
  );
  if (!e) return null;
  // 敏感性口径：只关闭 Kaito 的切换牌，用来看“默认模式到底比切模式强还是弱”。
  if (NO_SWITCH && e.type.startsWith('dash_')) return 0;
  if (e.type === 'dash_bird1_switch') return b.dashBird1Form === 'melee' ? 0 : 12;
  if (e.type === 'dash_mothership_switch') return b.dashMothershipForm === 'attack' ? 0 : 14;
  if (e.type === 'silver_eagle_switch') return b.silverEagleForm === e.form ? 0 : 8;
  if (e.type === 'mac2_switch') return b.mac2Form === e.form ? 0 : 8;
  return null;
}

function fight(run, encounter, seed) {
  const rng = new Rng(hashSeed(`${seed}:kaito-balance:${run.mechId}:${encounter.id}:${run.protagonist}`));
  const b = new Battle({ run, encounter, db, rng });
  b.start();
  let rounds = 0;
  let actions = 0;
  const enemyIds = encounter.enemies.join(',');
  for (;;) {
    if (b.phase !== 'vehicle' || b.tiga) break;
    if (++rounds > 80) break;
    for (let plays = 0; plays < 100; plays++) {
      const enemies = b.aliveEnemies().sort((a, z) => a.hp + a.block - (z.hp + z.block));
      if (!enemies.length) break;
      const incoming = enemies.reduce((n, e) => n + b.enemyAttackPreview(e) * (e.move?.times || 1), 0);
      const actor = b.actor;
      let best = 0;
      let index = -1;
      for (let i = 0; i < b.piles.hand.length; i++) {
        const c = b.canPlay(i);
        if (!c.ok) continue;
        const switchValue = switchCardValue(b, c.view);
        const value = switchValue != null
          ? switchValue
          : score(c.view, c.cost, Math.max(0, incoming - actor.block), enemies.length, actor.maxHp - actor.hp);
        if (value > best) {
          best = value;
          index = i;
        }
      }
      if (index < 0) break;
      const result = b.playCard(index, enemies[0].uid);
      if (!result.ok) throw new Error(`出牌失败：${result.reason}`);
      actions++;
      if (b.phase !== 'vehicle' || b.tiga) break;
    }
    if (b.phase !== 'vehicle' || b.tiga) break;
    b.endTurn();
    if (b.phase !== 'vehicle' || b.tiga) break;
  }
  const transformed = !!b.tiga;
  const won = b.phase === 'won' && !transformed;
  const hpPct = won ? Math.max(0, b.v.hp) / Math.max(1, b.v.maxHp) : 0;
  return { won, transformed, hpPct, rounds, actions, enemyIds };
}

function makeRun(line, tier, mode, seed) {
  const mechId = line.mechs[tier - 1];
  const host = db.config.protagonists.find((p) => p.id === line.id);
  const bonds = mode === 'full'
    ? db.bondList.filter((b) => (b.protagonist || 'daigo') === line.id).map((b) => b.id)
    : [];
  const passives = mode === 'full' || mode === 'passives' ? (host?.passives || []) : [];
  const run = new Run(db, seed, {
    protagonist: line.id,
    mechId,
    passives,
    bonds,
    scenarioId: 'glory',
    difficulty: 'normal',
  });
  if (mode === 'full') run.bondAbilities = bonds.filter((id) => db.bonds.get(id)?.abilityName);
  return run;
}

const results = [];
for (let tier = 1; tier <= 4; tier++) {
  for (const mode of MODES) {
    for (const line of LINES) {
      const stats = {
        tier, mode, host: line.id, line: line.label, mechId: line.mechs[tier - 1],
        fights: 0, wins: 0, transforms: 0, hpSum: 0, rounds: 0, actions: 0, perEncounter: {},
      };
      for (const encId of suiteForTier(tier)) {
        const encounter = encById.get(encId);
        const row = (stats.perEncounter[encId] = { fights: 0, wins: 0, transforms: 0, hpSum: 0 });
        for (let i = 0; i < SEEDS; i++) {
          const seed = SEED0 + tier * 1000 + i * 17;
          const run = makeRun(line, tier, mode, seed);
          const r = fight(run, encounter, seed);
          stats.fights++;
          stats.wins += r.won ? 1 : 0;
          stats.transforms += r.transformed ? 1 : 0;
          stats.hpSum += r.hpPct;
          stats.rounds += r.rounds;
          stats.actions += r.actions;
          row.fights++;
          row.wins += r.won ? 1 : 0;
          row.transforms += r.transformed ? 1 : 0;
          row.hpSum += r.hpPct;
        }
      }
      stats.winPct = (100 * stats.wins / stats.fights) || 0;
      stats.avgHpPct = (100 * stats.hpSum / stats.fights) || 0;
      stats.avgRounds = stats.rounds / stats.fights || 0;
      stats.avgActions = stats.actions / stats.fights || 0;
      results.push(stats);
    }
  }
}

if (JSON_OUT) {
  console.log(JSON.stringify({ seeds: SEEDS, seed0: SEED0, sameSuite: SAME_SUITE || null, noSwitch: NO_SWITCH, suites: SUITES, suitesUsed: Object.fromEntries([1, 2, 3, 4].map((t) => [t, suiteForTier(t)])), results }, null, 2));
} else {
  console.log(`东马快斗 / DASH 同阶实战对比（每战 ${SEEDS} 个种子；seed0=${SEED0}；机体阶段口径）`);
  console.log('对比线：飞燕(daigo) / MAT(go_hideki) / MAC(ohtori_gen) / UGM(yamato_takeshi) / XIG(takayama_fujimiya) / DASH(toma_kaito)');
  console.log('注：MAC(ohtori_gen) 现无羁绊（bonds.json 0 条），FULL 口径下 MAC 只有五项被动；另列“除 MAC 四线”均值避免把 0 羁绊与 6 羁绊混比。');
  if (SAME_SUITE) console.log(`纵向对比：所有阶次均使用 T${SAME_SUITE} 遭遇组（${suiteForTier(1).join(', ')}）`);
  for (const mode of MODES) {
    const title = mode === 'base'
      ? 'BASE：仅机体+卡组+协战（无被动/羁绊/强化）'
      : mode === 'passives'
        ? 'PASSIVES：五项被动全开（无羁绊/强化）'
        : 'FULL：五项被动全开 + 本线全部羁绊普通&进阶全开（MAC 线现无羁绊；无额外强化）';
    console.log(`\n=== ${title} ===`);
    console.log('阶次  时段   遭遇数  机体线  胜率    平均剩余耐久%  强变/坠机率  均回合  均出牌');
    for (let tier = 1; tier <= 4; tier++) {
      const rows = results.filter((r) => r.mode === mode && r.tier === tier);
      for (const r of rows) {
        const mark = r.host === 'toma_kaito' ? '*' : ' ';
        console.log(
          `T${tier}${mark}  ${String(suiteForTier(tier).length).padStart(2)}战  ${r.line.padEnd(5, ' ')}  ` +
          `${r.winPct.toFixed(1).padStart(5, ' ')}%  ${r.avgHpPct.toFixed(1).padStart(6, ' ')}%       ` +
          `${(100 * r.transforms / r.fights).toFixed(1).padStart(5, ' ')}%       ${r.avgRounds.toFixed(1).padStart(4, ' ')}   ${r.avgActions.toFixed(1).padStart(4, ' ')}`
        );
      }
      const dash = rows.find((r) => r.host === 'toma_kaito');
      const peers = rows.filter((r) => r.host !== 'toma_kaito');
      const avgWin = peers.reduce((n, r) => n + r.winPct, 0) / peers.length;
      const avgHp = peers.reduce((n, r) => n + r.avgHpPct, 0) / peers.length;
      const bestWin = Math.max(...peers.map((r) => r.winPct));
      const bestHp = Math.max(...peers.map((r) => r.avgHpPct));
      console.log(`  T${tier} DASH vs 五线均值：胜率 ${dash.winPct.toFixed(1)}% vs ${avgWin.toFixed(1)}%（差 ${(dash.winPct - avgWin).toFixed(1)}pp；最高 ${bestWin.toFixed(1)}%）；均耐久 ${dash.avgHpPct.toFixed(1)}% vs ${avgHp.toFixed(1)}%（最高 ${bestHp.toFixed(1)}%）`);
      const bondPeers = peers.filter((r) => r.host !== 'ohtori_gen');
      const avgWin4 = bondPeers.reduce((n, r) => n + r.winPct, 0) / bondPeers.length;
      const avgHp4 = bondPeers.reduce((n, r) => n + r.avgHpPct, 0) / bondPeers.length;
      if (mode === 'full') {
        console.log(`     除 MAC 四线均值（均有 6 组羁绊）：胜率 ${avgWin4.toFixed(1)}% / 均耐久 ${avgHp4.toFixed(1)}%；DASH 与四线差 ${(dash.winPct - avgWin4).toFixed(1)}pp / ${(dash.avgHpPct - avgHp4).toFixed(1)}pp`);
      }
      console.log('  T' + tier + ' 逐遭遇：' + rows.map((r) => `${r.line} ${Object.entries(r.perEncounter).map(([id, e]) => `${id.replace(/^e\d_|^[fsp]\d_/, '')} ${e.wins}/${e.fights}`).join(',')}`).join(' | '));
    }
  }
}
