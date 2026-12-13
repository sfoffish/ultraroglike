// 平衡模拟：用简单 AI 跑完整局，统计各幕通过率 / 最终战结果 / 平均强化。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDatabase, cardView } from '../js/core/data.js';
import { Run } from '../js/core/run.js';
import { Battle } from '../js/core/battle.js';
import { Rng } from '../js/core/rng.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (n) => JSON.parse(fs.readFileSync(path.join(root, 'data', `${n}.json`), 'utf8'));
const raw = {};
for (const n of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) raw[n] = read(n);
const db = buildDatabase(raw);

// SCENARIO / DIFFICULTY 选择要模拟的剧本与难度：默认「致以辉煌的人 · 简单」。
const SCENARIO = process.env.SCENARIO || 'glory';
const DIFFICULTY = process.env.DIFFICULTY || 'normal';
const scenarioDef = (raw.scenarios.scenarios || []).find((s) => s.id === SCENARIO);
const difficultyDef = (scenarioDef?.difficulties || []).find((d) => d.id === DIFFICULTY);
if (!difficultyDef) throw new Error(`找不到剧本难度：${SCENARIO} / ${DIFFICULTY}`);

// PASSIVES=all 时模拟「五条被动全解锁」；也可以传逗号分隔的 key 列表。
const PASSIVES =
  process.env.PASSIVES === 'all'
    ? db.config.protagonists.find((p) => p.id === 'daigo').passives
    : process.env.PASSIVES
      ? process.env.PASSIVES.split(',').map((s) => s.trim()).filter(Boolean)
      : undefined;

function scoreCard(view, incoming, shield) {
  let s = 0;
  for (const e of view.effects) {
    if (e.type === 'damage') s += (e.amount + 2) * (e.times || 1) * 0.9;
    if (e.type === 'damage_chain') s += (e.amount + 2) * 1.8;
    if (e.type === 'damage_physique') s += (e.base + 2) * 1.1;
    if (e.type === 'damage_pierce') s += e.amount * 1.2;
    if (e.type === 'damage_all') s += e.amount * 2;
    if (e.type === 'block') s += Math.min(e.amount, Math.max(0, incoming - shield)) * 1.3;
    if (e.type === 'draw') s += 5;
    if (e.type === 'fuel') s += 6;
    if (e.type === 'heal') s += e.amount * 0.8;
    if (e.type === 'status_enemy') s += 4;
    if (e.type === 'status_self') s += 4;
  }
  return s;
}

function playVehicleBattle(run, enc, seed) {
  const battle = new Battle({ run, encounter: enc, db, rng: new Rng(seed) });
  battle.start();
  battle.takeFx();
  let guard = 0;
  while ((battle.phase === 'vehicle' || battle.phase === 'tiga') && guard++ < 120) {
    if (!battle.refueling) {
      let played = true;
      let inner = 0;
      while (played && inner++ < 20) {
        played = false;
        const incoming = battle.aliveEnemies().reduce((sum, e) => {
          const m = e.move;
          return sum + (m && m.damage ? (m.damage + (e.statuses.strength || 0)) * (m.times || 1) : 0);
        }, 0);
        const actor = battle.phase === 'tiga' ? battle.tiga : battle.v;
        let best = -1;
        let bestScore = -1;
        for (let i = 0; i < battle.piles.hand.length; i++) {
          const check = battle.canPlay(i);
          if (!check.ok) continue;
          const v = check.view;
          let sc = scoreCard(v, incoming, actor.block);
          if (battle.phase === 'tiga' && v.effects.some((e) => e.type === 'switch_form')) sc = -1;
          if (sc > bestScore) {
            bestScore = sc;
            best = i;
          }
        }
        if (best < 0) break;
        const v = battle.canPlay(best).view;
        const target = battle.aliveEnemies()[0];
        const res = battle.playCard(best, target?.uid);
        battle.takeFx();
        if (!res.ok) break;
        played = true;
      }
    }
    if (battle.phase !== 'vehicle' && battle.phase !== 'tiga') break;
    battle.endTurn();
    battle.takeFx();
  }
  battle.finish();
  return { phase: battle.phase, turns: guard, hp: battle.v.hp, maxHp: battle.v.maxHp, forced: battle.forcedTransform };
}

function buyUpgrades(run) {
  const vehicleOrder = ['firepower', 'armor', 'fuel', 'speed'];
  const humanOrder = ['physique', 'control', 'aim'];
  let guard = 0;
  while (guard++ < 40) {
    const veh = vehicleOrder
      .map((key) => ({ kind: 'vehicle', key, cost: run.upgradeCost('vehicle', key) }))
      .filter((x) => x.cost != null && x.cost <= run.budget)
      .sort((a, b) => a.cost - b.cost);
    let pick = veh[0] || null;
    if (!pick && run.actIndex >= 1) {
      const hum = humanOrder
        .map((key) => ({ kind: 'human', key, cost: run.upgradeCost('human', key) }))
        .filter((x) => x.cost != null && x.cost <= run.budget)
        .sort((a, b) => a.cost - b.cost);
      pick = hum[0] || null;
    }
    if (!pick) break;
    run.upgrade(pick.kind, pick.key);
  }
}

function simulate(seed) {
  const run = new Run(db, seed, {
    protagonist: 'daigo',
    bonds: [db.bondList[seed % 6].id],
    passives: PASSIVES, // 不设置时按默认（只解锁第一条）
    scenarioId: SCENARIO,
    difficulty: DIFFICULTY,
    acts: difficultyDef.acts,
  });
  let guard = 0;
  let battleCount = 0;
  while (!run.victory && !run.defeated && guard++ < 80) {
    const avail = run.availableNodes();
    if (!avail.length) break;
    let pick = avail[0];
    const preferElite = run.vehicleHp > run.vehicleMaxHp * 0.7;
    const nice = avail
      .map((id) => run.map.nodes.get(id))
      .find((n) => (preferElite && (n.type === 'elite' || n.type === 'treasure')) || n.type === 'rest' && run.vehicleHp < run.vehicleMaxHp * 0.5);
    if (nice) pick = nice.id;
    run.travel(pick);
    const node = run.currentNode;
    if (['battle', 'elite', 'boss'].includes(node.type)) {
      const enc = run.encounterFor(node);
      battleCount++;
      const hpBefore = run.vehicleHp;
      const result = playVehicleBattle(run, enc, seed * 31 + battleCount);
      const phase = result.phase;
      if (process.env.TRACE) console.log(`  ${node.type} 第${node.row + 1}层 ${enc.name} -> ${phase} 回合${result.turns} HP ${hpBefore}->${run.vehicleHp} 经费${run.budget}`);
      // 道中机体被击落：变身后无论胜负，本局结束
      if (result.forced) {
        return {
          act: run.actIndex,
          floor: run.stats.floors,
          victory: false,
          transformEnd: true,
          hp: run.vehicleHp,
          upgrades:
            Object.values(run.vehicleUp).reduce((a, b) => a + b, 0) +
            Object.values(run.humanUp).reduce((a, b) => a + b, 0),
          death: null,
        };
      }
      if (phase === 'lost') {
        run.defeated = true;
        run.deathInfo = { act: run.actIndex + 1, type: node.type };
        break;
      }
      run.clearCurrent();
      run.stats.battles++;
      if (node.type === 'elite') run.stats.elites++;
      const reward = run.rewardFor(node);
      run.addBudget(reward.budget);
      buyUpgrades(run);
      if (node.type === 'boss') {
        const done = run.advanceAct();
        if (done) break;
      }
    } else {
      run.clearCurrent();
      if (node.type === 'rest') run.repair(run.restHealAmount());
      if (node.type === 'treasure') {
        run.addBudget(run.rng.int(30, 45));
        buyUpgrades(run);
      }
      if (node.type === 'event') run.addBudget(40);
    }
  }
  return {
    act: run.actIndex,
    floor: run.stats.floors,
    victory: run.victory,
    hp: run.vehicleHp,
    budget: run.budget,
    upgrades: Object.values(run.vehicleUp).reduce((a, b) => a + b, 0) + Object.values(run.humanUp).reduce((a, b) => a + b, 0),
    death: run.deathInfo || null,
  };
}

const N = Number(process.argv[2] || 100);
const results = [];
for (let i = 0; i < N; i++) {
  try {
    results.push(simulate(1000 + i * 7));
  } catch (e) {
    console.error('模拟出错', e);
    results.push({ act: -1, floor: 0, victory: false, upgrades: 0 });
  }
}
const wins = results.filter((r) => r.victory).length;
const forced = results.filter((r) => r.transformEnd).length;
const avgFloor = (results.reduce((s, r) => s + r.floor, 0) / results.length).toFixed(1);
const avgUp = (results.reduce((s, r) => s + r.upgrades, 0) / results.length).toFixed(1);
const deaths = {};
for (const r of results) if (r.death) { const k = `第${r.death.act}幕·${r.death.type}`; deaths[k] = (deaths[k] || 0) + 1; }
// 每一幕的通过率：actIndex 表示已经打到第几幕，>= k 就是打过了第 k 幕
const passRates = difficultyDef.acts
  .map((_, i) => {
    const passed = results.filter((r) => r.act >= i + 1).length;
    return `过${i + 1}幕 ${((passed / N) * 100).toFixed(1)}%`;
  })
  .join('  ');
console.log('死亡分布:', JSON.stringify(deaths));
console.log(
  `剧本 ${SCENARIO}/${DIFFICULTY}  局数 ${N}  通关 ${wins} (${((wins / N) * 100).toFixed(1)}%)  道中强制变身 ${((forced / N) * 100).toFixed(1)}%  ${passRates}  平均层数 ${avgFloor}  平均强化 ${avgUp}`
);
