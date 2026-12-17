// node tests/balance.mjs 120 --scenario all --host auto --rescue both
// node tests/balance.mjs 1 --seed 1000 --host shin --tier 3 --difficulty hard --passives all --trace
// --rescue off 旧规则 / on 优先回队 / withdraw 总是脱离 / both 同种子对照 off 和 on。
// --json 输出全部遭遇和各幕计数；--trace 把逐层过程写到 stderr。参数也可用同名大写环境变量。
//
// 测试替身入口（仅本测试工具，内存生效；不改正式数据/锁定/星评/starNote）：
//   node tests/balance.mjs 120 --allow-locked --host himeya_jun --tier 1 --passives all --standin-ultra ultraman
//   --allow-locked 只对显式 --host himeya_jun|chigusa_ren 生效；--host auto 仍忽略锁定角色。
//   --standin-ultra <key> 仅为锁定宿主在内存中注入现有奥特曼模板；输出与 JSON 标注“测试替身模拟，不代表奈克瑟斯正式强度”。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { buildDatabase, cardView, ultraList } from '../js/core/data.js';
import { mechList, rollLight, startingBondLimit } from '../js/core/meta.js';
import { Run } from '../js/core/run.js';
import { Battle } from '../js/core/battle.js';
import { Rng, hashSeed } from '../js/core/rng.js';

const raw = {};
for (const key of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) {
  raw[key] = JSON.parse(readFileSync(new URL(`../data/${key}.json`, import.meta.url), 'utf8'));
}
let db = buildDatabase(raw);
const defaults = { scenario: 'glory', difficulty: 'normal', host: process.env.PROTAGONIST ?? 'daigo',
  tier: '1', passives: 'first', seed: '1000', rescue: 'off', top: '5' };
const options = {};
for (const [key, value] of Object.entries(defaults)) {
  options[key] = { type: 'string', default: process.env[key.toUpperCase()] ?? value };
}
for (const key of ['json', 'trace']) options[key] = { type: 'boolean', default: process.env[key.toUpperCase()] === '1' };
options['allow-locked'] = { type: 'boolean', default: process.env.ALLOW_LOCKED === '1' };
options['standin-ultra'] = { type: 'string', default: process.env.STANDIN_ULTRA ?? '' };
const { values: args, positionals } = parseArgs({ options, allowPositionals: true });
const N = Number(positionals[0] ?? 100);
const seed0 = Number(args.seed);
assert(positionals.length <= 1 && Number.isSafeInteger(N) && N > 0, '局数必须为正整数');
assert(Number.isInteger(seed0) && seed0 >= 0 && seed0 + 7 * (N - 1) <= 0xffffffff, '种子超出 uint32');
assert(Number.isInteger(+args.top) && +args.top >= 0, '--top 必须为非负整数');
assert(['on', 'off', 'withdraw', 'both'].includes(args.rescue), '未知救援模式');
if (['on', 'both'].includes(args.rescue)) assert.equal(typeof Run.prototype.returnToTeam, 'function', '缺少 Run.returnToTeam');
if (args.rescue !== 'off') assert.equal(typeof Run.prototype.withdrawBonus, 'function', '缺少 Run.withdrawBonus');
const modes = args.rescue === 'both' ? ['off', 'on'] : [args.rescue];
const STANDIN_HOSTS = new Set(['himeya_jun', 'chigusa_ren']);
const allowLocked = args['allow-locked'] === true;
const standinKey = String(args['standin-ultra'] ?? '').trim();
const ultraTemplates = ultraList(db);
const ultraKeys = Object.keys(db.config).filter((key) => ultraTemplates.includes(db.config[key]));
if (standinKey) {
  assert(ultraKeys.includes(standinKey), `--standin-ultra 必须是现有奥特曼模板 key（${ultraKeys.join(' / ')}），收到：${standinKey}`);
}
const standinHostRequested = allowLocked && STANDIN_HOSTS.has(args.host);

function dbWithStandinUltra(source, hostId, ultraKey) {
  // 仅内存克隆：只给替身宿主的副本补 ultra 键；原 db / raw / 正式数据与锁定字段保持不动。
  const config = { ...source.config };
  config.protagonists = (source.config.protagonists || []).map((p) => (p.id === hostId ? { ...p, ultra: ultraKey } : p));
  return { ...source, config };
}

let standin = null;
if (standinHostRequested) {
  const target = db.config.protagonists.find((p) => p.id === args.host);
  assert(target, `未知人间体 ${args.host}`);
  assert(target.locked, `${args.host} 当前未锁定，无需 --allow-locked / --standin-ultra 替身入口`);
  assert(standinKey, `锁定角色 ${args.host} 仅用于测试替身模拟：请同时指定 --standin-ultra <key>（建议 ultraman），不会回退到默认迪迦模板`);
  assert(target.mechs?.length, `${args.host} 尚未配置切斯特机体（请确认 content 数据已落盘）`);
  db = dbWithStandinUltra(db, args.host, standinKey);
  const template = db.config[standinKey];
  standin = {
    host: args.host,
    ultraKey: standinKey,
    ultraName: template.name || standinKey,
    inMemoryOnly: true,
    note: '测试替身模拟，不代表奈克瑟斯正式强度；仅内存替换 ultra 模板，正式数据/锁定/星评/starNote 未改动',
  };
} else if (standinKey && !(STANDIN_HOSTS.has(args.host) && !allowLocked)) {
  console.error(`[standin] --standin-ultra 仅在 --allow-locked 且显式 --host himeya_jun|chigusa_ren 时生效；本次宿主 ${args.host} 不注入替身，按原规则运行。`);
}
const scenarios = raw.scenarios.scenarios.filter(s => s.enabled && (args.scenario === 'all' || s.id === args.scenario));
const openHosts = db.config.protagonists.filter(p => !p.locked && p.mechs?.length && db.config[p.ultra]);
const standinHost = standin ? db.config.protagonists.find(p => p.id === standin.host) : null;
if (standinHost) assert(standinHost.mechs?.length && db.config[standinHost.ultra], `${standin.host} 替身宿主配置不完整（需切斯特机体与可用替身模板）`);
const hosts = standinHost ? [...openHosts, standinHost] : openHosts;
assert(scenarios.length, `未开放的剧本 ${args.scenario}`);
const trace = (...items) => { if (args.trace) console.error(...items); };

function setup(scenario) {
  const difficulty = scenario.difficulties.find(d => d.id === args.difficulty);
  assert(difficulty, `无此难度 ${scenario.id}/${args.difficulty}`);
  const host = args.host === 'auto'
    ? scenario.freeHosts?.map(id => openHosts.find(p => p.id === id)).find(Boolean) ?? openHosts[0]
    : hosts.find(p => p.id === args.host);
  const lockHint = STANDIN_HOSTS.has(args.host) && !host
    ? `；锁定角色 ${args.host} 的测试替身模拟请使用 --allow-locked --host ${args.host} --standin-ultra <key>（如 ultraman）`
    : '';
  assert(host, `请选择已开放的预设人间体：${openHosts.map(p => p.id).join(', ')}${lockHint}`);
  const mech = mechList(db, host.id).find(m => m.tier === +args.tier);
  assert(mech, `${host.id} 没有 T${args.tier} 机体`);
  const keys = host.passives || [];
  const passives = args.passives === 'first' ? keys.slice(0, 1) : args.passives === 'all' ? keys : args.passives.split(',').map(k => k.trim());
  assert(passives.every(k => keys.includes(k)) && new Set(passives).size === passives.length, `被动无效，可选 ${keys}`);
  const pool = db.bondList.filter(b => (b.protagonist || 'daigo') === host.id).map(b => b.id);
  const opts = { protagonist: host.id, mechId: mech.id, passives, scenarioId: scenario.id, difficulty: difficulty.id, acts: difficulty.acts };
  return { opts, pool, limit: startingBondLimit(mech) };
}

// 仅用于决策；伤害、费用、状态与胜负均由 Battle 结算。只看敌人第一条可见意图。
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

function fight(run, encounter) {
  const rng = new Rng(hashSeed(`${run.seed}:battle:${run.actIndex}:${run.current}`));
  const b = new Battle({ run, encounter, db, rng });
  let turns = 0, reason;
  b.start();
  for (;;) {
    for (const fx of b.takeFx()) if (fx.kind === 'defeat') reason = fx.reason;
    if (b.phase === 'won' || b.phase === 'lost') break;
    assert(['vehicle', 'tiga'].includes(b.phase), `意外阶段 ${b.phase}`);
    assert(++turns <= 250, '战斗回合超限');
    for (let plays = 0; ; plays++) {
      const enemies = b.aliveEnemies().sort((a, z) => (a.hp + a.block) - (z.hp + z.block));
      const incoming = enemies.reduce((n, e) => n + b.enemyAttackPreview(e) * (e.move?.times || 1), 0);
      const actor = b.actor;
      let best = 0, index = -1;
      for (let i = 0; i < b.piles.hand.length; i++) {
        const c = b.canPlay(i);
        if (!c.ok) continue;
        const value = score(c.view, c.cost, Math.max(0, incoming - actor.block), enemies.length, actor.maxHp - actor.hp);
        if (value > best) { best = value; index = i; }
      }
      if (index < 0) break;
      assert(plays < 100, '单回合出牌超限');
      const result = b.playCard(index, enemies[0]?.uid);
      assert(result.ok, result.reason);
      if (b.phase === 'won' || b.phase === 'lost') break;
    }
    if (b.phase !== 'won' && b.phase !== 'lost') b.endTurn();
  }
  return {
    won: b.finish() === 'won',
    forced: b.forcedTransform,
    reason: reason ?? 'defeat',
    turns,
    enteredTiga: !!b.tiga,
  };
}

// 整备二选一、补给五选二；只有找不到更好的牌时才使用一次免费刷新。
function swap(run, count, max) {
  const rec = { count, options: run.supplyOptions(run.rng, count), used: [] };
  function value(inst) {
    const v = cardView(db, inst);
    return score(v, v.cost, 10, 1.4, 15);
  }
  while (rec.used.length < max) {
    const options = rec.options.filter(id => !rec.used.includes(id)).map(id => ({ id }));
    const best = options.sort((a, b) => value(b) - value(a))[0];
    const worst = run.deck.reduce((a, b) => value(a) <= value(b) ? a : b);
    if (best && value(best) > value(worst)) {
      run.deck[run.deck.indexOf(worst)] = best;
      rec.used.push(best.id);
    } else if (!rec.refreshes) assert(run.refreshOptions(rec).ok, '免费刷新失败');
    else break;
  }
  return rec.used.length;
}

function upgrade(run, stats, final = false) {
  if (!final) stats.swaps += swap(run, 2, 1);
  const vehicle = ['firepower', 'armor', 'speed', 'fuel'].map(key => ['vehicle', key]);
  const human = ['control', 'physique', 'aim'].map(key => ['human', key]);
  const order = final ? human.concat(vehicle) : vehicle.concat(human);
  for (;;) {
    const next = order.filter(pair => run.canUpgrade(...pair))
      .sort((a, b) => run.upgradeCost(...a) - run.upgradeCost(...b))[0];
    if (!next) break;
    assert(run.upgrade(...next), '强化失败');
    if (next[1] === 'armor') run.repair(5);
    stats.upgrades++;
  }
  for (const id of run.bonds) if (run.canUnlockBondAbility(id)) assert(run.unlockBondAbility(id));
}

function event(run) {
  const pool = run.eventPool();
  if (!pool.length) return;
  const ev = run.rng.pick(pool);
  const choice = ev.options.find(o => run.budget >= (o.require?.gold ?? 0) && run.vehicleHp >= (o.require?.hp ?? 0));
  assert(choice, `${ev.id} 无可用选项`);
  trace('  ', ev.id, choice.label);
  for (const e of choice.effects || []) {
    switch (e.type) {
      case 'heal': run.repair(e.amount); break;
      case 'damage': run.damageVehicle(e.amount); break;
      case 'budget': run.addBudget(e.amount); break;
      case 'max_hp':
        run.vehicleMaxHp = Math.max(20, run.vehicleMaxHp + e.amount);
        run.vehicleHp = Math.min(run.vehicleHp, run.vehicleMaxHp);
        break;
      case 'add_bond':
      case 'add_bond_random': {
        let id = e.bond;
        if (e.type === 'add_bond_random') {
          const eligible = run.bondPool.filter(b => !run.hasBond(b.id));
          if (eligible.length && run.bonds.length < run.maxBonds) id = run.rng.pick(eligible).id;
        }
        if (!id || !run.addBond(id)) run.addBudget(40);
        run.lastBondNote = null;
        break;
      }
      default: throw new Error(`${ev.id} 未处理事件效果 ${e.type}`);
    }
  }
}

function route(run) {
  const health = run.vehicleHp / run.vehicleMaxHp;
  const weight = { boss: 10, rest: health < 0.72 ? 9 : 4, shop: run.budget >= 80 ? 8 : 3,
    treasure: 7, event: 6, battle: 2, elite: health > 0.9 ? 3 : 1 };
  const nodes = run.availableNodes().map(id => run.map.nodes.get(id));
  assert(nodes.length && nodes.every(n => n && Object.hasOwn(weight, n.type)), '无路可走或未知节点');
  return nodes.sort((a, b) => weight[b.type] - weight[a.type])[0];
}

function combat(run, node, stats, mode) {
  const enc = run.encounterFor(node);
  assert(enc, '遭遇缺失');
  if (node.type === 'boss' && enc.kind === 'final' && !run.finalPrepped) {
    upgrade(run, stats, true);
    run.finalPrepped = true;
  }
  const row = stats.encounters[enc.id] ??= { name: enc.name, battles: 0, wins: 0, forced: 0, returns: 0, ends: 0, turns: 0 };
  const result = fight(run, enc);
  // --trace 的输出形状与旧版保持一致（新增的 enteredTiga 仅供替身指标使用）。
  trace('  ', enc.id, { won: result.won, forced: result.forced, reason: result.reason, turns: result.turns }, 'HP', run.vehicleHp);
  if (result.enteredTiga && stats.ultraEntries !== undefined) {
    stats.ultraEntries++;
    if (result.won) stats.ultraWins++;
  }
  row.battles++;
  row.turns += result.turns;
  run.lightEarned += rollLight(db, run.rng, node.type);
  if (result.forced) { row.forced++; stats.forced++; }
  if (!result.won) {
    row.ends++;
    return (result.forced ? 'forced_' : '') + result.reason;
  }
  row.wins++;
  run.stats.battles++;
  run.recordVictory();
  if (result.forced) {
    stats.forcedWins++;
    if (mode !== 'on' || run.rescueUsed || !run.returnToTeam()) {
      row.ends++;
      if (mode === 'off') return 'legacy_exit';
      const bonus = run.withdrawBonus();
      assert(Number.isInteger(bonus) && bonus >= 0, '无效脱离加成');
      stats.bonus += bonus;
      run.lightEarned += bonus;
      return run.rescueUsed ? 'withdraw_after_return' : 'withdraw';
    }
    assert(run.rescueUsed && run.vehicleHp > 0, '回队状态错误');
    row.returns++;
    stats.returns++;
  } else run.repair(run.afterBattleRepair(db.config.afterBattleRepair || 0));
  run.clearCurrent();
  if (node.type === 'elite') run.stats.elites++;
  run.addBudget(run.rewardFor(node).budget);
  if (node.type === 'boss' && run.advanceAct()) return 'victory';
}

function simulate(seed, config, stats, mode) {
  const bonds = new Rng(hashSeed(`${seed}:bonds`)).shuffle([...config.pool]).slice(0, config.limit);
  const run = new Run(db, seed, { ...config.opts, bonds });
  // 轻量指标：仅替身模式统计 healUltraPct 的实际治疗量（不改变模拟决策与默认输出）。
  let ultraHealed = 0;
  if (standin && typeof run.healUltraPct === 'function') {
    const healUltraPct = run.healUltraPct.bind(run);
    run.healUltraPct = (percent) => {
      const gained = healUltraPct(percent);
      ultraHealed += Math.max(0, Number(gained) || 0);
      return gained;
    };
  }
  trace(seed, mode, config.opts, bonds);
  let end;
  const maxFloors = run.actList.reduce((n, act) => n + act.floors, 0);
  while (!end) {
    const node = route(run);
    assert(run.travel(node.id), '移动失败');
    assert(run.path.length <= run.map.rows.length, '地图循环');
    trace(`第${run.actIndex + 1}幕 ${node.id} ${node.type} HP=${run.vehicleHp} 经费=${run.budget}`);
    if (['battle', 'elite', 'boss'].includes(node.type)) {
      end = combat(run, node, stats, mode);
    } else if (node.type === 'event') {
      event(run);
      if (run.vehicleHp <= 0) end = 'event';
      else {
        run.clearCurrent();
        if (run.pendingUpgrade) { run.pendingUpgrade = false; upgrade(run, stats); }
      }
    } else if (node.type === 'treasure') {
      run.addBudget(run.rng.int(...db.config.budget.treasure));
      run.clearCurrent();
      stats.swaps += swap(run, 5, 2);
    } else {
      run.clearCurrent();
      if (node.type === 'rest' && run.vehicleHp < run.vehicleMaxHp * 0.85) run.repair(run.restHealAmount());
      else upgrade(run, stats);
    }
  }
  if (standin) stats.ultraHealed += ultraHealed;
  const light = run.passives.includes('see_star') ? Math.round(run.lightEarned * 1.2) : run.lightEarned;
  assert(Number.isFinite(light), '光粒子结算异常');
  trace('结局', end, '光粒子', light);
  stats.light += light;
  stats.floors += run.stats.floors;
  stats.endings[end] = (stats.endings[end] || 0) + 1;
  for (let i = 0; i < run.actIndex; i++) stats.clears[i]++;
  if (run.rescueUsed) stats.returnedRuns++;
}

const pct = (n, d = N) => d ? `${(100 * n / d).toFixed(1)}%` : '—';
const avg = n => (n / N).toFixed(1);
function report(s) {
  const { scenarioId, difficulty, protagonist, mechId, passives } = s.opts;
  const standinTag = s.standin ? ` [测试替身 ultra=${s.standin.ultraKey}·不代表奈克瑟斯正式强度]` : '';
  console.log(`${scenarioId}/${difficulty} ${protagonist}/${mechId}${standinTag} 被动=${passives.join(',')} 救援=${s.mode} N=${N} seed=${seed0}+7i`);
  console.log(`过幕(全部局) ${s.clears.map((n, i) => `${i + 1}:${pct(n)}`).join(' ')} 通关=${pct(s.endings.victory || 0)} 结局=${JSON.stringify(s.endings)}`);
  console.log(`强制变身=${s.forced}次 胜=${s.forcedWins} 回队=${s.returns}次 回队率(局)=${pct(s.returnedRuns)} 回队/强变胜=${pct(s.returns, s.forcedWins)} 均光粒子=${avg(s.light)}(含均加成${avg(s.bonus)}) 均层=${avg(s.floors)} 均强化=${avg(s.upgrades)} 均换牌=${avg(s.swaps)}`);
  if (s.standin) {
    console.log(`测试替身指标：进入奥特曼阶段=${s.ultraEntries}战（胜${s.ultraWins}） ultraHp实际治疗=${s.ultraHealed}（Run.healUltraPct 实际治疗累计）`);
  }
  const rows = Object.entries(s.encounters).sort(([, a], [, b]) => b.ends - a.ends || b.forced - a.forced || b.battles - a.battles);
  for (const [id, e] of rows.slice(0, +args.top)) {
    console.log(`  ${id} ${e.name} ${e.battles}战 胜${pct(e.wins, e.battles)} 强变${e.forced} 回队${e.returns} 终局${e.ends} 均回合${(e.turns / e.battles).toFixed(1)}`);
  }
}

const reports = [];
if (standin) {
  const warning = `[测试替身模拟] ${standin.host} 使用现有模板 ${standin.ultraKey}（${standin.ultraName}）作为替身；仅内存生效，正式数据/锁定/星评/starNote 未改动；不代表奈克瑟斯正式强度，仅用于同替身条件下的相对纵向/横向比较。`;
  console.error(warning);
  if (!args.json) console.log(warning);
}
for (const scenario of scenarios) {
  const config = setup(scenario);
  for (const mode of modes) {
    const stats = { opts: config.opts, mode, runs: N, seed: seed0, step: 7, clears: config.opts.acts.map(() => 0),
      endings: {}, encounters: {}, forced: 0, forcedWins: 0, returns: 0, returnedRuns: 0,
      light: 0, bonus: 0, floors: 0, upgrades: 0, swaps: 0 };
    if (standin) Object.assign(stats, { standin, ultraEntries: 0, ultraWins: 0, ultraHealed: 0 });
    for (let i = 0; i < N; i++) {
      const seed = seed0 + i * 7;
      try { simulate(seed, config, stats, mode); }
      catch (cause) { throw new Error(`${scenario.id} ${mode} seed=${seed} ${JSON.stringify(config.opts)}`, { cause }); }
    }
    if (args.json) reports.push(stats);
    else report(stats);
  }
}
if (args.json) console.log(JSON.stringify(reports));
