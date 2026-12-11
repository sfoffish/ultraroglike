// 终战专项：全被动大古 + 雅格迪斯号 vs 加坦杰厄
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDatabase } from '../js/core/data.js';
import { Run } from '../js/core/run.js';
import { Battle } from '../js/core/battle.js';
import { Rng } from '../js/core/rng.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (n) => JSON.parse(fs.readFileSync(path.join(root, 'data', `${n}.json`), 'utf8'));
const raw = {};
for (const n of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts']) raw[n] = read(n);
const db = buildDatabase(raw);
const daigo = db.config.protagonists.find((p) => p.id === 'daigo');
const finalEnc = db.encounters.find((e) => e.kind === 'final');

function scoreCard(view, incoming, shield) {
  let s = 0;
  for (const e of view.effects) {
    if (e.type === 'damage') s += (e.amount + 2) * (e.times || 1) * 0.9;
    if (e.type === 'damage_chain') s += (e.amount + 2) * 1.8;
    if (e.type === 'damage_physique') s += (e.base + 2) * 1.1;
    if (e.type === 'damage_pierce') s += e.amount * 1.2;
    if (e.type === 'damage_all') s += e.amount * 2;
    if (e.type === 'damage_bond') s += 30;
    if (e.type === 'block') s += Math.min(e.amount, Math.max(0, incoming - shield)) * 1.3;
    if (e.type === 'draw') s += 5;
    if (e.type === 'fuel') s += 6;
    if (e.type === 'heal') s += e.amount * 0.8;
    if (e.type === 'status_enemy') s += 4;
    if (e.type === 'status_self') s += 4;
  }
  return s;
}

function play(run, seed) {
  const battle = new Battle({ run, encounter: finalEnc, db, rng: new Rng(seed) });
  battle.start();
  battle.takeFx();
  let guard = 0;
  while ((battle.phase === 'vehicle' || battle.phase === 'tiga') && guard++ < 200) {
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
  return battle.phase;
}

function makeRun(seed, { bonds = [], maxed = false, abilities = false } = {}) {
  const run = new Run(db, seed, {
    protagonist: 'daigo',
    mechId: 'yagdrasil',
    bonds,
    passives: daigo.passives,
  });
  if (abilities) {
    run.budget = 10000;
    for (const id of bonds) run.unlockBondAbility(id);
  }
  if (maxed) {
    run.budget = 100000;
    for (const key of ['fuel', 'armor', 'speed', 'firepower']) {
      while (run.upgradeCost('vehicle', key) != null) run.upgrade('vehicle', key);
    }
    for (const key of ['physique', 'control', 'aim']) {
      while (run.upgradeCost('human', key) != null) run.upgrade('human', key);
    }
    for (const id of bonds) run.unlockBondAbility(id);
  }
  return run;
}

function winrate(n, opts) {
  let win = 0;
  let hp = 0;
  for (let i = 0; i < n; i++) {
    const run = makeRun(1000 + i, opts);
    const phase = play(run, 7000 + i);
    if (phase === 'won') win++;
    hp += run.vehicleHp;
  }
  return { win, n, rate: (win / n * 100).toFixed(1), avgHp: (hp / n).toFixed(1) };
}

const allBonds = db.bondList.filter((b) => (b.protagonist || 'daigo') === 'daigo').map((b) => b.id);
const bare = winrate(200, {});
const abilities = winrate(200, { bonds: allBonds, abilities: true });
const full = winrate(200, { bonds: allBonds, maxed: true });
console.log(JSON.stringify({ bare, abilities, full, bonds: allBonds.length, passives: daigo.passives.length }, null, 1));
