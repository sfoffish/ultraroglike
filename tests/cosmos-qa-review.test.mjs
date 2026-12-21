// Independent QA / red-team review for 春野武藏（高斯奥特曼）.
//
// Deliberately does NOT reuse the helpers of tests/cosmos-*.test.mjs. Everything
// goes through the real Run / Battle / data; temporary battle fields only exist
// inside this file's Battle instances. Run with:
//   node tests/cosmos-qa-review.test.mjs
//
// The cross-line "last turn" compatibility gap from reports/cosmos/qa-review.md
// Y-1 is fixed via Battle.isLastTigaRound() (eclipse turnsLeft=2 counts as last round).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDatabase, cardView, needsTarget, FORM_NAME, FORM_COLOR } from '../js/core/data.js';
import { Rng } from '../js/core/rng.js';
import { Battle } from '../js/core/battle.js';
import { Run } from '../js/core/run.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts']) {
  raw[name] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
}
const db = buildDatabase(raw);
const enc = (id) => db.encounters.find((e) => e.id === id);
const BOND_IDS = ['musashi_hiura', 'musashi_kazeki', 'musashi_doihara', 'musashi_morimoto', 'musashi_fujiwara', 'musashi_chaos'];
const BAD_POOL = ['weakness', 'stall', 'power_drain', 'out_of_ammo'];

let uidSeq = 0;
const card = (id) => {
  const def = db.cards.get(id);
  assert.ok(def, `missing card ${id}`);
  return { uid: `qa_${id}_${++uidSeq}`, id, mode: def.mode || 'tiga' };
};

const customEncounter = (ids, kind = 'normal') => ({
  id: `qa_cosmos_${kind}_${ids.join('_')}`,
  name: 'QA cosmos encounter',
  kind,
  enemies: ids,
});

function makeBattle({
  seed = 1,
  bonds = [],
  abilities = [],
  passives = [],
  encounterId = 'e1_gorzan',
  encounter,
  protagonist = 'haruno_musashi',
  ultraman,
  mechId = 'falcon1',
} = {}) {
  const runOpts = { protagonist, mechId, bonds: [...bonds], passives: [...passives] };
  if (ultraman) runOpts.ultraman = ultraman;
  const run = new Run(db, seed, runOpts);
  for (const id of abilities) if (!run.bondAbilities.includes(id)) run.bondAbilities.push(id);
  const b = new Battle({ run, encounter: encounter || enc(encounterId), db, rng: new Rng(seed * 17 + 3) });
  b.start();
  b.critChanceOf = () => 0;
  b.enemyCritChance = () => 0;
  b.takeFx();
  return { run, b };
}

function toTiga(b) {
  b.transform();
  b.takeFx();
  return b;
}

function setEnemy(e, { maxHp = 1000, hp, pct, statuses = {}, block = 0, def = 0, alive = true } = {}) {
  const h = hp != null ? hp : Math.floor((maxHp * pct) / 100);
  Object.assign(e, { maxHp, hp: h, block, def, statuses: { ...statuses }, alive: h > 0 });
  return e;
}

function tank(e) {
  return setEnemy(e, { maxHp: 5000, hp: 5000 });
}

// Put exactly one card in hand, give the current actor plenty of energy and play it.
function playFromHand(b, id, targetUid) {
  b.piles.hand = [card(id)];
  b.actor.energy = 99;
  b.takeFx();
  const res = b.playCard(0, targetUid);
  assert.equal(res.ok, true, `could not play ${id}: ${res.reason || ''}`);
  return res;
}

// =====================================================================
// 1. Data contract, independently re-read from the raw JSON.
// =====================================================================

test('QA data: 108 bonds / six Musashi bonds+events / four decks / no warnings', () => {
  assert.equal(db.warnings.length, 0, db.warnings.join('\n'));
  assert.equal(db.bondList.length, 108);
  assert.equal(db.eventList.length, 110);
  const cfg = db.config.cosmos;
  assert.equal(cfg.name, '高斯奥特曼');
  assert.equal(cfg.startForm, 'luna');
  assert.deepEqual(cfg.switchGraph, { luna: ['corona'], corona: ['eclipse'], eclipse: ['future'], future: [] });
  assert.equal(cfg.forms.eclipse.turnCost, 2);
  for (const f of ['luna', 'corona', 'future']) assert.ok(!(cfg.forms[f].turnCost > 1), `${f} must not have eclipse's cost`);
  for (const f of ['luna', 'corona', 'eclipse', 'future']) {
    assert.equal(cfg.decks[f].length, 9);
    assert.ok(cfg.decks[f].every((id) => db.cards.has(id)));
    assert.equal(cfg.forms[f].name, FORM_NAME[f]);
    assert.equal(cfg.forms[f].color, FORM_COLOR[f]);
  }
  assert.deepEqual(
    cfg.decks.luna.filter((id) => id.startsWith('cosmos_form_')),
    ['cosmos_form_corona'],
  );
  assert.deepEqual(
    cfg.decks.corona.filter((id) => id.startsWith('cosmos_form_')),
    ['cosmos_form_eclipse'],
  );
  assert.equal(cfg.decks.eclipse.some((id) => id.startsWith('cosmos_form_')), false);
  assert.equal(cfg.decks.future.some((id) => id.startsWith('cosmos_form_')), false);
  assert.equal(cfg.decks.eclipse.filter((id) => id === 'cosmos_kuzumiu_ray').length, 1);
  assert.equal(cfg.decks.future.filter((id) => id === 'cosmos_future_smash').length, 1);
  assert.equal(cfg.decks.future.includes('cosmos_kuzumiu_ray'), false);
  assert.equal(db.cards.get('cosmos_form_future').unplayable, true);
  assert.equal(db.cards.get('cosmos_form_future').hidden, true);
  assert.equal(db.cardList.filter((c) => c.id.startsWith('cosmos_')).length, 15);

  for (const id of BOND_IDS) {
    const bond = db.bonds.get(id);
    assert.ok(bond, `missing bond ${id}`);
    assert.equal(bond.protagonist, 'haruno_musashi');
    assert.equal(bond.trigger, 'passive');
    assert.deepEqual(bond.effects, []);
    assert.deepEqual(bond.abilityEffects, []);
    assert.ok(bond.desc && bond.abilityName && bond.abilityDesc);
    const ev = db.eventList.filter((e) => e.protagonist === 'haruno_musashi' && e.bond === id);
    assert.equal(ev.length, 1, `event for ${id}`);
    assert.ok(ev[0].options.some((o) => (o.effects || []).some((e) => e.type === 'add_bond' && e.bond === id)));
  }
  assert.equal(new Set(db.eventList.map((e) => e.id)).size, db.eventList.length);

  const run = new Run(db, 1, { protagonist: 'haruno_musashi', passives: [], bonds: [] });
  assert.deepEqual(run.bondPool.map((x) => x.id).sort(), [...BOND_IDS].sort());
  assert.equal(run.maxBonds, 6);
  assert.equal(run.ultra, cfg);
  assert.equal(run.tigaName, '高斯奥特曼');
});

// =====================================================================
// 2. Irreversible form graph and the only in-data route to future.
// =====================================================================

test('QA one-way graph: only the next form is reachable, old switch cards are inert, future followup needs the advanced bond', () => {
  const { b } = makeBattle({ seed: 2101 });
  toTiga(b);
  assert.equal(b.tiga.form, 'luna');
  assert.equal(b.canSwitchTo('corona'), true);
  for (const f of ['luna', 'eclipse', 'future']) assert.equal(b.canSwitchTo(f), false, `luna→${f} must be blocked`);
  assert.equal(b.switchForm('eclipse'), false);
  assert.equal(b.switchForm('future'), false);

  b.actor.energy = 99;
  b.piles.hand = [card('cosmos_form_corona')];
  b.takeFx();
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.tiga.form, 'corona');
  // Stuffed old switch card cannot go back.
  b.actor.energy = 99;
  b.piles.hand = [card('cosmos_form_corona')];
  const oldCard = b.canPlay(0);
  assert.equal(oldCard.ok, false);
  assert.match(oldCard.reason, /锁定/);
  for (const f of ['luna', 'corona', 'future']) assert.equal(b.canSwitchTo(f), false, `corona→${f} must be blocked`);

  b.actor.energy = 99;
  b.piles.hand = [card('cosmos_form_eclipse')];
  b.takeFx();
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.tiga.form, 'eclipse', 'no Fujiwara bond/ability: no future followup');
  assert.equal(b.tiga.form === 'future', false);
  // The raw switchForm API would accept future from eclipse; this is only a
  // hardening gap because no playable card carries switch_form→future.
  const allFutureSwitchSources = db.cardList.filter((c) => (c.effects || []).some((e) => e.type === 'switch_form' && e.form === 'future'));
  assert.deepEqual(allFutureSwitchSources.map((c) => c.id), ['cosmos_form_future']);
  assert.equal(allFutureSwitchSources.every((c) => c.unplayable === true), true);
  assert.equal(JSON.stringify(db.config.cosmos.decks).includes('cosmos_form_future'), false);

  // The one followup source and its exact gate.
  const futureSources = db.cardList.filter((c) => c.followup?.card === 'cosmos_form_future');
  assert.deepEqual(futureSources.map((c) => c.id), ['cosmos_form_eclipse']);
  assert.deepEqual(futureSources[0].followup.require, { advancedBond: 'musashi_fujiwara', form: 'eclipse' });
});

test('QA future is reached only with both the Fujiwara bond AND advanced ability; then no return in any direction', () => {
  // Bond only.
  {
    const { b } = makeBattle({ seed: 2102, bonds: ['musashi_fujiwara'] });
    toTiga(b);
    b.tiga.form = 'corona';
    b.actor.energy = 99;
    b.piles.hand = [card('cosmos_form_eclipse')];
    b.takeFx();
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.tiga.form, 'eclipse');
    assert.equal(b.followupUsedThisBattle.size, 0);
  }
  // Ability only (abnormal save shape).
  {
    const { b } = makeBattle({ seed: 2103, abilities: ['musashi_fujiwara'] });
    toTiga(b);
    b.tiga.form = 'corona';
    b.actor.energy = 99;
    b.piles.hand = [card('cosmos_form_eclipse')];
    b.takeFx();
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.tiga.form, 'eclipse');
    assert.equal(b.followupUsedThisBattle.size, 0);
  }
  // Both.
  {
    const { run, b } = makeBattle({ seed: 2104, bonds: ['musashi_fujiwara'], abilities: ['musashi_fujiwara'] });
    toTiga(b);
    b.tiga.form = 'corona';
    b.actor.energy = 99;
    b.piles.hand = [card('cosmos_form_eclipse')];
    b.takeFx();
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.tiga.form, 'future');
    assert.equal(b.followupUsedThisBattle.has('cosmos_form_future'), true);
    assert.equal(b.tiga.energy, 97, 'only the 2-cost switch card was charged');
    for (const c of [...b.piles.hand, ...b.piles.tigaDraw]) assert.ok(run.ultra.decks.future.includes(c.id));
    assert.ok(![...b.piles.hand, ...b.piles.tigaDraw].some((c) => c.id === 'cosmos_kuzumiu_ray'));
    for (const f of ['luna', 'corona', 'eclipse', 'future']) assert.equal(b.canSwitchTo(f), false);
    assert.equal(b.switchForm('eclipse'), false);
    b.actor.energy = 99;
    b.piles.hand = [card('cosmos_form_future')];
    assert.equal(b.canPlay(0).ok, false, 'future switch card is unplayable even when stuffed in hand');
  }
});

// =====================================================================
// 3. Eclipse natural turn cost 2: scope and timing.
// =====================================================================

test('QA eclipse -2: only natural endTurn; lose_turn / enemy drain / add_turns / future all stay 1-for-1', () => {
  // Natural.
  {
    const { b } = makeBattle({ seed: 2201 });
    toTiga(b);
    b.tiga.form = 'eclipse';
    b.tiga.turnsLeft = 4;
    b.enemyPhase = () => {};
    b.takeFx();
    b.endTurn();
    assert.equal(b.tiga.turnsLeft, 2);
    assert.equal(b.tiga.turnsMax, 4);
    assert.equal(b.tiga.roundNo, 2, 'log round advances by one, not by the turn cost');
    const fx = b.takeFx();
    assert.equal(fx.filter((f) => f.kind === 'turn' && f.amount === -2).length, 1);
    b.endTurn();
    assert.equal(b.tiga.turnsLeft, 0);
    assert.equal(b.phase, 'lost');
    assert.ok(b.takeFx().some((f) => f.kind === 'defeat' && f.reason === 'time'));
  }
  // lose_turn is a fixed loss, not another natural turn.
  {
    const { b } = makeBattle({ seed: 2202 });
    toTiga(b);
    b.tiga.form = 'eclipse';
    b.tiga.turnsLeft = 4;
    b.applyEffects({ name: 'QA lose_turn', effects: [{ type: 'lose_turn', amount: 1 }], damageType: 'light' }, null);
    assert.equal(b.tiga.turnsLeft, 3);
  }
  // Real enemy drain path (enemyAct, drain.turn=1).
  {
    const { b } = makeBattle({ seed: 2203 });
    toTiga(b);
    b.tiga.form = 'eclipse';
    b.tiga.turnsLeft = 4;
    const e = b.enemies[0];
    e.move = { id: 'qa_floor_drain', name: 'QA drain', intent: 'attack', damage: 0, drain: { chance: 100, turn: 1 } };
    b.rng.next = () => 0;
    b.enemyPhaseRunning = true;
    b.enemyAct(e);
    b.enemyPhaseRunning = false;
    assert.equal(b.tiga.turnsLeft, 3, 'enemy drain must not be doubled by eclipse turnCost');
  }
  // add_turns is fixed too.
  {
    const { b } = makeBattle({ seed: 2204 });
    toTiga(b);
    b.tiga.form = 'eclipse';
    b.tiga.turnsLeft = 4;
    b.applyEffects({ name: 'QA add_turns', effects: [{ type: 'add_turns', amount: 2 }], damageType: 'light' }, null);
    assert.equal(b.tiga.turnsLeft, 6);
  }
  // Future is a normal one-turn form.
  {
    const { b } = makeBattle({ seed: 2205 });
    toTiga(b);
    b.tiga.form = 'future';
    b.tiga.turnsLeft = 4;
    b.enemyPhase = () => {};
    b.endTurn();
    assert.equal(b.tiga.turnsLeft, 3);
  }
  // The time-out check must not override a win produced inside the same turn.
  {
    const { b } = makeBattle({ seed: 2206 });
    toTiga(b);
    b.tiga.form = 'eclipse';
    b.tiga.turnsLeft = 2;
    const e = setEnemy(b.enemies[0], { hp: 390, statuses: { ally: 1 } });
    b.takeFx();
    playFromHand(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(b.phase, 'won');
    assert.equal(b.tiga.turnsLeft, 2);
    b.endTurn();
    assert.equal(b.phase, 'won');
    assert.equal(b.tiga.turnsLeft, 2);
  }
});

test('QA cosmos_truth now recognises an eclipse last round (turnsLeft 2), but still respects HP > 35%', () => {
  {
    const { b } = makeBattle({ seed: 2301, passives: ['cosmos_truth'] });
    toTiga(b);
    b.tiga.form = 'eclipse';
    b.tiga.turnsLeft = 2;
    const max = (b.tiga.maxHp = 1000);
    b.tiga.hp = max;
    b.beginPlayerTurn();
    assert.equal(b.tiga.turnsLeft, 5);
    assert.equal(b.tiga.hp, max - Math.max(1, Math.floor(max * 0.35)));
    b.beginPlayerTurn();
    assert.equal(b.tiga.turnsLeft, 5, 'a second begin without an endTurn must not re-trigger');
  }
  {
    const { b } = makeBattle({ seed: 2302, passives: ['cosmos_truth'] });
    toTiga(b);
    b.tiga.form = 'eclipse';
    b.tiga.turnsLeft = 3;
    b.tiga.hp = 1000;
    b.tiga.maxHp = 1000;
    b.beginPlayerTurn();
    assert.equal(b.tiga.turnsLeft, 3, '3 turns left is not yet the final eclipse round');
  }
  {
    const { b } = makeBattle({ seed: 2303, passives: ['cosmos_truth'] });
    toTiga(b);
    b.tiga.form = 'eclipse';
    b.tiga.turnsLeft = 2;
    b.tiga.maxHp = 1000;
    b.tiga.hp = 350; // exactly 35%: the old passive used a strict >
    const hp = b.tiga.hp;
    b.beginPlayerTurn();
    assert.equal(b.tiga.turnsLeft, 2);
    assert.equal(b.tiga.hp, hp);
  }
  {
    const { b } = makeBattle({ seed: 2304, passives: ['cosmos_truth'] });
    toTiga(b);
    b.tiga.turnsLeft = 1; // luna: unchanged old threshold
    const max = (b.tiga.maxHp = 1000);
    b.tiga.hp = max;
    b.beginPlayerTurn();
    assert.equal(b.tiga.turnsLeft, 4);
  }
});

// =====================================================================
// 4. execute_low_hp: strict threshold, single scope, boss gate, hooks.
// =====================================================================

test('QA Moonlight Wave base: strict threshold, single target, no damage route, block/def/vulnerable do not stop it', () => {
  {
    const { b } = makeBattle({ seed: 2401 });
    toTiga(b);
    const e = setEnemy(b.enemies[0], { hp: 400 }); // exactly 40% of 1000
    playFromHand(b, 'cosmos_moonlight_wave', e.uid);
    assert.equal(e.alive, true);
    assert.equal(e.hp, 400);
  }
  {
    const { b } = makeBattle({ seed: 2402 });
    toTiga(b);
    const e = setEnemy(b.enemies[0], { hp: 399, block: 77, def: 99, statuses: { vulnerable: 2, weakness: 3, stall: 1 } });
    playFromHand(b, 'cosmos_moonlight_wave', e.uid);
    assert.equal(e.alive, false);
    assert.equal(e.hp, 0);
    assert.equal(e.block, 77, 'execute must not consume block');
    const fx = b.takeFx();
    assert.equal(fx.filter((f) => f.kind === 'execute' && f.target === e.uid).length, 1);
    assert.equal(fx.filter((f) => f.kind === 'death' && f.target === e.uid).length, 1);
    assert.equal(fx.some((f) => f.kind === 'damage' && f.target === e.uid), false);
  }
  {
    // Non-divisible max HP: the comparison is integral, never a rounded percentage.
    const { b } = makeBattle({ seed: 2403, encounter: customEncounter(['gorzan', 'gorzan']) });
    toTiga(b);
    const [e1, e2] = b.enemies;
    setEnemy(e1, { maxHp: 999, hp: 399 }); // 39.94% => kill
    setEnemy(e2, { maxHp: 999, hp: 400 }); // 40.04% => keep
    playFromHand(b, 'cosmos_moonlight_wave', e1.uid);
    assert.equal(e1.alive, false);
    assert.equal(e2.alive, true);
    assert.equal(e2.hp, 400, 'base scope is single; the other low-ish enemy is untouched');
  }
});

test('QA execute boss gate follows the existing believe predicate (encounter boss/final or enemy def.boss)', () => {
  for (const [encId, seed] of [['e1_boss', 2501], ['e3_final', 2502], ['f1_elite', 2503]]) {
    const { b } = makeBattle({ seed, encounterId: encId });
    toTiga(b);
    const e = setEnemy(b.enemies[0], { hp: 390 });
    playFromHand(b, 'cosmos_moonlight_wave', e.uid);
    assert.equal(e.alive, true, `${encId}: boss protected`);
    assert.notEqual(b.phase, 'won');
  }
  {
    const { b } = makeBattle({ seed: 2504, encounter: customEncounter(['boss_gorzan'], 'normal') });
    toTiga(b);
    const e = setEnemy(b.enemies[0], { hp: 390 });
    playFromHand(b, 'cosmos_moonlight_wave', e.uid);
    assert.equal(e.alive, true, 'boss:true template in a normal encounter is protected too');
  }
  {
    const { b } = makeBattle({ seed: 2505, encounter: customEncounter(['gorzan'], 'boss') });
    toTiga(b);
    const e = setEnemy(b.enemies[0], { hp: 390 });
    playFromHand(b, 'cosmos_moonlight_wave', e.uid);
    assert.equal(e.alive, true, 'boss encounter protects even ordinary adds (believe口径)');
  }
});

test('QA multi-kill: onEnemyDefeated once per enemy, one victory fx, no duplicate execute/death', () => {
  const { b } = makeBattle({
    seed: 2601,
    bonds: ['musashi_chaos'],
    abilities: ['musashi_chaos'],
    encounter: customEncounter(['gorzan', 'gorzan', 'gorzan']),
  });
  toTiga(b);
  for (const e of b.enemies) setEnemy(e, { hp: 390, statuses: { ally: 1 } });
  let called = 0;
  const orig = b.onEnemyDefeated;
  b.onEnemyDefeated = function patched(target) {
    called += 1;
    return orig.call(this, target);
  };
  b.takeFx();
  playFromHand(b, 'cosmos_moonlight_wave'); // chaos advanced: scope all, no target
  assert.equal(called, 3);
  const fx = b.takeFx();
  assert.equal(fx.filter((f) => f.kind === 'execute').length, 3);
  assert.equal(fx.filter((f) => f.kind === 'death').length, 3);
  assert.equal(fx.filter((f) => f.kind === 'victory').length, 1);
  assert.equal(b.phase, 'won');
  assert.equal(b.defeatEnemyDirectly(b.enemies[0], 'again'), false, 'dead enemy cannot be executed again');
});

// =====================================================================
// 5. Chaos② advancedOverride, including its exact target thesholds.
// =====================================================================

test('QA chaos②: hasBond+hasAbility only; Moonlight becomes all+includes boss; Kuz keeps its 30 damage and still protects final bosses', () => {
  const moon = db.cards.get('cosmos_moonlight_wave');
  const kuz = db.cards.get('cosmos_kuzumiu_ray');
  const moonOv = moon.effects[0].advancedOverride;
  const kuzOv = kuz.effects[1].advancedOverride;

  // Bond only: no override.
  {
    const { b } = makeBattle({ seed: 2701, bonds: ['musashi_chaos'] });
    assert.equal(b.viewCard(card('cosmos_moonlight_wave')).text, moon.text);
    assert.equal(b.viewCard(card('cosmos_moonlight_wave')).target, true);
    assert.equal(b.executionProfile(moon.effects[0]).scope, 'single');
  }
  // Ability only (abnormal): also no override.
  {
    const { b } = makeBattle({ seed: 2702, abilities: ['musashi_chaos'] });
    assert.equal(b.executionProfile(moon.effects[0]).scope, 'single');
    assert.equal(b.executionProfile(kuz.effects[1]).requireStatus, 'ally');
  }
  // Both: view and execution agree.
  {
    const { b } = makeBattle({ seed: 2703, bonds: ['musashi_chaos'], abilities: ['musashi_chaos'] });
    const mv = b.viewCard(card('cosmos_moonlight_wave'));
    assert.equal(mv.text, moonOv.text);
    assert.equal(mv.target, false);
    assert.equal(needsTarget(mv.effects), false);
    assert.equal(b.executionProfile(moon.effects[0]).scope, 'all');
    assert.equal(b.executionProfile(moon.effects[0]).excludeBoss, false);
    const kv = b.viewCard(card('cosmos_kuzumiu_ray'));
    assert.equal(kv.text, kuzOv.text);
    assert.equal(kv.target, true, 'the single-target light damage still needs a target');
    assert.ok(kv.effects.some((e) => e.type === 'damage' && e.amount === 30));
    assert.equal(kv.effects.find((e) => e.type === 'execute_low_hp').requireStatus, null);
    assert.equal(b.executionProfile(kuz.effects[1]).excludeBoss, true);
  }
  // Behavior: Moonlight advanced kills the final boss; Kuz advanced does not,
  // and only 30 light damage is dealt before the protected boss is skipped.
  {
    const { b } = makeBattle({ seed: 2704, bonds: ['musashi_chaos'], abilities: ['musashi_chaos'], encounterId: 'e3_final' });
    toTiga(b);
    const e = setEnemy(b.enemies[0], { hp: 390, statuses: {} });
    playFromHand(b, 'cosmos_moonlight_wave');
    assert.equal(e.alive, false);
    assert.equal(b.phase, 'won');
  }
  {
    const { b } = makeBattle({ seed: 2705, bonds: ['musashi_chaos'], abilities: ['musashi_chaos'], encounterId: 'e3_final' });
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = setEnemy(b.enemies[0], { hp: 420, statuses: {} });
    playFromHand(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.alive, true);
    assert.equal(e.hp, 390, '30 damage applied, execute blocked only by the boss gate');
  }
});

// =====================================================================
// 6. Kuzumiu: damage-first order and thresholds.
// =====================================================================

test('QA Kuzumiu: 30 light damage resolves first, then the strict <40% ally-gated all-target execute', () => {
  // 430 -> 400 exactly 40%: keep.
  {
    const { b } = makeBattle({ seed: 2801 });
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = setEnemy(b.enemies[0], { hp: 430, statuses: { ally: 1 } });
    playFromHand(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.hp, 400);
    assert.equal(e.alive, true);
  }
  // 429 -> 399: execute. This is the tight boundary the implementation tests miss.
  {
    const { b } = makeBattle({ seed: 2802 });
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = setEnemy(b.enemies[0], { hp: 429, statuses: { ally: 1 } });
    b.takeFx();
    playFromHand(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.alive, false);
    assert.equal(e.hp, 0);
    const fx = b.takeFx();
    assert.ok(fx.some((f) => f.kind === 'damage' && f.target === e.uid));
    assert.ok(fx.some((f) => f.kind === 'execute' && f.target === e.uid));
  }
  // Same HP but no ally: damage happens, execute does not.
  {
    const { b } = makeBattle({ seed: 2803 });
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = setEnemy(b.enemies[0], { hp: 429, statuses: {} });
    playFromHand(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.alive, true);
    assert.equal(e.hp, 399);
  }
  // The non-target ally enemy is caught by scope=all; the non-ally low enemy is not.
  {
    const { b } = makeBattle({ seed: 2804, encounter: customEncounter(['gorzan', 'gorzan', 'gorzan']) });
    toTiga(b);
    b.tiga.form = 'eclipse';
    const [main, lowAlly, lowNoAlly] = b.enemies;
    setEnemy(main, { hp: 800, statuses: {} });
    setEnemy(lowAlly, { hp: 390, statuses: { ally: 1 } });
    setEnemy(lowNoAlly, { hp: 390, statuses: {} });
    playFromHand(b, 'cosmos_kuzumiu_ray', main.uid);
    assert.equal(main.hp, 770);
    assert.equal(lowAlly.alive, false);
    assert.equal(lowNoAlly.alive, true);
    assert.equal(lowNoAlly.hp, 390, 'the low non-ally enemy is neither the single damage target nor executed');
  }
});

// =====================================================================
// 7. Future Smash: independent card; 36 light, 45%, ally + boss gate,
//    and no chaos② override / no Kuzumiu-specific hook.
// =====================================================================

test('QA Future Smash is isolated: independent card, 36 light, <45% + ally + non-final boss, no chaos② override', () => {
  const smash = db.cards.get('cosmos_future_smash');
  assert.equal(smash.effects[0].amount, 36);
  assert.equal(smash.effects[1].thresholdPct, 45);
  assert.equal(smash.effects.some((e) => e.advancedOverride), false);
  assert.equal((smash.tags || []).some((t) => /kuz/i.test(t)), false);

  // No hard-coded "cosmos_kuzumiu_ray" bonus exists in the battle engine: the
  // future card cannot accidentally receive a Kuzumiu-only bonus.
  const battleSource = fs.readFileSync(path.join(root, 'js/core/battle.js'), 'utf8');
  assert.equal(battleSource.includes('cosmos_kuzumiu_ray'), false);

  const chaos = { bonds: ['musashi_chaos'], abilities: ['musashi_chaos'] };
  {
    const { b } = makeBattle({ seed: 2901, ...chaos });
    toTiga(b);
    b.tiga.form = 'future';
    const v = b.viewCard(card('cosmos_future_smash'));
    assert.equal(v.id, 'cosmos_future_smash');
    assert.equal(v.name, '未来重击');
    assert.equal(v.text, smash.text);
    assert.deepEqual(v.effects, smash.effects, 'chaos② must not rewrite any field of Future Smash');
    assert.equal(v.target, true);
  }
  // Threshold: 486-36=450 exactly 45% (keep); 485-36=449 (execute) with ally.
  {
    const { b } = makeBattle({ seed: 2902 });
    toTiga(b);
    b.tiga.form = 'future';
    const e = setEnemy(b.enemies[0], { hp: 486, statuses: { ally: 1 } });
    playFromHand(b, 'cosmos_future_smash', e.uid);
    assert.equal(e.alive, true);
    assert.equal(e.hp, 450);
  }
  {
    const { b } = makeBattle({ seed: 2903 });
    toTiga(b);
    b.tiga.form = 'future';
    const e = setEnemy(b.enemies[0], { hp: 485, statuses: { ally: 1 } });
    playFromHand(b, 'cosmos_future_smash', e.uid);
    assert.equal(e.alive, false);
  }
  // Even with chaos② unlocked, a non-ally target below 45% after the hit survives.
  {
    const { b } = makeBattle({ seed: 2904, ...chaos });
    toTiga(b);
    b.tiga.form = 'future';
    const e = setEnemy(b.enemies[0], { hp: 440, statuses: {} });
    playFromHand(b, 'cosmos_future_smash', e.uid);
    assert.equal(e.alive, true, 'chaos② does not waive Future Smash ally requirement');
    assert.equal(e.hp, 404);
  }
  {
    const { b } = makeBattle({ seed: 2905, ...chaos });
    toTiga(b);
    b.tiga.form = 'future';
    const e = setEnemy(b.enemies[0], { hp: 440, statuses: { ally: 1 } });
    playFromHand(b, 'cosmos_future_smash', e.uid);
    assert.equal(e.alive, false, 'own ally requirement still executes <45% after 36 damage');
  }
  // 36 damage still scales normally (compared to Kuzumiu's 30).
  {
    const { b } = makeBattle({ seed: 2906 });
    toTiga(b);
    b.tiga.form = 'future';
    const e = setEnemy(b.enemies[0], { hp: 800, statuses: {} });
    playFromHand(b, 'cosmos_future_smash', e.uid);
    assert.equal(e.hp, 764);
  }
});

// =====================================================================
// 8. More probability / "first per turn" edge probes.
// =====================================================================

test('QA Kazeki①: an attack card that MISSES still uses (and gets) the once-per-turn random buff', () => {
  const { b } = makeBattle({ seed: 3001, bonds: ['musashi_kazeki'] });
  const e = tank(b.enemies[0]);
  b.hitChance = () => 0;
  b.rng.next = () => 0.1;
  b.v.energy = 99;
  b.piles.hand = [card('laser')];
  b.takeFx();
  const hp0 = e.hp;
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(e.hp, hp0, 'the attack missed');
  assert.equal((b.v.statuses.strength || 0) + (b.v.statuses.energy || 0) + (b.v.statuses.firepower || 0), 2);
  assert.ok(b.oncePerTurnKeys.has('musashi_kazeki_first_attack'));
});

test('QA turn-start chaos① ally actually feeds Fujiwara①, and it consumes that turn\'s first-success chance', () => {
  const { b } = makeBattle({
    seed: 3101,
    bonds: ['musashi_chaos', 'musashi_fujiwara'],
    encounter: customEncounter(['gorzan', 'gorzan']),
  });
  toTiga(b);
  const [e1, e2] = b.enemies.map((e) => tank(e));
  b.takeFx();
  b.rng.next = () => 0.1; // chaos 20% succeeds
  b.rng.pick = (list) => list[0]; // deterministic: first enemy, then weakness
  b.applyTurnBonds();
  assert.equal(e1.statuses.ally, 1);
  assert.equal(e1.statuses.weakness, 2);
  assert.equal(e2.statuses.weakness, 2);
  assert.ok(b.oncePerTurnKeys.has('musashi_fujiwara_ally_first'));
  // A later ally application in the same turn must not retrigger ①.
  b.addStatus(e2, 'ally', 1);
  assert.equal(e1.statuses.weakness, 2);
  assert.equal(e2.statuses.weakness, 2);
});

test('QA Morimoto①: the fuel-effect path and 0→0 behave; Morimoto② reads HP after the poison tick', () => {
  {
    const { b } = makeBattle({ seed: 3201, bonds: ['musashi_morimoto'] });
    const e = tank(b.enemies[0]);
    b.fuel = 1;
    let rolls = 0;
    b.rng.next = () => {
      rolls += 1;
      return 0.3999;
    };
    b.takeFx();
    b.applyEffects({ name: 'QA fuel', effects: [{ type: 'fuel', amount: -1 }], damageType: 'light' }, null);
    assert.equal(b.fuel, 0);
    assert.equal(b.v.statuses.firepower, 3);
    assert.equal(rolls, 1);
    // 0 -> 0: no extra roll and no extra firepower.
    b.rng.next = () => {
      rolls += 1;
      return 0.1;
    };
    b.applyEffects({ name: 'QA fuel again', effects: [{ type: 'fuel', amount: -1 }], damageType: 'light' }, null);
    assert.equal(b.fuel, 0);
    assert.equal(rolls, 1);
    assert.equal(b.v.statuses.firepower, 3);
    assert.equal(e.statuses.firepower, undefined, 'firepower goes to the vehicle, not the enemy');
  }
  {
    const { b } = makeBattle({ seed: 3202, bonds: ['musashi_morimoto'], abilities: ['musashi_morimoto'] });
    toTiga(b);
    b.tiga.maxHp = 1000;
    b.tiga.hp = 352; // above 35% before poison
    b.tiga.statuses = { poison: 5 };
    b.takeFx();
    b.rng.next = () => 0.2999;
    b.beginPlayerTurn();
    assert.equal(b.tiga.hp, 347, 'poison ticks before the 35% test');
    assert.equal(b.tiga.statuses.burst, 1);
  }
});

// =====================================================================
// 9. Cross-line "last turn" compatibility (fixed Y-1).
// =====================================================================

test(
  'QA Y-1 (fixed): an old "last turn" bond must also see an eclipse with turnsLeft=2 as the last turn (yazumi advanced)',
  () => {
    const { b } = makeBattle({
      seed: 3301,
      protagonist: 'custom',
      ultraman: '高斯奥特曼',
      bonds: ['yazumi'],
      abilities: ['yazumi'],
    });
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = setEnemy(b.enemies[0], { maxHp: 1000, hp: 1000 });
    b.tiga.turnsLeft = 2; // ending this round would consume both remaining turns
    b.tigaAttack(e, 10, 'light');
    assert.equal(e.maxHp - e.hp, 20, 'yazumi advanced should double damage in the actual last eclipse round');
  },
);

test(
  'QA Y-1b (fixed): chigusa_nagi advanced "last turn" on-attack heal also sees an eclipse turnsLeft=2 round',
  () => {
    const { b } = makeBattle({
      seed: 3302,
      protagonist: 'custom',
      ultraman: '高斯奥特曼',
      bonds: ['chigusa_nagi'],
      abilities: ['chigusa_nagi'],
    });
    toTiga(b);
    b.tiga.form = 'eclipse';
    b.tiga.turnsLeft = 2;
    b.tiga.maxHp = 1000;
    b.tiga.hp = 200;
    b.actor.energy = 99;
    b.piles.hand = [card('cosmos_eclipse_blade')];
    b.rng.next = () => 0.1;
    b.takeFx();
    assert.equal(b.playCard(0, b.enemies[0].uid).ok, true);
    assert.equal(b.tiga.hp, 201, 'the advanced bond should heal 1 on an attack-card hit in the last eclipse round');
  },
);

test('QA Y-1c (fixed): mat_salute last-round 1-cost also recognises eclipse turnsLeft=2', () => {
  const { b } = makeBattle({ seed: 3303, passives: ['mat_salute'] });
  toTiga(b);
  b.tiga.form = 'eclipse';
  const inst = { uid: 'qa_mat_salute', id: 'cosmos_corona_flare', mode: 'tiga' };
  b.tiga.turnsLeft = 3;
  assert.equal(b.isLastTigaRound(), false);
  assert.equal(b.costOf(inst), 2, 'eclipse turnsLeft=3 is not the last round');
  b.tiga.turnsLeft = 2;
  assert.equal(b.isLastTigaRound(), true);
  assert.equal(b.costOf(inst), 1, 'eclipse turnsLeft=2 is the last round → all cards cost 1');
  b.tiga.turnsLeft = 1;
  assert.equal(b.costOf(inst), 1);
  // Old non-eclipse behavior is unchanged.
  b.tiga.form = 'luna';
  b.tiga.turnsLeft = 2;
  assert.equal(b.isLastTigaRound(), false);
  assert.equal(b.costOf(inst), 2, 'luna turnsLeft=2 is still not the last round');
  b.tiga.turnsLeft = 1;
  assert.equal(b.isLastTigaRound(), true);
  assert.equal(b.costOf(inst), 1);
});

test('QA Y-1d (fixed): life_countdown/countdownActive sees eclipse turnsLeft=2 for bonus, damage taken and poison', () => {
  const { b } = makeBattle({ seed: 3311, passives: ['life_countdown'] });
  toTiga(b);
  b.tiga.form = 'eclipse';
  const e = setEnemy(b.enemies[0], { maxHp: 1000, hp: 1000, def: 0 });
  b.tiga.turnsLeft = 3;
  assert.equal(b.countdownActive(), false);
  b.tigaAttack(e, 10, 'physical');
  assert.equal(1000 - e.hp, 15, 'not the last round: physical 10 + 5');
  b.tiga.turnsLeft = 2;
  assert.equal(b.countdownActive(), true);
  e.hp = 1000;
  e.block = 0;
  e.alive = true;
  b.tigaAttack(e, 10, 'physical');
  assert.equal(1000 - e.hp, 10, 'last eclipse round: no +5 bonus');
  // Damage taken doubles.
  b.tiga.turnsLeft = 3;
  b.tiga.hp = 1000;
  b.tiga.block = 0;
  assert.equal(b.dealDamage(b.tiga, 10, { attack: true, attacker: e }), 10);
  b.tiga.turnsLeft = 2;
  b.tiga.hp = 1000;
  b.tiga.block = 0;
  assert.equal(b.dealDamage(b.tiga, 10, { attack: true, attacker: e }), 20);
  // Poison tick doubles too.
  b.tiga.turnsLeft = 3;
  b.tiga.hp = 1000;
  b.tiga.statuses = { poison: 2 };
  b.tickPoison(b.tiga);
  assert.equal(b.tiga.hp, 998);
  b.tiga.turnsLeft = 2;
  b.tiga.hp = 1000;
  b.tiga.statuses = { poison: 2 };
  b.tickPoison(b.tiga);
  assert.equal(b.tiga.hp, 996);
});
