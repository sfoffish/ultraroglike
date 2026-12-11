// 核心逻辑测试：不依赖浏览器。运行：node --test tests/engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDatabase, cardView } from '../js/core/data.js';
import { Rng } from '../js/core/rng.js';
import { generateActMap } from '../js/core/mapgen.js';
import { Battle } from '../js/core/battle.js';
import { Run } from '../js/core/run.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts']) raw[name] = read(name);
const db = buildDatabase(raw);

const enc = (id) => db.encounters.find((e) => e.id === id);

function newBattle(seed = 1, opts = {}) {
  const run = new Run(db, seed, { protagonist: 'daigo', bonds: opts.bonds || [] });
  if (opts.setup) opts.setup(run);
  const b = new Battle({
    run,
    encounter: opts.encounter || enc('e1_gorzan'),
    db,
    rng: new Rng(seed * 7 + 1),
  });
  b.start();
  return { run, b };
}

test('模板可加载且无校验警告', () => {
  assert.equal(db.warnings.length, 0, db.warnings.join('\n'));
  assert.ok(db.cardList.length >= 20);
  assert.equal(db.bondList.length, 6);
  assert.equal(db.acts.length, 3);
  assert.ok(db.encounters.find((e) => e.kind === 'final'));
});

test('卡牌视图：载具与迪迦形态', () => {
  const v = cardView(db, { id: 'vulcan' });
  assert.equal(v.mode, 'vehicle');
  assert.equal(v.target, true);
  assert.ok(v.text.includes('3 次'));
  const t = cardView(db, { id: 't_zepellion' });
  assert.equal(t.mode, 'tiga');
  assert.equal(t.form, 'multi');
  assert.equal(t.damageType, 'light');
  const form = cardView(db, { id: 't_form_sky' });
  assert.equal(form.target, false);
});

test('地图：每层可达、连通、首领唯一', () => {
  for (let a = 0; a < db.acts.length; a++) {
    for (let s = 0; s < 20; s++) {
      const map = generateActMap(db.acts[a], new Rng(s * 97 + a));
      assert.equal(map.rows.length, db.acts[a].floors + 1);
      for (let r = 0; r < map.rows.length - 1; r++) {
        for (const n of map.rows[r]) {
          assert.ok(n.next.length > 0, `节点 ${n.id} 没有出口`);
          for (const id of n.next) assert.ok(map.nodes.has(id));
        }
        for (const n of map.rows[r + 1]) {
          assert.ok(map.rows[r].some((p) => p.next.includes(n.id)), `节点 ${n.id} 没有入口`);
        }
      }
      assert.equal(map.rows[map.rows.length - 1].length, 1);
    }
  }
});

test('燃油：3 回合后续航耗尽，需补给一回合', () => {
  const { b } = newBattle(11);
  assert.equal(b.fuelMax, 3);
  assert.equal(b.fuel, 3);
  b.endTurn();
  b.takeFx();
  assert.equal(b.fuel, 2);
  b.endTurn();
  b.takeFx();
  b.endTurn();
  b.takeFx();
  // 第 4 回合：补给
  assert.equal(b.refueling, true);
  assert.equal(b.v.energy, 0);
  assert.equal(b.canPlay(0).ok, false);
  b.endTurn();
  b.takeFx();
  assert.equal(b.refueling, false);
  assert.equal(b.fuel, 3, '补给后满油');
});

test('燃油强化：每级 +1 续航', () => {
  const { run, b } = newBattle(12, {
    setup: (r) => {
      r.budget = 1000;
      r.upgrade('vehicle', 'fuel');
      r.upgrade('vehicle', 'fuel');
    },
  });
  assert.equal(run.fuelMax, 5);
  assert.equal(b.fuelMax, 5);
  assert.equal(b.fuel, 5);
});

test('连射命中：初始逐段衰减，速度满级不衰减', () => {
  const { b } = newBattle(13);
  assert.equal(b.hitChance(0), 1);
  assert.ok(Math.abs(b.hitChance(1) - 0.7) < 1e-9);
  assert.ok(Math.abs(b.hitChance(2) - 0.4) < 1e-9);
  const fast = newBattle(14, {
    setup: (r) => {
      r.budget = 1000;
      for (let i = 0; i < 5; i++) r.upgrade('vehicle', 'speed');
    },
  }).b;
  assert.equal(fast.hitChance(1), 1);
  assert.equal(fast.hitChance(3), 1);
});

test('火力与防护：每级 +10%', () => {
  const base = newBattle(15).b;
  const target = base.aliveEnemies()[0];
  const d0 = base.vehicleDamage(10, target);
  const up = newBattle(16, {
    setup: (r) => {
      r.budget = 1000;
      for (let i = 0; i < 3; i++) r.upgrade('vehicle', 'firepower');
      for (let i = 0; i < 2; i++) r.upgrade('vehicle', 'armor');
    },
  }).b;
  const d3 = up.vehicleDamage(10, up.aliveEnemies()[0]);
  assert.equal(d0, Math.max(1, Math.round(11 * (1 - Math.min(0.6, target.def * 0.06)))));
  assert.ok(d3 > d0, '火力应提升伤害');
  up.gainBlock(up.v, 10);
  assert.equal(up.v.block, 10 + Math.floor(10 * 0.2));
});

test('超古代基因与羁绊开场伤害', () => {
  const { run, b } = newBattle(17, { bonds: ['rena'] });
  const e = b.aliveEnemies()[0];
  const hpAfterBond = e.hp;
  // 10 点尖锋弹伤害 + 也是人 +1
  assert.equal(hpAfterBond, e.maxHp - 11);
  assert.equal(e.statuses.imbalance, 3);
  assert.equal(run.bonds.length, 1);
});

test('最终战：燃油耗尽后变身迪迦', () => {
  const { run, b } = newBattle(18, { encounter: enc('e3_final') });
  assert.equal(b.isFinal, true);
  for (let i = 0; i < 3; i++) {
    b.endTurn();
    b.takeFx();
  }
  assert.equal(b.phase, 'tiga');
  assert.equal(b.tiga.maxHp, run.tigaMaxHp);
  assert.equal(b.tiga.maxHp, 280);
  assert.equal(b.tiga.turnsLeft, 3);
  assert.equal(b.piles.hand.length, 4);
});

test('最终战：体格/操纵/瞄准影响迪迦', () => {
  const { run, b } = newBattle(19, {
    encounter: enc('e3_final'),
    setup: (r) => {
      r.budget = 5000;
      r.upgrade('human', 'physique');
      r.upgrade('human', 'control');
      r.upgrade('human', 'aim');
    },
  });
  assert.equal(run.tigaMaxHp, Math.floor(280 * 1.2));
  assert.equal(run.tigaTurns, 4);
  assert.equal(run.critChance, 30);
  for (let i = 0; i < 3; i++) {
    b.endTurn();
    b.takeFx();
  }
  assert.equal(b.phase, 'tiga');
  assert.equal(b.tiga.maxHp, Math.floor(280 * 1.2));
  assert.equal(b.tiga.turnsLeft, 4);
});

test('迪迦形态切换：手牌换成对应形态', () => {
  const { b } = newBattle(20, { encounter: enc('e3_final') });
  for (let i = 0; i < 3; i++) {
    b.endTurn();
    b.takeFx();
  }
  assert.equal(b.phase, 'tiga');
  assert.equal(b.tiga.form, 'multi');
  b.piles.hand = [
    { uid: 'x1', id: 't_zepellion', mode: 'tiga' },
    { uid: 'x2', id: 't_form_sky', mode: 'tiga' },
  ];
  b.tiga.energy = 3;
  const res = b.playCard(1, null);
  assert.ok(res.ok);
  assert.equal(b.tiga.form, 'sky');
  const skyIds = b.piles.hand.map((c) => c.id);
  assert.equal(skyIds.length, 4);
  const skyDeck = db.config.tiga.decks.sky;
  assert.ok(skyIds.every((id) => skyDeck.includes(id)));
  assert.ok(!skyIds.includes('t_zepellion'));
});

test('道中机体被击毁：立即变身，并标记本局强制结束', () => {
  const { b } = newBattle(31);
  const enemy = b.aliveEnemies()[0];
  b.dealDamage(b.v, 999, { attack: true, attacker: enemy });
  assert.equal(b.pendingTransform, true);
  assert.equal(b.forcedTransform, true);
  b.endTurn();
  b.takeFx();
  assert.equal(b.phase, 'tiga', '道中坠机应直接变身');
  for (const e of b.aliveEnemies()) b.dealDamage(e, 99999, { attack: true, attacker: b.tiga });
  assert.equal(b.phase, 'won', '变身打赢也要保留强制结束标记');
  assert.equal(b.forcedTransform, true);
});

test('迪迦暴击与光线加成', () => {
  const { run, b } = newBattle(21, { encounter: enc('e3_final') });
  for (let i = 0; i < 3; i++) {
    b.endTurn();
    b.takeFx();
  }
  const boss = b.aliveEnemies()[0];
  // 直接用公式验证：30 光线 + 既是光 1 + 复合型 1 + 超古代 1 - 防御 6
  b.rng.next = () => 0.99; // 不暴击
  const before = boss.hp;
  b.tigaAttack(boss, 30, 'light');
  const loss = before - boss.hp;
  assert.equal(loss, Math.max(1, Math.round(33 * (1 - Math.min(0.6, boss.def * 0.06)))));
});

test('强化：经费扣除与满级', () => {
  const run = new Run(db, 99, { bonds: ['rena'] });
  run.budget = 1000;
  assert.equal(run.upgradeCost('vehicle', 'fuel'), 60);
  assert.ok(run.upgrade('vehicle', 'fuel'));
  assert.equal(run.vehicleUp.fuel, 1);
  assert.equal(run.budget, 940);
  for (let i = 0; i < 10; i++) run.upgrade('vehicle', 'fuel');
  assert.equal(run.vehicleUp.fuel, 5);
  assert.equal(run.upgradeCost('vehicle', 'fuel'), null);
  assert.equal(run.upgrade('vehicle', 'fuel'), false);
});

test('存档往返：经费 / 强化 / 羁绊 / 地图', () => {
  const run = new Run(db, 2024, { bonds: ['rena', 'iruma'] });
  run.travel(run.availableNodes()[0]);
  run.addBudget(321);
  run.budget = 321;
  run.upgrade('vehicle', 'firepower');
  run.upgrade('human', 'aim');
  run.vehicleHp = 61;
  const loaded = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
  assert.equal(loaded.budget, 321 - 60 - 80);
  assert.equal(loaded.vehicleUp.firepower, 1);
  assert.equal(loaded.humanUp.aim, 1);
  assert.equal(loaded.bonds.length, 2);
  assert.equal(loaded.vehicleHp, 61);
  assert.equal(loaded.current, run.current);
  assert.equal(loaded.fuelMax, run.fuelMax);
});

test('卡牌调整：火神炮 8×3 / 2 费，导弹群攻，防御机动 8 盾', () => {
  const v = cardView(db, { id: 'vulcan' });
  assert.equal(v.cost, 2);
  assert.ok(v.text.includes('8 点'));
  assert.ok(v.text.includes('3 次'));
  const m = cardView(db, { id: 'missile' });
  assert.ok(m.text.includes('所有敌人'));
  const e = cardView(db, { id: 'evade' });
  assert.ok(e.text.includes('8 点护盾'));
});
test('伙伴能力：500 经费解锁，不改变羁绊基础伤害与 Boss 招式', () => {
  const finalEnc = db.encounters.find((e) => e.kind === 'final');
  const { run, b } = newBattle(3, {
    bonds: ['munakata'],
    encounter: finalEnc,
    setup: (r) => {
      r.budget = 600;
      r.unlockBondAbility('munakata');
    },
  });
  assert.deepEqual(run.bondAbilities, ['munakata']);
  assert.equal(run.budget, 100);
  const boss = b.enemies[0];
  assert.ok(boss.maxHp - boss.hp >= 6, `羁绊基础伤害应保持，实际 ${boss.maxHp - boss.hp}`);

  const original = new Set(db.enemies.get('boss_gatanothor').moves.map((m) => m.id));
  for (let i = 0; i < 30; i++) {
    b.rollIntent(boss);
    assert.ok(original.has(boss.move.id), `出现了强化招式 ${boss.move.id}`);
  }

  // 丽娜：锁定最快敌人 + 失衡
  const rena = newBattle(4, { bonds: ['rena'], encounter: finalEnc });
  const target = rena.b.enemies[0];
  assert.equal(target.statuses.imbalance, 3);
  assert.equal(rena.b.speedOf(target), target.spd - 1);
  assert.ok(target.maxHp - target.hp >= 10);
});

test('加坦杰厄招式强化与怪兽词条增益', () => {
  const t = db.enemies.get('boss_gatanothor');
  const tent = t.moves.find((m) => m.id === 'tentacle');
  assert.equal(tent.damage, 15);
  assert.equal(tent.times, 3);
  assert.equal(t.moves.find((m) => m.id === 'petrify').damage, 40);
  assert.equal(t.moves.find((m) => m.id === 'petrify').cost, 2);

  const plant = newBattle(6, { encounter: enc('e3_spawn') });
  assert.ok(plant.b.tagEffects(plant.b.enemies[0]).some((f) => f.type === 'regen'), '齐杰拉应有植物再生');

  const voidBattle = newBattle(7, { encounter: enc('e3_elite_priest') });
  assert.equal(voidBattle.b.enemies[0].block, 6, '艾能美那应有次元屏障');

  const alien = newBattle(8, { encounter: db.encounters.find((e) => e.enemies.includes('yanakagi')) });
  assert.equal(alien.b.enemies[0].spd, db.enemies.get('yanakagi').spd + 1, '宇宙词条应 +1 速度');
});
test('伙伴能力实际生效与 Boss 双行动', () => {
  const iruma = newBattle(31, { bonds: ['iruma'], setup: (r) => { r.budget = 500; r.unlockBondAbility('iruma'); } });
  const before = iruma.b.v.block;
  iruma.b.gainBlock(iruma.b.v, 10);
  assert.equal(iruma.b.v.block - before, 15, '居间惠应让护盾 +50%');

  const horii = newBattle(32, { bonds: ['horii'], encounter: enc('e3_spawn'), setup: (r) => { r.budget = 500; r.unlockBondAbility('horii'); } });
  const hp0 = horii.b.v.hp;
  horii.b.dealDamage(horii.b.v, 10, { attack: true, attacker: horii.b.enemies[0] });
  assert.equal(hp0 - horii.b.v.hp, 8, '崛井应让战机伤害 -2');

  const rena = newBattle(33, { bonds: ['rena'], setup: (r) => { r.budget = 500; r.vehicleUp.speed = 5; r.unlockBondAbility('rena'); } });
  assert.equal(rena.b.vehicleDamage(10, { tags: [], def: 0, statuses: {} }), 12, '丽娜应附加速度 40% 伤害');

  const yazumi = newBattle(34, { bonds: ['yazumi'], setup: (r) => { r.budget = 500; r.unlockBondAbility('yazumi'); } });
  yazumi.b.fuel = 1;
  assert.ok(yazumi.b.vehicleDamage(10, { tags: [], def: 0, statuses: {} }) >= 20, '野瑞应在最后燃油回合翻倍');

  const final = newBattle(35, { encounter: enc('e3_final') });
  assert.equal(final.b.enemies[0].actions, 2, '加坦杰厄应每回合 2 次行动');
  assert.ok(final.b.enemies[0].plans.length >= 1);
});
test('根本赢不了：自身当前耐久低于唯一敌人时触发', () => {
  const { b } = newBattle(41, { encounter: enc('e1_gorzan') });
  const boss = b.enemies[0];
  b.v.hp = 100;
  boss.hp = 50;
  assert.equal(b.lastStand(), false);
  b.v.hp = 40;
  assert.equal(b.lastStand(), true);
  boss.hp = 30;
  assert.equal(b.lastStand(), false);
});