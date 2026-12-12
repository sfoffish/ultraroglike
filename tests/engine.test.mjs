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
import {
  emptyMeta,
  normalizeMeta,
  awardLight,
  upgradeMech,
  canUpgradeMech,
  currentMech,
  ownedMechIds,
  rollLight,
  protagonistUnlocked,
  unlockedPassives,
  nextPassive,
  passiveCost,
  unlockPassive,
  unlockProtagonist,
  orderedProtagonists,
  unlockedMechIds,
} from '../js/core/meta.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts']) raw[name] = read(name);
const db = buildDatabase(raw);

const enc = (id) => db.encounters.find((e) => e.id === id);

function newBattle(seed = 1, opts = {}) {
  const run = new Run(db, seed, {
    protagonist: opts.protagonist || 'daigo',
    bonds: opts.bonds || [],
    mechId: opts.mechId,
    passives: opts.passives,
  });
  if (opts.setup) opts.setup(run);
  const b = new Battle({
    run,
    encounter: opts.encounter || enc('e1_gorzan'),
    db,
    rng: new Rng(seed * 7 + 1),
  });
  b.start();
  // 绝大多数断言都按「不暴击」的固定伤害写，默认关掉暴击；要测暴击的用例传 { crit: true }
  if (!opts.crit) b.critChanceOf = () => 0;
  return { run, b };
}

test('模板可加载且无校验警告', () => {
  assert.equal(db.warnings.length, 0, db.warnings.join('\n'));
  assert.ok(db.cardList.length >= 20);
  assert.equal(db.bondList.length, 15, '大古/飞鸟各 6 位 + 北斗线 3 位');
  assert.equal(db.acts.length, 12, '三条剧本各四幕');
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
  assert.equal(d0, Math.max(1, Math.round(12 * (1 - Math.min(0.6, target.def * 0.06)))));
  assert.ok(d3 > d0, '火力应提升伤害');
  up.gainBlock(up.v, 10);
  assert.equal(up.v.block, 10 + Math.floor(10 * 0.2));
});

test('超古代基因与羁绊开场伤害', () => {
  const { run, b } = newBattle(17, { bonds: ['rena'], passives: ['ancient_gene', 'human'] });
  const e = b.aliveEnemies()[0];
  const hpAfterBond = e.hp;
  // 10 点尖锋弹伤害 + 也是人 +5
  assert.equal(hpAfterBond, e.maxHp - 15);
  assert.equal(e.statuses.imbalance, 3);
  assert.equal(run.bonds.length, 1);
});

test('被动未解锁时不生效：只有超古代基因时也是人不加成', () => {
  const { b } = newBattle(17, { bonds: ['rena'], passives: ['ancient_gene'] });
  const e = b.aliveEnemies()[0];
  assert.equal(e.hp, e.maxHp - 10);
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
  assert.equal(b.tiga.turnsLeft, run.tigaTurns);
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
  assert.equal(run.tigaTurns, 5);
  assert.equal(run.critChance, 30);
  for (let i = 0; i < 3; i++) {
    b.endTurn();
    b.takeFx();
  }
  assert.equal(b.phase, 'tiga');
  assert.equal(b.tiga.maxHp, Math.floor(280 * 1.2));
  assert.equal(b.tiga.turnsLeft, run.tigaTurns);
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
  const { run, b } = newBattle(21, { encounter: enc('e3_final'), passives: ['ancient_gene', 'light'] });
  for (let i = 0; i < 3; i++) {
    b.endTurn();
    b.takeFx();
  }
  const boss = b.aliveEnemies()[0];
  // 30 光线 + 既是光 3 + 复合型 1 + 超古代基因 2，再按防御减伤
  b.rng.next = () => 0.99; // 不暴击
  const before = boss.hp;
  b.tigaAttack(boss, 30, 'light');
  const loss = before - boss.hp;
  assert.equal(loss, Math.max(1, Math.round(36 * (1 - Math.min(0.6, boss.def * 0.06)))));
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
  assert.ok(m.text.includes('6 点伤害'), '导弹齐射应为 6 点');
  const l = cardView(db, { id: 'laser' });
  assert.ok(l.text.includes('7 点'), '激光炮应为 7 点');
  const e = cardView(db, { id: 'evade' });
  assert.ok(e.text.includes('8 点护盾'));
});
test('伙伴能力：200 经费解锁，不改变羁绊基础伤害与 Boss 招式', () => {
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
  assert.equal(run.budget, 400);
  const boss = b.enemies[0];
  // 默认只解锁第一条被动（超古代基因），羁绊基础伤害保持 5
  assert.equal(boss.maxHp - boss.hp, 5, `羁绊基础伤害应保持，实际 ${boss.maxHp - boss.hp}`);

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
  assert.equal(tent.damage, 10);
  assert.equal(tent.times, 3);
  assert.equal(t.moves.find((m) => m.id === 'petrify').damage, 40);
  assert.equal(t.moves.find((m) => m.id === 'petrify').cost, 2);
  assert.equal(t.moves.find((m) => m.id === 'petrify').chance, 35);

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
test('根本赢不了：耐久低于所有敌人耐久之和时攻击 +羁绊数，迪迦减伤按有效羁绊折算', () => {
  const { b } = newBattle(41, { bonds: ['rena', 'iruma'], passives: ['ancient_gene', 'never_give_up'] });
  for (const e of b.enemies) {
    e.hp = 10;
    e.maxHp = 10;
    e.def = 0;
  }
  const enemy = b.aliveEnemies()[0];
  const total = b.aliveEnemies().reduce((s, e) => s + e.hp, 0);
  b.v.hp = total + 10;
  assert.equal(b.outmatched(), false);
  const low = b.vehicleDamage(10, enemy);
  b.v.hp = Math.max(1, total - 1);
  assert.equal(b.outmatched(), true);
  const high = b.vehicleDamage(10, enemy);
  assert.equal(high - low, 2, '耐久低于敌方总和时应 +羁绊数量');

  // 迪迦形态：2 位羁绊 → floor(2/2) = 1 点减伤
  const finalB = newBattle(43, {
    bonds: ['rena', 'iruma'],
    encounter: enc('e3_final'),
    passives: ['ancient_gene', 'never_give_up'],
  }).b;
  finalB.transform();
  const before = finalB.tiga.hp;
  finalB.dealDamage(finalB.tiga, 20, { attack: true, attacker: { tags: [], isPlayer: false, statuses: {} } });
  assert.equal(before - finalB.tiga.hp, 19, '迪迦应减免 floor(有效羁绊/2) 点');

  // 解锁了能力的羁绊算 2 人：3 羁绊 + 1 个能力 = 4 → 减 2
  const upB = newBattle(44, {
    bonds: ['rena', 'iruma', 'horii'],
    encounter: enc('e3_final'),
    passives: ['ancient_gene', 'never_give_up'],
    setup: (r) => {
      r.budget = 500;
      r.unlockBondAbility('rena');
      r.bonds = ['rena', 'iruma', 'horii'];
    },
  }).b;
  upB.transform();
  const before2 = upB.tiga.hp;
  upB.dealDamage(upB.tiga, 20, { attack: true, attacker: { tags: [], isPlayer: false, statuses: {} } });
  assert.equal(before2 - upB.tiga.hp, 18, '解锁能力的羁绊应算 2 人');
});
// ---------- 机体分线 / 光粒子 / 协战 ----------

test('机体分线：不同机体有不同基础属性与特有卡', () => {
  const falcon1 = new Run(db, 1, { protagonist: 'daigo', mechId: 'falcon1' });
  const falcon2 = new Run(db, 1, { protagonist: 'daigo', mechId: 'falcon2' });
  const exj = new Run(db, 1, { protagonist: 'daigo', mechId: 'falcon_exj' });
  const yag = new Run(db, 1, { protagonist: 'daigo', mechId: 'yagdrasil' });

  assert.equal(falcon1.mechName, '飞燕一号');
  assert.equal(falcon1.vehicleMaxHp, 140);
  assert.equal(falcon2.vehicleMaxHp, 165);
  assert.equal(exj.fuelMax, 4);
  assert.equal(yag.mech.energy, 4);

  const ids = (r) => r.deck.map((c) => c.id);
  assert.ok(!ids(falcon1).includes('delac_cannon'));
  assert.ok(ids(falcon2).includes('delac_cannon'));
  assert.ok(ids(exj).includes('exj_freeze') && ids(exj).includes('exj_heat'));
  assert.ok(ids(yag).includes('max_cannon') && ids(yag).includes('full_salvo'));
});

test('机体存档：mechId 往返保留', () => {
  const run = new Run(db, 42, { protagonist: 'daigo', mechId: 'falcon_exj' });
  const back = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
  assert.equal(back.mechId, 'falcon_exj');
  assert.equal(back.mechName, '飞燕EX-J号');
  assert.equal(back.fuelMax, 4);
});

test('光粒子：结算、升级机体、扣费与上限', () => {
  const meta = emptyMeta();
  assert.equal(currentMech(meta, db, 'daigo').id, 'falcon1');

  assert.equal(awardLight(meta, 50), 50);
  assert.equal(meta.light, 50);

  // 不够钱
  let res = upgradeMech(meta, db, 'daigo');
  assert.equal(res.ok, false);
  assert.equal(meta.light, 50);

  awardLight(meta, 200); // 250
  res = upgradeMech(meta, db, 'daigo');
  assert.equal(res.ok, true);
  assert.equal(res.mech.id, 'falcon2');
  assert.equal(meta.light, 250 - 120);
  assert.deepEqual(ownedMechIds(meta, db, 'daigo'), ['falcon1', 'falcon2']);
  assert.equal(currentMech(meta, db, 'daigo').id, 'falcon2');

  // 一路升到顶
  awardLight(meta, 5000);
  assert.equal(upgradeMech(meta, db, 'daigo').mech.id, 'falcon_exj');
  assert.equal(upgradeMech(meta, db, 'daigo').mech.id, 'yagdrasil');
  assert.equal(currentMech(meta, db, 'daigo').id, 'yagdrasil');
  res = canUpgradeMech(meta, db, 'daigo');
  assert.equal(res.ok, false);
  assert.equal(res.reason, '已是最高级机体');
});

test('人间体：大古默认解锁，飞鸟信可用光粒子解锁，早田进为预留位', () => {
  const meta = emptyMeta();
  assert.equal(protagonistUnlocked(meta, db, 'daigo'), true);
  assert.equal(protagonistUnlocked(meta, db, 'shin'), false);
  assert.equal(protagonistUnlocked(meta, db, 'hayata'), false);
  const defs = db.config.protagonists;
  assert.ok(defs.length >= 33, '人间体名录已铺到 33 位');
  assert.equal(new Set(defs.map((p) => p.id)).size, defs.length, 'id 不能重复');
  assert.equal(defs.find((p) => p.id === 'shin').locked, false);
  assert.equal(defs.find((p) => p.id === 'hayata').locked, true);
  // 新铺的人间体都是预留位，不能解锁（大古/飞鸟可用，自定义主角初始解锁）
  const reserved = defs.filter((p) => !['daigo', 'shin', 'custom'].includes(p.id));
  assert.ok(reserved.every((p) => p.locked === true), '其余人间体都还是预留位');
  const custom = defs.find((p) => p.id === 'custom');
  assert.ok(custom, '有自定义人间体');
  assert.equal(custom.name, '你', '自定义主角默认名字是「你」');
  assert.equal(custom.unlocked, true, '自定义人间体初始解锁');
  assert.equal(custom.locked, false);
  assert.equal(custom.maxBonds, 6, '自定义主角最多六个羁绊');
  assert.equal(defs.filter((p) => p.enabled).length, 1, '只有大古是启用的');
  // 光粒子只够解锁，不会自动解锁预留位
  awardLight(meta, 99999);
  const normalized = normalizeMeta(JSON.parse(JSON.stringify(meta)));
  assert.equal(normalized.light, 99999);
  assert.equal(protagonistUnlocked(normalized, db, 'shin'), false);
  const res = unlockProtagonist(normalized, db, 'shin');
  assert.equal(res.ok, true);
  assert.equal(protagonistUnlocked(normalized, db, 'shin'), true);
  assert.equal(normalized.protagonists.shin.owned[0], 'eagle_alpha');
});

test('光粒子：奖励区间来自模板', () => {
  const rng = new Rng(123);
  for (const kind of ['battle', 'elite', 'boss']) {
    const [lo, hi] = db.config.lightParticle[kind];
    for (let i = 0; i < 50; i++) {
      const n = rollLight(db, rng, kind);
      assert.ok(n >= lo && n <= hi, `${kind} ${n} 超出 ${lo}-${hi}`);
    }
  }
});

test('协战 · 斯特加摩托车：羁绊 > 1 时攻击有 20% 追加 2 点', () => {
  const { b } = newBattle(3, { bonds: ['rena', 'shinjoh'], mechId: 'falcon1' });
  b.rng.next = () => 0; // 命中与 20% 都判定成功
  const enemy = b.aliveEnemies()[0];
  b.applyEffects(cardView(db, { id: 'laser' }), enemy);
  const stega = b.fx.filter((f) => f.kind === 'damage' && f.sources && f.sources.includes('斯特加'));
  assert.equal(stega.length, 1);
  assert.equal(stega[0].amount >= 1, true);
});

test('协战 · 斯特加摩托车：羁绊只有 1 位时不触发', () => {
  const { b } = newBattle(3, { bonds: ['rena'], mechId: 'falcon1' });
  b.rng.next = () => 0;
  const enemy = b.aliveEnemies()[0];
  b.applyEffects(cardView(db, { id: 'laser' }), enemy);
  const stega = b.fx.filter((f) => f.kind === 'assist' && f.id === 'stega');
  assert.equal(stega.length, 0);
});

test('协战 · 装甲车：奇数回合给盾、偶数回合增伤、羁绊 > 3 时同时生效', () => {
  const odd = newBattle(4, { bonds: ['rena'], mechId: 'falcon2' });
  assert.equal(odd.b.turn, 1);
  assert.ok(odd.b.v.block >= 4, '奇数回合应有夏洛克车屏障');
  assert.equal(odd.b.turnDamageBonus, 0);

  odd.b.endTurn();
  assert.equal(odd.b.turn, 2);
  assert.equal(odd.b.turnDamageBonus, 3, '偶数回合应有德拉姆车光束炮');

  const both = newBattle(4, { bonds: ['rena', 'shinjoh', 'iruma', 'munakata'], mechId: 'falcon2' });
  assert.equal(both.run.bondCount(), 4);
  assert.ok(both.b.v.block >= 4, '羁绊 > 3 时奇数回合仍有屏障');
  assert.equal(both.b.turnDamageBonus, 3, '羁绊 > 3 时奇数回合也有光束炮加成');
});

test('协战 · 皮帕坦克：敌人带护盾时伤害 +4', () => {
  const { b } = newBattle(6, { mechId: 'falcon_exj' });
  const enemy = b.aliveEnemies()[0];
  enemy.def = 0; // 去掉防御减伤，比较原始加成
  const before = b.vehicleDamage(10, enemy);
  b.gainBlock(enemy, 20);
  const after = b.vehicleDamage(10, enemy);
  assert.equal(after - before, 4);
  assert.ok(b._sources.includes('皮帕坦克'));
});

test('协战 · 海豚号：致命伤害被压低 5 点并给出弹药充足', () => {
  const { b } = newBattle(7, { mechId: 'yagdrasil' });
  b.rng.next = () => 0; // 20% 必定触发
  b.passives.ancientGene = false; // 排除超古代基因的 -1，单独验证协战
  const enemy = b.aliveEnemies()[0];
  b.v.hp = 10;
  b.dealDamage(b.v, 12, { attack: true, attacker: enemy, type: 'physical' });
  assert.equal(b.v.hp, 3, '12 点伤害被压低 5 点后剩 7 点');
  assert.equal(b.v.statuses.ammo, 1);
  assert.equal(b.fx.filter((f) => f.kind === 'assist' && f.id === 'dolphin').length, 1);

  b.beginPlayerTurn();
  assert.equal(b.v.energy, b.v.energyMax + 1, '弹药充足应让本回合能量 +1');
});

test('协战 · 海豚号：没触发时照常致命', () => {
  const { b } = newBattle(8, { mechId: 'yagdrasil' });
  b.rng.next = () => 0.9; // 20% 判定失败
  const enemy = b.aliveEnemies()[0];
  b.v.hp = 10;
  b.dealDamage(b.v, 12, { attack: true, attacker: enemy, type: 'physical' });
  assert.equal(b.v.hp, 0);
  assert.equal(b.v.statuses.ammo, undefined);
});

// ---------- 人间体被动（重做版） ----------

test('被动解锁：默认只有第一条，光粒子逐条解锁', () => {
  const meta = emptyMeta();
  assert.deepEqual(unlockedPassives(meta, db, 'daigo'), ['ancient_gene']);
  assert.equal(nextPassive(meta, db, 'daigo'), 'light');
  assert.equal(passiveCost(db, 'daigo', 'light'), 120);

  awardLight(meta, 119);
  assert.equal(unlockPassive(meta, db, 'daigo').ok, false);
  awardLight(meta, 1);
  const res = unlockPassive(meta, db, 'daigo');
  assert.equal(res.ok, true);
  assert.equal(res.key, 'light');
  assert.deepEqual(unlockedPassives(meta, db, 'daigo'), ['ancient_gene', 'light']);
  assert.equal(meta.light, 0);
  assert.equal(nextPassive(meta, db, 'daigo'), 'human');
});

test('既是光：机体与奥特曼的光线伤害都 +3', () => {
  const withP = newBattle(53, { passives: ['light'] }).b;
  const without = newBattle(53, { passives: ['ancient_gene'] }).b;
  const dummy = { tags: [], def: 0, statuses: {}, hp: 100, alive: true };
  assert.equal(
    withP.vehicleDamage(10, dummy, 'light') - without.vehicleDamage(10, dummy, 'light'),
    3
  );
  assert.equal(
    withP.vehicleDamage(10, dummy, 'physical') - without.vehicleDamage(10, dummy, 'physical'),
    0
  );
});

test('超古代基因：奥特曼受到超古代伤害也 -2', () => {
  const { b } = newBattle(54, { encounter: enc('e3_final'), passives: ['ancient_gene'] });
  b.transform();
  const before = b.tiga.hp;
  b.dealDamage(b.tiga, 20, { attack: true, attacker: { tags: ['超古代'], isPlayer: false, statuses: {} } });
  assert.equal(before - b.tiga.hp, 18);
});

test('光明：光系攻击无视防御，其他角色无法获得力量', () => {
  const { b } = newBattle(55, { passives: ['ancient_gene'] });
  const normal = b.enemies[0];
  normal.def = 5;
  const base = b.vehicleDamage(20, normal, 'physical');
  b.applyLight(b.v);
  assert.equal(b.v.statuses.light, 1);
  const pierce = b.vehicleDamage(20, normal, 'physical');
  assert.ok(pierce > base, '机体带光明攻击应无视防御');
  b.addStatus(b.v, 'strength', 3);
  assert.equal(b.v.statuses.strength, 3, '光系角色仍可获得力量');

  b.applyLight(normal);
  assert.equal(normal.statuses.radiance, 1);
  b.addStatus(normal, 'strength', 3);
  assert.equal(normal.statuses.strength || 0, 0, '非光系角色无法获得力量');

  const lightEnemy = { uid: 'x', tags: ['光'], alive: true, statuses: {}, hp: 10, spd: 5 };
  b.applyLight(lightEnemy);
  assert.equal(lightEnemy.statuses.light, 1);

  b.transform();
  b.applyLight(b.tiga);
  assert.equal(b.tiga.statuses.light, 1);
});

test('变成光：按（体格+操纵+瞄准）×4% 触发，敌我所有角色获得光明', () => {
  const hit = newBattle(56, { passives: ['become_light'] });
  hit.run.humanUp = { physique: 1, control: 1, aim: 1 }; // 12%
  hit.b.rng.next = () => 0.11;
  hit.b.rollBecomeLight();
  assert.equal(hit.b.v.statuses.light, 1, '自身获得光明');
  for (const e of hit.b.aliveEnemies()) assert.equal(e.statuses.radiance, 1, '每个敌人都获得光芒');

  const miss = newBattle(57, { passives: ['become_light'] });
  miss.run.humanUp = { physique: 1, control: 1, aim: 1 };
  miss.b.rng.next = () => 0.5;
  miss.b.rollBecomeLight();
  assert.equal(miss.b.v.statuses.light, undefined);

  const heavy = newBattle(58, { passives: ['become_light'] });
  heavy.run.humanUp = { physique: 5, control: 5, aim: 5 }; // 60%
  heavy.b.rng.next = () => 0.59;
  heavy.b.rollBecomeLight();
  assert.equal(heavy.b.v.statuses.light, 1);
  assert.equal(heavy.b.enemies[0].statuses.radiance, 1);
});

test('伤害类型：火神炮与导弹是火力类，既是光只加成光线', () => {
  assert.equal(db.cards.get('vulcan').damageType, 'firepower');
  assert.equal(db.cards.get('missile').damageType, 'firepower');
  assert.equal(db.cards.get('strafe').damageType, 'firepower');
  assert.equal(db.cards.get('full_salvo').damageType, 'firepower');
  assert.equal(db.cards.get('laser').damageType, 'light');
  assert.equal(db.cards.get('ap_round').damageType, 'physical');

  const withP = newBattle(60, { passives: ['light'] }).b;
  const without = newBattle(60, { passives: ['ancient_gene'] }).b;
  const dummy = { tags: [], def: 0, statuses: {}, hp: 100, alive: true };
  // 光线 +3，火力不受影响
  assert.equal(withP.vehicleDamage(10, dummy, 'light') - without.vehicleDamage(10, dummy, 'light'), 3);
  assert.equal(withP.vehicleDamage(10, dummy, 'firepower') - without.vehicleDamage(10, dummy, 'firepower'), 0);
  assert.equal(withP.vehicleDamage(10, dummy, 'physical') - without.vehicleDamage(10, dummy, 'physical'), 0);
});

test('兰帕尔特光弹：光线伤害 + 按速度连发，迪拉修姆保持物理', () => {
  const view = cardView(db, { id: 't_lampart' });
  assert.equal(view.damageType, 'light');
  assert.equal(view.effects[0].type, 'damage_chain');
  assert.equal(view.target, true);
  assert.equal(db.cards.get('t_deracium').damageType, 'physical');

  const { b } = newBattle(70, { encounter: enc('e3_final'), passives: ['ancient_gene'] });
  b.transform();
  b.switchForm('sky'); // 空中型速度 +1 → 4
  const boss = b.aliveEnemies()[0];
  b.rng.next = () => 0; // 连发判定全部成功
  b.takeFx();
  b.applyEffects(view, boss);
  const hits = b.fx.filter((f) => f.kind === 'damage' && f.target === boss.uid).length;
  // 首发 + 25+4*10=65% / 45% / 25% / 5% 四次连发
  assert.equal(hits, 5);
});

test('迪拉修姆光流：20 + 体格×3', () => {
  const view = cardView(db, { id: 't_deracium' });
  assert.equal(view.damageType, 'physical');
  assert.equal(view.effects[0].type, 'damage_physique');
  assert.equal(view.effects[0].base, 20);
  assert.equal(view.effects[0].scale, 3);
  assert.ok(view.text.includes('体格'));

  const { run, b } = newBattle(71, { encounter: enc('e3_final') });
  run.humanUp.physique = 3; // 20 + 3×3 = 29
  b.transform();
  b.switchForm('power'); // 力量型物理 +1
  b.passives.ancientGene = false; // 排除超古代 +2，单独验公式
  const boss = b.aliveEnemies()[0];
  boss.def = 0;
  boss.statuses = {};
  b.rng.next = () => 0.99; // 不暴击
  const before = boss.hp;
  b.applyEffects(view, boss);
  assert.equal(before - boss.hp, 30, '29 + 力量型 1');
});

test('迪拉修姆光流：体格满 + 残血才追击强力哉佩利敖', () => {
  const special = cardView(db, { id: 't_power_zepellion' });
  assert.equal(special.damageType, 'light');
  assert.equal(special.hidden, true, '强力哉佩利敖不应出现在牌堆里');

  const setup = (physique, hpPct, seed) => {
    const { run, b } = newBattle(seed, { encounter: enc('e3_final') });
    run.humanUp.physique = physique;
    b.transform();
    b.switchForm('power');
    b.passives.ancientGene = false; // 排除超古代 +2
    const boss = b.aliveEnemies()[0];
    boss.def = 0;
    boss.statuses = {};
    boss.hp = 500;
    b.tiga.hp = Math.floor(b.tiga.maxHp * hpPct);
    b.rng.next = () => 0.99; // 不暴击
    b.piles.hand = [{ uid: 'h1', id: 't_deracium', mode: 'tiga' }];
    b.tiga.energy = 3;
    b.takeFx();
    const turnsBefore = b.tiga.turnsLeft;
    b.playCard(0, boss.uid);
    return { b, dmg: 500 - boss.hp, turnsSpent: turnsBefore - b.tiga.turnsLeft };
  };

  // 迪拉修姆 20+5×3=35（力量型 +1 = 36）+ 追击 40+登场回合数 1 = 41
  const hit = setup(5, 0.4, 72);
  assert.equal(hit.dmg, 36 + 41);
  assert.equal(hit.turnsSpent, 1, '强力哉佩利敖应让持续回合 -1');

  const healthy = setup(5, 0.9, 73);
  assert.equal(healthy.dmg, 36, '生命高于 50% 不追击');
  assert.equal(healthy.turnsSpent, 0);

  const lowPhysique = setup(4, 0.4, 74);
  assert.equal(lowPhysique.dmg, 20 + 4 * 3 + 1, '体格不满 5 级不追击');
  assert.equal(lowPhysique.turnsSpent, 0);
});

test('强力哉佩利敖：回合归零但同归于尽时判胜，没打死才判负', () => {
  const runCase = (bossHp, seed) => {
    const { run, b } = newBattle(seed, { encounter: enc('e3_final') });
    run.humanUp.physique = 5;
    b.transform();
    b.switchForm('power');
    b.passives.ancientGene = false;
    const boss = b.aliveEnemies()[0];
    boss.def = 0;
    boss.statuses = {};
    boss.hp = bossHp;
    b.tiga.turnsLeft = 1; // 追击后归零
    b.tiga.hp = Math.floor(b.tiga.maxHp * 0.4);
    b.rng.next = () => 0.99; // 不暴击
    b.piles.hand = [{ uid: 'h1', id: 't_deracium', mode: 'tiga' }];
    b.tiga.energy = 3;
    b.playCard(0, boss.uid);
    return { b, boss };
  };

  // 迪拉修姆 36 打不死 70 血的 Boss，追击补死 → 判胜
  const win = runCase(70, 76);
  assert.equal(win.boss.alive, false);
  assert.equal(win.b.tiga.turnsLeft, 0);
  assert.equal(win.b.phase, 'won', '同归于尽应判胜');

  // 血够厚没打死 → 回合归零判负
  const lose = runCase(500, 77);
  assert.equal(lose.boss.alive, true);
  assert.equal(lose.b.tiga.turnsLeft, 0);
  assert.equal(lose.b.phase, 'lost');
});

test('计时器闪光改名与数值，闪耀计时器闪光 / 高速移动为隐藏卡', () => {
  const flash = cardView(db, { id: 't_timer_flash' });
  assert.equal(flash.name, '计时器闪光');
  assert.equal(flash.cost, 1);
  assert.equal(flash.effects.find((e) => e.type === 'damage_bond').base, 12);

  const radiant = cardView(db, { id: 't_timer_flash_radiant' });
  assert.equal(radiant.name, '闪耀计时器闪光');
  assert.equal(radiant.hidden, true);
  assert.equal(radiant.effects.find((e) => e.type === 'damage_bond').base, 30);

  const move = cardView(db, { id: 't_high_speed_move' });
  assert.equal(move.name, '高速移动');
  assert.equal(move.hidden, true);
  const decks = Object.values(db.config.tiga.decks).flat();
  assert.ok(!decks.includes('t_timer_flash_radiant'));
  assert.ok(!decks.includes('t_high_speed_move'));
});

test('光明状态下使用哉佩利敖光线 → 追击闪耀计时器闪光', () => {
  const mk = () => {
    const { b } = newBattle(80, { encounter: enc('e3_final') });
    b.transform();
    b.switchForm('multi');
    b.passives.ancientGene = false;
    const boss = b.aliveEnemies()[0];
    boss.def = 0;
    boss.statuses = {};
    boss.hp = 500;
    b.rng.next = () => 0.99; // 不暴击
    b.piles.hand = [{ uid: 'h1', id: 't_zepellion', mode: 'tiga' }];
    b.tiga.energy = 3;
    b.takeFx();
    return { b, boss };
  };

  const withLight = mk();
  withLight.b.tiga.statuses.light = 1;
  withLight.b.playCard(0, withLight.boss.uid);
  assert.equal(withLight.b.fx.filter((f) => f.kind === 'followup').length, 1, '有光明应追击');

  const noLight = mk();
  noLight.b.playCard(0, noLight.boss.uid);
  assert.equal(noLight.b.fx.filter((f) => f.kind === 'followup').length, 0, '没光明不追击');
});

test('空中型速度 > 4 且兰帕尔特连击 > 3 → 追击高速移动给 30 护盾', () => {
  const run = (speed, seed) => {
    const { b } = newBattle(seed, { encounter: enc('e3_final') });
    b.transform();
    b.switchForm('sky');
    b.tiga.speed = speed; // 空中型再 +1
    const boss = b.aliveEnemies()[0];
    boss.hp = 500;
    boss.def = 0;
    b.rng.next = () => 0; // 连发全成功
    b.piles.hand = [{ uid: 'h1', id: 't_lampart', mode: 'tiga' }];
    b.tiga.energy = 3;
    b.takeFx();
    b.playCard(0, boss.uid);
    return b;
  };

  const fast = run(5, 81); // 空中型速度 6 > 4，连击 5 > 3
  assert.equal(fast.fx.filter((f) => f.kind === 'followup').length, 1);
  assert.ok(fast.tiga.block >= 30, `应获得 30 护盾，实际 ${fast.tiga.block}`);

  const slow = run(4, 82); // 空中型速度 5 > 4 仍触发
  assert.equal(slow.fx.filter((f) => f.kind === 'followup').length, 1);

  const base = run(3, 83); // 空中型速度 4，不满足「大于 4」
  assert.equal(base.fx.filter((f) => f.kind === 'followup').length, 0);
});

test('计时器闪光：普通只按每位 1 算，闪耀把晋升的羁绊算 2', () => {
  const damageOf = (cardId, seed) => {
    const { run, b } = newBattle(seed, { encounter: enc('e3_final') });
    run.bonds = ['rena', 'iruma', 'shinji'];
    run.bondAbilities = ['rena'];
    b.transform();
    b.switchForm('multi');
    b.passives.ancientGene = false; // 排除超古代 +2
    const boss = b.aliveEnemies()[0];
    boss.def = 0;
    boss.statuses = {};
    boss.hp = 500;
    b.rng.next = () => 0.99; // 不暴击
    b.takeFx();
    const before = boss.hp;
    b.applyEffects(cardView(db, { id: cardId }), boss);
    return before - boss.hp;
  };

  // 普通：12 + 3 位羁绊（晋升不加成）+ 复合型光线 1 + 丽娜「飞的更高」1 = 17
  assert.equal(damageOf('t_timer_flash', 90), 17);
  assert.equal(cardView(db, { id: 't_timer_flash' }).effects[1].bondsDouble, false);
  assert.ok(!cardView(db, { id: 't_timer_flash' }).text.includes('算 2'));

  // 闪耀：30 + 3 位羁绊 + 1 位晋升额外 = 34，再 + 复合型 1 + 飞的更高 1 = 36
  assert.equal(damageOf('t_timer_flash_radiant', 91), 36);
  assert.equal(cardView(db, { id: 't_timer_flash_radiant' }).effects[1].bondsDouble, true);
});

test('飞鸟信被动：不死身的飞鸟 / 只想守护你 / 我就是我', () => {
  // 暴击率 +10%
  const plain = newBattle(101, { passives: [] });
  const boosted = newBattle(102, { passives: ['immortal_asuka'] });
  assert.equal(plain.run.critChance, 20);
  assert.equal(boosted.run.critChance, 30);

  // 切换形态获得 10 护盾（奥特曼形态）
  const { b: guard } = newBattle(103, { passives: ['only_protect_you'] });
  guard.transform();
  guard.tiga.block = 0;
  guard.switchForm('sky');
  assert.equal(guard.tiga.block, 10);

  // 战机的形态切换（三体战术分离）同样给 10 点护盾
  const { b: sep } = newBattle(111, { passives: ['only_protect_you'] });
  sep.v.block = 0;
  sep.enterSeparated();
  assert.equal(sep.v.block, 10, '分离形态也算切换形态');

  // 获得护盾时按羁绊加值（2 位羁绊 + 1 位已晋升 = 3）
  const { run: r5, b: me } = newBattle(104, { passives: ['i_am_me'], bonds: ['rena', 'iruma'] });
  r5.bondAbilities = ['rena'];
  me.v.block = 0;
  me.gainBlock(me.v, 5);
  assert.equal(me.v.block, 8);

  // 没有被动时不加值
  const { b: plain2 } = newBattle(105, { bonds: ['rena', 'iruma'] });
  plain2.v.block = 0;
  plain2.gainBlock(plain2.v, 5);
  assert.equal(plain2.v.block, 5);
});

test('飞鸟信被动：比赛还没有结束（首次补给不占回合）', () => {
  const { b } = newBattle(106, { passives: ['race_not_over'] });
  const fuelMax = b.fuelMax;

  b.fuel = 0;
  b.beginPlayerTurn();
  assert.equal(b.refueling, false, '第一次补给不进入补给回合');
  assert.equal(b.fuel, fuelMax, '燃料直接补满');
  assert.equal(b.v.energy, b.v.energyMax, '本回合可以正常行动');
  assert.equal(b.refuelFreeUsed, true);

  b.fuel = 0;
  b.beginPlayerTurn();
  assert.equal(b.refueling, true, '第二次补给回到普通补给回合');
  assert.equal(b.v.energy, 0);
});

test('飞鸟信被动：绝不会逃避（耐久归零当回合不判负）', () => {
  // 耐久归零：当回合继续行动，先不判负
  const { b } = newBattle(107, { passives: ['never_flee'] });
  b.v.hp = 3;
  b.dealDamage(b.v, 10, { attack: true, attacker: b.enemies[0] });
  assert.equal(b.v.hp, 0, '耐久照样归零');
  assert.equal(b.phase, 'vehicle', '当回合不判负');
  assert.equal(b.lastStand, true);
  assert.equal(b.pendingTransform, false, '不该被击落');
  assert.ok(b.log.some((l) => l.includes('绝不会逃避')));

  // 回合结束仍未赢 → 判负
  b.endTurn();
  assert.equal(b.phase, 'lost');

  // 同一回合内打赢 → 判胜
  const win = newBattle(110, { passives: ['never_flee'] });
  win.b.v.hp = 3;
  win.b.dealDamage(win.b.v, 10, { attack: true, attacker: win.b.enemies[0] });
  for (const e of win.b.enemies) {
    e.hp = 0;
    e.alive = false;
  }
  win.b.checkEnd();
  assert.equal(win.b.phase, 'won', '回合结束前打赢就不判负');

  // 没有被动时照常击落
  const none = newBattle(109, { passives: [] });
  none.b.v.hp = 3;
  none.b.dealDamage(none.b.v, 10, { attack: true, attacker: none.b.enemies[0] });
  assert.equal(none.b.v.hp, 0);
  assert.equal(none.b.pendingTransform, true, '没有被动就走击落流程');
});

test('最终战燃油耗尽触发变身时清除补给状态', () => {
  const { b } = newBattle(51, { encounter: enc('e3_final') });
  b.fuel = 0;
  b.refueling = true;
  b.transform();
  assert.equal(b.phase, 'tiga');
  assert.equal(b.refueling, false);
  assert.equal(b.piles.hand.length, 4);
});
test('炮类卡牌：德拉克 1 费，麦克斯/全弹发射写明消耗与护盾', () => {
  const delac = cardView(db, { id: 'delac_cannon' });
  assert.equal(delac.cost, 1);
  assert.ok(delac.text.includes('1 能量'));
  const max = cardView(db, { id: 'max_cannon' });
  assert.ok(max.text.includes('3 能量'));
  const full = cardView(db, { id: 'full_salvo' });
  assert.ok(full.text.includes('自动护盾'));
  assert.ok(full.effects.some((e) => e.type === 'status_self' && e.status === 'power_block' && e.amount === 5));
});
test('光芒：无法获得力量，也不再无视护盾', () => {
  const { b } = newBattle(52, { encounter: enc('e3_final') });
  const e = b.aliveEnemies()[0];
  b.applyLight(e);
  assert.equal(e.statuses.radiance, 1);
  b.addStatus(e, 'strength', 5);
  assert.equal(e.statuses.strength || 0, 0, '光芒期间不应获得力量');
  e.block = 50;
  const loss = b.dealDamage(e, 10, { attack: true, attacker: b.v });
  assert.equal(loss, 0, '光明/光芒都不无视护盾');
});
test('奥特曼卡池循环：打出的卡回到专属弃牌堆，抽空后洗回', () => {
  const { b } = newBattle(61, { encounter: enc('e3_final') });
  b.transform();
  b.tiga.energy = 99;
  const idx = b.piles.hand.findIndex((_, i) => b.canPlay(i).ok);
  assert.ok(idx >= 0);
  const played = b.piles.hand[idx];
  assert.ok(b.playCard(idx).ok);
  assert.ok(b.piles.tigaDiscard.some((c) => c.uid === played.uid), '打出的奥特曼卡应进入专属弃牌堆');
  assert.ok(!b.piles.discard.some((c) => c.uid === played.uid), '不应卡在普通弃牌堆');

  const unplayed = b.piles.hand[0];
  b.endTurn();
  if (b.phase === 'tiga') {
    assert.ok(b.piles.tigaDiscard.some((c) => c.uid === unplayed.uid), '回合结束的奥特曼手牌也应回到专属弃牌堆');
    b.piles.tigaDraw = [];
    b.drawTigaHand();
    assert.equal(b.piles.hand.length, db.config.tiga.handSize || 4, '抽空后应洗回而不是断抽');
  }
});

test('黑暗的支配者：受击 30% 获得能量吸收并给攻击者 2 点侵蚀', () => {
  const { b } = newBattle(70, { encounter: enc('e3_final') });
  const boss = b.enemies[0];
  b.rng.next = () => 0; // 必定触发
  b.dealDamage(boss, 10, { attack: true, pierce: true, attacker: b.v });
  assert.equal(boss.statuses.lifesteal, 1, '获得 1 回合能量吸收');
  assert.equal(b.v.statuses.poison, 2, '攻击者获得 2 点侵蚀');
  boss.hp = 50;
  b.v.block = 0;
  b.dealDamage(b.v, 10, { attack: true, pierce: true, attacker: boss });
  assert.equal(boss.hp, 53, '能量吸收按实际伤害的 30% 吸血（8×30%≈3）');
});

test('飞鸟机体：四机与协战效果', () => {
  const shin = db.config.protagonists.find((p) => p.id === 'shin');
  assert.deepEqual(shin.mechs, ['eagle_alpha', 'sperio', 'eagle', 'kurakof']);
  const alpha = newBattle(71, { protagonist: 'shin', mechId: 'eagle_alpha' }).b;
  alpha.beginPlayerTurn();
  assert.equal(alpha.v.block, 3, '塞雷特巡逻车每回合 3 护盾');
  const sperio = newBattle(72, { protagonist: 'shin', mechId: 'sperio' }).b;
  const se = sperio.enemies[0];
  se.def = 0;
  assert.equal(sperio.vehicleDamage(10, se, 'firepower'), 12, '康纳利 07：火力伤害 +2');
  const kura = newBattle(73, { protagonist: 'shin', mechId: 'kurakof' }).b;
  const totalBefore = kura.aliveEnemies().reduce((s, e) => s + e.hp, 0);
  kura.fuel = 3;
  kura.mg5Strike();
  const totalAfter = kura.aliveEnemies().reduce((s, e) => s + e.hp, 0);
  assert.equal(totalBefore - totalAfter, 3, 'MG5 按剩余燃油造成伤害');
});

test('飞鸟羁绊：只招募飞鸟系，能力按新效果生效', () => {
  const run = new Run(db, 80, { protagonist: 'shin', mechId: 'eagle_alpha' });
  assert.equal(run.addBond('rena'), false, '飞鸟不能招募大古的羁绊');
  assert.equal(run.addBond('hibiki'), true);

  const midori = newBattle(81, { protagonist: 'shin', mechId: 'kurakof', bonds: ['midorikawa'], setup: (r) => { r.budget = 1000; r.unlockBondAbility('midorikawa'); } }).b;
  assert.equal(midori.v.statuses.strength, 1, '我最喜欢的戴拿：开局 1 层力量');
  midori.beginPlayerTurn();
  assert.equal(midori.v.statuses.strength, 2, '每回合再 +1 层');

  const kouda = newBattle(82, { protagonist: 'shin', mechId: 'eagle_alpha', bonds: ['kouda'], setup: (r) => { r.budget = 1000; r.unlockBondAbility('kouda'); } }).b;
  kouda.v.block = 0;
  kouda.defendedThisTurn = false;
  kouda.applyEndTurnBonds();
  assert.equal(kouda.v.block, 2, '成为左右手的人：没防御则 +2 护盾');

  const yumi = newBattle(83, { protagonist: 'shin', mechId: 'kurakof', bonds: ['yumimura'], setup: (r) => { r.budget = 1000; r.unlockBondAbility('yumimura'); } }).b;
  yumi.addStatus(yumi.v, 'poison', 2);
  yumi.attackedThisTurn = false;
  yumi.applyEndTurnBonds();
  assert.equal(yumi.v.statuses.poison, undefined, '勇敢之人的手：没攻击则解除一个异常');

  const naka = newBattle(84, { protagonist: 'shin', mechId: 'eagle_alpha', bonds: ['nakajima'], setup: (r) => { r.budget = 1000; r.unlockBondAbility('nakajima'); r.vehicleUp.speed = 5; } }).b;
  naka.speedTemp = 2;
  const e = naka.enemies[0];
  e.def = 0;
  assert.ok(naka.vehicleDamage(10, e, 'physical') >= 16, '出色的矛盾：速度 7 时 +6 伤害');
});

test('力量每回合自然下降一层', () => {
  const { b } = newBattle(90, { encounter: enc('e3_final') });
  b.addStatus(b.v, 'strength', 3);
  b.endTurn();
  assert.equal(b.v.statuses.strength, 2, '回合结束力量 -1');
});

test('最终整备标记随存档保留', () => {
  const run = new Run(db, 95, { mechId: 'yagdrasil' });
  run.finalPrepped = true;
  const back = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
  assert.equal(back.finalPrepped, true);
});

test('协战强化：皮帕破盾追加 10，海豚每回合只触发一次', () => {
  const pipa = newBattle(110, { mechId: 'falcon_exj' }).b;
  const e = pipa.enemies[0];
  e.def = 0;
  e.block = 5;
  const before = e.hp;
  pipa.dealDamage(e, 10, { attack: true, attacker: pipa.v });
  assert.equal(before - e.hp, 15, '破 5 护盾后追加 10 点');

  const dolphin = newBattle(111, { mechId: 'yagdrasil' }).b;
  dolphin.v.hp = 100;
  dolphin.v.block = 0;
  dolphin.rng.next = () => 0;
  const dummy = { isPlayer: false, tags: [], statuses: {} };
  const hp0 = dolphin.v.hp;
  dolphin.dealDamage(dolphin.v, 10, { attack: true, pierce: true, attacker: dummy });
  assert.equal(hp0 - dolphin.v.hp, 5, '20% 触发时降低 5 点');
  assert.equal(dolphin.v.statuses.ammo, 1);
  const hp1 = dolphin.v.hp;
  dolphin.dealDamage(dolphin.v, 10, { attack: true, pierce: true, attacker: dummy });
  assert.equal(hp1 - dolphin.v.hp, 10, '同回合第二次不再减免');
  assert.equal(dolphin.v.statuses.ammo, 1, '弹药充足不叠加');
});

test('飞鸟羁绊基础能力：六个基础技能都生效', () => {
  const kariya = newBattle(120, { protagonist: 'shin', mechId: 'eagle', bonds: ['kariya'], encounter: enc('e3_final') }).b;
  assert.equal(kariya.enemies[0].maxHp - kariya.enemies[0].hp, 20, '库拉克呼主炮支援开局 20 伤害');

  const midori = newBattle(121, { protagonist: 'shin', mechId: 'kurakof', bonds: ['midorikawa'] }).b;
  midori.addStatus(midori.enemies[0], 'strength', 3);
  midori.beginPlayerTurn();
  assert.equal(midori.enemies[0].statuses.strength, 2, '数据分析每回合削 1 层力量');

  const kouda = newBattle(122, { protagonist: 'shin', mechId: 'kurakof', bonds: ['kouda'] }).b;
  kouda.defendedThisTurn = false;
  kouda.applyEndTurnBonds();
  const koudaGain = ['strength', 'energy', 'firepower'].reduce((s, k) => s + (kouda.v.statuses[k] || 0), 0);
  assert.equal(koudaGain, 1, '滑翔机突进：没防御随机获得 1 层');

  const yumi = newBattle(123, { protagonist: 'shin', mechId: 'kurakof', bonds: ['yumimura'] }).b;
  yumi.v.block = 0;
  yumi.blockGainedThisTurn = 0;
  yumi.gainBlock(yumi.v, 10);
  yumi.attackedThisTurn = false;
  yumi.applyEndTurnBonds();
  assert.equal(yumi.v.block, 13, '守护之曲：护盾 +30%');

  const naka = newBattle(124, { protagonist: 'shin', mechId: 'kurakof', bonds: ['nakajima'] }).b;
  assert.equal(naka.bondSpeed(), 1, '线路整改：速度 +1');
});

test('胜利神鹰分离形态与新卡：三机齐射 / 眩晕 / 居韦恩炮', () => {
  const { b } = newBattle(130, { protagonist: 'shin', mechId: 'eagle' });
  b.enterSeparated();
  assert.equal(b.separated, true);
  assert.ok(b.piles.draw.some((c) => c.id === 'tornado_three'), '龙卷雷鸣应替换为三机齐射');
  b.v.statuses.vulnerable = 2;
  b.v.statuses.poison = 2;
  b.v.block = 0;
  b.applyTurnAssist();
  assert.equal(b.v.block, 3, '分离形态每回合 +3 护盾');
  assert.equal(b.v.statuses.vulnerable, 1, '净化 1 层装甲破损');
  assert.equal(b.v.statuses.poison, 1, '净化 1 层侵蚀');

  b.run.vehicleUp.firepower = 3;
  b.v.energy = 99;
  b.piles.hand = [{ uid: 'x', id: 'tornado_three', mode: 'vehicle' }];
  const e = b.enemies[0];
  e.def = 0;
  const before = e.hp;
  b.rng.next = () => 0;
  b.applyEffects(cardView(db, { id: 'tornado_three' }), e);
  assert.equal(before - e.hp, 28, '三机齐射 = 10 + 6×3');
  assert.equal(b.v.statuses.ammo, 1, '获得弹药充足');

  b.addStatus(b.v, 'stun', 1);
  b.beginPlayerTurn();
  assert.equal(b.v.energy, 1, '眩晕时只恢复 1 能量');
  assert.equal(b.v.statuses.stun, undefined);

  const stunBoss = newBattle(131, { protagonist: 'shin', mechId: 'kurakof', encounter: enc('e3_final') }).b;
  const boss = stunBoss.enemies[0];
  boss.statuses.stun = 1;
  stunBoss.fx = [];
  stunBoss.enemyPhase();
  assert.equal(stunBoss.fx.filter((f) => f.kind === 'enemy_move').length, 1, '眩晕敌人只行动 1 次');

  const g = newBattle(132, { protagonist: 'shin', mechId: 'kurakof' }).b;
  const ge = g.enemies[0];
  ge.def = 0;
  ge.statuses.stun = 1;
  const gh = ge.hp;
  g.rng.next = () => 0;
  g.applyEffects(cardView(db, { id: 'gyuvern_cannon' }), ge);
  assert.equal(gh - ge.hp, 19, '居韦恩炮对眩晕目标 15×1.25');
});

test('胜利神鹰未分离协战：未击破护盾追加 5 点', () => {
  const { b } = newBattle(140, { protagonist: 'shin', mechId: 'eagle' });
  const e = b.enemies[0];
  e.def = 0;
  e.block = 20;
  const before = e.hp;
  b.dealDamage(e, 10, { attack: true, attacker: b.v });
  assert.equal(before - e.hp, 5, '护盾未破：追加 5 点穿透伤害');

  e.block = 5;
  e.hp = 100;
  b.dealDamage(e, 10, { attack: true, attacker: b.v });
  assert.equal(100 - e.hp, 5, '击破护盾时不追加');

  b.enterSeparated();
  e.block = 20;
  e.hp = 100;
  b.dealDamage(e, 10, { attack: true, attacker: b.v });
  assert.equal(100 - e.hp, 0, '分离形态不再触发未破盾追伤');
});

test('力量/能源/炮火分别只加成对应伤害类型，并每回合衰减', () => {
  const { b } = newBattle(150, { passives: [] });
  const e = b.enemies[0];
  e.def = 0;
  e.tags = [];
  b.addStatus(b.v, 'strength', 3);
  assert.equal(b.vehicleDamage(10, e, 'physical'), 13);
  assert.equal(b.vehicleDamage(10, e, 'light'), 10);
  assert.equal(b.vehicleDamage(10, e, 'firepower'), 10);
  b.addStatus(b.v, 'energy', 2);
  assert.equal(b.vehicleDamage(10, e, 'light'), 12);
  b.addStatus(b.v, 'firepower', 4);
  assert.equal(b.vehicleDamage(10, e, 'firepower'), 14);
  b.endTurn();
  assert.equal(b.v.statuses.strength, 2);
  assert.equal(b.v.statuses.energy, 1);
  assert.equal(b.v.statuses.firepower, 3);
});

test('绿川麻衣：数据分析随机削一种，最喜欢戴拿锁住自身层数', () => {
  const { b } = newBattle(160, { protagonist: 'shin', mechId: 'eagle', bonds: ['midorikawa'] });
  const e = b.enemies[0];
  b.addStatus(e, 'strength', 2);
  b.addStatus(e, 'energy', 2);
  b.addStatus(e, 'firepower', 2);
  b.beginPlayerTurn();
  const total = (e.statuses.strength || 0) + (e.statuses.energy || 0) + (e.statuses.firepower || 0);
  assert.equal(total, 5, '三种里随机削 1 层');

  const adv = newBattle(161, {
    protagonist: 'shin',
    mechId: 'eagle',
    bonds: ['midorikawa'],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('midorikawa'); },
  }).b;
  adv.v.statuses.strength = 3;
  adv.v.statuses.energy = 3;
  adv.v.statuses.firepower = 3;
  adv.decayStatuses(adv.v);
  assert.equal(adv.v.statuses.strength, 3, '力量不衰减');
  assert.equal(adv.v.statuses.energy, 3, '能源不衰减');
  assert.equal(adv.v.statuses.firepower, 3, '炮火不衰减');
});

test('怪物 ATK 为暴击率，暴击伤害 ×2', () => {
  const { b } = newBattle(170, { passives: [] });
  const e = b.enemies[0];
  e.tags = [];
  e.atk = 10;
  e.statuses = {};
  e.move = { id: 'test', name: '测试攻击', damage: 10 };
  b.v.hp = 200;
  b.v.block = 0;
  b.run.vehicleUp.armor = 0;
  assert.equal(b.enemyCritChance(e), 20, '护甲 0：每点 ATK 2% 暴击');
  b.rng.next = () => 0;
  b.enemyAct(e);
  assert.equal(b.v.hp, 180, '暴击伤害 ×2');
  b.run.vehicleUp.armor = 5;
  assert.equal(b.enemyCritChance(e), 10, '护甲 5：每点 ATK 1% 暴击');
});

test('宗方冷热光束：30% 破甲、15% 冻结', () => {
  const run = new Run(db, 180, { bonds: ['munakata'], mechId: 'falcon1' });
  const b = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(1) });
  b.rng.next = () => 0;
  b.start();
  const e = b.aliveEnemies()[0];
  assert.equal(e.statuses.vulnerable, 1, '30% 破甲');
  assert.equal(e.statuses.freeze, 1, '15% 冻结');

  const run2 = new Run(db, 181, { bonds: ['munakata'], mechId: 'falcon1' });
  const b2 = new Battle({ run: run2, encounter: enc('e1_gorzan'), db, rng: new Rng(1) });
  b2.rng.next = () => 0.99;
  b2.start();
  const e2 = b2.aliveEnemies()[0];
  assert.equal(e2.statuses.vulnerable, undefined);
  assert.equal(e2.statuses.freeze, undefined);
});

test('空仓战法：本回合所有卡消耗 -1，回合开始恢复', () => {
  const { b } = newBattle(200);
  b.v.energy = 5;
  b.piles.hand = [
    { uid: 'one', id: 'empty_magazine', mode: 'vehicle' },
    { uid: 'two', id: 'vulcan', mode: 'vehicle' },
  ];

  assert.equal(b.costOf(b.piles.hand[1]), 2, '火神炮原价 2');

  let res = b.playCard(0, null);
  assert.equal(res.ok, true);
  assert.equal(b.v.energy, 3, '空仓战法扣掉 2 点能量');
  assert.equal(b.costOf(b.piles.hand[0]), 1, '本回合火神炮降到 1 费');

  res = b.playCard(0, b.enemies[0].uid);
  assert.equal(res.ok, true);
  assert.equal(b.v.energy, 2, '火神炮实际只花 1 点能量');

  b.beginPlayerTurn();
  assert.equal(b.costDown, 0, '新回合减费清零');
});
test('装甲修补：8 点护盾，并恢复 3% 耐久', () => {
  const { b } = newBattle(201);
  b.v.energy = 5;
  b.v.hp = 100;
  b.piles.hand = [{ uid: 'patch', id: 'armor_patch', mode: 'vehicle' }];

  const res = b.playCard(0, null);
  assert.equal(res.ok, true);
  assert.equal(b.v.block, 8, '护盾 8');
  assert.equal(b.v.hp, 104, '140 耐久的 3% = 4');
});
test('机动追击：伤害 = 8 + 速度强化的递增加成（1/3/6/10/15）', () => {
  const { run, b } = newBattle(202);
  b.v.energy = 5;
  b.piles.hand = [{ uid: 'chase', id: 'speed_chase', mode: 'vehicle' }];

  const played = (level) => {
    run.vehicleUp.speed = level;
    b.piles.hand = [{ uid: 'chase' + level, id: 'speed_chase', mode: 'vehicle' }];
    b.v.energy = 5;
    let base = null;
    const orig = b.vehicleStrike.bind(b);
    b.vehicleStrike = (t, amount, view, opts) => {
      base = amount;
      return orig(t, amount, view, opts);
    };
    assert.equal(b.playCard(0, b.enemies[0].uid).ok, true);
    b.vehicleStrike = orig;
    return base;
  };

  assert.equal(played(0), 8, '0 级');
  assert.equal(played(1), 9, '1 级 +1');
  assert.equal(played(2), 11, '2 级 +3');
  assert.equal(played(3), 14, '3 级 +6');
});

test('引爆器：本回合每次攻击额外造成目标侵蚀层数的伤害', () => {
  const { b } = newBattle(203);
  const e = b.enemies[0];
  e.block = 0;
  e.hp = 100;
  e.statuses.poison = 3;

  b.detonator = true;
  b.dealDamage(e, 10, { attack: true });
  assert.equal(e.hp, 87, '10 + 3 层侵蚀');

  // 打出卡牌本身也会打开这个开关，回合结束关闭
  b.detonator = false;
  b.v.energy = 5;
  b.piles.hand = [{ uid: 'det', id: 'detonator', mode: 'vehicle' }];
  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.detonator, true);
  b.beginPlayerTurn();
  assert.equal(b.detonator, false);
});

test('应急装甲：12 点护盾并解除一个负面状态', () => {
  const { b } = newBattle(204);
  b.v.energy = 5;
  b.v.block = 0;
  b.v.statuses.weak = 2;
  b.piles.hand = [{ uid: 'ea', id: 'emergency_armor', mode: 'vehicle' }];

  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.v.block, 12);
  assert.equal(b.v.statuses.weak, undefined, '干扰应当被解除');
});
test('风化：侵蚀伤害翻倍，且每回合衰减', () => {
  const { b } = newBattle(205);
  const e = b.enemies[0];
  e.hp = 100;
  e.statuses.poison = 4;
  e.statuses.weathering = 2;

  b.tickPoison(e);
  assert.equal(e.hp, 92, '4 层侵蚀 ×2 = 8');
  assert.equal(e.statuses.poison, 3);

  b.tickPoison(e);
  assert.equal(e.hp, 86, '3 层 ×2 = 6');

  e.statuses.weathering = 1;
  b.decayStatuses(e);
  assert.equal(e.statuses.weathering, undefined, '风化会逐回合衰减');
});

test('飓风旋扇挂风化，酸液弹让侵蚀层数翻倍', () => {
  const { b } = newBattle(206);
  const e = b.enemies[0];
  e.hp = 120;
  b.v.energy = 6;
  b.piles.hand = [
    { uid: 'fan', id: 'hurricane_fan', mode: 'vehicle' },
    { uid: 'acid', id: 'acid_bomb', mode: 'vehicle' },
  ];

  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(e.statuses.weathering, 3, '飓风旋扇挂 3 回合风化');

  e.statuses.poison = 3;
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(e.statuses.poison, 8, '先 +1 层再翻倍：3 → 4 → 8');
  assert.equal(e.statuses.weathering, 3, '酸液弹本身不再挂风化');
});
test('锐视：每层 +5% 暴击率，变身带进迪迦形态并逐回合衰减', () => {
  const { b } = newBattle(207, { crit: true });
  const base = b.run.critChance;
  assert.equal(b.critChanceOf(b.v), base);

  b.v.statuses.keen_sight = 3;
  assert.equal(b.critChanceOf(b.v), base + 15, '3 层锐视 = +15%');

  b.decayStatuses(b.v);
  assert.equal(b.v.statuses.keen_sight, 2, '每回合消耗 1 层');

  b.transform();
  assert.equal(b.tiga.statuses.keen_sight, 2, '锐视带进迪迦形态');
  assert.equal(b.v.statuses.keen_sight, undefined);
  assert.equal(b.critChanceOf(b.tiga), base + 10);
});

test('坦克连呼叫：全体 7 点伤害，1 费', () => {
  const { b } = newBattle(208, { encounter: enc('e1_gorzan_melba') });
  const [e1, e2] = b.enemies;
  e1.hp = 100;
  e2.hp = 100;
  e1.block = 0;
  e2.block = 0;
  b.v.energy = 5;
  b.piles.hand = [{ uid: 'tank', id: 'tank_call', mode: 'vehicle' }];

  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.v.energy, 4, '1 费');
  assert.equal(100 - e1.hp, 7);
  assert.equal(100 - e2.hp, 7);
});
test('机体阶段同样吃暴击：人间体被动与锐视都能在战机上生效', () => {
  const { run, b } = newBattle(210, { protagonist: 'shin', crit: true });
  assert.ok(run.passives.includes('immortal_asuka'), '飞鸟首条被动是锐利');
  assert.equal(run.critChance, 30, '基础 20 + 飞鸟被动 10');
  assert.equal(b.critChanceOf(b.v), 30, '机体阶段直接吃满这 30%');

  b.v.statuses.keen_sight = 2;
  assert.equal(b.critChanceOf(b.v), 40, '再加 2 层锐视的 10%');

  // 让随机数必然低于暴击率，验证真的翻倍
  b.rng.next = () => 0;
  const e = b.aliveEnemies()[0];
  e.def = 0;
  e.block = 0;
  const before = e.hp;
  b.vehicleStrike(e, 10, { damageType: 'physical' });
  assert.equal(before - e.hp, 20, '暴击翻倍');
});
test('全频通话：1 费，对全体施加 1 层装甲破损', () => {
  const { b } = newBattle(211, { encounter: enc('e1_gorzan_melba') });
  const [e1, e2] = b.enemies;
  b.v.energy = 4;
  b.piles.hand = [{ uid: 'ch', id: 'all_channel', mode: 'vehicle' }];

  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.v.energy, 3, '1 费');
  assert.equal(e1.statuses.vulnerable, 1);
  assert.equal(e2.statuses.vulnerable, 1);
});
test('词条：植物每回合回 3% 耐久，融合兽行动次数 +1', () => {
  const { b } = newBattle(212);
  assert.equal(b.regenOf({ tags: ['植物'], maxHp: 90 }), 2, '90 的 3% = 2');
  assert.equal(b.regenOf({ tags: ['植物'], maxHp: 200 }), 6, '200 的 3% = 6');

  const monera = db.enemies.get('monera');
  assert.ok(monera.tags.includes('植物'), '莫奈拉女王也带植物词条');
  assert.equal(b.regenOf({ tags: monera.tags, maxHp: 180 }), 5, '180 的 3% = 5');

  const fuser = { def: 0, spd: 0, maxHp: 100, tags: ['融合兽'], actions: 2, statuses: {} };
  b.applyTagStats(fuser);
  assert.equal(fuser.actions, 3, '融合兽每回合行动 +1');

  // 迪莫杰厄：超古代 +1 防，融合兽让行动次数到 3
  const demo = db.enemies.get('demogorgon');
  const gatan = db.enemies.get('boss_gatanothor');
  const fake = { def: demo.def, spd: demo.spd, maxHp: 240, tags: demo.tags, actions: demo.actions, statuses: {} };
  b.applyTagStats(fake);
  assert.equal(fake.actions, 3, '迪莫杰厄每回合行动 3 次');
  assert.equal(fake.def, demo.def + 1, '超古代 +1 防御');
  assert.ok(demo.hp[1] > gatan.hp[1], '迪莫杰厄耐久高于加坦杰厄');
  assert.ok(demo.atk > gatan.atk, '迪莫杰厄攻击高于加坦杰厄');

  // 强博王与恐龙战车同样是融合兽
  const jumbo = db.enemies.get('jumbo_king');
  assert.ok(jumbo.tags.includes('融合兽'), '强博王是融合兽');
  const jumboFake = { def: jumbo.def, spd: jumbo.spd, maxHp: 230, tags: jumbo.tags, actions: jumbo.actions, statuses: {} };
  b.applyTagStats(jumboFake);
  assert.equal(jumboFake.actions, 3, '强博王每回合 3 次行动');

  const tank = db.enemies.get('dino_tank');
  assert.ok(tank.tags.includes('融合兽'), '恐龙战车是融合兽');
  const tankFake = { def: tank.def, spd: tank.spd, maxHp: 110, tags: tank.tags, actions: tank.actions || 1, statuses: {} };
  b.applyTagStats(tankFake);
  assert.equal(tankFake.actions, 2, '恐龙战车每回合 2 次行动');
});

test('敌人招式的 chance 生效：加坦杰厄石化只有 35%', () => {
  const { b } = newBattle(213);
  const e = b.aliveEnemies()[0];
  e.move = { id: 'petrify', name: '石化光线', intent: 'attack', status: 'petrify', amount: 1, chance: 35 };

  b.rng.next = () => 0.99;
  b.enemyAct(e);
  assert.equal(b.v.statuses.petrify, undefined, '没中就不该石化');

  b.rng.next = () => 0;
  b.enemyAct(e);
  assert.equal(b.v.statuses.petrify, 1, '中了则石化 1 回合');
});
test('杰顿招式：提颈投掷、火球带侵蚀、吸收给反击、瞬移加速度', () => {
  const z = db.enemies.get('zetton');
  const move = (id) => z.moves.find((m) => m.id === id);

  assert.equal(move('smash').name, '提颈投掷');
  assert.ok(!z.moves.some((m) => m.name === '冲击'), '「冲击」应已改名');

  assert.equal(move('fireball').status, 'poison');
  assert.equal(move('fireball').amount, 3);

  assert.equal(move('absorb').block, 10);
  assert.equal(move('absorb').statuses[0].status, 'thorns');

  assert.deepEqual(move('teleport').statuses.map((s) => s.status).sort(), ['haste', 'strength']);

  const { b } = newBattle(215);
  const e = b.aliveEnemies()[0];
  const baseSpd = b.speedOf(e);
  b.addStatus(e, 'haste', 2);
  assert.equal(b.speedOf(e), baseSpd + 2, '加速 +2 速度');

  // 自己回合拿到的增益当回合不衰减
  b.addStatus(e, 'thorns', 1, { fresh: true });
  b.decayStatuses(e);
  assert.equal(e.statuses.thorns, 1, '当回合保留');
  b.decayStatuses(e);
  assert.equal(e.statuses.thorns, undefined, '下一次衰减掉');

  // 招式真的把反击加到自己身上
  e.move = { id: 'absorb', name: '光线吸收', intent: 'defend', target: 'self', block: 10, statuses: [{ status: 'thorns', amount: 1 }] };
  b.enemyAct(e);
  assert.equal(e.statuses.thorns, 1);
  assert.ok(e.block >= 10, '护盾 10');
});
test('机械词条：麻痹几率翻倍，受到攻击 -2', () => {
  const { b } = newBattle(216, { encounter: enc('s2_mecha') });
  const e = b.enemies[0];
  assert.ok(e.tags.includes('机械'), '机械赛文是机械');

  // 减伤：本来 10 点只吃 8 点
  e.hp = 100;
  e.block = 0;
  b.dealDamage(e, 10, { attack: true });
  assert.equal(e.hp, 92, '10 - 2 = 8');

  // 麻痹：电击拳 20%，机械翻倍到 40%，所以 35% 的点也能中
  b.transform();
  b.tiga.statuses = {};
  b.tiga.energy = 3;
  b.rng.next = () => 0.35;
  e.hp = 100;
  e.statuses = {};
  b.piles.hand = [{ uid: 'shock', id: 't_shock_fist', mode: 'tiga' }];
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(e.statuses.paralyze, 1, '35% 落在翻倍后的 40% 里');
});

test('强博王：血量与招式强化', () => {
  const j = db.enemies.get('jumbo_king');
  assert.deepEqual(j.hp, [240, 250]);
  assert.equal(j.atk, 20);
  assert.equal(j.def, 9);
  assert.equal(j.moves.find((m) => m.id === 'charge').damage, 34, '融合冲撞 34 点');
  assert.equal(j.moves.find((m) => m.id === 'flame').damage, 24);
  assert.equal(j.moves.find((m) => m.id === 'poison').amount, 4);
  assert.equal(j.moves.find((m) => m.id === 'shield').block, 26);
});
test('斯菲亚召唤：首次登场必召唤，之后每 4 回合跳行动召唤', () => {
  const { b } = newBattle(217, { encounter: enc('f4_boss') });
  const boss = b.enemies.find((x) => x.tid === 'grand_sphere');
  const pool = ['sphere', 'sphere_beast', 'sphere_shell', 'reicubas'];

  const minions = b.enemies.filter((x) => x.tid !== 'grand_sphere');
  assert.equal(minions.length, 1, '初次登场必定召唤 1 只');
  assert.ok(pool.includes(minions[0].tid), '召唤范围是斯菲亚合成兽与球体');
  assert.equal(boss.summonTick, 0);

  // 前三回合不召唤，第 4 回合跳过行动召唤一只
  const before = b.enemies.length;
  for (let i = 0; i < 3; i++) {
    for (const e of b.enemies) e.plans = [];
    b.enemyPhase();
  }
  assert.equal(b.enemies.length, before, '前 3 回合不召唤');

  for (const e of b.enemies) e.plans = [];
  b.enemyPhase();
  assert.equal(b.enemies.length, before + 1, '第 4 回合召唤 1 只');

  // 斯菲亚光弹改名并附带 1 回合装甲破损
  const bolt = db.enemies.get('grand_sphere').moves.find((m) => m.id === 'bolt');
  assert.equal(bolt.name, '斯菲亚侵蚀');
  assert.equal(bolt.status, 'vulnerable');
  assert.equal(bolt.amount, 1);
});
test('人间体转轮：已解锁的排在前面', () => {
  const meta = emptyMeta();
  const ordered = orderedProtagonists(meta, db);
  assert.equal(ordered.length, db.config.protagonists.length, '一位不少');
  assert.equal(ordered[0].id, 'custom', '初始解锁的自定义主角排第一');
  assert.equal(ordered[1].id, 'daigo', '默认解锁的大古紧随其后');

  const m2 = emptyMeta();
  awardLight(m2, 99999);
  assert.equal(unlockProtagonist(m2, db, 'shin').ok, true);
  const o2 = orderedProtagonists(m2, db);
  assert.equal(o2[0].id, 'custom');
  assert.equal(o2[1].id, 'daigo');
  assert.equal(o2[2].id, 'shin', '解锁后的飞鸟排进已解锁组');
  assert.ok(o2.findIndex((p) => p.id === 'hayata') > 2, '预留位被挤到后面');
});
test('自定义人间体：名字与奥特曼自选，羁绊随机且最多六位', () => {
  const run = new Run(db, 7, { protagonist: 'custom', name: '测试员', ultraman: '赛文奥特曼', bonds: ['rena'] });
  assert.equal(run.name, '测试员');
  assert.equal(run.tigaName, '赛文奥特曼');
  assert.equal(run.deviceName, '变身器');
  assert.equal(run.maxBonds, 6);

  // 池子里混着各家羁绊
  const otherLine = run.bondPool.find(
    (b) => (b.protagonist || 'daigo') === 'shin' && !run.hasBond(b.id)
  );
  assert.ok(otherLine, '池子里有戴拿线的羁绊');
  assert.equal(run.addBond(otherLine.id), true, '自定义主角能招别人家的人');

  // 招满六位后不能再招
  const more = run.bondPool.filter((b) => !run.hasBond(b.id));
  while (run.bonds.length < 6 && more.length) run.addBond(more.shift().id);
  assert.equal(run.bonds.length, 6);
  const extra = run.bondPool.find((b) => !run.hasBond(b.id));
  assert.equal(run.addBond(extra.id), false, '超过六个就招不了了');

  // 大古仍然只能招自己那条线
  const daigoRun = new Run(db, 8, { protagonist: 'daigo', bonds: [] });
  assert.equal(daigoRun.addBond(otherLine.id), false, '大古招不到戴拿线的羁绊');
  assert.equal(daigoRun.maxBonds, 6, '大古自己也是六位');
});
test('自定义主角的五条被动', () => {
  // 受到的所有伤害 -2
  const { b } = newBattle(300, { passives: ['after_eons'] });
  b.v.hp = 100;
  b.v.block = 0;
  b.dealDamage(b.v, 10, { attack: true, attacker: b.enemies[0] });
  assert.equal(100 - b.v.hp, 8, '10 - 2 = 8');

  // 造成伤害 +2 / 按缺失耐久每 10% +1
  const dealt = (passives, hpPct) => {
    const { b: x } = newBattle(301, { passives });
    const e = x.aliveEnemies()[0];
    e.def = 0;
    e.block = 0;
    e.hp = 100;
    x.v.hp = Math.floor(x.v.maxHp * (hpPct ?? 1));
    x.vehicleStrike(e, 10, { damageType: 'physical' });
    return 100 - e.hp;
  };
  assert.equal(dealt([]), 10);
  assert.equal(dealt(['light_warrior']), 12, '光之战士 +2');
  assert.equal(dealt(['hero_needed'], 0.7), 13, '缺 30% 耐久 => +3');
  assert.equal(dealt(['light_warrior', 'hero_needed'], 0.7), 15, '两条叠起来');

  // 被暴击时获得该次伤害 25% 的护盾
  const { b: crit } = newBattle(302, { passives: ['just_like_you'] });
  crit.v.hp = 100;
  crit.v.block = 0;
  crit.dealDamage(crit.v, 20, { attack: true, crit: true, attacker: crit.enemies[0] });
  assert.equal(crit.v.block, 5, '20 的 25%');
});
test('自定义主角：机体从已解锁的机体里自由选', () => {
  const meta = emptyMeta();
  const ids = unlockedMechIds(meta, db);
  assert.ok(ids.includes('falcon1'), '默认能选大古的飞燕一号');
  assert.ok(!ids.includes('eagle_alpha'), '飞鸟没解锁时没有胜利神鹰α号');

  const m2 = emptyMeta();
  awardLight(m2, 99999);
  assert.equal(unlockProtagonist(m2, db, 'shin').ok, true);
  const ids2 = unlockedMechIds(m2, db);
  assert.ok(ids2.includes('eagle_alpha'), '解锁飞鸟后能选胜利神鹰α号');

  // 自定义主角没有固定机体路线
  const def = db.config.protagonists.find((p) => p.id === 'custom');
  assert.deepEqual(def.mechs, [], '自定义主角不预置机体');

  // 选哪台就用哪台，跟人间体无关
  const run = new Run(db, 9, {
    protagonist: 'custom',
    name: '选机者',
    ultraman: '戴拿奥特曼',
    mechId: 'eagle_alpha',
    bonds: [],
  });
  assert.equal(run.mechId, 'eagle_alpha');
  assert.equal(run.mech.id, 'eagle_alpha');
  assert.equal(run.vehicleMaxHp, run.mech.maxHp);
});
test('meta：自定义主角的头像能存活于 normalize', () => {
  const raw = emptyMeta();
  raw.customArt = 'data:image/jpeg;base64,AAAA';
  const meta = normalizeMeta(raw);
  assert.equal(meta.customArt, 'data:image/jpeg;base64,AAAA', '头像不该被 normalize 丢掉');
  // 非图片或超大内容会被丢弃
  assert.equal(normalizeMeta({ ...emptyMeta(), customArt: 'http://x/a.png' }).customArt, undefined);
  assert.equal(normalizeMeta({ ...emptyMeta(), customArt: 'data:image/png;base64,' + 'A'.repeat(400000) }).customArt, undefined);
});
test('早田进的五条被动', () => {
  // 一切的开始：第一回合多抽两张
  const base = newBattle(310, { passives: [] });
  const start = newBattle(310, { passives: ['beginning'] });
  assert.equal(start.b.piles.hand.length, base.b.piles.hand.length + 2, '开局多两张');

  // 奥特曼太强了：物理伤害卡给 1 力量 1 能源
  const { b } = newBattle(311, { passives: ['too_strong'] });
  b.v.energy = 5;
  b.piles.hand = [{ uid: 'h', id: 'anesthetic', mode: 'vehicle' }];
  assert.equal(b.playCard(0, b.aliveEnemies()[0].uid).ok, true);
  assert.equal(b.v.statuses.strength, 1);
  assert.equal(b.v.statuses.energy, 1);

  // 奥特曼并不是神：羁绊进阶半价
  const { run } = newBattle(312, { passives: ['not_god'] });
  assert.equal(run.bondAbilityCost, 100, '200 打五折');

  // 两个生命：最终战燃油耗尽不强制变身
  const fin = newBattle(313, { passives: ['two_lives'], encounter: enc('e4_final') });
  fin.b.fuel = 0;
  fin.b.beginPlayerTurn();
  assert.equal(fin.b.phase, 'vehicle', '有被动时撑到坠毁');
  const noP = newBattle(313, { passives: [], encounter: enc('e4_final') });
  noP.b.fuel = 0;
  noP.b.beginPlayerTurn();
  assert.equal(noP.b.phase, 'tiga', '没有被动时按原规则变身');

  // 再见了奥特曼：击破护盾给 3 力量 3 能源 3 火力
  const { b: bd } = newBattle(314, { passives: ['goodbye_ultra'] });
  const e = bd.aliveEnemies()[0];
  e.block = 5;
  bd.vehicleStrike(e, 10, { damageType: 'physical' });
  assert.equal(e.block, 0, '护盾被打穿');
  assert.equal(bd.v.statuses.strength, 3);
  assert.equal(bd.v.statuses.energy, 3);
  assert.equal(bd.v.statuses.firepower, 3);
});
test('诸星团的五条被动', () => {
  // 奇迹之人：第 7 回合伤害翻倍
  const { b } = newBattle(320, { passives: ['miracle_man'] });
  const hit = (turn) => {
    const e = b.aliveEnemies()[0];
    e.def = 0;
    e.block = 0;
    e.hp = 200;
    b.turn = turn;
    const before = e.hp;
    b.vehicleStrike(e, 10, { damageType: 'physical' });
    return before - e.hp;
  };
  assert.equal(hit(6), 10);
  assert.equal(hit(7), 20, '第七回合翻倍');

  // 行星观测员：对宇宙敌人 +2，受到宇宙敌人伤害 -2
  const { b: ob } = newBattle(321, { passives: ['planet_observer'], encounter: enc('f1_sphere') });
  const ue = ob.aliveEnemies()[0];
  ue.def = 0;
  ue.block = 0;
  ue.hp = 200;
  const beforeU = ue.hp;
  ob.vehicleStrike(ue, 10, { damageType: 'physical' });
  assert.equal(beforeU - ue.hp, 12, '10 + 2');

  ob.v.hp = 100;
  ob.v.block = 0;
  const fakeAttacker = { uid: 'x', name: '斯菲亚球体', tags: ['宇宙'], isPlayer: false, statuses: {} };
  ob.dealDamage(ob.v, 10, { attack: true, attacker: fakeAttacker });
  assert.equal(100 - ob.v.hp, 8, '10 - 2');

  // 吐血的马拉松：机体强化 -30%
  const { run } = newBattle(322, { passives: ['blood_marathon'] });
  const baseCost = db.config.vehicle.costs[0];
  assert.equal(run.upgradeCost('vehicle', 'fuel'), Math.floor(baseCost * 0.7));
  assert.equal(run.upgradeCost('human', 'physique'), db.config.human.costs[0], '人间体锻炼不打折');

  // 第七号队员：六羁绊时受到伤害 -7
  const { b: seven } = newBattle(323, {
    passives: ['seventh_member'],
    bonds: db.bondList.slice(0, 6).map((x) => x.id),
  });
  assert.equal(seven.run.bonds.length, 6);
  seven.v.hp = 100;
  seven.v.block = 0;
  seven.dealDamage(seven.v, 10, { attack: true, attacker: seven.enemies[0] });
  assert.equal(100 - seven.v.hp, 3, '10 - 7');

  // 西边的启明星：耐久低于 50% 时每回合多抽 2 张
  const { b: ms } = newBattle(324, { passives: ['morning_star'] });
  ms.v.hp = Math.floor(ms.v.maxHp * 0.4);
  ms.piles.discard.push(...ms.piles.hand);
  ms.piles.hand = [];
  ms.beginPlayerTurn();
  assert.equal(ms.piles.hand.length, Math.min(8, ms.mech.draw + 2), '5 + 2，且不超过手上限 8');
});
test('风森正辉的五条被动', () => {
  // 觉悟的象征：奥特曼形态回合 +1
  const { run } = newBattle(330, { passives: ['awakening'] });
  const plain = newBattle(331, { passives: [] });
  assert.equal(run.tigaTurns, plain.run.tigaTurns + 1);

  // 友谊的背后：机体火力每升 1 级，伤害 +1
  const { b } = newBattle(332, { passives: ['friendship'] });
  const hit = (firepower) => {
    const e = b.aliveEnemies()[0];
    e.def = 0;
    e.block = 0;
    e.hp = 200;
    b.run.vehicleUp.firepower = firepower;
    const before = e.hp;
    b.vehicleStrike(e, 10, { damageType: 'physical' });
    return before - e.hp;
  };
  assert.equal(hit(0), 10);
  // 火力 3 级本身有 +30%（10 → 13），被动再加 3 点 → 16
  assert.equal(hit(3), 16);

  // 神秘进化树：对植物 +2 / 被植物打 -2 / 免疫侵蚀
  const { b: ev } = newBattle(333, { passives: ['evolution_tree'] });
  const pe = ev.aliveEnemies()[0];
  pe.tags = ['植物'];
  pe.def = 0;
  pe.block = 0;
  pe.hp = 200;
  const beforeP = pe.hp;
  ev.vehicleStrike(pe, 10, { damageType: 'physical' });
  assert.equal(beforeP - pe.hp, 12, '10 + 2');

  ev.v.hp = 100;
  ev.v.block = 0;
  ev.dealDamage(ev.v, 10, {
    attack: true,
    attacker: { uid: 'p', name: '植物', tags: ['植物'], isPlayer: false, statuses: {} },
  });
  assert.equal(100 - ev.v.hp, 8, '10 - 2');

  ev.addStatus(ev.v, 'poison', 3);
  assert.equal(ev.v.statuses.poison, undefined, '侵蚀挂不上去');

  // 无悔的大罪：被石化也保留 1 点能量
  const { b: nr } = newBattle(334, { passives: ['no_regret'] });
  nr.v.statuses.petrify = 1;
  nr.beginPlayerTurn();
  assert.equal(nr.v.energy, 1, '石化也有 1 点');
  const { b: np } = newBattle(335, { passives: [] });
  np.v.statuses.petrify = 1;
  np.beginPlayerTurn();
  assert.equal(np.v.energy, 0, '没有被动就是 0');

  // 挚友的嘱托：战斗结束额外恢复 2%
  const withWill = newBattle(336, { passives: ['friend_will'] });
  const noWill = newBattle(337, { passives: [] });
  const base = noWill.run.afterBattleRepair(10);
  assert.equal(withWill.run.afterBattleRepair(10), base + Math.max(1, Math.floor(withWill.run.vehicleMaxHp * 0.02)));
});
test('乡秀树的五条被动', () => {
  // 向勇敢的MAT战士致敬：燃油将尽 / 奥特曼最后一回合，卡费降到 1
  const { b } = newBattle(340, { passives: ['mat_salute'] });
  const inst = { uid: 'x', id: 'hurricane_fan', mode: 'vehicle' };
  assert.equal(b.costOf(inst), 2, '平时 2 费');
  b.fuel = 1;
  assert.equal(b.costOf(inst), 1);
  b.fuel = 3;

  // 花·太阳·雨：场上敌人多于一个时 +2 / -2
  const { b: fl } = newBattle(341, { passives: ['flowers'], encounter: enc('f1_pack') });
  assert.equal(fl.aliveEnemies().length > 1, true);
  const e = fl.aliveEnemies()[0];
  e.def = 0;
  e.block = 0;
  e.hp = 200;
  const beforeE = e.hp;
  fl.vehicleStrike(e, 10, { damageType: 'physical' });
  assert.equal(beforeE - e.hp, 12, '10 + 2');

  fl.v.hp = 100;
  fl.v.block = 0;
  fl.dealDamage(fl.v, 10, { attack: true, attacker: fl.enemies[0] });
  assert.equal(100 - fl.v.hp, 8, '10 - 2');

  // 谢谢你赛文：锐视不衰减
  const { b: kk } = newBattle(342, { passives: ['thank_you_seven'] });
  kk.v.statuses.keen_sight = 3;
  kk.decayStatuses(kk.v);
  assert.equal(kk.v.statuses.keen_sight, 3);

  // 五大誓言：第 5 回合 +5 力量 +5 火力
  const { b: fo } = newBattle(343, { passives: ['five_oaths'] });
  fo.turn = 4;
  fo.beginPlayerTurn();
  assert.equal(fo.turn, 5);
  assert.equal(fo.v.statuses.strength, 5);
  assert.equal(fo.v.statuses.firepower, 5);

  // 快变成奥特曼：最终战燃油耗尽、耐久过半时先炸全体再变身
  const { b: bu } = newBattle(344, { passives: ['become_ultraman'], encounter: enc('e4_final') });
  bu.v.hp = 100;
  bu.fuel = 0;
  const enemyHp = bu.aliveEnemies()[0].hp;
  bu.beginPlayerTurn();
  assert.equal(bu.phase, 'tiga', '炸完照样变身');
  assert.ok(bu.aliveEnemies()[0].hp < enemyHp || bu.aliveEnemies()[0].alive === false, '全体吃到伤害');
});
test('北斗星司 & 南夕子的五条被动', () => {
  // 银河联邦的戒指：20% 挂装甲破碎
  const { b } = newBattle(350, { passives: ['galactic_ring'] });
  b.rng.next = () => 0;
  const e = b.aliveEnemies()[0];
  e.def = 0;
  e.block = 0;
  e.hp = 200;
  b.vehicleStrike(e, 10, { damageType: 'physical' });
  assert.equal(e.statuses.vulnerable, 1);

  // 超兽没有痛觉：对超兽 +2 / 挨超兽打 -2
  const { b: np } = newBattle(351, { passives: ['no_pain'] });
  const se = np.aliveEnemies()[0];
  se.tags = ['超兽'];
  se.def = 0;
  se.block = 0;
  se.hp = 200;
  const beforeS = se.hp;
  np.vehicleStrike(se, 10, { damageType: 'physical' });
  assert.equal(beforeS - se.hp, 12);

  np.v.hp = 100;
  np.v.block = 0;
  np.dealDamage(np.v, 10, { attack: true, attacker: { uid: 's', name: '超兽', tags: ['超兽'], isPlayer: false, statuses: {} } });
  assert.equal(100 - np.v.hp, 8);

  // 再见月之妹：被干扰 → 6 力量 3 能源
  const { b: ms } = newBattle(352, { passives: ['moon_sister'] });
  ms.addStatus(ms.v, 'weak', 1);
  assert.equal(ms.v.statuses.strength, 6);
  assert.equal(ms.v.statuses.energy, 3);

  // 背负败者的怨念：溢出伤害翻倍砸向剩下的敌人
  const { b: gr } = newBattle(353, { passives: ['grudge'], encounter: enc('f1_pack') });
  const [g1, g2] = gr.aliveEnemies();
  g1.hp = 5;
  g1.block = 0;
  g1.def = 0;
  const g2Before = g2.hp;
  gr.vehicleStrike(g1, 20, { damageType: 'physical' });
  assert.equal(g1.alive, false);
  assert.equal(g2Before - g2.hp, (20 - 5) * 2, '溢出 15 翻倍成 30');

  // 不要放弃这份感情：每 2 位羁绊，奥特曼多撑 1 回合
  const plain = newBattle(354, { passives: [] });
  const withBonds = newBattle(354, {
    passives: ['bond_time'],
    bonds: db.bondList.slice(0, 4).map((x) => x.id),
  });
  assert.equal(withBonds.run.tigaTurns, plain.run.tigaTurns + 2);
});

test('北斗线的三位羁绊', () => {
  // 山中一郎：开场对耐久最高的敌人打 12
  const withY = newBattle(360, { protagonist: 'hokuto_minami', bonds: ['yamamoto'] });
  const without = newBattle(360, { protagonist: 'hokuto_minami', bonds: [] });
  assert.equal(without.b.aliveEnemies()[0].hp - withY.b.aliveEnemies()[0].hp, 12);

  // 薛定谔的山中（进阶）：55% 护盾 5，否则自身干扰 1
  const lucky = newBattle(361, {
    protagonist: 'hokuto_minami',
    bonds: ['yamamoto'],
    setup: (r) => r.bondAbilities.push('yamamoto'),
  });
  lucky.b.rng.next = () => 0;
  lucky.b.v.block = 0;
  lucky.b.beginPlayerTurn();
  assert.equal(lucky.b.v.block, 5);
  const unlucky = newBattle(362, {
    protagonist: 'hokuto_minami',
    bonds: ['yamamoto'],
    setup: (r) => r.bondAbilities.push('yamamoto'),
  });
  unlucky.b.rng.next = () => 0.9;
  unlucky.b.beginPlayerTurn();
  assert.equal(unlucky.b.v.statuses.weak, 1);

  // 龙五郎：开场 3 火力；进阶后被侵蚀恢复 10% 耐久
  const { b: ryu } = newBattle(363, { protagonist: 'hokuto_minami', bonds: ['ryu'] });
  assert.equal(ryu.v.statuses.firepower, 3);
  ryu.run.bondAbilities.push('ryu');
  ryu.v.hp = 50;
  ryu.addStatus(ryu.v, 'poison', 1);
  assert.equal(ryu.v.hp, 50 + Math.floor(ryu.v.maxHp * 0.1));

  // 梅津段：受到不良状态时获得 1 回合光明
  const { b: ume } = newBattle(364, { protagonist: 'hokuto_minami', bonds: ['umezu'] });
  ume.addStatus(ume.v, 'vulnerable', 1);
  assert.equal(ume.v.statuses.light, 1);

  // 奥特曼的第六个弟弟（进阶）：第 6 回合多抽 3 张
  const { b: draw } = newBattle(365, {
    protagonist: 'hokuto_minami',
    bonds: ['umezu'],
    setup: (r) => r.bondAbilities.push('umezu'),
  });
  draw.turn = 5;
  draw.piles.discard.push(...draw.piles.hand);
  draw.piles.hand = [];
  draw.beginPlayerTurn();
  assert.equal(draw.turn, 6);
  assert.equal(draw.piles.hand.length, Math.min(8, draw.mech.draw + 3));
});