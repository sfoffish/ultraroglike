// 核心逻辑测试：不依赖浏览器。运行：node --test tests/engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDatabase, cardView, mechFor, mechVariants, menuHeroOptions, ultraFor, ultraByName, ultraList } from '../js/core/data.js';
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
  startingBondLimit,
  resolveMenuHero,
  setMenuHeroPreset,
  setMenuHeroCustom,
  resetMenuHero,
  MENU_HERO_ART_MAX,
  claimUltraLight,
  cleanUltraLightName,
  ultraLightCandidates,
  ultraLightUsed,
  ULTRA_LIGHT_NAME_MAX,
  freeHostIds,
  canTrialHost,
  trialLoadout,
  fourBrothersPassive3Ready,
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
    allies: opts.allies,
    ultraman: opts.ultraman,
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

// 现有模板还没有夜袭队机体；测试时临时挂一台，验证「燃料耗尽直接变身」的机体绑定规则。
function withRaidMech(fn) {
  const base = db.config.mechs.find((m) => m.id === 'falcon1');
  const mech = {
    ...base,
    id: 'test_night_raider',
    name: '测试夜袭队机体',
    art: '',
    assist: null,
    fuelTransform: true,
    fuelTransformPrompt: '',
  };
  db.config.mechs.push(mech);
  try {
    return fn(mech);
  } finally {
    const i = db.config.mechs.indexOf(mech);
    if (i >= 0) db.config.mechs.splice(i, 1);
  }
}

// 切斯特变身测试用内存替身：临时注册单形态模板并给两位主角挂上 ultra，结束恢复；不写正式配置。
function withTestNexusUltra(fn) {
  const key = 'test_nexus_standin';
  const hadTemplate = Object.prototype.hasOwnProperty.call(db.config, key);
  const prevTemplate = db.config[key];
  const hosts = ['himeya_jun', 'chigusa_ren'].map((id) => db.config.protagonists.find((p) => p.id === id));
  const prev = hosts.map((p) => ({ p, ultra: p.ultra }));
  db.config[key] = { ...db.config.ultraman, name: '测试替身·奈克瑟斯' };
  for (const { p } of prev) p.ultra = key;
  try {
    return fn({ key, template: db.config[key] });
  } finally {
    for (const { p, ultra } of prev) {
      if (ultra === undefined) delete p.ultra;
      else p.ultra = ultra;
    }
    if (hadTemplate) db.config[key] = prevTemplate;
    else delete db.config[key];
  }
}

// 异生兽暂时还没有正式怪兽；测试时临时挂一只，验证死亡积蓄与下一只登场兑现。
function withSpaceBeastEnemy(fn) {
  const base = db.enemies.get('gorzan');
  const def = {
    ...base,
    id: 'test_space_beast',
    name: '测试异生兽',
    tags: ['异生兽'],
    hp: [10, 10],
  };
  db.enemies.set(def.id, def);
  try {
    return fn(def);
  } finally {
    db.enemies.delete(def.id);
  }
}

const spaceBeastEncounter = (enemies = ['test_space_beast']) => ({
  id: 'test_space_beast_encounter',
  name: '异生兽测试',
  kind: 'normal',
  enemies,
});

test('模板可加载且无校验警告', () => {
  assert.equal(db.warnings.length, 0, db.warnings.join('\n'));
  assert.ok(db.cardList.length >= 20);
  assert.equal(db.bondList.length, 108, '既有 102 条 + 春野武藏六条羁绊');
  assert.equal(db.acts.length, 16, '四条剧本各四幕');
  assert.ok(db.encounters.find((e) => e.kind === 'final'));
});

test('雷蒙的最终形态是哥莫拉：召唤怪兽，不算光之巨人', () => {
  const run = new Run(db, 1, { protagonist: 'reimon' });
  assert.equal(run.tigaName, '哥莫拉');
  assert.equal(run.isSummonForm, true, '带 summon 标记，UI 用「怪兽 / 召唤」而非「光之巨人 / 变身」');
  assert.equal(new Run(db, 2, { protagonist: 'daigo' }).isSummonForm, false, '别的主角不受影响');
  const reimon = db.config.protagonists.find((p) => p.id === 'reimon');
  assert.equal(reimon.device, '战斗仪');
  assert.equal(reimon.ultraman, '哥莫拉');
});

test('礼堂光：银河 & 维克特利的切换 / 强化 / 合体槽', () => {
  const { b } = newBattle(600, { protagonist: 'ginga_sho', passives: ['toward_our_dream', 'beyond_yesterday'] });
  b.transform();
  assert.equal(b.tiga.form, 'ginga_strium', '「向着我们的梦想」：银河登场即为斯特利姆');
  assert.equal(b.tiga.energyMax, 4, '能量上限 +1');
  assert.equal(b.duoLabel, '银维');
  assert.equal(b.sv, 0);

  // 切换积攒银维槽；维克特利登场即为骑士
  b.duoSwitch('victory');
  assert.equal(b.tiga.form, 'victory_knight', '「不断超越昨天的自己」：维克特利登场即为骑士');
  assert.equal(b.sv, 1);
  assert.equal(b.duoMerged, false);

  b.duoSwitch('ginga');
  assert.equal(b.tiga.form, 'ginga_strium');
  assert.equal(b.sv, 2);

  // 槽满但当前不是斯特利姆：不合体，且允许继续切换
  b.sv = 5;
  b.duoSwitch('victory');
  assert.equal(b.tiga.form, 'victory_knight');
  assert.equal(b.duoMerged, false, '槽满但形态不是斯特利姆，先不合体');

  // 切回银河（斯特利姆）→ 立即合体
  b.duoSwitch('ginga');
  assert.equal(b.tiga.form, 'ginga_victory');
  assert.equal(b.duoMerged, true, '槽满 + 斯特利姆 = 银河维克特利');

  // 合体后不再切换
  b.duoSwitch('victory');
  assert.equal(b.tiga.form, 'ginga_victory', '合体后保持融合形态');
});

test('礼堂光：抽卡 +1 与三条状态类被动', () => {
  const withB = newBattle(601, { protagonist: 'ginga_sho', passives: ['beyond_yesterday'] });
  const withoutB = newBattle(602, { protagonist: 'ginga_sho' });
  withB.b.transform();
  withoutB.b.transform();
  assert.equal(withB.b.piles.hand.length, withoutB.b.piles.hand.length + 1, '奥特曼形态每回合抽卡 +1');

  // 光芒共鸣：获得光明时 +2 层能源
  const lr = newBattle(603, { protagonist: 'ginga_sho', passives: ['light_resonance'] }).b;
  lr.addStatus(lr.v, 'light', 1);
  assert.equal(lr.v.statuses.light, 1);
  assert.equal(lr.v.statuses.energy, 2);

  // 谢帕顿人偶：回合数为 3 的倍数时获得 1 回合光明
  const sd = newBattle(604, { protagonist: 'ginga_sho', passives: ['shepardon_doll'] }).b;
  sd.turn = 2;
  sd.beginPlayerTurn();
  assert.equal(sd.actor.statuses.light, 1, '第 3 回合光明');
  delete sd.actor.statuses.light;
  sd.turn = 3;
  sd.beginPlayerTurn();
  assert.equal(sd.actor.statuses.light, undefined, '第 4 回合不给');

  // 生命流动的意义：石化时恢复 5% 最大耐久
  const ml = newBattle(605, { protagonist: 'ginga_sho', passives: ['meaning_of_life'] }).b;
  ml.v.hp = 100;
  ml.addStatus(ml.v, 'petrify', 1);
  assert.equal(ml.v.hp, 100 + Math.max(1, Math.floor(ml.v.maxHp * 0.05)));
});

test('形态被动：骑士维克特利每回合光剑，银河维克特利继承双方', () => {
  const { b } = newBattle(610, { protagonist: 'ginga_sho' });
  b.transform();
  assert.equal(b.tiga.form, 'ginga');
  assert.equal(b.tiga.energyMax, 3, '银河基础 3 能量');

  b.duoSwitch('victory');
  assert.equal(b.tiga.form, 'victory');
  assert.equal(b.tiga.energyMax, 3, '维克特利不加能量上限');
  b.duoV2('victory');
  assert.equal(b.tiga.form, 'victory_knight');
  b.beginPlayerTurn();
  assert.equal(b.tiga.statuses.light_sword, 1, '骑士维克特利每回合获得 1 回合光剑');

  // 合体：斯特利姆的能量上限 + 骑士的光剑同时生效
  b.duoUp.ginga = true;
  b.sv = 5;
  b.duoSwitch('ginga');
  assert.equal(b.tiga.form, 'ginga_victory');
  assert.equal(b.tiga.energyMax, 4, '继承斯特利姆的能量上限 +1');
  delete b.tiga.statuses.light_sword;
  b.beginPlayerTurn();
  assert.equal(b.tiga.statuses.light_sword, 1, '继承骑士的每回合光剑');

  // 银河维克特利的专属卡强度
  assert.equal(db.cards.get('gv_break').effects[0].amount, 34, '银河维克特利光线 34');
  assert.equal(db.cards.get('gv_fusion_ray').effects[0].amount, 12, '奥特融合光线 全体 12');
});

test('银河斯特利姆借用奥特兄弟的光线', () => {
  const { b } = newBattle(611, { protagonist: 'ginga_sho', passives: ['toward_our_dream'] });
  b.transform();
  assert.equal(b.tiga.form, 'ginga_strium');
  const deck = db.config.ginga.decks.ginga_strium;
  for (const id of ['g_specium', 's_emerium', 'a_metallium']) {
    assert.ok(deck.includes(id), `斯特利姆卡组含 ${db.cards.get(id).name}`);
  }
  assert.equal(db.cards.get('g_specium').followup, undefined, '银河版斯派修姆没有千兆追击');
  assert.ok(db.cards.get('u_specium').followup, '初代那套追击保留');

  const e = b.aliveEnemies()[0];
  e.def = 0;
  e.block = 0;
  e.hp = 500;
  b.piles.hand = [{ uid: 'metallium', id: 'a_metallium', mode: 'tiga' }];
  b.tiga.energy = 3;
  const before = e.hp;
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(before - e.hp, 18, '梅塔利姆光线 18 点');
  assert.equal(e.statuses.vulnerable, 1, '并挂上装甲破损');

  // 斯特利姆光线附带 1 回合爆发（之后伤害翻倍）
  delete e.statuses.vulnerable;
  b.piles.hand = [{ uid: 'strium', id: 's_strium_beam', mode: 'tiga' }];
  b.tiga.energy = 5;
  const beforeBeam = e.hp;
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(beforeBeam - e.hp, 22, '斯特利姆光线 22 点');
  assert.equal(b.tiga.statuses.burst, 1, '获得 1 回合爆发');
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

test('第一、二幕加长 5 层', () => {
  const byId = new Map(db.acts.map((a) => [a.id, a]));
  for (const id of ['act1', 'act2', 'f1', 'f2', 's1', 's2']) {
    assert.equal(byId.get(id).floors, 14, `${id} 应为 14 层`);
  }
  for (const id of ['act3', 'f3', 's3']) assert.equal(byId.get(id).floors, 9);
  for (const id of ['act4', 'f4', 's4']) assert.equal(byId.get(id).floors, 8);
});

test('开局羁绊数由机体阶级决定：T1=1、T2=2、T3=2、T4=3', () => {
  assert.equal(startingBondLimit({ tier: 1 }), 1);
  assert.equal(startingBondLimit({ tier: 2 }), 2);
  assert.equal(startingBondLimit({ tier: 3 }), 2);
  assert.equal(startingBondLimit({ tier: 4 }), 3);
  assert.equal(startingBondLimit(null), 1);
  assert.equal(startingBondLimit({ tier: 0 }), 1);
  assert.equal(startingBondLimit({ tier: 9 }), 3);
});

test('事件池：不同主角只遇到自己的羁绊事件', () => {
  const daigo = new Run(db, 11, { protagonist: 'daigo', bonds: [] });
  const daigoIds = daigo.eventPool().map((e) => e.id);
  assert.ok(daigoIds.includes('rena_comm'), '大古有自己的羁绊事件');
  assert.ok(!daigoIds.includes('hibiki_lesson'), '看不到飞鸟的羁绊事件');
  const shin = new Run(db, 12, { protagonist: 'shin', bonds: [] });
  const shinIds = shin.eventPool().map((e) => e.id);
  assert.ok(shinIds.includes('hibiki_lesson'), '飞鸟有自己的羁绊事件');
  assert.ok(!shinIds.includes('rena_comm'));
  assert.equal(shinIds.length, new Set(shinIds).size, '同一事件不重复出现');
  // 已招募的羁绊事件不再出现
  const owned = new Run(db, 13, { protagonist: 'daigo', bonds: ['rena'] });
  assert.ok(!owned.eventPool().some((e) => e.id === 'rena_comm'));
  // 自定义人间体可以遇到所有人的羁绊事件
  const custom = new Run(db, 14, { protagonist: 'custom', bonds: [], name: '测试员' });
  const customIds = custom.eventPool().map((e) => e.id);
  assert.ok(customIds.includes('rena_comm'));
  assert.ok(customIds.includes('hibiki_lesson'));
  assert.ok(customIds.includes('umezu_star'));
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

test('卡牌调整：火神炮 6×3 / 2 费，导弹群攻，防御机动 8 盾', () => {
  const v = cardView(db, { id: 'vulcan' });
  assert.equal(v.cost, 2);
  assert.ok(v.text.includes('6 点'));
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
  const voidEnemy = voidBattle.b.enemies[0];
  assert.equal(voidEnemy.block, 10, '异次元：第 1 回合 10 护盾');
  voidEnemy.block = 0;
  voidBattle.b.beginPlayerTurn();
  assert.equal(voidEnemy.block, 10, '异次元：第 2 回合还有 10 护盾');
  voidEnemy.block = 0;
  voidBattle.b.beginPlayerTurn();
  assert.equal(voidEnemy.block, 0, '异次元：第 3 回合不再给');

  const alien = newBattle(8, { encounter: db.encounters.find((e) => e.enemies.includes('yanakagi')) });
  assert.equal(alien.b.enemies[0].spd, db.enemies.get('yanakagi').spd + 1, '宇宙词条应 +1 速度');
});
test('伙伴能力实际生效与 Boss 双行动', () => {
  const iruma = newBattle(31, { bonds: ['iruma'], setup: (r) => { r.budget = 500; r.unlockBondAbility('iruma'); } });
  assert.equal(iruma.b.v.statuses.dexterity, 2, '居间惠开场给 2 层护盾强化');
  const before = iruma.b.v.block;
  iruma.b.gainBlock(iruma.b.v, 10);
  assert.equal(iruma.b.v.block - before, 12, '非卡牌护盾不吃进阶加成：10 + 2 层强化');
  const beforeCard = iruma.b.v.block;
  iruma.b.gainBlock(iruma.b.v, 10, { fromCard: true });
  assert.equal(iruma.b.v.block - beforeCard, 16, '卡牌护盾 +30% 取整：(10 + 2) × 1.3');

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
  assert.equal(ids(falcon1).filter((id) => id === 'falcon_armament').length, 1, '飞燕一号牌组有 1 张武装化改造');
  assert.ok(!ids(falcon1).includes('delac_cannon'));
  assert.equal(ids(falcon2).filter((id) => id === 'delac_cannon').length, 1, '飞燕二号牌组只有 1 张德拉克炮');
  assert.equal(ids(falcon2).filter((id) => id === 'vulcan').length, 4, '飞燕二号牌组有 4 张火神炮');
  assert.ok(ids(exj).includes('exj_freeze') && ids(exj).includes('exj_heat'));
  assert.ok(ids(yag).includes('max_cannon') && ids(yag).includes('full_salvo'));
});

test('飞燕一号特有卡·武装化改造：2 费获得 6 层炮火', () => {
  assert.equal(cardView(db, { id: 'falcon_armament' }).cost, 2);
  const { b } = newBattle(2023, { mechId: 'falcon1', bonds: [], passives: [] });
  b.v.energy = 99;
  b.v.statuses = {};
  b.piles.hand = [{ uid: 'arm_1', id: 'falcon_armament', mode: 'vehicle' }];
  const res = b.playCard(0);
  assert.ok(res.ok);
  assert.equal(b.v.energy, 97, '消耗 2 点能量');
  assert.equal(b.v.statuses.firepower, 6, '获得 6 层炮火');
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

test('人间体：初始不再解锁大古，飞鸟 / 早田可用光粒子解锁', () => {
  const meta = emptyMeta();
  assert.equal(protagonistUnlocked(meta, db, 'daigo'), false, '大古不再初始解锁');
  assert.equal(protagonistUnlocked(meta, db, 'shin'), false);
  assert.equal(protagonistUnlocked(meta, db, 'hayata'), false);
  assert.equal(db.config.protagonists.find((p) => p.id === 'daigo').unlockCost, 600, '大古按常规价位解锁');
  const defs = db.config.protagonists;
  assert.ok(defs.length >= 33, '人间体名录已铺到 33 位');
  assert.equal(new Set(defs.map((p) => p.id)).size, defs.length, 'id 不能重复');
  assert.equal(defs.find((p) => p.id === 'shin').locked, false);
  assert.equal(defs.find((p) => p.id === 'hayata').locked, false, '早田进已有四机与初代模板');
  // 新铺的人间体都是预留位，不能解锁（大古/飞鸟/早田/赛文二人/大空大地/自定义可用）
  const playable = ['daigo', 'shin', 'hayata', 'dan_moroboshi', 'kazamori_masaki', 'daichi', 'yamato_takeshi', 'takayama_fujimiya', 'hibi_mirai', 'sakomizu_shingo', 'go_hideki', 'hokuto_minami', 'higashi_kotaro', 'ohtori_gen', 'haruno_musashi', 'custom'];
  const reserved = defs.filter((p) => !playable.includes(p.id));
  assert.ok(reserved.every((p) => p.locked === true), '其余人间体都还是预留位');
  for (const id of ['dan_moroboshi', 'kazamori_masaki']) {
    assert.equal(defs.find((p) => p.id === id).locked, false, `${id} 已有赛文模板，可以解锁`);
  }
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
  // 早田进同样能解锁，开局机体是科特队专用车
  const hres = unlockProtagonist(normalized, db, 'hayata');
  assert.equal(hres.ok, true);
  assert.equal(protagonistUnlocked(normalized, db, 'hayata'), true);
  assert.equal(normalized.protagonists.hayata.owned[0], 'sssp_car');
  // 诸星团 / 风森正辉：赛文模板已入库，解锁后首机是奥特飞鹰一号 / 一号β
  const dres = unlockProtagonist(normalized, db, 'dan_moroboshi');
  assert.equal(dres.ok, true);
  assert.equal(protagonistUnlocked(normalized, db, 'dan_moroboshi'), true);
  assert.equal(normalized.protagonists.dan_moroboshi.owned[0], 'hawk1_alpha');
  assert.equal(ultraFor(db, 'dan_moroboshi').name, '奥特赛文');
  const kres = unlockProtagonist(normalized, db, 'kazamori_masaki');
  assert.equal(kres.ok, true);
  assert.equal(protagonistUnlocked(normalized, db, 'kazamori_masaki'), true);
  assert.equal(normalized.protagonists.kazamori_masaki.owned[0], 'hawk1_beta');
});

test('奥特之光：按名字给一位已开放的人间体，一个存档只能用一次', () => {
  const meta = emptyMeta();
  assert.equal(ultraLightUsed(meta), false);

  const pool = ultraLightCandidates(db);
  assert.ok(pool.length >= 5, '已开放的人间体都在池子里');
  assert.ok(pool.every((p) => !p.custom && p.locked !== true), '预留位与自定义主角不参与');

  const first = claimUltraLight(meta, db, ' 林 航 ');
  assert.equal(first.ok, true);
  assert.equal(first.name, '林 航', '名字去掉首尾空格');
  assert.ok(pool.some((p) => p.id === first.host.id), '抽到的是池子里的人间体');
  assert.equal(protagonistUnlocked(meta, db, first.host.id), true, '抽到就直接解锁');
  assert.equal(meta.protagonists[first.host.id].owned[0], (first.host.mechs || [])[0], '首机照旧');
  assert.equal(ultraLightUsed(meta), true);

  // 同一个存档只有一次机会
  const again = claimUltraLight(meta, db, '另一个名字');
  assert.equal(again.ok, false);
  assert.equal(ultraLightUsed(meta), true);

  // 名字决定人选：全新存档里写同样的名字，还是同一位
  const meta2 = emptyMeta();
  const same = claimUltraLight(meta2, db, '林 航');
  assert.equal(same.ok, true);
  assert.equal(same.host.id, first.host.id);

  // 名字归一与长度上限
  assert.equal(cleanUltraLightName('  林\n航  '), '林 航');
  assert.equal(cleanUltraLightName('一'.repeat(40)).length, ULTRA_LIGHT_NAME_MAX);
  assert.equal(claimUltraLight(emptyMeta(), db, '   ').ok, false, '空名字不消耗机会');

  // 用过之后 normalizeMeta 要留住名字与人间体
  const restored = normalizeMeta(JSON.parse(JSON.stringify(meta)));
  assert.equal(restored.ultraLight.used, true);
  assert.equal(restored.ultraLight.name, '林 航');
  assert.equal(restored.ultraLight.host, first.host.id);

  // 已开放的人间体全解锁后没有可给的，也不消耗机会
  const full = emptyMeta();
  for (const p of ultraLightCandidates(db)) full.protagonists[p.id] = { unlocked: true, owned: [], passives: [] };
  const none = claimUltraLight(full, db, '林 航');
  assert.equal(none.ok, false);
  assert.equal(ultraLightUsed(full), false, '没给出去就不算用过');
});

test('剧本试用：本篇没解锁也能免费借用，但只有第一条被动与初始机体', () => {
  // 引擎测试的 db 默认不带剧本，这里补上（试用的名单挂在剧本上）
  const dbS = { ...db, scenarios: read('scenarios').scenarios };
  const meta = emptyMeta();
  // 各篇名单：迪迦篇大古、戴拿篇飞鸟、五颗星早田/诸星团/乡/北斗、和平篇东光太郎/凤源/矢的猛
  assert.deepEqual(freeHostIds(dbS, 'glory'), ['daigo']);
  assert.deepEqual(freeHostIds(dbS, 'frontier'), ['shin']);
  assert.deepEqual(freeHostIds(dbS, 'five_stars'), ['hayata', 'dan_moroboshi', 'go_hideki', 'hokuto_minami']);
  assert.deepEqual(freeHostIds(dbS, 'peace'), ['higashi_kotaro', 'ohtori_gen', 'yamato_takeshi']);

  assert.equal(canTrialHost(meta, dbS, 'glory', 'daigo'), true);
  assert.equal(canTrialHost(meta, dbS, 'frontier', 'daigo'), false, '别的篇章不给试用');
  assert.equal(canTrialHost(meta, dbS, 'frontier', 'shin'), true);
  assert.equal(canTrialHost(meta, dbS, 'five_stars', 'hayata'), true);
  assert.equal(canTrialHost(meta, dbS, 'five_stars', 'dan_moroboshi'), true);
  // 乡秀树 / 北斗星司已补模板并解除锁定，五颗星篇可试用；东光太郎在和平篇可试用
  assert.equal(canTrialHost(meta, dbS, 'five_stars', 'go_hideki'), true);
  assert.equal(canTrialHost(meta, dbS, 'five_stars', 'hokuto_minami'), true);
  assert.equal(canTrialHost(meta, dbS, 'peace', 'higashi_kotaro'), true);
  assert.equal(canTrialHost(meta, dbS, 'peace', 'ohtori_gen'), true);

  // 试用只给第一条被动与初始等级的机体
  const load = trialLoadout(dbS, 'hayata');
  assert.equal(load.mech.id, 'sssp_car');
  assert.equal(load.mech.tier, 1);
  assert.deepEqual(load.passives, ['beginning']);

  // 已经解锁/升级过的人走自己的进度，不算试用
  const rich = emptyMeta();
  awardLight(rich, 9999);
  assert.equal(unlockProtagonist(rich, dbS, 'dan_moroboshi').ok, true);
  assert.equal(upgradeMech(rich, dbS, 'dan_moroboshi').ok, true);
  assert.equal(canTrialHost(rich, dbS, 'five_stars', 'dan_moroboshi'), false);
  assert.equal(currentMech(rich, dbS, 'dan_moroboshi').id, 'hawk2');

  // 试用标记会跟着存档走
  const run = new Run(dbS, 5, { protagonist: 'hayata', trial: true, mechId: 'sssp_car', passives: ['beginning'], bonds: [] });
  assert.equal(run.trial, true);
  assert.equal(Run.fromJSON(dbS, JSON.parse(JSON.stringify(run.toJSON()))).trial, true);
  const normal = new Run(dbS, 5, { protagonist: 'hayata', bonds: [] });
  assert.equal(normal.trial, false);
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
  assert.equal(odd.b.v.block, 2, '奇数回合应有夏洛克车屏障');
  assert.equal(odd.b.turnDamageBonus, 0);

  odd.b.endTurn();
  assert.equal(odd.b.turn, 2);
  assert.equal(odd.b.turnDamageBonus, 1, '偶数回合应有德拉姆车光束炮');
  const enemy = odd.b.aliveEnemies()[0];
  enemy.def = 0;
  for (const type of ['firepower', 'physical', 'light']) {
    odd.b.turnDamageBonus = 0;
    const base = odd.b.vehicleDamage(10, enemy, type);
    odd.b.turnDamageBonus = 1;
    assert.equal(odd.b.vehicleDamage(10, enemy, type) - base, type === 'firepower' ? 1 : 0);
  }

  const both = newBattle(4, { bonds: ['rena', 'shinjoh', 'iruma', 'munakata'], mechId: 'falcon2' });
  assert.equal(both.run.bondCount(), 4);
  assert.equal(both.b.v.block, 4, '四羁绊阵容的 2 点起始护盾叠加屏障 2 点');
  assert.equal(both.b.turnDamageBonus, 1, '羁绊 > 3 时奇数回合也有光束炮加成');
});

test('协战 · 皮帕坦克：仅对带护盾的目标伤害 +7', () => {
  const { b } = newBattle(6, { mechId: 'falcon_exj' });
  const enemy = b.aliveEnemies()[0];
  enemy.def = 0; // 去掉防御减伤，比较原始加成
  const before = b.vehicleDamage(10, enemy);
  b.gainBlock(enemy, 20);
  const after = b.vehicleDamage(10, enemy);
  assert.equal(after - before, 7);
  assert.ok(b._sources.includes('皮帕坦克'));
  enemy.block = 0;
  assert.equal(b.vehicleDamage(10, enemy), before, '目标没有护盾时不增伤');
});

test('协战 · 海豚号：致命伤害被压低 5 点并给出弹药充足', () => {
  const { b } = newBattle(7, { mechId: 'yagdrasil' });
  b.rng.next = () => 0.549; // 55% 触发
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
  b.rng.next = () => 0.55; // 55% 边界不触发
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
  assert.equal(b.tiga.statuses.light, 1, '光明继承到奥特曼');
  assert.equal(b.tiga.statuses.strength, 3, '力量继承到奥特曼');
  b.applyLight(b.tiga);
  assert.equal(b.tiga.statuses.light, 2, '再叠一层光明');
});

test('变身后机体状态整体继承：buff 与 debuff 都跟着走', () => {
  const { b } = newBattle(850, { protagonist: 'hayata', mechId: 'sssp_car', encounter: enc('e3_final') });
  b.addStatus(b.v, 'strength', 3);
  b.addStatus(b.v, 'energy', 3);
  b.addStatus(b.v, 'firepower', 1);
  b.addStatus(b.v, 'weakness', 2); // 与 3 层力量抵消，净剩 1 层力量
  b.addStatus(b.v, 'stall', 1);
  b.addStatus(b.v, 'keen_sight', 3);
  b.addStatus(b.v, 'stun', 1);
  b.addStatus(b.v, 'freeze', 1);
  b.addStatus(b.v, 'petrify', 1);
  b.addStatus(b.v, 'paralyze', 1);
  b.transform();

  assert.equal(b.tiga.statuses.strength, 1, '力量继承（已被虚弱抵消到 1 层）');
  assert.equal(b.tiga.statuses.weakness, undefined, '抵消掉的虚弱不会留下');
  assert.equal(b.tiga.statuses.energy, 3, '能源继承');
  assert.equal(b.tiga.statuses.firepower, 1, '炮火继承');
  assert.equal(b.tiga.statuses.stall, 1, '凝滞继承');
  assert.equal(b.tiga.statuses.keen_sight, 3, '锐视继承');
  // 硬控不继承：眩晕 / 冻结 / 石化 / 麻痹在变身时解除
  assert.equal(b.tiga.statuses.stun, undefined, '眩晕不继承');
  assert.equal(b.tiga.statuses.freeze, undefined, '冻结不继承');
  assert.equal(b.tiga.statuses.petrify, undefined, '石化不继承');
  assert.equal(b.tiga.statuses.paralyze, undefined, '麻痹不继承');
  assert.deepEqual(b.v.statuses, {}, '机体侧状态清空，不会重复结算');

  // 单独的虚弱也会继承
  const { b: wb } = newBattle(851, { protagonist: 'hayata', mechId: 'sssp_car', encounter: enc('e3_final') });
  wb.addStatus(wb.v, 'weakness', 2);
  wb.transform();
  assert.equal(wb.tiga.statuses.weakness, 2, '虚弱继承');

  // 继承下来的状态会真的影响奥特曼的伤害
  const foe = b.enemies[0];
  foe.hp = 500;
  foe.def = 0;
  foe.block = 0;
  b.rng.next = () => 0.99;
  b.tigaAttack(foe, 10, 'physical');
  assert.equal(500 - foe.hp, 11, '力量净剩 1 层 → 物理 +1');
});

test('正反状态互相抵消：3 炮火 + 2 弹尽 = 1 炮火', () => {
  const { b: c } = newBattle(852, { protagonist: 'hayata', mechId: 'hawk2' });
  c.addStatus(c.v, 'firepower', 3);
  c.addStatus(c.v, 'out_of_ammo', 2);
  assert.equal(c.v.statuses.firepower, 1, '先有炮火 3，再吃 2 弹尽 → 炮火 1');
  assert.equal(c.v.statuses.out_of_ammo, undefined, '弹尽被吃干净');

  c.addStatus(c.v, 'out_of_ammo', 3);
  assert.equal(c.v.statuses.firepower, undefined, '反向堆更多时炮火归零');
  assert.equal(c.v.statuses.out_of_ammo, 2, '净剩 2 层弹尽');

  // 力量 / 虚弱、能源 / 空能同理
  c.addStatus(c.v, 'weakness', 2);
  c.addStatus(c.v, 'strength', 1);
  assert.equal(c.v.statuses.weakness, 1, '1 力量抵掉 1 虚弱');
  assert.equal(c.v.statuses.strength, undefined);
  c.addStatus(c.v, 'power_drain', 2);
  c.addStatus(c.v, 'energy', 4);
  assert.equal(c.v.statuses.energy, 2, '4 能源抵掉 2 空能');
  assert.equal(c.v.statuses.power_drain, undefined);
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

test('哉佩利敖光线：基础 19，本场每经过 1 回合再 +2；强力哉佩利敖仍为 +1', () => {
  const card = cardView(db, { id: 't_zepellion' });
  assert.equal(card.effects[0].base, 19);
  assert.equal(card.effects[0].perTurn, 2);
  assert.equal(card.text, '造成 19 点光线伤害，本场迪迦每经过 1 回合再 +2。');
  const special = cardView(db, { id: 't_power_zepellion' });
  assert.equal(special.effects[0].base, 40);
  assert.equal(special.effects[0].offset, 1);
  assert.equal(special.effects[0].perTurn, undefined);
  assert.equal(special.text, '造成 40 + 登场回合数 点光线伤害，然后自身持续回合 -1。');

  const setupAfterTurns = (passed, seed) => {
    const { run, b } = newBattle(seed, { encounter: enc('e3_final'), passives: [] });
    b.transform();
    assert.equal(b.tiga.turnsLeft, run.tigaTurns);
    const beforeSwitch = b.tiga.turnsLeft;
    assert.equal(b.switchForm('sky'), true);
    assert.equal(b.tiga.turnsLeft, beforeSwitch, '切换形态不重置已过回合');
    b.tiga.turnsLeft = run.tigaTurns - passed;
    return { run, b };
  };
  const hit = (b, cardId) => {
    b.tiga.statuses = {};
    b.tiga.energy = 9;
    b.rng.next = () => 0.99; // 不暴击
    const boss = b.aliveEnemies()[0];
    Object.assign(boss, { hp: 500, def: 0, block: 0, statuses: {} });
    b.piles.hand = [{ uid: `zp-${cardId}-${b.turn}`, id: cardId, mode: 'tiga' }];
    b.takeFx();
    const before = boss.hp;
    if (cardId === 't_zepellion') {
      assert.equal(b.playCard(0, boss.uid).ok, true);
    } else {
      b.applyEffects(cardView(db, { id: cardId }), boss);
    }
    return before - boss.hp;
  };

  for (const [passed, expected] of [[0, 19], [1, 21], [2, 23], [3, 25]]) {
    const { b } = setupAfterTurns(passed, 810 + passed);
    assert.equal(hit(b, 't_zepellion'), expected, `已过 ${passed} 回合应为 19 + 2×${passed}`);
  }
  const { b: powerB } = setupAfterTurns(2, 820);
  assert.equal(hit(powerB, 't_power_zepellion'), 43, '强力哉佩利敖仍为 40 + 登场回合数 2 + 1');

  // 读档后进入新战斗仍从 run.tigaTurns 重新起算，不保留上一场已过回合。
  const { run } = setupAfterTurns(2, 821);
  const restoredRun = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
  const reloaded = new Battle({ run: restoredRun, encounter: enc('e3_final'), db, rng: new Rng(8211) });
  reloaded.start();
  reloaded.critChanceOf = () => 0;
  reloaded.transform();
  assert.equal(reloaded.switchForm('sky'), true);
  assert.equal(reloaded.tiga.turnsLeft, restoredRun.tigaTurns);
  assert.equal(hit(reloaded, 't_zepellion'), 19);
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
  me.v.statuses.dexterity = 0; // 排除居间惠的护盾强化
  me.gainBlock(me.v, 5);
  assert.equal(me.v.block, 8);

  // 没有被动时不加值
  const { b: plain2 } = newBattle(105, { bonds: ['rena', 'iruma'] });
  plain2.v.block = 0;
  plain2.v.statuses.dexterity = 0;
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
  assert.ok(delac.text.includes('干扰'));
  assert.deepEqual(delac.effects[delac.effects.length - 1], {
    type: 'status_self',
    status: 'weak',
    amount: 1,
  });
  const max = cardView(db, { id: 'max_cannon' });
  assert.ok(max.text.includes('3 能量'));
  const full = cardView(db, { id: 'full_salvo' });
  assert.ok(full.text.includes('自动护盾'));
  assert.ok(full.effects.some((e) => e.type === 'status_self' && e.status === 'power_block' && e.amount === 5));
});

test('德拉克炮使用后自身获得 1 回合干扰，且不会削减自身伤害', () => {
  const { b } = newBattle(140, { mechId: 'falcon2', passives: [] });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.piles.hand = [{ uid: 'd', id: 'delac_cannon', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 84);
  assert.equal(b.v.statuses.weak, 1);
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

test('黑暗的支配者：受击 30% 获得能量吸收并给攻击者 2 点炙蚀', () => {
  const { b } = newBattle(70, { encounter: enc('e3_final') });
  const boss = b.enemies[0];
  b.rng.next = () => 0; // 必定触发
  b.dealDamage(boss, 10, { attack: true, pierce: true, attacker: b.v });
  assert.equal(boss.statuses.lifesteal, 1, '获得 1 回合能量吸收');
  assert.equal(b.v.statuses.poison, 2, '攻击者获得 2 点炙蚀');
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
  assert.equal(hp0 - dolphin.v.hp, 5, '55% 触发时降低 5 点');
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
  midori.addStatus(midori.enemies[0], 'firepower', 3);
  midori.beginPlayerTurn();
  assert.equal(midori.enemies[0].statuses.firepower, 2, '数据分析每回合削 1 层炮火');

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
  assert.equal(b.v.statuses.poison, 1, '净化 1 层炙蚀');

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

test('绿川麻衣：数据分析削炮火，最喜欢戴拿锁住自身层数', () => {
  const { b } = newBattle(160, { protagonist: 'shin', mechId: 'eagle', bonds: ['midorikawa'] });
  const e = b.enemies[0];
  b.addStatus(e, 'strength', 2);
  b.addStatus(e, 'energy', 2);
  b.addStatus(e, 'firepower', 2);
  b.beginPlayerTurn();
  assert.equal(e.statuses.firepower, 1, '炮火削 1 层');
  assert.equal(e.statuses.strength, 2, '力量不动');
  assert.equal(e.statuses.energy, 2, '能源不动');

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
test('装甲修补：5 点护盾，并恢复 3% 耐久', () => {
  const { b } = newBattle(201);
  b.v.energy = 5;
  b.v.hp = 100;
  b.piles.hand = [{ uid: 'patch', id: 'armor_patch', mode: 'vehicle' }];

  const res = b.playCard(0, null);
  assert.equal(res.ok, true);
  assert.equal(b.v.block, 5, '护盾 5');
  assert.equal(b.v.hp, 104, '140 耐久的 3% = 4');
});
test('机动追击：伤害 = 5 + 速度强化的递增加成（1/3/6/10/15）', () => {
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

  assert.equal(played(0), 5, '0 级');
  assert.equal(played(1), 6, '1 级 +1');
  assert.equal(played(2), 8, '2 级 +3');
  assert.equal(played(3), 11, '3 级 +6');
});

test('剧毒针剂：6 点物理伤害 + 2 层炙蚀', () => {
  const { b } = newBattle(203, { protagonist: 'hayata', mechId: 'hawk2' });
  b.v.energy = 5;
  const foe = b.enemies[0];
  foe.def = 0;
  foe.block = 0;
  foe.hp = 100;
  b.piles.hand = [{ uid: 'tox', id: 'toxic_injector', mode: 'vehicle' }];
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(100 - foe.hp, 6, '伤害 6');
  assert.equal(foe.statuses.poison, 2, '炙蚀 2 层');
});

test('凝滞：速度 -1/层，回合 -1，粘黏弹对已减速目标多加 1 层', () => {
  const base = { protagonist: 'hayata', mechId: 'hawk2' };
  const { b } = newBattle(204, base);
  const foe = b.enemies[0];
  foe.spd = 5;
  foe.def = 0;
  foe.block = 0;
  foe.hp = 200;
  b.v.energy = 9;
  assert.equal(b.speedOf(foe), 5);
  foe.statuses.stall = 2;
  assert.equal(b.speedOf(foe), 3, '2 层凝滞速度 -2');

  // 第一发：没有减速 → 1 层
  delete foe.statuses.stall;
  b.piles.hand = [{ uid: 's1', id: 'sticky_bomb', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.statuses.stall, 1, '干净目标只上 1 层');
  assert.equal(200 - foe.hp, 6, '粘黏弹 6 点伤害');
  // 第二发：对方已有凝滞 → 额外 1 层
  b.v.energy = 9;
  b.piles.hand = [{ uid: 's2', id: 'sticky_bomb', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.statuses.stall, 3, '减速状态下 1 + 额外 1 层 = +2');
  // 失衡也算「已减速」
  delete foe.statuses.stall;
  foe.statuses.imbalance = 1;
  b.v.energy = 9;
  b.piles.hand = [{ uid: 's3', id: 'sticky_bomb', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.statuses.stall, 2, '失衡目标同样多吃 1 层');

  // 回合结束自然衰减
  b.v.statuses.stall = 2;
  b.endTurn();
  assert.equal(b.v.statuses.stall, 1, '凝滞每回合 -1');
});

test('高速打击 / 实心弹 / 铁球作战 / 冻结弹 / 速冻导弹', () => {
  const base = { protagonist: 'hayata', mechId: 'hawk2' };

  // 高速打击：9 + 速度差×5
  const { run, b } = newBattle(205, base);
  run.vehicleUp.speed = 4;
  const foe = b.enemies[0];
  foe.spd = 1;
  foe.def = 0;
  foe.block = 0;
  foe.hp = 200;
  b.v.energy = 9;
  b.piles.hand = [{ uid: 'hs', id: 'high_speed_strike', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(200 - foe.hp, 9 + 3 * 5, '9 + (4-1)×5 = 24');

  // 实心弹打击：8 点
  foe.hp = 200;
  b.v.energy = 9;
  b.piles.hand = [{ uid: 'ss', id: 'solid_shot', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(200 - foe.hp, 8);

  // 铁球作战：13，冰冻时翻倍
  foe.hp = 200;
  b.v.energy = 9;
  b.piles.hand = [{ uid: 'ib1', id: 'iron_ball', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(200 - foe.hp, 13);
  foe.hp = 200;
  foe.statuses.freeze = 1;
  b.v.energy = 9;
  b.piles.hand = [{ uid: 'ib2', id: 'iron_ball', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(200 - foe.hp, 32, '冰冻时伤害翻倍，并再吃冻结的 +25% 易伤');
  delete foe.statuses.freeze;

  // 冻结弹：3 点 + 20% 冰冻（rng 0 必中）
  foe.hp = 200;
  b.v.energy = 9;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'fs', id: 'freeze_shot', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(200 - foe.hp, 3);
  assert.equal(foe.statuses.freeze, 1, '冻结弹上冰冻');
  delete foe.statuses.freeze;

  // 速冻导弹：4×3 = 12，35% 冰冻
  foe.hp = 200;
  b.v.energy = 9;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'ff', id: 'flash_freeze_missile', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(200 - foe.hp, 12, '3 段各 4 点');
  assert.ok((foe.statuses.freeze || 0) >= 1, '速冻导弹上冰冻');
});

test('引爆器：本回合每次攻击额外造成目标炙蚀层数的伤害', () => {
  const { b } = newBattle(203);
  const e = b.enemies[0];
  e.block = 0;
  e.hp = 100;
  e.statuses.poison = 3;

  b.detonator = true;
  b.dealDamage(e, 10, { attack: true });
  assert.equal(e.hp, 87, '10 + 3 层炙蚀');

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
test('风化：炙蚀伤害翻倍，且每回合衰减', () => {
  const { b } = newBattle(205);
  const e = b.enemies[0];
  e.hp = 100;
  e.statuses.poison = 4;
  e.statuses.weathering = 2;

  b.tickPoison(e);
  assert.equal(e.hp, 92, '4 层炙蚀 ×2 = 8');
  assert.equal(e.statuses.poison, 3);

  b.tickPoison(e);
  assert.equal(e.hp, 86, '3 层 ×2 = 6');

  e.statuses.weathering = 1;
  b.decayStatuses(e);
  assert.equal(e.statuses.weathering, undefined, '风化会逐回合衰减');
});

test('飓风旋扇挂风化，酸液弹让炙蚀层数翻倍', () => {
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
  assert.equal(b.critChanceOf(b.v), b.run.vehicleCritChance, '机体起点 = 机体基础 + 共享加成');

  b.v.statuses.keen_sight = 3;
  assert.equal(b.critChanceOf(b.v), b.run.vehicleCritChance + 15, '3 层锐视 = +15%');

  b.decayStatuses(b.v);
  assert.equal(b.v.statuses.keen_sight, 2, '每回合消耗 1 层');

  b.transform();
  assert.equal(b.tiga.statuses.keen_sight, 2, '锐视带进迪迦形态');
  assert.equal(b.v.statuses.keen_sight, undefined);
  assert.equal(b.critChanceOf(b.tiga), b.run.critChance + 10, '变身后按 20% 基础算');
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
  assert.equal(run.critChance, 30, '变身后：基础 20 + 飞鸟被动 10');
  assert.equal(run.vehicleCritChance, 15, '机体：基础 5 + 飞鸟被动 10');
  assert.equal(b.critChanceOf(b.v), 15, '机体吃 5% 基础 + 共享加成');

  b.v.statuses.keen_sight = 2;
  assert.equal(b.critChanceOf(b.v), 25, '再加 2 层锐视的 10%');

  // 让随机数必然低于暴击率，验证真的翻倍
  b.rng.next = () => 0;
  const e = b.aliveEnemies()[0];
  e.def = 0;
  e.block = 0;
  const before = e.hp;
  b.vehicleStrike(e, 10, { damageType: 'physical' });
  assert.equal(before - e.hp, 20, '暴击翻倍');
});
test('蓄力对机体也生效：鹰号「高能激光」的 crit_up 不再空发', () => {
  const { run, b } = newBattle(213, { crit: true });
  const base = b.critChanceOf(b.v);
  assert.equal(base, run.vehicleCritChance, '机体起点 = 机体基础 + 共享加成');

  b.v.statuses.crit_up = 20;
  assert.equal(b.critChanceOf(b.v), base + 20, '机体吃到蓄力');

  // 蓄力让机体真的打出暴击：同一发基础伤害，暴击版是普通版的 2 倍
  const e = b.aliveEnemies()[0];
  e.def = 0;
  e.block = 0;
  const realCrit = b.critChanceOf;
  b.critChanceOf = () => 0;
  let hp = e.hp;
  b.vehicleStrike(e, 10, { damageType: 'physical' });
  const normal = hp - e.hp;
  b.critChanceOf = realCrit;
  b.rng.next = () => 0;
  hp = e.hp;
  b.vehicleStrike(e, 10, { damageType: 'physical' });
  const crit = hp - e.hp;
  assert.equal(crit, normal * 2, '蓄力后暴击翻倍');

  // 高能激光是机体卡，它的 status_self 必须落在机体身上（而不是空发）
  const { b: b2 } = newBattle(214, { crit: true });
  b2.v.energy = 9;
  b2.piles.hand = [{ uid: 'hawk', id: 'hawk_high_laser', mode: 'vehicle' }];
  assert.equal(b2.playCard(0, b2.aliveEnemies()[0]).ok, true);
  assert.ok((b2.v.statuses.crit_up || 0) > 0, '高能激光给机体挂上蓄力');
  assert.ok(b2.critChanceOf(b2.v) > b2.run.vehicleCritChance, '机体暴击率随之提高');

  // 蓄力会带进变身：transform 整体搬运机体状态，变身后继续吃这 20%
  const { run: run3, b: b3 } = newBattle(215, { crit: true });
  b3.v.statuses.crit_up = 20;
  b3.transform();
  assert.equal(b3.tiga.statuses.crit_up, 20, '蓄力带进变身');
  assert.equal(b3.critChanceOf(b3.tiga), run3.critChance + 20, '变身后按 20% 基础 + 蓄力算');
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
test('词条：植物每回合回 1% 耐久（至少 1 点），融合兽行动次数 +1', () => {
  const { b } = newBattle(212);
  assert.equal(b.regenOf({ tags: ['植物'], maxHp: 90 }), 1, '90 的 1% 不足 1 点，至少回 1');
  assert.equal(b.regenOf({ tags: ['植物'], maxHp: 200 }), 2, '200 的 1% = 2');

  const monera = db.enemies.get('monera');
  assert.ok(monera.tags.includes('植物'), '莫奈拉女王也带植物词条');
  assert.equal(b.regenOf({ tags: monera.tags, maxHp: 180 }), 1, '180 的 1% = 1');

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

test('词条：麦加奇拉斯是四次元机器兽（异次元 + 机械）', () => {
  const e = db.enemies.get('mecha_giras');
  assert.ok(e.tags.includes('异次元'), '麦加奇拉斯带异次元词条（四次元机器兽）');
  assert.ok(e.tags.includes('机械'), '它同时仍是机器人');
  const { b } = newBattle(214);
  assert.equal(b.tagValue(e, 'dr'), 2, '机械：受到的攻击伤害 -2');
  assert.equal(b.tagValue(e, 'shield_turn'), 10, '异次元：前 2 回合每回合 10 护盾');

  // 实战：第 3 幕精英遭遇 p3_mecha，开场就该挂 10 点次元屏障
  const enc = db.encounters.find((x) => x.id === 'p3_mecha');
  assert.ok(enc, 'p3_mecha 遭遇存在');
  const fight = newBattle(215, { encounter: enc });
  const mecha = fight.b.aliveEnemies()[0];
  assert.equal(mecha.name, '麦加奇拉斯');
  assert.equal(mecha.block, 10, '异次元：开场 10 护盾');
});

test('词条：达隆与加坦杰厄都带水生（深海）', () => {
  const daron = db.enemies.get('daron');
  const gatan = db.enemies.get('boss_gatanothor');
  assert.ok(daron.tags.includes('水生'), '达隆是潮风岛近海的章鱼');
  assert.ok(gatan.tags.includes('水生'), '加坦杰厄是深海里的邪神');
  assert.ok(gatan.tags.includes('超古代') && gatan.tags.includes('黑暗的支配者'), '加坦杰厄原有词条保留');
  const { b } = newBattle(216);
  assert.equal(b.tagValue(daron, 'poison_extra'), 1, '水生：炙蚀每回合多掉 1 层');
  assert.equal(b.tagValue(gatan, 'poison_extra'), 1);
});

test('词条：负能量怪兽（妄想赛文 / 霍 / 普拉茨玛 / 米娜茨玛）', () => {
  for (const id of ['delusion_seven', 'ho', 'punazma', 'minazma']) {
    const e = db.enemies.get(id);
    assert.ok(e && e.tags.includes('负能量'), `${id} 带负能量词条`);
  }
  const negTag = db.config.tags['负能量'];
  assert.ok(negTag, '负能量词条有定义');
  // 词条现在带「受到的光线伤害 -1」（lightDr），不只是标记
  assert.ok(
    (negTag.effects || []).some((e) => e.type === 'lightDr' && e.amount === 1),
    '负能量：受到的光线伤害 -1'
  );

  const { b } = newBattle(217, { passives: ['memory_teacher'] });
  const enemy = { tags: ['负能量'], def: 0, statuses: {}, hp: 100, alive: true };
  assert.equal(b.vehicleDamage(10, enemy), 12, '回忆中的老师：对负能量 +2');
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
test('杰顿招式：提颈投掷、火球带炙蚀、吸收给反击、瞬移加速度', () => {
  const z = db.enemies.get('zetton');
  const move = (id) => z.moves.find((m) => m.id === id);

  assert.equal(move('smash').name, '提颈投掷');
  assert.ok(!z.moves.some((m) => m.name === '冲击'), '「冲击」应已改名');

  assert.equal(move('fireball').status, 'poison');
  assert.equal(move('fireball').amount, 5);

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
  assert.ok(!j.moves.some((m) => m.name === '触手'), '强博王不再有触手');
});

test('融合兽：泰兰特 / 古兰特王，泰兰特补上冰雾放射', () => {
  const { b } = newBattle(218);
  const tyrant = db.enemies.get('tyrant');
  const grand = db.enemies.get('grand_king');
  assert.ok(tyrant.tags.includes('融合兽'), '泰兰特是融合兽');
  assert.ok(grand.tags.includes('融合兽'), '古兰特王是融合兽');
  assert.ok(db.config.tags['融合兽'], '融合兽词条有定义');

  const ice = tyrant.moves.find((m) => m.name === '冰雾放射');
  assert.ok(ice, '泰兰特要有冰雾放射');
  assert.equal(ice.intent, 'attack_debuff');
  assert.equal(ice.damage, 8);
  assert.equal(ice.status, 'freeze');
  assert.equal(ice.chance, 30);

  const tyrantFake = { def: tyrant.def, spd: tyrant.spd, maxHp: 112, tags: tyrant.tags, statuses: {} };
  b.applyTagStats(tyrantFake);
  assert.equal(tyrantFake.actions, 2, '融合兽：泰兰特每回合行动 +1');

  const grandFake = { def: grand.def, spd: grand.spd, maxHp: 215, tags: grand.tags, actions: grand.actions, statuses: {} };
  b.applyTagStats(grandFake);
  assert.equal(grandFake.actions, 3, '古兰特王原本 2 次行动，融合兽 +1');
});
test('古兰斯菲亚：1 动、耐久 200', () => {
  const e = db.enemies.get('grand_sphere');
  assert.deepEqual(e.hp, [200, 200], '耐久固定 200');
  assert.equal(e.actions || 1, 1, '古兰斯菲亚每回合只行动 1 次');

  const { b } = newBattle(219, { encounter: enc('f4_boss') });
  const boss = b.enemies.find((x) => x.tid === 'grand_sphere');
  assert.equal(boss.maxHp, 200, '实战里也是 200 耐久');
  assert.equal(boss.actions || 1, 1, '实战里也只有 1 次行动');
});

test('莫奈拉女王：触手 8 / 50% 削燃料或回合，光弹 10，屏障 12；戴斯法萨光束炮 23', () => {
  const monera = db.enemies.get('monera');
  const tentacle = monera.moves.find((m) => m.id === 'tentacle');
  assert.equal(tentacle.damage, 8);
  assert.ok(!tentacle.times || tentacle.times === 1, '女王触手是单段 8 伤害');
  assert.deepEqual(tentacle.drain, { chance: 50, fuel: 1, turn: 1 });
  assert.equal(monera.moves.find((m) => m.id === 'bolt').damage, 10);
  assert.equal(monera.moves.find((m) => m.id === 'guard').block, 12);
  assert.equal(db.enemies.get('deathfacer').moves.find((m) => m.id === 'cannon').damage, 23);

  // 机体阶段：50% 触发时扣 1 燃油
  const { b } = newBattle(220, { encounter: enc('f2_boss') });
  const m = b.enemies.find((e) => e.tid === 'monera');
  assert.ok(m, 'f2_boss 里有莫奈拉女王');
  m.move = tentacle;
  const fuel0 = b.fuel;
  b.rng.next = () => 0;
  b.enemyAct(m);
  assert.equal(b.fuel, Math.max(0, fuel0 - 1), '女王触手：燃料 -1');

  const fuel1 = b.fuel;
  b.rng.next = () => 0.99;
  m.move = tentacle;
  b.enemyAct(m);
  assert.equal(b.fuel, fuel1, '没触发时不扣燃料');

  // 奥特曼阶段：扣 1 回合持续时间
  b.transform();
  assert.equal(b.phase, 'tiga');
  const turns0 = b.tiga.turnsLeft;
  m.move = tentacle;
  b.rng.next = () => 0;
  b.enemyAct(m);
  assert.equal(b.tiga.turnsLeft, Math.max(0, turns0 - 1), '女王触手：持续回合 -1');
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
  assert.equal(bolt.name, '斯菲亚炙蚀');
  assert.equal(bolt.status, 'vulnerable');
  assert.equal(bolt.amount, 1);
});
test('人间体转轮：已解锁的排在前面', () => {
  const meta = emptyMeta();
  const ordered = orderedProtagonists(meta, db);
  assert.equal(ordered.length, db.config.protagonists.length, '一位不少');
  assert.equal(ordered[0].id, 'custom', '自定义主角始终解锁，排第一');
  assert.equal(ordered[1].id, 'daigo', '大古不再初始解锁，但仍是配置里的第一位');

  const m2 = emptyMeta();
  awardLight(m2, 99999);
  assert.equal(unlockProtagonist(m2, db, 'shin').ok, true);
  const o2 = orderedProtagonists(m2, db);
  assert.equal(o2[0].id, 'custom');
  assert.equal(o2[1].id, 'shin', '解锁后的飞鸟排进已解锁组');
  assert.equal(o2[2].id, 'daigo');
  assert.ok(o2.findIndex((p) => p.id === 'hayata') > 2, '预留位被挤到后面');
});
test('自定义人间体：名字与奥特曼自选，羁绊随机且最多六位', () => {
  const run = new Run(db, 7, { protagonist: 'custom', name: '测试员', ultraman: '奥特赛文', bonds: ['rena'] });
  assert.equal(run.name, '测试员');
  assert.equal(run.tigaName, '奥特赛文');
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
  assert.deepEqual(unlockedMechIds(meta, db), [], '新存档一位人间体都没有，自定义主角没有机体可选');

  const m2 = emptyMeta();
  awardLight(m2, 99999);
  assert.equal(unlockProtagonist(m2, db, 'daigo').ok, true);
  const ids = unlockedMechIds(m2, db);
  assert.ok(ids.includes('falcon1'), '解锁大古后能选飞燕一号');
  assert.ok(!ids.includes('eagle_alpha'), '飞鸟没解锁时没有胜利神鹰α号');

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
  // 一切的开始：第一回合多抽三张
  const base = newBattle(310, { passives: [] });
  const start = newBattle(310, { passives: ['beginning'] });
  assert.equal(start.b.piles.hand.length, base.b.piles.hand.length + 3, '开局多三张');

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

  // 恒星观测员：对宇宙敌人 +2，受到宇宙敌人伤害 -2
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

  // 第七号队员：六羁绊集齐时，每回合 35% 得 7 护盾
  const { b: seven } = newBattle(323, {
    passives: ['seventh_member'],
    bonds: db.bondList.slice(0, 6).map((x) => x.id),
  });
  assert.equal(seven.run.bonds.length, 6);
  seven.v.statuses.dexterity = 0; // 排除居间惠的护盾强化
  seven.rng.next = () => 0;
  seven.v.block = 0;
  seven.beginPlayerTurn();
  assert.equal(seven.v.block, 7, '35% 触发：+7 护盾');
  seven.rng.next = () => 0.9;
  seven.v.block = 0;
  seven.beginPlayerTurn();
  assert.equal(seven.v.block, 0, '没触发');
  const { b: five } = newBattle(325, {
    passives: ['seventh_member'],
    bonds: db.bondList.slice(0, 5).map((x) => x.id),
  });
  five.rng.next = () => 0;
  five.v.block = 0;
  five.beginPlayerTurn();
  assert.equal(five.v.block, 0, '羁绊不足 6 位不触发');

  // 西边的启明星：耐久低于 50% 时每回合多抽 2 张
  const { b: ms } = newBattle(324, { passives: ['morning_star'] });
  ms.v.hp = Math.floor(ms.v.maxHp * 0.4);
  ms.piles.discard.push(...ms.piles.hand);
  ms.piles.hand = [];
  ms.beginPlayerTurn();
  assert.equal(ms.piles.hand.length, Math.min(8, ms.mech.draw + 2), '5 + 2，且不超过手上限 8');
});
test('风森正辉的五条被动', () => {
  // 觉悟的象征：造成伤害时 25% 施加 1 回合干扰（不再加持续回合）
  const { run, b: awb } = newBattle(330, { passives: ['awakening'] });
  const plain = newBattle(331, { passives: [] });
  assert.equal(run.tigaTurns, plain.run.tigaTurns);
  awb.rng.next = () => 0;
  const aw = awb.aliveEnemies()[0];
  aw.def = 0;
  aw.hp = 100;
  awb.vehicleStrike(aw, 10, { damageType: 'physical' });
  assert.equal(aw.statuses.weak, 1, '25% 触发时给目标 1 回合干扰');
  awb.rng.next = () => 0.99;
  awb.vehicleStrike(aw, 10, { damageType: 'physical' });
  assert.equal(aw.statuses.weak, 1, '未触发时不叠加');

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

  // 神秘进化树：对植物 +2 / 被植物打 -2 / 免疫炙蚀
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
  assert.equal(ev.v.statuses.poison, undefined, '炙蚀挂不上去');

  // 无悔的大罪：被石化也保留 2 点能量
  const { b: nr } = newBattle(334, { passives: ['no_regret'] });
  nr.v.statuses.petrify = 1;
  nr.beginPlayerTurn();
  assert.equal(nr.v.energy, 2, '石化也有 2 点');
  const { b: nr2 } = newBattle(338, { passives: ['no_regret'] });
  nr2.transform();
  nr2.tiga.statuses.petrify = 1;
  nr2.beginPlayerTurn();
  assert.equal(nr2.tiga.energy, 2, '奥特曼被石化也留 2 点');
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
  assert.equal(b.costOf(inst), 3, '平时 3 费');
  b.fuel = 1;
  assert.equal(b.costOf(inst), 1);
  b.fuel = 3;

  // 花·太阳·雨：场上敌人多于一个时 +2 / -2
  const { b: fl } = newBattle(341, { passives: ['flowers'], encounter: enc('f2_pack') });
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
  const { b: gr } = newBattle(353, { passives: ['grudge'], encounter: enc('f2_pack') });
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

test('东光太郎的五条被动', () => {
  // 拳击手：物理伤害 +2，光线不吃
  const { b } = newBattle(370, { passives: ['boxer'] });
  const e = b.aliveEnemies()[0];
  e.def = 0;
  e.block = 0;
  e.hp = 200;
  b.vehicleStrike(e, 10, { damageType: 'physical' });
  assert.equal(200 - e.hp, 12, '10 + 2');
  const hp2 = e.hp;
  b.vehicleStrike(e, 10, { damageType: 'light' });
  assert.equal(hp2 - e.hp, 10, '光线不加');

  // 现在正是拯救地球之时：每解锁一位奥特兄弟，伤害 +1
  const none = newBattle(371, { passives: ['save_earth_now'], allies: 0 });
  const all = newBattle(372, { passives: ['save_earth_now'], allies: 4 });
  for (const { b: bb } of [none, all]) {
    const target = bb.aliveEnemies()[0];
    target.def = 0;
    target.block = 0;
    target.hp = 200;
  }
  const e1 = none.b.aliveEnemies()[0];
  const e2 = all.b.aliveEnemies()[0];
  none.b.vehicleStrike(e1, 10, { damageType: 'physical' });
  all.b.vehicleStrike(e2, 10, { damageType: 'physical' });
  assert.equal(200 - e1.hp, 10);
  assert.equal(200 - e2.hp, 14, '10 + 4');

  // 母亲的相片：致命伤恢复 35% 耐久，每局只救一次
  const { run, b: mp } = newBattle(373, { passives: ['mother_photo'] });
  const maxHp = mp.v.maxHp;
  mp.v.hp = 5;
  mp.v.block = 0;
  mp.dealDamage(mp.v, 999, { attack: true, attacker: mp.enemies[0] });
  assert.equal(mp.v.hp, Math.floor(maxHp * 0.35), '按最大耐久 35% 救回来');
  assert.equal(run.motherPhotoUsed, true);
  assert.equal(mp.pendingTransform, false, '救回来就不算坠机');
  assert.equal(mp.phase, 'vehicle');
  // 第二次致命伤：相片已经用掉了，正常坠落
  mp.v.hp = 5;
  mp.v.block = 0;
  mp.dealDamage(mp.v, 999, { attack: true, attacker: mp.enemies[0] });
  assert.equal(mp.v.hp, 0);
  assert.equal(mp.pendingTransform, true);
  // 一局一次的标记要跟着存档走
  const restored = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
  assert.equal(restored.motherPhotoUsed, true);
  assert.equal(restored.unlockedAllies, 0);

  // 北岛在旁边：火力攻击卡 25% 额外使用一次（命中固定，只看这 25%）
  const play = (seed, rngValue) => {
    const { b: kb } = newBattle(seed, { passives: ['kitajima_beside'] });
    kb.hitChance = () => 1;
    kb.rng.next = () => rngValue;
    kb.piles.hand = [{ uid: 'v1', id: 'vulcan', mode: 'vehicle' }];
    kb.v.energy = 3;
    const target = kb.aliveEnemies()[0];
    target.def = 0;
    target.block = 0;
    target.hp = 500;
    kb.playCard(0, target.uid);
    return 500 - target.hp;
  };
  assert.equal(play(374, 0.24), 36, '24% 落在 25% 内：火神炮 6×3 打两轮');
  assert.equal(play(375, 0.26), 18, '26% 超出 25%：只打一轮');

  // 凭自己的力量生存下去：最终决战第一回合 5 层炮火
  const fin = newBattle(376, { passives: ['live_on_my_own'], encounter: enc('e3_final') });
  assert.equal(fin.b.v.statuses.firepower, 5);
  const normal = newBattle(377, { passives: ['live_on_my_own'], encounter: enc('e1_gorzan') });
  assert.equal(normal.b.v.statuses.firepower, undefined, '道中不给炮火');
});

test('凤源的五条被动', () => {
  // 闪光的雄狮之瞳：受伤 15% 得 3 层锐视
  const { b } = newBattle(380, { passives: ['lion_eye'] });
  b.rng.next = () => 0;
  b.v.hp = 100;
  b.v.block = 0;
  b.dealDamage(b.v, 5, { attack: true, attacker: b.enemies[0] });
  assert.equal(b.v.statuses.keen_sight, 3);
  assert.equal(b.v.hp, 95);
  const miss = newBattle(381, { passives: ['lion_eye'] });
  miss.b.rng.next = () => 0.99;
  miss.b.v.hp = 100;
  miss.b.v.block = 0;
  miss.b.dealDamage(miss.b.v, 5, { attack: true, attacker: miss.b.enemies[0] });
  assert.equal(miss.b.v.statuses.keen_sight, undefined, '没中 15% 就不给');

  // 你那眼泪是什么：暴击伤害 3 倍（默认 2 倍）
  const plain = newBattle(382, { passives: [] });
  const tears = newBattle(383, { passives: ['your_tears'] });
  for (const bb of [plain.b, tears.b]) {
    bb.critChanceOf = () => 100;
    bb.rng.next = () => 0;
    const t = bb.aliveEnemies()[0];
    t.def = 0;
    t.block = 0;
    t.hp = 500;
  }
  assert.equal(plain.b.vehicleDamage(10, plain.b.aliveEnemies()[0], 'physical'), 20);
  assert.equal(tears.b.vehicleDamage(10, tears.b.aliveEnemies()[0], 'physical'), 30);

  // 奥特之王的奇迹（新口径）：每位敌人每场首次护盾被清零时记录当时盾值，回合结束再结算等量光线伤害。
  // 旧版“回合结束把仍存在的护盾转伤害并清盾”已取消。
  const { b: km } = newBattle(384, { passives: ['king_miracle'] });
  const ke = km.aliveEnemies()[0];
  Object.assign(ke, { hp: 100, maxHp: 100, def: 50, block: 15, statuses: {}, tags: [] });
  km.kingMiracle();
  assert.equal(ke.block, 15, '未发生护盾清零：不清掉回合结束仍存在的护盾');
  assert.equal(ke.hp, 100, '未发生护盾清零：不造成伤害');
  // 一次刚好打空护盾的攻击（15 点被护盾全额吸收）触发“首次清零”，记录清零前 15 点
  km.dealDamage(ke, 15, { type: 'physical' });
  assert.equal(ke.block, 0);
  assert.equal(ke.hp, 100);
  ke.block = 20; // 同回合敌人又获得新护盾：仍按记录的 15 结算，且不清理新护盾
  let miracleOpts = null;
  const origDeal = km.dealDamage.bind(km);
  km.dealDamage = (t, amount, opts = {}) => {
    if (opts.sources?.includes('奥特之王的奇迹')) miracleOpts = { ...opts };
    return origDeal(t, amount, opts);
  };
  km.kingMiracle();
  assert.equal(ke.hp, 85, '按清零瞬间记录的 15 点结算（无视当前 20 盾与 50 防御）');
  assert.equal(ke.block, 20, '同回合新获得的护盾不被清掉');
  assert.equal(miracleOpts.pierce, true);
  assert.equal(miracleOpts.type, 'light');
  assert.equal(miracleOpts.attack, undefined, '不是攻击卡 / 攻击伤害');
  assert.deepEqual(miracleOpts.sources, ['奥特之王的奇迹']);
  // 没有记录就什么都不做
  const { b: km2 } = newBattle(385, { passives: ['king_miracle'] });
  const ke2 = km2.aliveEnemies()[0];
  ke2.hp = 100;
  ke2.block = 0;
  km2.kingMiracle();
  assert.equal(ke2.hp, 100);

  // 第七位奥特兄弟：每场战斗的第七回合受到的伤害减半
  const { b: sb } = newBattle(386, { passives: ['seventh_brother'] });
  sb.v.hp = 100;
  sb.v.block = 0;
  sb.turn = 7;
  sb.dealDamage(sb.v, 20, { attack: true, attacker: sb.enemies[0] });
  assert.equal(100 - sb.v.hp, 10);
  sb.v.hp = 100;
  sb.v.block = 0;
  sb.turn = 6;
  sb.dealDamage(sb.v, 20, { attack: true, attacker: sb.enemies[0] });
  assert.equal(100 - sb.v.hp, 20, '第六回合不减伤');

  // 东边升起的朝阳：回合结束 50% 几率回复当前耐久的 1%
  const { b: sun } = newBattle(387, { passives: ['rising_sun'] });
  sun.v.hp = 50;
  sun.rng.next = () => 0;
  assert.equal(sun.risingSunHeal(sun.v), 1);
  assert.equal(sun.v.hp, 51);
  // 耐久高时按当前耐久的 1% 算，不是最大耐久
  sun.v.maxHp = 500;
  sun.v.hp = 400;
  sun.rng.next = () => 0;
  assert.equal(sun.risingSunHeal(sun.v), 4);
  assert.equal(sun.v.hp, 404);
  const { b: sunMiss } = newBattle(388, { passives: ['rising_sun'] });
  sunMiss.v.hp = 50;
  sunMiss.rng.next = () => 0.99;
  assert.equal(sunMiss.risingSunHeal(sunMiss.v), 0);
  assert.equal(sunMiss.v.hp, 50);
});

test('矢的猛的五条被动', () => {
  // 一生悬命：耐久每下降 35%，每回合能量 +1（最多 +2）
  const { b } = newBattle(390, { passives: ['wholehearted'] });
  assert.equal(b.desperateEnergy(b.v), 0);
  b.v.hp = 90; // 140 里缺 50，越过 35%
  assert.equal(b.desperateEnergy(b.v), 1);
  b.beginPlayerTurn();
  assert.equal(b.v.energy, b.v.energyMax + 1);
  b.v.hp = 40; // 缺 100，越过 70%
  assert.equal(b.desperateEnergy(b.v), 2);

  // 矢的战法：机体牌组多一张「大和战法」，0 费单体装甲破损
  const { run, b: ya } = newBattle(391, { passives: ['yamato_art'] });
  assert.equal(run.deck.filter((c) => c.id === 'yamato_tactics').length, 1);
  ya.piles.hand = [{ uid: 'yt', id: 'yamato_tactics', mode: 'vehicle' }];
  ya.v.energy = 3;
  const ye = ya.aliveEnemies()[0];
  ye.def = 0;
  ye.block = 0;
  ye.hp = 200;
  assert.equal(ya.playCard(0, ye.uid).ok, true);
  assert.equal(ya.v.energy, 3, '0 费');
  assert.equal(ye.statuses.vulnerable, 1);

  // 候鸟护雏歌：眩晕时获得 2 回合爆发，爆发期间伤害翻倍
  const { b: ms } = newBattle(392, { passives: ['migrant_song'] });
  ms.addStatus(ms.v, 'stun', 1);
  assert.equal(ms.v.statuses.burst, 2);
  const me = ms.aliveEnemies()[0];
  me.def = 0;
  me.block = 0;
  me.hp = 500;
  assert.equal(ms.vehicleDamage(10, me, 'physical'), 20, '爆发翻倍');
  ms.decayStatuses(ms.v);
  assert.equal(ms.v.statuses.burst, 1, '回合结束 -1 层');
  ms.decayStatuses(ms.v);
  assert.equal(ms.v.statuses.burst, undefined);
  assert.equal(ms.vehicleDamage(10, me, 'physical'), 10, '爆发结束回到 10');

  // 回忆中的老师：对负能量怪兽 +2，挨它们打 -2
  const { b: mt } = newBattle(393, { passives: ['memory_teacher'] });
  const fe = mt.aliveEnemies()[0];
  fe.tags = ['负能量'];
  fe.def = 0;
  fe.block = 0;
  fe.hp = 200;
  mt.vehicleStrike(fe, 10, { damageType: 'physical' });
  assert.equal(200 - fe.hp, 12);
  mt.v.hp = 100;
  mt.v.block = 0;
  mt.dealDamage(mt.v, 10, {
    attack: true,
    attacker: { uid: 'n', name: '负能量怪兽', tags: ['负能量'], isPlayer: false, statuses: {} },
  });
  assert.equal(100 - mt.v.hp, 8);

  // 像人类一样生活：获得力量 / 能源时等量获得火力
  const { b: lh } = newBattle(394, { passives: ['live_like_human'] });
  lh.addStatus(lh.v, 'strength', 3);
  assert.equal(lh.v.statuses.firepower, 3);
  lh.addStatus(lh.v, 'energy', 2);
  assert.equal(lh.v.statuses.firepower, 5);
  lh.addStatus(lh.v, 'firepower', 4);
  assert.equal(lh.v.statuses.strength, 3, '火力不会反过来加力量');
});

test('高山我梦：盖亚 & 阿古茹的双形态与 SV', () => {
  // 登场：盖亚 V1，每回合多一张切换卡，不占抽牌数
  const { b } = newBattle(400, { protagonist: 'takayama_fujimiya', passives: [] });
  b.transform();
  b.takeFx();
  assert.equal(b.tiga.form, 'gaia');
  assert.equal(b.tiga.name, '盖亚奥特曼/阿古茹奥特曼');
  assert.equal(b.piles.hand.length, 4, '3 张手牌 + 1 张切换卡');
  const sw = b.piles.hand.find((c) => c.id === 'switch_to_agul');
  assert.ok(sw && sw.temp, '切换卡是临时卡');
  b.tiga.energy = 3;
  assert.equal(b.canPlay(b.piles.hand.indexOf(sw)).ok, true);
  assert.equal(b.playCard(b.piles.hand.indexOf(sw), null).ok, true);
  assert.equal(b.tiga.form, 'agul');
  assert.equal(b.sv, 1);
  assert.equal(b.piles.hand.length, 3, '切过去换阿古茹卡组');
  assert.equal(b.piles.hand.some((c) => c.temp), false, '同一回合不再补切换卡');

  // V2 变身：盖亚伤害 +1，本场不回退 V1
  const { b: b2 } = newBattle(401, { protagonist: 'takayama_fujimiya', passives: [] });
  b2.transform();
  b2.piles.hand = [{ uid: 'v', id: 'gaia_v2', mode: 'tiga' }];
  b2.tiga.energy = 3;
  b2.playCard(0, null);
  assert.equal(b2.tiga.form, 'gaia2');
  const e2 = b2.aliveEnemies()[0];
  e2.def = 0;
  e2.block = 0;
  e2.hp = 500;
  b2.tigaAttack(e2, 10, 'light');
  assert.equal(500 - e2.hp, 11, '盖亚 V2 造成伤害 +1');
  b2.duoSwitchGiven = false;
  b2.tiga.energy = 3;
  b2.drawTigaHand();
  b2.playCard(b2.piles.hand.findIndex((c) => c.id === 'switch_to_agul'), null);
  assert.equal(b2.tiga.form, 'agul');
  b2.duoSwitchGiven = false;
  b2.tiga.energy = 3;
  b2.drawTigaHand();
  b2.playCard(b2.piles.hand.findIndex((c) => c.id === 'switch_to_gaia'), null);
  assert.equal(b2.tiga.form, 'gaia2', 'V2 之后切回来还是盖亚 V2');

  // 阿古茹 V2：受到的伤害 -1
  const { b: b3 } = newBattle(402, { protagonist: 'takayama_fujimiya', passives: [] });
  b3.transform();
  b3.tiga.form = 'agul2';
  b3.tiga.hp = 100;
  b3.tiga.block = 0;
  b3.dealDamage(b3.tiga, 10, { attack: true, attacker: b3.aliveEnemies()[0] });
  assert.equal(100 - b3.tiga.hp, 9);

  // SV 满 5 点：合体成盖亚SV & 阿古茹V2，不再持有切换卡
  const { b: b4 } = newBattle(403, { protagonist: 'takayama_fujimiya', passives: [] });
  b4.transform();
  b4.sv = 4;
  b4.piles.hand = [{ uid: 's', id: 'switch_to_agul', mode: 'tiga' }];
  b4.tiga.energy = 3;
  b4.playCard(0, null);
  assert.equal(b4.sv, 5);
  assert.equal(b4.tiga.form, 'sv');
  assert.equal(b4.duoMerged, true);
  assert.equal(b4.piles.hand.some((c) => c.temp), false);
  assert.equal(b4.piles.hand.length + b4.piles.tigaDraw.length, 16, '合体卡组 16 张，两张卡组合流');
  const svIds = [...b4.piles.hand, ...b4.piles.tigaDraw].map((c) => c.id);
  assert.ok(svIds.includes('stream_burst'), '合体卡组带流线·爆炸');

  // 流线·爆炸：无视防御与护盾
  const { b: b5 } = newBattle(404, { protagonist: 'takayama_fujimiya', passives: [] });
  b5.transform();
  b5.tiga.form = 'sv';
  delete b5.tiga.statuses.energy;
  const e5 = b5.aliveEnemies()[0];
  e5.def = 6;
  e5.block = 30;
  e5.hp = 500;
  b5.piles.hand = [{ uid: 'sb', id: 'stream_burst', mode: 'tiga' }];
  b5.tiga.energy = 3;
  const actionEnergyBefore = b5.tiga.energy;
  b5.playCard(0, e5.uid);
  assert.equal(500 - e5.hp, 25, '24 点全额（无视 6 防与 30 盾）+ 合体形态的盖亚 V2 1 点');
  assert.equal(b5.tiga.statuses.energy, 4, '无能源状态时正确新增 4 层能源（不是行动能量）');
  assert.equal(b5.tiga.energy, actionEnergyBefore - 3, '只支付 3 点卡费，行动能量不因附加效果增加');
  assert.ok(cardView(db, { id: 'stream_burst' }).text.includes('获得 4 层能源'), '卡面文案包含获得 4 层能源');
});

test('高山我梦的五条被动', () => {
  // 炼金之星：补给 / 整备列表 +1
  const withStar = newBattle(410, { protagonist: 'takayama_fujimiya', passives: ['alchemy_star'] });
  assert.equal(withStar.run.supplyOptions(withStar.run.rng, 2).length, 3);
  const plain = newBattle(411, { protagonist: 'takayama_fujimiya', passives: [] });
  assert.equal(plain.run.supplyOptions(plain.run.rng, 2).length, 2);

  // 大地之光：挨宇宙词条打 30% 得 2 层力量
  const { b: eb } = newBattle(412, { protagonist: 'takayama_fujimiya', passives: ['earth_light'] });
  eb.rng.next = () => 0;
  eb.v.hp = 100;
  eb.v.block = 0;
  eb.dealDamage(eb.v, 10, {
    attack: true,
    attacker: { uid: 'x', name: '宇宙人', tags: ['宇宙'], isPlayer: false, statuses: {} },
  });
  assert.equal(eb.v.statuses.strength, 2);
  eb.dealDamage(eb.v, 10, {
    attack: true,
    attacker: { uid: 'y', name: '怪兽', tags: ['超古代'], isPlayer: false, statuses: {} },
  });
  assert.equal(eb.v.statuses.strength, 2, '非宇宙词条不触发');

  // 海洋之光：盖亚登场即为 V2；水生加伤 / 减伤
  const { b: ob } = newBattle(413, { protagonist: 'takayama_fujimiya', passives: ['ocean_light'] });
  ob.transform();
  ob.takeFx();
  assert.equal(ob.tiga.form, 'gaia2');
  const we = ob.aliveEnemies()[0];
  we.tags = ['水生'];
  we.def = 0;
  we.block = 0;
  we.hp = 500;
  ob.tigaAttack(we, 10, 'light');
  assert.equal(500 - we.hp, 13, '10 + 海洋之光 2 + 盖亚V2 1');
  ob.tiga.hp = 100;
  ob.tiga.block = 0;
  ob.dealDamage(ob.tiga, 10, {
    attack: true,
    attacker: { uid: 'w', name: '水生兽', tags: ['水生'], isPlayer: false, statuses: {} },
  });
  assert.equal(100 - ob.tiga.hp, 8);

  // 人类自己的意志：获得羁绊后排队一次整备
  const { run: hr } = newBattle(414, { protagonist: 'custom', passives: ['human_will'] });
  assert.equal(hr.addBond('rena'), true);
  assert.equal(hr.pendingUpgrade, true);
  const noWill = newBattle(415, { protagonist: 'custom', passives: [] });
  assert.equal(noWill.run.addBond('rena'), true);
  assert.equal(noWill.run.pendingUpgrade, false);

  // 这个世界绝不会灭亡：每回合按敌人数涨 SV
  const { b: ub } = newBattle(416, {
    protagonist: 'takayama_fujimiya',
    passives: ['undying_world'],
    encounter: enc('f2_pack'),
  });
  ub.transform();
  ub.takeFx();
  const foes = ub.aliveEnemies().length;
  assert.ok(foes >= 2);
  assert.equal(ub.sv, Math.min(5, foes), '登场回合就按敌人数涨一次');
  const before = ub.sv;
  ub.beginPlayerTurn();
  assert.equal(ub.sv, Math.min(5, before + foes));
  // 阿古茹登场即 V2（单挑场景，避免 SV 先满合体）
  const { b: ab } = newBattle(419, { protagonist: 'takayama_fujimiya', passives: ['undying_world'] });
  ab.transform();
  ab.takeFx();
  ab.sv = 0;
  ab.duoSwitchGiven = false;
  ab.drawTigaHand();
  ab.tiga.energy = 3;
  const sw = ab.piles.hand.find((c) => c.id === 'switch_to_agul');
  ab.playCard(ab.piles.hand.indexOf(sw), null);
  assert.equal(ab.tiga.form, 'agul2', '阿古茹登场即为 V2');

  // 光剑：阿古茹光刃 → 物理 +25%
  const { b: lb } = newBattle(417, { protagonist: 'takayama_fujimiya', passives: [] });
  lb.transform();
  lb.piles.hand = [{ uid: 'bl', id: 'agul_blade', mode: 'tiga' }];
  lb.tiga.energy = 3;
  lb.playCard(0, null);
  assert.equal(lb.tiga.statuses.light_sword, 1);
  const le = lb.aliveEnemies()[0];
  le.def = 0;
  le.block = 0;
  le.hp = 500;
  lb.tigaAttack(le, 10, 'physical');
  assert.equal(500 - le.hp, 13, '10 × 1.25 取整');
  const lightBefore = le.hp;
  lb.tigaAttack(le, 10, 'light');
  assert.equal(lightBefore - le.hp, 10, '光线不吃光剑');

  // 水生：炙蚀每回合额外掉一层
  const { b: pb } = newBattle(418, { protagonist: 'takayama_fujimiya', passives: [] });
  const pe = pb.aliveEnemies()[0];
  pe.tags = ['水生'];
  pe.statuses.poison = 3;
  pb.tickPoison(pe);
  assert.equal(pe.statuses.poison, 1, '3 - 1（自然）- 1（水生）');
});

test('春野武藏的五条被动', () => {
  // 奥特曼是真实存在的：最后一个回合用 35% 最大耐久换 3 回合
  const { b: ct } = newBattle(430, { protagonist: 'haruno_musashi', passives: ['cosmos_truth'] });
  ct.transform();
  ct.tiga.turnsLeft = 1;
  const maxHp = ct.tiga.maxHp;
  ct.tiga.hp = maxHp;
  ct.beginPlayerTurn();
  assert.equal(ct.tiga.turnsLeft, 4, '1 + 3 回合');
  assert.equal(ct.tiga.hp, maxHp - Math.floor(maxHp * 0.35));
  // 耐久不够 35% 就不换
  const { b: ct2 } = newBattle(431, { protagonist: 'haruno_musashi', passives: ['cosmos_truth'] });
  ct2.transform();
  ct2.tiga.turnsLeft = 1;
  ct2.tiga.hp = Math.floor(ct2.tiga.maxHp * 0.2);
  const lowHp = ct2.tiga.hp;
  ct2.beginPlayerTurn();
  assert.equal(ct2.tiga.turnsLeft, 1);
  assert.equal(ct2.tiga.hp, lowHp);

  // 爱是什么：卡牌回血翻倍
  const plain = newBattle(432, { protagonist: 'haruno_musashi', passives: [] });
  plain.b.transform();
  plain.b.tiga.hp = 100;
  plain.b.applyEffects({ effects: [{ type: 'heal', amount: 6 }] }, null);
  assert.equal(plain.b.tiga.hp, 106);
  const loved = newBattle(433, { protagonist: 'haruno_musashi', passives: ['love_is'] });
  loved.b.transform();
  loved.b.tiga.hp = 100;
  loved.b.applyEffects({ effects: [{ type: 'heal', amount: 6 }] }, null);
  assert.equal(loved.b.tiga.hp, 112);

  // 因温柔而生的力量：一张卡只判定一次 15%，随后它攻击同伴
  const { b: gp } = newBattle(434, {
    protagonist: 'haruno_musashi',
    passives: ['gentle_power'],
    encounter: enc('f2_pack'),
  });
  gp.rng.next = () => 0;
  gp.piles.hand = [{ uid: 'm', id: 'missile', mode: 'vehicle' }];
  gp.v.energy = 3;
  gp.playCard(0, null);
  const charmed = gp.aliveEnemies().filter((e) => e.statuses.ally);
  assert.equal(charmed.length, 1, '一张群体卡只判定一次，只挂一个目标');
  assert.equal(charmed[0].statuses.ally, 1, '不会因为多段命中叠层');
  const ge = charmed[0];
  const other = gp.aliveEnemies().find((e) => e !== ge);
  const otherBefore = other.hp;
  const playerBefore = gp.v.hp;
  ge.move = { id: 'turn', name: '倒戈一击', intent: 'attack', damage: 10 };
  gp.enemyAct(ge);
  assert.ok(other.hp < otherBefore, '同战目标打同伴');
  assert.equal(gp.v.hp, playerBefore, '玩家没挨这一下');

  // 与你再翱翔：机体牌组多一张未来能源，0 费回 2 能量
  const { run: fr, b: fb } = newBattle(435, { protagonist: 'haruno_musashi', passives: ['fly_with_you'] });
  assert.equal(fr.deck.filter((c) => c.id === 'future_energy').length, 1);
  fb.piles.hand = [{ uid: 'fe', id: 'future_energy', mode: 'vehicle' }];
  fb.v.energy = 0;
  assert.equal(fb.playCard(0, null).ok, true);
  assert.equal(fb.v.energy, 2);

  // 只要肯去相信：残血敌人退场并算击败
  const { b: bl } = newBattle(436, { protagonist: 'haruno_musashi', passives: ['believe'] });
  const weak = bl.aliveEnemies()[0];
  weak.hp = Math.floor(weak.maxHp * 0.1);
  bl.endTurn();
  assert.equal(weak.alive, false);
  assert.equal(bl.phase, 'won');
  // 关底 boss 不吃这一套
  const { b: bossB } = newBattle(437, {
    protagonist: 'haruno_musashi',
    passives: ['believe'],
    encounter: enc('e3_final'),
  });
  bossB.transform();
  const boss = bossB.aliveEnemies()[0];
  boss.hp = Math.floor(boss.maxHp * 0.1);
  bossB.endTurn();
  assert.equal(boss.alive, true, '关底 boss 不会退场');
});

test('北斗线的老三位羁绊', () => {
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

  // 龙五郎：开场 3 火力；进阶后被炙蚀恢复 10% 耐久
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
test('北斗线新增的三位羁绊', () => {
  // 吉村公三·生物字典：第一回合伤害 +2
  const { b: bio } = newBattle(370, { protagonist: 'hokuto_minami', bonds: ['yoshimura'] });
  const be = bio.aliveEnemies()[0];
  be.def = 0;
  be.block = 0;
  assert.equal(bio.vehicleDamage(10, be, 'physical'), 12);
  bio.turn = 2;
  assert.equal(bio.vehicleDamage(10, be, 'physical'), 10);

  // 奏响TAC之歌（进阶）：每位羁绊给 1 炮火 1 能源
  const { b: tac } = newBattle(371, {
    protagonist: 'hokuto_minami',
    bonds: ['yoshimura', 'mikawa'],
    setup: (r) => r.bondAbilities.push('yoshimura'),
  });
  assert.equal(tac.v.statuses.firepower, 2);
  assert.equal(tac.v.statuses.energy, 2);

  // 木梶洋一·极速开发：5% 不花经费
  const free = new Run(db, 372, { protagonist: 'hokuto_minami', bonds: ['kaji'] });
  const cost = free.upgradeCost('vehicle', 'fuel');
  free.budget = cost;
  free.rng.next = () => 0;
  assert.equal(free.upgrade('vehicle', 'fuel'), true);
  assert.equal(free.budget, cost, '经费没动');
  assert.equal(free.lastUpgradeFree, true);
  const paid = new Run(db, 373, { protagonist: 'hokuto_minami', bonds: ['kaji'] });
  paid.budget = cost;
  paid.rng.next = () => 0.9;
  assert.equal(paid.upgrade('vehicle', 'fuel'), true);
  assert.equal(paid.budget, 0);
  assert.equal(paid.lastUpgradeFree, false);

  // 细胞破坏弹（进阶）：第 5 回合对耐久最高的敌人打 20
  const { b: bomb } = newBattle(374, {
    protagonist: 'hokuto_minami',
    bonds: ['kaji'],
    setup: (r) => r.bondAbilities.push('kaji'),
  });
  const highest = bomb.aliveEnemies()[0];
  highest.hp = 200;
  highest.block = 0;
  bomb.turn = 4;
  bomb.beginPlayerTurn();
  assert.equal(bomb.turn, 5);
  assert.equal(highest.hp, 180);
  assert.equal(bomb.cellBombUsed, true);
  highest.hp = 200;
  bomb.beginPlayerTurn();
  assert.equal(highest.hp, 200, '一场只炸一次');

  // 美川典子·胸针炸弹：开场对所有宇宙词条敌人造成 7 点伤害
  const withBrooch = newBattle(375, {
    protagonist: 'hokuto_minami',
    bonds: ['mikawa'],
    encounter: enc('f1_sphere'),
  });
  const noBrooch = newBattle(375, {
    protagonist: 'hokuto_minami',
    bonds: [],
    encounter: enc('f1_sphere'),
  });
  const sum = (b) => b.aliveEnemies().reduce((n, e) => n + e.hp, 0);
  const count = withBrooch.b.aliveEnemies().length;
  assert.equal(sum(noBrooch.b) - sum(withBrooch.b), 7 * count);
  // 现在应该解除你的禁闭（进阶）：免疫眩晕并回复 3% 最大耐久
  const stunned = newBattle(376, {
    protagonist: 'hokuto_minami',
    bonds: ['mikawa'],
    setup: (r) => r.bondAbilities.push('mikawa'),
  });
  stunned.b.v.hp = 100;
  stunned.b.addStatus(stunned.b.v, 'stun', 1);
  assert.equal(stunned.b.v.statuses.stun, undefined);
  const stunHeal = Math.max(1, Math.floor(stunned.b.v.maxHp * 0.03));
  assert.equal(stunned.b.v.hp, 100 + stunHeal, `被施加眩晕时恢复最大耐久的 3%（${stunned.b.v.maxHp} × 3% = ${stunHeal}）`);
  const plain = newBattle(377, { protagonist: 'hokuto_minami', bonds: ['mikawa'] });
  plain.b.addStatus(plain.b.v, 'stun', 1);
  assert.equal(plain.b.v.statuses.stun, 1);
});

test('早田进的六位羁绊', () => {
  // 村松敏夫·冷静的决策：被施加炙蚀 / 失衡时随机给 3~8 经费
  const { run: hrun, b: hb } = newBattle(380, { protagonist: 'hayata', mechId: 'falcon1', bonds: ['muramatsu'] });
  hb.rng.next = () => 0;
  const budget0 = hrun.budget;
  hb.addStatus(hb.v, 'poison', 1);
  assert.equal(hrun.budget, budget0 + 3);
  // 决胜的青石（进阶）：敌人被施加装甲破损时受 5 点伤害
  const { b: hb2 } = newBattle(381, {
    protagonist: 'hayata', mechId: 'falcon1',
    bonds: ['muramatsu'],
    setup: (r) => r.bondAbilities.push('muramatsu'),
  });
  const te = hb2.aliveEnemies()[0];
  te.hp = 100;
  te.block = 0;
  hb2.addStatus(te, 'vulnerable', 1);
  assert.equal(te.hp, 95);

  // 伊初光弘·火力改造：开场 3 层能源
  const { b: ideB } = newBattle(382, { protagonist: 'hayata', mechId: 'falcon1', bonds: ['ide'] });
  assert.equal(ideB.v.statuses.energy, 3);
  assert.equal(ideB.v.statuses.firepower, undefined);
  // 只会说些冠冕堂皇的话（进阶）：多段攻击时 40% 得 5 护盾
  const { b: ideB2 } = newBattle(383, {
    protagonist: 'hayata', mechId: 'falcon1',
    bonds: ['ide'],
    setup: (r) => r.bondAbilities.push('ide'),
  });
  let calls = 0;
  ideB2.rng.next = () => (++calls === 1 ? 0 : 0.99); // 第一次判定拿盾，之后不暴击
  ideB2.v.block = 0;
  ideB2.v.hp = 100;
  const ideE = ideB2.enemies[0];
  ideE.move = { id: 'combo', name: '连击', intent: 'attack', damage: 1, times: 3 };
  ideE.plans = [ideE.move];
  ideB2.enemyAct(ideE);
  assert.equal(ideB2.v.block, 2, '5 护盾挡掉 3 段 1 伤，还剩 2');
  assert.equal(ideB2.v.hp, 100);

  // 岚大助·超人之躯：单段攻击伤害 -3
  const { b: ara } = newBattle(384, { protagonist: 'hayata', mechId: 'falcon1', bonds: ['arashi'] });
  ara.v.hp = 100;
  ara.v.block = 0;
  ara.dealDamage(ara.v, 10, { attack: true, attacker: ara.enemies[0], singleHit: true });
  assert.equal(100 - ara.v.hp, 7);
  ara.v.hp = 100;
  ara.v.block = 0;
  ara.dealDamage(ara.v, 10, { attack: true, attacker: ara.enemies[0], multiHit: true });
  assert.equal(100 - ara.v.hp, 10);
  // 不要射击，岚（进阶）：单段攻击卡 +1，多段卡不加
  const { b: ara2 } = newBattle(385, {
    protagonist: 'hayata', mechId: 'falcon1',
    bonds: ['arashi'],
    setup: (r) => r.bondAbilities.push('arashi'),
  });
  ara2.rng.next = () => 0;
  ara2.v.energy = 5;
  const ae = ara2.aliveEnemies()[0];
  ae.def = 0;
  ae.block = 0;
  ae.hp = 200;
  ara2.piles.hand = [{ uid: 'l', id: 'laser', mode: 'vehicle' }];
  ara2.playCard(0, ae.uid);
  assert.equal(200 - ae.hp, 8, '激光炮 7 + 1');
  ae.hp = 200;
  ara2.piles.hand = [{ uid: 'v', id: 'vulcan', mode: 'vehicle' }];
  ara2.playCard(0, ae.uid);
  assert.equal(200 - ae.hp, 18, '火神炮 6×3，不加');

  // 富士明子·加班的咖啡（进阶）：燃油 +2
  const { b: fujiB } = newBattle(386, {
    protagonist: 'hayata', mechId: 'falcon1',
    bonds: ['fuji'],
    setup: (r) => r.bondAbilities.push('fuji'),
  });
  assert.equal(fujiB.fuelMax, fujiB.run.fuelMax + 2);
  assert.equal(fujiB.fuel, fujiB.run.fuelMax + 2);

  // 星野勇·跟随登机：开局 +50 经费，中途获得也 +50
  const { run: hrun3 } = newBattle(387, { protagonist: 'hayata', mechId: 'falcon1', bonds: ['hoshino'] });
  assert.equal(hrun3.budget, 50);
  const budget1 = hrun3.budget;
  hrun3.bonds = [];
  hrun3.addBond('hoshino');
  assert.equal(hrun3.budget, budget1 + 50);
  // 潜入解救（进阶）：免疫眩晕 / 石化 / 冻结 / 麻痹
  const { b: hosh } = newBattle(388, {
    protagonist: 'hayata', mechId: 'falcon1',
    bonds: ['hoshino'],
    setup: (r) => r.bondAbilities.push('hoshino'),
  });
  for (const k of ['stun', 'petrify', 'freeze', 'paralyze']) {
    hosh.addStatus(hosh.v, k, 1);
    assert.equal(hosh.v.statuses[k], undefined, `${k} 应免疫`);
  }
  const { b: plainH } = newBattle(389, { protagonist: 'hayata', mechId: 'falcon1', bonds: ['hoshino'] });
  plainH.addStatus(plainH.v, 'stun', 1);
  assert.equal(plainH.v.statuses.stun, 1);

  // 岩本博士·宇宙化改造：机体速度 +1
  const { b: iwa } = newBattle(390, { protagonist: 'hayata', mechId: 'falcon1', bonds: ['iwamoto'] });
  assert.equal(iwa.bondSpeed(), 1);
  // 无重力弹（进阶）：奥特曼回合结束对随机一名敌人造成 30
  const { b: iwa2 } = newBattle(391, {
    protagonist: 'hayata', mechId: 'falcon1',
    bonds: ['iwamoto'],
    encounter: enc('e3_final'),
    setup: (r) => r.bondAbilities.push('iwamoto'),
  });
  iwa2.transform();
  iwa2.tiga.turnsLeft = 1;
  const ie = iwa2.aliveEnemies()[0];
  ie.hp = 500;
  ie.block = 0;
  ie.plans = [{ id: 'tentacle', name: '触手', intent: 'attack', damage: 1 }];
  ie.move = ie.plans[0];
  iwa2.rng.next = () => 0;
  iwa2.endTurn();
  assert.equal(ie.hp, 470, '30 点火力伤害');
  assert.equal(iwa2.iwamotoUsed, true);
});

test('早田进四机：屏障 / 麻醉弹 / 火星133 / 鱼雷支援', () => {
  // 科特队专用车·屏障制造器：每场战斗只挡第一下
  const car = newBattle(600, { protagonist: 'hayata', mechId: 'sssp_car' }).b;
  const carFoe = car.enemies[0];
  car.v.hp = 100;
  car.dealDamage(car.v, 12, { attack: true, attacker: carFoe });
  assert.equal(car.v.hp, 100, '第一下被屏障吃掉');
  assert.equal(car.barrierUsed, true);
  car.dealDamage(car.v, 12, { attack: true, attacker: carFoe });
  assert.equal(car.v.hp, 88, '第二下正常结算');
  car.beginPlayerTurn();
  car.dealDamage(car.v, 5, { attack: true, attacker: carFoe });
  assert.equal(car.v.hp, 83, '屏障不会每回合刷新');

  // 小型威托·麻醉弹掩护：开场全体 3 伤，15% 眩晕
  const mini = newBattle(601, { protagonist: 'hayata', mechId: 'mini_vtol' }).b;
  const miniFoe = mini.enemies[0];
  assert.equal(miniFoe.maxHp - miniFoe.hp, 3, '开场掉 3 点');
  assert.equal(miniFoe.statuses.stun, undefined, '没 roll 中就不眩晕');

  // 喷气威托·火星133：多段卡每段 5% 追击 4 点
  const jet = newBattle(602, { protagonist: 'hayata', mechId: 'jet_vtol' }).b;
  const jetFoe = jet.enemies[0];
  jetFoe.hp = 200;
  jetFoe.block = 0;
  jetFoe.def = 0;
  jet.rng.next = () => 0; // 必触发追击，且必中
  const before = jetFoe.hp;
  jet.playCard(jet.piles.hand.findIndex((c) => c.id === 'mars133_hoist'), jetFoe.uid);
  assert.ok(before - jetFoe.hp > 8, `吊装 4 段 2 伤 + 火星133 追击（实扣 ${before - jetFoe.hp}）`);
  assert.ok(jet.fx.some((f) => f.id === 'mars133'), '火星133 有触发记录');

  // 宇宙威托·鱼雷支援：单卡 >25 伤给 3 层炮火
  const space = newBattle(603, { protagonist: 'hayata', mechId: 'space_vtol' }).b;
  const spaceFoe = space.enemies[0];
  spaceFoe.hp = 400;
  spaceFoe.block = 0;
  spaceFoe.def = 0;
  space.v.statuses.firepower = 8;
  space.piles.hand.unshift({ uid: 'vulcan', id: 'vulcan', mode: 'vehicle' });
  space.actor.energy = 9;
  space.rng.next = () => 0; // 三段全中，无暴击（暴击已关）
  space.playCard(space.piles.hand.findIndex((c) => c.id === 'vulcan'), spaceFoe.uid);
  assert.equal(space.v.statuses.firepower, 11, '火神炮 (6+8)×3 超过 25，炮火 +3');
});

test('喷气威托·火星133：追击概率 5% 边界（rng 0.04 触发、0.05 不触发），仍为 4 点物理伤害', () => {
  const probe = (roll) => {
    const { b } = newBattle(605, { protagonist: 'hayata', mechId: 'jet_vtol', passives: [] });
    const foe = b.enemies[0];
    Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, statuses: {}, tags: [] });
    b.rng.next = () => roll;
    b.takeFx();
    b.tryMars133(foe);
    return { loss: 100 - foe.hp, fired: b.fx.some((f) => f.id === 'mars133') };
  };
  assert.deepEqual(probe(0.04), { loss: 4, fired: true }, '0.04×100=4 < 5，触发 4 点物理追击');
  assert.deepEqual(probe(0.05), { loss: 0, fired: false }, '0.05×100=5 >= 5，不触发');
});

test('早田进特有卡：私车公用 / 强效麻醉弹 / 吊装 / 火花8号', () => {
  const car = newBattle(610, { protagonist: 'hayata', mechId: 'sssp_car' }).b;
  car.actor.energy = 9;
  car.piles.hand.unshift({ uid: 'pc', id: 'sssp_private_car', mode: 'vehicle' });
  car.playCard(0);
  assert.equal(car.v.statuses.light, 2, '私车公用：光明 2 回合');

  const mini = newBattle(611, { protagonist: 'hayata', mechId: 'mini_vtol' }).b;
  mini.actor.energy = 9;
  mini.piles.hand.unshift({ uid: 'an', id: 'heavy_anesthetic', mode: 'vehicle' });
  mini.playCard(0, mini.enemies[0].uid);
  assert.equal(mini.enemies[0].statuses.stun, 2, '强效麻醉弹：眩晕 2 回合');

  const jet = newBattle(612, { protagonist: 'hayata', mechId: 'jet_vtol' }).b;
  jet.actor.energy = 9;
  jet.rng.next = () => 0.99; // 不触发火星133、不触发力量
  const jf = jet.enemies[0];
  jf.hp = 100;
  jf.def = 0;
  jf.block = 0;
  jet.piles.hand.unshift({ uid: 'hoist', id: 'mars133_hoist', mode: 'vehicle' });
  jet.playCard(0, jf.uid);
  assert.equal(100 - jf.hp, 2, '每段独立判定命中：rng 0.99 只有首段必中');
  assert.equal(jet.v.statuses.strength, undefined, '35% 没中就没有力量');

  // 吊装与火花8号放在没有协战干扰的机体上测数值
  const plain = newBattle(614, { protagonist: 'hayata', mechId: 'sssp_car' }).b;
  plain.actor.energy = 9;
  plain.rng.next = () => 0; // 全部命中 + 拿到力量
  const pf = plain.enemies[0];
  pf.hp = 100;
  pf.def = 0;
  pf.block = 0;
  plain.piles.hand.unshift({ uid: 'hoist', id: 'mars133_hoist', mode: 'vehicle' });
  plain.playCard(0, pf.uid);
  assert.equal(100 - pf.hp, 8, '吊装：4 段 2 伤');
  assert.equal(plain.v.statuses.strength, 1, '吊装：35% 得 1 层力量');

  const space = newBattle(613, { protagonist: 'hayata', mechId: 'space_vtol' }).b;
  space.actor.energy = 9;
  space.rng.next = () => 0.99;
  const sf = space.enemies[0];
  sf.hp = 100;
  sf.def = 0;
  sf.block = 0;
  space.v.statuses.firepower = 3;
  space.piles.hand.unshift({ uid: 'sp8', id: 'spark8_cover', mode: 'vehicle' });
  space.playCard(0, sf.uid);
  // 11 + 3×2 = 17
  assert.equal(100 - sf.hp, 17, '火花8号：11 + 炮火×2');
  assert.equal(space.v.statuses.firepower, 3, '17 伤不到 25，不额外给炮火');
});

test('初代奥特曼：单形态模板与卡池', () => {
  const cfg = db.config.ultraman;
  assert.equal(cfg.name, '奥特曼');
  assert.equal(cfg.hpMultiplier, 2);
  assert.equal(cfg.baseTurns, 4);
  assert.equal(cfg.energy, 3);
  assert.equal(cfg.handSize, 3);
  assert.equal(cfg.startForm, 'ultra');
  const deck = cfg.decks.ultra;
  const count = (id) => deck.filter((x) => x === id).length;
  assert.equal(deck.length, 9, '一套 9 张');
  assert.equal(count('u_three_faces'), 1);
  assert.equal(count('u_mist_slash'), 2, '断雾斩 2 张');
  assert.equal(count('u_rock_drop'), 2, '岩石抛落 2 张');
  assert.equal(count('u_swing'), 1);
  assert.equal(count('u_specium'), 1);
  assert.equal(count('u_slice'), 1);
  assert.equal(count('u_attack_ray'), 1);

  const { b } = newBattle(700, { protagonist: 'hayata', mechId: 'sssp_car', encounter: enc('e3_final') });
  b.transform();
  assert.equal(b.phase, 'tiga');
  assert.equal(b.tiga.name, '奥特曼');
  assert.equal(b.tiga.form, 'ultra');
  assert.equal(b.tiga.maxHp, 130 * 2);
  assert.equal(b.tiga.energyMax, 3);
  assert.equal(b.tiga.turnsLeft, 4);
  assert.equal(b.piles.hand.length, 3);
  assert.ok(b.piles.hand.every((c) => deck.includes(c.id)), '手牌来自初代卡池');
});

test('奥特曼基础抽牌契约：除迪迦外 handSize 为 3，迪迦为 4，额外加抽仍叠加', () => {
  const templateKeys = ['ultraman', 'seven', 'jack', 'ace', 'taro', 'leo', 'eighty', 'gaia', 'tiga', 'dyna', 'ginga', 'x', 'cosmos'];
  const templates = templateKeys.map((key) => db.config[key]);
  assert.ok(templates.every(Boolean), '13 个奥特曼模板齐全');
  assert.equal(ultraList(db).length, 13, 'ultraList 覆盖 13 个模板');
  assert.deepEqual(new Set(ultraList(db)), new Set(templates), 'ultraList 与 13 个顶层模板一致');
  for (const [i, cfg] of templates.entries()) {
    const expected = templateKeys[i] === 'tiga' ? 4 : 3;
    assert.equal(cfg.handSize, expected, `${templateKeys[i]}.handSize`);
  }
  assert.deepEqual(templates.filter((cfg) => cfg.handSize === 4), [db.config.tiga], '只有迪迦保持 4 张基础手牌');

  // 实际走 drawTigaHand：清空手牌并确保没有额外加抽，验证基础值。
  const { b: cosmos } = newBattle(730, { protagonist: 'haruno_musashi', mechId: 'falcon1', passives: [] });
  cosmos.transform();
  cosmos.tiga.statuses = {};
  cosmos.piles.hand = [];
  cosmos.drawTigaHand();
  assert.equal(cosmos.piles.hand.length, 3, '高斯空手、无额外加抽时抽 3 张');

  cosmos.resetTigaPiles('luna');
  cosmos.tiga.statuses = { power_draw: 1 };
  cosmos.piles.hand = [];
  cosmos.drawTigaHand();
  assert.equal(cosmos.piles.hand.length, 4, '时效加抽 power_draw 仍叠加（3 + 1）');

  const { b: tiga } = newBattle(731, { passives: [] });
  tiga.transform();
  tiga.tiga.statuses = {};
  tiga.piles.hand = [];
  tiga.drawTigaHand();
  assert.equal(tiga.piles.hand.length, 4, '迪迦空手、无额外加抽时仍抽 4 张');

  const { b: dyna } = newBattle(732, { protagonist: 'shin', mechId: 'kurakof', passives: [] });
  dyna.transform();
  assert.equal(dyna.piles.hand.length, 3, '戴拿闪亮型基础 3 张');
  assert.equal(db.config.dyna.forms.miracle.handBonus, 1, '奇迹型 handBonus 未被删除');
  dyna.tiga.form = 'miracle';
  dyna.resetTigaPiles('miracle');
  dyna.tiga.statuses = {};
  dyna.piles.hand = [];
  dyna.drawTigaHand();
  assert.equal(dyna.piles.hand.length, 4, '戴拿奇迹型 3 张基础 + handBonus 1 = 4 张');
});

test('初代奥特曼：三面英雄 / 斯派修姆 / 八分光轮 / 奥特攻击光线', () => {
  const base = { protagonist: 'hayata', mechId: 'sssp_car', encounter: enc('e3_final') };

  // 三面英雄：0 费，力量 / 能源 / 炮火各 +1
  const faces = newBattle(701, base).b;
  faces.transform();
  faces.tiga.energy = 9;
  faces.piles.hand.unshift({ uid: 'tf', id: 'u_three_faces', mode: 'tiga' });
  faces.playCard(0);
  assert.equal(faces.tiga.statuses.strength, 1);
  assert.equal(faces.tiga.statuses.energy, 1);
  assert.equal(faces.tiga.statuses.firepower, 1);

  // 斯派修姆光线：2 费 25 光线
  const spe = newBattle(702, base).b;
  spe.transform();
  spe.rng.next = () => 0.99;
  const sf = spe.enemies[0];
  sf.hp = 500;
  sf.def = 0;
  sf.block = 0;
  spe.tiga.energy = 9;
  spe.piles.hand.unshift({ uid: 'sp', id: 'u_specium', mode: 'tiga' });
  spe.playCard(0, sf.uid);
  assert.equal(500 - sf.hp, 25);
  assert.equal(spe.tiga.energy, 7, '2 费：能量 9 → 7');

  // 八分光轮：2 费 12 物理 + 8 护盾
  const slice = newBattle(703, base).b;
  slice.transform();
  slice.rng.next = () => 0.99;
  const lf = slice.enemies[0];
  lf.hp = 500;
  lf.def = 0;
  lf.block = 0;
  slice.tiga.energy = 9;
  slice.piles.hand.unshift({ uid: 'sl', id: 'u_slice', mode: 'tiga' });
  slice.playCard(0, lf.uid);
  assert.equal(500 - lf.hp, 12);
  assert.equal(slice.tiga.block, 8);

  // 奥特攻击光线：2 费 13 光线，35% 眩晕
  const ray = newBattle(704, base).b;
  ray.transform();
  ray.rng.next = () => 0; // 必中眩晕，不暴击
  const rf = ray.enemies[0];
  rf.hp = 500;
  rf.def = 0;
  rf.block = 0;
  ray.tiga.energy = 9;
  ray.piles.hand.unshift({ uid: 'ray', id: 'u_attack_ray', mode: 'tiga' });
  ray.playCard(0, rf.uid);
  assert.equal(500 - rf.hp, 13);
  assert.equal(rf.statuses.stun, 1);

  // 卡费按设定：三面英雄 0 / 断雾斩·岩石抛落·奥特甩动 1 / 斯派修姆·八分光轮·奥特攻击光线 2
  const cost = (id) => db.cards.get(id).cost;
  assert.equal(cost('u_three_faces'), 0);
  assert.equal(cost('u_mist_slash'), 1);
  assert.equal(cost('u_rock_drop'), 1);
  assert.equal(cost('u_swing'), 1);
  assert.equal(cost('u_slice'), 2);
  assert.equal(cost('u_attack_ray'), 2);
  assert.equal(cost('u_specium'), 2);
});

test('千兆斯派修姆：能源 > 3 时追击，25 + 能源×3，打完清空能源', () => {
  const base = { protagonist: 'hayata', mechId: 'sssp_car', encounter: enc('e3_final') };

  // 能源 4 层：25 + 4（光线加成）+ 25 + 4×3 = 66，追击后能源清零
  const hot = newBattle(710, base).b;
  hot.transform();
  hot.rng.next = () => 0.99;
  const hf = hot.enemies[0];
  hf.hp = 500;
  hf.def = 0;
  hf.block = 0;
  hot.tiga.energy = 9;
  hot.tiga.statuses.energy = 4;
  hot.piles.hand.unshift({ uid: 'sp4', id: 'u_specium', mode: 'tiga' });
  hot.playCard(0, hf.uid);
  assert.equal(500 - hf.hp, 66, '斯派修姆 29 + 千兆斯派修姆 37');
  assert.equal(hot.tiga.statuses.energy, undefined, '千兆斯派修姆消耗全部能源');
  assert.ok(hot.fx.some((f) => f.kind === 'followup' && f.name === '千兆斯派修姆光线'));

  // 能源 3 层：不追击，25 + 3 = 28，能源保留
  const calm = newBattle(711, base).b;
  calm.transform();
  calm.rng.next = () => 0.99;
  const cf = calm.enemies[0];
  cf.hp = 500;
  cf.def = 0;
  cf.block = 0;
  calm.tiga.energy = 9;
  calm.tiga.statuses.energy = 3;
  calm.piles.hand.unshift({ uid: 'sp3', id: 'u_specium', mode: 'tiga' });
  calm.playCard(0, cf.uid);
  assert.equal(500 - cf.hp, 28, '能源 3 层不触发追击');
  assert.equal(calm.tiga.statuses.energy, 3, '能源不被消耗');
  assert.ok(!calm.fx.some((f) => f.kind === 'followup'), '没有追击记录');
});

test('奥特赛文：12 张卡组、追击卡与人间体归属', () => {
  const seven = db.config.seven;
  assert.ok(seven, '赛文模板已登记');
  assert.equal(seven.hpMultiplier, 1.8, '赛文血量倍率由 2 调整为 1.8');
  const sevenRun = new Run(db, 915, { protagonist: 'dan_moroboshi', mechId: 'hawk2', passives: [] });
  assert.equal(sevenRun.ultra, seven);
  assert.equal(sevenRun.tigaMaxHp, Math.floor(sevenRun.vehicleMaxHp * 1.8), 'floor(vehicleMaxHp × hpMultiplier × ...) 正常生效');
  assert.equal(seven.forms.seven.name, '赛文');
  assert.equal(ultraByName(db, '奥特赛文'), seven, '按名字能找到赛文模板');
  const deck = seven.decks.seven;
  const count = (id) => deck.filter((x) => x === id).length;
  assert.equal(deck.length, 12);
  assert.equal(count('s_emerium'), 3, '艾梅利姆光线 3 张');
  assert.equal(count('s_shuriken'), 2, '手里剑光线 2 张');
  assert.equal(count('s_ice_axe'), 2, '冰斧劈砍 2 张');
  assert.equal(count('s_psycho_axe'), 2, '冰斧念力切割 2 张');
  assert.equal(count('s_cluster_ray'), 1);
  assert.equal(count('s_solar_charge'), 1);
  assert.equal(count('s_armor_absorb'), 1);
  assert.equal(cardView(db, { id: 's_cluster_ray' }).target, true, '集束光线需要选目标');
  for (const id of ['s_cross_attack', 's_slugger_ram', 's_phantom_axe']) {
    const card = db.cards.get(id);
    assert.equal(card.hidden, true, `${id} 是追击卡，不在卡组里`);
    assert.equal(card.unplayable, true);
    assert.ok(!deck.includes(id));
  }
  const dan = db.config.protagonists.find((p) => p.id === 'dan_moroboshi');
  const kazamori = db.config.protagonists.find((p) => p.id === 'kazamori_masaki');
  assert.equal(dan.ultra, 'seven');
  assert.equal(kazamori.ultra, 'seven');
  assert.equal(ultraFor(db, 'dan_moroboshi').name, '奥特赛文');
});

test('赛文：集束光线消耗全部能量，每点 8 伤害', () => {
  const { b } = newBattle(900, { protagonist: 'dan_moroboshi', mechId: 'hawk2' });
  b.transform();
  b.takeFx();
  assert.equal(b.tiga.form, 'seven');
  b.critChanceOf = () => 0;
  const foe = b.aliveEnemies()[0];
  foe.hp = 500;
  foe.def = 0;
  foe.block = 0;
  b.tiga.energy = 4;
  b.piles.hand = [{ uid: 'cr', id: 's_cluster_ray', mode: 'tiga' }];
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(b.tiga.energy, 0, '能量被全部消耗');
  assert.equal(500 - foe.hp, 32, '4 点能量 × 8');
});

test('赛文：太阳能蓄力 / 装甲板吸能 / 蓄力每回合 -10%', () => {
  const { b } = newBattle(902, { protagonist: 'dan_moroboshi', mechId: 'hawk2' });
  b.transform();
  b.takeFx();
  b.critChanceOf = () => 0;
  b.tiga.energy = 3;
  b.piles.hand = [{ uid: 'sc', id: 's_solar_charge', mode: 'tiga' }];
  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.tiga.statuses.crit_up, 30, '暴击率 +30');

  const turns = b.tiga.turnsLeft;
  b.tiga.energy = 3;
  b.piles.hand = [{ uid: 'aa', id: 's_armor_absorb', mode: 'tiga' }];
  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.tiga.turnsLeft, turns + 2, '持续回合 +2');

  // 蓄力由本次出牌获得，当回合 fresh 不衰减；下一次轮到它才每回合降低 10%
  b.decayStatuses(b.tiga);
  assert.equal(b.tiga.statuses.crit_up, 30, '当回合出牌获得的蓄力不立即衰减');
  b.decayStatuses(b.tiga);
  assert.equal(b.tiga.statuses.crit_up, 20);
  b.decayStatuses(b.tiga);
  assert.equal(b.tiga.statuses.crit_up, 10);
  b.decayStatuses(b.tiga);
  assert.equal(b.tiga.statuses.crit_up, undefined, '10 点以下直接清空');
});

test('赛文·头镖撞击战法：诸星团回合数满时追击，17 火力无视护盾', () => {
  const { b } = newBattle(920, { protagonist: 'dan_moroboshi', mechId: 'hawk2' });
  b.transform();
  b.takeFx();
  b.critChanceOf = () => 0;
  const foe = b.aliveEnemies()[0];
  foe.hp = 500;
  foe.def = 0;
  foe.block = 20;
  b.tiga.energy = 3;
  b.piles.hand = [{ uid: 'sc', id: 's_solar_charge', mode: 'tiga' }];
  assert.equal(b.playCard(0, null).ok, true);
  assert.ok(b.fx.some((f) => f.kind === 'followup' && f.name === '头镖撞击战法'));
  assert.equal(foe.block, 20, '护盾不会被消耗');
  assert.equal(500 - foe.hp, 17, '17 点火力直接打穿');

  // 回合数已经不在最大值时不再追击
  const { b: late } = newBattle(921, { protagonist: 'dan_moroboshi', mechId: 'hawk2' });
  late.transform();
  late.takeFx();
  late.critChanceOf = () => 0;
  late.tiga.turnsLeft = late.tiga.turnsMax - 1;
  late.tiga.energy = 3;
  late.piles.hand = [{ uid: 'sc', id: 's_solar_charge', mode: 'tiga' }];
  late.playCard(0, null);
  assert.ok(!late.fx.some((f) => f.kind === 'followup'), '回合数不满不追击');
});

test('赛文·奥特十字攻击：风森正辉集束光线暴击后追击并清空护盾强化', () => {
  const { b } = newBattle(930, { protagonist: 'kazamori_masaki', mechId: 'hawk1_kai' });
  b.transform();
  b.takeFx();
  b.critChanceOf = () => 100;
  const foe = b.aliveEnemies()[0];
  foe.hp = 500;
  foe.def = 0;
  foe.block = 30;
  foe.statuses.power_block = 4;
  foe.statuses.dexterity = 2;
  b.tiga.energy = 3;
  b.piles.hand = [{ uid: 'cr', id: 's_cluster_ray', mode: 'tiga' }];
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.ok(b.fx.some((f) => f.kind === 'followup' && f.name === '奥特十字攻击'));
  assert.equal(foe.block, 0, '护盾清零');
  assert.equal(foe.statuses.power_block, undefined, '自动护盾被清除');
  assert.equal(foe.statuses.dexterity, undefined, '护盾强化被清除');

  // 不暴击就不追击
  const { b: calm } = newBattle(931, { protagonist: 'kazamori_masaki', mechId: 'hawk1_kai' });
  calm.transform();
  calm.takeFx();
  calm.critChanceOf = () => 0;
  calm.tiga.energy = 3;
  calm.piles.hand = [{ uid: 'cr', id: 's_cluster_ray', mode: 'tiga' }];
  calm.playCard(0, null);
  assert.ok(!calm.fx.some((f) => f.kind === 'followup'), '没暴击不追击');
});

test('赛文·幻影冰斧：自定义主角连续两张冰斧卡时追击（同一张追击卡每场仅一次）', () => {
  const { b } = newBattle(940, {
    protagonist: 'custom',
    ultraman: '奥特赛文',
    mechId: 'hawk1_alpha',
  });
  b.transform();
  b.takeFx();
  assert.equal(b.tiga.form, 'seven', '自定义主角可以选赛文');
  b.critChanceOf = () => 0;
  b.rng.next = () => 0;
  const foe = b.aliveEnemies()[0];
  foe.hp = 600;
  foe.def = 0;
  foe.block = 0;
  b.tiga.energy = 9;
  b.piles.hand = [
    { uid: 'a1', id: 's_ice_axe', mode: 'tiga' },
    { uid: 'a2', id: 's_psycho_axe', mode: 'tiga' },
    { uid: 'a3', id: 's_ice_axe', mode: 'tiga' },
  ];
  b.playCard(0, foe.uid);
  assert.ok(!b.fx.some((f) => f.kind === 'followup'), '第一张冰斧不追击');
  b.playCard(0, foe.uid);
  assert.equal(b.fx.filter((f) => f.kind === 'followup' && f.name === '幻影冰斧').length, 1, '第二张连续冰斧追击');
  b.playCard(0, foe.uid);
  assert.equal(b.fx.filter((f) => f.kind === 'followup' && f.name === '幻影冰斧').length, 1, '第三张不再追击：同一张幻影冰斧每场仅一次');
  assert.ok(foe.statuses.vulnerable >= 1, '幻影冰斧同样能挂装甲破损');

  // 中间插了别的卡就断连
  const { b: broken } = newBattle(941, {
    protagonist: 'custom',
    ultraman: '奥特赛文',
    mechId: 'hawk1_alpha',
  });
  broken.transform();
  broken.takeFx();
  broken.critChanceOf = () => 0;
  const bf = broken.aliveEnemies()[0];
  bf.hp = 600;
  bf.def = 0;
  broken.tiga.energy = 9;
  broken.piles.hand = [
    { uid: 'b1', id: 's_ice_axe', mode: 'tiga' },
    { uid: 'b2', id: 's_emerium', mode: 'tiga' },
    { uid: 'b3', id: 's_ice_axe', mode: 'tiga' },
  ];
  broken.playCard(0, bf.uid);
  broken.playCard(0, bf.uid);
  broken.playCard(0, bf.uid);
  assert.ok(!broken.fx.some((f) => f.kind === 'followup'), '不是连续冰斧就不追击');

  // 非自定义主角不触发幻影冰斧
  const { b: dan } = newBattle(942, { protagonist: 'dan_moroboshi', mechId: 'hawk2' });
  dan.transform();
  dan.takeFx();
  dan.critChanceOf = () => 0;
  dan.tiga.energy = 9;
  dan.piles.hand = [
    { uid: 'c1', id: 's_ice_axe', mode: 'tiga' },
    { uid: 'c2', id: 's_ice_axe', mode: 'tiga' },
  ];
  dan.playCard(0, null);
  dan.playCard(0, null);
  assert.ok(!dan.fx.some((f) => f.kind === 'followup'), '只有自定义主角能触发幻影冰斧');
});

test('追击每场每张一次：同条件重复不再触发；不同追击独立；新战斗重置；transform 不清', () => {
  const { b } = newBattle(950, { passives: [] });
  b.transform();
  b.takeFx();
  b.critChanceOf = () => 0;
  b.rng.next = () => 0.99;
  const foe = b.aliveEnemies()[0];
  Object.assign(foe, { hp: 1000, def: 0, block: 0, statuses: {} });
  b.tiga.energy = 9;
  b.tiga.statuses.light = 1;
  b.piles.hand = [
    { uid: 'fz1', id: 't_zepellion', mode: 'tiga' },
    { uid: 'fz2', id: 't_zepellion', mode: 'tiga' },
  ];
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.deepEqual(b.fx.filter((f) => f.kind === 'followup').map((f) => f.name), ['闪耀计时器闪光']);
  assert.ok(b.followupUsedThisBattle.has('t_timer_flash_radiant'));
  assert.ok((b.tiga.statuses.light || 0) > 0, '第二张仍满足光明条件');
  b.takeFx();
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(b.fx.filter((f) => f.kind === 'followup').length, 0, '同条件再次满足，同一张追击卡每场只触发一次');

  // 另一张不同的追击卡（高速移动）在同一场战斗仍可独立触发
  b.switchForm('sky');
  assert.ok(b.followupUsedThisBattle.has('t_timer_flash_radiant'), '形态切换不清追击记录');
  b.tiga.speed = 5;
  b.tiga.energy = 9;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'fl', id: 't_lampart', mode: 'tiga' }];
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.deepEqual(b.fx.filter((f) => f.kind === 'followup').map((f) => f.name), ['高速移动']);
  assert.ok(b.followupUsedThisBattle.has('t_high_speed_move'));

  // transform 不清已用记录
  const { b: b2 } = newBattle(951, { passives: [] });
  b2.followupUsedThisBattle.add('t_high_speed_move');
  b2.transform();
  assert.ok(b2.followupUsedThisBattle.has('t_high_speed_move'), 'transform 不清追击已用记录');

  // 新战斗重置
  const { b: b3 } = newBattle(952, { passives: [] });
  assert.equal(b3.followupUsedThisBattle.size, 0, '新战斗重置追击记录');
  b3.transform();
  b3.takeFx();
  b3.critChanceOf = () => 0;
  b3.rng.next = () => 0.99;
  const foe3 = b3.aliveEnemies()[0];
  Object.assign(foe3, { hp: 1000, def: 0, block: 0, statuses: {} });
  b3.tiga.energy = 9;
  b3.tiga.statuses.light = 1;
  b3.piles.hand = [{ uid: 'fz3', id: 't_zepellion', mode: 'tiga' }];
  b3.playCard(0, foe3.uid);
  assert.ok(b3.fx.some((f) => f.kind === 'followup' && f.name === '闪耀计时器闪光'), '新战斗可再次触发');
});

test('四百文飞踢：进阶羁绊 >3 才追击蒙萨尔特飞踢；11/15 伤害、60% 破甲边界、每场一次', () => {
  const kick = db.cards.get('e_kick');
  const monsalt = db.cards.get('e_monsalt_kick');
  assert.equal(kick.name, '四百文飞踢');
  assert.equal(kick.followup.card, 'e_monsalt_kick');
  assert.equal(kick.followup.require.advancedBondsAbove, 3);
  assert.equal(monsalt.name, '蒙萨尔特飞踢');
  assert.equal(monsalt.mode, 'tiga');
  assert.equal(monsalt.form, 'eighty');
  assert.equal(monsalt.type, 'attack');
  assert.equal(monsalt.cost, 0);
  assert.equal(monsalt.hidden, true);
  assert.equal(monsalt.unplayable, true);
  const mk = (seed, advCount, rngVal) => {
    const { b } = newBattle(seed, {
      protagonist: 'yamato_takeshi',
      passives: [],
      setup: (r) => { r.bondAbilities = Array.from({ length: advCount }, (_, i) => `dummy_adv_${i}`); },
    });
    b.transform();
    b.takeFx();
    b.critChanceOf = () => 0;
    b.rng.next = () => rngVal;
    const foe = b.aliveEnemies()[0];
    Object.assign(foe, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: [] });
    b.tiga.energy = 9;
    b.tiga.statuses = {};
    b.piles.hand = [{ uid: 'kick', id: 'e_kick', mode: 'tiga' }];
    return { b, foe };
  };
  {
    const { b, foe } = mk(960, 3, 0.99);
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(foe.hp, 1000 - 11, '进阶羁绊=3（不 >3）：不追击，只 11 点');
    assert.equal(b.fx.filter((f) => f.kind === 'followup').length, 0);
    assert.equal(b.followupUsedThisBattle.size, 0);
  }
  {
    const { b, foe } = mk(961, 4, 0.99);
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(foe.hp, 1000 - 11 - 15, '进阶羁绊=4：11 + 蒙萨尔特飞踢 15');
    assert.equal(b.fx.filter((f) => f.kind === 'followup' && f.name === '蒙萨尔特飞踢').length, 1);
    assert.ok(b.followupUsedThisBattle.has('e_monsalt_kick'));
    assert.equal(foe.statuses.vulnerable, undefined, 'rng=0.99 不破甲');
    // 同一场战斗第二次满足条件也不再追击
    b.piles.hand = [{ uid: 'kick2', id: 'e_kick', mode: 'tiga' }];
    b.tiga.energy = 9;
    b.critChanceOf = () => 0;
    b.rng.next = () => 0.99;
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(foe.hp, 1000 - 26 - 11, '第二次同一追击卡每场一次，只吃本体的 11');
    assert.equal(b.fx.filter((f) => f.kind === 'followup' && f.name === '蒙萨尔特飞踢').length, 1);
  }
  {
    const { b, foe } = mk(962, 4, 0.6);
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(foe.hp, 1000 - 26);
    assert.equal(foe.statuses.vulnerable, undefined, 'rng=0.60：60 >= 60 不施加破甲');
  }
  {
    const { b, foe } = mk(963, 4, 0.59);
    assert.equal(b.playCard(0, foe.uid).ok, true);
    assert.equal(foe.hp, 1000 - 26);
    assert.equal(foe.statuses.vulnerable, 1, 'rng=0.59：成功施加 1 层装甲破损');
  }
});

test('反向状态：虚弱 / 弹尽 / 空能', () => {
  const { b } = newBattle(800, { protagonist: 'dan_moroboshi', mechId: 'hawk2' });
  const foe = b.enemies[0];
  foe.def = 0;
  foe.block = 0;
  // 玩家侧：逐个反向扣伤害
  b.v.statuses.weakness = 2;
  assert.equal(b.vehicleDamage(10, foe, 'physical'), 8, '虚弱：物理 -2');
  delete b.v.statuses.weakness;
  b.v.statuses.out_of_ammo = 2;
  assert.equal(b.vehicleDamage(10, foe, 'firepower'), 8, '弹尽：火力 -2');
  delete b.v.statuses.out_of_ammo;
  b.v.statuses.power_drain = 2;
  assert.equal(b.vehicleDamage(10, foe, 'light'), 8, '空能：光线 -2');
  assert.equal(b.vehicleDamage(10, foe, 'physical'), 10, '空能不影响物理');

  // 敌人侧：预览与实际公式一致
  foe.move = { id: 't', name: '爪击', intent: 'attack', damage: 10 };
  foe.statuses.weakness = 3;
  assert.equal(b.enemyAttackPreview(foe), 7, '敌人虚弱：物理 -3');
  delete foe.statuses.weakness;
  foe.statuses.power_drain = 4;
  foe.move = { id: 't', name: '光束', intent: 'attack', damage: 10, damageType: 'light' };
  assert.equal(b.enemyAttackPreview(foe), 6, '敌人空能：光线 -4');
  delete foe.statuses.power_drain;

  // 回合结束自然衰减
  b.v.statuses.weakness = 2;
  b.endTurn();
  assert.equal(b.v.statuses.weakness, 1);
});

test('飞鹰解体攻击：每张多段卡只触发一次，不是每段一次', () => {
  const { run, b } = newBattle(806, { protagonist: 'dan_moroboshi', mechId: 'hawk1_alpha' });
  run.vehicleUp.speed = 3;
  b.rng.next = () => 0; // 每段都命中、都不暴击，方便算总伤害
  const foe = b.enemies[0];
  foe.def = 0;
  foe.block = 0;

  const cardBase = (id) =>
    (db.cards.get(id).effects || [])
      .filter((e) => ['damage', 'damage_all', 'damage_random', 'damage_pierce'].includes(e.type))
      .reduce((sum, e) => sum + (e.amount || 0) * (e.times || 1), 0);
  for (const cardId of ['vulcan', 'missile', 'strafe', 'hurricane_fan']) {
    const cardDamage = cardBase(cardId);
    b.fx.length = 0;
    b.v.energy = 9;
    b.piles.hand = [{ uid: `t_${cardId}`, id: cardId, mode: 'vehicle' }];
    foe.hp = 5000;
    const before = foe.hp;
    assert.ok(b.playCard(0, foe.uid).ok, `${cardId} 能打出`);
    const hits = b.fx.filter((f) => f.kind === 'assist' && f.id === 'hawk_break');
    assert.equal(hits.length, 1, `${cardId} 只触发一次解体攻击`);
    assert.equal(before - foe.hp, cardDamage + 3, `${cardId}：卡面 ${cardDamage} + 速度 3，只加一次`);
  }

  // 单段卡不触发
  b.fx.length = 0;
  b.v.energy = 9;
  b.piles.hand = [{ uid: 't_laser', id: 'laser', mode: 'vehicle' }];
  foe.hp = 5000;
  const before = foe.hp;
  b.playCard(0, foe.uid);
  assert.equal(b.fx.filter((f) => f.kind === 'assist' && f.id === 'hawk_break').length, 0, '单段卡不触发');
  assert.equal(before - foe.hp, 7, '单段卡只有卡面伤害');
});

test('奥特飞鹰：解体攻击 / 地底战车 / 海浪号 / 猎犬号', () => {
  // 飞鹰解体攻击：多段卡追加「机体速度」的物理伤害
  const { run: br, b: brb } = newBattle(801, { protagonist: 'dan_moroboshi', mechId: 'hawk1_alpha' });
  br.vehicleUp.speed = 3;
  const be = brb.enemies[0];
  be.def = 0;
  be.block = 0;
  be.hp = 100;
  brb.tryHawkBreak({ effects: [{ type: 'damage', amount: 5, times: 3 }] }, be);
  assert.equal(100 - be.hp, 3, '额外 3 点 = 机体速度 3');
  be.hp = 100;
  brb.tryHawkBreak({ effects: [{ type: 'damage', amount: 9 }] }, be);
  assert.equal(be.hp, 100, '单段卡不触发');

  // 三号：协战改为地底战车能源支援，卡组带一张「艾梅利姆能量供给」；一号多一张防御机动
  const hawk3 = db.config.mechs.find((m) => m.id === 'hawk3');
  assert.equal(hawk3.assist.id, 'ground_tank_energy_support');
  assert.equal(hawk3.assist.name, '地底战车能源支援');
  assert.ok(hawk3.assist.desc.includes('艾梅利姆能量供给'));
  assert.equal(hawk3.deck.filter((id) => id === 'hawk_emerium').length, 1);
  const hawk1 = db.config.mechs.find((m) => m.id === 'hawk1');
  assert.equal(hawk1.deck.filter((id) => id === 'evade').length, 3);

  // 地底战车突进：每次攻击削 1 层自动护盾（现在没有机体用它，临时换一份协战验证钩子还在）
  const { b: tb } = newBattle(802, { protagonist: 'dan_moroboshi', mechId: 'hawk3' });
  tb.mech = { ...tb.mech, assist: { id: 'tunnel_ram', name: '地底战车突进', desc: '' } };
  const te = tb.enemies[0];
  te.statuses.power_block = 2;
  tb.dealDamage(te, 5, { attack: true, attacker: tb.v });
  assert.equal(te.statuses.power_block, 1, '削 1 层自动护盾');
  tb.dealDamage(te, 5, { attack: true, attacker: tb.v });
  assert.equal(te.statuses.power_block, undefined);

  // 海浪号侦查：未分离 +2 伤害；分离后受伤 -2
  const { b: wb } = newBattle(803, { protagonist: 'dan_moroboshi', mechId: 'hawk1' });
  const we = wb.enemies[0];
  we.def = 0;
  assert.equal(wb.vehicleDamage(10, we, 'physical'), 12, '未分离：伤害 +2');
  wb.v.hp = 100;
  wb.dealDamage(wb.v, 10, { attack: true, attacker: we });
  assert.equal(wb.v.hp, 90, '未分离不减免');
  wb.enterSeparated();
  assert.equal(wb.separated, true);
  assert.equal(wb.vehicleDamage(10, we, 'physical'), 10, '分离后不再加伤');
  wb.v.hp = 100;
  wb.dealDamage(wb.v, 10, { attack: true, attacker: we });
  assert.equal(wb.v.hp, 92, '分离后受伤 -2');

  // 猎犬号巡逻：火力 +2
  const { b: hb } = newBattle(804, { protagonist: 'kazamori_masaki', mechId: 'hawk1_beta' });
  const he = hb.enemies[0];
  he.def = 0;
  assert.equal(hb.vehicleDamage(10, he, 'firepower'), 12, '火力伤害 +2');
  assert.equal(hb.vehicleDamage(10, he, 'physical'), 10, '物理不加');
});

test('奥特飞鹰特有卡：α光束 / 空间站保养 / 艾梅利姆 / 分离战术', () => {
  const { b } = newBattle(810, { protagonist: 'dan_moroboshi', mechId: 'hawk2' });
  const foe = b.enemies[0];
  foe.def = 0;
  foe.block = 0;
  foe.hp = 200;

  b.actor.energy = 9;
  b.piles.hand.unshift({ uid: 'ab', id: 'hawk_alpha_beam', mode: 'vehicle' });
  b.playCard(0, foe.uid);
  assert.equal(200 - foe.hp, 9);
  assert.equal(b.v.statuses.energy, 1, 'α光束带 1 能源');

  b.fuel = 1;
  b.piles.hand.unshift({ uid: 'mt', id: 'hawk_maintenance', mode: 'vehicle' });
  b.playCard(0);
  assert.equal(b.fuel, b.fuelMax, '空间站保养把燃料回满');

  b.piles.hand.unshift({ uid: 'em', id: 'hawk_emerium', mode: 'vehicle' });
  b.playCard(0);
  assert.equal(b.v.statuses.energy, 7, '艾梅利姆 +6 能源');

  b.piles.hand.unshift({ uid: 'sep', id: 'hawk_separate', mode: 'vehicle' });
  b.playCard(0);
  assert.equal(b.separated, true, '分离战术切换形态');

  // 一号改：分离后协战不变（仍然是米克拉斯，卡组带米克拉斯冲撞）
  const kai = db.config.mechs.find((m) => m.id === 'hawk1_kai');
  assert.ok(kai.deck.includes('hawk_miclas'), '卡组带米克拉斯冲撞');
  const hk = newBattle(811, { protagonist: 'kazamori_masaki', mechId: 'hawk1_kai' }).b;
  hk.enterSeparated();
  assert.equal(hk.assistId(), 'miclas', '分离后协战不变');
});


test('奥特飞鹰一号：分离追加 α/β/γ 特有卡，空中合体恢复一体', () => {
  const hawk1 = db.config.mechs.find((m) => m.id === 'hawk1');
  assert.equal(hawk1.deck.filter((id) => id === 'hawk_separate').length, 1, '分离战术只有一张');
  assert.equal(hawk1.deck.filter((id) => id === 'hawk_high_laser').length, 1);
  for (const id of ['hawk_alpha_beam', 'hawk_beta_cannon', 'hawk_gamma_rocket', 'hawk_air_combine']) {
    assert.ok(!hawk1.deck.includes(id), `${id} 不在开局牌组里`);
  }
  // 形态卡：图鉴里能看到分离后的四张卡
  const variants = mechVariants(db, hawk1);
  assert.deepEqual(
    variants.map((v) => v.id),
    ['hawk_alpha_beam', 'hawk_beta_cannon', 'hawk_gamma_rocket', 'hawk_air_combine']
  );
  assert.equal(variants.every((v) => v.from === null && v.tag === '分离后'), true);
  assert.equal(cardView(db, { id: 'hawk_air_combine' }).cost, 0, '空中合体 0 费');

  const { b } = newBattle(820, { protagonist: 'dan_moroboshi', mechId: 'hawk1' });
  const ids = (key) => b.piles[key].map((c) => c.id);
  b.piles.hand = [{ uid: 'sep', id: 'hawk_separate', mode: 'vehicle' }];
  b.v.energy = 3;
  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.separated, true);
  for (const key of ['hand', 'draw', 'discard', 'exhaust']) {
    assert.equal(ids(key).includes('hawk_high_laser'), false, `${key} 里不该再有高能激光`);
  }
  for (const id of ['hawk_alpha_beam', 'hawk_beta_cannon', 'hawk_gamma_rocket', 'hawk_air_combine']) {
    assert.equal(ids('draw').includes(id), true, `分离后抽牌堆应有 ${id}`);
  }
  // 抽牌从末尾取：先摸到 α光束
  assert.equal(ids('draw').at(-1), 'hawk_alpha_beam');

  // 空中合体：收回三机特有卡与自身，拿回高能激光
  b.piles.hand = [{ uid: 'ac', id: 'hawk_air_combine', mode: 'vehicle' }];
  b.v.energy = 3;
  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.separated, false, '恢复一体形态');
  const after = [...b.piles.hand, ...b.piles.draw, ...b.piles.discard].map((c) => c.id);
  for (const id of ['hawk_alpha_beam', 'hawk_beta_cannon', 'hawk_gamma_rocket', 'hawk_air_combine']) {
    assert.equal(after.includes(id), false, `${id} 应被收回`);
  }
  assert.equal(ids('draw').includes('hawk_high_laser'), true, '高能激光回到牌堆');
  // 合体后还能再分离一次（分离战术仍在牌堆里循环）
  b.piles.hand = [{ uid: 'sep2', id: 'hawk_separate', mode: 'vehicle' }];
  b.v.energy = 3;
  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.separated, true);
  assert.equal(ids('draw').includes('hawk_air_combine'), true, '再分离会重新给空中合体');
  assert.equal(ids('draw').includes('hawk_high_laser'), false);

  // 一号改：同样追加三机特有卡，但保留米克拉斯
  const { b: kai } = newBattle(821, { protagonist: 'kazamori_masaki', mechId: 'hawk1_kai' });
  const kaiIds = (key) => kai.piles[key].map((c) => c.id);
  kai.piles.hand = [{ uid: 'sep', id: 'hawk_separate', mode: 'vehicle' }];
  kai.v.energy = 4;
  assert.equal(kai.playCard(0, null).ok, true);
  assert.equal(kai.separated, true);
  const kaiAll = ['hand', 'draw', 'discard'].flatMap(kaiIds);
  assert.equal(kaiAll.includes('hawk_high_laser'), false, '一号改分离也失去高能激光');
  assert.equal(kaiAll.includes('hawk_miclas'), true, '一号改保留米克拉斯');
  for (const id of ['hawk_alpha_beam', 'hawk_beta_cannon', 'hawk_gamma_rocket', 'hawk_air_combine']) {
    assert.equal(kaiAll.includes(id), true, `一号改分离后应有 ${id}`);
  }
});

test('诸星团的六位羁绊', () => {
  // 桐山薰·V3的支援：开场眩晕耐久最少的敌人
  const { b: kiri } = newBattle(400, { protagonist: 'dan_moroboshi', bonds: ['kiriyama'] });
  assert.equal(kiri.aliveEnemies()[0].statuses.stun, 1);
  // 地球要靠我们人类自己来守卫（进阶）：开场 5 层炮火
  const { b: kiri2 } = newBattle(401, {
    protagonist: 'dan_moroboshi',
    bonds: ['kiriyama'],
    setup: (r) => r.bondAbilities.push('kiriyama'),
  });
  assert.equal(kiri2.v.statuses.firepower, 5);

  // 古桥茂·北海道男儿的使命：修整时受到的伤害 -35%
  const { b: fh } = newBattle(402, { protagonist: 'dan_moroboshi', bonds: ['furuhashi'] });
  fh.refueling = true;
  fh.v.hp = 100;
  fh.v.block = 0;
  fh.dealDamage(fh.v, 100, { attack: true, attacker: fh.enemies[0] });
  assert.equal(100 - fh.v.hp, 65);
  // 团一定还活着（进阶）：15% 本回合不耗油
  const { b: fh2 } = newBattle(403, {
    protagonist: 'dan_moroboshi',
    bonds: ['furuhashi'],
    setup: (r) => r.bondAbilities.push('furuhashi'),
  });
  fh2.fuel = 3;
  fh2.rng.next = () => 0;
  fh2.endTurn();
  assert.equal(fh2.fuel, 3);
  const { b: fh3 } = newBattle(404, { protagonist: 'dan_moroboshi', bonds: ['furuhashi'] });
  fh3.fuel = 3;
  fh3.rng.next = () => 0.9;
  fh3.endTurn();
  assert.equal(fh3.fuel, 2, '正常扣 1 燃油');

  // 尤里安奴·医务包扎：治疗卡额外恢复 2% 最大耐久
  const { b: yuri } = newBattle(405, { protagonist: 'dan_moroboshi', bonds: ['yuriannu'] });
  assert.equal(yuri.cardHeal(5), 5 + Math.round(yuri.v.maxHp * 0.02));
  // 安奴，安奴（进阶）：耐久不足 30% 时回合开始解除所有不良状态
  const { b: yuri2 } = newBattle(406, {
    protagonist: 'dan_moroboshi',
    bonds: ['yuriannu'],
    setup: (r) => r.bondAbilities.push('yuriannu'),
  });
  yuri2.v.hp = Math.floor(yuri2.v.maxHp * 0.25);
  yuri2.addStatus(yuri2.v, 'poison', 1);
  yuri2.addStatus(yuri2.v, 'vulnerable', 1);
  assert.equal(yuri2.v.statuses.poison, 1);
  yuri2.beginPlayerTurn();
  assert.equal(yuri2.v.statuses.poison, undefined);
  assert.equal(yuri2.v.statuses.vulnerable, undefined);

  // 天成·克服火药：获得炮火额外 +1
  const { b: ama } = newBattle(407, { protagonist: 'dan_moroboshi', bonds: ['amagi'] });
  ama.addStatus(ama.v, 'firepower', 3);
  assert.equal(ama.v.statuses.firepower, 4);
  // 那就变成奥特曼（进阶）：登场 3 能源 3 力量
  const { b: ama2 } = newBattle(408, {
    protagonist: 'dan_moroboshi',
    bonds: ['amagi'],
    encounter: enc('e3_final'),
    setup: (r) => r.bondAbilities.push('amagi'),
  });
  ama2.transform();
  assert.equal(ama2.tiga.statuses.energy, 3);
  assert.equal(ama2.tiga.statuses.strength, 3);

  // 索加·必杀的0.1秒：回合结束 35% 对最快敌人 2 伤 + 失衡
  const { b: soga } = newBattle(409, { protagonist: 'dan_moroboshi', bonds: ['soga'] });
  const se = soga.aliveEnemies()[0];
  se.hp = 100;
  se.block = 0;
  soga.rng.next = () => 0;
  soga.endTurn();
  assert.equal(se.hp, 98);
  assert.equal(se.statuses.imbalance, 1);
  // 我去救他出来（进阶）：获得增益时 50% 清一个不良状态
  const { b: soga2 } = newBattle(410, {
    protagonist: 'dan_moroboshi',
    bonds: ['soga'],
    setup: (r) => r.bondAbilities.push('soga'),
  });
  soga2.addStatus(soga2.v, 'poison', 1);
  soga2.rng.next = () => 0;
  soga2.addStatus(soga2.v, 'strength', 1);
  assert.equal(soga2.v.statuses.poison, undefined);

  // 赛文上司·只有一个忠告：开场能量 -1，换 1 回合爆发
  const { b: sb } = newBattle(411, { protagonist: 'dan_moroboshi', bonds: ['seven_boss'] });
  assert.equal(sb.v.statuses.power_draw, undefined);
  assert.equal(sb.v.statuses.burst, 1);
  assert.equal(sb.v.energy, sb.v.energyMax - 1, '第一回合能量 -1');
  // 这次真的会死的（进阶）：奥特曼持续回合 +1
  const { run: sr, b: sb2 } = newBattle(412, {
    protagonist: 'dan_moroboshi',
    bonds: ['seven_boss'],
    encounter: enc('e3_final'),
    setup: (r) => r.bondAbilities.push('seven_boss'),
  });
  sb2.transform();
  assert.equal(sb2.tiga.turnsLeft, sr.tigaTurns + 1);
});

test('风森正辉的六位羁绊', () => {
  // 白勇三四郎：每回合 25% 消除敌方护盾
  const { b } = newBattle(440, { protagonist: 'kazamori_masaki', bonds: ['shirogane'] });
  const foe0 = b.aliveEnemies()[0];
  foe0.block = 20;
  b.rng.next = () => 0;
  b.beginPlayerTurn();
  assert.equal(foe0.block, 0, '25% 触发：清空护盾');
  foe0.block = 20;
  b.rng.next = () => 0.9;
  b.beginPlayerTurn();
  assert.equal(foe0.block, 20, '没触发时保留护盾');
  // 用双手改写人类的未来（进阶）：致命伤留 1 点，并得到 1 层战术分析
  const { b: save } = newBattle(441, {
    protagonist: 'kazamori_masaki',
    bonds: ['shirogane'],
    setup: (r) => r.bondAbilities.push('shirogane'),
  });
  save.v.hp = 10;
  save.v.block = 0;
  save.dealDamage(save.v, 999, { attack: true, attacker: save.enemies[0] });
  assert.equal(save.v.hp, 1);
  assert.equal(save.v.statuses.power_draw, 1);
  assert.equal(save.shiroganeUsed, true);

  // 圭介志摩：操纵 +1；进阶机体火力 +1
  const { run: shimaRun } = newBattle(442, { protagonist: 'kazamori_masaki', bonds: ['shima'] });
  assert.equal(shimaRun.humanUp.control, 1);
  shimaRun.budget = 500;
  shimaRun.unlockBondAbility('shima');
  assert.equal(shimaRun.vehicleUp.firepower, 1);

  // 水野琢磨：敌方每回合 -1 能源；进阶免疫干扰
  const { b: miz } = newBattle(443, { protagonist: 'kazamori_masaki', bonds: ['mizuno'] });
  miz.addStatus(miz.enemies[0], 'energy', 2);
  miz.beginPlayerTurn();
  assert.equal(miz.enemies[0].statuses.energy, 1);
  const { b: miz2 } = newBattle(444, {
    protagonist: 'kazamori_masaki',
    bonds: ['mizuno'],
    setup: (r) => r.bondAbilities.push('mizuno'),
  });
  miz2.addStatus(miz2.v, 'weak', 1);
  miz2.addStatus(miz2.v, 'imbalance', 1);
  assert.equal(miz2.v.statuses.weak, undefined, '干扰免疫');
  assert.equal(miz2.v.statuses.imbalance, 1, '失衡不免疫');

  // 早川里美：瞄准 +1；进阶变身时把不良状态甩给敌方
  const { run: hayaRun } = newBattle(445, { protagonist: 'kazamori_masaki', bonds: ['hayakawa'] });
  assert.equal(hayaRun.humanUp.aim, 1);
  const { b: haya } = newBattle(446, {
    protagonist: 'kazamori_masaki',
    bonds: ['hayakawa'],
    encounter: enc('e3_final'),
    setup: (r) => r.bondAbilities.push('hayakawa'),
  });
  const foeT = haya.aliveEnemies()[0];
  haya.addStatus(haya.v, 'poison', 2);
  haya.addStatus(haya.v, 'weak', 1);
  haya.transform();
  assert.equal(haya.v.statuses.poison, undefined, '自身毒被移走');
  assert.equal(foeT.statuses.poison, 2, '毒转移给敌方');
  assert.equal(foeT.statuses.weak, 1, '干扰转移给敌方');

  // 古桥茂：牌组 +1「精心培养的后辈」；进阶能量上限 +1
  const { run: fkRun } = newBattle(447, { protagonist: 'kazamori_masaki', bonds: ['furuhashi_k'] });
  assert.equal(fkRun.deck.filter((c) => c.id === 'cherished_junior').length, 1);
  const { b: fk } = newBattle(448, {
    protagonist: 'kazamori_masaki',
    bonds: ['furuhashi_k'],
    setup: (r) => r.bondAbilities.push('furuhashi_k'),
  });
  assert.equal(fk.v.energyMax, fk.mech.energy + 1);
  // 「精心培养的后辈」：1 费解除自身所有不良状态
  const { b: junior } = newBattle(451, {
    protagonist: 'kazamori_masaki',
    bonds: ['furuhashi_k'],
    setup: (r) => r.bondAbilities.push('furuhashi_k'),
  });
  junior.v.statuses = { poison: 2, weak: 1, vulnerable: 1 };
  junior.v.energy = 3;
  junior.piles.hand = [{ uid: 'junior', id: 'cherished_junior', mode: 'vehicle' }];
  junior.playCard(0, null);
  assert.equal(junior.v.statuses.poison, undefined);
  assert.equal(junior.v.statuses.weak, undefined);
  assert.equal(junior.v.statuses.vulnerable, undefined);

  // 何志参谋：被宇宙敌人攻击时反伤 3；进阶驾驶机体时抽卡 +2
  const { b: ksh } = newBattle(449, {
    protagonist: 'kazamori_masaki',
    bonds: ['kashiwa'],
    encounter: enc('f1_sphere'),
  });
  const foe = ksh.aliveEnemies()[0];
  const hp0 = foe.hp;
  ksh.dealDamage(ksh.v, 5, { attack: true, attacker: foe });
  assert.equal(hp0 - foe.hp, 3);
  const { b: ksh2 } = newBattle(450, {
    protagonist: 'kazamori_masaki',
    bonds: ['kashiwa'],
    setup: (r) => r.bondAbilities.push('kashiwa'),
  });
  assert.equal(ksh2.piles.hand.length, 7, '机体抽 5 + 2');
});

test('负能量词条：受到的光线伤害 -1', () => {
  assert.deepEqual(db.config.tags['负能量'].effects, [{ type: 'lightDr', amount: 1 }]);
  const { b } = newBattle(525, { encounter: enc('p3_ho') });
  const ho = b.enemies[0];
  assert.ok(ho.tags.includes('负能量'));
  ho.hp = 100;
  ho.block = 0;
  ho.def = 0;
  b.dealDamage(ho, 10, { attack: true, type: 'light' });
  assert.equal(100 - ho.hp, 9, '光线 10 → 9');
  ho.hp = 100;
  b.dealDamage(ho, 10, { attack: true, type: 'physical' });
  assert.equal(100 - ho.hp, 10, '物理不减');

  // 对照：没有负能量词条的怪兽，光线伤害不减
  const { b: other } = newBattle(526, { encounter: enc('e1_gorzan') });
  const g = other.enemies[0];
  g.hp = 100;
  g.block = 0;
  g.def = 0;
  other.dealDamage(g, 10, { attack: true, type: 'light' });
  assert.equal(100 - g.hp, 10, '哥尔赞没有负能量词条');
});

test('行动意图：默认只显示第一动，富士明子才显示全部', () => {
  // 加坦杰厄每回合 2 动，rollIntent 会排出两条 plan
  const { b } = newBattle(530, { encounter: enc('e3_final') });
  const e = b.enemies[0];
  assert.ok(e.plans.length > 1, `加坦杰厄应有多次行动，实际 ${e.plans.length}`);

  const first = b.intentText(e);
  assert.equal(first, b.moveText(e, e.plans[0]), '默认只显示第一动');
  assert.ok(!first.includes(b.moveText(e, e.plans[1])), '默认不泄露第二动');

  const all = b.fullIntentText(e);
  assert.ok(all.includes(b.moveText(e, e.plans[0])), '明子能看到第一动');
  assert.ok(all.includes(b.moveText(e, e.plans[1])), '明子能看到第二动');
  assert.ok(all.length > first.length, '全部意图比单动更长');

  // 单动敌人两个接口一致
  const solo = newBattle(531, { encounter: enc('e1_gorzan') }).b;
  const g = solo.enemies[0];
  assert.equal(solo.intentText(g), solo.fullIntentText(g), '单动敌人没有差别');
});

test('怪兽速度评级 -5~7，负评级多段攻击按 30%+5%/级落空', () => {
  // 数据范围与公式
  for (const e of db.enemies.values()) {
    assert.ok(Number.isInteger(e.spd) && e.spd >= -5 && e.spd <= 7, `${e.id} 的速度评级 ${e.spd}`);
  }
  const { b } = newBattle(455);
  assert.equal(b.enemyMultiHitMiss({ spd: -5 }), 0.55, '-5 = 55%');
  assert.equal(b.enemyMultiHitMiss({ spd: -1 }), 0.35, '-1 = 35%');
  assert.equal(b.enemyMultiHitMiss({ spd: -2 }), 0.4, '-2 = 40%');
  assert.equal(b.enemyMultiHitMiss({ spd: 0 }), 0);
  assert.equal(b.enemyMultiHitMiss({ spd: 4 }), 0);
  // 配置就是唯一来源
  const cfg = db.config.enemySpeed;
  assert.equal(cfg.multiHitMissBase, 30);
  assert.equal(cfg.multiHitMissPerLevel, 5);

  // 哥尔赞：速度评级 -3，巨爪 5×2；rng 0 → 两段都落空
  const gorzan = newBattle(456, { encounter: enc('e1_gorzan') }).b;
  const g = gorzan.enemies[0];
  assert.equal(g.spd, -3);
  assert.equal(gorzan.speedOf(g), -3, '速度评级允许负数');
  g.move = { id: 'claw', name: '巨爪', intent: 'attack', damage: 5, times: 2 };
  gorzan.rng.next = () => 0;
  const hp0 = gorzan.v.hp;
  gorzan.enemyAct(g);
  assert.equal(gorzan.v.hp, hp0, '两段都落空');
  assert.equal(gorzan.fx.filter((f) => f.kind === 'miss').length, 2);

  // rng 0.99 → 不落空，正常吃两段
  const gorzan2 = newBattle(457, { encounter: enc('e1_gorzan') }).b;
  const g2 = gorzan2.enemies[0];
  g2.move = { id: 'claw', name: '巨爪', intent: 'attack', damage: 5, times: 2 };
  gorzan2.rng.next = () => 0.99;
  const hp1 = gorzan2.v.hp;
  gorzan2.enemyAct(g2);
  assert.equal(hp1 - gorzan2.v.hp, 6, '两段各 5 点，超古代基因每段 -2');

  // 速度评级 ≥0 的怪兽不会因速度落空：美尔巴 spd 4，音速突袭 3×3
  const melba = newBattle(458, { encounter: enc('e1_melba') }).b;
  const m = melba.enemies[0];
  assert.equal(m.spd, 4);
  m.move = { id: 'dive', name: '音速突袭', intent: 'attack', damage: 3, times: 3 };
  melba.rng.next = () => 0;
  const hp2 = melba.v.hp;
  melba.enemyAct(m);
  assert.ok(hp2 - melba.v.hp > 0, '正常命中');
  assert.equal(melba.fx.filter((f) => f.kind === 'miss').length, 0);
});

test('敌人攻击区分物理 / 光线 / 火力', () => {
  const { b } = newBattle(460);
  assert.equal(b.enemyMoveType({ name: '熔岩射线' }), 'firepower');
  assert.equal(b.enemyMoveType({ name: '蓝色光线' }), 'light');
  assert.equal(b.enemyMoveType({ name: '巨爪' }), 'physical');
  assert.equal(b.enemyMoveType({ name: '任意', damageType: 'light' }), 'light');
  const e = { statuses: { strength: 1, energy: 2, firepower: 3, weak: 0 }, tagAtk: 0 };
  assert.equal(b.enemyAttackPreview(e, { name: '蓝色光线', damage: 10 }), 13, '力量 + 能源');
  assert.equal(b.enemyAttackPreview(e, { name: '火焰放射', damage: 10 }), 14, '力量 + 炮火');
  assert.equal(b.enemyAttackPreview(e, { name: '巨爪', damage: 10 }), 11, '只加力量');
  assert.ok(b.moveText(e, { name: '蓝色光线', damage: 10 }).includes('光线'));
});

test('眩晕：单动敌人整回合跳过，多动敌人只动一次', () => {
  const { b } = newBattle(470);
  const e = b.enemies[0];
  e.plans = [{ id: 'claw', name: '巨爪', intent: 'attack', damage: 10 }];
  e.move = e.plans[0];
  b.addStatus(e, 'stun', 1);
  e.turnCount = 0;
  const hp0 = b.v.hp;
  b.enemyPhase();
  assert.equal(b.v.hp, hp0, '单动敌人被眩晕时整回合跳过');
  assert.equal(e.turnCount, 0, '没有行动');
  assert.equal(e.statuses.stun, undefined, '眩晕被消耗');

  const { b: multi } = newBattle(471, { encounter: enc('e3_final') });
  const me = multi.enemies[0];
  me.plans = [
    { id: 't1', name: '触手', intent: 'attack', damage: 10 },
    { id: 't2', name: '触手', intent: 'attack', damage: 10 },
  ];
  me.move = me.plans[0];
  multi.enemyCritChance = () => 0;
  multi.addStatus(me, 'stun', 1);
  me.turnCount = 0;
  multi.v.hp = 300;
  multi.v.block = 0;
  multi.enemyPhase();
  assert.equal(me.turnCount, 1, '多动敌人被眩晕时仍行动 1 次');
  assert.ok(multi.v.hp < 300);
});

test('怪兽招式可以自带力量 / 能源 / 炮火层数', () => {
  const pick = (enemyId, moveName) => db.enemies.get(enemyId).moves.find((m) => m.name === moveName);
  const baltan = pick('baltan', '白色破坏光线');
  assert.equal(baltan.target, 'self');
  assert.deepEqual(baltan.statuses, [{ status: 'energy', amount: 1 }]);
  const jumbo = pick('jumbo_king', '火焰放射');
  assert.equal(jumbo.statuses.filter((s) => s.target !== 'opponent').length, 1);
  assert.deepEqual(
    jumbo.statuses.find((s) => s.target !== 'opponent'),
    { status: 'firepower', amount: 2 },
    '原 target 缺失的 firepower 仍由 move 级 target:self 给敌人自己'
  );
  assert.ok(
    jumbo.statuses.some((s) => s.status === 'poison' && s.amount === 2 && s.target === 'opponent'),
    '火焰放射同时追加给对手的炙蚀 2 层'
  );
  const gatanothor = pick('boss_gatanothor', '触手');
  assert.deepEqual(gatanothor.statuses, [{ status: 'strength', amount: 1 }]);
  const gomora = pick('gomora', '超振动波');
  assert.deepEqual(gomora.statuses, [{ status: 'strength', amount: 1 }]);
  const deathfacer = pick('deathfacer', '光束炮');
  assert.deepEqual(deathfacer.statuses, [{ status: 'firepower', amount: 2 }]);
  // 招式命中后，施放者自己叠层
  const { b } = newBattle(480);
  const e = b.enemies[0];
  e.move = { id: 'test', name: '火焰放射', intent: 'attack', damage: 1, target: 'self', statuses: [{ status: 'firepower', amount: 2 }] };
  b.enemyAct(e);
  assert.equal(e.statuses.firepower, 2);
});

test('戴拿变身：耐久 1.8×机体，3 回合，3 能量，3 手牌', () => {
  const { run, b } = newBattle(500, { protagonist: 'shin', mechId: 'kurakof', encounter: enc('e3_final'), crit: true });
  b.transform();
  assert.equal(b.phase, 'tiga');
  assert.equal(b.tiga.name, '戴拿奥特曼');
  assert.equal(b.tiga.maxHp, Math.floor(210 * 1.8));
  assert.equal(b.tiga.maxHp, run.tigaMaxHp);
  assert.equal(b.tiga.turnsLeft, 3);
  assert.equal(b.tiga.energyMax, 3);
  assert.equal(b.tiga.form, 'flash');
  assert.equal(b.piles.hand.length, 3);
  const flashPool = db.config.dyna.decks.flash;
  assert.ok(b.piles.hand.every((c) => flashPool.includes(c.id)), '手牌来自闪亮型卡池');
});

test('戴拿三形态：闪亮暴击 +10、强壮每回合 +1 层护盾强化、奇迹手牌 +1', () => {
  const { run, b } = newBattle(501, { protagonist: 'shin', mechId: 'kurakof', encounter: enc('e3_final'), crit: true });
  b.transform();
  assert.equal(b.critChanceOf(b.tiga), run.critChance + 10, '闪亮型暴击 +10%');

  b.tiga.form = 'strong';
  b.tiga.block = 0;
  b.beginPlayerTurn();
  assert.equal(b.tiga.statuses.dexterity, 1, '强壮型每回合获得 1 层护盾强化');
  assert.equal(b.tiga.block, 0, '护盾强化本身不直接给护盾');

  b.applyEffects(cardView(db, { id: 'd_cross_punch' }), b.enemies[0]);
  assert.equal(b.tiga.block, 9, '交叉拳击 8 盾 + 1 层护盾强化');
  b.tiga.block = 0;
  b.applyEffects(cardView(db, { id: 'd_strong_punch' }), b.enemies[0]);
  assert.equal(b.tiga.block, 4, '强壮拳击 3 盾 + 1 层护盾强化');

  b.tiga.form = 'miracle';
  b.resetTigaPiles('miracle');
  b.drawTigaHand();
  assert.equal(b.piles.hand.length, 4, '基础 3 张 + 奇迹型 handBonus 1 张');

  b.tiga.form = 'miracle';
  delete b.tiga.statuses.dexterity;
  b.tiga.block = 0;
  b.applyEffects(cardView(db, { id: 'd_high_speed' }), null);
  assert.equal(b.tiga.block, 3, '奇迹高速移动给 3 护盾');
  assert.equal(b.tiga.statuses.power_block, 2, '并叠 2 层自动护盾');
  b.beginPlayerTurn();
  assert.equal(b.tiga.block, 2, '自动护盾在回合开始生效');
  b.applyEffects(cardView(db, { id: 'd_revolium' }), b.enemies[0]);
  assert.equal(b.tiga.statuses.energy, 3, '立波留姆光波追加 3 层能源');

  b.tiga.form = 'flash';
  b.piles.hand = [{ uid: 'cu', id: 'd_solgent_charge', mode: 'tiga' }];
  b.applyEffects(cardView(db, { id: 'd_solgent_charge' }), b.enemies[0]);
  assert.equal(b.critChanceOf(b.tiga), run.critChance + 30, '蓄力再 +20% 暴击');
});

test('蓄力索尔捷特：群体 14 光线，本回合暴击 +20%', () => {
  const { b } = newBattle(221, { protagonist: 'shin', mechId: 'kurakof', encounter: enc('f2_boss'), crit: true });
  b.transform();
  b.tiga.form = 'flash';
  const critBefore = b.critChanceOf(b.tiga);
  const enemies = b.aliveEnemies();
  assert.ok(enemies.length >= 2, '至少两只敌人才能验证群体伤害');
  const hp = enemies.map((e) => e.hp);
  b.applyEffects(cardView(db, { id: 'd_solgent_charge' }), enemies[0]);
  enemies.forEach((e, i) => {
    assert.ok(e.hp < hp[i] || !e.alive, `${e.name} 应吃到群体光线伤害`);
  });
  assert.equal(b.critChanceOf(b.tiga), critBefore + 20, '本回合暴击 +20%');
});

test('戴拿形态切换：本回合 0/1 费递增，进入分支后锁死另一形态', () => {
  const { b } = newBattle(502, { protagonist: 'shin', mechId: 'kurakof', encounter: enc('e3_final') });
  b.transform();
  assert.ok(db.config.dyna.decks.flash.includes('d_form_strong'), '闪亮牌组带切换强壮');
  assert.ok(db.config.dyna.decks.flash.includes('d_form_miracle'), '闪亮牌组带切换奇迹');

  b.tiga.energy = 9;
  b.piles.hand = [{ uid: 'a', id: 'd_form_strong', mode: 'tiga' }];
  let res = b.playCard(0, null);
  assert.ok(res.ok);
  assert.equal(b.tiga.form, 'strong');
  assert.equal(b.tiga.energy, 9, '本回合第一次切换不耗能量');

  b.piles.hand = [{ uid: 'b', id: 'd_form_flash_s', mode: 'tiga' }];
  res = b.playCard(0, null);
  assert.ok(res.ok);
  assert.equal(b.tiga.form, 'flash');
  assert.equal(b.tiga.energy, 8, '本回合第二次切换 +1 能量');

  b.piles.hand = [{ uid: 'c', id: 'd_form_miracle', mode: 'tiga' }];
  const locked = b.canPlay(0);
  assert.equal(locked.ok, false, '已进入强壮分支，不能再切奇迹');
  assert.match(locked.reason, /锁定/);

  b.beginPlayerTurn();
  assert.equal(b.switchCount, 0, '切换费用每回合重置');
});

test('戴拿奇迹：立波留姆反转反击 50%，雷霆充能 +1 回合', () => {
  const { b } = newBattle(503, { protagonist: 'shin', mechId: 'kurakof', encounter: enc('e3_final') });
  b.transform();
  b.tiga.form = 'miracle';
  b.tiga.statuses.thorns = 1;
  const e = b.aliveEnemies()[0];
  const ehp = e.hp;
  b.dealDamage(b.tiga, 20, { attack: true, attacker: e });
  assert.equal(ehp - e.hp, 10, '反击反弹本次伤害的 50%');
  b.decayCounter();
  assert.equal(b.tiga.statuses.thorns, undefined, '敌方阶段后反击结束');

  const before = b.tiga.turnsLeft;
  b.applyEffects(cardView(db, { id: 'd_thunder_charge' }), null);
  assert.equal(b.tiga.turnsLeft, before + 1, '雷霆充能 +1 存续回合');
});

test('机体形态卡：胜利神鹰号把三机齐射登记为分离形态', () => {
  const eagle = db.config.mechs.find((m) => m.id === 'eagle');
  const variants = mechVariants(db, eagle);
  assert.equal(variants.length, 1, '胜利神鹰号只有一个形态卡');
  assert.equal(variants[0].card.id, 'tornado_three');
  assert.equal(variants[0].from.id, 'tornado', '替换来源是龙卷雷鸣');
  assert.equal(variants[0].tag, '分离后');
  assert.ok(!eagle.deck.includes('tornado_three'), '形态卡不进入初始牌组');
  assert.ok(cardView(db, { id: 'tornado_three' }).text.includes('10 + 6'), '卡面写出伤害公式');
  assert.equal(mechVariants(db, { special: [] }).length, 0, '没有登记形态卡的机体返回空列表');
});

test('戴拿卡池：数字表示张数，费用按奥特曼设定', () => {
  const deck = (form) => db.config.dyna.decks[form];
  const count = (arr, id) => arr.filter((x) => x === id).length;
  assert.equal(deck('flash').length, 10, '闪亮 = 2 切换 + 8 战术');
  assert.equal(deck('strong').length, 9, '强壮 = 1 切换 + 8 战术');
  assert.equal(deck('miracle').length, 9, '奇迹 = 1 切换 + 8 战术');
  assert.equal(count(deck('flash'), 'd_ultra_throw'), 2);
  assert.equal(count(deck('flash'), 'd_flash_burst'), 2);
  assert.equal(count(deck('flash'), 'd_flash_bullet'), 2);
  assert.equal(count(deck('flash'), 'd_solgent'), 1);
  assert.equal(count(deck('strong'), 'd_strong_punch'), 2);
  assert.equal(count(deck('strong'), 'd_garnate'), 1);
  assert.equal(count(deck('miracle'), 'd_high_speed'), 2);
  assert.equal(count(deck('miracle'), 'd_thunder_charge'), 1);
  assert.equal(count(deck('miracle'), 'd_revolium_ray'), 1);
  assert.equal(db.cards.get('d_solgent').cost, 1, '索尔捷特是主力光线，1 费');
  assert.equal(db.cards.get('d_solgent_charge').cost, 2, '蓄力是强化光线，2 费');
  assert.equal(db.cards.get('d_thunder_charge').cost, 1, '延时一回合，1 费');
  assert.equal(db.cards.get('d_knuckle').cost, 1, '指节击是基础拳，1 费');
  const magic = db.cards.get('d_miracle_magic');
  assert.equal(magic.cost, 1, '奥特魔术 1 费');
  assert.deepEqual(magic.effects, [{ type: 'damage_all', amount: 4, times: 3 }], '奥特魔术是全体 4×3');
});

test('立波留姆光波·反转：上回合受伤 + 5', () => {
  const { b } = newBattle(510, { protagonist: 'shin', mechId: 'kurakof', encounter: enc('e3_final') });
  b.transform();
  b.tiga.form = 'miracle';
  const e = b.aliveEnemies()[0];
  e.def = 0;
  e.block = 0;
  b.lastTurnDamageTaken = 12;
  const hp = e.hp;
  b.applyEffects(cardView(db, { id: 'd_revolium_ray' }), e);
  assert.equal(hp - e.hp, 17, '12 点上回合伤害 + 5');
});

// ---------- 开局界面右侧立绘 ----------

test('开局立绘：默认迪迦，英文标题来自模板', () => {
  const list = menuHeroOptions(db);
  // 立绘表还在持续补人：要求「迪迦 / 戴拿 + 全部 ultraArts」一个不落
  const artKeys = Object.keys({ ...(db.config.ultraArts || {}), ...(db.config.menuHeroes?.arts || {}) });
  assert.equal(list.length, artKeys.length, `列表要和立绘表一一对应（当前 ${list.length} / 立绘 ${artKeys.length}）`);
  assert.deepEqual(new Set(list.map((h) => h.id)), new Set(artKeys), 'ultraArts 里的每一张立绘都要能选到');
  assert.equal(new Set(list.map((h) => h.id)).size, list.length, '列表不重复');
  assert.equal(list[0].id, '迪迦奥特曼');
  assert.equal(list[0].art, 'assets/art/tiga_multi.png');
  assert.equal(list[0].title, 'ULTRAMAN TIGA');
  assert.equal(list[0].sub, 'MULTI TYPE');
  assert.equal(list[1].id, '戴拿奥特曼', '戴拿排在第二位');
  for (const h of list) {
    assert.ok(h.art.startsWith('assets/art/'), `${h.id} 要有立绘`);
    assert.ok(h.title && h.title === h.title.toUpperCase(), `${h.id} 的英文标题要大写`);
  }
  const zero = list.find((h) => h.id === '赛罗奥特曼');
  assert.equal(zero.title, 'ULTRAMAN ZERO');
});

test('开局立绘：同框立绘（盖亚SV&阿古茹、罗索&布鲁）排在自家人后面', () => {
  const list = menuHeroOptions(db);
  const idx = (name) => list.findIndex((h) => h.id === name);

  // 盖亚一家：V1 → V2 → 阿古茹 → 阿古茹V2 → 同框（SV & 阿古茹V2）
  const gaia = idx('盖亚奥特曼');
  const gaiaV2 = idx('盖亚奥特曼V2');
  const agul = idx('阿古茹奥特曼');
  const agulV2 = idx('阿古茹奥特曼V2');
  const gaiaDuo = idx('盖亚SV & 阿古茹V2');
  assert.ok(gaia >= 0 && gaiaV2 > gaia && agul > gaiaV2 && agulV2 > agul && gaiaDuo > agulV2, '盖亚 / 阿古茹 / 同框要挨着');

  const sv = list[gaiaDuo];
  assert.equal(sv.duo, true);
  assert.equal(sv.title, 'ULTRAMAN GAIA SV & AGUL V2');
  assert.equal(sv.label, '盖亚SV&阿古茹');
  assert.equal(sv.art, 'assets/art/ultra_gaia_agul_sv.png');

  // 罗索 / 布鲁 / 同框
  const rosso = idx('罗索奥特曼');
  const blu = idx('布鲁奥特曼');
  const rossoDuo = idx('罗索奥特曼/布鲁奥特曼');
  assert.ok(rosso >= 0 && blu > rosso && rossoDuo > blu, '罗索 / 布鲁 / 同框要挨着');
  const rb = list[rossoDuo];
  assert.equal(rb.duo, true);
  assert.equal(rb.title, 'ULTRAMAN ROSSO & BLU');
  assert.equal(rb.label, '罗索&布鲁');
  assert.equal(rb.art, 'assets/art/ultra_rosso_blu.png');

  // 所有同框立绘都标注了 duo，英文标题里写全两个人
  const duos = list.filter((h) => h.duo);
  assert.equal(duos.length, 4);
  for (const d of duos) {
    assert.ok(d.title.includes('&'), `${d.id} 的英文标题要同时写出两个人`);
    assert.ok(d.label.length < d.name.length, `${d.id} 应该有一个更短的列表名`);
  }
});

test('开局立绘：没存过就是迪迦，换人后图与英文标题一起换', () => {
  const meta = emptyMeta();
  const def = resolveMenuHero(meta, db);
  assert.equal(def.id, '迪迦奥特曼');
  assert.equal(def.isCustom, false);

  const zero = menuHeroOptions(db).find((h) => h.id === '赛罗奥特曼');
  setMenuHeroPreset(meta, zero);
  const hero = resolveMenuHero(meta, db);
  assert.equal(hero.art, 'assets/art/ultra_zero.png');
  assert.equal(hero.title, 'ULTRAMAN ZERO');
  assert.equal(hero.sub, '2009');
  assert.equal(hero.isCustom, false);

  // 存档往返后仍然是赛罗
  const back = normalizeMeta(JSON.parse(JSON.stringify(meta)));
  assert.equal(resolveMenuHero(back, db).title, 'ULTRAMAN ZERO');

  resetMenuHero(back);
  assert.equal(resolveMenuHero(back, db).title, 'ULTRAMAN TIGA', '恢复默认回到迪迦');
});

test('开局立绘：上传自己的图片，英文标题自己写', () => {
  const meta = emptyMeta();
  setMenuHeroCustom(meta, 'data:image/jpeg;base64,AAAA', 'MY HERO', 'CUSTOM TYPE');
  const hero = resolveMenuHero(meta, db);
  assert.equal(hero.isCustom, true);
  assert.equal(hero.title, 'MY HERO');
  assert.equal(hero.sub, 'CUSTOM TYPE');
  assert.ok(hero.art.startsWith('data:image/'));

  const back = normalizeMeta(JSON.parse(JSON.stringify(meta)));
  assert.equal(resolveMenuHero(back, db).title, 'MY HERO');
});

test('开局立绘：坏数据回退迪迦，超大图不写进存档', () => {
  // 空标题走兜底
  const meta = emptyMeta();
  setMenuHeroCustom(meta, 'data:image/png;base64,AAAA', '   ', '');
  assert.equal(meta.menuHero.title, 'ULTRAMAN');
  assert.equal(meta.menuHero.sub, 'CUSTOM HERO');

  // 非图片 / 脚本串直接丢掉
  const bad = normalizeMeta({ menuHero: { id: 'x', art: 'javascript:alert(1)', title: 'X' } });
  assert.equal(bad.menuHero, undefined);
  assert.equal(resolveMenuHero(bad, db).title, 'ULTRAMAN TIGA');

  // 超过体积上限的图不落库
  const huge = normalizeMeta({ menuHero: { id: 'custom', art: 'data:image/png;base64,' + 'A'.repeat(MENU_HERO_ART_MAX) } });
  assert.equal(huge.menuHero, undefined);
  assert.equal(resolveMenuHero(huge, db).id, '迪迦奥特曼');
});

test('帝国星人 · 奥特兄弟必杀光线：对奥特六兄弟伤害 +5', () => {
  const move = { id: 'brothers_ray', name: '奥特兄弟必杀光线', intent: 'attack', damage: 16, bonusVsUltraBrothers: 5 };
  const hit = (protagonist) => {
    const { b } = newBattle(801, { protagonist, encounter: enc('p4_emperor'), passives: [] });
    const e = b.enemies[0];
    e.move = move;
    b.v.hp = 100;
    b.v.block = 0;
    b.rng.next = () => 0.99; // 不暴击
    b.enemyAct(e);
    return 100 - b.v.hp;
  };
  const tiga = hit('daigo');
  const seven = hit('dan_moroboshi');
  const taro = hit('higashi_kotaro');
  assert.equal(tiga, 16, '迪迦不是奥特六兄弟，只吃基础伤害');
  assert.equal(seven - tiga, 5, '诸星团（赛文）应多 5 点');
  assert.equal(taro - tiga, 5, '东光太郎（泰罗）应多 5 点');
});

test('补给卡：放电装置 / 情报共享 / 雷霆卫星炮', () => {
  const pool = new Set(db.config.supplyPool);
  for (const id of ['discharge_device', 'intel_share', 'thunder_satellite']) {
    assert.ok(pool.has(id), `补给池缺少 ${id}`);
  }
  const d = db.cards.get('discharge_device');
  assert.equal(d.cost, 1);
  assert.equal(d.effects.find((e) => e.type === 'damage').amount, 5);
  assert.equal(d.effects.find((e) => e.type === 'status_enemy').chance, 25);
  const s = db.cards.get('intel_share');
  assert.equal(s.cost, 1);
  assert.equal(s.effects[0].status, 'intel');
  assert.ok(db.config.statuses.intel, '需要情报透明状态');
  const t = db.cards.get('thunder_satellite');
  assert.equal(t.cost, 3);
  assert.equal(t.effects.find((e) => e.type === 'damage').amount, 20);
  assert.equal(t.effects.find((e) => e.type === 'status_enemy').chance, 35);
});

test('情报透明：敌方受到的减益几率翻倍', () => {
  const { b } = newBattle(902, { encounter: enc('e1_gorzan') });
  const e = b.enemies[0];
  b.rng.next = () => 0.4; // 40%
  b.applyEffects({ effects: [{ type: 'status_enemy', status: 'paralyze', amount: 1, chance: 25 }] }, e);
  assert.equal(e.statuses.paralyze, undefined, '40% 对 25% 应抵抗');
  b.addStatus(e, 'intel', 2);
  b.applyEffects({ effects: [{ type: 'status_enemy', status: 'paralyze', amount: 1, chance: 25 }] }, e);
  assert.equal(e.statuses.paralyze, 1, '情报透明后变成 50%，40% 应命中');
});

test('补给 / 整备刷新：第一次免费，之后 10 / 20 / 40 / 80', () => {
  const { run } = newBattle(903);
  assert.equal(run.refreshCost(0), 0);
  assert.equal(run.refreshCost(1), 10);
  assert.equal(run.refreshCost(2), 20);
  assert.equal(run.refreshCost(3), 40);
  assert.equal(run.refreshCost(4), 80);
});

test('刷新可替换卡：免费一次、扣经费、已换走的卡不再出现', () => {
  const { run } = newBattle(904);
  const record = { options: run.supplyOptions(run.rng, 5), used: [], max: 2, refreshes: 0 };
  assert.equal(run.budget, 0);
  const first = run.refreshOptions(record);
  assert.equal(first.ok, true);
  assert.equal(first.cost, 0, '第一次刷新免费');
  assert.equal(run.budget, 0);
  assert.equal(record.refreshes, 1);

  run.addBudget(150);
  record.used.push(record.options[0]);
  const taken = record.options[0];
  const second = run.refreshOptions(record);
  assert.equal(second.ok, true);
  assert.equal(second.cost, 10, '第二次 10 费');
  assert.equal(run.budget, 140);
  assert.ok(!record.options.includes(taken), '已经换走的卡不该再出现');

  run.refreshOptions(record);
  assert.equal(run.budget, 120, '第三次 20 费');
  run.budget = 5;
  const poor = run.refreshOptions(record);
  assert.equal(poor.ok, false, '经费不足不能刷新');
  assert.equal(poor.cost, 40, '第四次 40 费');
  assert.equal(run.budget, 5, '失败时不扣经费');
});

test('刷新时炼金之星的额外一张不会越刷越多', () => {
  const { run } = newBattle(905, { passives: ['alchemy_star'] });
  const record = { options: run.supplyOptions(run.rng, 5), used: [], max: 2, count: 5, refreshes: 0 };
  assert.equal(record.options.length, 6, '炼金之星让补给列表多一张');
  run.refreshOptions(record);
  assert.equal(record.options.length, 6);
  run.refreshOptions(record);
  assert.equal(record.options.length, 6);
});

// ---------- 奈克瑟斯 / 麦克斯 / 梦比优斯 / 佐菲 五条人间体被动 ----------

test('姬矢准·战地摄像：每回合 25% 获得 1 层战术分析', () => {
  const { b } = newBattle(1000, { passives: ['war_camera'] });
  const before = b.v.statuses.power_draw || 0;
  b.rng.next = () => 0;
  b.beginPlayerTurn();
  assert.equal(b.v.statuses.power_draw, before + 1);
});

test('姬矢准·疗伤的石之翼：没有获得护盾的回合结束恢复 0.5% 最大耐久', () => {
  const { b } = newBattle(1001, { passives: ['stone_wing'] });
  b.v.hp = 100;
  b.blockGainedThisTurn = 0;
  b.stoneWingHeal(b.v);
  assert.equal(b.v.hp, 101, '140 × 0.5% 不足 1 点，至少回 1 点');
  b.blockGainedThisTurn = 8;
  b.stoneWingHeal(b.v);
  assert.equal(b.v.hp, 101, '本回合用过护盾就不回血');
});

test('姬矢准·与宿命战斗：战斗第一回合 15 护盾 + 3 力量', () => {
  const { b } = newBattle(1002, { passives: ['fight_fate'] });
  assert.equal(b.v.block, 15);
  assert.equal(b.v.statuses.strength, 3);
  b.endTurn();
  assert.equal(b.v.statuses.strength > 0, true);
});

test('姬矢准·这份力量：操纵与体格每级 +2% 暴击', () => {
  const { run } = newBattle(1003, {
    passives: ['hope_power'],
    crit: true,
    setup: (r) => {
      r.humanUp.control = 2;
      r.humanUp.physique = 1;
      r.humanUp.aim = 0;
    },
  });
  assert.equal(run.critBonusShared, 6, '(2 + 1) × 2%');
  assert.equal(run.vehicleCritChance, 11);
  assert.equal(run.critChance, 26);
});

test('姬矢准·光是纽带：奥特曼耐久耗尽时烧 1 回合恢复 35%', () => {
  const { b } = newBattle(1004, { passives: ['light_bond'] });
  b.transform();
  b.tiga.turnsLeft = 4;
  b.tiga.hp = 1;
  b.enemies[0].hp = 999;
  b.dealDamage(b.tiga, 999, { attack: true, attacker: b.enemies[0] });
  assert.equal(b.tiga.turnsLeft, 3);
  assert.equal(b.tiga.hp, Math.floor(b.tiga.maxHp * 0.35));

  // 只剩最后 1 回合时没有续命空间
  const { b: last } = newBattle(1005, { passives: ['light_bond'] });
  last.transform();
  last.tiga.turnsLeft = 1;
  last.tiga.hp = 1;
  last.dealDamage(last.tiga, 999, { attack: true, attacker: last.enemies[0] });
  assert.equal(last.phase, 'lost');
});

test('千树怜·普罗米修斯之子：免疫情报透明', () => {
  const { b } = newBattle(1010, { passives: ['prometheus_son'] });
  b.addStatus(b.v, 'intel', 1);
  assert.equal(b.v.statuses.intel, undefined);
  b.transform();
  b.addStatus(b.tiga, 'intel', 1);
  assert.equal(b.tiga.statuses.intel, undefined);
});

test('千树怜·生命的倒计时：燃油剩 1 格 / 最后一回合受伤翻倍，其余时候物理 +5', () => {
  const { b } = newBattle(1011, { passives: ['life_countdown'] });
  const foe = b.enemies[0];
  foe.def = 0;
  b.fuel = 2;
  assert.equal(b.vehicleDamage(10, foe, 'physical'), 15, '平时物理 +5');
  b.fuel = 1;
  b.v.hp = 100;
  assert.equal(b.vehicleDamage(10, foe, 'physical'), 10, '燃油只剩 1 格时物理不再 +5');
  const loss = b.dealDamage(b.v, 10, { attack: true, attacker: foe });
  assert.equal(loss, 20, '燃油只剩 1 格时受到的伤害翻倍');
  b.fuel = 0;
  b.refueling = true;
  b.v.hp = 100;
  assert.equal(b.dealDamage(b.v, 10, { attack: true, attacker: foe }), 10, '旧的修整状态不再触发');
  b.refueling = false;

  b.transform();
  b.tiga.turnsLeft = 1;
  b.tiga.hp = 100;
  const last = b.dealDamage(b.tiga, 10, { attack: true, attacker: foe });
  assert.equal(last, 20, '奥特曼最后一回合受到的伤害翻倍');
});

test('千树怜·竭尽全力的呐喊：战斗第一回合 3 回合光明', () => {
  const { b } = newBattle(1012, { passives: ['desperate_cry'] });
  assert.equal(b.v.statuses.light, 3);
});

test('千树怜·星空之鸟欲渡大洋：每次被施加不良状态获得 10 点蓄力', () => {
  const { b } = newBattle(1013, { passives: ['star_bird'] });
  b.addStatus(b.v, 'weak', 1);
  assert.equal(b.v.statuses.crit_up, 10);
  b.addStatus(b.v, 'poison', 2);
  assert.equal(b.v.statuses.crit_up, 20);
  b.addStatus(b.v, 'strength', 1);
  assert.equal(b.v.statuses.crit_up, 20, '增益不触发');
});

test('千树怜·拉斐尔：光线伤害免疫，物理 / 火力伤害减半', () => {
  const { b } = newBattle(1014, { passives: ['raphael'] });
  const attacker = b.enemies[0];
  const hit = (target, type, amount) => {
    target.hp = target.maxHp;
    target.block = 0;
    return b.dealDamage(target, amount, { attack: true, type, attacker });
  };
  assert.equal(hit(b.v, 'light', 50), 0, '光线伤害免疫');
  assert.equal(b.v.hp, b.v.maxHp);
  assert.equal(hit(b.v, 'physical', 50), 25, '物理伤害减半');
  assert.equal(hit(b.v, 'firepower', 50), 25, '火力伤害减半');
  assert.equal(hit(b.v, 'physical', 9), 5, '9 点物理 → 5 点（四舍五入）');

  // 新效果无条件触发：不会因燃油 / 最后一回合而变成完全免伤。
  b.fuel = 1;
  assert.equal(hit(b.v, 'physical', 50), 25, '燃油只剩 1 格时仍只减免 50%');
  b.fuel = 3;

  // 敌方实际光线招式也必须被识别为光线伤害。
  const foe = b.enemies[0];
  foe.statuses = {};
  foe.move = { id: 'test_light', name: '测试光线', intent: 'attack', damage: 20, damageType: 'light' };
  foe.plans = [foe.move];
  b.rng.next = () => 0.99;
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  const hpBefore = b.v.hp;
  b.enemyAct(foe);
  assert.equal(b.v.hp, hpBefore, '敌方光线招式被免疫');

  // 旧拉斐尔对炙蚀的免疫已移除：炙蚀不属于光线 / 物理 / 火力。
  b.v.statuses.poison = 3;
  b.v.hp = 100;
  b.tickPoison(b.v);
  assert.equal(b.v.hp, 97, '炙蚀不受拉斐尔影响');

  // 奥特曼形态同样生效，且不要求最后一回合。
  b.transform();
  b.tiga.turnsLeft = 3;
  b.tiga.hp = b.tiga.maxHp;
  assert.equal(hit(b.tiga, 'light', 50), 0, '奥特曼形态免疫光线');
  assert.equal(hit(b.tiga, 'physical', 50), 25, '奥特曼形态物理减半');
  assert.equal(hit(b.tiga, 'firepower', 50), 25, '奥特曼形态火力减半');
});

test('东马快斗·共同作战的青年：获得 / 升级羁绊恢复 5% 最大耐久', () => {
  const { run } = newBattle(1020, { passives: ['young_ally'] });
  run.vehicleHp = 50;
  run.addBond('rena');
  const heal = Math.max(1, Math.floor(run.vehicleMaxHp * 0.05));
  assert.equal(run.vehicleHp, 50 + heal);
  run.budget = 200;
  run.vehicleHp = 50;
  run.unlockBondAbility('rena');
  assert.equal(run.vehicleHp, 50 + heal, '升级羁绊同样回血');
});

test('东马快斗·文明监视员：对机械 +2，受机械 -2', () => {
  const { b } = newBattle(1021, { passives: ['civilization_observer'], encounter: enc('s2_elite') });
  const foe = b.enemies[0];
  foe.def = 0;
  assert.equal(b.vehicleDamage(10, foe, 'physical'), 12);
  assert.equal(b.dealDamage(b.v, 10, { attack: true, attacker: foe }), 8);
});

test('东马快斗·麦克斯银河充能：卡组追加 1 张，3 费获得 5 回合光明 / 3 回合弹药', () => {
  const { run, b } = newBattle(1022, { protagonist: 'toma_kaito', passives: ['max_galaxy_charge'] });
  assert.ok(run.deck.some((c) => c.id === 'max_galaxy_charge'));
  b.piles.hand = [{ uid: 'mx1', id: 'max_galaxy_charge', mode: 'vehicle' }];
  b.v.energy = 3;
  const res = b.playCard(0);
  assert.equal(res.ok, true);
  assert.equal(b.v.statuses.light, 5);
  assert.equal(b.v.statuses.ammo, 3);
});

test('东马快斗·亲手抓住未来：开局耐久高于 80% 或变身时获得 1 回合爆发', () => {
  const { b } = newBattle(1023, { passives: ['grab_future'] });
  assert.equal(b.v.statuses.burst, 1);
  delete b.v.statuses.burst;
  b.transform();
  assert.equal(b.tiga.statuses.burst, 1, '变身同样给 1 回合爆发');
});

test('东马快斗·我也是麦克斯：最终战第 1 回合 2 层弹药充足', () => {
  const { b } = newBattle(1024, { passives: ['i_am_max'], encounter: enc('e3_final') });
  assert.equal(b.v.statuses.ammo, 2);
  const { b: normal } = newBattle(1025, { passives: ['i_am_max'] });
  assert.equal(normal.v.statuses.ammo, undefined);
});

test('日比野未来·优秀新人：造成 +1 / 受到 -1', () => {
  const { b } = newBattle(1030, { passives: ['excellent_rookie'] });
  b.enemies[0].def = 0;
  assert.equal(b.vehicleDamage(10, b.enemies[0], 'physical'), 11);
  assert.equal(b.dealDamage(b.v, 10, { attack: true, attacker: b.enemies[0] }), 9);
});

test('日比野未来·保护了些什么：开局 2 层护盾强化', () => {
  const { b } = newBattle(1031, { passives: ['protected_something'] });
  assert.equal(b.v.statuses.dexterity, 2);
});

test('日比野未来·未来的每一天：40% 获得 2 回合加速', () => {
  const { b } = newBattle(1032, { passives: ['future_days'] });
  b.rng.next = () => 0;
  b.beginPlayerTurn();
  assert.equal(b.v.statuses.haste, 2);
});

test('日比野未来·火焰的图案：攻击卡 40% 施加 1 层炙蚀', () => {
  const { b } = newBattle(1033, { passives: ['flame_pattern'] });
  b.piles.hand = [{ uid: 'fp1', id: 'laser', mode: 'vehicle' }];
  b.v.energy = 5;
  b.rng.next = () => 0;
  b.playCard(0);
  assert.equal(b.enemies[0].statuses.poison, 1);
});

test('日比野未来·珍藏的图拉依伽枪：续命并给伙伴的思念', () => {
  const { b } = newBattle(1034, { passives: ['turayga_gun'] });
  b.transform();
  b.tiga.form = 'power'; // 避开复合型的光线 +1，单独验证卡片伤害
  b.tiga.turnsLeft = 4;
  b.tiga.hp = 1;
  b.enemies[0].hp = 999;
  b.dealDamage(b.tiga, 999, { attack: true, attacker: b.enemies[0] });
  assert.equal(b.tiga.turnsLeft, 3);
  assert.equal(b.tiga.hp, Math.floor(b.tiga.maxHp * 0.1));
  assert.deepEqual(b.bonusHand, ['companion_thoughts']);

  b.flushBonusHand();
  const idx = b.piles.hand.findIndex((c) => c.id === 'companion_thoughts');
  assert.ok(idx >= 0, '下回合手牌里出现伙伴的思念');
  const foe = b.enemies[0];
  foe.hp = 100;
  foe.def = 0;
  foe.block = 0;
  b.tiga.energy = 3;
  const res = b.playCard(idx, foe.uid);
  assert.equal(res.ok, true);
  assert.equal(b.tiga.block, 10);
  assert.equal(b.tiga.statuses.burst, 1);
  assert.equal(100 - foe.hp, 15, '对敌方单体造成 15 点光线伤害');
});

test('迫水真吾·终有一日：战斗结束经费 +20%', () => {
  const plain = newBattle(1040, { passives: [] }).run.rewardFor({ type: 'battle' }).budget;
  const boosted = newBattle(1040, { passives: ['someday'] }).run.rewardFor({ type: 'battle' }).budget;
  assert.equal(boosted, Math.round(plain * 1.2));
});

test('迫水真吾·总监的责任：33% 直接解锁羁绊进阶', () => {
  const { run } = newBattle(1041, { passives: ['director_duty'] });
  run.rng.next = () => 0;
  run.addBond('rena');
  assert.ok(run.bondAbilities.includes('rena'));
  assert.equal(run.budget, 0, '进阶由被动直接解锁，不花经费');
});

test('迫水真吾·回应奥特曼的期盼：关底战 3 回合 / 110 层炙蚀', () => {
  const { run, b } = newBattle(1042, {
    protagonist: 'sakomizu_shingo',
    passives: ['ultraman_wish'],
    encounter: enc('e3_final'),
  });
  assert.ok(run.deck.some((c) => c.id === 'final_meteor'));
  run.actIndex = 2;
  b.piles.hand = [{ uid: 'fm1', id: 'final_meteor', mode: 'vehicle' }];
  b.v.energy = 3;
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.statuses.burst, 3);
  assert.equal(b.v.statuses.ammo, 3);
  assert.equal(b.v.statuses.poison, 110);

  const { b: normal } = newBattle(1043, { protagonist: 'sakomizu_shingo', passives: ['ultraman_wish'] });
  normal.piles.hand = [{ uid: 'fm2', id: 'final_meteor', mode: 'vehicle' }];
  normal.v.energy = 3;
  normal.playCard(0);
  assert.equal(normal.v.statuses.burst, 2);
  assert.equal(normal.v.statuses.ammo, 2);
  assert.equal(normal.v.statuses.poison, 10);
});

test('迫水真吾·一起去吧：获得能源额外 +1 层', () => {
  const { b } = newBattle(1044, { passives: ['together'] });
  b.addStatus(b.v, 'energy', 1);
  assert.equal(b.v.statuses.energy, 2);
  const { b: plain } = newBattle(1045, { passives: [] });
  plain.addStatus(plain.v, 'energy', 1);
  assert.equal(plain.v.statuses.energy, 1);
});

test('迫水真吾·衷心的话语：能源大于 4 时力量与炮火不衰减', () => {
  const { b } = newBattle(1046, { passives: ['heartfelt_words'] });
  b.v.statuses.energy = 5;
  b.v.statuses.strength = 3;
  b.v.statuses.firepower = 2;
  b.decayStatuses(b.v);
  assert.equal(b.v.statuses.strength, 3);
  assert.equal(b.v.statuses.firepower, 2);
  assert.equal(b.v.statuses.energy, 4);
  b.decayStatuses(b.v);
  assert.equal(b.v.statuses.strength, 2, '能源降到 4 后恢复衰减');
  assert.equal(b.v.statuses.firepower, 1);
});

test('改名与被动配置：恒星观测员 / 炙蚀 / 五位人间体', () => {
  assert.equal(db.config.passiveInfo.planet_observer.name, '恒星观测员');
  assert.equal(db.config.statuses.poison.name, '炙蚀');
  const dan = db.config.protagonists.find((p) => p.id === 'dan_moroboshi');
  assert.ok(dan.desc.includes('恒星观测员340号'));
  const expected = {
    himeya_jun: ['war_camera', 'stone_wing', 'fight_fate', 'hope_power', 'light_bond'],
    chigusa_ren: ['prometheus_son', 'life_countdown', 'desperate_cry', 'star_bird', 'raphael'],
    toma_kaito: ['young_ally', 'civilization_observer', 'max_galaxy_charge', 'grab_future', 'i_am_max'],
    hibi_mirai: ['excellent_rookie', 'protected_something', 'future_days', 'flame_pattern', 'turayga_gun'],
    sakomizu_shingo: ['someday', 'director_duty', 'ultraman_wish', 'together', 'heartfelt_words'],
  };
  for (const [id, list] of Object.entries(expected)) {
    const p = db.config.protagonists.find((x) => x.id === id);
    assert.deepEqual(p.passives, list, id);
    assert.equal(p.passiveCosts.length, 5, id);
    for (const key of list) assert.ok(db.config.passiveInfo[key], `${id} 缺少被动文案：${key}`);
  }
});

// ---------- 杰克辛多 / 建一凯恩 / 雷蒙 ----------

test('杰克辛多·火星救援：对融合兽 +2，受融合兽 -2', () => {
  const { b } = newBattle(1100, { passives: ['mars_rescue'] });
  const foe = b.enemies[0];
  foe.tags.push('融合兽');
  foe.def = 0;
  assert.equal(b.vehicleDamage(10, foe, 'physical'), 12);
  assert.equal(b.dealDamage(b.v, 10, { attack: true, attacker: foe }), 8);
});

test('杰克辛多·它自由了：击败敌人时 25% 让剩余敌人眩晕', () => {
  const { b } = newBattle(1101, { passives: ['its_free'], encounter: enc('e1_gorzan_melba') });
  b.rng.next = () => 0;
  b.dealDamage(b.enemies[0], 999, { attack: true, attacker: b.v });
  assert.equal(b.enemies[0].alive, false);
  assert.equal(b.enemies[1].statuses.stun, 1);
});

test('杰克辛多·为自己的生命而骄傲：耐久高于 75% 时每回合多抽 1 张', () => {
  const { b } = newBattle(1102, { passives: ['proud_of_life'] });
  const refill = () => {
    b.piles.draw = Array.from({ length: 12 }, (_, i) => ({ uid: 'd' + i, id: 'laser', mode: 'vehicle' }));
    b.piles.discard = [];
    b.piles.hand = [];
  };
  refill();
  b.beginPlayerTurn();
  assert.equal(b.piles.hand.length, 6, '基础抽 5 + 1');
  b.v.hp = Math.floor(b.v.maxHp * 0.5);
  refill();
  b.beginPlayerTurn();
  assert.equal(b.piles.hand.length, 5, '耐久低于 75% 时不再多抽');
});

test('杰克辛多·即便你赢了也是输：取消敌人的能量吸收并换 5 层能源', () => {
  const { b } = newBattle(1103, { passives: ['even_if_you_win'] });
  const before = b.v.statuses.energy || 0;
  b.addStatus(b.enemies[0], 'lifesteal', 1);
  assert.equal(b.enemies[0].statuses.lifesteal, undefined);
  assert.equal(b.v.statuses.energy, before + 5);
});

test('杰克辛多·火与混沌归于石中：战斗开始与变身时各 2 回合光剑', () => {
  const { b } = newBattle(1104, { passives: ['fire_chaos_stone'] });
  assert.equal(b.v.statuses.light_sword, 2);
  delete b.v.statuses.light_sword;
  b.transform();
  assert.equal(b.tiga.statuses.light_sword, 2);
  // 光剑在机体阶段同样加物理伤害
  const foe = b.enemies[0];
  foe.def = 0;
  b.v.statuses.light_sword = 1;
  assert.equal(b.vehicleDamage(10, foe, 'physical'), 13);
});

test('建一凯恩·时间所剩无几：燃料等级每 2 级 +1 持续回合', () => {
  const base = newBattle(1105, { passives: [] });
  const fast = newBattle(1106, { passives: ['time_running_out'], setup: (r) => { r.vehicleUp.fuel = 4; } });
  assert.equal(fast.run.tigaTurns, base.run.tigaTurns + 2);
});

test('建一凯恩·比太阳还强的光：物理伤害 +3', () => {
  const { b } = newBattle(1107, { passives: ['brighter_than_sun'] });
  const foe = b.enemies[0];
  foe.def = 0;
  assert.equal(b.vehicleDamage(10, foe, 'physical'), 13);
  assert.equal(b.vehicleDamage(10, foe, 'light'), 10, '只加物理');
});

test('建一凯恩·接化发：免疫凝滞', () => {
  const { b } = newBattle(1108, { passives: ['jujutsu'] });
  b.addStatus(b.v, 'stall', 1);
  assert.equal(b.v.statuses.stall, undefined);
});

test('建一凯恩·同伴的救助：卡组 2 张救援的红球，1 费降费', () => {
  const { run, b } = newBattle(1109, { passives: ['companion_rescue'] });
  assert.equal(run.deck.filter((c) => c.id === 'rescue_red_ball').length, 2);
  b.piles.hand = [{ uid: 'rr1', id: 'rescue_red_ball', mode: 'vehicle' }];
  b.v.energy = 1;
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.costDown, 1);
  assert.equal(b.costOf({ id: 'vulcan' }), 1, '2 费卡本回合只要 1 费');
});

test('建一凯恩·睁开眼睛就能看见我：战斗与变身时 3 层锐视', () => {
  const { b } = newBattle(1110, { passives: ['open_eyes'] });
  assert.equal(b.v.statuses.keen_sight, 3);
  delete b.v.statuses.keen_sight;
  b.transform();
  assert.equal(b.tiga.statuses.keen_sight, 3);
});

test('雷蒙·胜利成长：每胜 +5 上限，6 / 10 / 15 胜奖励', () => {
  const { run } = newBattle(1111, {
    protagonist: 'reimon',
    passives: ['reionics_fight', 'neo_battle_nizer', 'not_for_domination', 'scar_on_heart'],
  });
  const baseMax = run.vehicleMaxHp;
  run.recordVictory();
  assert.equal(run.vehicleMaxHp, baseMax + 5);
  assert.equal(run.vehicleHp, run.vehicleMaxHp);
  for (let i = 0; i < 5; i++) run.recordVictory();
  assert.equal(run.stats.wins, 6);
  assert.deepEqual(run.humanUp, { physique: 1, control: 1, aim: 1 }, '6 胜：操纵 / 体格 / 瞄准 +1');
  for (let i = 0; i < 4; i++) run.recordVictory();
  assert.equal(run.stats.wins, 10);
  assert.equal(run.vehicleUp.fuel, 1, '10 胜：饵食 +1');
  assert.equal(run.vehicleUp.firepower, 1, '10 胜：膂力 +1');
  assert.equal(run.vehicleUp.armor, 1, '10 胜：防护 +1');
  for (let i = 0; i < 5; i++) run.recordVictory();
  assert.equal(run.stats.wins, 15);
  assert.equal(run.budget, 400, '15 胜：400 经费');
});

test('雷蒙·一百头怪兽们：多敌时受伤 15% 给敌方同战', () => {
  const { b } = newBattle(1112, { passives: ['hundred_monsters'], encounter: enc('e1_gorzan_melba') });
  b.rng.next = () => 0;
  b.dealDamage(b.v, 10, { attack: true, attacker: b.enemies[0] });
  assert.equal(b.enemies[0].statuses.ally, 1);
});

test('雷蒙·显示名词：机体→怪兽、燃油→饵食、火力→膂力', () => {
  const { run, b } = newBattle(1113, { protagonist: 'reimon', passives: ['reionics_fight'] });
  assert.deepEqual(run.labels, { mech: '怪兽', fuel: '饵食', firepower: '膂力' });
  assert.equal(run.mechName, '怪兽');
  assert.equal(b.mech.name, '怪兽');
  assert.equal(run.labels.fuel, '饵食');
});

test('杰克辛多 / 建一凯恩 / 雷蒙的被动已配置', () => {
  const expected = {
    jack_shindo: ['mars_rescue', 'its_free', 'proud_of_life', 'even_if_you_win', 'fire_chaos_stone'],
    kenichi_cain: ['time_running_out', 'brighter_than_sun', 'jujutsu', 'companion_rescue', 'open_eyes'],
    reimon: ['reionics_fight', 'neo_battle_nizer', 'not_for_domination', 'scar_on_heart', 'hundred_monsters'],
  };
  for (const [id, list] of Object.entries(expected)) {
    const p = db.config.protagonists.find((x) => x.id === id);
    assert.deepEqual(p.passives, list, id);
    assert.equal(p.passiveCosts.length, 5, id);
    for (const key of list) assert.ok(db.config.passiveInfo[key], `${id} 缺少被动文案：${key}`);
  }
});

// ---------- 出牌前伤害预览（选敌界面） ----------

test('伤害预览：按当前状态试算普通 / 全暴击，不触发随机追加、不污染战斗', () => {
  const { b } = newBattle(1200, { passives: [] });
  const foe = b.enemies[0];
  foe.hp = 200;
  foe.maxHp = 200;
  foe.def = 0;
  foe.block = 0;
  b.piles.hand = [{ uid: 'pv1', id: 'vulcan', mode: 'vehicle' }];
  b.v.energy = 3;
  b.critChanceOf = () => 50;

  const snapshot = () =>
    JSON.stringify({
      hand: b.piles.hand,
      draw: b.piles.draw,
      discard: b.piles.discard,
      exhaust: b.piles.exhaust,
      energy: b.v.energy,
      hp: b.v.hp,
      block: b.v.block,
      statuses: b.v.statuses,
      enemies: b.enemies,
      rng: b.rng.state,
      runRng: b.run.rng.state,
      fx: b.fx,
      log: b.log,
      cardUid: b.cardUid,
      run: b.run.toJSON(),
    });
  const before = snapshot();

  const pv = b.previewCard(0, foe.uid);
  assert.equal(pv.ok, true);
  assert.equal(pv.cardId, 'vulcan');
  assert.equal(pv.targetUid, foe.uid);
  assert.equal(pv.hasDamage, true);
  assert.equal(pv.critChance, 50);
  assert.equal(pv.normal.total, 18, '6×3，全中');
  assert.equal(pv.normal.hpLoss, 18);
  assert.equal(pv.normal.blocked, 0);
  assert.equal(pv.normal.lethal, false);
  assert.deepEqual(pv.normal.hits.map((h) => h.amount), [6, 6, 6]);
  assert.deepEqual(pv.hitChances.map((c) => Math.round(c * 100)), [100, 70, 40], '机体多段攻击逐段提示命中率');
  assert.equal(pv.crit.total, 36, '全暴击 12×3');
  assert.equal(pv.normal.lethal, false);
  assert.equal(snapshot(), before, '预览不能改动原战斗 / 牌堆 / RNG / 单局状态');
});

test('伤害预览：计入防御、易伤、护盾、克制词条与击杀判断', () => {
  const { b } = newBattle(1201, { passives: [] });
  const foe = b.enemies[0];
  foe.hp = 12;
  foe.maxHp = 12;
  foe.def = 4; // 减伤 24%
  foe.block = 6;
  // 别直接 push：敌人实例的 tags 与模板共用数组，会污染后续用例
  foe.tags = [...foe.tags, '机械']; // 受到攻击 -2
  foe.statuses.vulnerable = 1; // 受伤 ×1.5
  b.run.vehicleUp.firepower = 2;
  b.v.statuses.energy = 1;
  b.piles.hand = [{ uid: 'pv2', id: 'laser', mode: 'vehicle' }];
  b.v.energy = 3;
  b.critChanceOf = () => 60;

  const pv = b.previewCard(0, foe.uid);
  // 7 ×1.2 = 8；+能源 1 = 9；防御 24% → round(6.84)=7；易伤 ×1.5 → 10；机械 -2 → 8
  assert.equal(pv.normal.total, 8, '护盾与减伤后的伤害');
  assert.equal(pv.normal.blocked, 6, '护盾吸收 6');
  assert.equal(pv.normal.hpLoss, 2);
  assert.equal(pv.normal.lethal, false);
  // 暴击先于护盾、机械减伤在最后：10×2=20；机械 -2 → 18；护盾吸收 6，耐久 -12 → 击杀 12 血目标
  assert.equal(pv.crit.total, 18);
  assert.equal(pv.crit.hpLoss, 12);
  assert.equal(pv.crit.lethal, true, '暴击击杀 12 血目标');
  // 目标多 1 血时，暴击打不死
  foe.hp = 13;
  const pv2 = b.previewCard(0, foe.uid);
  assert.equal(pv2.normal.lethal, false);
  assert.equal(pv2.crit.lethal, false, '暴击后还剩 1 血');
  assert.equal(foe.hp, 13, '预览不改变目标耐久');
});

test('伤害预览：标出已生效的被动加成与目标防御', () => {
  const { b } = newBattle(1203, { passives: ['ancient_gene'] });
  const foe = b.enemies[0];
  b.piles.hand = [{ uid: 'pv3', id: 'vulcan', mode: 'vehicle' }];
  b.v.energy = 3;
  b.v.statuses = {};
  b.critChanceOf = () => 0;
  const pv = b.previewCard(0, foe.uid);
  assert.equal(pv.targetDef, foe.def);
  assert.equal(pv.targetDefPct, Math.round(foe.def * 6));
  assert.ok(pv.normal.hits.every((h) => h.sources.includes('超古代基因')), '预演结果保留加成来源');
  assert.equal(pv.normal.hits[0].amount, 6, '6 + 2 后被 24% 防御减伤到 6');
});

test('伤害提示：超古代基因的减伤记入来源', () => {
  const { b } = newBattle(1204, { passives: ['ancient_gene'] });
  const foe = b.enemies[0];
  b.v.hp = b.v.maxHp;
  b.rng.next = () => 0.99;
  foe.move = { ...db.enemies.get(foe.tid).moves.find((m) => m.id === 'lava') };
  b.fx = [];
  b.takeFx();
  b.enemyAct(foe);
  const hit = b.fx.find((f) => f.kind === 'damage' && f.target === b.v.uid);
  assert.ok(hit, '应产生一次伤害事件');
  assert.equal(hit.amount, 6, '熔岩射线 8 - 2');
  assert.ok(hit.sources.includes('超古代基因'), '减伤被动应显示在飘字来源里');
});

test('伤害预览与真实结算一致：多段攻击的护盾吸收与暴击', () => {
  const setup = () => {
    const { b } = newBattle(1202, { passives: [] });
    const foe = b.enemies[0];
    foe.hp = 300;
    foe.maxHp = 300;
    foe.def = 3;
    foe.block = 7;
    foe.statuses.vulnerable = 1;
    b.run.vehicleUp.firepower = 2;
    b.v.statuses.firepower = 2;
    b.piles.hand = [{ uid: 'real', id: 'vulcan', mode: 'vehicle' }];
    b.v.energy = 3;
    return { b, foe };
  };
  const { b: pvBattle, foe: pvFoe } = setup();
  pvBattle.critChanceOf = () => 30;
  const pv = pvBattle.previewCard(0, pvFoe.uid);

  const { b: hitBattle, foe: hitFoe } = setup();
  hitBattle.critChanceOf = () => 0;
  hitBattle.rng.next = () => 0.9999;
  hitBattle.hitChance = () => 1;
  const before = { hp: hitFoe.hp, block: hitFoe.block };
  assert.ok(hitBattle.playCard(0, hitFoe.uid).ok);
  const realNormal = before.hp - hitFoe.hp + (before.block - hitFoe.block);
  assert.equal(pv.normal.total, realNormal, '不暴击全中与真实结算一致');

  const { b: critBattle, foe: critFoe } = setup();
  critBattle.critChanceOf = () => 100;
  critBattle.rng.next = () => 0.9999;
  critBattle.hitChance = () => 1;
  const beforeCrit = { hp: critFoe.hp, block: critFoe.block };
  assert.ok(critBattle.playCard(0, critFoe.uid).ok);
  const realCrit = beforeCrit.hp - critFoe.hp + (beforeCrit.block - critFoe.block);
  assert.equal(pv.crit.total, realCrit, '全暴击全中与真实结算一致');
});

test('伤害预览：随机触发的协战追加不计入，必定触发的追击会预演', () => {
  // 斯特加摩托车 20% 追加 2 点：预览按不触发计算
  const { b: stega } = newBattle(1203, { passives: [], bonds: ['rena', 'shinjoh'] });
  assert.ok(stega.run.bondCount() > 1);
  const sFoe = stega.enemies[0];
  sFoe.hp = 200;
  sFoe.def = 0;
  sFoe.block = 0;
  stega.piles.hand = [{ uid: 'st', id: 'laser', mode: 'vehicle' }];
  stega.v.energy = 3;
  assert.equal(stega.previewCard(0, sFoe.uid).normal.total, 7, '不把概率追加算进预计伤害');

  // 初代·斯派修姆：能源 > 3 时必定追击千兆斯派修姆
  const { b } = newBattle(1204, { passives: [] });
  b.transform();
  b.takeFx();
  b.critChanceOf = () => 0;
  const foe = b.enemies[0];
  foe.hp = 300;
  foe.def = 0;
  foe.block = 0;
  b.tiga.energy = 8;
  b.tiga.statuses.energy = 4;
  b.piles.hand = [{ uid: 'sp', id: 'u_specium', mode: 'tiga' }];
  const pv = b.previewCard(0, foe.uid);
  // 斯派修姆 25 + 能源 4 + 复合型 1 = 30；追击千兆斯派修姆 25 + 能源×3 = 37 + 复合型 1 = 38
  assert.equal(pv.normal.total, 68, '普通 + 必定追击');
  assert.equal(pv.normal.hits.length, 2);
  assert.equal(b.tiga.statuses.energy, 4, '预览不会消耗能源');

  // 真实打出后对比
  b.rng.next = () => 0.9999;
  const hpBefore = foe.hp;
  b.playCard(0, foe.uid);
  assert.equal(hpBefore - foe.hp, 68, '真实结算与预览一致');
  assert.equal(b.tiga.statuses.energy, undefined, '真实打出后能源被千兆斯派修姆消耗');
});

test('伤害预览：群体 + 单体效果分别显示，纯状态卡显示无直接伤害', () => {
  const { b } = newBattle(1205, { passives: [], encounter: enc('e1_gorzan_melba') });
  for (const e of b.enemies) {
    e.hp = 100;
    e.maxHp = 100;
    e.def = 0;
    e.block = 0;
  }
  const [first, second] = b.enemies;
  b.piles.hand = [{ uid: 'fan', id: 'hurricane_fan', mode: 'vehicle' }];
  b.v.energy = 3;
  assert.equal(b.previewCard(0, first.uid).normal.total, 14, '全体 8 + 单体 6');
  assert.equal(b.previewCard(0, second.uid).normal.total, 14, '两个目标都吃到全体 + 各自单体');
  assert.equal(first.hp, 100);
  assert.equal(second.hp, 100);

  b.piles.hand = [{ uid: 'anesthetic', id: 'heavy_anesthetic', mode: 'vehicle' }];
  b.v.energy = 3;
  const stun = b.previewCard(0, first.uid);
  assert.equal(stun.ok, true);
  assert.equal(stun.hasDamage, false);
  assert.equal(stun.normal.total, 0);
  assert.equal(first.statuses.stun, undefined, '纯状态卡预览不会施加状态');

  const noTarget = b.previewCard(0, 'missing');
  assert.equal(noTarget.ok, false);
});

test('大空大地：已开放四机、XIO 形态、卡牌与羁绊', () => {
  const p = db.config.protagonists.find((x) => x.id === 'daichi');
  assert.equal(p.locked, false);
  assert.deepEqual(p.mechs, ['xio_alpha', 'xio_beta', 'xio_gamma', 'xio_ultimate']);
  assert.deepEqual(
    p.mechs.map((id) => db.config.mechs.find((m) => m.id === id)?.name),
    ['XIO火枪手', '空战马斯凯迪', '宇宙玛斯凯迪号', '陆上玛斯凯迪号'],
    'XIO 四机名称'
  );
  assert.equal(p.ultra, 'x');
  assert.equal(p.passiveCosts.length, 5);
  assert.equal(p.unlockCost, 600);
  for (const key of p.passives) {
    assert.ok(db.config.passiveInfo[key]?.desc);
    assert.ok(!db.config.passiveInfo[key].desc.includes('效果制作中'));
  }
  const meta = emptyMeta();
  awardLight(meta, 600);
  const unlocked = unlockProtagonist(meta, db, 'daichi');
  assert.equal(unlocked.ok, true);
  assert.equal(meta.light, 0);
  assert.deepEqual(meta.protagonists.daichi, {
    unlocked: true,
    owned: ['xio_alpha'],
    passives: ['gomora_companion'],
  });
  const { run, b } = newBattle(1120, { protagonist: 'daichi', passives: [], mechId: 'xio_alpha' });
  assert.equal(run.ultra.name, '艾克斯奥特曼');
  assert.equal(run.mech.id, 'xio_alpha');
  assert.equal(run.bondPool.length, 6, '原有 3 条 + 格尔曼 / 小百合 / 琉依 3 条');
  assert.ok(run.bondPool.every((x) => x.protagonist === 'daichi'));
  assert.equal(b.assist.startStatuses[0].status, 'power_draw');
  assert.equal(b.v.statuses.power_draw, 1, 'XIO 数据链在首回合抽牌前生效');
  assert.equal(b.piles.hand.length, 6, '基础 5 抽 + 1 层战术分析');
  assert.equal(db.config.x.decks.x_beta.length, 9);
  assert.ok(db.cards.has('x_switch_beta'));
  assert.ok(db.cards.has('x_zero_burst'));
});

test('大空大地·朝夕相处的哥莫拉：战斗 / 变身护盾强化，物理 +2', () => {
  const { b } = newBattle(1121, {
    protagonist: 'daichi',
    passives: ['gomora_companion'],
    mechId: 'falcon1',
  });
  assert.equal(b.v.statuses.dexterity, 1);
  const plain = { def: 0, tags: [], statuses: {} };
  assert.equal(b.vehicleDamage(10, plain, 'physical'), 12);
  assert.equal(b.vehicleDamage(10, plain, 'light'), 10);
  b.transform();
  assert.equal(b.tiga.statuses.dexterity, 2, '继承机体 1 层，变身开始再 +1');
  let dealt = 0;
  b.dealDamage = (_t, amount) => { dealt = amount; };
  b.tigaAttack(plain, 10, 'physical');
  assert.equal(dealt, 12);
});

test('大空大地·地球并不只属于人类：异常目标每次伤害 +3', () => {
  const withP = newBattle(1122, {
    protagonist: 'daichi',
    passives: ['earth_not_only_humans'],
    mechId: 'falcon1',
  }).b;
  const without = newBattle(1123, { protagonist: 'daichi', passives: [], mechId: 'falcon1' }).b;
  const debuffed = { def: 0, tags: [], statuses: { weak: 1 } };
  const clean = { def: 0, tags: [], statuses: {} };
  assert.equal(withP.vehicleDamage(10, debuffed, 'firepower') - without.vehicleDamage(10, debuffed, 'firepower'), 3);
  assert.equal(withP.vehicleDamage(10, clean, 'firepower'), without.vehicleDamage(10, clean, 'firepower'));
  withP.transform();
  without.transform();
  let withDamage = 0;
  let withoutDamage = 0;
  withP.dealDamage = (_t, amount) => { withDamage = amount; };
  without.dealDamage = (_t, amount) => { withoutDamage = amount; };
  withP.tigaAttack(debuffed, 10, 'light');
  without.tigaAttack(debuffed, 10, 'light');
  assert.equal(withDamage - withoutDamage, 3);
});

test('大空大地·你与我的名字：每个玩家回合首次施加异常获得 1 层战术分析', () => {
  const { b } = newBattle(1124, {
    protagonist: 'daichi',
    passives: ['your_name_and_mine'],
    mechId: 'falcon1',
  });
  const enemy = b.enemies[0];
  b.addStatus(enemy, 'vulnerable', 1);
  assert.equal(b.v.statuses.power_draw, 1);
  b.addStatus(enemy, 'weak', 1);
  assert.equal(b.v.statuses.power_draw, 1, '同回合第二次异常不重复触发');
  b.addStatus(enemy, 'strength', 1);
  assert.equal(b.v.statuses.power_draw, 1, '给敌人的增益不算异常');
  b.beginPlayerTurn();
  b.addStatus(enemy, 'weak', 1);
  assert.equal(b.v.statuses.power_draw, 2, '下一回合首次异常再次触发');
});

test('大空大地·最棒的融合：每次切换形态获得 8 护盾与 1 层能源', () => {
  const { b } = newBattle(1125, {
    protagonist: 'daichi',
    passives: ['best_fusion'],
    mechId: 'falcon1',
  });
  b.transform();
  const blockBefore = b.tiga.block;
  const energyBefore = b.tiga.statuses.energy || 0;
  assert.equal(b.canSwitchTo('x_beta'), true);
  assert.equal(b.switchForm('x_beta'), true);
  assert.equal(b.tiga.form, 'x_beta');
  assert.equal(b.tiga.block, blockBefore + 8);
  assert.equal(b.tiga.statuses.energy, energyBefore + 1);
});

test('大空大地·连接天地的光：3 层战术分析时每回合光明与能源', () => {
  const { b } = newBattle(1126, {
    protagonist: 'daichi',
    passives: ['light_connecting_sky_and_earth'],
    mechId: 'falcon1',
  });
  b.transform();
  b.tiga.statuses.power_draw = 3;
  const energyBefore = b.tiga.statuses.energy || 0;
  b.beginPlayerTurn();
  assert.equal(b.tiga.statuses.light, 1);
  assert.equal(b.tiga.statuses.energy, energyBefore + 1);
});

test('大空大地·XIO 专属卡与切换牌可以正常使用', () => {
  const { run, b } = newBattle(1127, {
    protagonist: 'daichi',
    passives: [],
  });
  assert.ok(run.deck.some((c) => c.id === 'xio_scan'), 'XIO 机体卡组包含大空的专属卡');
  b.transform();
  b.tiga.energy = 9;
  b.piles.hand = [{ uid: 'xsw', id: 'x_switch_beta', mode: 'tiga' }];
  const res = b.playCard(0);
  assert.equal(res.ok, true);
  assert.equal(b.tiga.form, 'x_beta');
  assert.ok(b.piles.exhaust.some((c) => c.uid === 'xsw'), '切换牌消耗后不进新形态牌池');
  assert.ok(!b.piles.tigaDiscard.some((c) => c.uid === 'xsw'));
});
test('红凯 / 朝仓陆 / 伊栗贺令人：15 条被动文案与解锁配置已入库', () => {
  const expected = {
    hong_kai: ['second_rate_justice', 'holding_your_hand', 'exorcism_harmonica', 'only_eternal_is_love', 'lend_me_your_power'],
    asakura_riku: ['test_tube_hero', 'cant_just_stand_by', 'dong_shine', 'fate_is_mine', 'dont_use_my_father'],
    izuka_reito: ['busy_worker', 'two_ten_thousand_years', 'family_not_weakness', 'no_limits', 'but_i_still_go'],
  };
  for (const [id, list] of Object.entries(expected)) {
    const p = db.config.protagonists.find((x) => x.id === id);
    assert.equal(p.locked, true, `${id} 仍保持内容制作中`);
    assert.deepEqual(p.passives, list);
    assert.equal(p.passiveCosts.length, 5);
    for (const key of list) {
      assert.ok(db.config.passiveInfo[key]?.desc, `${id} 缺少被动文案：${key}`);
      assert.ok(!db.config.passiveInfo[key].desc.includes('效果制作中'), key);
    }
  }
});

test('红凯·二流的正义：敌人耐久百分比高于自身时每次伤害 +3', () => {
  const withP = newBattle(1130, { protagonist: 'hong_kai', passives: ['second_rate_justice'], mechId: 'falcon1' }).b;
  const without = newBattle(1131, { protagonist: 'hong_kai', passives: [], mechId: 'falcon1' }).b;
  withP.v.hp = 70;
  without.v.hp = 70;
  const foe = { hp: 60, maxHp: 100, def: 0, tags: [], statuses: {} };
  assert.equal(withP.vehicleDamage(10, foe, 'physical'), 13);
  assert.equal(without.vehicleDamage(10, foe, 'physical'), 10);
  foe.hp = 40;
  assert.equal(withP.vehicleDamage(10, foe, 'physical'), 10, '敌人耐久百分比不高于自身时不再加伤');
});

test('红凯·我在握着你的手：每场战斗首次跌破 30% 时获得 15 护盾', () => {
  const { b } = newBattle(1132, {
    protagonist: 'hong_kai',
    passives: ['holding_your_hand'],
    mechId: 'falcon1',
  });
  const foe = b.enemies[0];
  b.v.hp = 60;
  b.v.block = 0;
  b.dealDamage(b.v, 5, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.hp, 55);
  assert.equal(b.v.block || 0, 0, '尚未跌破 30% 不触发');
  b.dealDamage(b.v, 16, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.hp, 39);
  assert.equal(b.v.block, 15);
  assert.equal(b.holdingHandUsed, true);
  b.v.block = 0;
  b.v.hp = 40;
  b.dealDamage(b.v, 10, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.block || 0, 0, '每场战斗只触发一次');
});

test('红凯·驱邪的口琴：每回合首次获得异常时令全体敌人干扰', () => {
  const { b } = newBattle(1133, {
    protagonist: 'hong_kai',
    passives: ['exorcism_harmonica'],
    mechId: 'falcon1',
    encounter: enc('e1_gorzan_melba'),
  });
  b.addStatus(b.v, 'poison', 1);
  assert.deepEqual(b.enemies.map((e) => e.statuses.weak), [1, 1]);
  b.addStatus(b.v, 'vulnerable', 1);
  assert.deepEqual(b.enemies.map((e) => e.statuses.weak), [1, 1], '同回合第二次异常不重复触发');
  b.beginPlayerTurn();
  b.addStatus(b.v, 'weak', 1);
  assert.deepEqual(b.enemies.map((e) => e.statuses.weak), [2, 2], '下一回合首次异常再次触发');
});

test('红凯·宇宙中唯一永恒的东西，那就是爱：羁绊 / 进阶人数提升最大耐久', () => {
  const run = new Run(db, 1, {
    protagonist: 'daigo',
    passives: ['only_eternal_is_love'],
    mechId: 'falcon1',
    bonds: ['rena'],
  });
  assert.equal(run.vehicleMaxHp, Math.floor(140 * 1.02));
  run.addBond('shinjoh');
  assert.equal(run.vehicleMaxHp, Math.floor(140 * 1.04));
  run.budget = 1000;
  assert.ok(run.unlockBondAbility('rena'));
  assert.equal(run.vehicleMaxHp, Math.floor(140 * 1.06));
});

test('红凯·羁绊之力，借我一用：切换形态后的下一张攻击卡获得羁绊加成', () => {
  const { b } = newBattle(1134, {
    protagonist: 'hong_kai',
    passives: ['lend_me_your_power'],
    mechId: 'falcon1',
    setup: (r) => {
      r.bondAbilities = ['dummy_a', 'dummy_b'];
    },
  });
  b.transform();
  assert.equal(b.switchForm('sky'), true);
  assert.equal(b.lendMePowerPending, true);
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.tiga.energy = 9;
  b.rng.next = () => 0.999;
  b.piles.hand = [{ uid: 'lp1', id: 't_freeze_beam', mode: 'tiga' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 90, '8 + 已解锁 2 位羁绊 = 10');
  assert.equal(b.lendMePowerPending, false);
  b.tiga.energy = 9;
  b.piles.hand = [{ uid: 'lp2', id: 't_freeze_beam', mode: 'tiga' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 82, '下一张攻击卡不再带羁绊加成');
});

test('朝仓陆·试管英雄：最大耐久 +10%，基础暴击率 +5%', () => {
  const { run } = newBattle(1135, {
    protagonist: 'asakura_riku',
    passives: ['test_tube_hero'],
    mechId: 'falcon1',
  });
  assert.equal(run.vehicleMaxHp, 154);
  assert.equal(run.vehicleHp, 154);
  assert.equal(run.vehicleCritChance, 10);
  assert.equal(run.critChance, 25);
  assert.equal(run.tigaMaxHp, 308, '奥特曼最大耐久按机体上限换算，同样继承');
});

test('朝仓陆·遇到事情不能坐以待毙：每回合第 3 张攻击卡伤害 +5', () => {
  const { b } = newBattle(1136, {
    protagonist: 'asakura_riku',
    passives: ['cant_just_stand_by'],
    mechId: 'falcon1',
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.piles.hand = [1, 2, 3].map((i) => ({ uid: `atk${i}`, id: 'laser', mode: 'vehicle' }));
  for (let i = 0; i < 3; i++) assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 74);
  assert.equal(b.attackCardsThisTurn, 3);
});

test('朝仓陆·咚shine：每场战斗首次暴击获得 1 回合爆发', () => {
  const { b } = newBattle(1137, {
    protagonist: 'asakura_riku',
    passives: ['dong_shine'],
    mechId: 'falcon1',
    crit: true,
  });
  b.critChanceOf = () => 100;
  b.rng.next = () => 0;
  const foe = { def: 0, tags: [], statuses: {} };
  assert.equal(b.vehicleDamage(10, foe, 'physical'), 20);
  assert.equal(b.v.statuses.burst, 1);
  assert.equal(b.geedFirstCritUsed, true);
  delete b.v.statuses.burst;
  b.vehicleDamage(10, foe, 'physical');
  assert.equal(b.v.statuses.burst, undefined, '同场战斗第二次暴击不重复触发');
});

test('朝仓陆·命运由我自己决定：低耐久暴击与物理增伤', () => {
  const { b } = newBattle(1138, {
    protagonist: 'asakura_riku',
    passives: ['fate_is_mine'],
    mechId: 'falcon1',
    crit: true,
  });
  const baseCrit = b.critChanceOf(b.v);
  b.v.hp = 70;
  assert.equal(b.critChanceOf(b.v), baseCrit);
  b.v.hp = 69;
  assert.equal(b.critChanceOf(b.v), baseCrit + 15);
  b.critChanceOf = () => 0;
  const foe = { def: 0, tags: [], statuses: {} };
  b.v.hp = 35;
  assert.equal(b.vehicleDamage(10, foe, 'physical'), 10);
  b.v.hp = 34;
  assert.equal(b.vehicleDamage(10, foe, 'physical'), 13);
});

test('朝仓陆·我不许任何人再利用我的父亲：机体与奥特曼阶段各保命一次', () => {
  const { b } = newBattle(1139, {
    protagonist: 'asakura_riku',
    passives: ['dont_use_my_father'],
    mechId: 'falcon1',
  });
  const foe = b.enemies[0];
  b.v.hp = 5;
  b.v.block = 0;
  b.dealDamage(b.v, 10, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.hp, 1);
  assert.equal(b.v.block, 30);
  assert.equal(b.v.statuses.strength, 2);
  assert.equal(b.v.statuses.crit_up, undefined);
  assert.equal(b.geedVehicleSaveUsed, true);
  b.v.hp = 5;
  b.v.block = 0;
  b.dealDamage(b.v, 10, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.hp, 0);
  assert.equal(b.pendingTransform, true, '同一阶段第二次归零不再保命');
  b.transform();
  b.tiga.hp = 5;
  b.tiga.block = 0;
  b.tiga.statuses = {};
  b.dealDamage(b.tiga, 10, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.tiga.hp, 1);
  assert.equal(b.tiga.block, 30);
  assert.equal(b.tiga.statuses.strength, 2);
  assert.equal(b.tiga.statuses.crit_up, 30);
  assert.equal(b.geedTigaSaveUsed, true);
});

test('令人·繁忙的社畜：战地维修额外恢复 5% 最大耐久', () => {
  const { run } = newBattle(1140, {
    protagonist: 'izuka_reito',
    passives: ['busy_worker'],
    mechId: 'falcon1',
  });
  assert.equal(run.afterBattleRepair(3), Math.floor(140 * 0.03) + Math.floor(140 * 0.05));
});

test('令人·还早两万年呢：速度 +1，攻击更慢的敌人时伤害 +2', () => {
  const fast = newBattle(1141, {
    protagonist: 'izuka_reito',
    passives: ['two_ten_thousand_years'],
    mechId: 'falcon1',
  });
  const slow = newBattle(1142, { protagonist: 'izuka_reito', passives: [], mechId: 'falcon1' });
  assert.equal(fast.run.speedTotal, slow.run.speedTotal + 1);
  const foe = { def: 0, tags: [], statuses: {}, spd: 0, maxHp: 100, hp: 100 };
  assert.equal(fast.b.vehicleDamage(10, foe, 'physical'), 12);
  assert.equal(slow.b.vehicleDamage(10, foe, 'physical'), 10);
  fast.b.transform();
  assert.equal(fast.b.tiga.speed, 4);
});

test('令人·家人并不是弱点：每位羁绊降低受到的 1 点火力伤害', () => {
  const { b } = newBattle(1143, {
    protagonist: 'izuka_reito',
    passives: ['family_not_weakness'],
    mechId: 'falcon1',
    bonds: ['rena', 'shinjoh'],
  });
  const attacker = { name: '测试敌', tags: [], isPlayer: false };
  b.v.maxHp = 100;
  b.v.hp = 100;
  b.v.block = 0;
  b.dealDamage(b.v, 10, { attack: true, type: 'firepower', attacker });
  assert.equal(b.v.hp, 92);
  b.v.hp = 100;
  b.v.block = 0;
  b.dealDamage(b.v, 10, { attack: true, type: 'light', attacker });
  assert.equal(b.v.hp, 90, '只降低火力伤害');
});

test('令人·我是没有极限的：每回合首次多段攻击卡额外 1 段且正常判定命中', () => {
  const setup = (seed) => {
    const { b } = newBattle(seed, {
      protagonist: 'izuka_reito',
      passives: ['no_limits'],
      mechId: 'falcon1',
    });
    const foe = b.enemies[0];
    Object.assign(foe, { hp: 200, maxHp: 200, def: 0, block: 0, tags: [] });
    b.v.energy = 9;
    b.piles.hand = [{ uid: 'nh1', id: 'vulcan', mode: 'vehicle' }];
    return { b, foe };
  };
  const { b, foe } = setup(1144);
  b.hitChance = () => 1;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 176, '6×4');
  foe.hp = 200;
  b.v.energy = 9;
  b.piles.hand = [{ uid: 'nh2', id: 'vulcan', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 182, '同回合第二张多段卡不再加段');

  const miss = setup(1145);
  miss.b.hitChance = (i) => (i === 3 ? 0 : 1);
  miss.b.playCard(0, miss.foe.uid);
  assert.equal(miss.foe.hp, 182, '第 4 段正常判定命中并可落空');
});

test('令人·但我还是要去：本回合第 6 次实际伤害后对全体敌人额外造成 5 点', () => {
  const { b } = newBattle(1146, {
    protagonist: 'izuka_reito',
    passives: ['but_i_still_go'],
    mechId: 'falcon1',
    encounter: enc('e1_gorzan_melba'),
  });
  const [first, second] = b.enemies;
  for (const e of b.enemies) Object.assign(e, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  for (let i = 0; i < 5; i++) b.dealDamage(first, 1, { attack: true, attacker: b.v, type: 'physical' });
  assert.equal(first.hp, 95);
  assert.equal(second.hp, 100);
  assert.equal(b.damageHitsThisTurn, 5);
  assert.equal(b.stillGoUsedThisTurn, false);
  b.dealDamage(first, 1, { attack: true, attacker: b.v, type: 'physical' });
  assert.equal(first.hp, 89);
  assert.equal(second.hp, 95);
  assert.equal(b.damageHitsThisTurn, 6);
  assert.equal(b.stillGoUsedThisTurn, true);
  b.dealDamage(first, 1, { attack: true, attacker: b.v, type: 'physical' });
  assert.equal(first.hp, 88);
  assert.equal(second.hp, 95, '每回合只触发一次');
  b.beginPlayerTurn();
  assert.equal(b.damageHitsThisTurn, 0);
  assert.equal(b.stillGoUsedThisTurn, false);
});
test('凑活海 & 凑勇海：五条被动文案与解锁配置已入库', () => {
  const p = db.config.protagonists.find((x) => x.id === 'minato_katsumi_ishami');
  assert.equal(p.locked, true, '仍保持内容制作中');
  assert.deepEqual(p.passives, [
    'dye_me_my_colors',
    'ultraman_scorecard',
    'sister_and_witch',
    'because_we_are_ultraman',
    'three_siblings_together',
  ]);
  assert.equal(p.passiveCosts.length, 5);
  for (const key of p.passives) {
    assert.ok(db.config.passiveInfo[key]?.desc, `缺少被动文案：${key}`);
    assert.ok(!db.config.passiveInfo[key].desc.includes('效果制作中'), key);
  }
});

test('凑家兄弟·染上我的本色吧：物理与光线伤害各 +2', () => {
  const withP = newBattle(1147, {
    protagonist: 'minato_katsumi_ishami',
    passives: ['dye_me_my_colors'],
    mechId: 'falcon1',
  }).b;
  const without = newBattle(1148, {
    protagonist: 'minato_katsumi_ishami',
    passives: [],
    mechId: 'falcon1',
  }).b;
  const foe = { def: 0, tags: [], statuses: {} };
  assert.equal(withP.vehicleDamage(10, foe, 'physical'), 12);
  assert.equal(withP.vehicleDamage(10, foe, 'light'), 12);
  assert.equal(withP.vehicleDamage(10, foe, 'firepower'), 10);
  assert.equal(without.vehicleDamage(10, foe, 'physical'), 10);
  assert.equal(without.vehicleDamage(10, foe, 'light'), 10);
});

test('凑家兄弟·奥特曼的打分表：首次防御卡后的下一张攻击卡追击 5 点', () => {
  const { b } = newBattle(1149, {
    protagonist: 'minato_katsumi_ishami',
    passives: ['ultraman_scorecard'],
    mechId: 'falcon1',
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.piles.hand = [
    { uid: 'sc1', id: 'evade', mode: 'vehicle' },
    { uid: 'sc2', id: 'laser', mode: 'vehicle' },
  ];
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(b.scorecardPending, true);
  assert.equal(foe.hp, 100, '防御卡本身不造成伤害');
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 88, '激光 7 + 追击 5');
  assert.equal(b.scorecardPending, false);
  b.v.energy = 9;
  b.piles.hand = [
    { uid: 'sc3', id: 'evade', mode: 'vehicle' },
    { uid: 'sc4', id: 'laser', mode: 'vehicle' },
  ];
  b.playCard(0, foe.uid);
  assert.equal(b.scorecardPending, false, '同回合第二张防御卡不会重新装填');
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 81);
});

test('凑家兄弟·妹妹与美魔女：回合结束攻防兼备获得力量与能源', () => {
  const { b } = newBattle(1150, {
    protagonist: 'minato_katsumi_ishami',
    passives: ['sister_and_witch'],
    mechId: 'falcon1',
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.enemyPhase = () => {};
  b.v.energy = 9;
  b.piles.hand = [
    { uid: 'sw1', id: 'evade', mode: 'vehicle' },
    { uid: 'sw2', id: 'laser', mode: 'vehicle' },
  ];
  b.playCard(0, foe.uid);
  b.playCard(0, foe.uid);
  b.endTurn();
  assert.equal(b.v.statuses.strength, 1);
  assert.equal(b.v.statuses.energy, 1);
});

test('凑家兄弟·因为我们是奥特曼：每回合首次形态切换 5 护盾并抽 1 张', () => {
  const { b } = newBattle(1151, {
    protagonist: 'minato_katsumi_ishami',
    passives: ['because_we_are_ultraman'],
    mechId: 'falcon1',
  });
  b.transform();
  const handBefore = b.piles.hand.length;
  const blockBefore = b.tiga.block;
  assert.equal(b.switchForm('sky'), true);
  assert.equal(b.tiga.block, blockBefore + 5);
  assert.equal(b.piles.hand.length, handBefore + 1);
  assert.equal(b.formSwitchBenefitUsedThisTurn, true);
  const blockAfter = b.tiga.block;
  assert.equal(b.switchForm('multi'), true);
  assert.equal(b.tiga.block, blockAfter, '同回合第二次切换不再触发');
  assert.equal(b.piles.hand.length, handBefore);
});

test('凑家兄弟·三兄妹同心协力：首次连续攻防切换恢复能量并获得力量 / 能源', () => {
  const { b } = newBattle(1152, {
    protagonist: 'minato_katsumi_ishami',
    passives: ['three_siblings_together'],
    mechId: 'falcon1',
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.piles.hand = [
    { uid: 'ts1', id: 'evade', mode: 'vehicle' },
    { uid: 'ts2', id: 'laser', mode: 'vehicle' },
  ];
  b.playCard(0, foe.uid);
  assert.equal(b.lastCardCategory, 'defense');
  b.playCard(0, foe.uid);
  assert.equal(b.lastCardCategory, 'attack');
  assert.equal(b.v.energy, 8, '9 - 2 + 1');
  assert.equal(b.v.statuses.strength, 2);
  assert.equal(b.v.statuses.energy, 2);
  assert.equal(b.siblingsTogetherUsedThisTurn, true);
  b.v.energy = 9;
  b.piles.hand = [
    { uid: 'ts3', id: 'evade', mode: 'vehicle' },
    { uid: 'ts4', id: 'laser', mode: 'vehicle' },
  ];
  b.playCard(0, foe.uid);
  b.playCard(0, foe.uid);
  assert.equal(b.v.energy, 7, '同回合第二组攻防不再触发');
  assert.equal(b.v.statuses.strength, 2);

  const reverse = newBattle(1153, {
    protagonist: 'minato_katsumi_ishami',
    passives: ['three_siblings_together'],
    mechId: 'falcon1',
  }).b;
  const foe2 = reverse.enemies[0];
  Object.assign(foe2, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  reverse.v.energy = 9;
  reverse.piles.hand = [
    { uid: 'tr1', id: 'laser', mode: 'vehicle' },
    { uid: 'tr2', id: 'evade', mode: 'vehicle' },
  ];
  reverse.playCard(0, foe2.uid);
  reverse.playCard(0, foe2.uid);
  assert.equal(reverse.siblingsTogetherUsedThisTurn, true, '防御卡接攻击卡也能触发');
});
test('工藤优幸：五条被动文案与解锁配置已入库', () => {
  const p = db.config.protagonists.find((x) => x.id === 'kudo_yuki');
  assert.equal(p.locked, true, '仍保持内容制作中');
  assert.deepEqual(p.passives, [
    'three_person_squad',
    'sage_of_strength',
    'overlord_of_wind',
    'hero_of_light',
    'four_person_squad',
  ]);
  assert.equal(p.passiveCosts.length, 5);
  for (const key of p.passives) {
    assert.ok(db.config.passiveInfo[key]?.desc, `缺少被动文案：${key}`);
    assert.ok(!db.config.passiveInfo[key].desc.includes('效果制作中'), key);
  }
});

test('工藤优幸·三人小队：战斗开始获得力量、能源、炮火各 2 层', () => {
  const { b } = newBattle(1154, {
    protagonist: 'kudo_yuki',
    passives: ['three_person_squad'],
    mechId: 'falcon1',
  });
  assert.equal(b.v.statuses.strength, 2);
  assert.equal(b.v.statuses.energy, 2);
  assert.equal(b.v.statuses.firepower, 2);
  b.transform();
  assert.equal(b.tiga.statuses.strength, 2, '变身继承开场状态');
  assert.equal(b.tiga.statuses.energy, 2);
  assert.equal(b.tiga.statuses.firepower, 2);
});

test('工藤优幸·力之贤者 / 光之勇者：使用对应攻击卡后获得力量 / 能源', () => {
  const physical = newBattle(1155, {
    protagonist: 'kudo_yuki',
    passives: ['sage_of_strength'],
    mechId: 'falcon1',
  }).b;
  const foe = physical.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  physical.v.energy = 9;
  physical.piles.hand = [{ uid: 'sage', id: 'ap_round', mode: 'vehicle' }];
  physical.playCard(0, foe.uid);
  assert.equal(physical.v.statuses.strength, 1);

  const light = newBattle(1156, {
    protagonist: 'kudo_yuki',
    passives: ['hero_of_light'],
    mechId: 'falcon1',
  }).b;
  const foe2 = light.enemies[0];
  Object.assign(foe2, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  light.v.energy = 9;
  light.piles.hand = [{ uid: 'light', id: 'laser', mode: 'vehicle' }];
  light.playCard(0, foe2.uid);
  assert.equal(light.v.statuses.energy, 1);
});

test('工藤优幸·风之霸者：火力攻击加炮火，首次多段攻击加加速', () => {
  const { b } = newBattle(1157, {
    protagonist: 'kudo_yuki',
    passives: ['overlord_of_wind'],
    mechId: 'falcon1',
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.hitChance = () => 1;
  b.v.energy = 9;
  b.piles.hand = [
    { uid: 'wind1', id: 'vulcan', mode: 'vehicle' },
    { uid: 'wind2', id: 'vulcan', mode: 'vehicle' },
  ];
  b.playCard(0, foe.uid);
  assert.equal(b.v.statuses.firepower, 1);
  assert.equal(b.v.statuses.haste, 1);
  assert.equal(b.hasteGrantedThisTurn, true);
  assert.equal(b.playerSpeed(), 1, '加速使机体有效速度 +1');
  b.v.energy = 9;
  b.playCard(0, foe.uid);
  assert.equal(b.v.statuses.firepower, 2, '每张火力攻击卡都加炮火');
  assert.equal(b.v.statuses.haste, 1, '每回合首次多段攻击才加加速');
});

test('工藤优幸·我们是四人小队：三状态齐备时回合开始获得光明与额外能量', () => {
  const { b } = newBattle(1158, {
    protagonist: 'kudo_yuki',
    passives: ['four_person_squad'],
    mechId: 'falcon1',
  });
  b.v.statuses = { strength: 1, energy: 1, firepower: 1 };
  b.v.energy = 0;
  b.beginPlayerTurn();
  assert.equal(b.v.energy, b.v.energyMax + 1);
  assert.equal(b.v.statuses.light, 1);
  assert.equal(b.v.statuses.strength, 1);
  assert.equal(b.v.statuses.energy, 1);
  assert.equal(b.v.statuses.firepower, 1);

  const missing = newBattle(1159, {
    protagonist: 'kudo_yuki',
    passives: ['four_person_squad'],
    mechId: 'falcon1',
  }).b;
  missing.v.statuses = { strength: 1, energy: 1, firepower: 0 };
  missing.v.energy = 0;
  missing.beginPlayerTurn();
  assert.equal(missing.v.energy, missing.v.energyMax);
  assert.equal(missing.v.statuses.light, undefined);

  const three = newBattle(1160, {
    protagonist: 'kudo_yuki',
    passives: ['four_person_squad'],
    mechId: 'falcon1',
  }).b;
  three.transform();
  three.tiga.statuses = { strength: 1, energy: 1, firepower: 1 };
  three.tiga.energy = 0;
  const max = three.tiga.energyMax;
  three.beginPlayerTurn();
  assert.equal(three.tiga.energy, max + 1, '奥特曼形态同样触发');
  assert.equal(three.tiga.statuses.light, 1);
});
test('夏川遥辉：五条被动文案与解锁配置已入库', () => {
  const p = db.config.protagonists.find((x) => x.id === 'natsukawa_haruki');
  assert.equal(p.locked, true, '仍保持内容制作中');
  assert.deepEqual(p.passives, [
    'secret_karate',
    'captain_training',
    'warriors_fighting_style',
    'needle_of_universe',
    'last_hero',
  ]);
  assert.equal(p.passiveCosts.length, 5);
  for (const key of p.passives) {
    assert.ok(db.config.passiveInfo[key]?.desc, `缺少被动文案：${key}`);
    assert.ok(!db.config.passiveInfo[key].desc.includes('效果制作中'), key);
  }
});

test('夏川遥辉·秘传的空手道：物理伤害 +3', () => {
  const withP = newBattle(1161, {
    protagonist: 'natsukawa_haruki',
    passives: ['secret_karate'],
    mechId: 'falcon1',
  }).b;
  const without = newBattle(1162, {
    protagonist: 'natsukawa_haruki',
    passives: [],
    mechId: 'falcon1',
  }).b;
  const foe = { def: 0, tags: [], statuses: {} };
  assert.equal(withP.vehicleDamage(10, foe, 'physical'), 13);
  assert.equal(without.vehicleDamage(10, foe, 'physical'), 10);
  assert.equal(withP.vehicleDamage(10, foe, 'light'), 10, '只加物理');
});

test('夏川遥辉·队长的特训：人间体强化费用降低 20%', () => {
  const { run } = newBattle(1163, {
    protagonist: 'natsukawa_haruki',
    passives: ['captain_training'],
    mechId: 'falcon1',
  });
  assert.equal(run.upgradeCost('human', 'physique'), Math.floor(db.config.human.costs[0] * 0.8));
  assert.equal(run.upgradeCost('vehicle', 'fuel'), db.config.vehicle.costs[0], '不影响机体强化');
});

test('夏川遥辉·战士的战斗方法：首次光线攻击命中给目标 2 层装甲破损', () => {
  const { b } = newBattle(1164, {
    protagonist: 'natsukawa_haruki',
    passives: ['warriors_fighting_style'],
    mechId: 'falcon1',
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.piles.hand = [{ uid: 'wfl1', id: 'laser', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.statuses.vulnerable, 2);
  assert.equal(b.warriorFirstLightHitUsed, true);
  delete foe.statuses.vulnerable;
  b.v.energy = 9;
  b.piles.hand = [{ uid: 'wfl2', id: 'laser', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.statuses.vulnerable, undefined, '每场战斗只触发一次');
});

test('夏川遥辉·宇宙的针：开场 4 层锐视，暴击每回合最多获得 3 层力量', () => {
  const { b } = newBattle(1165, {
    protagonist: 'natsukawa_haruki',
    passives: ['needle_of_universe'],
    mechId: 'falcon1',
  });
  assert.equal(b.v.statuses.keen_sight, 4);
  b.critChanceOf = () => 100;
  b.rng.next = () => 0;
  const foe = { def: 0, tags: [], statuses: {} };
  for (let i = 0; i < 4; i++) b.vehicleDamage(10, foe, 'physical');
  assert.equal(b.v.statuses.strength, 3);
  assert.equal(b.needleCritStrengthCount, 3);
  b.beginPlayerTurn();
  assert.equal(b.needleCritStrengthCount, 0);
  b.vehicleDamage(10, foe, 'physical');
  assert.equal(b.v.statuses.strength, 4, '下一回合重新计数');
});

test('夏川遥辉·最后的勇者：变身时按三项强化总等级每满 3 级发奖励', () => {
  const { b } = newBattle(1166, {
    protagonist: 'natsukawa_haruki',
    passives: ['last_hero'],
    mechId: 'falcon1',
    setup: (run) => {
      run.humanUp.physique = 1;
      run.humanUp.control = 2;
      run.humanUp.aim = 3;
    },
  });
  assert.equal(b.v.statuses.strength, undefined);
  b.transform();
  assert.equal(b.tiga.statuses.strength, 2);
  assert.equal(b.tiga.statuses.energy, 2);
  assert.equal(b.tiga.block, 10);
});
test('真中剑悟：五条被动文案与解锁配置已入库', () => {
  const p = db.config.protagonists.find((x) => x.id === 'manaka_kengo');
  assert.equal(p.locked, true, '仍保持内容制作中');
  assert.deepEqual(p.passives, [
    'smile_smile',
    'you_are_light',
    'still_human',
    'true_ultraman',
    'smiling_flower',
  ]);
  assert.equal(p.passiveCosts.length, 5);
  for (const key of p.passives) {
    assert.ok(db.config.passiveInfo[key]?.desc, `缺少被动文案：${key}`);
    assert.ok(!db.config.passiveInfo[key].desc.includes('效果制作中'), key);
  }
});

test('真中剑悟·微笑吧微笑吧：战斗结束耐力低于 40% 额外恢复 3%', () => {
  const { run } = newBattle(1167, {
    protagonist: 'manaka_kengo',
    passives: ['smile_smile'],
    mechId: 'falcon1',
  });
  const base = Math.max(1, Math.floor(run.vehicleMaxHp * 0.03));
  run.vehicleHp = Math.floor(run.vehicleMaxHp * 0.39);
  assert.equal(run.afterBattleRepair(3), base * 2, '基础 3% + 额外 3%');
  run.vehicleHp = Math.floor(run.vehicleMaxHp * 0.4);
  assert.equal(run.afterBattleRepair(3), base, '恰好 40% 不触发');
});

test('真中剑悟·剑悟，你是光：光线伤害 +3', () => {
  const withP = newBattle(1168, {
    protagonist: 'manaka_kengo',
    passives: ['you_are_light'],
    mechId: 'falcon1',
  }).b;
  const without = newBattle(1169, {
    protagonist: 'manaka_kengo',
    passives: [],
    mechId: 'falcon1',
  }).b;
  const foe = { def: 0, tags: [], statuses: {} };
  assert.equal(withP.vehicleDamage(10, foe, 'light'), 13);
  assert.equal(without.vehicleDamage(10, foe, 'light'), 10);
  assert.equal(withP.vehicleDamage(10, foe, 'physical'), 10, '只加光线');
});

test('真中剑悟·也是人类：具有不良状态时回合开始额外获得 1 点能量', () => {
  const { b } = newBattle(1170, {
    protagonist: 'manaka_kengo',
    passives: ['still_human'],
    mechId: 'falcon1',
  });
  b.v.statuses = { weak: 1 };
  b.v.energy = 0;
  b.beginPlayerTurn();
  assert.equal(b.v.energy, b.v.energyMax + 1);

  const tiga = newBattle(1171, {
    protagonist: 'manaka_kengo',
    passives: ['still_human'],
    mechId: 'falcon1',
  }).b;
  tiga.transform();
  tiga.tiga.statuses = { weak: 1 };
  tiga.tiga.energy = 0;
  const max = tiga.tiga.energyMax;
  tiga.beginPlayerTurn();
  assert.equal(tiga.tiga.energy, max + 1, '奥特曼形态同样触发');
});

test('真中剑悟·真的特利迦奥特曼：被敌人击破护盾时获得 1 回合光明', () => {
  const { b } = newBattle(1172, {
    protagonist: 'manaka_kengo',
    passives: ['true_ultraman'],
    mechId: 'falcon1',
  });
  const foe = b.enemies[0];
  b.v.statuses = {};
  b.v.block = 5;
  b.dealDamage(b.v, 10, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.statuses.light, 1);
  b.v.block = 5;
  b.dealDamage(b.v, 10, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.statuses.light, 2, '每次被击破都会触发');
  b.v.block = 20;
  b.dealDamage(b.v, 10, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.block, 10);
  assert.equal(b.v.statuses.light, 2, '未击破护盾不触发');
});

test('真中剑悟·带来笑容的花：同时有增益与减益时解除一种并给爆发，每战最多 2 次', () => {
  const { b } = newBattle(1173, {
    protagonist: 'manaka_kengo',
    passives: ['smiling_flower'],
    mechId: 'falcon1',
  });
  b.v.statuses = { strength: 1, weak: 1 };
  b.beginPlayerTurn();
  assert.equal(b.v.statuses.weak, undefined);
  assert.equal(b.v.statuses.burst, 1);
  assert.equal(b.smilingFlowerCount, 1);
  b.v.statuses = { strength: 1, weak: 1 };
  b.beginPlayerTurn();
  assert.equal(b.v.statuses.weak, undefined);
  assert.equal(b.smilingFlowerCount, 2);
  b.v.statuses = { strength: 1, weak: 1 };
  b.beginPlayerTurn();
  assert.equal(b.smilingFlowerCount, 2);
  assert.equal(b.v.statuses.weak, 1, '每战已达到 2 次上限');
  assert.equal(b.v.statuses.burst, undefined);

  const noBuff = newBattle(1174, {
    protagonist: 'manaka_kengo',
    passives: ['smiling_flower'],
    mechId: 'falcon1',
  }).b;
  noBuff.v.statuses = { weak: 1 };
  noBuff.beginPlayerTurn();
  assert.equal(noBuff.smilingFlowerCount, 0);
  assert.equal(noBuff.v.statuses.weak, 1);

  const both = newBattle(1175, {
    protagonist: 'manaka_kengo',
    passives: ['still_human', 'smiling_flower'],
    mechId: 'falcon1',
  }).b;
  both.v.statuses = { strength: 1, weak: 1 };
  both.v.energy = 0;
  both.beginPlayerTurn();
  assert.equal(both.v.energy, 4, '解减益前仍按当前不良状态结算能量（爆发的新上限不回溯扣已获得的能量）');
  assert.equal(both.v.energyMax, 2, '新获得的爆发让能量上限 -1');
  assert.equal(both.v.statuses.weak, undefined);
  assert.equal(both.v.statuses.burst, 1);
});
test('明日见奏大：五条被动文案与解锁配置已入库', () => {
  const p = db.config.protagonists.find((x) => x.id === 'asumi_kanata');
  assert.equal(p.locked, true, '仍保持内容制作中');
  assert.deepEqual(p.passives, [
    'pancake_hard',
    'brave_warrior',
    'entrusted_redemption',
    'cross_tragedy',
    'shine_shine',
  ]);
  assert.equal(p.passiveCosts.length, 5);
  for (const key of p.passives) {
    assert.ok(db.config.passiveInfo[key]?.desc, `缺少被动文案：${key}`);
    assert.ok(!db.config.passiveInfo[key].desc.includes('效果制作中'), key);
  }
});

test('明日见奏大·比宇宙煎饼还硬：战地维修额外获得 50 经费', () => {
  const mk = (passives) =>
    newBattle(1176, {
      protagonist: 'asumi_kanata',
      passives,
      mechId: 'falcon1',
    }).b.run;
  const node = { type: 'battle' };
  const plain = mk([]).rewardFor(node).budget;
  const boosted = mk(['pancake_hard']).rewardFor(node).budget;
  assert.equal(boosted, plain + 50);
  const noRepair = mk(['pancake_hard']).rewardFor(node, false).budget;
  assert.equal(noRepair, plain, '没有战地维修时不加');
});

test('明日见奏大·勇敢的战士啊：攻击卡成功施加不良状态时获得 1 点能量', () => {
  const { b } = newBattle(1177, {
    protagonist: 'asumi_kanata',
    passives: ['brave_warrior'],
    mechId: 'falcon1',
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.piles.hand = [{ uid: 'bw1', id: 'flare', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.statuses.vulnerable, 2);
  assert.equal(b.v.energy, 9, '费用 1，施加不良状态返还 1');
  b.v.energy = 9;
  b.piles.hand = [{ uid: 'bw2', id: 'laser', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(b.v.energy, 8, '没有施加不良状态则不返还');
});

test('明日见奏大·被委托的救赎：燃料耗尽时恢复最大耐久 2%', () => {
  const { b } = newBattle(1178, {
    protagonist: 'asumi_kanata',
    passives: ['entrusted_redemption'],
    mechId: 'falcon1',
  });
  b.enemyPhase = () => {};
  const heal = Math.max(1, Math.floor(b.v.maxHp * 0.02));
  b.v.hp = 50;
  b.fuel = 1;
  b.endTurn();
  assert.equal(b.v.hp, 50 + heal);
  assert.equal(b.fuel, 0);

  const notExhausted = newBattle(1179, {
    protagonist: 'asumi_kanata',
    passives: ['entrusted_redemption'],
    mechId: 'falcon1',
  }).b;
  notExhausted.enemyPhase = () => {};
  notExhausted.v.hp = 50;
  notExhausted.fuel = 2;
  notExhausted.endTurn();
  assert.equal(notExhausted.v.hp, 50);
  assert.equal(notExhausted.fuel, 1);
});

test('明日见奏大·从悲剧身上跨越：完成燃油补给后获得力量 / 能源 / 炮火各 3 层', () => {
  const { b } = newBattle(1180, {
    protagonist: 'asumi_kanata',
    passives: ['cross_tragedy'],
    mechId: 'falcon1',
  });
  b.enemyPhase = () => {};
  b.fuel = 0;
  b.beginPlayerTurn();
  assert.equal(b.refueling, true);
  b.endTurn();
  assert.equal(b.fuel, b.fuelMax);
  assert.equal(b.v.statuses.strength, 3);
  assert.equal(b.v.statuses.energy, 3);
  assert.equal(b.v.statuses.firepower, 3);
});

test('明日见奏大·闪耀吧，闪耀吧：道中回队次数额外 +1', () => {
  const { run } = newBattle(1181, {
    protagonist: 'asumi_kanata',
    passives: ['shine_shine'],
    mechId: 'falcon1',
  });
  assert.equal(run.rescueLimit, 2);
  assert.equal(run.returnToTeam(), true);
  assert.equal(run.rescueUsed, true);
  assert.equal(run.returnToTeam(), true);
  assert.equal(run.rescueUsed, true);
  assert.equal(run.rescueCount, 2);
  assert.equal(run.returnToTeam(), false);
  const loaded = Run.fromJSON(db, run.toJSON());
  assert.equal(loaded.rescueCount, 2);
  assert.equal(loaded.rescueLimit, 2);

  const plain = newBattle(1182, {
    protagonist: 'asumi_kanata',
    passives: [],
    mechId: 'falcon1',
  }).run;
  assert.equal(plain.rescueLimit, 1);
  assert.equal(plain.returnToTeam(), true);
  assert.equal(plain.returnToTeam(), false);
});

// ---------- 飞世优马 ----------

test('飞世优马：五条被动文案与解锁配置已入库', () => {
  const p = db.config.protagonists.find((x) => x.id === 'hiyoshi_yuma');
  assert.equal(p.desc, '调查员，擅长用想象力把不可能变成手边的东西。');
  assert.deepEqual(p.passives, ['believe_first', 'luna_solis', 'release_imagination', 'my_givas', 'run_yuma']);
  assert.deepEqual(p.passiveCosts, [0, 120, 200, 320, 480]);
  for (const key of p.passives) {
    assert.ok(db.config.passiveInfo[key]?.name, `缺少被动名称：${key}`);
    assert.ok(db.config.passiveInfo[key]?.desc, `缺少被动文案：${key}`);
  }
  assert.equal(db.config.passiveInfo.believe_first.name, '首先，要去相信');
  assert.equal(db.config.passiveInfo.luna_solis.name, '皓月与灼日');
  assert.equal(db.config.passiveInfo.release_imagination.name, '亚刻，释放你的想象力吧');
  assert.equal(db.config.passiveInfo.my_givas.name, '我的吉巴斯');
  assert.equal(db.config.passiveInfo.run_yuma.name, '跑起来，优马！');
});

test('飞世优马·首先，要去相信：每回合首次打出 0 费牌后抽 1 张', () => {
  const { b } = newBattle(1300, {
    protagonist: 'hiyoshi_yuma',
    mechId: 'falcon1',
    passives: ['believe_first'],
  });
  b.v.energy = 0;
  b.piles.hand = [
    { uid: 'bf1', id: 'future_energy', mode: 'vehicle' },
    { uid: 'bf2', id: 'future_energy', mode: 'vehicle' },
  ];
  b.piles.draw = [
    { uid: 'bfd1', id: 'laser', mode: 'vehicle' },
    { uid: 'bfd2', id: 'laser', mode: 'vehicle' },
  ];
  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.believeFirstUsedThisTurn, true);
  assert.equal(b.piles.hand.length, 2, '剩余手牌 1 张 + 被动抽 1 张');

  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.piles.hand.length, 1, '同一回合第二次 0 费牌不再抽');
  b.beginPlayerTurn();
  assert.equal(b.believeFirstUsedThisTurn, false, '下一回合重置');
});

test('飞世优马·皓月与灼日：回合开始随机获得 1 层力量 / 能源 / 炮火', () => {
  const { b } = newBattle(1301, {
    protagonist: 'hiyoshi_yuma',
    mechId: 'falcon1',
    passives: ['luna_solis'],
  });
  b.v.statuses = {};
  b.rng.next = () => 0.4;
  b.beginPlayerTurn();
  assert.equal(b.v.statuses.energy, 1);
  assert.equal(b.v.statuses.strength, undefined);
  assert.equal(b.v.statuses.firepower, undefined);
});

test('飞世优马·亚刻，释放你的想象力吧：回合结束按未使用能量随机给一回合增益', () => {
  const { b } = newBattle(1302, {
    protagonist: 'hiyoshi_yuma',
    mechId: 'falcon1',
    passives: ['release_imagination'],
  });
  b.v.energy = 2;
  b.rng.next = () => 0;
  b.applyReleaseImaginationEndTurn(b.v);
  assert.equal(b.v.statuses.ammo, 2, '2 点未用能量各给 1 层弹药充足');
  assert.equal(b.v.statuses.burst, undefined);
  assert.equal(b.v.statuses.light_sword, undefined);

  const burst = newBattle(1303, {
    protagonist: 'hiyoshi_yuma',
    mechId: 'falcon1',
    passives: ['release_imagination'],
  }).b;
  burst.v.energy = 1;
  burst.rng.next = () => 0.4;
  burst.applyReleaseImaginationEndTurn(burst.v);
  assert.equal(burst.v.statuses.burst, 1);

  const sword = newBattle(1304, {
    protagonist: 'hiyoshi_yuma',
    mechId: 'falcon1',
    passives: ['release_imagination'],
  }).b;
  sword.v.energy = 1;
  sword.rng.next = () => 0.8;
  sword.applyReleaseImaginationEndTurn(sword.v);
  assert.equal(sword.v.statuses.light_sword, 1);

  let called = false;
  const hooked = newBattle(1305, {
    protagonist: 'hiyoshi_yuma',
    mechId: 'falcon1',
    passives: ['release_imagination'],
  }).b;
  hooked.enemyPhase = () => {};
  hooked.applyReleaseImaginationEndTurn = () => { called = true; };
  hooked.endTurn();
  assert.equal(called, true, 'endTurn 会调用回能被动');
});

test('飞世优马·我的吉巴斯：每回合首次打出带护盾效果的牌后，下一张牌费用 -1', () => {
  const { b } = newBattle(1306, {
    protagonist: 'hiyoshi_yuma',
    mechId: 'falcon1',
    passives: ['my_givas'],
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  const shield = { uid: 'mg1', id: 'evade', mode: 'vehicle' };
  const attack = { uid: 'mg2', id: 'laser', mode: 'vehicle' };
  const shield2 = { uid: 'mg3', id: 'evade', mode: 'vehicle' };
  b.piles.hand = [shield, attack, shield2];
  const base = cardView(db, attack).cost;
  assert.equal(b.costOf(attack), base);
  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.myGivasUsedThisTurn, true);
  assert.equal(b.costOf(b.piles.hand[0]), Math.max(0, base - 1));
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(b.nextCardDiscount, 0, '减费只作用一张牌');
  b.playCard(0, null);
  assert.equal(b.nextCardDiscount, 0, '同一回合第二张护盾牌不重复触发');
});

test('飞世优马·跑起来，优马！：每回合第 4 张牌费用 -1', () => {
  const { b } = newBattle(1307, {
    protagonist: 'hiyoshi_yuma',
    mechId: 'falcon1',
    passives: ['run_yuma'],
  });
  b.v.energy = 10;
  b.piles.hand = Array.from({ length: 5 }, (_, i) => ({ uid: 'ry' + i, id: 'evade', mode: 'vehicle' }));
  const base = cardView(db, { id: 'evade' }).cost;
  for (let i = 0; i < 3; i++) assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.cardsPlayedThisTurn, 3);
  assert.equal(b.costOf(b.piles.hand[0]), Math.max(0, base - 1));
  assert.equal(b.playCard(0, null).ok, true);
  assert.equal(b.cardsPlayedThisTurn, 4);
  assert.equal(b.costOf(b.piles.hand[0]), base, '第 5 张恢复原价');
});

test('比留间弦人的描述已更新', () => {
  const p = db.config.protagonists.find((x) => x.id === 'biruma_gento');
  assert.equal(p.desc, '因为救人与布莱泽缔结了缘分，为了应对宇宙人的攻势而在战场上活跃着。');
});

test('比留间弦人：五条被动文案与解锁配置已入库', () => {
  const p = db.config.protagonists.find((x) => x.id === 'biruma_gento');
  assert.deepEqual(p.passives, ['quick_escape', 'ore_ga_iku', 'firdran', 'together_with_blazar', 'i_go_too']);
  assert.deepEqual(p.passiveCosts, [0, 120, 200, 320, 480]);
  for (const key of p.passives) {
    assert.ok(db.config.passiveInfo[key]?.name, `缺少被动名称：${key}`);
    assert.ok(db.config.passiveInfo[key]?.desc, `缺少被动文案：${key}`);
  }
  assert.equal(db.config.passiveInfo.quick_escape.name, '快往这边逃！');
  assert.equal(db.config.passiveInfo.ore_ga_iku.name, '我去解决');
  assert.equal(db.config.passiveInfo.firdran.name, '法多兰装甲');
  assert.equal(db.config.passiveInfo.together_with_blazar.name, '上吧，布莱泽！');
  assert.equal(db.config.passiveInfo.i_go_too.name, '我也一起去');
});

test('比留间弦人·快往这边逃！：自身没有护盾时攻击卡每段伤害 +1', () => {
  const make = (seed, block) => {
    const { b } = newBattle(seed, { protagonist: 'biruma_gento', mechId: 'falcon1', passives: ['quick_escape'] });
    const foe = b.enemies[0];
    Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
    b.v.energy = 9;
    b.v.block = block;
    b.piles.hand = [{ uid: 'qe' + seed, id: 'laser', mode: 'vehicle' }];
    b.playCard(0, foe.uid);
    return foe.hp;
  };
  assert.equal(make(1310, 0), 92, '7 + 1');
  assert.equal(make(1311, 20), 93, '有护盾时不加');
});

test('比留间弦人·我去解决：每场战斗第一张攻击卡必定暴击', () => {
  const { b } = newBattle(1312, { protagonist: 'biruma_gento', mechId: 'falcon1', passives: ['ore_ga_iku'], crit: true });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.v.block = 0;
  b.rng.next = () => 0.99;
  b.piles.hand = [
    { uid: 'oc1', id: 'laser', mode: 'vehicle' },
    { uid: 'oc2', id: 'laser', mode: 'vehicle' },
  ];
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 86, '第一张 7 点光线必定暴击，×2 = 14');
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 79, '第二张攻击卡正常判定，不暴击');
  assert.equal(b.blazarFirstAttackUsed, true);
});

test('比留间弦人·法多兰：首次完全格挡时判定 10 次，每次 50% 给攻击者 1 层炙蚀', () => {
  const { b } = newBattle(1313, { protagonist: 'biruma_gento', mechId: 'falcon1', passives: ['firdran'] });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.block = 100;
  b.rng.next = () => 0.49;
  b.dealDamage(b.v, 10, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.hp, b.v.maxHp, '伤害被完全吸收');
  assert.equal(foe.statuses.poison, 10, '10 次判定全中');
  assert.equal(b.blazarFullyBlockedUsed, true);
  b.dealDamage(b.v, 10, { attack: true, type: 'physical', attacker: foe });
  assert.equal(foe.statuses.poison, 10, '每场战斗只触发一次');

  const none = newBattle(1316, { protagonist: 'biruma_gento', mechId: 'falcon1', passives: ['firdran'] }).b;
  const foe2 = none.enemies[0];
  Object.assign(foe2, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  none.v.block = 100;
  none.rng.next = () => 0.5;
  none.dealDamage(none.v, 10, { attack: true, type: 'physical', attacker: foe2 });
  assert.equal(foe2.statuses.poison, undefined, '50% 边界不命中');
});

test('比留间弦人·上吧，布莱泽！：开场每有 1 位羁绊获得 3 点护盾', () => {
  const { b } = newBattle(1314, {
    protagonist: 'biruma_gento',
    mechId: 'falcon1',
    passives: ['together_with_blazar'],
    bonds: ['rena', 'shinjoh'],
  });
  assert.equal(b.v.block, 6);
});

test('比留间弦人·我也一起去：首次降到 50% 以下时获得反击与力量', () => {
  const { b } = newBattle(1315, { protagonist: 'biruma_gento', mechId: 'falcon1', passives: ['i_go_too'] });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.block = 0;
  b.v.hp = Math.floor(b.v.maxHp * 0.6);
  b.rng.next = () => 0.99;
  b.dealDamage(b.v, 20, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.statuses.thorns, 1);
  assert.equal(b.v.statuses.strength, 2);
  assert.equal(b.blazarLowHpUsed, true);
  b.v.hp = Math.floor(b.v.maxHp * 0.3);
  b.dealDamage(b.v, 1, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.statuses.strength, 2, '每场战斗只触发一次');
});

test('朝日胜人：五条被动文案与解锁配置已入库', () => {
  const p = db.config.protagonists.find((x) => x.id === 'asahi_katsuto');
  assert.deepEqual(p.passives, ['love_clean', 'how_could_i_lose', 'power_of_heart', 'i_have_courage_too', 'believe_own_strength']);
  assert.deepEqual(p.passiveCosts, [0, 120, 200, 320, 480]);
  for (const key of p.passives) {
    assert.ok(db.config.passiveInfo[key]?.name, `缺少被动名称：${key}`);
    assert.ok(db.config.passiveInfo[key]?.desc, `缺少被动文案：${key}`);
  }
  assert.equal(db.config.passiveInfo.love_clean.name, '爱好干净');
  assert.equal(db.config.passiveInfo.how_could_i_lose.name, '怎么会认输');
  assert.equal(db.config.passiveInfo.power_of_heart.name, '心的力量');
  assert.equal(db.config.passiveInfo.i_have_courage_too.name, '我也是有勇气的');
  assert.equal(db.config.passiveInfo.believe_own_strength.name, '相信自己的力量');
});

test('朝日胜人·爱好干净：回合开始时没有减益状态获得 4 点护盾', () => {
  const { b } = newBattle(1320, { protagonist: 'asahi_katsuto', mechId: 'falcon1', passives: ['love_clean'] });
  assert.equal(b.v.block, 4, '首回合开始获得护盾');
  b.v.block = 0;
  b.beginPlayerTurn();
  assert.equal(b.v.block, 4);
  b.v.statuses.weak = 1;
  b.v.block = 0;
  b.beginPlayerTurn();
  assert.equal(b.v.block, 0, '有减益状态时不获得护盾');
});

test('朝日胜人·怎么会认输：战斗开始和变身后各免疫一次减益', () => {
  const { b } = newBattle(1321, { protagonist: 'asahi_katsuto', mechId: 'falcon1', passives: ['how_could_i_lose'] });
  b.addStatus(b.v, 'weak', 1);
  assert.equal(b.v.statuses.weak, undefined, '战斗开始后的首次减益无效');
  assert.equal(b.zearthDebuffWardUsed, true);
  b.addStatus(b.v, 'poison', 1);
  assert.equal(b.v.statuses.poison, 1, '第二次减益正常生效');
  b.transform();
  b.addStatus(b.tiga, 'weak', 1);
  assert.equal(b.tiga.statuses.weak, undefined, '变身后的首次减益无效');
  b.addStatus(b.tiga, 'intel', 1);
  assert.equal(b.tiga.statuses.intel, 1, '变身后的第二次减益正常生效');
});

test('朝日胜人·心的力量：每场战斗第 7 回合额外获得 2 点能量', () => {
  const six = newBattle(1322, { protagonist: 'asahi_katsuto', mechId: 'falcon1', passives: ['power_of_heart'] }).b;
  six.turn = 5;
  six.v.energy = 0;
  six.beginPlayerTurn();
  assert.equal(six.v.energy, six.v.energyMax, '第 6 回合没有额外能量');
  six.turn = 6;
  six.v.energy = 0;
  six.beginPlayerTurn();
  assert.equal(six.v.energy, six.v.energyMax + 2);
});

test('朝日胜人·我也是有勇气的：没有减益状态时攻击卡每段伤害 +2', () => {
  const make = (seed, debuffed) => {
    const { b } = newBattle(seed, { protagonist: 'asahi_katsuto', mechId: 'falcon1', passives: ['i_have_courage_too'] });
    const foe = b.enemies[0];
    Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
    b.v.energy = 9;
    if (debuffed) b.v.statuses.intel = 1;
    b.piles.hand = [{ uid: 'courage' + seed, id: 'laser', mode: 'vehicle' }];
    b.playCard(0, foe.uid);
    return foe.hp;
  };
  assert.equal(make(1323, false), 91, '7 + 2');
  assert.equal(make(1324, true), 93, '有减益状态时不加');
});

test('朝日胜人·你已经可以相信自己的力量了：变身解除减益并按种类给光明', () => {
  const { b } = newBattle(1325, {
    protagonist: 'asahi_katsuto',
    mechId: 'falcon1',
    passives: ['believe_own_strength'],
  });
  b.v.statuses = { weak: 1, poison: 2, stun: 1, strength: 1 };
  b.transform();
  assert.equal(b.tiga.statuses.weak, undefined);
  assert.equal(b.tiga.statuses.poison, undefined);
  assert.equal(b.tiga.statuses.stun, undefined);
  assert.equal(b.tiga.statuses.strength, 1, '增益状态保留');
  assert.equal(b.tiga.statuses.light, 3, '解除 3 种减益 → 3 回合光明');
});

test('神乐元气：五条被动文案与解锁配置已入库', () => {
  const p = db.config.protagonists.find((x) => x.id === 'kagura_genki');
  assert.deepEqual(p.passives, ['friends_power', 'new_century_hero', 'neos_courage', 'transcend_miracle', 'for_universe_future']);
  assert.deepEqual(p.passiveCosts, [0, 120, 200, 320, 480]);
  for (const key of p.passives) {
    assert.ok(db.config.passiveInfo[key]?.name, `缺少被动名称：${key}`);
    assert.ok(db.config.passiveInfo[key]?.desc, `缺少被动文案：${key}`);
  }
  assert.equal(db.config.passiveInfo.friends_power.name, '朋友的力量');
  assert.equal(db.config.passiveInfo.new_century_hero.name, '新世纪的英雄');
  assert.equal(db.config.passiveInfo.neos_courage.name, '体谅同伴的心与勇气');
  assert.equal(db.config.passiveInfo.transcend_miracle.name, '超越奇迹');
  assert.equal(db.config.passiveInfo.for_universe_future.name, '为了宇宙的未来');
});

test('神乐元气·朋友的力量：每回合第一张攻击卡后追加速度差 ×2', () => {
  const { b } = newBattle(1330, { protagonist: 'kagura_genki', mechId: 'falcon1', passives: ['friends_power'] });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], spd: 0 });
  b.v.energy = 9;
  b.v.statuses = {};
  b.speedTemp = 3;
  const gap = Math.max(0, b.playerSpeed() - b.speedOf(foe));
  assert.ok(gap > 0);
  b.piles.hand = [
    { uid: 'fp1', id: 'laser', mode: 'vehicle' },
    { uid: 'fp2', id: 'laser', mode: 'vehicle' },
  ];
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 100 - 7 - gap * 2);
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 100 - 7 - gap * 2 - 7, '第二张攻击卡不再追加');
});

test('神乐元气·新世纪的英雄：进入战斗或变身时获得 2 层加速', () => {
  const { b } = newBattle(1331, { protagonist: 'kagura_genki', mechId: 'falcon1', passives: ['new_century_hero'] });
  assert.equal(b.v.statuses.haste, 2);
  b.v.statuses = {};
  b.transform();
  assert.equal(b.tiga.statuses.haste, 2);
});

test('神乐元气·体谅同伴的心与勇气：开始战斗 / 变身后首次受伤给力量与能源', () => {
  const { b } = newBattle(1332, { protagonist: 'kagura_genki', mechId: 'falcon1', passives: ['neos_courage'] });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.statuses = {};
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  b.dealDamage(b.v, 5, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.statuses.strength, 3);
  assert.equal(b.v.statuses.energy, 3);
  b.dealDamage(b.v, 5, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.statuses.strength, 3, '同一阶段只触发一次');
  b.v.statuses = {};
  b.transform();
  b.tiga.statuses = {};
  b.tiga.hp = b.tiga.maxHp;
  b.tiga.block = 0;
  b.dealDamage(b.tiga, 5, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.tiga.statuses.strength, 3);
  assert.equal(b.tiga.statuses.energy, 3);
});

test('神乐元气·超越奇迹：每回合首次连续两张攻击卡获得 1 层加速', () => {
  const { b } = newBattle(1333, { protagonist: 'kagura_genki', mechId: 'falcon1', passives: ['transcend_miracle'] });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.piles.hand = Array.from({ length: 3 }, (_, i) => ({ uid: 'tm' + i, id: 'laser', mode: 'vehicle' }));
  b.playCard(0, foe.uid);
  assert.equal(b.v.statuses.haste, undefined);
  b.playCard(0, foe.uid);
  assert.equal(b.v.statuses.haste, 1);
  b.playCard(0, foe.uid);
  assert.equal(b.v.statuses.haste, 1, '每回合只触发一次');
});

test('神乐元气·为了宇宙的未来：首次降到 25% 以下获得爆发与力量', () => {
  const { b } = newBattle(1334, { protagonist: 'kagura_genki', mechId: 'falcon1', passives: ['for_universe_future'] });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.block = 0;
  b.v.hp = Math.floor(b.v.maxHp * 0.5);
  b.dealDamage(b.v, 36, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.statuses.burst, 1);
  assert.equal(b.v.statuses.strength, 1);
  assert.equal(b.neosFutureUsed, true);
  b.dealDamage(b.v, 1, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.statuses.strength, 1, '每场战斗只触发一次');
});

test('光石息吹：五条被动文案与解锁配置已入库', () => {
  const p = db.config.protagonists.find((x) => x.id === 'mitsuishi_ibuki');
  assert.deepEqual(p.passives, ['wander_lost_home', 'earth_common_sense', 'battle_awakening', 'connected_to_you', 'even_light_years']);
  assert.deepEqual(p.passiveCosts, [0, 120, 200, 320, 480]);
  for (const key of p.passives) {
    assert.ok(db.config.passiveInfo[key]?.name, `缺少被动名称：${key}`);
    assert.ok(db.config.passiveInfo[key]?.desc, `缺少被动文案：${key}`);
  }
  assert.equal(db.config.passiveInfo.wander_lost_home.name, '失去故乡流浪');
  assert.equal(db.config.passiveInfo.earth_common_sense.name, '地球常识便利贴');
  assert.equal(db.config.passiveInfo.battle_awakening.name, '战斗的觉悟');
  assert.equal(db.config.passiveInfo.connected_to_you.name, '与你相连');
  assert.equal(db.config.passiveInfo.even_light_years.name, '即便数万光年');
  assert.equal(db.config.statuses.link.name, '链接');
});

test('光石息吹·失去故乡流浪：战斗开始获得 2 层加速，变身后不重复触发', () => {
  const { b } = newBattle(1340, { protagonist: 'mitsuishi_ibuki', mechId: 'falcon1', passives: ['wander_lost_home'] });
  assert.equal(b.v.statuses.haste, 2);
  b.v.statuses = {};
  b.transform();
  assert.equal(b.tiga.statuses.haste, undefined);
});

test('光石息吹·地球常识便利贴：每回合首次卡牌恢复时解除 1 种减益', () => {
  const { b } = newBattle(1341, { protagonist: 'mitsuishi_ibuki', mechId: 'falcon1', passives: ['earth_common_sense'] });
  b.v.energy = 9;
  b.v.hp = b.v.maxHp - 20;
  b.v.statuses = { weak: 1, poison: 1 };
  b.piles.hand = [
    { uid: 'r1', id: 'repair', mode: 'vehicle' },
    { uid: 'r2', id: 'repair', mode: 'vehicle' },
  ];
  b.playCard(0);
  assert.equal(b.v.statuses.weak, undefined);
  assert.equal(b.v.statuses.poison, 1);
  b.playCard(0);
  assert.equal(b.v.statuses.poison, 1, '每回合只解除一次');
});

test('光石息吹·战斗的觉悟：击败敌人时抽 2 张牌', () => {
  const { b } = newBattle(1342, { protagonist: 'mitsuishi_ibuki', mechId: 'falcon1', passives: ['battle_awakening'] });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 5, maxHp: 100, def: 0, block: 0, tags: [], alive: true });
  b.piles.hand = [];
  b.piles.draw = [
    { uid: 'd1', id: 'laser', mode: 'vehicle' },
    { uid: 'd2', id: 'laser', mode: 'vehicle' },
  ];
  b.piles.discard = [];
  b.dealDamage(foe, 10, { attack: true, type: 'physical', attacker: b.v });
  assert.equal(foe.alive, false);
  assert.equal(b.piles.hand.length, 2);
});

test('光石息吹·与你相连：卡牌恢复 35% 获得链接，链接每次出牌回复 0.5%', () => {
  const { b } = newBattle(1343, { protagonist: 'mitsuishi_ibuki', mechId: 'falcon1', passives: ['connected_to_you'] });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.v.hp = b.v.maxHp - 40;
  b.v.statuses = {};
  b.rng.next = () => 0;
  b.piles.hand = [
    { uid: 'r1', id: 'repair', mode: 'vehicle' },
    { uid: 'l1', id: 'laser', mode: 'vehicle' },
  ];
  b.playCard(0);
  assert.equal(b.v.statuses.link, 1);
  const heal = Math.max(1, Math.round(b.v.maxHp * 0.005));
  const before = b.v.hp;
  b.playCard(0, foe.uid);
  assert.equal(b.v.hp, before + heal);
  assert.equal(b.v.statuses.link, 1, '链接自回不触发与你相连');
  b.decayStatuses(b.v);
  assert.equal(b.v.statuses.link, 1, '出牌获得的链接当回合 fresh 不衰减');
  b.decayStatuses(b.v);
  assert.equal(b.v.statuses.link, undefined, '链接每回合结束衰减 1 层');
});

test('光石息吹·即便数万光年：卡牌恢复溢出转为护盾', () => {
  const { b } = newBattle(1344, { protagonist: 'mitsuishi_ibuki', mechId: 'falcon1', passives: ['even_light_years'] });
  b.v.energy = 9;
  b.v.hp = b.v.maxHp - 5;
  b.v.block = 0;
  b.v.statuses = {};
  b.piles.hand = [{ uid: 'r1', id: 'repair', mode: 'vehicle' }];
  b.playCard(0);
  assert.equal(b.v.hp, b.v.maxHp);
  assert.equal(b.v.block, 7);
});

test('乡秀树与东光太郎：十二位羁绊的基础名与进阶名已入库', () => {
  const jack = db.bondList.filter((b) => b.protagonist === 'go_hideki');
  assert.deepEqual(jack.map((b) => b.id), [
    'sakata_akiko', 'sakata_ken', 'sakata_jiro', 'kishida', 'ibuki', 'ueno',
  ]);
  assert.deepEqual(jack.map((b) => b.abilityName), [
    '送不出去的手表', '乡的内心像海浪般狂乱了', '拥有勇气的男子汉', '他是宇宙人', '大街上已经乱糟糟的了', '在我心中，你依旧是 MAT 的一员',
  ]);
  const jackJiro = db.bonds.get('sakata_jiro');
  assert.equal(jackJiro.name, '坂田次郎·击败怪兽的承诺');
  assert.equal(jackJiro.desc, '击败敌人时，获得 1 点能量。');

  const taro = db.bondList.filter((b) => b.protagonist === 'higashi_kotaro');
  assert.deepEqual(taro.map((b) => b.id), [
    'shirahata_saori', 'shirahata_kenichi', 'nambara', 'izumi', 'arakaki', 'kitajima',
  ]);
  assert.deepEqual(taro.map((b) => b.abilityName), [
    '有营养的食物', '忘掉父亲，忘掉泰罗', '九州的男子汉宁死不屈，引爆吧', '圣诞的火柴', '战阵指挥', '地球是真理的故乡',
  ]);
  assert.equal(db.bonds.get('shirahata_kenichi').abilityDesc, '关底战第 1 回合，额外获得 1 点能量。');
  assert.equal(db.bonds.get('ueno').abilityDesc, '每场战斗第一次耐久降至 65% 以下时，恢复 8 点耐久并抽 1 张牌。');
});

test('坂田秋子：3 层自动护盾与第 5 回合的手表补给', () => {
  const { b } = newBattle(1360, {
    protagonist: 'go_hideki',
    mechId: 'falcon1',
    passives: [],
    bonds: ['sakata_akiko'],
  });
  assert.equal(b.v.statuses.power_block, 3);
  assert.equal(b.v.block, 3);

  const make = (unlock) => {
    const made = newBattle(1361, {
      protagonist: 'go_hideki',
      mechId: 'falcon1',
      passives: [],
      bonds: ['sakata_akiko'],
      setup: unlock ? (r) => { r.budget = 1000; r.unlockBondAbility('sakata_akiko'); } : undefined,
    }).b;
    made.turn = 4;
    made.piles.hand = [];
    made.piles.draw = Array.from({ length: 20 }, (_, i) => ({ uid: 'watch' + i, id: 'laser', mode: 'vehicle' }));
    made.piles.discard = [];
    made.beginPlayerTurn();
    return made;
  };
  const withWatch = make(true);
  const withoutWatch = make(false);
  assert.equal(withWatch.v.energy, withoutWatch.v.energy + 1);
  assert.equal(withWatch.piles.hand.length, withoutWatch.piles.hand.length + 1);
});

test('坂田健：速度 +1，首次低于 50% 获得锐视与力量', () => {
  const { b } = newBattle(1362, {
    protagonist: 'go_hideki',
    mechId: 'falcon1',
    passives: [],
    bonds: ['sakata_ken'],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('sakata_ken'); },
  });
  assert.equal(b.run.bondBonus('speed'), 1);
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.block = 0;
  b.v.hp = Math.floor(b.v.maxHp * 0.6);
  b.dealDamage(b.v, 25, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.statuses.keen_sight, 2);
  assert.equal(b.v.statuses.strength, 1);
  const after = b.v.hp;
  b.dealDamage(b.v, 1, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.hp, after - 1);
  assert.equal(b.v.statuses.keen_sight, 2, '每场战斗只触发一次');
});

test('坂田次郎：击败敌人得能量，首次受伤后获得勇气', () => {
  const base = newBattle(1363, {
    protagonist: 'go_hideki',
    mechId: 'falcon1',
    passives: [],
    bonds: ['sakata_jiro'],
  }).b;
  const foe = base.enemies[0];
  Object.assign(foe, { hp: 1, maxHp: 100, def: 0, block: 0, tags: [] });
  const energy = base.v.energy;
  base.dealDamage(foe, 5, { attack: true, type: 'physical', attacker: base.v });
  assert.equal(base.v.energy, energy + 1);

  const { b } = newBattle(1364, {
    protagonist: 'go_hideki',
    mechId: 'falcon1',
    passives: [],
    bonds: ['sakata_jiro'],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('sakata_jiro'); },
  });
  const foe2 = b.enemies[0];
  Object.assign(foe2, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.block = 0;
  b.dealDamage(b.v, 5, { attack: true, type: 'physical', attacker: foe2 });
  assert.equal(b.v.statuses.strength, 2);
  assert.equal(b.v.statuses.haste, 1);
  b.dealDamage(b.v, 5, { attack: true, type: 'physical', attacker: foe2 });
  assert.equal(b.v.statuses.strength, 2, '每场战斗只触发一次');
});

test('岸田文夫：炮火支援与宇宙人特化', () => {
  const { b } = newBattle(1365, {
    protagonist: 'go_hideki',
    mechId: 'falcon1',
    passives: [],
    bonds: ['kishida'],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('kishida'); },
  });
  assert.equal(b.v.statuses.firepower, 2);
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: ['宇宙'] });
  b.v.energy = 9;
  b.piles.hand = [{ uid: 'k1', id: 'laser', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 91, '7 光线 + 2 对宇宙人');
  b.v.block = 0;
  const hp = b.v.hp;
  b.dealDamage(b.v, 10, { attack: true, type: 'physical', attacker: foe });
  assert.equal(b.v.hp, hp - 8, '受到宇宙人伤害 -2');
  b.piles.hand = [];
  b.piles.draw.push({ uid: 'd1', id: 'laser', mode: 'vehicle' });
  foe.hp = 1;
  b.dealDamage(foe, 10, { attack: true, type: 'physical', attacker: b.v });
  assert.equal(b.piles.hand.length, 1);
});

test('伊吹龙：锐视与多敌首次攻击回能', () => {
  const { b } = newBattle(1366, {
    protagonist: 'go_hideki',
    mechId: 'falcon1',
    passives: [],
    bonds: ['ibuki'],
    encounter: enc('e1_gorzan_melba'),
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('ibuki'); },
  });
  assert.equal(b.v.statuses.keen_sight, 1);
  for (const e of b.enemies) Object.assign(e, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.piles.hand = [
    { uid: 'i1', id: 'laser', mode: 'vehicle' },
    { uid: 'i2', id: 'laser', mode: 'vehicle' },
  ];
  b.playCard(0, b.enemies[0].uid);
  assert.equal(b.v.energy, 9, '先付 1 费，再回 1 能量');
  b.playCard(0, b.enemies[0].uid);
  assert.equal(b.v.energy, 8, '同一回合只回一次');
});

test('上野一平：第 2 回合 5 点火伤，65% 血线支援', () => {
  const { b } = newBattle(1367, {
    protagonist: 'go_hideki',
    mechId: 'falcon1',
    passives: [],
    bonds: ['ueno'],
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.beginPlayerTurn();
  assert.equal(foe.hp, 95);

  const ab = newBattle(1368, {
    protagonist: 'go_hideki',
    mechId: 'falcon1',
    passives: [],
    bonds: ['ueno'],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('ueno'); },
  }).b;
  const foe2 = ab.enemies[0];
  Object.assign(foe2, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  ab.v.block = 0;
  ab.v.hp = 100;
  ab.piles.hand = [];
  ab.piles.draw.push({ uid: 'last', id: 'laser', mode: 'vehicle' });
  ab.dealDamage(ab.v, 10, { attack: true, type: 'physical', attacker: foe2 });
  assert.equal(ab.v.hp, 98);
  assert.equal(ab.piles.hand.length, 1);
});

test('白鸟纱织：开局力量与有营养的食物', () => {
  const { b } = newBattle(1369, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['shirahata_saori'],
  });
  assert.equal(b.v.statuses.strength, 2);

  const { b: food } = newBattle(1370, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['shirahata_saori'],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('shirahata_saori'); },
  });
  food.v.hp = food.v.maxHp - 20;
  food.v.energy = 3;
  food.piles.hand = [{ uid: 'r', id: 'repair', mode: 'vehicle' }];
  food.playCard(0);
  assert.equal(food.v.hp, food.v.maxHp - 5);
  assert.equal(food.v.energy, 3, '支付 1 后又额外获得 1');
});

test('白鸟健一：全体 4 伤害 + 自愈 3；关底战首回合能量 +1', () => {
  const setup = (r) => { r.vehicleHp = r.vehicleMaxHp - 10; };
  const base = newBattle(1371, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['shirahata_kenichi'],
    setup,
  }).b;
  const plain = newBattle(1371, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: [],
    setup,
  }).b;
  assert.equal(base.v.hp, plain.v.hp + 3);
  assert.equal(base.enemies[0].hp, plain.enemies[0].hp - 4);

  const unlock = (r) => { r.budget = 1000; r.unlockBondAbility('shirahata_kenichi'); };
  const boss = newBattle(1372, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['shirahata_kenichi'],
    encounter: enc('s1_boss'),
    setup: unlock,
  }).b;
  assert.equal(boss.v.energy, boss.v.energyMax + 1);
  const finalB = newBattle(1373, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['shirahata_kenichi'],
    encounter: enc('e3_final'),
    setup: unlock,
  }).b;
  assert.equal(finalB.v.energy, finalB.v.energyMax + 1);
  const normal = newBattle(1374, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['shirahata_kenichi'],
    setup: unlock,
  }).b;
  assert.equal(normal.v.energy, normal.v.energyMax);
});

test('南原忠男：首次受伤回血，低血引爆', () => {
  const base = newBattle(1375, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['nambara'],
  }).b;
  const foe = base.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  base.v.block = 0;
  base.v.hp = base.v.maxHp - 20;
  base.dealDamage(base.v, 5, { attack: true, type: 'physical', attacker: foe });
  assert.equal(base.v.hp, base.v.maxHp - 22);
  base.dealDamage(base.v, 5, { attack: true, type: 'physical', attacker: foe });
  assert.equal(base.v.hp, base.v.maxHp - 27, '首次受伤只回一次');

  const { b } = newBattle(1376, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['nambara'],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('nambara'); },
  });
  const foe2 = b.enemies[0];
  Object.assign(foe2, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.block = 0;
  b.v.hp = 50;
  b.dealDamage(b.v, 10, { attack: true, type: 'physical', attacker: foe2 });
  assert.equal(foe2.hp, 92);
  assert.equal(foe2.statuses.stun, 1);
  assert.equal(b.nambaraBombUsed, true);
  b.dealDamage(b.v, 1, { attack: true, type: 'physical', attacker: foe2 });
  assert.equal(foe2.hp, 92, '每场战斗只引爆一次');
});

test('森山泉：首张炮火卡增伤与光明', () => {
  const { b } = newBattle(1377, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['izumi'],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('izumi'); },
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.piles.hand = [
    { uid: 'z1', id: 'gyuvern_cannon', mode: 'vehicle' },
    { uid: 'z2', id: 'gyuvern_cannon', mode: 'vehicle' },
  ];
  b.playCard(0, foe.uid);
  assert.equal(b.v.statuses.light, 1);
  assert.equal(foe.hp, 83, '15 火力 + 2 燕子号炮火打击');
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 68, '第二张炮火卡不再追加');
});

test('荒垣修平：开局干扰与首次炮火卡抽牌', () => {
  const { b } = newBattle(1378, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['arakaki'],
  });
  assert.equal(b.enemies[0].statuses.weak, 1);

  const ab = newBattle(1379, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['arakaki'],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('arakaki'); },
  }).b;
  const foe = ab.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  ab.v.energy = 9;
  ab.piles.hand = [{ uid: 'a1', id: 'gyuvern_cannon', mode: 'vehicle' }];
  ab.playCard(0, foe.uid);
  assert.equal(ab.piles.hand.length, 1);
});

test('北岛哲也：开局力量与炮火卡 / 北岛在旁边联动', () => {
  const base = newBattle(1380, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['kitajima'],
  }).b;
  assert.equal(base.v.statuses.strength, 2);

  const { b } = newBattle(1381, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: [],
    bonds: ['kitajima'],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('kitajima'); },
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.piles.hand = [{ uid: 'k1', id: 'gyuvern_cannon', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(b.v.statuses.firepower, 1);

  const { b: b2 } = newBattle(1382, {
    protagonist: 'higashi_kotaro',
    mechId: 'falcon1',
    passives: ['kitajima_beside'],
    bonds: ['kitajima'],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('kitajima'); },
  });
  const foe2 = b2.enemies[0];
  Object.assign(foe2, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b2.v.energy = 9;
  b2.rng.next = () => 0;
  b2.piles.hand = [{ uid: 'k2', id: 'gyuvern_cannon', mode: 'vehicle' }];
  b2.playCard(0, foe2.uid);
  assert.equal(b2.v.statuses.firepower, 1);
  assert.equal(b2.piles.hand.length, 1, '北岛在旁边触发后抽 1 张');
});

test('乡秀树与北斗星司：四阶机体路线、机体卡组与专属卡配置', () => {
  const mechs = new Map(db.config.mechs.map((m) => [m.id, m]));
  assert.equal(db.config.mechs.length, 64, '原 56 台 + 日比野未来 / 迫水真吾各四台机体');
  assert.deepEqual(
    db.config.protagonists.find((p) => p.id === 'go_hideki').mechs,
    ['mat_jiro', 'mat_airo1', 'mat_airo_space', 'mat_airo2']
  );
  assert.deepEqual(
    db.config.protagonists.find((p) => p.id === 'hokuto_minami').mechs,
    ['tac_fighter', 'tac_airo', 'tac_space', 'tac_eagle']
  );
  const expected = [
    ['mat_jiro', '杰罗号', 1, 135, 3, 5, 3, 'mat_rocket', '火箭炮支援', 'napalm'],
    ['mat_airo1', '爱罗一号', 2, 160, 3, 5, 3, 'mat_tank_cover', 'MAT战车掩护', 'water_jet'],
    ['mat_airo_space', '宇宙爱罗号', 3, 180, 3, 5, 4, 'mat_sub_recon', 'MAT潜艇侦察', 'warhead'],
    ['mat_airo2', '爱罗二号', 4, 205, 4, 5, 4, 'mat_jeep', 'MAT吉普陆战援护', 'laser_rocket'],
    ['tac_fighter', '防卫军战机', 1, 130, 3, 5, 3, 'tac_oil_truck', '面包师傅驾驶的油罐车', 'red_flash'],
    ['tac_airo', 'TAC爱罗号', 2, 160, 3, 5, 3, 'tac_panther', '黑豹号支援', 'special_laser'],
    ['tac_space', '宇宙号', 3, 175, 3, 5, 4, 'tac_platypus', '鸭嘴兽装载机支援', 'supersonic'],
    ['tac_eagle', '鹰号', 4, 200, 4, 5, 4, 'tac_silver_shark', '银鲨炮架设', 'rocket_barrage'],
  ];
  for (const [id, name, tier, maxHp, energy, draw, fuelBase, assistId, assistName, special] of expected) {
    const m = mechs.get(id);
    assert.ok(m, `缺少机体 ${id}`);
    assert.equal(m.name, name);
    assert.equal(m.tier, tier);
    assert.equal(m.maxHp, maxHp);
    assert.equal(m.energy, energy);
    assert.equal(m.draw, draw);
    assert.equal(m.fuelBase, fuelBase);
    assert.equal(m.assist.id, assistId);
    assert.equal(m.assist.name, assistName);
    assert.deepEqual(m.special, [special]);
  }
  assert.deepEqual(mechs.get('mat_jiro').deck, [
    'vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'napalm',
  ]);
  assert.deepEqual(mechs.get('mat_airo1').deck, [
    'vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'water_jet', 'water_jet',
  ]);
  assert.deepEqual(mechs.get('mat_airo_space').deck, [
    'vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'warhead', 'warhead',
  ]);
  assert.deepEqual(mechs.get('mat_airo2').deck, [
    'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'laser_rocket', 'laser_rocket',
  ]);
  assert.deepEqual(mechs.get('tac_fighter').deck, [
    'vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'red_flash',
  ]);
  assert.deepEqual(mechs.get('tac_airo').deck, [
    'vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'special_laser', 'special_laser',
  ]);
  assert.deepEqual(mechs.get('tac_space').deck, [
    'vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'missile', 'missile', 'supersonic', 'supersonic',
  ]);
  assert.deepEqual(mechs.get('tac_eagle').deck, [
    'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'rocket_barrage', 'rocket_barrage',
  ]);

  assert.deepEqual(mechs.get('mat_airo_space').assist.warheadModes.map((m) => m.name), ['燃烧弹加装', '冷冻弹加装', '电击弹加装']);
  assert.equal(mechs.get('mat_airo_space').assist.warheadCost, 2);
  assert.equal(db.cards.get('napalm').cost, 1);
  assert.equal(db.cards.get('water_jet').cost, 1);
  assert.equal(db.cards.get('warhead').cost, 1);
  assert.equal(db.cards.get('laser_rocket').cost, 2);
  assert.equal(db.cards.get('red_flash').cost, 1);
  assert.equal(db.cards.get('special_laser').cost, 2);
  assert.equal(db.cards.get('supersonic').cost, 1);
  assert.equal(db.cards.get('rocket_barrage').cost, 3);
  assert.ok(db.cards.get('laser_rocket').effects.every((e) => e.type === 'damage' && e.damageType));
});

test('冻结：敌人行动 -1、玩家基础能量 -1、受伤 +25%', () => {
  const wait = (id) => ({ id, name: `等待${id}`, intent: 'buff', block: 1 });
  const { b } = newBattle(1500, { passives: [] });
  const e = b.enemies[0];
  e.plans = [wait('1'), wait('2')];
  e.move = e.plans[0];
  e.statuses.freeze = 1;
  b.fx = [];
  b.enemyPhase();
  assert.equal(b.fx.filter((f) => f.kind === 'enemy_move').length, 1, '2 次行动被冻结压到 1 次');
  assert.equal(e.statuses.freeze, undefined);

  const { b: b2 } = newBattle(1501, { passives: [] });
  const e2 = b2.enemies[0];
  e2.plans = [wait('1'), wait('2'), wait('3')];
  e2.move = e2.plans[0];
  e2.statuses.freeze = 2;
  b2.fx = [];
  b2.enemyPhase();
  assert.equal(b2.fx.filter((f) => f.kind === 'enemy_move').length, 2, '冻结 2 层仍只减 1 次行动');
  assert.equal(e2.statuses.freeze, 1, '重复施加只延长持续时间');

  const { b: b2b } = newBattle(1506, { passives: [] });
  const e2b = b2b.enemies[0];
  e2b.plans = [wait('1')];
  e2b.move = e2b.plans[0];
  e2b.statuses.freeze = 1;
  b2b.fx = [];
  b2b.enemyPhase();
  assert.equal(b2b.fx.filter((f) => f.kind === 'enemy_move').length, 1, '只有 1 次行动的敌人冻结后仍行动 1 次');

  const { b: b3 } = newBattle(1502, { passives: [] });
  b3.v.statuses.freeze = 1;
  b3.v.energy = 99;
  b3.beginPlayerTurn();
  assert.equal(b3.v.energy, Math.max(1, b3.v.energyMax - 1), '玩家只损失 1 点基础能量');
  assert.equal(b3.v.statuses.freeze, undefined);

  const { b: b4 } = newBattle(1503, { passives: [] });
  b4.v.energyMax = 1;
  b4.v.statuses.freeze = 1;
  b4.beginPlayerTurn();
  assert.equal(b4.v.energy, 1, '最低保留 1 点能量');

  const { b: b5 } = newBattle(1504, { passives: [] });
  const f = b5.enemies[0];
  Object.assign(f, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  f.statuses.freeze = 1;
  b5.dealDamage(f, 10, { attack: true, type: 'light', attacker: b5.v });
  assert.equal(f.hp, 88, '冻结目标受到 10 × 1.25 的伤害');
  f.hp = 100;
  f.statuses.freeze = 2;
  b5.dealDamage(f, 10, { attack: true, type: 'light', attacker: b5.v });
  assert.equal(f.hp, 88, '冻结 2 层易伤仍为 25%');

  const { b: b6 } = newBattle(1505, { passives: [] });
  const f6 = b6.enemies[0];
  Object.assign(f6, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b6.v.energy = 9;
  b6.rng.next = () => 0;
  b6.piles.hand = [{ uid: 'fz', id: 'freeze_shot', mode: 'vehicle' }];
  b6.playCard(0, f6.uid);
  assert.equal(f6.hp, 97, '施加冻结的当前攻击段不吃 +25%');
  assert.equal(f6.statuses.freeze, 1);
});

test('冻结：奥特曼阶段同样只损失 1 点基础能量', () => {
  const { b } = newBattle(1537, { protagonist: 'daigo', mechId: 'falcon1', passives: [] });
  b.transform();
  const base = b.tiga.energyMax;
  b.tiga.statuses.freeze = 1;
  b.tiga.energy = 99;
  b.beginPlayerTurn();
  assert.equal(b.tiga.energy, Math.max(1, base - 1));
  assert.equal(b.tiga.statuses.freeze, undefined);
});

test('杰罗号：凝固汽油弹与火箭炮支援', () => {
  const { b } = newBattle(1510, {
    protagonist: 'go_hideki',
    mechId: 'mat_jiro',
    passives: [],
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'nap', id: 'napalm', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 94);
  assert.equal(foe.statuses.poison, 3);

  const { b: rocket } = newBattle(1511, {
    protagonist: 'go_hideki',
    mechId: 'mat_jiro',
    passives: [],
    encounter: enc('e1_gorzan_melba'),
  });
  const [a, c] = rocket.enemies;
  Object.assign(a, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  Object.assign(c, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  a.statuses.poison = 3;
  c.statuses.poison = 5;
  rocket.tryMatRocket();
  assert.equal(a.hp, 100, '只打最高炙蚀目标');
  assert.equal(c.hp, 96);
  a.statuses.poison = 0;
  c.statuses.poison = 0;
  rocket.tryMatRocket();
  assert.equal(a.hp, 100, '没有炙蚀目标时不触发');
  assert.equal(c.hp, 96);

  const { b: end } = newBattle(1512, {
    protagonist: 'go_hideki',
    mechId: 'mat_jiro',
    passives: [],
  });
  const e = end.enemies[0];
  Object.assign(e, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  e.statuses.poison = 1;
  end.enemyPhase = () => {};
  end.endTurn();
  assert.equal(e.hp, 96, '回合结束时会触发火箭炮支援');
});

test('爱罗一号：水流推进机动与战车掩护', () => {
  const { b } = newBattle(1513, {
    protagonist: 'go_hideki',
    mechId: 'mat_airo1',
    passives: [],
  });
  b.v.energy = 9;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'wj', id: 'water_jet', mode: 'vehicle' }];
  b.playCard(0);
  assert.equal(b.v.block, 12);
  assert.equal(b.speedTemp, 2);

  const { b: c } = newBattle(1514, {
    protagonist: 'go_hideki',
    mechId: 'mat_airo1',
    passives: [],
  });
  const foe = c.enemies[0];
  Object.assign(foe, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [] });
  c.v.energy = 99;
  c.rng.next = () => 0;
  c.piles.hand = [
    { uid: 'e1', id: 'evade', mode: 'vehicle' },
    { uid: 'l1', id: 'laser', mode: 'vehicle' },
    { uid: 'v1', id: 'vulcan', mode: 'vehicle' },
    { uid: 'e2', id: 'evade', mode: 'vehicle' },
  ];
  c.playCard(0);
  assert.equal(c.airo1MultiDecayPending, true, '首次防御卡准备下一张多段攻击');
  c.playCard(0, foe.uid);
  assert.equal(c.airo1MultiDecayPending, true, '单段攻击不会消耗该效果');
  const preview = c.previewCard(0, foe.uid);
  const decay = Math.max(0, c.cfg.vehicle.accuracyDecay - c.playerSpeed() * c.cfg.vehicle.speedReduce);
  const expected = Math.round(Math.max(0.05, 1 - Math.max(0, decay - 15) / 100) * 100);
  assert.equal(Math.round(preview.hitChances[1] * 100), expected, '多段第二段命中率降低 15% 衰减');
  const seenChances = [];
  const baseHitChance = c.hitChance.bind(c);
  c.hitChance = (i, opts) => {
    const value = baseHitChance(i, opts);
    seenChances.push(value);
    return value;
  };
  c.playCard(0, foe.uid);
  assert.deepEqual(seenChances.map((v) => Math.round(v * 100)), [100, 85, 70], '实际出牌时也应用衰减减免');
  assert.equal(c.airo1MultiDecayPending, false, '多段攻击消耗该效果');
  c.playCard(0);
  assert.equal(c.airo1MultiDecayPending, false, '每回合只由首次防御卡触发');
});

test('宇宙爱罗号：独立弹头切换与加装弹头', () => {
  const make = (seed) =>
    newBattle(seed, { protagonist: 'go_hideki', mechId: 'mat_airo_space', passives: [] }).b;
  const b = make(1515);
  const handBefore = b.piles.hand.length;
  const cardsBefore = b.cardsPlayedThisTurn;
  assert.equal(b.warheadMode, null);
  assert.ok(b.viewCard({ id: 'warhead' }).text.includes('未加装'));
  b.v.energy = 9;
  assert.equal(b.setWarhead('burn').ok, true);
  assert.equal(b.v.energy, 7, '弹头切换消耗 2 能量，但不算出牌');
  assert.equal(b.piles.hand.length, handBefore);
  assert.equal(b.cardsPlayedThisTurn, cardsBefore);
  assert.equal(b.warheadMode, 'burn');
  assert.ok(b.viewCard({ id: 'warhead' }).text.includes('燃烧弹'));
  assert.equal(b.setWarhead('burn').ok, false, '不能重复切换同一弹头');
  assert.equal(b.setWarhead('freeze').ok, true);
  assert.equal(b.v.energy, 5);
  assert.equal(b.setWarhead('electric').ok, true);
  assert.equal(b.v.energy, 3);
  assert.ok(b.viewCard({ id: 'warhead' }).text.includes('电击弹'));
  b.beginPlayerTurn();
  assert.equal(b.warheadMode, 'electric', '弹头持续到战斗结束');
  b.v.energy = 1;
  assert.equal(b.setWarhead('burn').ok, false, '能量不足不能切换');

  const burn = make(1516);
  burn.v.energy = 9;
  burn.setWarhead('burn');
  const bf = burn.enemies[0];
  Object.assign(bf, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  burn.rng.next = () => 0;
  burn.piles.hand = [{ uid: 'w1', id: 'warhead', mode: 'vehicle' }];
  burn.playCard(0, bf.uid);
  assert.equal(bf.hp, 95);
  assert.equal(bf.statuses.poison, 5, '燃烧弹 3 层 + 潜艇侦察额外 2 层');

  const burn2 = make(1517);
  burn2.v.energy = 9;
  burn2.setWarhead('burn');
  const bf2 = burn2.enemies[0];
  Object.assign(bf2, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  bf2.statuses.poison = 1;
  burn2.rng.next = () => 0;
  burn2.piles.hand = [{ uid: 'w2', id: 'warhead', mode: 'vehicle' }];
  burn2.playCard(0, bf2.uid);
  assert.equal(bf2.statuses.poison, 4, '已有炙蚀时只施加基础 3 层');

  const freeze = make(1518);
  freeze.v.energy = 9;
  freeze.setWarhead('freeze');
  const ff = freeze.enemies[0];
  Object.assign(ff, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  freeze.rng.next = () => 0.15;
  freeze.piles.hand = [{ uid: 'w3', id: 'warhead', mode: 'vehicle' }];
  freeze.playCard(0, ff.uid);
  assert.equal(ff.hp, 95, '施加冻结的当前攻击不吃冻结易伤');
  assert.equal(ff.statuses.freeze, 1, '无对应异常时 10% 翻倍为 20%');

  const freeze2 = make(1519);
  freeze2.v.energy = 9;
  freeze2.setWarhead('freeze');
  const ff2 = freeze2.enemies[0];
  Object.assign(ff2, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  ff2.statuses.freeze = 1;
  freeze2.rng.next = () => 0.15;
  freeze2.piles.hand = [{ uid: 'w4', id: 'warhead', mode: 'vehicle' }];
  freeze2.playCard(0, ff2.uid);
  assert.equal(ff2.statuses.freeze, 1, '已有冻结时不翻倍概率');

  const electric = make(1520);
  electric.v.energy = 9;
  electric.setWarhead('electric');
  const ef = electric.enemies[0];
  Object.assign(ef, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  electric.rng.next = () => 0.3;
  electric.piles.hand = [{ uid: 'w5', id: 'warhead', mode: 'vehicle' }];
  electric.playCard(0, ef.uid);
  assert.equal(ef.statuses.paralyze, 1, '无对应异常时 20% 翻倍为 40%');

  const none = make(1536);
  none.v.energy = 9;
  const nf = none.enemies[0];
  Object.assign(nf, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  none.rng.next = () => 0;
  none.piles.hand = [{ uid: 'w0', id: 'warhead', mode: 'vehicle' }];
  none.playCard(0, nf.uid);
  assert.equal(nf.hp, 95);
  assert.equal(nf.statuses.poison, undefined, '未加装弹头时没有附加异常');
  assert.equal(nf.statuses.freeze, undefined);
  assert.equal(nf.statuses.paralyze, undefined);
});

test('爱罗二号：激光炮火箭双类型结算与吉普援护', () => {
  const { b } = newBattle(1521, {
    protagonist: 'go_hideki',
    mechId: 'mat_airo2',
    passives: [],
  });
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.statuses = { energy: 2, firepower: 3 };
  b.v.energy = 9;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'lr', id: 'laser_rocket', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 75, '12+能源2 与 8+炮火3 分别结算');
  assert.equal(foe.statuses.vulnerable, 2);
  assert.equal(b.v.statuses.keen_sight, 1);

  b.v.energy = 9;
  b.piles.hand = [{ uid: 'lr2', id: 'laser_rocket', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.statuses.vulnerable, 2, '同目标每回合只触发一次');
  assert.equal(b.v.statuses.keen_sight, 1, '锐视不重复叠加');

  const { b: cross } = newBattle(1522, {
    protagonist: 'go_hideki',
    mechId: 'mat_airo2',
    passives: [],
    encounter: enc('e1_gorzan_melba'),
  });
  const [x, y] = cross.enemies;
  Object.assign(x, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  Object.assign(y, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  cross.v.energy = 9;
  cross.rng.next = () => 0;
  cross.piles.hand = [
    { uid: 'l', id: 'laser', mode: 'vehicle' },
    { uid: 'g', id: 'gyuvern_cannon', mode: 'vehicle' },
  ];
  cross.playCard(0, x.uid);
  cross.playCard(0, y.uid);
  assert.equal(x.statuses.vulnerable, undefined, '光线与火力命中不同目标不触发');
  assert.equal(y.statuses.vulnerable, undefined);
  assert.equal(cross.v.statuses.keen_sight, undefined);
});

test('防卫军战机：红色闪光炮与油罐车反击', () => {
  const make = (seed) =>
    newBattle(seed, { protagonist: 'hokuto_minami', mechId: 'tac_fighter', passives: [] }).b;
  const b = make(1523);
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 80, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.hp = Math.floor(b.v.maxHp * 0.7);
  b.v.energy = 9;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'rf', id: 'red_flash', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 70);
  assert.equal(foe.statuses.vulnerable, 1, '攻击前自身比例低于目标才破甲');

  const b2 = make(1524);
  const foe2 = b2.enemies[0];
  Object.assign(foe2, { hp: 50, maxHp: 100, def: 0, block: 0, tags: [] });
  b2.v.hp = Math.floor(b2.v.maxHp * 0.9);
  b2.v.energy = 9;
  b2.rng.next = () => 0;
  b2.piles.hand = [{ uid: 'rf2', id: 'red_flash', mode: 'vehicle' }];
  b2.playCard(0, foe2.uid);
  assert.equal(foe2.hp, 40);
  assert.equal(foe2.statuses.vulnerable, undefined);

  const { b: oil } = newBattle(1525, {
    protagonist: 'hokuto_minami',
    mechId: 'tac_fighter',
    passives: [],
    encounter: enc('e1_gorzan_melba'),
  });
  const [oa, ob] = oil.enemies;
  Object.assign(oa, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  Object.assign(ob, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  oil.v.block = 0;
  oil.v.hp = 70;
  oil.dealDamage(oil.v, 10, { attack: true, type: 'physical', attacker: oa });
  assert.equal(oil.v.hp, 60);
  assert.equal(oa.hp, 90);
  assert.equal(ob.hp, 90);
  assert.equal(oa.statuses.poison, 2);
  assert.equal(ob.statuses.poison, 2);
  assert.equal(oil.tacOilTruckUsed, true);
  oil.dealDamage(oil.v, 1, { attack: true, type: 'physical', attacker: oa });
  assert.equal(oa.hp, 90, '每场战斗只反击一次');
});

test('TAC爱罗号：特殊激光破盾条件与黑豹号支援', () => {
  const make = (seed) =>
    newBattle(seed, { protagonist: 'hokuto_minami', mechId: 'tac_airo', passives: [] }).b;
  const b = make(1526);
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 10, tags: [], statuses: {} });
  b.v.energy = 9;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'sl1', id: 'special_laser', mode: 'vehicle' }];
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 96);
  assert.equal(foe.block, 0, '没有装甲破损时正常被护盾挡住');

  const b2 = make(1527);
  const foe2 = b2.enemies[0];
  Object.assign(foe2, { hp: 100, maxHp: 100, def: 0, block: 10, tags: [], statuses: {} });
  foe2.statuses.vulnerable = 1;
  b2.v.energy = 9;
  b2.rng.next = () => 0;
  b2.piles.hand = [{ uid: 'sl2', id: 'special_laser', mode: 'vehicle' }];
  b2.playCard(0, foe2.uid);
  assert.equal(foe2.hp, 79, '14 点光线伤害吃装甲破损 +50% 后无视护盾');
  assert.equal(foe2.block, 10, '有装甲破损时无视护盾');

  const b3 = make(1528);
  const foe3 = b3.enemies[0];
  Object.assign(foe3, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  foe3.statuses.vulnerable = 2;
  b3.v.energy = 99;
  b3.rng.next = () => 0;
  b3.piles.hand = [
    { uid: 'l1', id: 'laser', mode: 'vehicle' },
    { uid: 'l2', id: 'laser', mode: 'vehicle' },
  ];
  b3.playCard(0, foe3.uid);
  assert.equal(foe3.hp, 84, '7×1.5 + 追加 6 物理');
  assert.equal(b3.tacPantherUsedThisTurn, true);
  b3.playCard(0, foe3.uid);
  assert.equal(foe3.hp, 74, '同一回合不再追加');
});

test('宇宙号：超音速飞行与鸭嘴兽全中炮火', () => {
  const make = (seed) =>
    newBattle(seed, { protagonist: 'hokuto_minami', mechId: 'tac_space', passives: [] }).b;
  const b = make(1529);
  const foe = b.enemies[0];
  Object.assign(foe, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [] });
  b.v.energy = 9;
  b.rng.next = () => 0.99;
  b.piles.hand = [
    { uid: 's1', id: 'supersonic', mode: 'vehicle' },
    { uid: 'v1', id: 'vulcan', mode: 'vehicle' },
  ];
  b.playCard(0);
  assert.equal(b.speedTemp, 3);
  assert.equal(b.supersonicNoDecayPending, true);
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 82, '超音速下两段以上都命中');
  assert.equal(b.supersonicNoDecayPending, false);

  const b2 = make(1530);
  const f2 = b2.enemies[0];
  Object.assign(f2, { hp: 500, maxHp: 500, def: 0, block: 0, tags: [] });
  b2.v.energy = 99;
  b2.rng.next = () => 0;
  b2.piles.hand = Array.from({ length: 3 }, (_, i) => ({ uid: `va${i}`, id: 'vulcan', mode: 'vehicle' }));
  b2.playCard(0, f2.uid);
  assert.equal(b2.v.statuses.firepower, 2);
  b2.playCard(0, f2.uid);
  assert.equal(b2.v.statuses.firepower, 4);
  b2.playCard(0, f2.uid);
  assert.equal(b2.v.statuses.firepower, 4, '每回合最多触发 2 次');

  const b3 = make(1531);
  const f3 = b3.enemies[0];
  Object.assign(f3, { hp: 500, maxHp: 500, def: 0, block: 0, tags: [] });
  b3.v.energy = 9;
  b3.rng.next = () => 0.8;
  b3.piles.hand = [{ uid: 'vm', id: 'vulcan', mode: 'vehicle' }];
  b3.playCard(0, f3.uid);
  assert.equal(b3.v.statuses.firepower, undefined, '有未命中的攻击段就不获得炮火');
});

test('鹰号：联排火箭弹转火、北斗溢出与银鲨炮充能', () => {
  const make = (seed, passives = []) =>
    newBattle(seed, {
      protagonist: 'hokuto_minami',
      mechId: 'tac_eagle',
      passives,
      encounter: enc('e1_gorzan_melba'),
    }).b;
  const b = make(1532);
  const [a, c] = b.enemies;
  Object.assign(a, { hp: 10, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  Object.assign(c, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  b.v.energy = 9;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'rb', id: 'rocket_barrage', mode: 'vehicle' }];
  b.playCard(0, a.uid);
  assert.equal(a.alive, false);
  assert.equal(c.hp, 84, '剩余两段自动转火最低耐久存活敌人');

  const g = make(1533, ['grudge']);
  const [ga, gc] = g.enemies;
  Object.assign(ga, { hp: 5, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  Object.assign(gc, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  g.v.energy = 9;
  g.rng.next = () => 0;
  g.piles.hand = [{ uid: 'rb2', id: 'rocket_barrage', mode: 'vehicle' }];
  g.playCard(0, ga.uid);
  assert.equal(ga.alive, false);
  assert.equal(gc.hp, 70, '只把实际击杀段的 3 点溢出翻倍为 6，不提前计算未发射的火箭弹');

  const trio = newBattle(1535, {
    protagonist: 'hokuto_minami',
    mechId: 'tac_eagle',
    passives: [],
    encounter: enc('e4_zoga_trio'),
  }).b;
  const [ta, tb, tc] = trio.enemies;
  Object.assign(ta, { hp: 5, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  Object.assign(tb, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  Object.assign(tc, { hp: 50, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  trio.v.energy = 9;
  trio.rng.next = () => 0;
  trio.piles.hand = [{ uid: 'rb3', id: 'rocket_barrage', mode: 'vehicle' }];
  trio.playCard(0, ta.uid);
  assert.equal(ta.alive, false);
  assert.equal(tc.hp, 26, '转火耐久最低的存活敌人');
  assert.equal(tb.hp, 100, '不会转火到耐久更高的敌人');

  const s = make(1534);
  const sf = s.enemies[0];
  Object.assign(sf, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  s.v.energy = 99;
  s.rng.next = () => 0;
  s.piles.hand = Array.from({ length: 3 }, (_, i) => ({ uid: `vb${i}`, id: 'vulcan', mode: 'vehicle' }));
  s.playCard(0, sf.uid);
  assert.equal(s.tacEagleCharge, 3);
  s.playCard(0, sf.uid);
  assert.equal(s.tacEagleFiredThisTurn, true);
  assert.equal(s.tacEagleCharge, 0, '发射后扣除 6 次计数，协战自身不计入充能');
  assert.equal(sf.hp, 952);
  s.playCard(0, sf.uid);
  assert.equal(s.tacEagleCharge, 3);
  assert.equal(sf.hp, 934, '同一回合只发射一次');
  s.beginPlayerTurn();
  s.v.energy = 99;
  s.piles.hand = [{ uid: 'vb_next', id: 'vulcan', mode: 'vehicle' }];
  s.playCard(0, sf.uid);
  assert.equal(s.tacEagleFiredThisTurn, true, '充能跨回合保留并再次发射');
  assert.equal(s.tacEagleCharge, 0);
  assert.equal(sf.hp, 904);
});

test('东光太郎与凤源：四阶机体路线、机体卡组与专属卡配置', () => {
  const mechs = new Map(db.config.mechs.map((m) => [m.id, m]));
  assert.equal(db.config.mechs.length, 64, '原 56 台 + 日比野未来 / 迫水真吾各四台机体');
  assert.deepEqual(
    db.config.protagonists.find((p) => p.id === 'higashi_kotaro').mechs,
    ['zat_andromeda', 'zat_tsubame', 'zat_condor', 'zat_whale']
  );
  assert.deepEqual(
    db.config.protagonists.find((p) => p.id === 'ohtori_gen').mechs,
    ['mac_f106', 'mac_3', 'mac_2', 'mac_1']
  );
  const expected = [
    ['zat_andromeda', '安德罗米达', 1, 140, 3, 5, 3, 'zat_dragon', '飞龙直升机武器运输', ['photon_beam']],
    ['zat_tsubame', '燕子号', 2, 165, 3, 5, 3, 'zat_patrol', '兔熊巡逻车突击', ['aerial_flip']],
    ['zat_condor', '神鹰号', 3, 185, 3, 5, 4, 'zat_wolf777', '野狼777放电牵制', ['heat_ray']],
    ['zat_whale', '天鲸号', 4, 215, 4, 5, 4, 'zat_chem_lab', '内置化学分析室', ['box_missile', 'grapple']],
    ['mac_f106', 'F-106战斗机', 1, 105, 3, 5, 3, 'mac_sortie', '多机出动', ['missile_cluster']],
    ['mac_3', '麦基三号', 2, 130, 3, 5, 3, 'mac_mole', 'MAC鼹鼠号奔赴地下', ['self_destruct']],
    ['mac_2', '麦基二号', 3, 155, 3, 5, 4, 'mac_heli', 'MAC直升机道具运输', ['mac2_separate', 'mac2_combine', 'mac2_laser_missile', 'mac2_wide_strike']],
    ['mac_1', '麦基一号', 4, 185, 4, 5, 4, 'mac_shark', 'MAC鲨鱼号潜入海底', ['photon_engine', 'uranium_load', 'un105x_bomb']],
  ];
  for (const [id, name, tier, maxHp, energy, draw, fuelBase, assistId, assistName, special] of expected) {
    const m = mechs.get(id);
    assert.ok(m, `缺少机体 ${id}`);
    assert.equal(m.name, name);
    assert.equal(m.tier, tier);
    assert.equal(m.maxHp, maxHp);
    assert.equal(m.energy, energy);
    assert.equal(m.draw, draw);
    assert.equal(m.fuelBase, fuelBase);
    assert.equal(m.assist.id, assistId);
    assert.equal(m.assist.name, assistName);
    assert.deepEqual(m.special, special);
  }
  assert.deepEqual(mechs.get('zat_andromeda').deck, [
    'vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'photon_beam',
  ]);
  assert.deepEqual(mechs.get('zat_tsubame').deck, [
    'vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'aerial_flip', 'aerial_flip',
  ]);
  assert.deepEqual(mechs.get('zat_condor').deck, [
    'vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'napalm', 'heat_ray',
  ]);
  assert.deepEqual(mechs.get('zat_whale').deck, [
    'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'napalm', 'box_missile', 'grapple',
  ]);
  assert.deepEqual(mechs.get('mac_f106').deck, [
    'vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile_cluster',
  ]);
  assert.deepEqual(mechs.get('mac_3').deck, [
    'vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'self_destruct',
  ]);
  assert.deepEqual(mechs.get('mac_2').deck, [
    'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'mac2_separate', 'mac2_laser_missile',
  ]);
  assert.deepEqual(mechs.get('mac_1').deck, [
    'vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'photon_engine', 'uranium_load', 'un105x_bomb',
  ]);
  assert.equal(mechs.get('mac_2').assistSeparated.id, 'mac_cross');
  assert.equal(mechs.get('mac_2').assistSeparated.name, 'α号与β号交叉掩护');

  const card = (id) => db.cards.get(id);
  assert.equal(card('photon_beam').damageType, 'light');
  assert.equal(card('photon_beam').cost, 1);
  assert.equal(card('aerial_flip').type, 'skill');
  assert.equal(card('heat_ray').cost, 2);
  assert.equal(card('box_missile').effects[1].ifTargetStatus, 'imbalance');
  assert.equal(card('grapple').cost, 1);
  assert.equal(card('missile_cluster').effects[0].type, 'damage_random');
  assert.equal(card('self_destruct').minHp, 11);
  assert.equal(card('self_destruct').exhaust, true);
  for (const id of ['mac2_separate', 'mac2_combine']) {
    assert.equal(card(id).type, 'skill');
    assert.equal(card(id).cost, 1);
    assert.ok(!card(id).exhaust, `${id} 不应具有消耗属性`);
  }
  assert.equal(card('mac2_laser_missile').cost, 2);
  assert.equal(card('mac2_wide_strike').cost, 2);
  assert.equal(card('photon_engine').minFuel, 2);
  assert.equal(card('photon_engine').exhaust, true);
  assert.equal(card('uranium_load').exhaust, true);
  assert.equal(card('un105x_bomb').cost, 3);
  assert.equal(card('un105x_bomb').exhaust, true);
});

test('安德罗米达：光子能量束与飞龙直升机武器运输', () => {
  const { b } = newBattle(2000, { protagonist: 'higashi_kotaro', mechId: 'zat_andromeda', passives: [] });
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  b.v.energy = 99;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'pb_first', id: 'photon_beam', mode: 'vehicle' }];
  b.playCard(0, e.uid);
  assert.equal(b.v.statuses.energy, undefined, '本回合没使用火力攻击卡时不给能源');

  b.piles.hand = [
    { uid: 'fire_first', id: 'vulcan', mode: 'vehicle' },
    { uid: 'pb_second', id: 'photon_beam', mode: 'vehicle' },
  ];
  b.playCard(0, e.uid);
  assert.equal(b.usedFirepowerAttackThisTurn, true, '火神炮属于火力攻击卡');
  b.playCard(0, e.uid);
  assert.equal(b.v.statuses.energy, 2, '造成伤害后获得 2 层能源');

  const fired = newBattle(2001, { protagonist: 'higashi_kotaro', mechId: 'zat_andromeda', passives: [] });
  const f = fired.b;
  f.fuel = 1;
  f.v.energy = 0;
  f.enemyPhase = () => {};
  f.rng.next = () => 0;
  f.piles.hand = [];
  f.piles.discard = [
    { uid: 'fuel_rec', id: 'vulcan', mode: 'vehicle' },
    { uid: 'fuel_laser', id: 'laser', mode: 'vehicle' },
  ];
  f.endTurn();
  assert.equal(f.refueling, true, '燃油耗尽进入补给回合');
  assert.equal(f.piles.hand[0]?.uid, 'fuel_rec', '随机回收弃牌堆中的火力攻击卡');
  assert.equal(f.piles.discard.some((c) => c.uid === 'fuel_rec'), false, '回收的牌离开弃牌堆');
  const marker = f.piles.hand[0].keepThroughRefuelTurn;
  assert.equal(marker, f.turn, '标记用于当前补给回合');
  f.endTurn();
  assert.equal(f.refueling, false, '补给完成');
  assert.ok(f.piles.hand.some((c) => c.uid === 'fuel_rec'), '回收的牌撑过补给回合，留给下一个可行动回合');
});

test('燕子号：兔熊巡逻车突击与空中翻筋斗', () => {
  const { b } = newBattle(2002, { protagonist: 'higashi_kotaro', mechId: 'zat_tsubame', passives: [] });
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  b.v.energy = 99;
  b.hitChance = () => 0.2;
  b.rng.next = () => 0.9;
  b.piles.hand = [
    { uid: 'miss_1', id: 'vulcan', mode: 'vehicle' },
    { uid: 'miss_2', id: 'vulcan', mode: 'vehicle' },
  ];
  b.playCard(0, e.uid);
  b.playCard(0, e.uid);
  assert.equal(e.hp, 992, '每回合首次未命中追加 8 点物理伤害，且只追一次');
  assert.equal(b.zatTsubameMissUsedThisTurn, true);

  const hit = newBattle(2003, { protagonist: 'higashi_kotaro', mechId: 'zat_tsubame', passives: [] }).b;
  const target = hit.enemies[0];
  Object.assign(target, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  hit.v.hp = 100;
  hit.v.block = 0;
  hit.nextEnemyDodgeChances = [40];
  hit.rng.next = () => 0;
  target.move = { id: 'dodge_test', name: '测试攻击', intent: 'attack', damage: 10, times: 2 };
  target.plans = [target.move];
  hit.enemyAct(target);
  assert.equal(hit.v.hp, 100, '多段攻击作为一次攻击整体闪避');
  assert.equal(hit.nextEnemyDodgeChances.length, 0, '闪避判定消耗一次机会');

  const fail = newBattle(2004, { protagonist: 'higashi_kotaro', mechId: 'zat_tsubame', passives: [] }).b;
  const failTarget = fail.enemies[0];
  Object.assign(failTarget, { hp: 100, maxHp: 100, def: 0, block: 0, tags: [], statuses: {} });
  fail.v.hp = 100;
  fail.v.block = 0;
  fail.nextEnemyDodgeChances = [40];
  fail.rng.next = () => 0.99;
  failTarget.move = { id: 'dodge_fail', name: '测试攻击', intent: 'attack', damage: 10, times: 2 };
  failTarget.plans = [failTarget.move];
  fail.enemyAct(failTarget);
  assert.equal(fail.v.hp, 80, '没闪避时正常承受全部伤害');
  assert.equal(fail.nextEnemyDodgeChances.length, 0);
});

test('神鹰号：野狼777放电牵制与热能光束发射器', () => {
  const { b } = newBattle(2005, { protagonist: 'higashi_kotaro', mechId: 'zat_condor', passives: [] });
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  b.v.energy = 99;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'nap_condor', id: 'napalm', mode: 'vehicle' }];
  b.playCard(0, e.uid);
  assert.equal(e.statuses.poison, 4, '凝固汽油弹 3 层 + 首次施加额外 1 层');
  assert.equal(e.statuses.paralyze, 1, '25% 麻痹（固定随机数下触发）');
  assert.equal(b.condorPoisonUsedThisTurn, true);

  const grow = newBattle(2006, { protagonist: 'higashi_kotaro', mechId: 'zat_condor', passives: [] });
  const g = grow.b;
  const ge = g.enemies[0];
  Object.assign(ge, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  g.v.energy = 99;
  g.rng.next = () => 0;
  g.condorPoisonUsedThisTurn = true;
  ge.statuses.poison = 3;
  g.piles.hand = [{ uid: 'heat_grow', id: 'heat_ray', mode: 'vehicle' }];
  g.playCard(0, ge.uid);
  assert.equal(ge.hp, 982, '热能光束发射器造成 18 点光线伤害');
  assert.equal(ge.statuses.poison, 4, '已有 3 层炙蚀增加 50%（向下取整）为 1 层');

  const none = newBattle(2007, { protagonist: 'higashi_kotaro', mechId: 'zat_condor', passives: [] });
  const na = none.b;
  const ne = na.enemies[0];
  Object.assign(ne, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  na.v.energy = 99;
  na.rng.next = () => 0;
  na.piles.hand = [{ uid: 'heat_none', id: 'heat_ray', mode: 'vehicle' }];
  na.playCard(0, ne.uid);
  assert.equal(ne.statuses.poison, undefined, '目标没有炙蚀时不施加');
  assert.equal(na.condorPoisonUsedThisTurn, false, '没有施加炙蚀就不触发野狼777');
});

test('天鲸号：内置化学分析室与箱型导弹 / 钩锁', () => {
  const { b } = newBattle(2008, { protagonist: 'higashi_kotaro', mechId: 'zat_whale', passives: [] });
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  e.statuses.poison = 1;
  e.statuses.imbalance = 2;
  b.v.energy = 99;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'chem_vulcan', id: 'vulcan', mode: 'vehicle' }];
  b.piles.draw = [
    { uid: 'chem_laser', id: 'laser', mode: 'vehicle' },
    { uid: 'chem_skill', id: 'evade', mode: 'vehicle' },
  ];
  b.playCard(0, e.uid);
  const drawn = b.piles.hand.find((c) => c.uid === 'chem_skill');
  assert.ok(drawn, '从抽牌堆随机抽到技能卡');
  assert.equal(drawn.discountTurn, b.turn, '费用降低只在本回合生效');
  assert.equal(b.costOf(drawn), 0, '防御机动 1 费本回合降为 0 费');
  assert.equal(b.piles.hand.some((c) => c.id === 'laser'), false, '不会抽到非技能卡');
  assert.equal(b.zatChemUsedThisTurn, true);

  const box = newBattle(2009, { protagonist: 'higashi_kotaro', mechId: 'zat_whale', passives: [] });
  const be = box.b.enemies[0];
  Object.assign(be, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: { imbalance: 2 } });
  box.b.v.energy = 99;
  box.b.rng.next = () => 0;
  box.b.piles.hand = [{ uid: 'box_test', id: 'box_missile', mode: 'vehicle' }];
  box.b.playCard(0, be.uid);
  assert.equal(be.hp, 982, '箱型导弹 9×2');
  assert.equal(be.statuses.poison, 3, '失衡目标额外施加 3 层炙蚀');

  const grapple = newBattle(2010, { protagonist: 'higashi_kotaro', mechId: 'zat_whale', passives: [] });
  const g = grapple.b;
  const ge = g.enemies[0];
  Object.assign(ge, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  g.v.energy = 99;
  g.rng.next = () => 0;
  g.piles.hand = [{ uid: 'grapple_test', id: 'grapple', mode: 'vehicle' }];
  g.playCard(0, ge.uid);
  assert.equal(ge.hp, 992);
  assert.equal(ge.statuses.imbalance, 2);
  assert.equal(g.v.block, 6);
});

test('F-106战斗机：多机出动与导弹集群打击', () => {
  const { b } = newBattle(2011, {
    protagonist: 'ohtori_gen',
    mechId: 'mac_f106',
    passives: [],
    bonds: ['bond_a', 'bond_b', 'bond_c', 'bond_d'],
  });
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  b.rng.next = () => 0;
  b.beginPlayerTurn();
  assert.equal(b.turn, 2);
  assert.equal(e.hp, 994, '4 + 4 位羁绊带来的 2 点额外伤害');
  assert.equal(b.macSortieUsed, true);
  b.beginPlayerTurn();
  assert.equal(e.hp, 994, '每场战斗只在第 2 回合开始时触发一次');

  const split = newBattle(2012, {
    protagonist: 'ohtori_gen',
    mechId: 'mac_f106',
    passives: [],
    encounter: enc('e1_gorzan_melba'),
  });
  const s = split.b;
  const [s1, s2] = s.enemies;
  for (const t of [s1, s2]) Object.assign(t, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  s.v.energy = 99;
  s.rng.next = () => 0;
  s.hitChance = () => 1;
  const origPick = s.rng.pick.bind(s.rng);
  let cycle = 0;
  s.rng.pick = (list) => {
    if (list.length === 2 && list.includes(s1) && list.includes(s2)) return list[(cycle++ % 2)];
    return origPick(list);
  };
  s.piles.hand = [{ uid: 'cluster_split', id: 'missile_cluster', mode: 'vehicle' }];
  s.playCard(0);
  assert.equal(s1.hp, 985, '第 1 / 3 / 5 段独立选中敌人 1');
  assert.equal(s2.hp, 990, '第 2 / 4 段独立选中敌人 2');

  const decay = newBattle(2013, { protagonist: 'ohtori_gen', mechId: 'mac_f106', passives: [] }).b;
  const d = decay.enemies[0];
  Object.assign(d, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  decay.v.energy = 99;
  decay.rng.next = () => 0.5;
  decay.hitChance = (i) => (i === 0 ? 1 : 0);
  decay.piles.hand = [{ uid: 'cluster_decay', id: 'missile_cluster', mode: 'vehicle' }];
  decay.playCard(0);
  assert.equal(d.hp, 995, '第一段命中，后续段按正常连射命中率全部落空');
  assert.equal(decay.cardMissesThisCard, 4);
});

test('麦基三号：自爆突击与MAC鼹鼠号奔赴地下', () => {
  const { b } = newBattle(2014, {
    protagonist: 'ohtori_gen',
    mechId: 'mac_3',
    passives: ['lion_eye'],
  });
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  b.v.energy = 99;
  b.v.hp = 11;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'boom', id: 'self_destruct', mode: 'vehicle' }];
  b.playCard(0, e.uid);
  assert.equal(b.v.hp, 1, '自身失去 10 点耐久');
  assert.equal(e.hp, 976, '对目标造成 24 点物理伤害');
  assert.equal(b.v.statuses.keen_sight, undefined, '主动损失不触发闪光的雄狮之瞳');
  assert.ok(b.piles.exhaust.some((c) => c.uid === 'boom'));

  b.v.hp = 10;
  b.piles.hand = [{ uid: 'boom_low', id: 'self_destruct', mode: 'vehicle' }];
  const low = b.canPlay(0);
  assert.equal(low.ok, false);
  assert.match(low.reason, /耐久不足 11 点/);

  const mole = newBattle(2015, { protagonist: 'ohtori_gen', mechId: 'mac_3', passives: [] }).b;
  const enemy = mole.enemies[0];
  Object.assign(enemy, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  mole.v.hp = 100;
  mole.v.block = 0;
  mole.rng.next = () => 0;
  mole.dealDamage(mole.v, 5, { attack: true, attacker: enemy, type: 'physical' });
  assert.deepEqual(mole.bonusHand, [], '单次损失不足 10 点不触发');
  mole.dealDamage(mole.v, 10, { attack: true, attacker: enemy, type: 'physical' });
  assert.deepEqual(mole.bonusHand, ['evade']);
  mole.dealDamage(mole.v, 10, { attack: true, attacker: enemy, type: 'physical' });
  assert.deepEqual(mole.bonusHand, ['evade'], '每回合首次触发');
  mole.beginPlayerTurn();
  assert.ok(mole.piles.hand.some((c) => c.temp && c.id === 'evade'), '下回合开始加入临时防御机动');
});

test('麦基二号：形态切换、卡牌替换与跨战斗保留', () => {
  const { run, b } = newBattle(2016, {
    protagonist: 'ohtori_gen',
    mechId: 'mac_2',
    passives: [],
  });
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  assert.equal(b.mac2Form, 'combined');
  assert.equal(b.assistId(), 'mac_heli');
  b.v.energy = 9;
  b.v.hp = 123;
  b.fuel = 2;
  b.rng.next = () => 0;
  b.mac2HeliUsedThisTurn = true;
  b.piles.hand = [
    { uid: 'sep_play', id: 'mac2_separate', mode: 'vehicle' },
    { uid: 'lm_hand', id: 'mac2_laser_missile', mode: 'vehicle' },
  ];
  b.piles.draw = [{ uid: 'ws_draw', id: 'mac2_wide_strike', mode: 'vehicle' }];
  b.piles.discard = [{ uid: 'cmb_discard', id: 'mac2_combine', mode: 'vehicle' }];
  b.playCard(0);
  assert.equal(b.mac2Form, 'separated');
  assert.equal(b.assistId(), 'mac_cross');
  assert.equal(run.mac2Form, 'separated');
  assert.equal(b.piles.hand[0].id, 'mac2_wide_strike');
  assert.equal(b.piles.draw[0].id, 'mac2_laser_missile');
  assert.ok(b.piles.discard.some((c) => c.uid === 'sep_play' && c.id === 'mac2_combine'));
  assert.equal(b.v.hp, 123, '不恢复耐久');
  assert.equal(b.piles.hand.length, 1);
  assert.equal(b.v.energy, 8, '只支付卡牌本身的 1 点费用');
  assert.equal(b.fuel, 2, '不恢复燃油');
  assert.equal(b.mac2HeliUsedThisTurn, true, '不重置协战触发次数');
  assert.deepEqual(
    run.deck.filter((c) => c.id.startsWith('mac2_')).map((c) => c.id).sort(),
    ['mac2_combine', 'mac2_wide_strike']
  );

  const next = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(42) });
  next.start();
  next.critChanceOf = () => 0;
  assert.equal(next.mac2Form, 'separated');
  assert.equal(next.assistId(), 'mac_cross');
  const nextCards = next.piles.draw.concat(next.piles.hand, next.piles.discard)
    .map((c) => c.id)
    .filter((id) => id.startsWith('mac2_'))
    .sort();
  assert.deepEqual(nextCards, ['mac2_combine', 'mac2_wide_strike']);
  const saved = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
  assert.equal(saved.mac2Form, 'separated');
  assert.ok(saved.deck.some((c) => c.id === 'mac2_combine'));
});

test('麦基二号：合体与分离形态协战', () => {
  const { b } = newBattle(2017, {
    protagonist: 'ohtori_gen',
    mechId: 'mac_2',
    passives: [],
  });
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  b.v.energy = 99;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'heli_lm', id: 'mac2_laser_missile', mode: 'vehicle' }];
  b.piles.discard = [{ uid: 'heli_evade', id: 'evade', mode: 'vehicle' }];
  b.playCard(0, e.uid);
  assert.ok(b.piles.hand.some((c) => c.uid === 'heli_evade'), '首次使用 2 费攻击卡回收技能卡');
  assert.equal(b.mac2HeliUsedThisTurn, true);

  b.piles.hand = [{ uid: 'heli_lm2', id: 'mac2_laser_missile', mode: 'vehicle' }];
  b.piles.discard.push({ uid: 'heli_evade2', id: 'evade', mode: 'vehicle' });
  b.playCard(0, e.uid);
  assert.ok(b.piles.discard.some((c) => c.uid === 'heli_evade2'), '同一回合只回收一次');

  const cross = newBattle(2018, {
    protagonist: 'ohtori_gen',
    mechId: 'mac_2',
    passives: [],
    encounter: enc('e1_gorzan_melba'),
  });
  const c = cross.b;
  const [c1, c2] = c.enemies;
  for (const t of [c1, c2]) Object.assign(t, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  c.switchMac2Form('separated');
  c.v.energy = 99;
  c.rng.next = () => 0;
  c.v.block = 0;
  c.piles.hand = [{ uid: 'cross_wide', id: 'mac2_wide_strike', mode: 'vehicle' }];
  c.playCard(0);
  assert.equal(c.v.block, 8, '群体攻击命中 2 名不同敌人，获得 8 点护盾');
  assert.equal(c.mac2CrossUsedThisTurn, true);
});

test('麦基一号：光子力引擎、铀燃料装填与鲨鱼号护盾', () => {
  const { b } = newBattle(2019, {
    protagonist: 'ohtori_gen',
    mechId: 'mac_1',
    passives: [],
  });
  b.v.energy = 99;
  b.fuel = 1;
  b.piles.hand = [{ uid: 'engine_low', id: 'photon_engine', mode: 'vehicle' }];
  const low = b.canPlay(0);
  assert.equal(low.ok, false);
  assert.match(low.reason, /燃油不足 2 点/);

  b.fuel = 4;
  b.rng.next = () => 0;
  b.piles.hand = [{ uid: 'engine_play', id: 'photon_engine', mode: 'vehicle' }];
  b.piles.draw = [
    { uid: 'engine_d1', id: 'evade', mode: 'vehicle' },
    { uid: 'engine_d2', id: 'evade', mode: 'vehicle' },
    { uid: 'engine_d3', id: 'evade', mode: 'vehicle' },
  ];
  b.playCard(0);
  assert.equal(b.fuel, 3, '额外消耗 1 点剩余燃油');
  assert.equal(b.speedTemp, 4);
  assert.equal(b.piles.hand.length, 3, '抽 3 张牌');
  assert.ok(b.piles.exhaust.some((c) => c.uid === 'engine_play'));

  const u = newBattle(2020, { protagonist: 'ohtori_gen', mechId: 'mac_1', passives: [] });
  const ub = u.b;
  const ue = ub.enemies[0];
  Object.assign(ue, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  ub.v.energy = 99;
  ub.rng.next = () => 0;
  ub.piles.hand = [
    { uid: 'uranium_1', id: 'uranium_load', mode: 'vehicle' },
    { uid: 'bomb_1', id: 'un105x_bomb', mode: 'vehicle' },
  ];
  ub.playCard(0);
  assert.equal(ub.macUraniumLoaded, true);
  assert.equal(ub.v.statuses.firepower, 3);
  ub.playCard(0);
  assert.equal(ue.statuses.poison, 6, '装填后 UN-105X 炸弹的炙蚀提高至 6 层');
  assert.equal(ub.macUraniumLoaded, false, '使用后消耗装填效果');

  const noLoad = newBattle(2021, { protagonist: 'ohtori_gen', mechId: 'mac_1', passives: [] });
  const nb = noLoad.b;
  const ne = nb.enemies[0];
  Object.assign(ne, { hp: 1000, maxHp: 1000, def: 0, block: 0, tags: [], statuses: {} });
  nb.v.energy = 99;
  nb.rng.next = () => 0;
  nb.piles.hand = [{ uid: 'bomb_plain', id: 'un105x_bomb', mode: 'vehicle' }];
  nb.playCard(0);
  assert.equal(ne.statuses.poison, 3, '未装填时只施加 3 层炙蚀');

  const order = newBattle(2022, {
    protagonist: 'ohtori_gen',
    mechId: 'mac_1',
    passives: ['king_miracle'],
  });
  const ob = order.b;
  const oe = ob.enemies[0];
  Object.assign(oe, { hp: 1000, maxHp: 1000, def: 0, block: 50, tags: [], statuses: {} });
  ob.v.block = 0;
  ob.beginPlayerTurn = () => {};
  ob.enemyPhase = () => {};
  ob.endTurn();
  assert.equal(ob.v.block, 15, 'MAC鲨鱼号仍在奇迹前按敌方当前 50 护盾记录 15 点自身护盾');
  assert.equal(oe.hp, 1000, '本回合没有发生护盾清零：奥特之王的奇迹不造成伤害');
  assert.equal(oe.block, 50, '新口径下不清理回合结束仍存在的护盾');
  // 两者共存：护盾先被清零（记录 50）→ MAC鲨鱼号读取的是当前 0 盾不再给盾，奇迹按记录结算 50
  const order2 = newBattle(2023, {
    protagonist: 'ohtori_gen',
    mechId: 'mac_1',
    passives: ['king_miracle'],
  });
  const ob2 = order2.b;
  const oe2 = ob2.enemies[0];
  Object.assign(oe2, { hp: 1000, maxHp: 1000, def: 0, block: 50, tags: [], statuses: {} });
  ob2.v.block = 0;
  ob2.beginPlayerTurn = () => {};
  ob2.enemyPhase = () => {};
  ob2.dealDamage(oe2, 50, { type: 'physical' }); // 50 点伤害被 50 护盾全部吸收 → 首次清零，记录 50
  assert.equal(oe2.block, 0);
  assert.equal(oe2.kingMiraclePending, 50);
  ob2.endTurn();
  assert.equal(ob2.v.block, 0, '护盾清零后 MAC鲨鱼号读取当前 0 盾，不再获得自身护盾');
  assert.equal(oe2.hp, 950, '奥特之王的奇迹按清零瞬间记录的 50 点结算');
});

// ---------- 矢的猛：六位专属羁绊、四阶机体、爱迪模板 ----------

test('矢的猛：四阶机体配置、专属卡组与爱迪耐久倍率', () => {
  const yamato = db.config.protagonists.find((p) => p.id === 'yamato_takeshi');
  assert.deepEqual(yamato.mechs, ['ugm_space7', 'ugm_sky', 'ugm_silver_eagle', 'ugm_mothership']);
  assert.equal(yamato.locked, false, '矢的猛已可解锁 / 试用');
  assert.equal(ultraByName(db, '爱迪奥特曼'), db.config.eighty, '爱迪模板已登记');
  assert.equal(db.config.eighty.hpMultiplier, 1.5, '爱迪统一 1.5 倍机体最大耐久');

  const mechs = new Map(db.config.mechs.map((m) => [m.id, m]));
  const rows = [
    ['ugm_space7', 1, 160, 3, 5, 3, 13],
    ['ugm_sky', 2, 160, 3, 5, 3, 10],
    ['ugm_silver_eagle', 3, 180, 3, 5, 4, 10],
    ['ugm_mothership', 4, 260, 4, 5, 4, 10],
  ];
  for (const [id, tier, hp, energy, draw, fuel, deckSize] of rows) {
    const m = mechs.get(id);
    assert.ok(m, id);
    assert.equal(m.tier, tier);
    assert.equal(m.maxHp, hp);
    assert.equal(m.energy, energy);
    assert.equal(m.draw, draw);
    assert.equal(m.fuelBase, fuel);
    assert.equal(m.deck.length, deckSize, `${id} 初始卡组数量`);
    for (const cardId of m.special || []) assert.ok(db.cards.has(cardId), `${id} 特有卡 ${cardId} 不存在`);
  }
  assert.deepEqual(mechs.get('ugm_space7').deck.filter((id) => ['vulcan', 'laser', 'missile'].includes(id)), [], '太空七号不放常规输出卡');
  assert.equal(mechs.get('ugm_space7').deck.filter((id) => id === 'amoeba_overflow').length, 4);
  assert.ok(mechs.get('ugm_space7').special.includes('amoeba_overflow'));
  assert.ok(mechs.get('ugm_silver_eagle').special.includes('silver_eagle_merge'));
  assert.equal(mechs.get('ugm_mothership').assist.handLimitBonus, 2);
  assert.equal(db.config.eighty.decks.eighty.length, 12, '爱迪 12 张卡');

  // 未强化时爱迪生命 = 机体最大耐久 × 1.5
  for (const [mech, expected] of [
    ['ugm_space7', 240],
    ['ugm_sky', 240],
    ['ugm_silver_eagle', 270],
    ['ugm_mothership', 390],
  ]) {
    const run = new Run(db, 1, { protagonist: 'yamato_takeshi', mechId: mech, bonds: [], passives: [] });
    assert.equal(run.tigaMaxHp, expected, `${mech} 的爱迪最大耐久`);
  }
  const mother = new Run(db, 1, { protagonist: 'yamato_takeshi', mechId: 'ugm_mothership', bonds: [], passives: [] });
  assert.equal(mother.vehicleMaxHp, 260);
  assert.equal(mother.tigaMaxHp, 390, '使用妈咪号时爱迪耐力为 390，不是 300');

  // 额外的「大和战法」在初始 10 张卡组基础上加入
  const extraRun = new Run(db, 1, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_sky',
    bonds: [],
    passives: ['yamato_art'],
  });
  assert.equal(extraRun.deck.length, 11);
  assert.equal(extraRun.deck.filter((c) => c.id === 'yamato_tactics').length, 1);

  // 解锁 / 机体路线可正常推进
  const meta = emptyMeta();
  meta.light = 10000;
  assert.equal(unlockProtagonist(meta, db, 'yamato_takeshi').ok, true, '矢的猛可用 600 光粒子解锁');
  assert.equal(currentMech(meta, db, 'yamato_takeshi').id, 'ugm_space7');
  for (const next of ['ugm_sky', 'ugm_silver_eagle', 'ugm_mothership']) {
    assert.equal(upgradeMech(meta, db, 'yamato_takeshi').mech.id, next);
  }
  assert.equal(currentMech(meta, db, 'yamato_takeshi').id, 'ugm_mothership');
  assert.equal(startingBondLimit(currentMech(meta, db, 'yamato_takeshi')), 3);
});

test('矢的猛：六条专属羁绊与六个招募事件', () => {
  const bonds = db.bondList.filter((b) => b.protagonist === 'yamato_takeshi');
  assert.equal(bonds.length, 6);
  assert.deepEqual(
    bonds.map((b) => b.id).sort(),
    ['aihara_kyoko', 'aruma', 'hoshi_ryoko', 'ito_junkichi', 'jono_megumi', 'oyama_kazuki']
  );
  for (const b of bonds) {
    assert.ok(b.abilityName && b.abilityDesc, `${b.id} 应有进阶羁绊`);
  }
  const events = db.eventList.filter((e) => e.protagonist === 'yamato_takeshi' && e.bond);
  assert.equal(events.length, 6);
  assert.ok(events.every((e) => bonds.some((b) => b.id === e.bond)), '事件对应专属羁绊');
});

test('相原京子与星凉子：阶段触发 / 变身能力 / 光线卡计数', () => {
  let { run, b } = newBattle(3001, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_sky',
    bonds: ['aihara_kyoko'],
    passives: ['live_like_human'],
  });
  assert.equal(b.v.statuses.haste, 2, '体育教师：开场 2 层加速');
  run.bondAbilities.push('aihara_kyoko');
  b.transform();
  b.takeFx();
  assert.equal(b.tiga.statuses.strength, 1);
  assert.equal(b.tiga.statuses.energy, 1);
  assert.equal(b.tiga.statuses.firepower, 2, '力量 / 能源触发像人类一样生活');

  ({ run, b } = newBattle(3002, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_sky',
    bonds: ['hoshi_ryoko'],
    passives: [],
  }));
  run.bondAbilities.push('hoshi_ryoko');
  b.v.statuses = {};
  b.v.energy = 99;
  b.piles.hand = Array.from({ length: 4 }, (_, i) => ({ uid: `r${i}`, id: 'ugm_spark_ray', mode: 'vehicle' }));
  b.piles.draw = Array.from({ length: 10 }, (_, i) => ({ uid: `rd${i}`, id: 'evade', mode: 'vehicle' }));
  const e = b.enemies[0];
  e.def = 0;
  e.hp = 999;
  e.maxHp = 999;
  b.rng.next = () => 0.99;
  b.playCard(0, e.uid);
  assert.equal(b.v.statuses.energy, 1, '每个阶段首次光线攻击卡获得 1 能源');
  for (let i = 0; i < 3; i++) {
    const idx = b.piles.hand.findIndex((c) => c.id === 'ugm_spark_ray');
    assert.ok(b.playCard(idx, e.uid).ok);
  }
  assert.equal(b.v.statuses.strength, 1, '人类机体阶段每 4 张光线攻击卡获得 1 力量');
  b.transform();
  b.takeFx();
  b.tiga.statuses = {};
  b.tiga.energy = 99;
  b.piles.hand = [{ uid: 'e1', id: 'e_sakurium', mode: 'tiga' }];
  const beforeCount = b.ryokoLightCardCount;
  b.playCard(0, b.enemies[0].uid);
  assert.equal(b.ryokoLightCardCount, beforeCount, '变身后不再累计人类阶段光线卡');
  assert.equal(b.tiga.statuses.energy, 1, '奥特曼阶段首次光线攻击卡仍可获得能源');
  assert.equal(b.tiga.statuses.strength || 0, 0, '变身后不触发人类阶段的每 4 张力量');
});

test('城野惠美与阿露玛：首次击败 / 首次减益 / 首次低耐久', () => {
  let { run, b } = newBattle(3003, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_sky',
    bonds: ['jono_megumi'],
    passives: [],
  });
  run.bondAbilities.push('jono_megumi');
  let e = b.enemies[0];
  Object.assign(e, { hp: 1, maxHp: 60, def: 0, block: 0, tags: [], statuses: {} });
  b.v.hp = 50;
  b.v.block = 0;
  b.v.energy = 99;
  b.v.statuses = {};
  b.piles.hand = [{ uid: 'k1', id: 'vulcan', mode: 'vehicle' }];
  b.rng.next = () => 0.99;
  b.playCard(0, e.uid);
  assert.equal(b.v.hp, 50 + Math.max(1, Math.floor((b.v.maxHp * 3) / 100)), '怪兽安魂曲恢复 3% 最大耐久');

  // 每个阶段首次耐久降至 30% 以下：10 护盾 + 1 爆发
  ({ run, b } = newBattle(3004, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_sky',
    bonds: ['jono_megumi'],
    passives: [],
  }));
  run.bondAbilities.push('jono_megumi');
  b.v.hp = 60;
  b.v.block = 0;
  b.v.statuses = {};
  b.dealDamage(b.v, 30, { attack: true, attacker: { tags: [], isPlayer: false, statuses: {} } });
  assert.equal(b.v.block, 10, '猛，再见了：护盾 +10');
  assert.equal(b.v.statuses.burst, 1, '猛，再见了：爆发 +1');
  b.v.hp = 60;
  b.v.block = 0;
  b.dealDamage(b.v, 30, { attack: true, attacker: { tags: [], isPlayer: false, statuses: {} } });
  assert.equal(b.v.block, 0, '同阶段第二次降至 30% 不再触发');
  assert.equal(b.v.statuses.burst, 1);

  // 阿露玛：首次受到减益抽 1；50% 以下获得力量 / 能源
  ({ run, b } = newBattle(3005, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_sky',
    bonds: ['aruma'],
    passives: [],
  }));
  run.bondAbilities.push('aruma');
  b.piles.hand = [];
  b.piles.draw = Array.from({ length: 10 }, (_, i) => ({ uid: `ad${i}`, id: 'evade', mode: 'vehicle' }));
  b.addStatus(b.v, 'weak', 1);
  assert.equal(b.piles.hand.length, 1, '冒充的妻子：首次减益抽 1 张');
  b.addStatus(b.v, 'weak', 1);
  assert.equal(b.piles.hand.length, 1, '同阶段第二次不抽');
  b.v.hp = Math.floor(b.v.maxHp * 0.6);
  b.v.block = 0;
  b.v.statuses = {};
  b.dealDamage(b.v, Math.floor(b.v.maxHp * 0.2), {
    attack: true,
    attacker: { tags: [], isPlayer: false, statuses: {} },
  });
  assert.equal(b.v.statuses.strength, 1, '50% 以下获得力量');
  assert.equal(b.v.statuses.energy, 1, '50% 以下获得能源');
  assert.equal(b.enemies[0].statuses.weakness, 2, '50% 以下令所有敌人获得 2 层虚弱');
});

test('伊藤顺吉：首次受击闪避 / 首次受眩晕下回合多抽', () => {
  const { run, b } = newBattle(3006, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_sky',
    bonds: ['ito_junkichi'],
    passives: [],
  });
  run.bondAbilities.push('ito_junkichi');
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  const e = b.enemies[0];
  e.move = { ...db.enemies.get(e.tid).moves.find((m) => m.id === 'lava') };
  b.rng.next = () => 0;
  const hp0 = b.v.hp;
  b.enemyAct(e);
  assert.equal(b.v.hp, hp0, '瞬间移动达人：每阶段首次受击 50% 闪避成功');
  e.move = { ...db.enemies.get(e.tid).moves.find((m) => m.id === 'claw') };
  b.rng.next = () => 0.99;
  b.enemyAct(e);
  assert.ok(b.v.hp < hp0, '同阶段第二次不再闪避');
  b.nextTurnDrawBonus = 0;
  b.addStatus(b.v, 'stun', 1);
  assert.equal(b.nextTurnDrawBonus, 1, '首次受眩晕，下回合额外抽 1');
  b.addStatus(b.v, 'stun', 1);
  assert.equal(b.nextTurnDrawBonus, 1, '同阶段第二次受到眩晕不再追加');
});

test('大山一树：首次装甲破损额外 +1 / 燃油耗尽不变身', () => {
  let { run, b } = newBattle(3007, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_sky',
    bonds: ['oyama_kazuki'],
    passives: [],
  });
  run.bondAbilities.push('oyama_kazuki');
  b.v.energy = 99;
  b.v.statuses = {};
  b.piles.hand = [
    { uid: 'm1', id: 'ugm_monster_analysis', mode: 'vehicle' },
    { uid: 'm2', id: 'ugm_monster_analysis', mode: 'vehicle' },
  ];
  const e = b.enemies[0];
  e.hp = 999;
  e.maxHp = 999;
  e.def = 0;
  e.statuses = {};
  b.playCard(0, e.uid);
  assert.equal(e.statuses.vulnerable, 3, '身经百战：首次施加装甲破损额外 +1');
  b.playCard(0, e.uid);
  assert.equal(e.statuses.vulnerable, 5, '同阶段第二次恢复为 2 层');

  ({ run, b } = newBattle(3008, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_mothership',
    bonds: ['oyama_kazuki'],
    passives: [],
    encounter: enc('e3_final'),
  }));
  run.bondAbilities.push('oyama_kazuki');
  b.fuel = 0;
  b.beginPlayerTurn();
  assert.equal(b.phase, 'vehicle', '燃油耗尽不触发变身');
  assert.equal(b.refueling, true, '仍进入补给回合（不豁免燃油耗尽后果）');
});

test('太空七号：阿米巴侵蚀、手牌惩罚、协战阈值与 R-1 导弹', () => {
  let { run, b } = newBattle(3009, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_space7',
    bonds: [],
    passives: [],
  });
  b.enemyPhase = () => {};
  b.v.hp = 160;
  b.v.block = 0;
  b.piles.hand = [{ uid: 'a1', id: 'amoeba_overflow', mode: 'vehicle' }];
  b.piles.discard = [];
  b.piles.draw = Array.from({ length: 30 }, (_, i) => ({ uid: `sd${i}`, id: 'evade', mode: 'vehicle' }));
  b.endTurn();
  assert.equal(b.v.hp, 160 - 3, '仅手牌阿米巴失去 3 点；阿米巴侵蚀不再按 4% 扣耐久');
  assert.ok(b.piles.discard.some((c) => c.id === 'amoeba_overflow'), '侵蚀仍将 1 张阿米巴加入弃牌堆');
  assert.ok(!b.piles.hand.some((c) => c.id === 'amoeba_overflow'), '手牌阿米巴随后正常进入弃牌堆');
  // 手牌 0 张阿米巴：不再有 4% 扣血，血量不变；仍各回合加 1 张进弃牌堆
  const zero = newBattle(3019, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_space7',
    bonds: [],
    passives: [],
  }).b;
  zero.enemyPhase = () => {};
  zero.v.hp = 160;
  zero.v.block = 0;
  zero.piles.hand = [];
  zero.piles.discard = [];
  zero.piles.draw = Array.from({ length: 30 }, (_, i) => ({ uid: `zd${i}`, id: 'evade', mode: 'vehicle' }));
  zero.endTurn();
  assert.equal(zero.v.hp, 160, '0 张手牌阿米巴时阿米巴侵蚀不扣血（不再兜底扣 1）');
  assert.equal(zero.piles.discard.filter((c) => c.id === 'amoeba_overflow').length, 1, '仍加 1 张阿米巴进弃牌堆');

  // UGM 的声援：65% / 30% 阈值
  ({ run, b } = newBattle(3010, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_space7',
    bonds: [],
    passives: [],
  }));
  b.v.hp = 160;
  b.v.block = 0;
  b.v.statuses = {};
  b.piles.hand = [{ uid: 'ah', id: 'amoeba_overflow', mode: 'vehicle' }];
  b.piles.draw = [{ uid: 'ad', id: 'amoeba_overflow', mode: 'vehicle' }, { uid: 'ax', id: 'evade', mode: 'vehicle' }];
  b.rng.next = () => 0.5;
  b.applyDirectLoss(b.v, 60, 'test');
  assert.equal(b.ugmSpaceSupport65Used, true);
  assert.equal(b.v.statuses.strength, 3, '65% 声援：力量 +3');
  assert.equal(b.v.statuses.energy, 3, '65% 声援：能源 +3');
  assert.equal(b.v.statuses.firepower, 3, '65% 声援：炮火 +3');
  assert.equal(b.v.statuses.haste, 3, '65% 声援：加速 +3');
  const amebasAfter65 = ['hand', 'draw', 'discard'].reduce(
    (n, key) => n + b.piles[key].filter((c) => c.id === 'amoeba_overflow').length,
    0
  );
  assert.equal(amebasAfter65, 1, '65% 声援随机移除 1 张阿米巴');
  b.v.hp = 50; // 50 / 160 ≈ 31%，还没到 30%
  b.v.block = 0;
  b.applyDirectLoss(b.v, 5, 'test');
  assert.equal(b.ugmSpaceSupport30Used, true);
  assert.equal(b.v.statuses.strength, 6, '30% 再次声援：力量叠到 6');
  assert.equal(b.v.statuses.energy, 6, '30% 再次声援：能源叠到 6');
  assert.equal(b.v.statuses.firepower, 6, '30% 再次声援：炮火叠到 6');
  assert.equal(b.v.statuses.haste, 6, '30% 再次声援：加速叠到 6');
  const amebasAfter30 = ['hand', 'draw', 'discard'].reduce(
    (n, key) => n + b.piles[key].filter((c) => c.id === 'amoeba_overflow').length,
    0
  );
  assert.equal(amebasAfter30, 0, '30% 声援再移除剩余 1 张阿米巴');
  // 已触发过的阈值不再重复触发
  b.applyDirectLoss(b.v, 3, 'test');
  assert.equal(b.v.statuses.strength, 6, '同场已触发的 30% 声援不再叠加');
  // 非太空七号不触发
  const other = newBattle(3020, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_sky',
    bonds: [],
    passives: [],
  }).b;
  other.v.hp = 160;
  other.v.block = 0;
  other.v.statuses = {};
  other.applyDirectLoss(other.v, 140, 'test');
  assert.equal(other.ugmSpaceSupport65Used, false);
  assert.equal(other.v.statuses.strength, undefined, '非太空七号不触发 UGM 的声援');

  // 火焰枪移除手牌中的阿米巴
  ({ run, b } = newBattle(3011, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_space7',
    bonds: [],
    passives: [],
  }));
  b.v.energy = 99;
  b.v.statuses = {};
  const foe = b.enemies[0];
  foe.hp = 500;
  foe.maxHp = 500;
  foe.def = 0;
  foe.statuses = {};
  b.piles.hand = [
    { uid: 'fg', id: 'ugm_flame_gun', mode: 'vehicle' },
    { uid: 'am', id: 'amoeba_overflow', mode: 'vehicle' },
  ];
  b.rng.next = () => 0.99;
  assert.ok(b.playCard(0, foe.uid).ok);
  assert.ok(!b.piles.hand.some((c) => c.id === 'amoeba_overflow'), 'UGM 光线枪·火焰移除 1 张手牌阿米巴');
  assert.equal(foe.statuses.poison, 2);

  // R-1 导弹：打出后消耗，下回合开始时对敌方全体造成 20 点火力伤害
  ({ run, b } = newBattle(3012, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_space7',
    bonds: [],
    passives: [],
  }));
  b.enemyPhase = () => {};
  b.v.energy = 99;
  const target = b.enemies[0];
  target.hp = 500;
  target.maxHp = 500;
  target.def = 0;
  target.block = 0;
  target.statuses = {};
  b.piles.hand = [{ uid: 'r1', id: 'ugm_r1_missile', mode: 'vehicle' }];
  b.rng.next = () => 0.99;
  assert.ok(b.playCard(0).ok);
  assert.equal(b.pendingTurnStart.length, 1);
  assert.ok(b.piles.exhaust.some((c) => c.id === 'ugm_r1_missile'), 'R-1 导弹使用后消耗');
  const hpBefore = target.hp;
  b.endTurn();
  assert.equal(b.pendingTurnStart.length, 0, '下回合开始已结算');
  assert.equal(hpBefore - target.hp, 20, 'R-1 导弹造成 20 点火力伤害');
  assert.ok(db.cards.get('ugm_r1_missile').text.includes('20 点火力伤害'), 'R-1 导弹文案同步为 20');
});

test('空中战车：奥特之父之声 / 怪兽分析摄影', () => {
  const { run, b } = newBattle(3013, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_sky',
    bonds: [],
    passives: [],
  });
  b.v.statuses = {};
  b.addStatus(b.v, 'stun', 1);
  assert.equal(b.v.statuses.strength, 1, '响彻太空的奥特之父之声：力量 +1');
  assert.equal(b.v.statuses.energy, 1, '响彻太空的奥特之父之声：能源 +1');
  assert.equal(b.v.statuses.stun, 1, '不解除异常状态');
  b.addStatus(b.v, 'freeze', 1);
  assert.equal(b.v.statuses.strength, 1, '每场战斗只触发一次');

  b.v.energy = 99;
  b.v.statuses = {};
  const foe = b.enemies[0];
  foe.def = 0;
  foe.statuses = {};
  b.piles.hand = [{ uid: 'ma', id: 'ugm_monster_analysis', mode: 'vehicle' }];
  assert.ok(b.playCard(0, foe.uid).ok);
  assert.equal(foe.statuses.vulnerable, 2);
  assert.equal(b.v.statuses.power_draw, 1);
});

test('银色雄鹰：分离合体换牌、诱敌标记、协战与跨战斗形态', () => {
  const { run, b } = newBattle(3014, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_silver_eagle',
    bonds: [],
    passives: [],
  });
  b.enemyPhase = () => {};
  assert.equal(b.silverEagleForm, 'combined');
  assert.equal(b.assistId(), 'silver_eagle_formation');

  // 合体协战：攻击命中 ≥2 层装甲破损的敌人，追加 3 点伤害（每回合一次）
  const foe = b.enemies[0];
  foe.hp = 999;
  foe.maxHp = 999;
  foe.def = 0;
  foe.block = 0;
  foe.statuses = { vulnerable: 2 };
  b.v.statuses = {};
  b.v.energy = 99;
  b.piles.hand = [{ uid: 'v1', id: 'vulcan', mode: 'vehicle' }];
  b.rng.next = () => 0.99;
  const hpBefore = foe.hp;
  b.playCard(0, foe.uid);
  assert.equal(hpBefore - foe.hp, 9 + 3, '合体协战额外 3 点（只触发一次）');
  assert.equal(b.silverFormationUsedThisTurn, true);

  // 分离：同步替换手牌 / 牌堆并切换协战；两种形态共享每回合一次的协战次数
  b.v.energy = 99;
  b.silverFormationUsedThisTurn = true;
  b.piles.hand = [
    { uid: 's1', id: 'silver_eagle_split', mode: 'vehicle' },
    { uid: 's2', id: 'silver_eagle_split', mode: 'vehicle' },
    { uid: 't1', id: 'silver_eagle_tactic', mode: 'vehicle' },
    { uid: 'j1', id: 'silver_eagle_joint', mode: 'vehicle' },
  ];
  assert.ok(b.playCard(0).ok);
  assert.equal(b.silverEagleForm, 'separated');
  assert.equal(b.assistId(), 'silver_eagle_formation_split');
  assert.deepEqual(
    b.piles.hand.map((c) => c.id).sort(),
    ['silver_eagle_dash', 'silver_eagle_lure', 'silver_eagle_merge'].sort()
  );
  assert.ok(b.piles.discard.some((c) => c.id === 'silver_eagle_merge'), '打出的分离卡替换为合体卡');
  assert.equal(run.silverEagleForm, 'separated');

  // 分离协战：首次技能卡施加装甲破损额外 +1；共享次数已用掉，所以这里只加 1
  foe.statuses = {};
  const lureIdx = b.piles.hand.findIndex((c) => c.id === 'silver_eagle_lure');
  b.playCard(lureIdx, foe.uid);
  assert.equal(foe.statuses.vulnerable, 1, '共享本回合已使用的协战次数，不再额外施加');
  assert.equal(b.silverEagleMark, foe.uid, 'β号诱敌机动标记目标');

  // α号折刀飞行：诱敌目标 24 点并无视护盾，消耗标记
  b.v.energy = 99;
  const dashIdx = b.piles.hand.findIndex((c) => c.id === 'silver_eagle_dash');
  foe.statuses = {};
  foe.block = 10;
  const beforeDash = foe.hp;
  b.playCard(dashIdx, foe.uid);
  assert.equal(beforeDash - foe.hp, 24);
  assert.equal(foe.block, 10, '无视护盾');
  assert.equal(b.silverEagleMark, null, '标记被消耗');

  // 合体：清除标记并保留形态
  b.v.energy = 99;
  const mergeIdx = b.piles.hand.findIndex((c) => c.id === 'silver_eagle_merge');
  assert.ok(mergeIdx >= 0);
  assert.ok(b.playCard(mergeIdx).ok);
  assert.equal(b.silverEagleForm, 'combined');
  assert.equal(b.assistId(), 'silver_eagle_formation');
  assert.equal(b.silverEagleMark, null);

  const restored = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
  assert.equal(restored.silverEagleForm, 'combined', '跨战斗保存当前形态');
  run.setSilverEagleForm('separated');
  const restored2 = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
  assert.equal(restored2.silverEagleForm, 'separated');
  const nextBattle = new Battle({ run: restored2, encounter: enc('e1_gorzan'), db, rng: new Rng(1) });
  assert.equal(nextBattle.silverEagleForm, 'separated', '下场战斗以保留形态进入');
});

test('宇宙妈咪号：手牌上限 +2 但不增加每回合抽牌；爱迪变身数值', () => {
  const { b } = newBattle(3015, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_mothership',
    bonds: [],
    passives: [],
  });
  assert.equal(b.handLimit(), 10, '人类机体阶段手牌上限 +2');
  assert.equal(b.piles.hand.length, 5, '每回合仍只抽 5 张');
  b.piles.draw = Array.from({ length: 20 }, (_, i) => ({ uid: `md${i}`, id: 'evade', mode: 'vehicle' }));
  b.drawCards(20);
  assert.equal(b.piles.hand.length, 10, '可保留到 10 张');

  b.transform();
  b.takeFx();
  assert.equal(b.tiga.name, '爱迪奥特曼');
  assert.equal(b.tiga.form, 'eighty');
  assert.equal(b.tiga.maxHp, 390);
  assert.equal(b.tiga.energyMax, 3);
  assert.equal(b.tiga.turnsLeft, 4);
  assert.equal(b.handLimit(), 8, '变身后妈咪号协战不再生效');
  b.tiga.statuses = {};
  b.tiga.energy = 99;
  const foe = b.enemies[0];
  foe.hp = 999;
  foe.maxHp = 999;
  foe.def = 0;
  foe.block = 0;
  foe.statuses = {};
  b.piles.hand = [{ uid: 'es', id: 'e_sakurium', mode: 'tiga' }];
  b.rng.next = () => 0.99;
  const hpBefore = foe.hp;
  b.playCard(0, foe.uid);
  assert.equal(hpBefore - foe.hp, 26, '沙库修姆光线 26 点');
});

test('夜袭队机体：燃料耗尽直接变身，不进入补给，也不按道中坠机强制结束', () => {
  withRaidMech((mech) => {
    const { run, b } = newBattle(1100, {
      protagonist: 'custom',
      ultraman: '迪迦奥特曼',
      mechId: mech.id,
      passives: [],
    });
    b.fuel = 0;
    b.beginPlayerTurn();
    assert.equal(b.phase, 'tiga', '燃油耗尽直接切换为奥特曼形态');
    assert.equal(b.refueling, false, '不进入补给回合');
    assert.equal(b.forcedTransform, false, '不是道中坠机，不强制结束本局');
    assert.equal(b.tiga.hp, b.tiga.maxHp, '首次变身耐久全满');
    assert.ok(b.log.some((line) => line.includes('夜袭队的支援到达极限，你果断变身。')));
    const transformFx = [...b.fx].reverse().find((f) => f.kind === 'transform');
    assert.equal(transformFx.prompt, '夜袭队的支援到达极限，你果断变身。');

    // 打赢后正常继续（不是救援 / 脱离）；下一场耐久未归零时还能再次靠燃油变身。
    for (const e of b.aliveEnemies()) b.dealDamage(e, 99999, { attack: true, attacker: b.tiga });
    assert.equal(b.phase, 'won');
    assert.equal(b.forcedTransform, false);
    const hp = b.tiga.hp;
    b.finish();
    assert.equal(run.ultraHp, hp, '奥特曼剩余耐久进入跨战斗继承');
    assert.equal(Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON()))).ultraHp, hp, '存档保留继承耐久');
    const next = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(77) });
    next.start();
    next.fuel = 0;
    next.beginPlayerTurn();
    assert.equal(next.phase, 'tiga', '耐久未归零时，下一次燃油耗尽仍可变身');
    assert.equal(next.tiga.hp, hp, '下一次变身继承上次的奥特曼耐久');
    assert.equal(next.forcedTransform, false);
  });
});

test('姬矢准 / 千树怜驾驶夜袭队机体：变身提示为拔出进化信赖者', () => {
  withRaidMech((mech) => {
    for (const [protagonist, seed] of [
      ['himeya_jun', 1101],
      ['chigusa_ren', 1102],
    ]) {
      const { b } = newBattle(seed, { protagonist, mechId: mech.id, passives: [] });
      b.fuel = 0;
      b.beginPlayerTurn();
      assert.equal(b.phase, 'tiga');
      assert.ok(b.log.some((line) => line.includes('夜袭队的支援达到极限，你拔出了进化信赖者。')));
      assert.ok(!b.log.some((line) => line.includes('果断变身')));
      const transformFx = [...b.fx].reverse().find((f) => f.kind === 'transform');
      assert.equal(transformFx.prompt, '夜袭队的支援达到极限，你拔出了进化信赖者。');
    }
  });
});

test('夜袭队机制绑定机体：姬矢准驾驶普通机体时仍按原规则补给', () => {
  const { b } = newBattle(1103, { protagonist: 'himeya_jun', mechId: 'falcon1', passives: [] });
  b.fuel = 0;
  b.beginPlayerTurn();
  assert.equal(b.phase, 'vehicle');
  assert.equal(b.refueling, true, '普通机体燃油耗尽仍进入补给回合');
  assert.ok(!b.log.some((line) => line.includes('你拔出了进化信赖者')));
});

test('夜袭队机体：奥特曼耐久只在第三 / 四幕最终 boss 战恢复 100%', () => {
  withRaidMech((mech) => {
    for (const [encounterId, seed] of [
      ['e3_final', 1110],
      ['e4_final', 1111],
    ]) {
      const { run, b } = newBattle(seed, {
        protagonist: 'custom',
        ultraman: '迪迦奥特曼',
        mechId: mech.id,
        passives: [],
        setup: (r) => {
          r.ultraHp = 7;
        },
        encounter: enc(encounterId),
      });
      b.fuel = 0;
      b.beginPlayerTurn();
      assert.equal(b.phase, 'tiga');
      assert.equal(b.tiga.hp, b.tiga.maxHp, `${encounterId} 最终战耐久回满`);
      assert.equal(b.tiga.maxHp, run.tigaMaxHp);
    }
  });
});

// ---------- 高山我梦：XIG 四阶机体与六位羁绊 ----------

function xigFoe(b, patch = {}) {
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: [], isPlayer: false }, patch);
  return e;
}

test('高山我梦：四阶 XIG 机体、专属卡牌与盖亚机制保留', () => {
  const host = db.config.protagonists.find((p) => p.id === 'takayama_fujimiya');
  assert.equal(host.locked, false, '高山我梦已开放解锁');
  assert.deepEqual(host.passives, ['alchemy_star', 'earth_light', 'ocean_light', 'human_will', 'undying_world'], '保留现有五项人间体被动');
  assert.equal(host.ultra, 'gaia');
  assert.equal(db.config.gaia.startForm, 'gaia');
  assert.ok(db.config.gaia.duo, '盖亚 / 阿古茹双形态机制保留');
  assert.deepEqual(host.mechs, ['xig_swordfish', 'xig_phoenix', 'xig_adventure', 'xig_fighter_ex']);

  const mechs = new Map(db.config.mechs.map((m) => [m.id, m]));
  const rows = [
    ['xig_swordfish', '箭鱼7500', 1, 135, 3, 5, 3],
    ['xig_phoenix', '凤凰喷气机', 2, 155, 3, 5, 3],
    ['xig_adventure', '冒险号', 3, 180, 3, 5, 4],
    ['xig_fighter_ex', '希格战斗机EX', 4, 205, 4, 5, 4],
  ];
  for (const [id, name, tier, hp, energy, draw, fuel] of rows) {
    const m = mechs.get(id);
    assert.equal(m.name, name);
    assert.equal(m.tier, tier);
    assert.equal(m.maxHp, hp);
    assert.equal(m.energy, energy);
    assert.equal(m.draw, draw);
    assert.equal(m.fuelBase, fuel);
    assert.equal(m.deck.length, 10);
  }
  const countCards = (list) => {
    const out = {};
    for (const id of list) out[id] = (out[id] || 0) + 1;
    return out;
  };
  assert.deepEqual(countCards(mechs.get('xig_swordfish').deck), {
    vulcan: 3, evade: 3, laser: 2, missile: 1, marin_burst: 1,
  });
  assert.deepEqual(countCards(mechs.get('xig_phoenix').deck), {
    vulcan: 2, evade: 3, laser: 2, missile: 1, xig_space_laser: 2,
  });
  assert.deepEqual(countCards(mechs.get('xig_adventure').deck), {
    vulcan: 2, evade: 2, laser: 3, missile: 2, xig_light: 1,
  });
  assert.deepEqual(countCards(mechs.get('xig_fighter_ex').deck), {
    vulcan: 2, evade: 2, laser: 2, missile: 1, entasia_cannon: 2, auto_pilot: 1,
  });
  assert.deepEqual(mechs.get('xig_swordfish').special, ['marin_burst']);
  assert.deepEqual(mechs.get('xig_phoenix').special, ['xig_space_laser']);
  assert.deepEqual(mechs.get('xig_adventure').special, ['xig_light']);
  assert.deepEqual(mechs.get('xig_fighter_ex').special, ['entasia_cannon', 'auto_pilot']);

  const marin = db.cards.get('marin_burst');
  assert.equal(marin.cost, 2);
  assert.equal(marin.type, 'attack');
  assert.equal(marin.damageType, 'firepower');
  assert.ok(!marin.exhaust);
  assert.deepEqual(marin.effects, [
    { type: 'damage', amount: 16 },
    { type: 'status_enemy', status: 'poison', amount: 2 },
  ]);
  const spaceLaser = db.cards.get('xig_space_laser');
  assert.equal(spaceLaser.cost, 2);
  assert.equal(spaceLaser.damageType, 'light');
  assert.ok(!spaceLaser.exhaust);
  assert.equal(spaceLaser.effects[0].amount, 18);
  assert.equal(spaceLaser.effects[0].ignoreDodge, true);
  const light = db.cards.get('xig_light');
  assert.equal(light.cost, 1);
  assert.equal(light.type, 'skill');
  assert.equal(light.exhaust, true);
  assert.deepEqual(light.effects, [
    { type: 'status_self', status: 'light', amount: 2 },
    { type: 'draw', amount: 1 },
  ]);
  const entasia = db.cards.get('entasia_cannon');
  assert.equal(entasia.cost, 2);
  assert.equal(entasia.damageType, 'light');
  assert.deepEqual(entasia.effects, [{ type: 'damage', amount: 8, times: 3 }]);
  assert.ok(!entasia.exhaust);
  const autoPilot = db.cards.get('auto_pilot');
  assert.equal(autoPilot.cost, 1);
  assert.equal(autoPilot.type, 'skill');
  assert.ok(!autoPilot.exhaust);
  assert.deepEqual(autoPilot.effects, [
    { type: 'block', amount: 10 },
    { type: 'draw', amount: 1 },
  ]);
  assert.equal(cardView(db, { id: 'vulcan', copyExhaust: true }).exhaust, true, '复制卡实例可追加消耗属性');

  const meta = emptyMeta();
  meta.light = 10000;
  assert.equal(protagonistUnlocked(meta, db, 'takayama_fujimiya'), false);
  assert.equal(unlockProtagonist(meta, db, 'takayama_fujimiya').ok, true);
  assert.equal(currentMech(meta, db, 'takayama_fujimiya').id, 'xig_swordfish');
  for (const next of ['xig_phoenix', 'xig_adventure', 'xig_fighter_ex']) {
    assert.equal(upgradeMech(meta, db, 'takayama_fujimiya').mech.id, next);
  }
  assert.equal(currentMech(meta, db, 'takayama_fujimiya').id, 'xig_fighter_ex');
  assert.equal(startingBondLimit(currentMech(meta, db, 'takayama_fujimiya')), 3);
});

test('高山我梦：六位专属羁绊、六个招募事件与修改后的说明', () => {
  const bonds = db.bondList.filter((b) => b.protagonist === 'takayama_fujimiya');
  assert.equal(bonds.length, 6);
  assert.deepEqual(
    bonds.map((b) => b.id).sort(),
    ['daniel', 'ishimuro', 'kajio', 'nunaki', 'sasaki_atsuko', 'yoshii']
  );
  const byId = new Map(bonds.map((b) => [b.id, b]));
  assert.equal(byId.get('sasaki_atsuko').abilityName, '我除了说加油，什么都做不到');
  assert.equal(byId.get('ishimuro').abilityName, '需要什么理由吗');
  assert.equal(byId.get('kajio').abilityName, '等着我，我梦');
  assert.equal(byId.get('nunaki').abilityName, '为了保护自己所栖身的星球');
  assert.equal(byId.get('daniel').abilityName, '剩下的交给我们');
  assert.equal(byId.get('yoshii').abilityName, '只要我们永远不放弃努力');
  assert.match(byId.get('yoshii').desc, /提高 20%/);
  assert.doesNotMatch(byId.get('yoshii').desc, /提高 10%/);
  assert.match(byId.get('yoshii').abilityDesc, /获得 2 层力量/);
  assert.match(byId.get('daniel').abilityDesc, /到达 4 层时，消耗 3 层/);
  assert.match(byId.get('nunaki').abilityDesc, /宇宙/);
  const events = db.eventList.filter((e) => e.protagonist === 'takayama_fujimiya' && e.bond);
  assert.equal(events.length, 6);
  for (const e of events) assert.ok(bonds.some((b) => b.id === e.bond));
});

test('箭鱼7500：马林爆裂炮与箭鱼队支援', () => {
  let { b } = newBattle(9200, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: [],
    passives: [],
  });
  let e = xigFoe(b);
  b.v.energy = 99;
  b.v.statuses = {};
  b.piles.hand = [{ uid: 'm1', id: 'marin_burst', mode: 'vehicle' }];
  b.rng.next = () => 0.999;
  const hp0 = e.hp;
  assert.ok(b.playCard(0, e.uid).ok);
  assert.equal(hp0 - e.hp, 16, '马林爆裂炮 16 点火伤');
  assert.equal(e.statuses.poison, 4, '马林爆裂炮 2 层 + 箭鱼队支援 2 层');
  assert.equal(b.xigSwordfishSupportUsed, true);
  b.piles.hand = [{ uid: 'v1', id: 'vulcan', mode: 'vehicle' }];
  b.playCard(0, e.uid);
  assert.equal(e.statuses.poison, 4, '每场战斗仅首次火力攻击卡命中触发');

  ({ b } = newBattle(9201, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: [],
    passives: [],
  }));
  e = xigFoe(b);
  b.v.energy = 99;
  b.v.statuses = {};
  b.piles.hand = [{ uid: 'l1', id: 'laser', mode: 'vehicle' }, { uid: 'm2', id: 'marin_burst', mode: 'vehicle' }];
  b.rng.next = () => 0.999;
  b.playCard(0, e.uid);
  assert.equal(b.xigSwordfishSupportUsed, false, '光线攻击卡不触发箭鱼队支援');
  b.playCard(0, e.uid);
  assert.equal(b.xigSwordfishSupportUsed, true);
});

test('凤凰喷气机：吉欧基地数据侵入与对空间激光系统', () => {
  let { b } = newBattle(9202, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_phoenix',
    bonds: [],
    passives: [],
  });
  let e = xigFoe(b, { hp: 500, block: 10 });
  b.v.energy = 99;
  b.v.statuses = {};
  b.piles.hand = [{ uid: 's1', id: 'xig_space_laser', mode: 'vehicle' }];
  b.rng.next = () => 0.999;
  assert.ok(b.playCard(0, e.uid).ok);
  assert.equal(e.block, 0, '10 点护盾先被削减 8，再吸收 2 点伤害');
  assert.equal(e.hp, 484, '18 点光线伤害扣除剩余护盾吸收 2 点后为 16');
  assert.equal(b.xigGeoHackUsed, true);

  ({ b } = newBattle(9203, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_phoenix',
    bonds: [],
    passives: [],
  }));
  e = xigFoe(b, { hp: 100, def: 5 });
  b.v.energy = 99;
  b.v.statuses = {};
  b.piles.hand = [{ uid: 's2', id: 'xig_space_laser', mode: 'vehicle' }];
  b.hitChance = () => 0; // 模拟命中 / 闪避判定失败
  b.rng.next = () => 0.999;
  b.playCard(0, e.uid);
  assert.equal(e.hp, 87, '无视闪避判定仍造成 18 点光线伤害，但正常受防御减伤（18 → 13）');
  assert.equal(b.xigGeoHackUsed, false, '目标没有护盾时不触发数据侵入');

  ({ b } = newBattle(9204, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_phoenix',
    bonds: [],
    passives: [],
  }));
  e = xigFoe(b, { hp: 500, block: 0 });
  b.v.energy = 99;
  b.v.statuses = {};
  b.piles.hand = [{ uid: 'a', id: 'laser', mode: 'vehicle' }, { uid: 'b2', id: 'xig_space_laser', mode: 'vehicle' }];
  b.rng.next = () => 0.999;
  b.playCard(0, e.uid);
  assert.equal(b.xigGeoHackUsed, false);
  e.block = 9;
  b.playCard(0, e.uid);
  assert.equal(b.xigGeoHackUsed, true);
  assert.equal(e.block, 0, '9 点护盾被削减到 0，不产生溢出');
});

test('冒险号：穿越时空的思念复制最后一张非消耗攻击卡', () => {
  const { b } = newBattle(9205, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_adventure',
    bonds: [],
    passives: [],
  });
  const e = xigFoe(b);
  b.v.energy = 99;
  b.v.statuses = {};
  b.piles.hand = [
    { uid: 'v1', id: 'vulcan', mode: 'vehicle', discountTurn: b.turn, discount: 9, boosted: true },
    { uid: 'f1', id: 'full_salvo', mode: 'vehicle' },
  ];
  b.rng.next = () => 0.999;
  b.playCard(0, e.uid);
  b.playCard(0, e.uid);
  b.transform();
  b.takeFx();
  const copies = b.piles.hand.filter((c) => c.copy);
  assert.equal(copies.length, 1, '每场战斗仅复制一次');
  const copy = copies[0];
  assert.equal(copy.id, 'vulcan', '复制的是最后一张非消耗攻击卡');
  assert.equal(copy.copyExhaust, true);
  assert.equal(copy.discountTurn, undefined, '不继承临时费用变化');
  assert.equal(copy.discount, undefined, '不继承临时费用变化');
  assert.equal(copy.boosted, undefined, '不继承临时卡牌强化');
  const view = cardView(db, copy);
  assert.equal(view.exhaust, true, '复制卡具有消耗属性');
  assert.equal(view.cost, 2, '保留原始费用');
  assert.equal(view.effects, db.cards.get('vulcan').effects, '保留基础效果');
  assert.ok(b.piles.discard.some((c) => c.id === 'vulcan'), '人类阶段的原卡不被移除');

  const none = newBattle(9206, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_adventure',
    bonds: [],
    passives: [],
  });
  none.b.transform();
  none.b.takeFx();
  assert.ok(!none.b.piles.hand.some((c) => c.copy), '没有符合条件的攻击卡时不复制');
});

test('希格战斗机EX：人工智能帕尔与恩塔西亚炮 / 智能驾驶模式', () => {
  const { b } = newBattle(9207, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_fighter_ex',
    bonds: [],
    passives: [],
  });
  const e = xigFoe(b);
  b.v.energy = 99;
  b.v.statuses = {};
  b.v.block = 0;
  b.piles.draw = [{ uid: 'd0', id: 'evade', mode: 'vehicle' }];
  b.piles.hand = [{ uid: 'ap', id: 'auto_pilot', mode: 'vehicle' }];
  b.rng.next = () => 0.999;
  b.playCard(0);
  assert.equal(b.v.block, 10, '智能驾驶模式：10 点护盾');
  assert.equal(b.piles.hand.length, 1, '智能驾驶模式抽 1 张牌');
  assert.equal(b.xigPalDecayPending, true);
  assert.equal(b.xigPalDecayUsedThisTurn, true);

  b.piles.hand = [{ uid: 'ec', id: 'entasia_cannon', mode: 'vehicle' }];
  let captured = null;
  const baseHit = b.hitChance.bind(b);
  b.hitChance = (i, opts) => {
    const chance = baseHit(i, opts);
    if (i === 1) captured = chance;
    return chance;
  };
  b.playCard(0, e.uid);
  b.hitChance = baseHit;
  assert.equal(b.xigPalDecayPending, false);
  assert.equal(b.xigPalDecayActive, false);
  const decay = b.cfg.vehicle.accuracyDecay - b.playerSpeed() * b.cfg.vehicle.speedReduce;
  const expected = Math.max(0.05, 1 - (Math.max(0, decay - 10) / 100) * 1);
  assert.equal(captured, expected, '多段第二段衰减降低 10 个百分点');

  // 单段攻击会消耗待用效果，但不会获得多段衰减减免
  const single = newBattle(9208, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_fighter_ex',
    bonds: [],
    passives: [],
  });
  single.b.v.energy = 99;
  single.b.v.statuses = {};
  single.b.piles.draw = [{ uid: 'd1', id: 'evade', mode: 'vehicle' }];
  single.b.piles.hand = [{ uid: 'ap2', id: 'auto_pilot', mode: 'vehicle' }];
  single.b.playCard(0);
  single.b.piles.hand = [{ uid: 'l1', id: 'laser', mode: 'vehicle' }];
  single.b.playCard(0, xigFoe(single.b).uid);
  assert.equal(single.b.xigPalDecayPending, false, '下一张攻击卡使用后移除');
  assert.equal(single.b.xigPalDecayActive, false, '单段攻击不获得多段衰减减免');

  // 未使用的待用效果在回合结束时清除
  const turnEnd = newBattle(9209, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_fighter_ex',
    bonds: [],
    passives: [],
  });
  turnEnd.b.enemyPhase = () => {};
  turnEnd.b.v.energy = 99;
  turnEnd.b.v.statuses = {};
  turnEnd.b.piles.hand = [{ uid: 'ap3', id: 'auto_pilot', mode: 'vehicle' }];
  turnEnd.b.playCard(0);
  assert.equal(turnEnd.b.xigPalDecayPending, true);
  turnEnd.b.endTurn();
  assert.equal(turnEnd.b.xigPalDecayPending, false, '回合结束时清除未使用的效果');
});

test('佐佐木敦子：每 4 张技能卡抽 1 / 低耐久每回合开始 1 层爆发', () => {
  let { run, b } = newBattle(9210, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['sasaki_atsuko'],
    passives: [],
  });
  b.v.energy = 99;
  b.v.statuses = {};
  b.piles.draw = [{ uid: 'sd', id: 'evade', mode: 'vehicle' }];
  b.piles.hand = Array.from({ length: 4 }, (_, i) => ({ uid: `sk${i}`, id: 'evade', mode: 'vehicle' }));
  for (let i = 0; i < 4; i++) b.playCard(0);
  assert.equal(b.xigSasakiSkillCount, 4);
  assert.equal(b.piles.hand.length, 1, '第 4 张技能卡抽 1 张');

  ({ run, b } = newBattle(9211, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['sasaki_atsuko'],
    passives: [],
  }));
  run.bondAbilities.push('sasaki_atsuko');
  b.v.hp = 53; // 135 × 40% = 54
  b.v.statuses = {};
  b.applyTurnBonds();
  assert.equal(b.v.statuses.burst, 1, '耐久低于 40%，每回合开始获得 1 层爆发');
});

test('石室章雄：双减益首击获得战术分析 / 消耗技能抽牌', () => {
  const { b } = newBattle(9212, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['ishimuro'],
    passives: [],
  });
  const e = xigFoe(b, { hp: 1000, statuses: { poison: 1, weak: 1 } });
  b.v.energy = 99;
  b.v.statuses = {};
  b.piles.hand = [{ uid: 'l1', id: 'laser', mode: 'vehicle' }, { uid: 'l2', id: 'laser', mode: 'vehicle' }];
  b.rng.next = () => 0.999;
  b.playCard(0, e.uid);
  assert.equal(b.v.statuses.power_draw, 1, '每个阶段首次命中至少两种减益的敌人，战术分析 +1');
  b.playCard(0, e.uid);
  assert.equal(b.v.statuses.power_draw, 1, '同阶段第二次不再获得');
  b.transform();
  b.takeFx();
  b.tiga.energy = 99;
  b.tiga.statuses = {};
  b.piles.hand = [{ uid: 'g1', id: 'gaia_assault', mode: 'tiga' }];
  b.rng.next = () => 0.999;
  b.playCard(0, e.uid);
  assert.equal(b.tiga.statuses.power_draw, 1, '奥特曼阶段拥有新的首次触发机会');

  const adv = newBattle(9213, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['ishimuro'],
    passives: [],
  });
  adv.run.bondAbilities.push('ishimuro');
  adv.b.v.energy = 99;
  adv.b.v.statuses = {};
  adv.b.piles.draw = [
    { uid: 'd1', id: 'evade', mode: 'vehicle' },
    { uid: 'd2', id: 'evade', mode: 'vehicle' },
    { uid: 'd3', id: 'evade', mode: 'vehicle' },
  ];
  adv.b.piles.hand = [{ uid: 'e1', id: 'xig_light', mode: 'vehicle' }];
  adv.b.playCard(0);
  assert.equal(adv.b.xigIshiExhaustSkillUsedThisTurn, true);
  assert.equal(adv.b.piles.hand.length, 2, '光！自身抽 1 + 需要什么理由吗抽 1');
  adv.b.piles.hand = [{ uid: 'e2', id: 'xig_light', mode: 'vehicle' }];
  adv.b.playCard(0);
  assert.equal(adv.b.piles.hand.length, 1, '每回合最多触发一次额外抽牌');
});

test('梶尾克美：速度减伤 / 低耐久每 3 张攻击卡追加 6 点火力', () => {
  const { b } = newBattle(9214, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['kajio'],
    passives: [],
  });
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  const attacker = b.enemies[0];
  attacker.spd = -5;
  const before = b.v.hp;
  b.dealDamage(b.v, 10, { attack: true, attacker, type: 'physical' });
  assert.equal(before - b.v.hp, 8, '速度高于攻击者时，受到的攻击伤害 -2');

  const low = newBattle(9215, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['kajio'],
    passives: [],
  });
  low.run.bondAbilities.push('kajio');
  const e = xigFoe(low.b, { hp: 9999 });
  low.b.v.hp = 50;
  low.b.v.block = 0;
  low.b.v.energy = 99;
  low.b.v.statuses = {};
  low.b.piles.hand = Array.from({ length: 3 }, (_, i) => ({ uid: `k${i}`, id: 'laser', mode: 'vehicle' }));
  low.b.rng.next = () => 0.999;
  low.b.playCard(0, e.uid);
  assert.equal(low.b.xigKajioAttackCount, 1);
  low.b.playCard(0, e.uid);
  assert.equal(low.b.xigKajioAttackCount, 2);
  low.b.playCard(0, e.uid);
  assert.equal(low.b.xigKajioAttackCount, 0);
  assert.equal(9999 - e.hp, 27, '3 张激光 21 + 额外 6 点火伤');

  // 耐久不满足时暂停累计，保留已有计数
  const pause = newBattle(9216, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['kajio'],
    passives: [],
  });
  pause.run.bondAbilities.push('kajio');
  const pe = xigFoe(pause.b, { hp: 9999 });
  pause.b.v.hp = 50;
  pause.b.v.block = 0;
  pause.b.v.energy = 99;
  pause.b.v.statuses = {};
  pause.b.piles.hand = Array.from({ length: 4 }, (_, i) => ({ uid: `p${i}`, id: 'laser', mode: 'vehicle' }));
  pause.b.rng.next = () => 0.999;
  pause.b.playCard(0, pe.uid);
  pause.b.playCard(0, pe.uid);
  assert.equal(pause.b.xigKajioAttackCount, 2);
  pause.b.v.hp = pause.b.v.maxHp;
  pause.b.playCard(0, pe.uid);
  assert.equal(pause.b.xigKajioAttackCount, 2, '耐久高于 40% 时暂停累计');
  pause.b.v.hp = 50;
  pause.b.playCard(0, pe.uid);
  assert.equal(pause.b.xigKajioAttackCount, 0);
  assert.equal(9999 - pe.hp, 34, '4 张激光 28 + 额外 6 点火伤');
});

test('壬龙：每 3 回合恢复 / 有护盾时援护宇宙词条敌人', () => {
  let { b } = newBattle(9217, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['nunaki'],
    passives: [],
  });
  b.v.hp = 60;
  b.playerTurns = 2;
  b.applyXigEndTurnBonds();
  assert.equal(b.v.hp, 60, '未满 3 个自身回合不恢复');
  b.playerTurns = 3;
  b.applyXigEndTurnBonds();
  assert.equal(b.v.hp, 64, '每 3 个自身回合恢复 3% 最大耐久');

  const support = newBattle(9218, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['nunaki'],
    passives: [],
  });
  support.run.bondAbilities.push('nunaki');
  const e = xigFoe(support.b, { hp: 100, tags: [] });
  support.b.v.block = 20;
  support.b.playerTurns = 3;
  support.b.applyXigEndTurnBonds();
  assert.equal(e.hp, 100, '没有宇宙词条敌人时不援护');
  e.tags = ['宇宙'];
  support.b.xigNunakiSupportUsedThisTurn = false;
  support.b.applyXigEndTurnBonds();
  assert.equal(e.hp, 96, '有护盾且有宇宙词条敌人，随机造成 4 点物理伤害');
  support.b.applyXigEndTurnBonds();
  assert.equal(e.hp, 96, '每回合最多结算一次');
});

test('丹尼尔：成功减益计数 / 战术分析 4 层消耗 3 层获得光明', () => {
  const { b } = newBattle(9219, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['daniel'],
    passives: [],
  });
  b.run.bondAbilities.push('daniel');
  const e = xigFoe(b);
  b.addStatus(e, 'poison', 3);
  assert.equal(b.xigDanielDebuffCount, 1, '同一次施加 3 层只累计 1 次');
  assert.equal(b.v.statuses.power_draw || 0, 0);
  b.addStatus(e, 'weak', 1);
  b.addStatus(e, 'vulnerable', 1);
  assert.equal(b.xigDanielDebuffCount, 3);
  assert.equal(b.v.statuses.power_draw, 1, '每 3 次成功施加获得 1 层战术分析');
  b.addStatus(b.v, 'power_draw', 3);
  assert.equal(b.v.statuses.power_draw, 1, '达到 4 层时消耗 3 层');
  assert.equal(b.v.statuses.light, 1, '获得 1 回合光明');
});

test('吉井玲子：低耐久攻击卡伤害 +20% / 连续 3 回合攻击卡获得 2 层力量', () => {
  const { b } = newBattle(9220, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['yoshii'],
    passives: [],
  });
  const e = xigFoe(b, { hp: 1000 });
  b.v.hp = 30;
  b.v.block = 0;
  b.v.statuses = {};
  b.attackCardDamageContext = true;
  assert.equal(b.vehicleDamage(100, e, 'physical'), 120, '耐久低于 30% 时攻击卡伤害 +20%');
  b.attackCardDamageContext = false;
  assert.equal(b.vehicleDamage(100, e, 'physical'), 100, '非攻击卡伤害不受影响');

  const e2 = xigFoe(b, { hp: 1000 });
  b.v.hp = 20;
  b.attackCardDamageContext = true;
  assert.equal(b.vehicleDamage(100, e2, 'light'), 120);
  b.attackCardDamageContext = false;

  const adv = newBattle(9221, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['yoshii'],
    passives: [],
  });
  adv.run.bondAbilities.push('yoshii');
  adv.b.usedAttackCardThisTurn = true;
  adv.b.applyXigEndTurnBonds();
  assert.equal(adv.b.xigYoshiiAttackTurnStreak, 1);
  adv.b.applyXigEndTurnBonds();
  adv.b.applyXigEndTurnBonds();
  assert.equal(adv.b.xigYoshiiAttackTurnStreak, 0);
  assert.equal(adv.b.v.statuses.strength, 2, '连续 3 个自身回合使用攻击卡，力量 +2');
  adv.b.usedAttackCardThisTurn = false;
  adv.b.applyXigEndTurnBonds();
  assert.equal(adv.b.xigYoshiiAttackTurnStreak, 0, '中断则清零');

  // 奥特曼阶段同样为 +20% / +2 力量（覆盖 tigaAttack 与 applyXigEndTurnBonds 两处）
  const tiga = newBattle(9222, {
    protagonist: 'takayama_fujimiya',
    mechId: 'xig_swordfish',
    bonds: ['yoshii'],
    passives: [],
  });
  tiga.b.transform();
  tiga.run.bondAbilities.push('yoshii');
  tiga.b.tiga.hp = 10;
  tiga.b.tiga.statuses = {};
  tiga.b.attackCardDamageContext = true;
  let tigaDealt = 0;
  tiga.b.dealDamage = (_target, amount) => {
    tigaDealt = amount;
  };
  tiga.b.tigaAttack({ uid: 'yoshii-target', name: '靶子', def: 0, tags: [], statuses: {}, block: 0, hp: 100, maxHp: 100, alive: true }, 100, 'physical');
  assert.equal(tigaDealt, 120, '奥特曼阶段耐久低于 30% 时攻击卡伤害同样 +20%');
  tiga.b.usedAttackCardThisTurn = true;
  tiga.b.applyXigEndTurnBonds();
  tiga.b.applyXigEndTurnBonds();
  tiga.b.applyXigEndTurnBonds();
  assert.equal(tiga.b.tiga.statuses.strength, 2, '奥特曼阶段连续 3 回合使用攻击卡获得 2 层力量');
});

test('异生兽：新词条定义与随机增益词池', () => {
  const tag = db.config.tags['异生兽'];
  assert.ok(tag, '异生兽词条有定义');
  const effect = tag.effects?.find((f) => f.type === 'space_beast');
  assert.ok(effect, '异生兽词条带 space_beast 效果');
  assert.deepEqual(effect.stats, ['strength', 'energy', 'firepower']);

  const { run, b } = newBattle(1200, { passives: [] });
  const beast = { uid: 'beast', name: '测试异生兽', tags: ['异生兽'], statuses: {}, hp: 10, maxHp: 10, alive: true };
  run.spaceBeastPending = 3;
  const seq = [0, 0.34, 0.67];
  b.rng.next = () => seq.shift() ?? 0;
  b.applySpaceBeastSpawn(beast);
  assert.equal(beast.statuses.strength, 1);
  assert.equal(beast.statuses.energy, 1);
  assert.equal(beast.statuses.firepower, 1);
  assert.equal(run.spaceBeastPending, 0, '兑现后清空积蓄');
});

test('异生兽：死亡后积蓄，下一只异生兽登场时获得 1 层随机增益', () => {
  withSpaceBeastEnemy(() => {
    const { run, b } = newBattle(1201, { passives: [], encounter: spaceBeastEncounter() });
    const first = b.aliveEnemies()[0];
    assert.ok(first.tags.includes('异生兽'));
    b.dealDamage(first, 999, { attack: true, attacker: b.v });
    assert.equal(first.alive, false);
    assert.equal(run.spaceBeastPending, 1, '异生兽死亡后积蓄 1 层');
    const restored = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
    assert.equal(restored.spaceBeastPending, 1, '积蓄随本局存档保留');

    const next = new Battle({ run: restored, encounter: spaceBeastEncounter(), db, rng: new Rng(11) });
    next.rng.next = () => 0; // 必定随机到第一个词池：力量
    next.start();
    assert.equal(restored.spaceBeastPending, 0, '下一只异生兽登场时兑现并清空');
    const beast = next.aliveEnemies()[0];
    assert.equal(beast.statuses.strength, 1);
    assert.equal(beast.statuses.energy, undefined);
    assert.equal(beast.statuses.firepower, undefined);
    assert.ok(next.log.some((line) => line.includes('测试异生兽 获得 力量 +1')));
  });
});

test('异生兽：多只死亡累积，非异生兽登场不消耗', () => {
  withSpaceBeastEnemy(() => {
    const { run, b } = newBattle(1202, {
      passives: [],
      encounter: spaceBeastEncounter(['test_space_beast', 'test_space_beast']),
    });
    const beasts = b.aliveEnemies();
    assert.equal(beasts.length, 2);
    b.dealDamage(beasts[0], 999, { attack: true, attacker: b.v });
    assert.equal(run.spaceBeastPending, 1);
    assert.equal(beasts[1].statuses.strength, undefined, '已在场的异生兽不会吃下一只的增益');
    b.dealDamage(beasts[1], 999, { attack: true, attacker: b.v });
    assert.equal(run.spaceBeastPending, 2, '两只死亡累积 2 层');

    const normal = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(12) });
    normal.start();
    assert.equal(run.spaceBeastPending, 2, '非异生兽登场不消耗积蓄');

    const next = new Battle({ run, encounter: spaceBeastEncounter(), db, rng: new Rng(13) });
    next.rng.next = () => 0;
    next.start();
    const beast = next.aliveEnemies()[0];
    assert.equal(beast.statuses.strength, 2, '累积的 2 层都落到下一只异生兽身上');
    assert.equal(run.spaceBeastPending, 0);
  });
});

test('异生兽：被召唤登场时也会兑现积蓄', () => {
  withSpaceBeastEnemy(() => {
    const tagName = '测试召唤';
    db.config.tags[tagName] = {
      name: tagName,
      desc: '',
      effects: [{ type: 'summon', interval: 99, first: false, pool: ['test_space_beast'] }],
    };
    const summonerDef = {
      ...db.enemies.get('gorzan'),
      id: 'test_space_beast_summoner',
      name: '测试召唤者',
      tags: [tagName],
      hp: [100, 100],
    };
    db.enemies.set(summonerDef.id, summonerDef);
    try {
      const { run, b } = newBattle(1203, {
        passives: [],
        encounter: {
          id: 'test_space_beast_summoner_encounter',
          name: '异生兽召唤测试',
          kind: 'normal',
          enemies: ['test_space_beast_summoner'],
        },
        setup: (r) => {
          r.spaceBeastPending = 1;
        },
      });
      b.rng.next = () => 0;
      const minion = b.summonMinion(b.enemies[0], '测试召唤：');
      assert.ok(minion, '召唤成功');
      assert.ok(minion.tags.includes('异生兽'));
      assert.equal(minion.statuses.strength, 1, '召唤物也兑现了 pending');
      assert.equal(run.spaceBeastPending, 0);
    } finally {
      db.enemies.delete(summonerDef.id);
      delete db.config.tags[tagName];
    }
  });
});

// ---------- 切斯特机体 / 专属卡 / 充能状态（CHESTER E1） ----------

function chesterBattle(seed, protagonist, mechId, extra = {}) {
  return newBattle(seed, { protagonist, mechId, passives: [], ...extra });
}

function plainFoe(b, patch = {}) {
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: [] }, patch);
  return e;
}

function giveHand(b, ids) {
  b.piles.hand = ids.map((id, i) => ({ uid: `chand${i}`, id, mode: 'vehicle' }));
  b.v.energy = 99;
}

const CHESTER_IDS = [
  'chester_assault',
  'chester_combine',
  'chester_mega_cannon',
  'chester_hyper_strike',
];

test('切斯特数据契约：四机体、六卡、充能状态、T4 loadout，正式配置无奈克瑟斯模板且两位仍锁定', () => {
  const cfg = db.config;
  const himeya = cfg.protagonists.find((p) => p.id === 'himeya_jun');
  const chigusa = cfg.protagonists.find((p) => p.id === 'chigusa_ren');
  for (const p of [himeya, chigusa]) {
    assert.equal(p.locked, true);
    assert.equal(p.enabled, false);
    assert.equal(p.lockNote, '内容制作中');
    assert.equal(p.ultra, undefined, '不得设置正式 ultra');
    assert.deepEqual(p.mechs, CHESTER_IDS);
  }
  assert.ok(!['nexus', 'nexus_red', 'nexus_blue'].some((k) => k in cfg), '正式 config 无 nexus 模板');
  assert.equal(ultraByName(db, himeya.ultraman), null, '红色青年模板未注册');
  assert.equal(ultraByName(db, chigusa.ultraman), null, '蓝色青年模板未注册');
  assert.ok(!Object.keys(cfg).some((k) => /nexus/i.test(k)), '正式 config 无 nexus 键');

  const expected = {
    chester_assault: {
      name: '突击型切斯特',
      assist: 'chester_meta_field',
      maxHp: 155,
      energy: 3,
      fuelBase: 3,
      glyph: '切',
      deck: ['vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'abylock_missile'],
      special: ['abylock_missile'],
    },
    chester_combine: {
      name: '突击型切斯特·合体',
      assist: 'chester_memory_clear',
      maxHp: 180,
      energy: 3,
      fuelBase: 3,
      glyph: '合',
      deck: ['vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'strike_vanisher', 'strike_vanisher'],
      special: ['strike_vanisher'],
    },
    chester_mega_cannon: {
      name: '百万加农炮切斯特',
      assist: 'chester_precog',
      maxHp: 205,
      energy: 4,
      fuelBase: 4,
      glyph: '百',
      deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'mega_cannon_vanisher', 'mega_cannon_vanisher'],
      special: ['mega_cannon_vanisher'],
    },
    chester_hyper_strike: {
      name: '超高音速强击型切斯特',
      assist: 'chester_cheer',
      maxHp: 230,
      energy: 4,
      fuelBase: 4,
      glyph: '强',
      deck: ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'hyper_strike_vanisher', 'hyper_strike_vanisher'],
      special: ['hyper_strike_vanisher'],
    },
  };
  for (const [id, want] of Object.entries(expected)) {
    const m = cfg.mechs.find((x) => x.id === id);
    assert.ok(m, id);
    assert.equal(m.name, want.name);
    assert.equal(m.maxHp, want.maxHp);
    assert.equal(m.energy, want.energy);
    assert.equal(m.draw, 5);
    assert.equal(m.fuelBase, want.fuelBase);
    assert.equal(m.glyph, want.glyph);
    assert.equal(m.fuelTransform, true);
    assert.equal(m.assist?.id, want.assist);
    assert.deepEqual(m.deck, want.deck);
    assert.deepEqual(m.special, want.special);
    assert.equal(m.art, `assets/art/${id}.png`, 'ART-MECH-GAP-01 已补机体图并按约定路径接线');
  }

  const t4 = cfg.mechs.find((x) => x.id === 'chester_hyper_strike');
  const hDeck = ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'ultimate_vanisher_charge', 'ultimate_vanisher_shot'];
  const cDeck = ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'hyper_strike_vanisher', 'hyper_strike_vanisher'];
  assert.deepEqual(t4.loadouts.himeya_jun, {
    deck: hDeck,
    special: ['ultimate_vanisher_charge', 'ultimate_vanisher_shot'],
  });
  assert.deepEqual(t4.loadouts.chigusa_ren, {
    deck: cDeck,
    special: ['hyper_strike_vanisher'],
  });
  assert.deepEqual(t4.deck, cDeck, 'T4 顶层 fallback 取千树怜版');
  assert.deepEqual(t4.special, ['hyper_strike_vanisher']);

  const status = cfg.statuses.ultimate_ray_charge;
  assert.ok(status);
  assert.equal(status.name, '光能');
  assert.equal(status.type, 'buff');
  assert.equal(status.decay, false);
  assert.equal(status.maxStacks, undefined, '光能可叠层，不再 maxStacks=1');
  assert.equal(status.clearOnTransform, true);

  const cardExpect = {
    abylock_missile: { name: '阿比洛克导弹', cost: 2, type: 'attack', damageType: 'firepower' },
    strike_vanisher: { name: '突击射线', cost: 2, type: 'attack', damageType: 'light' },
    mega_cannon_vanisher: { name: '百万加农突击射线', cost: 3, type: 'attack', damageType: 'light' },
    ultimate_vanisher_charge: { name: '终极射线充能', cost: 1, type: 'skill' },
    ultimate_vanisher_shot: { name: '终极射线射击', cost: 3, type: 'attack', damageType: 'light' },
    hyper_strike_vanisher: { name: '超级突入射击', cost: 2, type: 'attack', damageType: 'light' },
  };
  for (const [id, want] of Object.entries(cardExpect)) {
    const c = db.cards.get(id);
    assert.ok(c, id);
    assert.equal(c.mode, 'vehicle');
    if (id === 'ultimate_vanisher_charge') {
      assert.equal(c.exhaust, true, `${id} 使用后消耗`);
      assert.equal(c.oncePerBattle, true, `${id} 每场战斗限一次`);
    } else {
      assert.equal(c.exhaust, undefined, `${id} 非消耗`);
    }
    assert.equal(c.name, want.name);
    assert.equal(c.cost, want.cost);
    assert.equal(c.type, want.type);
    assert.equal(c.damageType, want.damageType);
  }
  assert.equal(db.cards.get('mega_cannon_vanisher').effects[0].shieldIgnorePct, 50);
  assert.equal(db.cards.get('ultimate_vanisher_shot').effects[0].boostIfSelfStatus, 'ultimate_ray_charge');
  assert.equal(db.cards.get('ultimate_vanisher_shot').effects[0].boostAmount, 55);
  assert.equal(db.cards.get('abylock_missile').effects[1].requireAllHits, true);
});

test('mechFor 与 Run：T4 loadout 解析、fromJSON 回退、supplyOptions 封禁全部 loadout special', () => {
  const cfg = db.config;
  const raw = cfg.mechs.find((m) => m.id === 'chester_hyper_strike');
  const himeya = mechFor(db, 'chester_hyper_strike', 'himeya_jun');
  const chigusa = mechFor(db, 'chester_hyper_strike', 'chigusa_ren');
  const custom = mechFor(db, 'chester_hyper_strike', 'custom');
  assert.deepEqual(himeya.special, ['ultimate_vanisher_charge', 'ultimate_vanisher_shot']);
  assert.deepEqual(chigusa.special, ['hyper_strike_vanisher']);
  assert.deepEqual(custom.deck, chigusa.deck, '未知主角回落到顶层千树怜版');
  assert.deepEqual(custom.special, chigusa.special);
  assert.equal(mechFor(db, 'test_unknown_mech', 'himeya_jun'), null);
  assert.deepEqual(raw.special, ['hyper_strike_vanisher'], 'mechFor 不修改原始配置');

  const runH = new Run(db, 21, { protagonist: 'himeya_jun', mechId: 'chester_hyper_strike', passives: [] });
  const runC = new Run(db, 22, { protagonist: 'chigusa_ren', mechId: 'chester_hyper_strike', passives: [] });
  assert.deepEqual(runH.deck.map((c) => c.id), himeya.deck);
  assert.deepEqual(runC.deck.map((c) => c.id), chigusa.deck);
  assert.equal(runH.mech.special.includes('ultimate_vanisher_shot'), true);
  assert.equal(runC.mech.special.includes('hyper_strike_vanisher'), true);
  assert.equal(runH.mech.special.includes('hyper_strike_vanisher'), false);

  const saved = JSON.parse(JSON.stringify(runH.toJSON()));
  delete saved.deck;
  const restored = Run.fromJSON(db, saved);
  assert.deepEqual(restored.deck.map((c) => c.id), himeya.deck, '缺 deck 的存档按当前主角 loadout 回退');

  const extra = ['ultimate_vanisher_charge', 'ultimate_vanisher_shot', 'hyper_strike_vanisher'];
  const before = [...cfg.supplyPool];
  cfg.supplyPool.push(...extra.filter((id) => !cfg.supplyPool.includes(id)));
  try {
    const hOpts = runH.supplyOptions(new Rng(9), 999);
    assert.ok(hOpts.includes('ultimate_vanisher_charge'));
    assert.ok(hOpts.includes('ultimate_vanisher_shot'));
    assert.ok(!hOpts.includes('hyper_strike_vanisher'), '姬矢准不能从补给池拿到千树怜专属卡');
    const cOpts = runC.supplyOptions(new Rng(9), 999);
    assert.ok(cOpts.includes('hyper_strike_vanisher'));
    assert.ok(!cOpts.includes('ultimate_vanisher_charge'), '千树怜不能从补给池拿到姬矢准专属卡');
    assert.ok(!cOpts.includes('ultimate_vanisher_shot'));
  } finally {
    cfg.supplyPool.splice(0, cfg.supplyPool.length, ...before);
  }
});

test('Run.healUltraPct：未初始化保持 null，按奈克瑟斯最大耐久 floor / 至少 1 / 封顶', () => {
  withTestNexusUltra(() => {
    const run = new Run(db, 31, { protagonist: 'himeya_jun', mechId: 'chester_hyper_strike', passives: [] });
    assert.equal(run.ultraHp, null);
    assert.equal(run.healUltraPct(5), 0);
    assert.equal(run.ultraHp, null, '未初始化时不写值');
    const max = run.tigaMaxHp;
    assert.ok(max > 100);
    run.ultraHp = 1;
    const expected = Math.max(1, Math.floor((max * 3) / 100));
    assert.equal(run.healUltraPct(3), expected);
    assert.equal(run.ultraHp, 1 + expected);
    run.ultraHp = max - 1;
    assert.equal(run.healUltraPct(10), 1, '封顶最大耐久');
    assert.equal(run.ultraHp, max);
    assert.equal(run.healUltraPct(10), 0);
    assert.equal(run.ultraHp, max);
  });
});

test('切斯特四阶（测试替身）：真实机体 fuelTransform 耗尽变身，最终 Boss 战耐久回满', () => {
  withTestNexusUltra(() => {
    for (const mechId of CHESTER_IDS) {
      const { run, b } = chesterBattle(101, 'himeya_jun', mechId, {
        setup: (r) => { r.ultraHp = 5; },
      });
      b.fuel = 0;
      b.beginPlayerTurn();
      assert.equal(b.phase, 'tiga', mechId);
      assert.equal(b.refueling, false, `${mechId} 不进入燃油补给`);
      assert.equal(b.forcedTransform, false, `${mechId} 不视为道中坠机`);
      assert.equal(b.tiga.hp, Math.min(run.tigaMaxHp, 5), `${mechId} 继承 ultraHp`);
      assert.equal(b.ultraCfg, db.config.test_nexus_standin, `${mechId} 使用测试替身而非默认 Tiga`);
    }
    for (const mechId of CHESTER_IDS) {
      for (const encounterId of ['e3_final', 'e4_final']) {
        const { run, b } = chesterBattle(102, 'chigusa_ren', mechId, {
          encounter: enc(encounterId),
          setup: (r) => { r.ultraHp = 7; },
        });
        b.fuel = 0;
        b.beginPlayerTurn();
        assert.equal(b.phase, 'tiga');
        assert.equal(b.tiga.hp, run.tigaMaxHp, `${mechId}/${encounterId} 最终 Boss 变身回满`);
      }
    }
  });
});

test('切斯特 T4（测试替身）：奥特曼耐久跨战斗继承、存档往返与续战', () => {
  withTestNexusUltra(() => {
    const { run, b } = chesterBattle(111, 'chigusa_ren', 'chester_hyper_strike', {
      setup: (r) => { r.ultraHp = 5; },
    });
    b.fuel = 0;
    b.beginPlayerTurn();
    assert.equal(b.phase, 'tiga');
    b.tiga.hp = 77;
    for (const e of b.aliveEnemies()) b.dealDamage(e, 99999, { attack: true, attacker: b.tiga });
    assert.equal(b.phase, 'won');
    b.finish();
    assert.equal(run.ultraHp, 77, 'finish 写回继承耐久');
    const restored = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
    assert.equal(restored.ultraHp, 77, '存档保留继承耐久');
    const next = new Battle({ run: restored, encounter: enc('e1_gorzan'), db, rng: new Rng(77) });
    next.start();
    next.fuel = 0;
    next.beginPlayerTurn();
    assert.equal(next.phase, 'tiga');
    assert.equal(next.tiga.hp, 77, '下一场燃油耗尽变身继承剩余耐久');
    assert.equal(next.ultraCfg, db.config.test_nexus_standin);
  });
});

test('切斯特 T1 突入美塔领域：每回合首次攻击卡命中异生兽追加 5 火伤；非异生兽/后续命中不消耗机会', () => {
  withSpaceBeastEnemy(() => {
    const encounter = {
      id: 'chester_t1_test_encounter',
      name: '切斯特 T1 测试',
      kind: 'normal',
      enemies: ['test_space_beast', 'gorzan'],
    };
    const { b } = chesterBattle(201, 'himeya_jun', 'chester_assault', { encounter });
    const beast = b.enemies.find((e) => e.tags.includes('异生兽'));
    const normal = b.enemies.find((e) => !e.tags.includes('异生兽'));
    Object.assign(beast, { hp: 500, maxHp: 500, def: 0, block: 0, statuses: {} });
    Object.assign(normal, { hp: 500, maxHp: 500, def: 0, block: 0, statuses: {} });
    const strike = (foe) => {
      giveHand(b, ['laser']);
      const before = foe.hp;
      b.playCard(0, foe.uid);
      return before - foe.hp;
    };
    assert.equal(strike(normal), 7, '非异生兽不追加，也不消耗每回合机会');
    assert.equal(strike(beast), 12, '首次命中异生兽：7 光线 + 5 火伤');
    assert.equal(b.chesterMetaFieldTurn, b.playerTurns);
    assert.equal(strike(beast), 7, '同回合第二次命中不追加');
    b.beginPlayerTurn();
    assert.equal(strike(beast), 12, '新回合重新获得首次机会');
  });
});

test('切斯特 T2 记忆警察影响消除：随机整类清除一种 debuff，先于冻结惩罚 / 硬控判定，且变身优先', () => {
  const { b } = chesterBattle(301, 'chigusa_ren', 'chester_combine');
  b.takeFx();
  b.v.statuses = { freeze: 2 };
  b.v.energy = 0;
  b.rng.next = () => 0;
  b.beginPlayerTurn();
  assert.equal(b.v.statuses.freeze, undefined, '冻结被整类清除');
  assert.equal(b.v.energy, b.v.energyMax, '清除后不承受冻结的能量 -1');
  assert.ok(!b.log.some((line) => line.includes('被冻结：本回合基础能量 -1')));
  assert.ok(b.fx.some((f) => f.kind === 'assist' && f.id === 'chester_memory_clear'));

  const { b: stun } = chesterBattle(302, 'chigusa_ren', 'chester_combine');
  stun.v.statuses = { stun: 1 };
  stun.v.energy = 0;
  stun.beginPlayerTurn();
  assert.equal(stun.v.statuses.stun, undefined);
  assert.equal(stun.v.energy, stun.v.energyMax, '眩晕清在硬控判定前');
  assert.ok(!stun.log.some((line) => line.includes('处于眩晕')));

  const { b: multi } = chesterBattle(303, 'chigusa_ren', 'chester_combine');
  multi.v.statuses = { weak: 3, vulnerable: 2, stall: 1 };
  multi.rng.pick = (keys) => (keys.includes('weak') ? 'weak' : keys[0]);
  multi.beginPlayerTurn();
  assert.equal(multi.v.statuses.weak, undefined, '整类清除全部层数');
  assert.equal(multi.v.statuses.vulnerable, 2);
  assert.equal(multi.v.statuses.stall, 1);

  const { b: none } = chesterBattle(304, 'chigusa_ren', 'chester_combine');
  none.takeFx();
  none.v.statuses = { ultimate_ray_charge: 1, light: 1 };
  assert.equal(none.applyChesterMemoryClear(), null, '无 debuff 不触发');
  none.beginPlayerTurn();
  assert.equal(none.v.statuses.ultimate_ray_charge, 1, 'buff 不清');
  assert.equal(none.v.statuses.light, 1);
  assert.ok(!none.fx.some((f) => f.kind === 'assist' && f.id === 'chester_memory_clear'));

  withTestNexusUltra(() => {
    const { b: raid } = chesterBattle(305, 'chigusa_ren', 'chester_combine');
    raid.v.statuses = { weak: 1 };
    raid.fuel = 0;
    raid.beginPlayerTurn();
    assert.equal(raid.phase, 'tiga');
    assert.equal(raid.tiga.statuses.weak, 1, '燃油耗尽先变身，不发生该回合机体协战 / T2 清除');
    assert.equal(raid.ultraCfg, db.config.test_nexus_standin);
  });
});

test('切斯特 T3 预知者战术指导：抽牌+补牌后按当前费用随机减一张攻击卡 1 费，仅本回合有效', () => {
  const { b } = chesterBattle(401, 'chigusa_ren', 'chester_mega_cannon');
  giveHand(b, ['laser', 'missile', 'rocket_barrage', 'evade']);
  b.costDown = 1;
  const hand = b.piles.hand;
  const before = hand.map((inst) => b.costOf(inst));
  b.rng.pick = (list) => list.find((inst) => inst.uid === 'chand2') || list[0];
  const picked = b.applyChesterPrecog();
  assert.equal(picked.uid, 'chand2');
  assert.equal(picked.discount, 1);
  assert.equal(picked.discountTurn, b.turn);
  assert.equal(b.costOf(picked), before[2] - 1);
  assert.equal(b.costOf(hand[1]), before[1], '当前费用 1 的攻击卡不符合 ≥2，不被选');
  assert.equal(hand[3].discount, undefined, '技能卡不被选');
  b.turn += 1;
  assert.equal(b.costOf(picked), cardView(db, picked).cost - 1, '下一回合折扣失效（仅剩 costDown）');

  const { b: drawB } = chesterBattle(402, 'chigusa_ren', 'chester_mega_cannon');
  drawB.piles.hand = [];
  drawB.piles.discard = [];
  drawB.piles.draw = [
    { uid: 'dd1', id: 'laser', mode: 'vehicle' },
    { uid: 'dd2', id: 'evade', mode: 'vehicle' },
    { uid: 'dd3', id: 'missile', mode: 'vehicle' },
    { uid: 'dd4', id: 'laser', mode: 'vehicle' },
    { uid: 'dd5', id: 'missile', mode: 'vehicle' },
  ];
  drawB.rng.pick = (list) => list.find((inst) => inst.id === 'missile') || null;
  drawB.beginPlayerTurn();
  const discounted = drawB.piles.hand.filter((inst) => inst.discount === 1);
  assert.equal(discounted.length, 1, '抽牌结束后只减一张');
  assert.equal(discounted[0].id, 'missile');
  assert.equal(discounted[0].discountTurn, drawB.turn);

  const { b: none } = chesterBattle(403, 'chigusa_ren', 'chester_mega_cannon');
  giveHand(none, ['laser', 'evade']);
  assert.equal(none.applyChesterPrecog(), null, '无合格卡不触发/不报错');
  assert.ok(none.piles.hand.every((inst) => inst.discount === undefined));
});

test('切斯特 T4 加油！：燃油=1 时攻击卡伤害 Math.round(+20%)，不作用于协战追加与奥特曼阶段', () => {
  const { b } = chesterBattle(501, 'himeya_jun', 'chester_hyper_strike');
  const foe = plainFoe(b);
  b.attackCardDamageContext = true;
  b.fuel = 2;
  assert.equal(b.vehicleDamage(7, foe, 'light'), 7);
  b.fuel = 1;
  assert.equal(b.vehicleDamage(7, foe, 'light'), 8, '7×1.2=8.4→8');
  assert.equal(b.vehicleDamage(6, foe, 'firepower'), 7, '6×1.2=7.2→7');
  assert.equal(b.vehicleDamage(7, foe, 'light', { assistBonus: true }), 7, '协战追加不增幅');
  b.attackCardDamageContext = false;
  assert.equal(b.vehicleDamage(7, foe, 'light'), 7, '非攻击卡上下文不增幅');
});

test('切斯特 T4 加油！：机体阶段胜利恢复 3% 奈克瑟斯最大耐久；null 无收益、奥特曼阶段不触发、finish 幂等', () => {
  withTestNexusUltra(() => {
    const { run, b } = chesterBattle(511, 'himeya_jun', 'chester_hyper_strike', {
      setup: (r) => { r.ultraHp = 100; },
    });
    const max = run.tigaMaxHp;
    const expected = Math.max(1, Math.floor((max * 3) / 100));
    for (const e of b.aliveEnemies()) b.dealDamage(e, 99999, { attack: true, attacker: b.v });
    assert.equal(b.phase, 'won');
    assert.equal(b.tiga, null);
    b.finish();
    assert.equal(run.ultraHp, 100 + expected);
    b.finish();
    assert.equal(run.ultraHp, 100 + expected, 'finish 重复调用不重复治疗');
    assert.equal(run.vehicleHp, b.v.hp);

    const empty = chesterBattle(512, 'chigusa_ren', 'chester_hyper_strike');
    for (const e of empty.b.aliveEnemies()) empty.b.dealDamage(e, 99999, { attack: true, attacker: empty.b.v });
    empty.b.finish();
    assert.equal(empty.run.ultraHp, null, 'ultraHp 未初始化无收益并保持 null');

    const ultraWin = chesterBattle(513, 'himeya_jun', 'chester_hyper_strike');
    ultraWin.b.fuel = 0;
    ultraWin.b.beginPlayerTurn();
    assert.equal(ultraWin.b.phase, 'tiga');
    ultraWin.b.tiga.hp = 123;
    for (const e of ultraWin.b.aliveEnemies()) ultraWin.b.dealDamage(e, 99999, { attack: true, attacker: ultraWin.b.tiga });
    ultraWin.b.finish();
    assert.equal(ultraWin.run.ultraHp, 123, '奥特曼阶段胜利不触发机体胜利 3% 治疗');
  });
});

test('终极射线充能：消耗且每场一次、可叠层、抽 2；跨回合保留、不跨战斗；变身时每层 +1 持续回合后清除', () => {
  const { run, b } = chesterBattle(601, 'himeya_jun', 'chester_hyper_strike');
  const foe = plainFoe(b);
  b.piles.hand = [
    { uid: 'cg1', id: 'ultimate_vanisher_charge', mode: 'vehicle' },
    { uid: 'cg2', id: 'ultimate_vanisher_charge', mode: 'vehicle' },
  ];
  b.piles.draw = [
    { uid: 'cgd1', id: 'laser', mode: 'vehicle' },
    { uid: 'cgd2', id: 'evade', mode: 'vehicle' },
  ];
  b.piles.discard = [];
  b.piles.exhaust = [];
  b.v.energy = 99;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(b.v.statuses.ultimate_ray_charge, 1);
  assert.equal(b.piles.hand.length, 3, '打出一张后抽 2 张 + 手里剩余的另 1 张同名卡');
  assert.ok(b.piles.exhaust.some((c) => c.id === 'ultimate_vanisher_charge'), '使用后进消耗堆');
  assert.equal(b.cardsUsedOncePerBattle.has('ultimate_vanisher_charge'), true);
  assert.equal(b.canPlay(0).ok, false, '每场一次：第二张同名卡 canPlay 应拒绝');
  assert.equal(b.playCard(0, foe.uid).ok, false, '第二张同名卡不可再用');
  assert.equal(b.v.statuses.ultimate_ray_charge, 1, '第二张未打出，不增加光能');
  // 光能可叠层（addStatus 无 maxStacks 截断）
  b.addStatus(b.v, 'ultimate_ray_charge', 2);
  assert.equal(b.v.statuses.ultimate_ray_charge, 3, '光能可叠层（1 + 2 = 3）');
  b.decayStatuses(b.v);
  assert.equal(b.v.statuses.ultimate_ray_charge, 3, '不在 decayStatuses 中，跨回合保留');
  b.endTurn();
  assert.equal(b.v.statuses.ultimate_ray_charge, 3, '完整回合结束后仍保留');
  const nextBattle = chesterBattle(602, 'himeya_jun', 'chester_hyper_strike');
  assert.equal(nextBattle.b.v.statuses.ultimate_ray_charge, undefined, '新战斗不继承');
  assert.notEqual(nextBattle.run, run);

  withTestNexusUltra(() => {
    for (const n of [0, 1, 2, 3]) {
      const { b: tb } = chesterBattle(603 + n, 'himeya_jun', 'chester_hyper_strike');
      const baseTurns = tb.run.tigaTurns;
      if (n > 0) {
        tb.v.statuses.ultimate_ray_charge = n;
        tb.v.freshStatuses = new Set(['ultimate_ray_charge']);
      }
      tb.transform();
      assert.equal(tb.tiga.turnsLeft, baseTurns + n, `${n} 层光能：奥特曼持续回合 +${n}`);
      assert.equal(tb.tiga.turnsMax, baseTurns + n, `${n} 层：turnsMax 也包含加成`);
      assert.equal(tb.tiga.statuses.ultimate_ray_charge, undefined, '光能变身时不继承');
      assert.equal(tb.v.statuses.ultimate_ray_charge, undefined, '机体光能在变身时清除');
      if (n > 0) {
        assert.ok(tb.log.some((line) => line.includes('在变身时清除')), '保留原有清除日志');
        assert.ok(tb.log.some((line) => line.includes(`存在的回合 +${n}`)), '光能加持续回合日志');
      }
      assert.equal(tb.ultraCfg, db.config.test_nexus_standin);
    }
  });
});

test('终极射线射击：有光能时伤害固定 55（2 层仍 55）并清空全部光能，无光能 30；非消耗', () => {
  const { b } = chesterBattle(611, 'himeya_jun', 'chester_hyper_strike');
  const foe = plainFoe(b);
  b.v.statuses.ultimate_ray_charge = 2;
  giveHand(b, ['ultimate_vanisher_shot']);
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 1000 - 55, '2 层光能的射击仍固定 55，不是 110');
  assert.equal(b.v.statuses.ultimate_ray_charge, undefined, '使用后全部光能清除');
  assert.ok(b.piles.discard.some((c) => c.id === 'ultimate_vanisher_shot'));
  assert.ok(!b.piles.exhaust.some((c) => c.id === 'ultimate_vanisher_shot'), '射击非消耗');

  const { b: noCharge } = chesterBattle(612, 'himeya_jun', 'chester_hyper_strike');
  const foe2 = plainFoe(noCharge);
  giveHand(noCharge, ['ultimate_vanisher_shot']);
  noCharge.playCard(0, foe2.uid);
  assert.equal(foe2.hp, 1000 - 30, '无光能 30');
  assert.equal(noCharge.v.statuses.ultimate_ray_charge, undefined);
});

test('阿比洛克导弹：8×3 连射衰减；三段全部命中同目标才施加 2 层炙蚀；目标提前死亡不补发', () => {
  const { b } = chesterBattle(621, 'himeya_jun', 'chester_hyper_strike');
  const foe = plainFoe(b);
  giveHand(b, ['abylock_missile']);
  b.hitChance = () => 1;
  b.rng.next = () => 0.99;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 1000 - 24);
  assert.equal(foe.statuses.poison, 2);
  assert.ok(b.piles.discard.some((c) => c.id === 'abylock_missile'));
  assert.ok(!b.piles.exhaust.some((c) => c.id === 'abylock_missile'));

  const { b: miss } = chesterBattle(622, 'himeya_jun', 'chester_hyper_strike');
  const foe2 = plainFoe(miss);
  giveHand(miss, ['abylock_missile']);
  miss.hitChance = (i) => (i === 0 ? 1 : 0);
  miss.rng.next = () => 0.5;
  miss.playCard(0, foe2.uid);
  assert.equal(foe2.hp, 1000 - 8);
  assert.equal(foe2.statuses.poison, undefined, '有段落落空不施加炙蚀');

  const { b: swap } = chesterBattle(623, 'himeya_jun', 'chester_hyper_strike', {
    encounter: { id: 'chester_two_foes', name: '双敌测试', kind: 'normal', enemies: ['gorzan', 'gorzan'] },
  });
  const first = swap.enemies[0];
  const second = swap.enemies[1];
  Object.assign(first, { hp: 10, maxHp: 10, def: 0, block: 0, statuses: {} });
  Object.assign(second, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {} });
  giveHand(swap, ['abylock_missile']);
  swap.hitChance = () => 1;
  swap.rng.next = () => 0.99;
  swap.playCard(0, first.uid);
  assert.equal(first.alive, false, '原始目标在前两段死亡');
  assert.equal(second.hp, 1000 - 8, '第三段转火其他敌人');
  assert.equal(second.statuses.poison, undefined, '原始目标死亡不补发炙蚀');
});

test('突击射线与超级突入射击：自身状态条件、固定施加状态与不转火', () => {
  const buffsOnly = chesterBattle(631, 'chigusa_ren', 'chester_hyper_strike');
  const foe = plainFoe(buffsOnly.b);
  giveHand(buffsOnly.b, ['strike_vanisher']);
  buffsOnly.b.v.statuses = { ultimate_ray_charge: 1, light: 1 };
  buffsOnly.b.playCard(0, foe.uid);
  assert.equal(foe.hp, 1000 - 24);
  assert.equal(foe.statuses.vulnerable, 2, '仅有增益仍算无不良状态');

  const debuffed = chesterBattle(632, 'chigusa_ren', 'chester_hyper_strike');
  const foe2 = plainFoe(debuffed.b);
  giveHand(debuffed.b, ['strike_vanisher']);
  debuffed.b.v.statuses = { weak: 1 };
  debuffed.b.playCard(0, foe2.uid);
  assert.equal(foe2.statuses.vulnerable, undefined, '自身有 debuff 不施加装甲破损');

  const kill = chesterBattle(633, 'chigusa_ren', 'chester_hyper_strike', {
    encounter: { id: 'chester_two_foes_b', name: '双敌测试', kind: 'normal', enemies: ['gorzan', 'gorzan'] },
  });
  const first = kill.b.enemies[0];
  const second = kill.b.enemies[1];
  Object.assign(first, { hp: 10, maxHp: 10, def: 0, block: 0, statuses: {} });
  Object.assign(second, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {} });
  giveHand(kill.b, ['strike_vanisher']);
  kill.b.playCard(0, first.uid);
  assert.equal(first.alive, false);
  assert.equal(second.hp, 1000);
  assert.equal(second.statuses.vulnerable, undefined, 'onlyOriginalTarget 不转火施加');

  const hyper = chesterBattle(634, 'chigusa_ren', 'chester_hyper_strike');
  const hf = plainFoe(hyper.b);
  giveHand(hyper.b, ['hyper_strike_vanisher']);
  hyper.b.playCard(0, hf.uid);
  assert.equal(hf.hp, 1000 - 20);
  assert.equal(hf.statuses.vulnerable, 2);
  assert.equal(hf.statuses.imbalance, 1);
  assert.equal(hf.statuses.poison, undefined, '无光明不追加炙蚀');

  const lit = chesterBattle(635, 'chigusa_ren', 'chester_hyper_strike');
  const lf = plainFoe(lit.b);
  giveHand(lit.b, ['hyper_strike_vanisher']);
  lit.b.v.statuses = { light: 1 };
  lit.b.playCard(0, lf.uid);
  assert.equal(lf.hp, 1000 - 20);
  assert.equal(lf.statuses.vulnerable, 2);
  assert.equal(lf.statuses.imbalance, 1);
  assert.equal(lf.statuses.poison, 2, '自身拥有光明时额外 2 层炙蚀');
});

test('百万加农突击射线：36 光线；本次命中按 50% 无视当前护盾，被无视部分不消耗', () => {
  const { b } = chesterBattle(641, 'himeya_jun', 'chester_hyper_strike');
  const foe = plainFoe(b, { block: 40 });
  giveHand(b, ['mega_cannon_vanisher']);
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 1000 - 16, '36 伤害：忽略 20 护盾后吸收 20，16 进耐久');
  assert.equal(foe.block, 20, '被无视的 20 护盾不消耗，剩余 20');

  const small = chesterBattle(642, 'himeya_jun', 'chester_hyper_strike');
  const foe2 = plainFoe(small.b, { block: 10 });
  giveHand(small.b, ['mega_cannon_vanisher']);
  small.b.playCard(0, foe2.uid);
  assert.equal(foe2.hp, 1000 - 31, '有效吸收上限 floor(10*0.5)=5');
  assert.equal(foe2.block, 5);
});

// ---------- 千树怜 · 六位羁绊（CHESTER E2） ----------

test('千树怜·野野宫瑞生：清除自身 debuff 给 6 护盾（T2/卡牌/清心各算一次）；低耐久护盾 +25%；到期/抵消/变身移除不算', () => {
  const { b } = newBattle(2101, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_combine',
    bonds: ['chigusa_nonomiya'],
    passives: [],
  });
  b.v.statuses = { weak: 2, vulnerable: 1 };
  b.rng.pick = (keys) => (keys.includes('weak') ? 'weak' : keys[0]);
  b.beginPlayerTurn();
  assert.equal(b.v.statuses.weak, undefined, 'T2 随机清除 weak 全部层数');
  assert.equal(b.v.statuses.vulnerable, 1);
  assert.equal(b.v.block, 6, 'T2 清除属于成功清除，获得 6 护盾');

  const card = newBattle(2102, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_assault',
    bonds: ['chigusa_nonomiya'],
    passives: [],
  });
  card.b.v.statuses = { weak: 1 };
  card.b.v.block = 0;
  card.b.v.energy = 5;
  card.b.piles.hand = [{ uid: 'armor', id: 'emergency_armor', mode: 'vehicle' }];
  assert.equal(card.b.playCard(0, null).ok, true);
  assert.equal(card.b.v.statuses.weak, undefined);
  assert.equal(card.b.v.block, 18, '应急装甲 12 + 成功清除 6');

  const all = newBattle(2103, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_assault',
    bonds: ['chigusa_nonomiya'],
    passives: [],
  });
  all.b.v.statuses = { poison: 2, weak: 2, vulnerable: 2 };
  all.b.v.block = 0;
  all.b.v.energy = 5;
  all.b.piles.hand = [{ uid: 'junior', id: 'cherished_junior', mode: 'vehicle' }];
  all.b.playCard(0, null);
  assert.equal(all.b.v.statuses.poison, undefined);
  assert.equal(all.b.v.statuses.weak, undefined);
  assert.equal(all.b.v.statuses.vulnerable, undefined);
  assert.equal(all.b.v.block, 18, '每种被清状态各算一次，共 3 种 × 6');

  const decay = newBattle(2104, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_assault',
    bonds: ['chigusa_nonomiya'],
    passives: [],
  });
  decay.b.v.statuses = { weak: 1 };
  decay.b.v.block = 0;
  decay.b.decayStatuses(decay.b.v);
  assert.equal(decay.b.v.statuses.weak, undefined);
  assert.equal(decay.b.v.block, 0, '自然到期不算成功清除');

  const cancel = newBattle(2105, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_assault',
    bonds: ['chigusa_nonomiya'],
    passives: [],
  });
  cancel.b.v.statuses = { weakness: 1 };
  cancel.b.v.block = 0;
  cancel.b.addStatus(cancel.b.v, 'strength', 1);
  assert.equal(cancel.b.v.statuses.weakness, undefined, '正反抵消');
  assert.equal(cancel.b.v.block, 0, '抵消不算成功清除');

  withTestNexusUltra(() => {
    const tr = newBattle(2106, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_nonomiya'],
      passives: [],
    });
    tr.b.v.statuses = { freeze: 1 };
    tr.b.v.block = 0;
    tr.b.transform();
    assert.equal(tr.b.tiga.statuses.freeze, undefined, '变身硬控解除');
    assert.equal(tr.b.tiga.block, 0, '变身解除硬控不算成功清除');
    assert.ok(!tr.b.log.some((line) => line.includes('我想保护你们')));

    const low = newBattle(2107, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_combine',
      bonds: ['chigusa_nonomiya'],
      passives: [],
      setup: (r) => r.bondAbilities.push('chigusa_nonomiya'),
    });
    low.b.v.hp = Math.floor(low.b.v.maxHp * 0.3);
    low.b.v.statuses = { weak: 1 };
    low.b.v.block = 0;
    low.b.rng.pick = (keys) => keys[0];
    low.b.beginPlayerTurn();
    assert.equal(low.b.v.block, 8, '低耐久时 T2 清除给的 6 护盾 ×1.25 → 8');

    const bonus = newBattle(2108, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_nonomiya'],
      passives: [],
      setup: (r) => r.bondAbilities.push('chigusa_nonomiya'),
    });
    bonus.b.v.hp = Math.floor(bonus.b.v.maxHp * 0.3);
    bonus.b.v.block = 0;
    bonus.b.gainBlock(bonus.b.v, 10);
    assert.equal(bonus.b.v.block, 13, '所有护盾来源 +25%，Math.round(10×1.25)');
  });
});

test('千树怜·孤门一辉：光明按实际新增加持续回合累计，每满 4 回合 +1 能源（余数保留、跨变身保留、继承光不计）', () => {
  const { b } = newBattle(2201, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_assault',
    bonds: ['chigusa_komon'],
    passives: [],
  });
  b.addStatus(b.v, 'light', 3);
  assert.equal(b.v.statuses.energy, undefined);
  b.addStatus(b.v, 'light', 1);
  assert.equal(b.v.statuses.energy, 1);
  b.addStatus(b.v, 'light', 3);
  assert.equal(b.v.statuses.energy, 1, '余数保留，不满 4 不触发');
  b.addStatus(b.v, 'light', 2);
  assert.equal(b.v.statuses.energy, 2);

  withTestNexusUltra(() => {
    const { b: tb } = newBattle(2202, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_komon'],
      passives: [],
    });
    tb.addStatus(tb.v, 'light', 3);
    assert.equal(tb.chigusaKomonLightTurnCount, 3);
    tb.transform();
    assert.equal(tb.chigusaKomonLightTurnCount, 3, '跨变身保留累计');
    assert.equal(tb.tiga.statuses.energy, undefined, '变身继承的光不算新获得');
    tb.addStatus(tb.tiga, 'light', 1);
    assert.equal(tb.tiga.statuses.energy, 1, '变身后累计第 4 回合触发');
  });
});

test('千树怜·西条凪：耐久<50% 时整次敌方攻击额外 10% 闪避；既有一次性闪避先判；未闪避再判本 10%', () => {
  const make = (seed) => {
    const { b } = newBattle(seed, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_nagi'],
      passives: [],
    });
    const foe = b.enemies[0];
    foe.atk = 0;
    foe.move = { id: 'test_enemy_attack', name: '测试攻击', intent: 'attack', damage: 10 };
    foe.plans = [foe.move];
    return { b, foe };
  };

  const dodge = make(2301);
  dodge.b.v.hp = Math.floor(dodge.b.v.maxHp * 0.4);
  const before = dodge.b.v.hp;
  dodge.b.rng.next = () => 0.05;
  dodge.b.enemyAct(dodge.foe);
  assert.equal(dodge.b.v.hp, before, '10% 判定成功，整次攻击闪避');
  assert.ok(dodge.b.log.some((line) => line.includes('强迫回避')));

  const hit = make(2302);
  hit.b.v.hp = Math.floor(hit.b.v.maxHp * 0.4);
  const beforeHit = hit.b.v.hp;
  hit.b.rng.next = () => 0.5;
  hit.b.enemyAct(hit.foe);
  assert.equal(hit.b.v.hp, beforeHit - 10, '10% 判定失败，正常受到 10 点');

  const high = make(2303);
  high.b.v.hp = high.b.v.maxHp;
  const beforeHigh = high.b.v.hp;
  high.b.rng.next = () => 0;
  high.b.enemyAct(high.foe);
  assert.equal(high.b.v.hp, beforeHigh - 10, '耐久不低于 50% 时不追加闪避判定');
  assert.ok(!high.b.log.some((line) => line.includes('强迫回避')));

  const order = make(2304);
  order.b.v.hp = Math.floor(order.b.v.maxHp * 0.4);
  order.b.nextEnemyDodgeChances = [0];
  const beforeOrder = order.b.v.hp;
  const seq = [0.5, 0.05];
  order.b.rng.next = () => (seq.length ? seq.shift() : 0.5);
  order.b.enemyAct(order.foe);
  assert.equal(order.b.v.hp, beforeOrder, '一次性闪避先判定失败，再判定本 10% 成功');
  assert.equal(order.b.nextEnemyDodgeChances.length, 0);
});

test('千树怜·西条凪进阶：最后燃油回合/最后持续回合内每次攻击卡命中回 1 耐久（多段按段；不吃额外伤害）', () => {
  const { b } = newBattle(2310, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_assault',
    bonds: ['chigusa_nagi'],
    passives: [],
    setup: (r) => r.bondAbilities.push('chigusa_nagi'),
  });
  const foe = plainFoe(b);
  b.v.hp = b.v.maxHp - 10;
  b.fuel = 1;
  giveHand(b, ['vulcan']);
  b.hitChance = () => 1;
  b.playCard(0, foe.uid);
  assert.equal(b.v.hp, b.v.maxHp - 7, '3 段全中回 3 点耐久');

  const off = newBattle(2311, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_assault',
    bonds: ['chigusa_nagi'],
    passives: [],
    setup: (r) => r.bondAbilities.push('chigusa_nagi'),
  });
  const foe2 = plainFoe(off.b);
  off.b.v.hp = off.b.v.maxHp - 10;
  off.b.fuel = 2;
  giveHand(off.b, ['vulcan']);
  off.b.hitChance = () => 1;
  off.b.playCard(0, foe2.uid);
  assert.equal(off.b.v.hp, off.b.v.maxHp - 10, '非最后燃油回合不回血');

  withTestNexusUltra(() => {
    const { b: tb } = newBattle(2312, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_nagi'],
      passives: [],
      setup: (r) => r.bondAbilities.push('chigusa_nagi'),
    });
    tb.transform();
    const te = plainFoe(tb);
    tb.tiga.hp = tb.tiga.maxHp - 10;
    tb.tiga.turnsLeft = 1;
    tb.piles.hand = [{ uid: 'tlast', id: 'u_mist_slash', mode: 'tiga' }];
    tb.tiga.energy = 99;
    tb.playCard(0, te.uid);
    assert.equal(tb.tiga.hp, tb.tiga.maxHp - 9, '奈克瑟斯最后一个持续回合命中回 1');
  });
});

test('千树怜·吉良泽优：每次成功受到 debuff 后每回合最多 1 次战术分析；免疫/抵抗不触发', () => {
  const { b } = newBattle(2401, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_assault',
    bonds: ['chigusa_kirazawa'],
    passives: [],
  });
  b.addStatus(b.v, 'weak', 1);
  assert.equal(b.v.statuses.power_draw, 1);
  b.addStatus(b.v, 'imbalance', 1);
  assert.equal(b.v.statuses.power_draw, 1, '同回合最多触发一次');
  b.beginPlayerTurn();
  b.addStatus(b.v, 'weak', 1);
  assert.equal(b.v.statuses.power_draw, 2, '新回合重新可获得');

  const immune = newBattle(2402, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_assault',
    bonds: ['chigusa_kirazawa'],
    passives: ['prometheus_son'],
  });
  immune.b.addStatus(immune.b.v, 'intel', 1);
  assert.equal(immune.b.v.statuses.intel, undefined);
  assert.equal(immune.b.v.statuses.power_draw, undefined, '被免疫不触发');

  const resist = newBattle(2403, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_assault',
    bonds: ['chigusa_kirazawa'],
    passives: [],
  });
  const foe = resist.b.enemies[0];
  foe.move = {
    id: 'test_debuff',
    name: '测试干扰',
    intent: 'debuff',
    statuses: [{ status: 'weak', amount: 1 }],
    chance: 0,
  };
  resist.b.enemyAct(foe);
  assert.equal(resist.b.v.statuses.weak, undefined);
  assert.equal(resist.b.v.statuses.power_draw, undefined, '被抵抗不触发');
});

test('千树怜·吉良泽优进阶：自身光明 + 命中至少 2 种 debuff 的敌人，每张攻击卡首次 +3（bond、类型继承、不递归）', () => {
  const make = (seed, enemyStatuses, withLight) => {
    const { b } = newBattle(seed, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_hyper_strike',
      bonds: ['chigusa_kirazawa'],
      passives: [],
      setup: (r) => r.bondAbilities.push('chigusa_kirazawa'),
    });
    const foe = plainFoe(b, { statuses: enemyStatuses });
    if (withLight) b.v.statuses.light = 1;
    return { b, foe };
  };

  const ok = make(2411, { weak: 1, imbalance: 1 }, true);
  giveHand(ok.b, ['vulcan']);
  ok.b.hitChance = () => 1;
  ok.b.playCard(0, ok.foe.uid);
  assert.equal(ok.foe.hp, 1000 - 18 - 3, '3 段攻击卡只追加一次 3 伤害');
  const extra = ok.b.fx.filter((f) => f.kind === 'damage' && f.sources?.includes('怜，相信光！'));
  assert.equal(extra.length, 1, '不递归、只触发一次');
  assert.equal(extra[0].type, 'firepower', '额外伤害继承命中类型');

  const noLight = make(2412, { weak: 1, imbalance: 1 }, false);
  giveHand(noLight.b, ['vulcan']);
  noLight.b.hitChance = () => 1;
  noLight.b.playCard(0, noLight.foe.uid);
  assert.equal(noLight.foe.hp, 1000 - 18, '自身无光明不追加');

  const oneDebuff = make(2413, { weak: 1 }, true);
  giveHand(oneDebuff.b, ['vulcan']);
  oneDebuff.b.hitChance = () => 1;
  oneDebuff.b.playCard(0, oneDebuff.foe.uid);
  assert.equal(oneDebuff.foe.hp, 1000 - 18, '不足两种 debuff 不追加');
});

test('千树怜·海本隼人：胜利后按同步快照 <50% 恢复 2%（T4 3% 后仍按快照）；恰好 50% / null 不治疗', () => {
  withTestNexusUltra(() => {
    const { run, b } = newBattle(2501, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_hyper_strike',
      bonds: ['chigusa_umimoto'],
      passives: [],
      setup: (r) => {
        r.ultraHp = Math.floor(r.tigaMaxHp * 0.49);
      },
    });
    const max = run.tigaMaxHp;
    const start = run.ultraHp;
    const t4 = Math.max(1, Math.floor((max * 3) / 100));
    const umi = Math.max(1, Math.floor((max * 2) / 100));
    for (const e of b.aliveEnemies()) b.dealDamage(e, 99999, { attack: true, attacker: b.v });
    assert.equal(b.phase, 'won');
    b.finish();
    assert.equal(run.ultraHp, Math.min(max, start + t4 + umi), '治疗前快照 49%：T4 后仍触发海本 2%');

    const at50 = newBattle(2502, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_umimoto'],
      passives: [],
      setup: (r) => {
        r.ultraHp = Math.floor(r.tigaMaxHp * 0.5);
      },
    });
    const half = at50.run.ultraHp;
    for (const e of at50.b.aliveEnemies()) at50.b.dealDamage(e, 99999, { attack: true, attacker: at50.b.v });
    at50.b.finish();
    assert.equal(at50.run.ultraHp, half, '恰好 50% 不触发 <50%');

    const none = newBattle(2503, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_umimoto'],
      passives: [],
    });
    for (const e of none.b.aliveEnemies()) none.b.dealDamage(e, 99999, { attack: true, attacker: none.b.v });
    none.b.finish();
    assert.equal(none.run.ultraHp, null, 'ultraHp 未初始化视为满，不治疗');
  });
});

test('千树怜·海本隼人进阶：解锁后每 3 场胜利恢复 6%，计数存 bondProgress 并跨战斗保留', () => {
  withTestNexusUltra(() => {
    const run = new Run(db, 2601, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_umimoto'],
      passives: [],
    });
    assert.deepEqual(run.bondProgress, {});
    run.ultraHp = 1;
    run.recordVictory();
    run.recordVictory();
    assert.equal(run.bondProgress.chigusa_umimoto, undefined, '未解锁进阶不计数');
    assert.equal(run.ultraHp, 1);
    run.bondAbilities.push('chigusa_umimoto');
    const max = run.tigaMaxHp;
    const heal = Math.max(1, Math.floor((max * 6) / 100));
    run.recordVictory();
    assert.deepEqual(run.bondProgress.chigusa_umimoto, { victories: 1 });
    assert.equal(run.ultraHp, 1);
    run.recordVictory();
    assert.equal(run.bondProgress.chigusa_umimoto.victories, 2);
    assert.equal(run.ultraHp, 1);
    run.recordVictory();
    assert.equal(run.bondProgress.chigusa_umimoto.victories, 3);
    assert.equal(run.ultraHp, Math.min(max, 1 + heal));
    const restored = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
    assert.deepEqual(restored.bondProgress.chigusa_umimoto, { victories: 3 });
    restored.recordVictory();
    assert.equal(restored.bondProgress.chigusa_umimoto.victories, 4);
    assert.equal(restored.ultraHp, Math.min(max, 1 + heal), '第 4 胜不重复治疗');
  });
});

test('千树怜·水原沙罗：异生兽兑现死亡层数获得 1 层战术分析，每只实例一次，不按层数；pending=0 不触发', () => {
  withSpaceBeastEnemy(() => {
    const { run, b } = newBattle(2701, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_mizuhara'],
      passives: [],
      setup: (r) => {
        r.spaceBeastPending = 3;
      },
      encounter: spaceBeastEncounter(),
    });
    assert.equal(b.v.statuses.power_draw, 1, '3 层 pending 只给 1 层战术分析');
    assert.equal(run.spaceBeastPending, 0);
    const beast = b.enemies[0];
    run.spaceBeastPending = 2;
    b.applySpaceBeastSpawn(beast);
    assert.equal(b.v.statuses.power_draw, 1, '同一敌人实例不重复触发');

    run.spaceBeastPending = 1;
    const next = new Battle({ run, encounter: spaceBeastEncounter(), db, rng: new Rng(55) });
    next.start();
    assert.equal(next.v.statuses.power_draw, 1, '新敌人实例再次兑现时触发');

    const none = newBattle(2702, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_mizuhara'],
      passives: [],
      encounter: spaceBeastEncounter(),
    });
    assert.equal(none.b.v.statuses.power_draw, undefined, 'pending=0 不触发');
  });
});

test('千树怜·水原沙罗进阶：有光明时新受 debuff 数值 -1；减到 0 不算成功施加、不触发吉良普通/星空之鸟；增益不变', () => {
  const { b } = newBattle(2711, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_hyper_strike',
    bonds: ['chigusa_kirazawa', 'chigusa_mizuhara'],
    passives: ['star_bird'],
    setup: (r) => r.bondAbilities.push('chigusa_mizuhara'),
  });
  b.v.statuses = { light: 1 };
  b.addStatus(b.v, 'weak', 1);
  assert.equal(b.v.statuses.weak, undefined, '1 - 1 = 0 未施加');
  assert.equal(b.v.statuses.power_draw, undefined, '不触发吉良普通');
  assert.equal(b.v.statuses.crit_up, undefined, '不触发星空之鸟');
  b.addStatus(b.v, 'weak', 2);
  assert.equal(b.v.statuses.weak, 1, '2 - 1 = 1');
  assert.equal(b.v.statuses.power_draw, 1, '成功施加后吉良普通触发一次');
  assert.equal(b.v.statuses.crit_up, 10, '成功受到 debuff 后星空之鸟触发');
  b.addStatus(b.v, 'strength', 2);
  assert.equal(b.v.statuses.strength, 2, '增益不受水原进阶影响');
});

// ---------- 姬矢准 · 六位羁绊（CHESTER E2） ----------

test('姬矢准·塞拉：每累计 3 次暴击 +1 战术分析，多段每段独立，跨变身保留（两阶段）', () => {
  withTestNexusUltra(() => {
    const { b } = newBattle(2801, {
      protagonist: 'himeya_jun',
      mechId: 'chester_assault',
      bonds: ['himeya_sera'],
      passives: [],
      crit: true,
    });
    b.critChanceOf = () => 100;
    const foe = plainFoe(b);
    giveHand(b, ['laser']);
    b.playCard(0, foe.uid);
    giveHand(b, ['laser']);
    b.playCard(0, foe.uid);
    assert.equal(b.v.statuses.power_draw, undefined, '2 次暴击未满 3');
    assert.equal(b.himeyaSeraCritCount, 2);
    b.transform();
    b.critChanceOf = () => 100;
    foe.hp = 1000;
    foe.maxHp = 1000;
    foe.def = 0;
    foe.block = 0;
    foe.statuses = {};
    b.piles.hand = [{ uid: 'seracrit', id: 'u_mist_slash', mode: 'tiga' }];
    b.tiga.energy = 99;
    b.playCard(0, foe.uid);
    assert.equal(b.tiga.statuses.power_draw, 1, '跨变身第 3 次暴击触发');
    assert.equal(b.himeyaSeraCritCount, 3);
  });
});

test('姬矢准·塞拉进阶：奈克瑟斯战斗中实际治疗 >0 时额外获得 floor(实际恢复量×50%) 护盾；机体/无实际恢复不触发', () => {
  withTestNexusUltra(() => {
    const { b } = newBattle(2802, {
      protagonist: 'himeya_jun',
      mechId: 'chester_assault',
      bonds: ['himeya_sera'],
      passives: [],
      setup: (r) => r.bondAbilities.push('himeya_sera'),
    });
    b.transform();
    b.tiga.hp = b.tiga.maxHp - 10;
    b.tiga.block = 0;
    b.heal(b.tiga, 10);
    assert.equal(b.tiga.block, 5, '实际恢复 10 → floor(5) 护盾');
    b.tiga.block = 0;
    b.tiga.hp = b.tiga.maxHp - 3;
    b.heal(b.tiga, 10);
    assert.equal(b.tiga.block, 1, '实际恢复 3 → floor(1.5)=1');
    b.tiga.block = 0;
    b.tiga.hp = b.tiga.maxHp;
    b.heal(b.tiga, 5);
    assert.equal(b.tiga.block, 0, '实际恢复 0 不触发');
    b.v.hp = b.v.maxHp - 10;
    b.v.block = 0;
    b.heal(b.v, 10);
    assert.equal(b.v.block, 0, '机体形态治疗不触发');
  });
});

test('姬矢准·孤门一辉：每使用 5 张光线攻击卡使当前 actor 获得 1 回合光明（按卡不按段、跨变身、追击不算新卡）', () => {
  withTestNexusUltra(() => {
    const { b } = newBattle(2901, {
      protagonist: 'himeya_jun',
      mechId: 'chester_assault',
      bonds: ['himeya_komon'],
      passives: [],
    });
    const foe = plainFoe(b);
    b.hitChance = () => 1;
    for (let i = 0; i < 3; i++) {
      giveHand(b, ['laser']);
      b.playCard(0, foe.uid);
    }
    giveHand(b, ['mac2_laser_missile']);
    b.playCard(0, foe.uid);
    assert.equal(b.himeyaKomonLightCardCount, 4);
    assert.equal(b.v.statuses.light, undefined, '4 张光线攻击卡（含一张多段）未满 5');
    b.transform();
    foe.hp = 1000;
    foe.maxHp = 1000;
    foe.def = 0;
    foe.block = 0;
    foe.statuses = {};
    b.piles.hand = [{ uid: 'komonlight', id: 'u_specium', mode: 'tiga' }];
    b.tiga.energy = 99;
    b.playCard(0, foe.uid);
    assert.equal(b.himeyaKomonLightCardCount, 5);
    assert.equal(b.tiga.statuses.light, 1, '跨变身后第 5 张光线攻击卡触发光明');
  });
});

test('姬矢准·孤门一辉进阶：耐久<30% 时每回合开始获得力量/能源（机体与奥特曼阶段）', () => {
  const { b } = newBattle(2902, {
    protagonist: 'himeya_jun',
    mechId: 'chester_assault',
    bonds: ['himeya_komon'],
    passives: [],
    setup: (r) => r.bondAbilities.push('himeya_komon'),
  });
  b.v.hp = Math.floor(b.v.maxHp * 0.4);
  b.beginPlayerTurn();
  assert.equal(b.v.statuses.strength, undefined, '不低于 30% 不触发');
  assert.equal(b.v.statuses.energy, undefined);
  b.v.hp = Math.floor(b.v.maxHp * 0.2);
  b.beginPlayerTurn();
  assert.equal(b.v.statuses.strength, 1);
  assert.equal(b.v.statuses.energy, 1);
  withTestNexusUltra(() => {
    const { b: tb } = newBattle(2903, {
      protagonist: 'himeya_jun',
      mechId: 'chester_assault',
      bonds: ['himeya_komon'],
      passives: [],
      setup: (r) => r.bondAbilities.push('himeya_komon'),
    });
    tb.transform();
    tb.tiga.hp = Math.floor(tb.tiga.maxHp * 0.2);
    tb.beginPlayerTurn();
    assert.equal(tb.tiga.statuses.strength, 1, '奥特曼阶段同样生效');
    assert.equal(tb.tiga.statuses.energy, 1);
  });
});

test('姬矢准·西条凪：攻击卡未命中每漏一段 +1 锐视，每回合最多 2 次（下回合重置）', () => {
  const { b } = newBattle(3001, {
    protagonist: 'himeya_jun',
    mechId: 'chester_assault',
    bonds: ['himeya_nagi'],
    passives: [],
  });
  const foe = plainFoe(b);
  b.hitChance = () => 0;
  b.rng.next = () => 0.5;
  giveHand(b, ['vulcan']);
  b.playCard(0, foe.uid);
  assert.equal(b.v.statuses.keen_sight, 2, '3 段全漏但每回合最多 2 次');
  assert.equal(b.himeyaNagiMissCount, 2);
  b.beginPlayerTurn();
  b.hitChance = () => 0;
  b.rng.next = () => 0.5;
  giveHand(b, ['vulcan']);
  b.playCard(0, foe.uid);
  assert.equal(b.v.statuses.keen_sight, 4, '新回合重新计数（上一层锐视仍在，本回合再加 2）');
  assert.equal(b.himeyaNagiMissCount, 2);
});

test('姬矢准·西条凪进阶：每回合首次成功暴击获得 8 护盾；两阶段每回合一次', () => {
  const { b } = newBattle(3011, {
    protagonist: 'himeya_jun',
    mechId: 'chester_assault',
    bonds: ['himeya_nagi'],
    passives: [],
    setup: (r) => r.bondAbilities.push('himeya_nagi'),
    crit: true,
  });
  b.critChanceOf = () => 100;
  const foe = plainFoe(b);
  giveHand(b, ['laser']);
  b.playCard(0, foe.uid);
  assert.equal(b.v.block, 8);
  giveHand(b, ['laser']);
  b.playCard(0, foe.uid);
  assert.equal(b.v.block, 8, '同回合第二次暴击不再给盾');
  b.beginPlayerTurn();
  assert.equal(b.v.block, 0, '新回合护盾清零');
  giveHand(b, ['laser']);
  b.playCard(0, foe.uid);
  assert.equal(b.v.block, 8, '新回合首次暴击再次给盾');
});

test('姬矢准·吉良泽优：仅奥特曼阶段计敌方攻击命中奈克瑟斯，3 次 +1 战术分析；护盾吸收/拉斐尔免疫也算命中；自损/持续不计', () => {
  withTestNexusUltra(() => {
    const { b } = newBattle(3101, {
      protagonist: 'himeya_jun',
      mechId: 'chester_assault',
      bonds: ['himeya_kirazawa'],
      passives: ['raphael'],
    });
    const foe = b.enemies[0];
    foe.atk = 0;
    b.dealDamage(b.v, 10, { attack: true, attacker: foe, type: 'physical' });
    assert.equal(b.himeyaKirazawaEnemyHitCount, 0, '机体阶段不计');
    b.transform();
    b.tiga.hp = b.tiga.maxHp;
    b.tiga.block = 0;
    b.dealDamage(b.tiga, 10, { attack: true, attacker: foe, type: 'light' });
    assert.equal(b.himeyaKirazawaEnemyHitCount, 1, '拉斐尔免疫降为 0 也算命中');
    b.tiga.block = 999;
    b.dealDamage(b.tiga, 20, { attack: true, attacker: foe, type: 'physical' });
    assert.equal(b.himeyaKirazawaEnemyHitCount, 2, '护盾完全吸收也算命中');
    assert.equal(b.tiga.statuses.power_draw, undefined, '2 次未满 3');
    b.tiga.block = 0;
    b.dealDamage(b.tiga, 4, { attack: true, attacker: foe, type: 'physical' });
    assert.equal(b.himeyaKirazawaEnemyHitCount, 3);
    assert.equal(b.tiga.statuses.power_draw, 1, '第 3 次命中获得战术分析');
    b.applyDirectLoss(b.tiga, 1, '测试自损');
    b.tiga.statuses.poison = 1;
    b.tickPoison(b.tiga);
    assert.equal(b.himeyaKirazawaEnemyHitCount, 3, '自损与持续伤害不计');
    assert.equal(b.tiga.statuses.power_draw, 1);
    b.tiga.hp = b.tiga.maxHp;
    b.tiga.block = 999;
    b.dealDamage(b.tiga, 1, { attack: true, attacker: foe, type: 'physical' });
    b.dealDamage(b.tiga, 1, { attack: true, attacker: foe, type: 'physical' });
    assert.equal(b.tiga.statuses.power_draw, 1, '4、5 次命中保留余数');
    b.dealDamage(b.tiga, 1, { attack: true, attacker: foe, type: 'physical' });
    assert.equal(b.tiga.statuses.power_draw, 2, '第 6 次命中再次获得');
  });
});

test('姬矢准·吉良泽优进阶：每回合首次攻击命中带盾敌人该次命中无视 25% 护盾；与卡牌 50% 相加；无盾不消耗', () => {
  const make = (seed) =>
    newBattle(seed, {
      protagonist: 'himeya_jun',
      mechId: 'chester_hyper_strike',
      bonds: ['himeya_kirazawa'],
      passives: [],
      setup: (r) => r.bondAbilities.push('himeya_kirazawa'),
    });

  const combo = make(3201);
  const foe = plainFoe(combo.b, { block: 40 });
  giveHand(combo.b, ['mega_cannon_vanisher']);
  combo.b.playCard(0, foe.uid);
  assert.equal(foe.hp, 1000 - 26, '50%+25%：护盾有效吸收上限 10，突破 26');
  assert.equal(foe.block, 30);
  assert.equal(combo.b.himeyaKirazawaShieldIgnoreTurn, combo.b.playerTurns);
  giveHand(combo.b, ['mega_cannon_vanisher']);
  combo.b.playCard(0, foe.uid);
  assert.equal(foe.hp, 1000 - 26 - 21, '同回合第二张卡不再有 25% 加成');
  assert.equal(foe.block, 15);

  const later = make(3202);
  const foe2 = plainFoe(later.b);
  giveHand(later.b, ['laser']);
  later.b.playCard(0, foe2.uid);
  assert.equal(later.b.himeyaKirazawaShieldIgnoreTurn, -1, '命中无盾敌人不消耗每回合机会');
  foe2.block = 40;
  giveHand(later.b, ['mega_cannon_vanisher']);
  later.b.playCard(0, foe2.uid);
  assert.equal(foe2.hp, 1000 - 7 - 26);
  assert.equal(foe2.block, 30);

  const cap = make(3203);
  const foe3 = plainFoe(cap.b, { block: 40 });
  cap.b.attackCardDamageContext = true;
  cap.b.dealDamage(foe3, 10, { attack: true, attacker: cap.b.v, type: 'light', shieldIgnorePct: 90 });
  assert.equal(foe3.hp, 990);
  assert.equal(foe3.block, 40, '25+90 封顶 100%：护盾不吸收也不消耗');
});

test('姬矢准·佐久田惠：进入休整节点恢复奈克瑟斯 5% 最大耐久；ultraHp=null 无收益；非休整/无羁绊不触发', () => {
  withTestNexusUltra(() => {
    const makeRun = (seed, bonds = ['himeya_sakuta']) =>
      new Run(db, seed, { protagonist: 'himeya_jun', mechId: 'chester_assault', passives: [], bonds });
    const run = makeRun(3301);
    const nodes = [...run.maps[0].nodes.values()];
    const rest = nodes.find((n) => n.type === 'rest');
    assert.ok(rest);
    const max = run.tigaMaxHp;
    const heal = Math.max(1, Math.floor((max * 5) / 100));
    run.ultraHp = 1;
    run.availableNodes = () => [rest.id];
    assert.equal(run.travel(rest.id), true);
    assert.equal(run.ultraHp, 1 + heal, '进入休整节点恢复 5% 最大耐久');

    const nullRun = makeRun(3302);
    nullRun.availableNodes = () => [rest.id];
    nullRun.travel(rest.id);
    assert.equal(nullRun.ultraHp, null, 'ultraHp 未初始化无收益且保持 null');

    const noBond = makeRun(3303, []);
    noBond.ultraHp = 1;
    noBond.availableNodes = () => [rest.id];
    noBond.travel(rest.id);
    assert.equal(noBond.ultraHp, 1, '没有羁绊不触发');

    const battleNode = nodes.find((n) => ['battle', 'elite', 'boss'].includes(n.type));
    assert.ok(battleNode);
    const other = makeRun(3304);
    other.ultraHp = 1;
    other.availableNodes = () => [battleNode.id];
    other.travel(battleNode.id);
    assert.equal(other.ultraHp, 1, '非休整节点不触发');
  });
});

test('姬矢准·佐久田惠进阶：完整回合（含敌方阶段）结束无 HP 损失才恢复 1%；损失/中毒/自损+治疗均不触发；与石之翼可同回合触发', () => {
  const make = (seed, passives = []) =>
    newBattle(seed, {
      protagonist: 'himeya_jun',
      mechId: 'falcon1',
      bonds: ['himeya_sakuta'],
      passives,
      setup: (r) => r.bondAbilities.push('himeya_sakuta'),
    });
  const healAmount = (b) => Math.max(1, Math.floor((b.v.maxHp * 1) / 100));

  const clear = make(3311);
  clear.b.v.hp = clear.b.v.maxHp - 30;
  clear.b.v.block = 999; // 直接设置，不计入“本回合获得护盾”
  clear.b.enemyPhase = () => {}; // 隔离敌方随机招式/新火焰炙蚀，本段只测回合末治疗判定
  const beforeClear = clear.b.v.hp;
  clear.b.endTurn();
  assert.equal(clear.b.v.hp, beforeClear + healAmount(clear.b), '整回合无 HP 损失恢复 1%');

  const hurt = make(3312);
  hurt.b.v.hp = hurt.b.v.maxHp - 30;
  hurt.b.v.block = 0;
  // 固定用普通物理攻击，避免敌方随机选到带炙蚀的火焰招式影响本段 HP 判定
  hurt.b.enemies[0].plans = [{ id: 'probe_hurt', name: '测试攻击', intent: 'attack', damage: 5, times: 1 }];
  hurt.b.enemies[0].move = hurt.b.enemies[0].plans[0];
  hurt.b.enemyCritChance = () => 0;
  const beforeHurt = hurt.b.v.hp;
  hurt.b.endTurn();
  assert.ok(hurt.b.v.hp < beforeHurt, '敌方阶段造成 HP 损失');
  assert.ok(!hurt.b.fx.some((f) => f.kind === 'bond' && f.name === '不要一直责怪自己'));

  const lost = make(3313);
  lost.b.v.hp = lost.b.v.maxHp - 50;
  lost.b.v.block = 999;
  lost.b.enemyPhase = () => {};
  lost.b.applyDirectLoss(lost.b.v, 10, '测试');
  lost.b.heal(lost.b.v, 5);
  const beforeLost = lost.b.v.hp;
  lost.b.endTurn();
  assert.equal(lost.b.v.hp, beforeLost, '本回合损失过 HP，治疗不能抵消，不触发');
  assert.ok(!lost.b.fx.some((f) => f.kind === 'bond' && f.name === '不要一直责怪自己'));

  const poison = make(3314);
  poison.b.v.hp = poison.b.v.maxHp - 40;
  poison.b.v.statuses.poison = 1;
  poison.b.beginPlayerTurn();
  poison.b.v.block = 999;
  poison.b.enemyPhase = () => {};
  const beforePoisonEnd = poison.b.v.hp;
  poison.b.endTurn();
  assert.equal(poison.b.v.hp, beforePoisonEnd, '回合开始炙蚀损失也计入本回合');
  assert.ok(!poison.b.fx.some((f) => f.kind === 'bond' && f.name === '不要一直责怪自己'));

  const wing = make(3315, ['stone_wing']);
  wing.b.v.hp = wing.b.v.maxHp - 100;
  wing.b.v.block = 999;
  wing.b.enemyPhase = () => {};
  const beforeWing = wing.b.v.hp;
  const stone = Math.max(1, Math.floor((wing.b.v.maxHp * 0.5) / 100));
  wing.b.endTurn();
  assert.equal(wing.b.v.hp, beforeWing + stone + healAmount(wing.b), '石之翼与佐久田同回合均可触发');
  assert.ok(wing.b.fx.some((f) => f.kind === 'passive' && f.name === '疗伤的石之翼'));
  assert.ok(wing.b.fx.some((f) => f.kind === 'bond' && f.name === '不要一直责怪自己'));
});

test('姬矢准·佐久田惠进阶（奥特曼阶段）：回合结束按当前 actor 最大耐久恢复 1%；战斗已结束不结算', () => {
  withTestNexusUltra(() => {
    const { b } = newBattle(3321, {
      protagonist: 'himeya_jun',
      mechId: 'chester_assault',
      bonds: ['himeya_sakuta'],
      passives: [],
      setup: (r) => r.bondAbilities.push('himeya_sakuta'),
    });
    b.transform();
    b.tiga.hp = b.tiga.maxHp - 30;
    b.tiga.block = 999;
    b.enemyPhase = () => {}; // 隔离敌方随机招式/火焰炙蚀，只测治疗判定
    const before = b.tiga.hp;
    const heal = Math.max(1, Math.floor((b.tiga.maxHp * 1) / 100));
    b.endTurn();
    assert.equal(b.tiga.hp, before + heal, '奥特曼阶段无损失回合结束恢复 1%');

    b.tiga.hp = b.tiga.maxHp - 10;
    const hpBeforeEnd = b.tiga.hp;
    b.phase = 'won';
    assert.equal(b.applyHimeyaSakutaEndTurnHeal(), 0, '战斗已结束不结算');
    assert.equal(b.tiga.hp, hpBeforeEnd);
    b.phase = 'lost';
    assert.equal(b.applyHimeyaSakutaEndTurnHeal(), 0, '失败已结束不结算');
  });
});

test('千树怜·孤门一辉进阶：仅奥特曼阶段获胜恢复 4%；与海本普通按治疗前快照叠加；机体阶段不触发', () => {
  withTestNexusUltra(() => {
    const { run, b } = newBattle(3401, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_komon'],
      passives: [],
      setup: (r) => r.bondAbilities.push('chigusa_komon'),
    });
    b.transform();
    b.tiga.hp = 100;
    const max = run.tigaMaxHp;
    const add = Math.max(1, Math.floor((max * 4) / 100));
    for (const e of b.aliveEnemies()) b.dealDamage(e, 99999, { attack: true, attacker: b.tiga });
    b.finish();
    assert.equal(run.ultraHp, 100 + add, '奥特曼阶段胜利恢复 4%');

    const { run: runV, b: bv } = newBattle(3402, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_komon'],
      passives: [],
      setup: (r) => {
        r.bondAbilities.push('chigusa_komon');
        r.ultraHp = 100;
      },
    });
    for (const e of bv.aliveEnemies()) bv.dealDamage(e, 99999, { attack: true, attacker: bv.v });
    bv.finish();
    assert.equal(runV.ultraHp, 100, '机体阶段胜利不触发孤门进阶 4%');

    const both = newBattle(3403, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_komon', 'chigusa_umimoto'],
      passives: [],
      setup: (r) => {
        r.bondAbilities.push('chigusa_komon');
        r.ultraHp = Math.floor(r.tigaMaxHp * 0.49);
      },
    });
    const maxBoth = both.run.tigaMaxHp;
    const start = both.run.ultraHp;
    both.b.transform();
    both.b.tiga.hp = start;
    for (const e of both.b.aliveEnemies()) both.b.dealDamage(e, 99999, { attack: true, attacker: both.b.tiga });
    both.b.finish();
    const komon = Math.max(1, Math.floor((maxBoth * 4) / 100));
    const umimoto = Math.max(1, Math.floor((maxBoth * 2) / 100));
    assert.equal(both.run.ultraHp, Math.min(maxBoth, start + komon + umimoto), '4% 后仍按 49% 快照触发海本 2%');
  });
});

test('姬矢准·根来甚藏：击杀新种类敌人记录存 bondProgress，每 2 种 +15 经费，重复种类/未获得羁绊不计，跨战斗保留', () => {
  const otherId = [...db.enemies.keys()].find((id) => id !== 'gorzan');
  assert.ok(otherId);
  const { run, b } = newBattle(3411, {
    protagonist: 'himeya_jun',
    mechId: 'falcon1',
    bonds: ['himeya_negoro'],
    passives: [],
    encounter: { id: 'negoro_dupe', name: '根来测试1', kind: 'normal', enemies: ['gorzan', 'gorzan'] },
  });
  assert.equal(run.bondProgress.himeya_negoro, undefined);
  for (const e of [...b.enemies]) {
    b.dealDamage(e, 99999, { attack: true, attacker: b.v });
  }
  assert.deepEqual(run.bondProgress.himeya_negoro.species, ['gorzan'], '同基础 ID 只记录一次');
  assert.equal(run.budget, 0, '只记录 1 种，未满 2 种');
  const next = new Battle({
    run,
    encounter: { id: 'negoro_other', name: '根来测试2', kind: 'normal', enemies: [otherId] },
    db,
    rng: new Rng(77),
  });
  next.start();
  next.dealDamage(next.enemies[0], 99999, { attack: true, attacker: next.v });
  assert.deepEqual(run.bondProgress.himeya_negoro.species, ['gorzan', otherId]);
  assert.equal(run.budget, 15, '第 2 种新敌人 +15 经费');
  assert.equal(run.stats.budgetEarned, 15);
  const restored = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
  assert.deepEqual(restored.bondProgress.himeya_negoro.species, ['gorzan', otherId], '跨战斗存档保留');

  const none = newBattle(3412, {
    protagonist: 'himeya_jun',
    mechId: 'falcon1',
    bonds: [],
    passives: [],
    encounter: { id: 'negoro_none', name: '根来测试3', kind: 'normal', enemies: ['gorzan'] },
  });
  none.b.dealDamage(none.b.enemies[0], 99999, { attack: true, attacker: none.b.v });
  assert.equal(none.run.bondProgress.himeya_negoro, undefined, '未获得羁绊不记录');
});

test('姬矢准·根来甚藏进阶：攻击卡命中拥有力量/能源/炮火的敌人每卡首次 +5（bond、类型继承、不吃盾、不递归；两阶段）', () => {
  const make = (seed, statuses) =>
    newBattle(seed, {
      protagonist: 'himeya_jun',
      mechId: 'chester_hyper_strike',
      bonds: ['himeya_negoro'],
      passives: [],
      setup: (r) => r.bondAbilities.push('himeya_negoro'),
    });
  const { b, run } = make(3421);
  const foe = plainFoe(b, { block: 100, statuses: { strength: 2 } });
  giveHand(b, ['vulcan']);
  b.hitChance = () => 1;
  b.playCard(0, foe.uid);
  assert.equal(foe.block, 100 - 18, '3 段主伤害共 18 被护盾吸收');
  assert.equal(foe.hp, 1000 - 5, '追加 5 点不吃盾且每卡只一次');
  const extra = b.fx.filter((f) => f.kind === 'damage' && f.sources?.includes('你在和什么东西战斗'));
  assert.equal(extra.length, 1, '不递归、不触发额外命中');
  assert.equal(extra[0].type, 'firepower', '继承本次命中类型');

  const light = make(3422);
  const foe2 = plainFoe(light.b, { statuses: { energy: 1 } });
  giveHand(light.b, ['laser']);
  light.b.playCard(0, foe2.uid);
  assert.equal(foe2.hp, 1000 - 7 - 5, '能源也满足条件');
  const extra2 = light.b.fx.filter((f) => f.kind === 'damage' && f.sources?.includes('你在和什么东西战斗'));
  assert.equal(extra2[0].type, 'light', '光线卡命中继承 light 类型');

  const none = make(3423, {});
  const foe3 = plainFoe(none.b);
  giveHand(none.b, ['laser']);
  none.b.playCard(0, foe3.uid);
  assert.equal(foe3.hp, 1000 - 7, '无力量/能源/炮火不追加');

  withTestNexusUltra(() => {
    const { b: tb } = make(3424);
    tb.transform();
    const te = plainFoe(tb, { statuses: { firepower: 1 } });
    tb.piles.hand = [{ uid: 'negoro_tiga', id: 'u_mist_slash', mode: 'tiga' }];
    tb.tiga.energy = 99;
    tb.playCard(0, te.uid);
    assert.equal(te.hp, 1000 - 9 - 5, '奥特曼阶段同样生效');
  });
});

test('切斯特 T1：首次攻击直接击杀异生兽也消耗本回合机会，同回合后续命中不再追加 5 火伤', () => {
  withSpaceBeastEnemy(() => {
    const { b } = newBattle(3431, {
      protagonist: 'himeya_jun',
      mechId: 'chester_assault',
      passives: [],
      encounter: {
        id: 't1_lethal_encounter',
        name: 'T1 致命命中测试',
        kind: 'normal',
        enemies: ['test_space_beast', 'test_space_beast'],
      },
    });
    const first = b.enemies[0];
    const second = b.enemies[1];
    Object.assign(first, { hp: 5, maxHp: 5, def: 0, block: 0, statuses: {} });
    Object.assign(second, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {} });
    giveHand(b, ['laser']);
    b.playCard(0, first.uid);
    assert.equal(first.alive, false);
    assert.equal(b.chesterMetaFieldTurn, b.playerTurns, '致命命中已消耗本回合首次机会');
    assert.equal(second.hp, 1000, '致命命中无存活目标，不产生追加 5 火伤');
    giveHand(b, ['laser']);
    b.playCard(0, second.uid);
    assert.equal(second.hp, 1000 - 7, '同回合后续命中不再触发 5 火伤');

    const solo = newBattle(3432, {
      protagonist: 'himeya_jun',
      mechId: 'chester_assault',
      passives: [],
      encounter: spaceBeastEncounter(),
    });
    Object.assign(solo.b.enemies[0], { hp: 5, maxHp: 5, def: 0, block: 0, statuses: {} });
    giveHand(solo.b, ['laser']);
    solo.b.playCard(0, solo.b.enemies[0].uid);
    assert.equal(solo.b.phase, 'won');
    assert.equal(solo.b.chesterMetaFieldTurn, solo.b.playerTurns, '击杀最后一只异生兽结束战斗也消耗本回合机会');
  });
});

test('Run.bondProgress 存档：往返保留、旧档缺省为空、坏类型安全归一化；不升级 SAVE_VERSION', () => {
  const run = new Run(db, 3501, { protagonist: 'chigusa_ren', mechId: 'chester_assault', passives: [] });
  assert.deepEqual(run.bondProgress, {});
  run.bondProgress = {
    chigusa_umimoto: { victories: 4 },
    himeya_negoro: { species: ['gorzan', 'gorzan', 'other'] },
  };
  const saved = run.toJSON();
  assert.equal(saved.v, 2, 'SAVE_VERSION 不升级');
  assert.ok('bondProgress' in saved);
  const round = Run.fromJSON(db, JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(round.bondProgress, {
    chigusa_umimoto: { victories: 4 },
    himeya_negoro: { species: ['gorzan', 'other'] },
  }, 'species 去重，计数往返保留');

  const old = { ...saved };
  delete old.bondProgress;
  const fromOld = Run.fromJSON(db, old);
  assert.deepEqual(fromOld.bondProgress, {}, '旧档缺字段安全回落 {}');
  assert.equal(fromOld.ultraHp, null);

  const bad = JSON.parse(JSON.stringify(saved));
  bad.bondProgress = {
    chigusa_umimoto: { victories: '3' },
    himeya_negoro: { species: ['a', 3, 'a', '', null] },
    unknown: { x: 1 },
  };
  const fixed = Run.fromJSON(db, bad);
  assert.deepEqual(fixed.bondProgress, {
    chigusa_umimoto: { victories: 0 },
    himeya_negoro: { species: ['a'] },
  }, '坏类型安全归一化并丢弃未知字段');

  const shape = JSON.parse(JSON.stringify(saved));
  shape.bondProgress = ['bad'];
  assert.deepEqual(Run.fromJSON(db, shape).bondProgress, {});
});

test('切斯特羁绊阶段覆盖（奥特曼形态）：吉良双进阶/姬矢西条进阶/千树西条闪避/水原进阶与普通', () => {
  withTestNexusUltra(() => {
    // 千树怜·吉良泽优（普通 + 进阶）在奥特曼阶段
    const kz = newBattle(3601, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_kirazawa'],
      passives: [],
      setup: (r) => r.bondAbilities.push('chigusa_kirazawa'),
    });
    kz.b.transform();
    kz.b.addStatus(kz.b.tiga, 'weak', 1);
    assert.equal(kz.b.tiga.statuses.power_draw, 1, '奥特曼阶段成功受 debuff 也触发吉良普通');
    delete kz.b.tiga.statuses.weak; // 清掉测试用干扰，避免影响后续伤害
    const foeKz = plainFoe(kz.b, { statuses: { weak: 1, imbalance: 1 } });
    kz.b.tiga.statuses.light = 1;
    kz.b.piles.hand = [{ uid: 'kz_tiga', id: 'u_mist_slash', mode: 'tiga' }];
    kz.b.tiga.energy = 99;
    kz.b.playCard(0, foeKz.uid);
    assert.equal(foeKz.hp, 1000 - 9 - 3, '奥特曼阶段吉良进阶同样 +3');

    // 姬矢准·吉良泽优（进阶）在奥特曼阶段：每回合首次命中带盾敌人该 hit 25%
    const hk = newBattle(3602, {
      protagonist: 'himeya_jun',
      mechId: 'chester_assault',
      bonds: ['himeya_kirazawa'],
      passives: [],
      setup: (r) => r.bondAbilities.push('himeya_kirazawa'),
    });
    hk.b.transform();
    const foeHk = plainFoe(hk.b, { block: 40 });
    hk.b.attackCardDamageContext = true;
    hk.b.dealDamage(foeHk, 50, { attack: true, attacker: hk.b.tiga, type: 'light' });
    assert.equal(foeHk.hp, 1000 - 20, '奥特曼阶段无视 25% 护盾：吸收 30，突破 20');
    assert.equal(foeHk.block, 10);

    // 姬矢准·西条凪（进阶）在奥特曼阶段：首次暴击给 8 护盾
    const hn = newBattle(3603, {
      protagonist: 'himeya_jun',
      mechId: 'chester_assault',
      bonds: ['himeya_nagi'],
      passives: [],
      setup: (r) => r.bondAbilities.push('himeya_nagi'),
      crit: true,
    });
    hn.b.transform();
    hn.b.critChanceOf = () => 100;
    const foeHn = plainFoe(hn.b);
    hn.b.piles.hand = [{ uid: 'hn_tiga', id: 'u_mist_slash', mode: 'tiga' }];
    hn.b.tiga.energy = 99;
    hn.b.playCard(0, foeHn.uid);
    assert.equal(hn.b.tiga.block, 8, '奥特曼阶段首次暴击 +8 护盾');

    // 千树怜·西条凪（普通）在奥特曼阶段：低耐久整次攻击 10% 闪避
    const cn = newBattle(3604, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_nagi'],
      passives: [],
    });
    cn.b.transform();
    const foeCn = cn.b.enemies[0];
    foeCn.atk = 0;
    foeCn.move = { id: 'test_tiga_attack', name: '测试攻击', intent: 'attack', damage: 10 };
    foeCn.plans = [foeCn.move];
    cn.b.tiga.hp = Math.floor(cn.b.tiga.maxHp * 0.4);
    const beforeCn = cn.b.tiga.hp;
    cn.b.rng.next = () => 0.05;
    cn.b.enemyAct(foeCn);
    assert.equal(cn.b.tiga.hp, beforeCn, '奥特曼阶段同样可判 10% 闪避');

    // 千树怜·水原沙罗（进阶）在奥特曼阶段：有光明时 debuff -1
    const mz = newBattle(3605, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_mizuhara'],
      passives: [],
      setup: (r) => r.bondAbilities.push('chigusa_mizuhara'),
    });
    mz.b.transform();
    mz.b.tiga.statuses = { light: 1 };
    mz.b.addStatus(mz.b.tiga, 'weak', 1);
    assert.equal(mz.b.tiga.statuses.weak, undefined, '减到 0 不施加');
    mz.b.addStatus(mz.b.tiga, 'weak', 2);
    assert.equal(mz.b.tiga.statuses.weak, 1, '2 层 → 1 层');
  });

  withSpaceBeastEnemy(() => {
    const { run, b } = newBattle(3606, {
      protagonist: 'chigusa_ren',
      mechId: 'chester_assault',
      bonds: ['chigusa_mizuhara'],
      passives: [],
      encounter: spaceBeastEncounter(),
    });
    b.transform();
    run.spaceBeastPending = 1;
    b.applySpaceBeastSpawn(b.enemies[0]);
    assert.equal(b.tiga.statuses.power_draw, 1, '奥特曼阶段兑现异生兽强化也触发水原普通');
  });
});

test('羁绊额外伤害不算新的攻击命中：千树吉良 +3 不触发千树西条回血，也不再次触发自身', () => {
  const { b } = newBattle(3701, {
    protagonist: 'chigusa_ren',
    mechId: 'chester_assault',
    bonds: ['chigusa_kirazawa', 'chigusa_nagi'],
    passives: [],
    setup: (r) => r.bondAbilities.push('chigusa_kirazawa', 'chigusa_nagi'),
  });
  const foe = plainFoe(b, { statuses: { weak: 1, imbalance: 1 } });
  b.v.statuses.light = 1;
  b.v.hp = b.v.maxHp - 10;
  b.fuel = 1;
  giveHand(b, ['laser']);
  b.playCard(0, foe.uid);
  assert.equal(foe.hp, 1000 - 7 - 3, '主命中 7 + 吉良额外 3');
  assert.equal(b.v.hp, b.v.maxHp - 9, '西条只按主命中回 1；额外 3 不算命中');
  assert.equal(
    b.fx.filter((f) => f.kind === 'damage' && f.sources?.includes('怜，相信光！')).length,
    1,
    '额外伤害不递归'
  );
});

// ---------- 凤源·奥特之王的奇迹（新口径：每敌每场首次护盾被清零时记录，回合结束等量光线伤害） ----------

test('奥特之王的奇迹：部分削减不触发，补刀清零记剩余盾值；回合结束结算，仍带盾的敌人不受伤不清盾', () => {
  const { b } = newBattle(3901, { passives: ['king_miracle'], encounter: enc('e1_gorzan_melba') });
  const [a, c] = b.enemies;
  Object.assign(a, { hp: 100, maxHp: 100, def: 0, block: 12, statuses: {}, tags: [] });
  Object.assign(c, { hp: 100, maxHp: 100, def: 0, block: 30, statuses: {}, tags: [] });
  // 部分削减 12→7：没有清零，不记录
  b.dealDamage(a, 5, { type: 'physical' });
  assert.equal(a.block, 7);
  assert.equal(a.kingMiraclePending, 0);
  assert.equal(a.kingMiracleUsed, false);
  // 仍带盾 / 没有记录时，奇迹不造成伤害也不清盾
  b.kingMiracle();
  assert.equal(a.hp, 100);
  assert.equal(c.hp, 100);
  assert.equal(c.block, 30);
  // 补刀把剩下的 7 盾清零：记录的是清零前的剩余盾值 7
  b.dealDamage(a, 7, { type: 'physical' });
  assert.equal(a.block, 0);
  assert.equal(a.kingMiraclePending, 7);
  assert.equal(a.kingMiracleUsed, true);
  // 只跑 endTurn 的结算链（敌方阶段 / 下一回合不参与），验证 kingMiracle 调用位置与结算
  b.enemyPhase = () => {};
  b.beginPlayerTurn = () => {};
  b.endTurn();
  assert.equal(a.hp, 93, '回合结束按记录的 7 结算');
  assert.equal(c.hp, 100, '仍带盾的 c 不受伤');
  assert.equal(c.block, 30, 'c 的护盾不被清掉');
  b.kingMiracle();
  assert.equal(a.hp, 93, '已结算不会再打一次');
});

test('奥特之王的奇迹：每位敌人每场一次、各自独立；第二次清零不再触发', () => {
  const { b } = newBattle(3902, { passives: ['king_miracle'], encounter: enc('e1_gorzan_melba') });
  const [a, c] = b.enemies;
  Object.assign(a, { hp: 100, maxHp: 100, def: 0, block: 10, statuses: {}, tags: [] });
  Object.assign(c, { hp: 100, maxHp: 100, def: 0, block: 6, statuses: {}, tags: [] });
  b.dealDamage(a, 10, { type: 'physical' });
  assert.equal(a.kingMiraclePending, 10);
  b.kingMiracle();
  assert.equal(a.hp, 90);
  assert.equal(c.hp, 100, '未清零的 c 不结算');
  // a 第二次护盾被清零：资格已消耗，不再记录
  a.block = 8;
  b.dealDamage(a, 8, { type: 'physical' });
  assert.equal(a.block, 0);
  assert.equal(a.kingMiraclePending, 0, '同一敌人第二次清零不记录');
  b.kingMiracle();
  assert.equal(a.hp, 90, '未再造成伤害');
  // c 的第一次仍然独立有效
  b.dealDamage(c, 6, { type: 'physical' });
  assert.equal(c.kingMiraclePending, 6);
  b.kingMiracle();
  assert.equal(c.hp, 94, 'c 的首次清零按 6 结算');
  assert.equal(a.hp, 90, 'a 不受 c 的结算影响');
});

test('奥特之王的奇迹：enemyPhase 开始的系统清盾不算首次清零；之后真正的首次清零仍可触发', () => {
  const { b } = newBattle(3903, { passives: ['king_miracle'] });
  const e = b.enemies[0];
  Object.assign(e, { hp: 100, maxHp: 100, def: 0, block: 10, spd: 0, statuses: {}, tags: [] });
  const poke = { id: 'km_poke', name: '轻击', damage: 1, times: 1, intent: 'attack' };
  e.plans = [poke];
  e.move = poke;
  b.enemyPhase(); // 开头系统清空 e.block = 0，不应被记录
  assert.equal(e.block, 0);
  assert.equal(e.kingMiracleUsed, false);
  assert.equal(e.kingMiraclePending, 0);
  b.kingMiracle();
  assert.equal(e.hp, 100, '系统清盾不产生奇迹伤害');
  // 之后玩家真正把 12 盾清零：仍然是该敌人的“本场首次”，应触发
  e.hp = 100;
  e.block = 12;
  b.dealDamage(e, 12, { type: 'physical' });
  assert.equal(e.kingMiraclePending, 12);
  b.kingMiracle();
  assert.equal(e.hp, 88);
});

test('奥特之王的奇迹：清零后回合结束前死亡不结算；新一场战斗重置每敌一次资格', () => {
  {
    const { b } = newBattle(3904, { passives: ['king_miracle'] });
    const e = b.enemies[0];
    Object.assign(e, { hp: 100, maxHp: 100, def: 0, block: 10, statuses: {}, tags: [] });
    b.dealDamage(e, 10, { type: 'physical' }); // 护盾清零并记录 10，本身不损血
    assert.equal(e.kingMiraclePending, 10);
    assert.equal(e.hp, 100);
    b.dealDamage(e, 100, { pierce: true, type: 'physical' }); // 回合结束前死亡
    assert.equal(e.alive, false);
    assert.equal(e.hp, 0);
    b.kingMiracle(); // 死亡敌人不结算，pending 清掉
    assert.equal(e.hp, 0);
    assert.equal(e.kingMiraclePending, 0);
  }
  {
    const { run, b } = newBattle(3905, { passives: ['king_miracle'] });
    const e = b.enemies[0];
    Object.assign(e, { hp: 100, maxHp: 100, def: 0, block: 9, statuses: {}, tags: [] });
    b.dealDamage(e, 9, { type: 'physical' });
    b.kingMiracle();
    assert.equal(e.hp, 91);
    assert.equal(e.kingMiracleUsed, true);
    // 同一 run 的新一场战斗：敌人是新的实例，资格重置
    const b2 = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(3905) });
    b2.start();
    const e2 = b2.enemies[0];
    assert.equal(e2.kingMiracleUsed, false);
    assert.equal(e2.kingMiraclePending, 0);
    Object.assign(e2, { hp: 100, maxHp: 100, def: 0, block: 9, statuses: {}, tags: [] });
    b2.dealDamage(e2, 9, { type: 'physical' });
    assert.equal(e2.kingMiraclePending, 9);
    b2.kingMiracle();
    assert.equal(e2.hp, 91, '新战斗仍可首次触发');
  }
});

test('奥特之王的奇迹：strip_block / strip_defense / 数据侵入 / 真相不会永远被埋没等非伤害清零也记录', () => {
  // strip_block：UGM光线枪先削 4 点护盾（4→0，不靠伤害吸收）
  {
    const { b } = newBattle(3910, { passives: ['king_miracle'] });
    const e = b.enemies[0];
    Object.assign(e, { hp: 100, maxHp: 100, def: 0, block: 4, spd: 0, statuses: {}, tags: [] });
    b.hitChance = () => 1;
    b.piles.hand = [{ uid: 'g', id: 'ugm_laser_gun', mode: 'vehicle' }];
    b.v.energy = 1;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(e.block, 0);
    assert.equal(e.kingMiraclePending, 4, 'strip_block 把 4 盾削到 0 记录 4');
    assert.equal(e.hp, 92, '后续 8 点伤害正常结算');
    b.kingMiracle();
    assert.equal(e.hp, 88, '回合结束按记录 4 结算');
  }
  // strip_defense：先被 15 点伤害吸掉 15 盾（20→5，未清零），再由 strip_defense 把剩余 5 清零
  {
    const { b } = newBattle(3911, { passives: ['king_miracle'] });
    const e = b.enemies[0];
    Object.assign(e, { hp: 100, maxHp: 100, def: 0, block: 20, spd: 0, statuses: {}, tags: [] });
    b.dealDamage(e, 15, { type: 'light' }); // 20 盾 → 5 盾：未清零，不记录
    assert.equal(e.block, 5);
    assert.equal(e.kingMiraclePending, 0);
    // 奥特十字攻击的 strip_defense 效果（s_cross_attack 是隐藏卡，直接验证效果处理器）
    b.applyEffects({ name: '奥特十字攻击', effects: [{ type: 'strip_defense' }] }, e);
    assert.equal(e.block, 0);
    assert.equal(e.kingMiraclePending, 5, 'strip_defense 清掉剩余 5 盾记录 5');
    assert.equal(e.hp, 100);
    b.kingMiracle();
    assert.equal(e.hp, 95);
  }
  // tryXigGeoHack：吉欧基地数据侵入在攻击伤害前把 8 盾削到 0
  {
    const { b } = newBattle(3912, { passives: ['king_miracle'], mechId: 'xig_phoenix' });
    const e = b.enemies[0];
    Object.assign(e, { hp: 100, maxHp: 100, def: 0, block: 8, spd: 0, statuses: {}, tags: [] });
    b.hitChance = () => 1;
    b.piles.hand = [{ uid: 'x', id: 'xig_space_laser', mode: 'vehicle' }];
    b.v.energy = 2;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(e.block, 0);
    assert.equal(e.kingMiraclePending, 8, '数据侵入把 8 盾削到 0 记录 8');
    assert.equal(e.hp, 82, '18 点攻击伤害正常结算');
    b.kingMiracle();
    assert.equal(e.hp, 74);
  }
  // shiroganeBreak：真相不会永远被埋没，25% 触发把 10 盾直接清 0
  {
    const { b } = newBattle(3913, { passives: ['king_miracle'], bonds: ['shirogane'] });
    const e = b.enemies[0];
    Object.assign(e, { hp: 100, maxHp: 100, def: 0, block: 10, statuses: {}, tags: [] });
    b.rng.next = () => 0; // 必触发 25%
    b.shiroganeBreak();
    assert.equal(e.block, 0);
    assert.equal(e.kingMiraclePending, 10);
    b.kingMiracle();
    assert.equal(e.hp, 90);
  }
});

test('奥特之王的奇迹：上限是每场每敌一次而非每回合——第一回合未清零，下一回合首次清零仍会触发', () => {
  const { b } = newBattle(3920, { passives: ['king_miracle'] });
  const e = b.enemies[0];
  Object.assign(e, { hp: 100, maxHp: 100, def: 0, block: 20, statuses: {}, tags: [] });
  b.enemyPhase = () => {}; // 只走 endTurn 的回合推进，避免敌方阶段系统清盾干扰本用例
  b.endTurn(); // 第 1 回合结束 → 第 2 回合开始；期间没有玩家削减护盾
  assert.equal(e.block, 20, '第 1 回合未清零，护盾仍在');
  assert.equal(e.hp, 100);
  assert.equal(e.kingMiracleUsed, false);
  // 第 2 回合玩家首次把 20 盾清零 → 仍可触发
  b.dealDamage(e, 20, { type: 'physical' });
  assert.equal(e.kingMiraclePending, 20);
  b.kingMiracle();
  assert.equal(e.hp, 80);
});

test('奥特之王的奇迹：回合结束结算伤害可击杀敌人并进入胜利结算', () => {
  const { b } = newBattle(3921, { passives: ['king_miracle'] });
  const e = b.enemies[0];
  Object.assign(e, { hp: 15, maxHp: 15, def: 0, block: 15, statuses: {}, tags: [] });
  b.dealDamage(e, 15, { type: 'physical' }); // 15 盾吸满、清零并记录 15；hp 仍 15
  assert.equal(e.block, 0);
  assert.equal(e.hp, 15);
  assert.equal(e.kingMiraclePending, 15);
  b.kingMiracle(); // 15 点光线穿透伤害击杀
  assert.equal(e.hp, 0);
  assert.equal(e.alive, false);
  assert.equal(b.phase, 'won');
  assert.equal(e.kingMiraclePending, 0);
});

// ---------- 奥特之王的奇迹：回合末结算时点回归（FIX-02） ----------

test('奥特之王的奇迹：QA 复现 A——mat_jiro 火箭炮支援在回合末清盾，endTurn 内即结算（不延迟到下一回合）', () => {
  const { b } = newBattle(3930, { protagonist: 'ohtori_gen', mechId: 'mat_jiro', passives: ['king_miracle'] });
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 4, statuses: { poison: 1 }, plans: [], move: null, tags: [] });
  b.endTurn();
  assert.equal(e.block, 0, '火箭炮支援 4 点伤害已把 4 盾清零');
  assert.equal(e.hp, 995, '同一 endTurn 内奇迹按记录 4 点结算；另敌方回合开始炙蚀 1 层扣 1 并耗尽（1000→995）');
  assert.equal(e.statuses.poison, undefined, '炙蚀 1 层在敌方回合开始扣血后正常消失');
  assert.equal(e.kingMiraclePending, 0, '已结算，没有遗留 pending');
  assert.equal(e.kingMiracleUsed, true);
  b.kingMiracle(); // 再次调用不会重复结算
  assert.equal(e.hp, 995, '结算只发生一次');
});

test('奥特之王的奇迹：QA 复现 B——kurakof 的 MG5 在敌方阶段后清盾，endTurn 末尾仍当回合结算', () => {
  const { b } = newBattle(3931, { protagonist: 'ohtori_gen', mechId: 'kurakof', passives: ['king_miracle'] });
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 9, spd: 0, statuses: {}, tags: [] });
  b.enemyPhase = () => {}; // 隔离敌方阶段（其开头系统清盾不参与本用例），让 9 盾保留到 MG5
  b.fuel = 10; // endTurn 中先 -1 → 剩余燃油 9 = MG5 伤害
  b.endTurn();
  assert.equal(e.block, 0, 'MG5 的 9 点伤害已把 9 盾清零');
  assert.equal(e.hp, 991, '同一 endTurn 内按记录 9 点结算（1000→991）');
  assert.equal(e.kingMiraclePending, 0);
  assert.equal(e.kingMiracleUsed, true);
  b.kingMiracle();
  assert.equal(e.hp, 991, '不会二次结算');
});

test('奥特之王的奇迹：iwamotoBomb 在第三幕时间耗尽判负前的回合末伤害清盾，也会在判负前结算', () => {
  const { b } = newBattle(3932, {
    mechId: 'falcon1',
    passives: ['king_miracle'],
    bonds: ['iwamoto'],
    setup: (r) => r.bondAbilities.push('iwamoto'),
  });
  b.transform();
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 10, spd: 0, statuses: {}, tags: [] });
  b.tiga.turnsLeft = 1;
  b.tiga.hp = b.tiga.maxHp;
  b.enemyPhase = () => {}; // 保留盾到 iwamotoBomb
  b.rng.next = () => 0;
  b.endTurn();
  assert.equal(e.block, 0);
  assert.equal(e.hp, 970, 'iwamotoBomb 的 30 伤害先吞掉 10 盾（hp-20），再结算记录的 10 光伤（hp-10）');
  assert.equal(e.kingMiraclePending, 0);
  assert.equal(b.phase, 'lost', '结算后仍按时间耗尽判负');
});

test('奥特之王的奇迹：敌方阶段内反击清盾（油罐车反击，敌方先获得新护盾）也在回合末结算', () => {
  const { b } = newBattle(3933, { mechId: 'tac_fighter', passives: ['king_miracle'] });
  const e = b.enemies[0];
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, spd: 0, statuses: {}, tags: [] });
  b.v.hp = Math.ceil(b.v.maxHp / 2) + 5;
  b.v.block = 0;
  b.enemyCritChance = () => 0;
  // 敌方第一阶段：获得 10 新护盾（不是清零）；第二阶段：攻击把玩家打到 50% 以下，触发油罐车反击
  e.plans = [
    { id: 'km_harden', name: '硬化', block: 10, intent: 'defend' },
    { id: 'km_heavy', name: '重击', damage: 10, times: 1, intent: 'attack' },
  ];
  e.move = e.plans[0];
  b.endTurn();
  assert.equal(e.hp, 990, '油罐车反击 10 点伤害吃掉新获得的 10 盾并记录 10；回合末按 10 结算');
  assert.equal(e.block, 0);
  assert.equal(e.kingMiraclePending, 0);
  assert.equal(e.kingMiracleUsed, true);
});

test('奥特之王的奇迹：pendingTransform 回合先结算旧回合的奇迹再变身；若结算击杀则直接胜利不变身', () => {
  // 非击杀：旧回合末结算 15 → 敌还剩 5 血 → 正常变身进入奥特曼阶段
  {
    const { b } = newBattle(3934, { passives: ['king_miracle'] });
    const e = b.enemies[0];
    Object.assign(e, { hp: 20, maxHp: 20, def: 0, block: 15, statuses: {}, tags: [] });
    b.dealDamage(e, 15, { type: 'physical' }); // 清零 15 盾，记录 15；hp 仍 20
    assert.equal(e.kingMiraclePending, 15);
    b.pendingTransform = true;
    b.endTurn();
    assert.equal(e.hp, 5, '变身前的旧回合末已结算记录的 15');
    assert.equal(b.phase, 'tiga', '结算后仍正常变身');
    assert.equal(e.kingMiraclePending, 0);
  }
  // 击杀：旧回合末结算 20 击杀最后一个敌人 → phase won，不变身
  {
    const { b } = newBattle(3935, { passives: ['king_miracle'] });
    const e = b.enemies[0];
    Object.assign(e, { hp: 20, maxHp: 20, def: 0, block: 20, statuses: {}, tags: [] });
    b.dealDamage(e, 20, { type: 'physical' });
    b.pendingTransform = true;
    b.endTurn();
    assert.equal(e.hp, 0);
    assert.equal(e.alive, false);
    assert.equal(b.phase, 'won', '结算击杀直接胜利，不进入 transform');
    assert.equal(e.kingMiraclePending, 0);
  }
});

test('奥特之王的奇迹：绝不会逃避的 lastStand 判负前先结算 pending——敌 hp100→80 仍 lost；hp20→结算击杀 win', () => {
  const claw = db.enemies.get('gorzan').moves.find((m) => m.id === 'claw');
  assert.ok(claw, '真实 gorzan 巨爪招式存在');
  // 第一条（QA 最小复现 A）：hp100，奇迹结算 20 → e.hp 80，仍按 lastStand 判负（v.hp 0）
  {
    const { b } = newBattle(3940, { protagonist: 'ohtori_gen', mechId: 'mac_1', passives: ['king_miracle', 'never_flee'] });
    const e = b.enemies[0];
    Object.assign(e, { hp: 100, maxHp: 100, def: 0, block: 20, statuses: {}, tags: [], spd: 0 });
    e.plans = [claw];
    e.move = claw;
    b.v.hp = 5;
    b.v.block = 0;
    b.dealDamage(e, 20, { type: 'physical' }); // 20 盾被 20 伤害打空并记录 20；hp 仍 100
    assert.equal(e.block, 0);
    assert.equal(e.hp, 100);
    assert.equal(e.kingMiraclePending, 20);
    b.endTurn(); // 真巨爪触发 tryLastStand；lastStand 分支现在会先结算奇迹
    assert.equal(b.lastStand, true);
    assert.equal(b.v.hp, 0, 'v 仍按 lastStand 倒下');
    assert.equal(e.hp, 80, '判负前已结算记录的 20 点（100→80）');
    assert.equal(b.phase, 'lost', '击杀前仍按 lastStand 判负');
    assert.equal(e.kingMiraclePending, 0);
    b.kingMiracle();
    assert.equal(e.hp, 80, '结算只发生一次');
  }
  // 第二条（QA 最小复现 B）：hp20，奇迹结算 20 击杀全部敌人 → checkEnd 为 true / phase won，不判 lost
  {
    const { b } = newBattle(3941, { protagonist: 'ohtori_gen', mechId: 'mac_1', passives: ['king_miracle', 'never_flee'] });
    const e = b.enemies[0];
    Object.assign(e, { hp: 20, maxHp: 20, def: 0, block: 20, statuses: {}, tags: [], spd: 0 });
    e.plans = [claw];
    e.move = claw;
    b.v.hp = 5;
    b.v.block = 0;
    b.dealDamage(e, 20, { type: 'physical' });
    assert.equal(e.kingMiraclePending, 20);
    b.endTurn();
    assert.equal(b.lastStand, true, 'lastStand 已由巨爪触发');
    assert.equal(e.hp, 0);
    assert.equal(e.alive, false);
    assert.equal(b.phase, 'won', '奇迹结算击杀全部敌人，应返回胜利而非 lost');
    assert.equal(e.kingMiraclePending, 0);
  }
});

// ---------- 凤源（ohtori_gen）六组羁绊：12 条效果 ----------

test('凤源羁绊开局：诸星团①2 锐视 / 梅田通①3 护盾 / 阿斯特拉①1 护盾强化（开局护盾正确享受 dexterity）', () => {
  const { b } = newBattle(5001, {
    protagonist: 'ohtori_gen',
    passives: [],
    bonds: ['ohtori_moroboshi', 'ohtori_tooru', 'ohtori_astra'],
  });
  assert.equal(b.v.statuses.keen_sight, 2, '赛文已经不在了：开局 2 层锐视');
  assert.equal(b.v.statuses.dexterity, 1, '幸免于难的弟弟：开局 1 层护盾强化');
  assert.equal(b.v.block, 4, '保护妹妹的男子汉：3 点护盾经 dexterity +1 = 4（且未被回合开始清零）');
  // 单独的梅田通①：3 点护盾（无 dexterity）
  const { b: b2 } = newBattle(5002, { passives: [], bonds: ['ohtori_tooru'] });
  assert.equal(b2.v.block, 3);
  assert.equal(b2.v.statuses.dexterity, undefined);
  // 单独的阿斯特拉①：只有 1 层护盾强化、不加盾
  const { b: b3 } = newBattle(5003, { passives: [], bonds: ['ohtori_astra'] });
  assert.equal(b3.v.statuses.dexterity, 1);
  assert.equal(b3.v.block, 0);
});

test('凤源低耐久羁绊：诸星团② <30% 给 10 盾（严格阈值、每场一次、变身当前 actor 也生效）', () => {
  {
    const { b } = newBattle(5010, { passives: [], bonds: ['ohtori_moroboshi'], setup: (r) => r.bondAbilities.push('ohtori_moroboshi') });
    const e = b.enemies[0];
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: {} });
    b.dealDamage(v, 70, { attack: true, attacker: e });
    assert.equal(v.hp, 30);
    assert.equal(v.block, 0, '正好 30% 不触发（严格低于 30%）');
    b.dealDamage(v, 1, { attack: true, attacker: e });
    assert.equal(v.hp, 29);
    assert.equal(v.block, 10, '低于 30% → 获得 10 点护盾');
    v.block = 0;
    b.dealDamage(v, 1, { attack: true, attacker: e });
    assert.equal(v.block, 0, '同一场第二次低于 30% 不再触发');
  }
  {
    // 变身之后当前 actor 是奥特曼：按其耐久判定阈值
    const { b } = newBattle(5011, { passives: [], bonds: ['ohtori_moroboshi'], setup: (r) => r.bondAbilities.push('ohtori_moroboshi') });
    b.transform();
    const t = b.tiga;
    Object.assign(t, { maxHp: 100, hp: 100, block: 0, statuses: {} });
    b.dealDamage(t, 71, { attack: true, attacker: b.enemies[0] });
    assert.equal(t.hp, 29);
    assert.equal(t.block, 10, '变身阶段当前 actor 低于 30% 同样触发');
  }
});

test('凤源低耐久羁绊：梅田通② <50% +3 力量；梅田香② <50% 时每回合开始 +3 护盾', () => {
  {
    const { b } = newBattle(5012, {
      passives: [],
      bonds: ['ohtori_tooru', 'ohtori_kaoru'],
      setup: (r) => r.bondAbilities.push('ohtori_tooru', 'ohtori_kaoru'),
    });
    const e = b.enemies[0];
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: {} });
    b.dealDamage(v, 50, { attack: true, attacker: e });
    assert.equal(v.hp, 50);
    assert.equal(v.statuses.strength, undefined, '正好 50% 不触发力量');
    assert.equal(v.block, 0, '正好 50% 不给护盾');
    b.dealDamage(v, 30, { attack: true, attacker: e }); // 50 → 20：同时低于 50%
    assert.equal(v.hp, 20);
    assert.equal(v.statuses.strength, 3, '反败为胜的水晶球：+3 力量');
    assert.equal(v.block, 0, '梅田香②不在受击瞬间给盾');
    b.beginPlayerTurn();
    assert.equal(v.block, 3, '耐久低于 50%：回合开始获得 3 点护盾');
    v.block = 0;
    b.dealDamage(v, 1, { attack: true, attacker: e });
    assert.equal(v.block, 0, '受击不再触发');
  }
  {
    // 同一击从 100 直接到 20：同时跨过 50% 与 30%，三条独立阈值效果各自触发一次
    const { b } = newBattle(5013, {
      passives: [],
      bonds: ['ohtori_moroboshi', 'ohtori_tooru', 'ohtori_kaoru'],
      setup: (r) => r.bondAbilities.push('ohtori_moroboshi', 'ohtori_tooru', 'ohtori_kaoru'),
    });
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: {} });
    b.dealDamage(v, 80, { attack: true, attacker: b.enemies[0] });
    assert.equal(v.hp, 20);
    assert.equal(v.statuses.strength, 3, '梅田通② +3 力量');
    assert.equal(v.block, 10, '诸星团② 10 盾；梅田香②改为下回合开始给盾');
  }
  {
    // 变身阶段的当前 actor 耐久也参与 50% 阈值
    const { b } = newBattle(5014, {
      passives: [],
      bonds: ['ohtori_kaoru'],
      setup: (r) => r.bondAbilities.push('ohtori_kaoru'),
    });
    b.transform();
    const t = b.tiga;
    Object.assign(t, { maxHp: 100, hp: 100, block: 0, statuses: {} });
    b.dealDamage(t, 60, { attack: true, attacker: b.enemies[0] });
    assert.equal(t.hp, 40);
    assert.equal(t.block, 0, '变身后受击瞬间不获得盾');
    b.beginPlayerTurn();
    assert.equal(t.block, 3, '变身后（tiga）低于 50%：回合开始获得 3 盾');
  }
});

test('凤源每回合羁绊：山口百子①防御卡后 +1 锐视；野村猛①攻击卡命中后 +1 锐视（多段只一次、次回合重置）', () => {
  {
    const { b } = newBattle(5015, { passives: [], bonds: ['ohtori_momoko'] });
    giveHand(b, ['evade', 'evade']);
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.keen_sight, 1);
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.keen_sight, 1, '同回合第二次防御卡不再加');
    b.beginPlayerTurn();
    giveHand(b, ['evade']);
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.keen_sight, 2, '下一回合首次防御卡重新触发');
  }
  {
    const { b } = newBattle(5016, { passives: [], bonds: ['ohtori_takeshi'] });
    const e = plainFoe(b);
    b.hitChance = () => 1;
    giveHand(b, ['vulcan', 'vulcan']);
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(b.v.statuses.keen_sight, 1, '多段攻击命中只触发一次（不是每段）');
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(b.v.statuses.keen_sight, 1, '同回合第二次攻击卡不再加');
    b.beginPlayerTurn();
    giveHand(b, ['vulcan']);
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(b.v.statuses.keen_sight, 2, '下一回合首次攻击卡命中重新触发');
  }
});

test('凤源羁绊：山口百子②每回合首次受到攻击后 +3 护盾（完全格挡算、闪避不算、每回合一次）', () => {
  {
    const { b } = newBattle(5017, { passives: [], bonds: ['ohtori_momoko'], setup: (r) => r.bondAbilities.push('ohtori_momoko') });
    const e = b.enemies[0];
    b.v.hp = b.v.maxHp;
    b.v.block = 100;
    b.dealDamage(b.v, 1, { attack: true, attacker: e }); // 完全格挡（护盾 100→99），仍算受到攻击
    assert.equal(b.v.hp, b.v.maxHp, '完全被护盾吸收、不掉血');
    assert.equal(b.v.block, 102, '99 + 3 护盾 = 102');
    b.dealDamage(b.v, 1, { attack: true, attacker: e });
    assert.equal(b.v.block, 101, '同回合第二次受击不再给盾');
  }
  {
    const { b } = newBattle(5018, { passives: [], bonds: ['ohtori_momoko'], setup: (r) => r.bondAbilities.push('ohtori_momoko') });
    const e = b.enemies[0];
    Object.assign(e, { hp: 1000, maxHp: 1000, spd: 0, statuses: {}, tags: [] });
    const move = { id: 'om_atk', name: '攻击', damage: 5, times: 1, intent: 'attack' };
    e.plans = [move];
    e.move = move;
    b.v.hp = b.v.maxHp;
    b.v.block = 0;
    b.enemyCritChance = () => 0;
    b.nextEnemyDodgeChances = [100]; // 必定闪避本次敌方攻击
    b.enemyAct(e);
    assert.equal(b.v.hp, b.v.maxHp);
    assert.equal(b.v.block, 0, '闪避不算受到攻击，不触发护盾');
  }
});

test('凤源羁绊：梅田香①每场首次实际受到不良状态后 +1 力量（被抵消的不算、每场一次）', () => {
  const { b } = newBattle(5019, { passives: [], bonds: ['ohtori_kaoru'] });
  const v = b.v;
  v.statuses.strength = 2;
  b.addStatus(v, 'weakness', 1); // 虚弱被已有力量抵消到 0：未实际施加，不应触发
  assert.equal(v.statuses.strength, 1);
  assert.equal(v.statuses.weakness, undefined);
  delete v.statuses.strength;
  b.addStatus(v, 'vulnerable', 1); // 实际施加不良状态
  assert.equal(v.statuses.strength, 1, '本场首次受到不良状态 → +1 力量');
  b.addStatus(v, 'vulnerable', 1);
  assert.equal(v.statuses.strength, 1, '同一场第二次不良状态不再加');
  b.beginPlayerTurn();
  b.addStatus(v, 'vulnerable', 1);
  assert.equal(v.statuses.strength, 1, '每场一次，不是每回合');
});

test('凤源羁绊：野村猛②每场首次特殊卡命中 +5 羁绊伤害并 +2 炮火（多段只一次、非 special 不触发也不消耗、不递归）', () => {
  {
    const { b } = newBattle(5020, {
      protagonist: 'ohtori_gen',
      mechId: 'sakomizu_phoenix',
      passives: [],
      bonds: ['ohtori_takeshi'],
      setup: (r) => r.bondAbilities.push('ohtori_takeshi'),
    });
    const e = plainFoe(b);
    b.hitChance = () => 1;
    giveHand(b, ['twin_rapid_cannon', 'meteor_spacium_missile', 'laser']);
    const hp0 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp0 - e.hp, 33, 'twin 本体 24 + 额外 5；获得 2 炮火后后两段各 +2');
    assert.equal(b.v.statuses.firepower, 3, 'twin 自身 +1 与羁绊 +2');
    const hp1 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp1 - e.hp, 24, '同场第二张特殊卡（光线）不再额外');
    assert.equal(b.v.statuses.firepower, 3, '光线卡不消耗炮火');
    const hp2 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp2 - e.hp, 7, '普通攻击卡不额外');
  }
  {
    // 先打普通攻击卡：不触发、不消耗本场机会；之后的第一张 special 命中仍触发
    const { b } = newBattle(5021, {
      protagonist: 'ohtori_gen',
      mechId: 'sakomizu_phoenix',
      passives: [],
      bonds: ['ohtori_takeshi'],
      setup: (r) => r.bondAbilities.push('ohtori_takeshi'),
    });
    const e = plainFoe(b);
    b.hitChance = () => 1;
    giveHand(b, ['laser', 'twin_rapid_cannon']);
    let hp0 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp0 - e.hp, 7, '普通攻击卡不触发');
    hp0 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp0 - e.hp, 33, '非 special 不消耗机会；首张 special 命中仍 +5 并获得 2 炮火');
    assert.equal(b.v.statuses.firepower, 3);
  }
});

test('凤源羁绊：阿斯特拉②仅奥特曼阶段、每回合首次攻击卡命中后追加 8 羁绊伤害', () => {
  const { b } = newBattle(5022, {
    passives: [],
    bonds: ['ohtori_astra'],
    setup: (r) => r.bondAbilities.push('ohtori_astra'),
  });
  const e = plainFoe(b);
  b.hitChance = () => 1;
  giveHand(b, ['laser']);
  let hp0 = e.hp;
  assert.ok(b.playCard(0, e.uid).ok);
  assert.equal(hp0 - e.hp, 7, '机体阶段的攻击命中不触发（尚未进入奥特曼阶段）');

  b.transform();
  b.tiga.energy = 99;
  b.tiga.statuses = {};
  b.piles.hand = [{ uid: 'om_t_evade', id: 'evade', mode: 'tiga' }];
  assert.ok(b.playCard(0).ok, '奥特曼阶段先使用非攻击卡');
  assert.equal(e.hp, hp0 - 7, '非攻击卡不触发、也不消耗本场机会');

  b.tiga.energy = 99;
  b.piles.hand = [{ uid: 'om_t_punch', id: 't_punch', mode: 'tiga' }];
  hp0 = e.hp;
  assert.ok(b.playCard(0, e.uid).ok);
  assert.equal(hp0 - e.hp, 20, '奥特曼阶段首次攻击卡命中：光芒拳击 12 + 8 羁绊伤害');
  b.tiga.energy = 99;
  b.piles.hand = [{ uid: 'om_t_punch2', id: 't_punch', mode: 'tiga' }];
  hp0 = e.hp;
  assert.ok(b.playCard(0, e.uid).ok);
  assert.equal(hp0 - e.hp, 12, '同一回合第二次攻击卡命中不再追加');

  b.beginPlayerTurn();
  b.tiga.energy = 99;
  b.tiga.statuses = {};
  b.piles.hand = [{ uid: 'om_t_punch3', id: 't_punch', mode: 'tiga' }];
  hp0 = e.hp;
  assert.ok(b.playCard(0, e.uid).ok);
  assert.equal(hp0 - e.hp, 20, '下一回合首次攻击卡命中再次追加 8');
});

test('凤源羁绊：进阶未解锁（仅持有普通 bond）时六条进阶效果均不触发', () => {
  // 诸星团②：hp20 不给 10 盾
  {
    const { b } = newBattle(5030, { passives: [], bonds: ['ohtori_moroboshi'] });
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: {} });
    b.dealDamage(v, 80, { attack: true, attacker: b.enemies[0] });
    assert.equal(v.block, 0);
  }
  // 山口百子②：受击不给 3 盾
  {
    const { b } = newBattle(5031, { passives: [], bonds: ['ohtori_momoko'] });
    b.v.block = 0;
    b.v.hp = b.v.maxHp;
    b.dealDamage(b.v, 1, { attack: true, attacker: b.enemies[0] });
    assert.equal(b.v.block, 0);
  }
  // 梅田通②：hp20 不给力量
  {
    const { b } = newBattle(5032, { passives: [], bonds: ['ohtori_tooru'] });
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: {} });
    b.dealDamage(v, 80, { attack: true, attacker: b.enemies[0] });
    assert.equal(v.statuses.strength, undefined);
  }
  // 梅田香②：未解锁进阶，低耐久回合开始也不给 3 盾
  {
    const { b } = newBattle(5033, { passives: [], bonds: ['ohtori_kaoru'] });
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: {} });
    b.dealDamage(v, 80, { attack: true, attacker: b.enemies[0] });
    assert.equal(v.block, 0);
    b.beginPlayerTurn();
    assert.equal(v.block, 0);
  }
  // 野村猛②：特殊卡命中不额外 5
  {
    const { b } = newBattle(5034, {
      protagonist: 'ohtori_gen',
      mechId: 'sakomizu_phoenix',
      passives: [],
      bonds: ['ohtori_takeshi'],
    });
    const e = plainFoe(b);
    b.hitChance = () => 1;
    giveHand(b, ['twin_rapid_cannon']);
    const hp0 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp0 - e.hp, 24);
  }
  // 阿斯特拉②：奥特曼阶段攻击命中不额外 8
  {
    const { b } = newBattle(5035, { passives: [], bonds: ['ohtori_astra'] });
    const e = plainFoe(b);
    b.transform();
    b.tiga.energy = 99;
    b.tiga.statuses = {};
    b.piles.hand = [{ uid: 'om_plain_punch', id: 't_punch', mode: 'tiga' }];
    const hp0 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(hp0 - e.hp, 12);
  }
});

// ---------- XIO-ASUNA-REDO-01：山濑明日奈（xio_asuna）新效果 ----------

test('xio_asuna 数据契约：普通①为体格 +1（passive），进阶②为回合结束同战，abilityEffects 为空', () => {
  const x = db.bonds.get('xio_asuna');
  assert.equal(x.name, '山濑明日奈·地狱训练');
  assert.equal(x.desc, '人间体体格 +1。');
  assert.equal(x.trigger, 'passive');
  assert.deepEqual(x.effects, [{ type: 'upgrade', kind: 'human', key: 'physique', amount: 1 }]);
  assert.equal(x.abilityName, '和你一起追逐这个梦想');
  assert.equal(x.abilityDesc, '回合结束时，若场上怪兽大于 1，有 25% 几率给其中一只施加同战 1 回合。');
  assert.deepEqual(x.abilityEffects, []);
  assert.equal(db.bondList.length, 108, '追加春野武藏六条羁绊后总数为 108');
});

test('xio_asuna 普通①：带 daichi 选/获得羁绊时 humanUp.physique +1，tigaMaxHp 按公式上升；未选不加', () => {
  const base = new Run(db, 7001, { protagonist: 'daichi', bonds: [], passives: [] });
  assert.equal(base.humanUp.physique, 0);
  const baseTiga = base.tigaMaxHp;
  const run = new Run(db, 7001, { protagonist: 'daichi', bonds: ['xio_asuna'], passives: [] });
  assert.equal(run.humanUp.physique, 1);
  const mult = 1 + (db.config.human.physiqueScale / 100) * 1;
  assert.equal(run.tigaMaxHp, Math.floor(run.vehicleMaxHp * run.ultra.hpMultiplier * mult));
  assert.ok(run.tigaMaxHp > baseTiga, '体格 +1 让奥特曼最大耐久按公式上升');
  // 通过 addBond 正常获得也加体格
  const run2 = new Run(db, 7002, { protagonist: 'daichi', bonds: [], passives: [] });
  assert.equal(run2.addBond('xio_asuna'), true);
  assert.equal(run2.humanUp.physique, 1);
  assert.equal(run2.tigaMaxHp, Math.floor(run2.vehicleMaxHp * run2.ultra.hpMultiplier * mult));
});

test('xio_asuna 进阶② 必须 unlockBondAbility；abilityEffects 为空，进阶后体格/耐久不再变化', () => {
  const run = new Run(db, 7003, { protagonist: 'daichi', bonds: ['xio_asuna'], passives: [] });
  assert.equal(run.humanUp.physique, 1);
  const maxBefore = run.tigaMaxHp;
  // 经费不够：不能解锁，也不改变体格
  assert.equal(run.budget, 0);
  assert.equal(run.canUnlockBondAbility('xio_asuna'), false);
  assert.equal(run.unlockBondAbility('xio_asuna'), null);
  assert.equal(run.bondAbilities.includes('xio_asuna'), false);
  assert.equal(run.humanUp.physique, 1);
  // 经费足够：走正常 unlockBondAbility；abilityEffects=[]，体格仍是普通①给的 1
  run.budget = run.bondAbilityCost;
  assert.equal(run.canUnlockBondAbility('xio_asuna'), true);
  const unlocked = run.unlockBondAbility('xio_asuna');
  assert.ok(unlocked);
  assert.equal(run.bondAbilities.includes('xio_asuna'), true);
  assert.equal(run.budget, 0);
  assert.equal(run.humanUp.physique, 1, '进阶不再额外加体格');
  assert.equal(run.tigaMaxHp, maxBefore, '进阶不改变奥特曼最大耐久');
});

test('xio_asuna 进阶②：≥2 存活敌人 + rng.next()=0 时回合结束恰给一只 ally 1 层；25% 边界/0.99 不触发', () => {
  const { b } = newBattle(7004, {
    protagonist: 'daichi',
    bonds: ['xio_asuna'],
    passives: [],
    encounter: enc('e1_gorzan_melba'),
    setup: (r) => {
      r.budget = 1000;
      r.unlockBondAbility('xio_asuna');
    },
  });
  assert.equal(b.aliveEnemies().length, 2);
  assert.equal(b.v.statuses.strength, undefined, '旧的战斗开始 +1 力量效果不再存在');
  const alive = () => b.aliveEnemies();
  const allyCount = () => alive().filter((e) => (e.statuses.ally || 0) > 0).length;
  const hpSnapshot = alive().map((e) => e.hp);
  b.rng.next = () => 0.25; // 正好 25%：判定为 <25，不触发
  b.applyEndTurnBonds();
  assert.equal(allyCount(), 0, '25% 边界不触发');
  b.rng.next = () => 0.99;
  b.applyEndTurnBonds();
  assert.equal(allyCount(), 0, '99% 不触发');
  b.rng.next = () => 0; // 必触发
  b.applyEndTurnBonds();
  assert.equal(allyCount(), 1, '命中后只给存活敌人中的一只 ally 1 层');
  assert.equal(alive().reduce((n, e) => n + (e.statuses.ally || 0), 0), 1, '只施加 1 层（不重复给多只）');
  assert.ok((b.fx || []).some((f) => f.kind === 'bond' && f.name === '和你一起追逐这个梦想'));
  assert.deepEqual(alive().map((e) => e.hp), hpSnapshot, '不产生任何非预期伤害');
  // 选中的目标必定是存活敌人之一
  assert.ok(alive().some((e) => e.statuses.ally === 1));
});

test('xio_asuna 进阶②：只有 1 只存活（另一只已死）不触发也不消耗概率；无羁绊 / 未解锁进阶不触发', () => {
  // 只活 1 只：agent 不调用 rng.next
  {
    const { b } = newBattle(7005, {
      protagonist: 'daichi',
      bonds: ['xio_asuna'],
      passives: [],
      encounter: enc('e1_gorzan_melba'),
      setup: (r) => { r.budget = 1000; r.unlockBondAbility('xio_asuna'); },
    });
    b.enemies[1].alive = false;
    b.enemies[1].hp = 0;
    assert.equal(b.aliveEnemies().length, 1);
    let nextCalls = 0;
    b.rng.next = () => { nextCalls += 1; return 0; };
    b.applyEndTurnBonds();
    assert.equal(nextCalls, 0, '存活敌人 <=1 时连概率都不消耗');
    assert.equal(b.aliveEnemies()[0].statuses.ally, undefined);
  }
  // 无羁绊
  {
    const { b } = newBattle(7006, { protagonist: 'daichi', bonds: [], passives: [], encounter: enc('e1_gorzan_melba') });
    b.rng.next = () => 0;
    b.applyEndTurnBonds();
    assert.equal(b.aliveEnemies().filter((e) => e.statuses.ally).length, 0);
  }
  // 有羁绊但未解锁进阶：不触发
  {
    const { b } = newBattle(7007, { protagonist: 'daichi', bonds: ['xio_asuna'], passives: [], encounter: enc('e1_gorzan_melba') });
    b.rng.next = () => 0;
    b.applyEndTurnBonds();
    assert.equal(b.aliveEnemies().filter((e) => e.statuses.ally).length, 0, '未进阶不触发');
  }
});

test('xio_asuna 进阶②：机体阶段与奥特曼阶段都能触发；连续两个回合结束都能各触发一次（非每场一次）', () => {
  const mk = (seed) => newBattle(seed, {
    protagonist: 'daichi',
    bonds: ['xio_asuna'],
    passives: [],
    encounter: enc('e1_gorzan_melba'),
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('xio_asuna'); },
  }).b;
  // 机体阶段
  {
    const b = mk(7008);
    b.rng.next = () => 0;
    b.applyEndTurnBonds();
    assert.equal(b.aliveEnemies().filter((e) => e.statuses.ally).length, 1, '机体阶段可触发');
  }
  // 奥特曼阶段
  {
    const b = mk(7009);
    b.transform();
    assert.equal(b.phase, 'tiga');
    b.rng.next = () => 0;
    b.applyEndTurnBonds();
    assert.equal(b.aliveEnemies().filter((e) => e.statuses.ally).length, 1, '奥特曼阶段同样可触发');
  }
  // 连续两个回合：真实 endTurn（敌方阶段桩掉只隔离回合末效果）；每次命中一只 ally
  {
    const b = mk(7010);
    b.enemyPhase = () => {};
    b.rng.next = () => 0;
    b.endTurn();
    assert.equal(b.aliveEnemies().filter((e) => e.statuses.ally).length, 1, '第 1 回合结束触发');
    b.enemies.forEach((e) => { delete e.statuses.ally; });
    b.endTurn();
    assert.equal(b.aliveEnemies().filter((e) => e.statuses.ally).length, 1, '第 2 回合结束仍能触发（非每场一次）');
  }
});

// ---------- XIO-DAICHI-BONDS-02：大空大地追加 3 条 XIO 羁绊 ----------

test('xio_guruman① 卡片研制：每回合首次使用技能卡后 +1 层能源；第二次不触发；非技能不触发也不消耗机会', () => {
  {
    const { b } = newBattle(8001, { protagonist: 'daichi', bonds: ['xio_guruman'], passives: [] });
    giveHand(b, ['evade', 'evade']);
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.energy, 1);
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.energy, 1, '同回合第二次技能卡不再加');
    b.beginPlayerTurn();
    giveHand(b, ['evade']);
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.energy, 2, '下一回合首次技能卡重新触发');
  }
  {
    const { b } = newBattle(8002, { protagonist: 'daichi', bonds: ['xio_guruman'], passives: [] });
    const e = plainFoe(b);
    b.hitChance = () => 1;
    giveHand(b, ['laser', 'evade']);
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(b.v.statuses.energy, undefined, '攻击卡不是技能卡：不触发');
    assert.ok(b.playCard(0).ok);
    assert.equal(b.v.statuses.energy, 1, '非技能不消耗本回合首次机会，后续技能卡仍触发');
  }
});

test('xio_guruman② 来了我们的奥特曼：仅首次进入艾克斯奥特曼阶段给 2 炮火；形态切换不算；每场一次', () => {
  const mk = (protagonist, seed) => newBattle(seed, {
    protagonist,
    bonds: ['xio_guruman'],
    passives: [],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('xio_guruman'); },
  }).b;
  {
    const b = mk('daichi', 8003);
    b.applyXioTransformBonds();
    assert.equal(b.v.statuses.firepower, undefined, '机体阶段不触发（且无艾克斯阶段）');
    b.transform();
    assert.equal(b.tiga.statuses.firepower, 2, '首次进入艾克斯奥特曼阶段获得 2 层炮火');
    b.switchForm('x_beta');
    assert.equal(b.tiga.statuses.firepower, 2, 'switchForm 形态切换不算进入阶段，不再加');
    b.applyXioTransformBonds();
    assert.equal(b.tiga.statuses.firepower, 2, '每场一次：重复入口不叠加');
  }
  {
    const b = mk('daigo', 8004);
    b.transform();
    assert.equal(b.tiga.statuses.firepower, undefined, '其他奥特曼（迪迦）不触发（仅艾克斯阶段）');
  }
  {
    const b = newBattle(8005, { protagonist: 'daichi', bonds: ['xio_guruman'], passives: [] }).b;
    b.transform();
    assert.equal(b.tiga.statuses.firepower, undefined, '未解锁进阶不触发');
  }
});

test('xio_sayuri① XIO 协同作战：攻击带异常状态敌人命中 +1 炮火；每回合一次、多段只一次；无 debuff/未命中不触发不消耗', () => {
  const mk = (seed) => newBattle(seed, { protagonist: 'daichi', bonds: ['xio_sayuri'], passives: [] }).b;
  {
    const b = mk(8010);
    const e = plainFoe(b, { statuses: { vulnerable: 1 } });
    b.hitChance = () => 1;
    giveHand(b, ['laser', 'laser']);
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(b.v.statuses.firepower, 1, '攻击异常状态敌人命中 → 炮火 +1');
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(b.v.statuses.firepower, 1, '同回合第二次命中不再加');
    b.beginPlayerTurn();
    giveHand(b, ['laser']);
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(b.v.statuses.firepower, 2, '下一回合首次命中再次触发');
  }
  {
    const b = mk(8011);
    const e = plainFoe(b, { statuses: { weak: 1 } });
    b.hitChance = () => 1;
    giveHand(b, ['vulcan']); // 3 段
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(b.v.statuses.firepower, 1, '多段命中只触发一次');
  }
  {
    const b = mk(8012);
    const e = plainFoe(b);
    b.hitChance = () => 1;
    giveHand(b, ['laser', 'laser']);
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(b.v.statuses.firepower, undefined, '目标没有异常状态：不触发');
    e.statuses.vulnerable = 1;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(b.v.statuses.firepower, 1, '无 debuff 时不消耗机会，之后命中异常敌人触发');
  }
  {
    const b = mk(8013);
    const e = plainFoe(b, { statuses: { vulnerable: 1 } });
    b.hitChance = () => 0;
    b.rng.next = () => 0.5; // hitChance 0 + rng 0.5 > 0 → miss
    giveHand(b, ['laser', 'laser']);
    const hp0 = e.hp;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(e.hp, hp0, '未命中不造成伤害');
    assert.equal(b.v.statuses.firepower, undefined, '未命中不触发');
    b.hitChance = () => 1;
    b.rng.next = () => 0;
    assert.ok(b.playCard(0, e.uid).ok);
    assert.equal(b.v.statuses.firepower, 1, '未命中不消耗本回合机会；后续命中触发');
  }
});

test('xio_sayuri② 不要放弃：每场首次严格 <50% 耐久时当前 actor +3 力量 +3 能源；变身/炙蚀路径也触发；未进阶不触发', () => {
  const mk = (seed) => newBattle(seed, {
    protagonist: 'daichi',
    bonds: ['xio_sayuri'],
    passives: [],
    setup: (r) => { r.budget = 1000; r.unlockBondAbility('xio_sayuri'); },
  }).b;
  {
    const b = mk(8020);
    const e = b.enemies[0];
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: {} });
    b.dealDamage(v, 50, { attack: true, attacker: e });
    assert.equal(v.hp, 50);
    assert.equal(v.statuses.strength, undefined, '正好 50% 不触发');
    assert.equal(v.statuses.energy, undefined, '正好 50% 不给能源');
    b.dealDamage(v, 1, { attack: true, attacker: e });
    assert.equal(v.hp, 49);
    assert.equal(v.statuses.strength, 3, '+3 力量');
    assert.equal(v.statuses.energy, 3, '+3 能源状态');
    b.dealDamage(v, 1, { attack: true, attacker: e });
    assert.equal(v.statuses.strength, 3, '每场一次，不再加力量');
    assert.equal(v.statuses.energy, 3, '每场一次，不再加能源');
  }
  {
    const b = mk(8021);
    b.transform();
    const t = b.tiga;
    Object.assign(t, { maxHp: 100, hp: 100, block: 0, statuses: {} });
    b.dealDamage(t, 60, { attack: true, attacker: b.enemies[0] });
    assert.equal(t.hp, 40);
    assert.equal(t.statuses.strength, 3, '变身后当前 actor（tiga）同样触发');
    assert.equal(t.statuses.energy, 3);
  }
  {
    // 炙蚀：tickPoison 内同样经过 markPlayerHpLoss
    const b = mk(8022);
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: { poison: 60 } });
    b.tickPoison(v);
    assert.equal(v.hp, 40);
    assert.equal(v.statuses.strength, 3, '炙蚀损失触发');
    assert.equal(v.statuses.energy, 3);
  }
  {
    // 未解锁进阶：hp49 也不触发
    const b = newBattle(8023, { protagonist: 'daichi', bonds: ['xio_sayuri'], passives: [] }).b;
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: {} });
    b.dealDamage(v, 51, { attack: true, attacker: b.enemies[0] });
    assert.equal(v.hp, 49);
    assert.equal(v.statuses.strength, undefined);
    assert.equal(v.statuses.energy, undefined);
  }
  {
    // 与凤源低血量进阶互不干扰：两条独立 once 键，可同时触发
    const b = newBattle(8024, {
      protagonist: 'daichi',
      bonds: ['xio_sayuri', 'ohtori_tooru'],
      passives: [],
      setup: (r) => {
        r.budget = 1000;
        r.unlockBondAbility('xio_sayuri');
        r.unlockBondAbility('ohtori_tooru');
      },
    }).b;
    const v = b.v;
    Object.assign(v, { maxHp: 100, hp: 100, block: 0, statuses: {} });
    b.dealDamage(v, 80, { attack: true, attacker: b.enemies[0] });
    assert.equal(v.statuses.strength, 6, '不要放弃 +3 与反败为胜的水晶球 +3 各自触发');
    assert.equal(v.statuses.energy, 3);
  }
});

test('xio_rui① 与奥特曼的合照：战斗开始首回合多抽 1 张；之后普通回合不再多抽；变身第一回合多抽 1 张', () => {
  const base = newBattle(8030, { protagonist: 'daichi', bonds: [], passives: [] }).b;
  const rui = newBattle(8031, { protagonist: 'daichi', bonds: ['xio_rui'], passives: [] }).b;
  assert.equal(rui.piles.hand.length, base.piles.hand.length + 1, '车辆阶段战斗开始首回合多抽 1 张');
  // 之后的普通车辆回合（first=false）：不多抽
  rui.piles.hand = [];
  rui.piles.draw = Array.from({ length: 20 }, (_, i) => ({ uid: `rui_rd${i}`, id: 'laser', mode: 'vehicle' }));
  rui.piles.discard = [];
  rui.beginPlayerTurn();
  assert.equal(rui.piles.hand.length, base.piles.hand.length, '普通回合回到基础抽牌数，不再多抽 1');

  const baseT = newBattle(8032, { protagonist: 'daichi', bonds: [], passives: [] }).b;
  baseT.transform();
  const ruiT = newBattle(8033, { protagonist: 'daichi', bonds: ['xio_rui'], passives: [] }).b;
  ruiT.transform();
  assert.equal(ruiT.piles.hand.length, baseT.piles.hand.length + 1, '变身第一回合多抽 1 张');
  // 之后的普通奥特曼回合（first=false）：不多抽
  ruiT.piles.hand = [];
  ruiT.piles.tigaDiscard = [];
  ruiT.piles.tigaDraw = Array.from({ length: 20 }, (_, i) => ({ uid: `rui_td${i}`, id: 't_punch', mode: 'tiga' }));
  ruiT.beginPlayerTurn();
  assert.equal(ruiT.piles.hand.length, baseT.piles.hand.length, '普通奥特曼回合不再多抽');
});

test('xio_rui② 装有与大家合照的相框：transform 给 tiga 1 层护盾强化、5 层锐视；无首次限制；形态切换不算；未进阶不触发', () => {
  const mk = (seed, unlock) => newBattle(seed, {
    protagonist: 'daichi',
    bonds: ['xio_rui'],
    passives: [],
    setup: unlock ? (r) => { r.budget = 1000; r.unlockBondAbility('xio_rui'); } : undefined,
  }).b;
  const b = mk(8040, true);
  assert.equal(b.tiga, null);
  b.transform();
  assert.equal(b.tiga.statuses.dexterity, 1, '进入奥特曼阶段获得 1 层护盾强化');
  assert.equal(b.tiga.statuses.keen_sight, 5, '进入奥特曼阶段获得 5 层锐视');
  b.switchForm('x_beta');
  assert.equal(b.tiga.statuses.dexterity, 1, 'switchForm 不算进入奥特曼阶段：不再加');
  assert.equal(b.tiga.statuses.keen_sight, 5, 'switchForm 不再加锐视');
  b.applyXioTransformBonds(); // 模拟再次进入（无 oncePerBattle 限制）
  assert.equal(b.tiga.statuses.dexterity, 2, '没有“首次”限定：再次进入仍 +1');
  assert.equal(b.tiga.statuses.keen_sight, 10, '再次进入仍 +5 锐视');
  const nb = mk(8041, false);
  nb.transform();
  assert.equal(nb.tiga.statuses.dexterity, undefined, '未解锁进阶不触发');
  assert.equal(nb.tiga.statuses.keen_sight, undefined, '未解锁进阶不给锐视');
});

test('BALANCE-BATCH-01 数据同步：改名/数值/未来四机卡组与凤凰强袭流星技术', () => {
  const crescent = db.cards.get('e_crescent');
  assert.equal(crescent.name, '八分光轮');
  assert.equal(crescent.cost, 2);
  assert.deepEqual(crescent.effects, [{ type: 'damage', amount: 12 }, { type: 'block', amount: 8 }]);
  assert.equal(db.cards.get('e_courage').name, '学生的声援');
  assert.equal(db.cards.get('e_guard').name, '奥特V字屏障');
  const mist = db.cards.get('u_mist_slash');
  assert.deepEqual(mist.effects, [{ type: 'damage', amount: 9 }, { type: 'status_enemy', status: 'vulnerable', amount: 1, chance: 15 }]);
  const axe = db.cards.get('s_phantom_axe');
  assert.equal(axe.damageType, 'physical');
  assert.deepEqual(axe.effects, [
    { type: 'damage', amount: 6, times: 3 },
    { type: 'status_enemy', status: 'vulnerable', amount: 1, chance: 20 },
  ]);
  assert.equal(db.cards.get('phoenix_strike').name, '流星技术·凤凰强袭');

  const gan = db.config.mechs.find((m) => m.id === 'gan_strike_phoenix');
  assert.equal(gan.deck.filter((id) => id === 'laser').length, 2, '强袭凤凰号原有 1 + 新 1 张 laser');
  assert.equal(gan.deck.filter((id) => id === 'missile').length, 2, '导弹齐射变两张');
  assert.equal(gan.deck.includes('phoenix_strike'), false, '凤凰强袭不在初始牌组');
  assert.deepEqual(gan.meteor, { unlock: 'meteor_unlock', replace: ['brave_crusher_ray'], cards: ['phoenix_strike'] });
  for (const id of ['gan_wing', 'gan_loader', 'gan_booster']) {
    const m = db.config.mechs.find((x) => x.id === id);
    assert.equal(m.deck.filter((c) => c === 'laser').length, 3, `${id} 未来四机各追加 1 张 laser`);
  }
});

// ---------- STATUS-AUDIT-01：炙蚀 / 情报透明 / 出牌 fresh ----------

test('炙蚀修复：敌人回合开始统一结算；2→1层、下回合再扣1并清；多动只一次；毒死直接判胜且不执行行动', () => {
  // 真实 endTurn → enemyPhase 路径：不再靠直接调用 tickPoison
  {
    const { b } = newBattle(15101, { passives: [] });
    const e = b.enemies[0];
    Object.assign(e, {
      hp: 1000, maxHp: 1000, def: 0, block: 0, spd: 0, tags: [],
      statuses: { poison: 2 }, plans: [], move: null,
    });
    b.v.hp = b.v.maxHp;
    b.v.block = 0;
    b.v.statuses = {};
    b.endTurn();
    assert.equal(e.hp, 998, '炙蚀2层：敌方回合开始失去2点');
    assert.equal(e.statuses.poison, 1, '随后减少1层');
    e.plans = [];
    e.move = null;
    b.endTurn();
    assert.equal(e.hp, 997, '下一回合1层：再失去1点');
    assert.equal(e.statuses.poison, undefined, '层数归零消失');
  }
  // 多动敌人只 tick 一次（两次行动本身用桩记录，隔离伤害）
  {
    const { b } = newBattle(15102, { passives: [] });
    const e = b.enemies[0];
    const m1 = { id: 'audit_a', name: '连击一', damage: 1, times: 1, intent: 'attack' };
    const m2 = { id: 'audit_b', name: '连击二', damage: 1, times: 1, intent: 'attack' };
    Object.assign(e, {
      hp: 1000, maxHp: 1000, def: 0, block: 0, spd: 0, tags: [],
      statuses: { poison: 3 }, plans: [m1, m2], move: m1,
    });
    let acts = 0;
    b.enemyAct = () => { acts += 1; };
    b.enemyPhase();
    assert.equal(acts, 2, '多动敌人仍执行两次行动');
    assert.equal(e.hp, 997, '炙蚀3层只扣一次3');
    assert.equal(e.statuses.poison, 2, '炙蚀只降一层（多动不重复 tick）');
  }
  // 毒死：行动前死亡，直接判胜，不执行原定攻击、不造成攻击伤害
  {
    const { b } = newBattle(15103, { passives: [] });
    const e = b.enemies[0];
    const kill = { id: 'audit_kill', name: '重击', damage: 50, times: 1, intent: 'attack' };
    Object.assign(e, {
      hp: 2, maxHp: 2, def: 0, block: 0, spd: 0, tags: [],
      statuses: { poison: 2 }, plans: [kill], move: kill,
    });
    b.v.hp = b.v.maxHp;
    b.v.block = 0;
    b.endTurn();
    assert.equal(e.hp, 0);
    assert.equal(e.alive, false);
    assert.equal(b.phase, 'won', '毒死最后敌人 → 判胜');
    assert.equal(b.v.hp, b.v.maxHp, '敌方行动前已死，不执行攻击');
    assert.equal(b.fx.some((f) => f.kind === 'damage' && f.target === b.v.uid), false, '玩家没有受到攻击伤害');
  }
  // 玩家侧炙蚀保持原有行为
  {
    const { b } = newBattle(15104, { passives: [] });
    Object.assign(b.v, { maxHp: 100, hp: 100, block: 0, statuses: { poison: 2 } });
    b.tickPoison(b.v);
    assert.equal(b.v.hp, 98);
    assert.equal(b.v.statuses.poison, 1);
  }
});

test('情报透明修复：敌方回合结束 -1 至消失；受到减益几率翻倍', () => {
  const { b } = newBattle(15110, { passives: [] });
  const e = b.enemies[0];
  Object.assign(e, {
    hp: 1000, maxHp: 1000, def: 0, block: 0, spd: 0, tags: [],
    statuses: { intel: 2 }, plans: [], move: null,
  });
  b.enemyAct = () => {};
  b.enemyPhase();
  assert.equal(e.statuses.intel, 1, '情报透明 2→1');
  b.enemyPhase();
  assert.equal(e.statuses.intel, undefined, '第2次到期消失');
  // 30% 减益：无 intel rng0.4 不中，有 intel 翻倍 60% 命中
  const view = { name: '审计减益', effects: [{ type: 'status_enemy', status: 'vulnerable', amount: 1, chance: 30 }] };
  e.statuses = {};
  b.rng.next = () => 0.4;
  b.applyEffects(view, e);
  assert.equal(e.statuses.vulnerable, undefined, '无 intel：30% 在 rng0.4 未命中');
  b.addStatus(e, 'intel', 1);
  b.applyEffects(view, e);
  assert.equal(e.statuses.vulnerable, 1, 'intel 使 30% 翻倍到 60%，rng0.4 命中');
});

test('状态修复：玩家出牌获得的状态当回合不衰减（火力/力量能源/加速/爆发/自干扰/羁绊触发），下一次正常衰减', () => {
  // 火力整备 4 层炮火：endTurn 后仍 4；下一次 endTurn 后 3
  let { b } = newBattle(15120, { passives: [] });
  b.enemyPhase = () => {};
  b.v.energy = 99;
  b.piles.hand = [{ uid: 'ft', id: 'fire_tune', mode: 'vehicle' }];
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.statuses.firepower, 4);
  b.endTurn();
  assert.equal(b.v.statuses.firepower, 4, '出牌当回合 fresh：endTurn 不衰减');
  b.endTurn();
  assert.equal(b.v.statuses.firepower, 3, '下一次回合结束正常 -1');

  // 学生的声援：1 层力量 / 1 层能源 next turn 仍在
  ({ b } = newBattle(15121, { passives: [] }));
  b.enemyPhase = () => {};
  b.transform();
  b.tiga.statuses = {};
  b.tiga.energy = 99;
  b.piles.hand = [{ uid: 'ec', id: 'e_courage', mode: 'tiga' }];
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.tiga.statuses.strength, 1);
  assert.equal(b.tiga.statuses.energy, 1);
  b.endTurn();
  assert.equal(b.tiga.statuses.strength, 1, '出牌给的 1 层力量未在当回合消失');
  assert.equal(b.tiga.statuses.energy, 1, '出牌给的 1 层能源未在当回合消失');

  // 幻影飞行：3 层加速 next turn 仍在
  ({ b } = newBattle(15122, { passives: [] }));
  b.enemyPhase = () => {};
  b.v.energy = 99;
  b.v.statuses = {};
  b.piles.hand = [{ uid: 'pf', id: 'phantom_flight', mode: 'vehicle' }];
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.v.statuses.haste, 3);
  b.endTurn();
  assert.equal(b.v.statuses.haste, 3, '出牌给的 3 层加速 next turn 仍在');

  // 斯特利姆光线：1 回合爆发按 fresh 口径，当回合不被清掉
  ({ b } = newBattle(15123, { passives: [] }));
  b.enemyPhase = () => {};
  b.transform();
  b.tiga.statuses = {};
  b.tiga.energy = 99;
  const stFoe = plainFoe(b);
  b.piles.hand = [{ uid: 'sb', id: 's_strium_beam', mode: 'tiga' }];
  assert.equal(b.playCard(0, stFoe.uid).ok, true);
  assert.equal(b.tiga.statuses.burst, 1, '获得 1 回合爆发');
  b.endTurn();
  assert.equal(b.tiga.statuses.burst, 1, '出牌给的爆发当回合不衰减');

  // 德拉克炮的自身干扰：同属出牌获得的状态，当回合不衰减；下一次回合才消失
  ({ b } = newBattle(15124, { passives: [] }));
  b.enemyPhase = () => {};
  b.v.energy = 99;
  b.v.statuses = {};
  const dcFoe = plainFoe(b);
  b.piles.hand = [{ uid: 'dc', id: 'delac_cannon', mode: 'vehicle' }];
  assert.equal(b.playCard(0, dcFoe.uid).ok, true);
  assert.equal(b.v.statuses.weak, 1, '自身干扰 1 层');
  b.endTurn();
  assert.equal(b.v.statuses.weak, 1, '自身 debuff 也按统一 fresh 口径不立即衰减');
  b.endTurn();
  assert.equal(b.v.statuses.weak, undefined, '下一次回合 normal 衰减消失');

  // 出牌期间由羁绊触发给玩家的状态同样 fresh
  ({ b } = newBattle(15125, { bonds: ['ohtori_takeshi'], passives: [] }));
  b.enemyPhase = () => {};
  b.hitChance = () => 1;
  b.rng.next = () => 0.999;
  const oFoe = plainFoe(b);
  b.v.energy = 99;
  b.piles.hand = [{ uid: 'oam', id: 'vulcan', mode: 'vehicle' }];
  assert.equal(b.playCard(0, oFoe.uid).ok, true);
  assert.equal(b.v.statuses.keen_sight, 1, '命中后羁绊给 1 层锐视');
  b.endTurn();
  assert.equal(b.v.statuses.keen_sight, 1, '出牌期间羁绊给的锐视也 fresh');

  // 对照：不在 playingCard 上下文的直接加状态不自动 fresh，仍当回合衰减
  ({ b } = newBattle(15126, { passives: [] }));
  b.addStatus(b.v, 'strength', 1);
  b.decayStatuses(b.v);
  assert.equal(b.v.statuses.strength, undefined, '非出牌上下文（如回合开始/被动）不自动 fresh');
});

test('UGM的声援：出牌中失去耐久触发时四状态 fresh；当回合 endTurn 仍3，下一次 endTurn 后2', () => {
  const { b } = newBattle(15127, {
    protagonist: 'yamato_takeshi',
    mechId: 'ugm_space7',
    passives: [],
    bonds: [],
  });
  b.enemyPhase = () => {};
  Object.assign(b.v, { maxHp: 160, hp: 110, block: 0, statuses: {} });
  b.v.energy = 99;
  const foe = plainFoe(b);
  b.piles.hand = [{ uid: 'sd', id: 'self_destruct', mode: 'vehicle' }];
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(b.v.hp, 100, 'lose_hp 10 → 110→100，低于65%(104) 但高于30%(48)');
  assert.equal(b.v.statuses.strength, 3);
  assert.equal(b.v.statuses.energy, 3);
  assert.equal(b.v.statuses.firepower, 3);
  assert.equal(b.v.statuses.haste, 3);
  assert.equal(b.ugmSpaceSupport65Used, true);
  b.endTurn();
  assert.equal(b.v.statuses.strength, 3, '出牌中触发 fresh：当回合 endTurn 不衰减');
  assert.equal(b.v.statuses.energy, 3);
  assert.equal(b.v.statuses.firepower, 3);
  assert.equal(b.v.statuses.haste, 3);
  b.endTurn();
  assert.equal(b.v.statuses.strength, 2, '下一次 endTurn 正常 -1');
  assert.equal(b.v.statuses.energy, 2);
  assert.equal(b.v.statuses.firepower, 2);
  assert.equal(b.v.statuses.haste, 2);
});

// ---------- 全状态审计：33 个 status 的最小实际行为探针 ----------

test('状态审计A：增伤/乘区——strength/weakness/energy/power_drain/firepower/out_of_ammo/weak/vulnerable/freeze/burst/light_sword/light', () => {
  const mk = (seed) => {
    const { b } = newBattle(seed, { passives: [] });
    const e = plainFoe(b);
    Object.assign(e, { def: 0, block: 0, spd: 0, tags: [], statuses: {} });
    b.v.statuses = {};
    b.v.block = 0;
    return { b, e };
  };
  let { b, e } = mk(15201);
  assert.equal(b.vehicleDamage(100, e, 'physical'), 100);
  b.v.statuses = { strength: 2 };
  assert.equal(b.vehicleDamage(100, e, 'physical'), 102, '力量：物理 +1/层');
  b.v.statuses = { weakness: 3 };
  assert.equal(b.vehicleDamage(100, e, 'physical'), 97, '虚弱：物理 -1/层');
  b.v.statuses = { energy: 2 };
  assert.equal(b.vehicleDamage(100, e, 'light'), 102, '能源：光线 +1/层');
  b.v.statuses = { power_drain: 3 };
  assert.equal(b.vehicleDamage(100, e, 'light'), 97, '空能：光线 -1/层');
  b.v.statuses = { firepower: 2 };
  assert.equal(b.vehicleDamage(100, e, 'firepower'), 102, '炮火：火力 +1/层');
  b.v.statuses = { out_of_ammo: 3 };
  assert.equal(b.vehicleDamage(100, e, 'firepower'), 97, '弹尽：火力 -1/层');
  b.v.statuses = { weak: 1 };
  assert.equal(b.vehicleDamage(100, e, 'physical'), 75, '干扰：造成的伤害 ×0.75');
  b.v.statuses = { light_sword: 1 };
  assert.equal(b.vehicleDamage(100, e, 'physical'), 125, '光剑：物理 ×1.25');
  b.v.statuses = { burst: 1 };
  assert.equal(b.vehicleDamage(100, e, 'physical'), 200, '爆发：造成的伤害 ×2');
  b.v.statuses = { burst: 2 };
  assert.equal(b.vehicleDamage(100, e, 'physical'), 200, '爆发层数是持续回合，2层仍只 ×2');

  // 目标侧：装甲破损 +50%，冻结 +25%，光明无视防御
  b.v.statuses = {};
  e.statuses = { vulnerable: 1 };
  assert.equal(b.vehicleDamage(100, e, 'physical'), 150, '装甲破损：受到伤害 +50%');
  e.statuses = { freeze: 1 };
  e.hp = 1000;
  const fz0 = e.hp;
  b.dealDamage(e, 100, { attack: true, type: 'physical' });
  assert.equal(fz0 - e.hp, 125, '冻结：受到伤害 +25%');
  e.statuses = {};
  e.def = 5;
  b.v.statuses = {};
  assert.equal(b.vehicleDamage(100, e, 'physical'), 70, 'DEF=5 → 减伤30%');
  b.addStatus(b.v, 'light', 1);
  assert.equal(b.vehicleDamage(100, e, 'physical'), 100, '光明：攻击无视防御');
});

test('状态审计B：护盾/资源/暴击/速度/恢复——dexterity/power_block/power_draw/keen_sight/crit_up/haste/stall/imbalance/ammo/link/lifesteal/thorns', () => {
  const mk = (seed) => {
    const { b } = newBattle(seed, { passives: [] });
    const e = plainFoe(b);
    Object.assign(e, { def: 0, block: 0, spd: 0, tags: [], statuses: {} });
    b.v.statuses = {};
    b.v.block = 0;
    return { b, e };
  };
  let { b, e } = mk(15211);
  // dexterity
  b.v.statuses = { dexterity: 2 };
  b.v.block = 0;
  b.gainBlock(b.v, 10);
  assert.equal(b.v.block, 12, '护盾强化：获得护盾 +1/层');
  // power_block
  ({ b, e } = mk(15212));
  b.v.statuses = { power_block: 5 };
  b.v.block = 0;
  b.beginPlayerTurn();
  assert.equal(b.v.block, 5, '自动护盾：每回合开始获得等层护盾');
  // power_draw
  ({ b, e } = mk(15213));
  b.v.statuses = { power_draw: 2 };
  b.piles.hand = [];
  b.piles.draw = Array.from({ length: 20 }, (_, i) => ({ uid: `adw${i}`, id: 'laser', mode: 'vehicle' }));
  b.piles.discard = [];
  b.beginPlayerTurn();
  assert.equal(b.piles.hand.length, b.mech.draw + 2, '战术分析：每回合多抽等量张');
  // keen_sight / crit_up
  ({ b, e } = mk(15214));
  delete b.critChanceOf;
  b.v.statuses = {};
  const baseCrit = b.critChanceOf(b.v);
  b.addStatus(b.v, 'keen_sight', 2);
  assert.equal(b.critChanceOf(b.v), baseCrit + 10, '锐视：每层 +5% 暴击');
  b.addStatus(b.v, 'crit_up', 30);
  assert.equal(b.critChanceOf(b.v), baseCrit + 10 + 30, '蓄力：暴击率 +数值%');
  // haste / stall / imbalance（玩家与敌人速度）
  ({ b, e } = mk(15215));
  b.v.statuses = {};
  const baseSpd = b.playerSpeed();
  b.addStatus(b.v, 'haste', 2);
  assert.equal(b.playerSpeed(), baseSpd + 2, '加速：速度 +N');
  b.addStatus(b.v, 'stall', 1);
  assert.equal(b.playerSpeed(), baseSpd + 1, '凝滞：速度 -N');
  b.addStatus(b.v, 'imbalance', 1);
  assert.equal(b.playerSpeed(), baseSpd, '失衡：速度 -1（玩家也生效）');
  e.spd = 5;
  assert.equal(b.speedOf(e), 5);
  b.addStatus(e, 'haste', 2);
  assert.equal(b.speedOf(e), 7, '敌人提速 +2');
  b.addStatus(e, 'stall', 1);
  assert.equal(b.speedOf(e), 6, '敌人凝滞 -1');
  b.addStatus(e, 'imbalance', 1);
  assert.equal(b.speedOf(e), 5, '敌人失衡 -1');
  // ammo（机体 + 奥特曼）
  ({ b, e } = mk(15216));
  b.v.statuses = { ammo: 1 };
  b.beginPlayerTurn();
  assert.equal(b.v.energy, b.v.energyMax + 1, '弹药充足：本回合能量 +1');
  ({ b, e } = mk(15217));
  b.transform();
  b.tiga.statuses = { ammo: 1 };
  b.beginPlayerTurn();
  assert.equal(b.tiga.energy, b.tiga.energyMax + 1, '奥特曼形态弹药也 +1 能量');
  // link
  ({ b, e } = mk(15218));
  b.v.hp = b.v.maxHp - 20;
  b.v.block = 0;
  b.v.statuses = { link: 1 };
  giveHand(b, ['evade']);
  const linkBefore = b.v.hp;
  assert.equal(b.playCard(0).ok, true);
  const linkHeal = Math.max(1, Math.round(b.v.maxHp * 0.005));
  assert.equal(b.v.hp, linkBefore + linkHeal, '链接：每次使用卡牌回复最大耐久0.5%');
  // lifesteal（玩家实际攻击 + 非攻击伤害不吸血）
  ({ b, e } = mk(15219));
  b.v.hp = b.v.maxHp - 20;
  b.v.block = 0;
  b.v.statuses = { lifesteal: 1 };
  b.hitChance = () => 1;
  b.rng.next = () => 0.999;
  giveHand(b, ['laser']);
  const lstBefore = b.v.hp;
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(b.v.hp, lstBefore + Math.max(1, Math.ceil(7 * 0.3)), '能量吸收：实际伤害 7 × 30% 回血（至少1）');
  const lstAfter = b.v.hp;
  b.dealDamage(e, 10, { type: 'physical' });
  assert.equal(b.v.hp, lstAfter, '非攻击伤害不触发能量吸收');
  // thorns（玩家反击50% + 机体阶段回合末到期；敌人反击等量）
  ({ b, e } = mk(15220));
  b.v.hp = 100;
  b.v.block = 0;
  b.v.statuses = { thorns: 1 };
  const thBefore = e.hp;
  b.dealDamage(b.v, 20, { attack: true, attacker: e });
  assert.equal(thBefore - e.hp, 10, '玩家反击：反弹本次伤害的50%');
  assert.equal(b.v.statuses.thorns, 1, '反击尚在');
  b.decayCounter();
  assert.equal(b.v.statuses.thorns, undefined, '机体阶段反击在敌方阶段后到期');
  ({ b, e } = mk(15221));
  e.statuses = { thorns: 1 };
  b.v.hp = 100;
  b.v.block = 0;
  b.v.statuses = {};
  b.hitChance = () => 1;
  b.rng.next = () => 0.999;
  giveHand(b, ['laser']);
  const eTh0 = e.hp;
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(eTh0 - e.hp, 7, '玩家攻击敌人本体 7');
  assert.equal(b.v.hp, 93, '敌人反击等量7伤害（玩家卡牌攻击也能触发）');
});

test('状态审计C：持续伤害/控制/其他——poison/intel/radiance/paralyze/petrify/stun/weathering/ally/ultimate_ray_charge', () => {
  const mk = (seed) => {
    const { b } = newBattle(seed, { passives: [] });
    const e = plainFoe(b);
    Object.assign(e, { def: 0, block: 0, spd: 0, tags: [], statuses: {} });
    b.v.statuses = {};
    b.v.block = 0;
    return { b, e };
  };
  let { b, e } = mk(15231);
  // poison
  e.hp = 100;
  e.statuses = { poison: 2 };
  b.tickPoison(e);
  assert.equal(e.hp, 98, '炙蚀：回合开始失去等量2');
  assert.equal(e.statuses.poison, 1, '随后减1层');
  // intel
  ({ b, e } = mk(15232));
  b.addStatus(e, 'intel', 2);
  b.decayStatuses(e);
  assert.equal(e.statuses.intel, 1, '情报透明：每回合结束 -1');
  b.decayStatuses(e);
  assert.equal(e.statuses.intel, undefined, '到期消失');
  // radiance
  ({ b, e } = mk(15233));
  b.addStatus(b.v, 'radiance', 1);
  b.addStatus(b.v, 'strength', 2);
  assert.equal(b.v.statuses.strength, undefined, '光芒：无法获得力量');
  // paralyze / petrify
  const atk = { id: 'audit_atk', name: '审计攻击', damage: 5, times: 1, intent: 'attack' };
  ({ b, e } = mk(15234));
  Object.assign(e, { statuses: { paralyze: 1 }, plans: [atk], move: atk });
  b.v.hp = b.v.maxHp;
  b.enemyPhase();
  assert.equal(b.v.hp, b.v.maxHp, '麻痹：跳过行动');
  assert.equal(e.statuses.paralyze, undefined, '麻痹消耗');
  ({ b, e } = mk(15235));
  Object.assign(e, { statuses: { petrify: 1 }, plans: [atk], move: atk });
  b.v.hp = b.v.maxHp;
  b.enemyPhase();
  assert.equal(b.v.hp, b.v.maxHp, '石化：跳过行动');
  assert.equal(e.statuses.petrify, undefined, '石化消耗');
  // stun
  ({ b, e } = mk(15236));
  const atk2 = { ...atk, id: 'audit_atk2' };
  Object.assign(e, { statuses: { stun: 1 }, plans: [atk, atk2], move: atk });
  let acts = 0;
  b.enemyAct = () => { acts += 1; };
  b.enemyPhase();
  assert.equal(acts, 1, '眩晕：多动敌人只行动1次');
  assert.equal(e.statuses.stun, undefined, '眩晕消耗');
  // weathering
  ({ b, e } = mk(15237));
  e.hp = 100;
  e.statuses = { poison: 3, weathering: 1 };
  b.tickPoison(e);
  assert.equal(e.hp, 94, '风化：炙蚀伤害翻倍（3×2）');
  assert.equal(e.statuses.poison, 2);
  // ally
  {
    const { b: ba } = newBattle(15238, { passives: [], encounter: enc('e1_gorzan_melba') });
    const [a1, a2] = ba.enemies;
    Object.assign(a1, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: { ally: 1 }, plans: [atk], move: atk, tags: ['audit'] });
    Object.assign(a2, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: ['audit'] });
    ba.v.hp = ba.v.maxHp;
    ba.v.block = 0;
    const playerHp = ba.v.hp;
    const allyHp = a2.hp;
    ba.enemyAct(a1);
    assert.equal(ba.v.hp, playerHp, '同战：攻击矛头转向同伴，不打玩家');
    assert.ok(a2.hp < allyHp, '同战：同伴受到伤害');
  }
  // ultimate_ray_charge
  ({ b, e } = mk(15239));
  b.v.statuses = { ultimate_ray_charge: 2 };
  const baseTurns = b.run.tigaTurns;
  b.transform();
  assert.equal(b.tiga.turnsLeft, baseTurns + 2, '光能：每层使奥特曼持续回合 +1');
  assert.equal(b.tiga.statuses.ultimate_ray_charge, undefined, '光能：变身时清除不继承');
});

// ---------- ENEMY-FIRE-POISON-01：敌人火焰招式附加炙蚀（条目级 target:opponent） ----------

test('敌人火焰招式：statuses 条目 target:opponent 的炙蚀给玩家，move 级 target:self 的自增益仍归敌人', () => {
  const setup = (seed, encId, enemyId, moveId) => {
    const { b } = newBattle(seed, { passives: [], encounter: enc(encId) });
    const e = b.enemies.find((x) => x.tid === enemyId);
    assert.ok(e, `${enemyId} in ${encId}`);
    for (const other of b.enemies) if (other !== e) { other.alive = false; other.hp = 0; }
    const move = db.enemies.get(enemyId).moves.find((m) => m.id === moveId);
    assert.ok(move, `${enemyId}.${moveId}`);
    Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {} });
    b.v.hp = b.v.maxHp;
    b.v.block = 0;
    b.v.statuses = {};
    e.plans = [move];
    e.move = move;
    return { b, e, move };
  };

  // 哥尔赞·熔岩射线：move 级 target=self 保留 firepower 自增益，同时新条目 poison2 给玩家
  {
    const { b, e, move } = setup(15301, 'e1_gorzan', 'gorzan', 'lava');
    assert.ok(
      move.statuses.some((s) => s.status === 'poison' && s.amount === 2 && s.target === 'opponent'),
      'data: 熔岩射线有 target:opponent 的炙蚀2'
    );
    b.enemyPhase();
    assert.equal(b.v.statuses.poison, 2, '玩家获得2层炙蚀');
    assert.equal(e.statuses.poison, undefined, '敌人没有误吃自己的炙蚀');
    assert.equal(e.statuses.firepower, 1, '原 move 级 self 的炮火仍给敌人自己');
    const text = b.moveText(e, move);
    assert.ok(text.includes('炙蚀 +2'), 'moveText 显示新炙蚀 +2');
    assert.ok(text.includes('炮火 +1'), 'moveText 仍显示自增益炮火');
    assert.ok(b.intentText(e).includes('炙蚀 +2'), '意图预览使用 moveText 也显示炙蚀 +2');
  }
  // 凯里尔·火焰弹：同样的混合条目
  {
    const { b, e, move } = setup(15302, 'e1_kyriel', 'kyriel', 'flame');
    assert.ok(move.statuses.some((s) => s.status === 'poison' && s.amount === 2 && s.target === 'opponent'));
    b.enemyPhase();
    assert.equal(b.v.statuses.poison, 2, '凯里尔火焰弹给玩家炙蚀2');
    assert.equal(e.statuses.poison, undefined);
    assert.equal(e.statuses.firepower, 1, '凯里尔自身获得炮火1');
  }
  // 凯里尔火焰狱（kyriel_flame.hell）：只有新条目，无 firepower 自增益
  {
    const { b, e, move } = setup(15303, 'e2_flame', 'kyriel_flame', 'hell');
    assert.ok(move.statuses.some((s) => s.status === 'poison' && s.amount === 2 && s.target === 'opponent'));
    b.enemyPhase();
    assert.equal(b.v.statuses.poison, 2, '炎狱只有玩家获得炙蚀2');
    assert.equal(e.statuses.poison, undefined, '炎狱不给自己挂毒');
    assert.equal(e.statuses.firepower, undefined, '炎狱没有 firepower 自增益');
  }
  // 杰顿·一兆度火球：旧 m.status/m.amount 格式，poison 提到5
  {
    const { b, e, move } = setup(15304, 's1_boss', 'zetton', 'fireball');
    assert.equal(move.status, 'poison');
    assert.equal(move.amount, 5);
    b.enemyPhase();
    assert.equal(b.v.statuses.poison, 5, '杰顿火球给玩家炙蚀5');
    assert.equal(e.statuses.poison, undefined, '旧格式也按非 self 给玩家');
  }
  // 非火焰招式（火箭炮）：不附炙蚀；move 级 self 的 firepower 仍给敌人
  {
    const { b, e, move } = setup(15305, 's2_elite', 'king_joe', 'rocket');
    assert.equal(
      (move.statuses || []).some((s) => s.status === 'poison'),
      false,
      'data: 火箭炮没有炙蚀条目'
    );
    b.enemyPhase();
    assert.equal(b.v.statuses.poison, undefined, '非火焰的火箭炮不附毒');
    assert.equal(e.statuses.firepower, 1, '火箭炮原自增益 firepower1 仍给敌人');
  }
});

test('希波利特胶囊：真实 hipporit.capsule 命中给玩家石化1（无 chance 必中），玩家下回合被石化无法出牌', () => {
  const { b } = newBattle(15310, { passives: [], encounter: enc('s4_elite') });
  const e = b.enemies.find((x) => x.tid === 'hipporit');
  assert.ok(e, 's4_elite 中有 hipporit');
  for (const other of b.enemies) if (other !== e) { other.alive = false; other.hp = 0; }
  const capsule = db.enemies.get('hipporit').moves.find((m) => m.id === 'capsule');
  assert.ok(capsule, 'hipporit.capsule 已入库');
  assert.equal(capsule.name, '希波利特胶囊');
  assert.equal(capsule.intent, 'attack_debuff');
  assert.equal(capsule.damage, 10);
  if (capsule.status) {
    assert.equal(capsule.status, 'petrify');
    assert.equal(capsule.amount, 1);
  } else {
    const pet = (capsule.statuses || []).find((s) => s.status === 'petrify');
    assert.ok(pet, 'capsule 带 petrify 状态');
    assert.equal(pet.amount, 1);
    assert.equal(pet.chance, undefined, '石化无 chance=必中');
  }
  assert.equal(capsule.chance, undefined, 'capsule 自身无 chance（不掷骰）');
  Object.assign(e, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {} });
  b.v.hp = b.v.maxHp;
  b.v.block = 0;
  b.v.statuses = {};
  b.enemyCritChance = () => 0; // 固定不暴击，验证 capsule 基础伤害10
  e.plans = [capsule];
  e.move = capsule;
  const hp0 = b.v.hp;
  b.enemyAct(e);
  assert.equal(b.v.statuses.petrify, 1, 'capsule 命中后玩家获得 petrify1（无 chance，必中）');
  assert.equal(hp0 - b.v.hp, 10, 'capsule 同时造成 10 点伤害');

  // 下一玩家回合：石化消耗；能量为0；连0费牌也不能打（真正跳过行动）
  b.v.energy = 99;
  b.piles.hand = [{ uid: 'probe0', id: 'boost', mode: 'vehicle' }]; // boost 0费
  b.beginPlayerTurn();
  assert.equal(b.v.statuses.petrify, undefined, '石化 1 层在玩家回合开始消耗');
  assert.equal(b.v.energy, 0, '石化后玩家能量为0');
  assert.equal(b.actionSkipped, true, '石化标记本回合无法行动');
  assert.equal(b.canPlay(0).ok, false, '即使0费牌也不能使用：真正跳过行动');
  assert.ok(b.fx.some((f) => f.kind === 'skip' && f.target === b.v.uid && f.status === 'petrify'));
  // 下一回合重置后可正常行动
  b.beginPlayerTurn();
  assert.equal(b.actionSkipped, false, '下回合控制标记解除');
  assert.ok(b.v.energy > 0, '下回合能量恢复');
});

test('杰克奥特曼：标准牌组、奥特手镯与三张武器卡', () => {
  const cfg = db.config.jack;
  assert.equal(cfg.name, '杰克奥特曼');
  assert.equal(ultraByName(db, '杰克奥特曼'), cfg);
  assert.deepEqual(cfg.decks.jack, [
    'j_specium',
    'j_specium',
    'j_psycho',
    'j_psycho',
    'j_meteor_kick',
    'j_meteor_kick',
    'j_chop',
    'j_chop',
    'j_ultra_eye',
    'j_ultra_eye',
    'j_shinerama_ray',
    'j_bracelet',
  ]);
  for (const id of ['j_specium', 'j_shinerama_ray', 'j_psycho', 'j_meteor_kick', 'j_chop', 'j_ultra_eye', 'j_bracelet', 'j_spark_flash', 'j_spear', 'j_shield']) {
    assert.ok(db.cards.has(id), `缺少杰克卡 ${id}`);
  }
  const shinerama = cardView(db, { id: 'j_shinerama_ray' });
  const specium = cardView(db, { id: 'j_specium' });
  assert.equal(specium.cost, 1);
  assert.equal(specium.effects[0].amount, 13);
  assert.equal(shinerama.cost, 2);
  assert.equal(shinerama.effects[0].amount, 30);
  assert.ok(shinerama.effects[0].amount / shinerama.cost > specium.effects[0].amount / specium.cost, '每费伤害高于斯派修姆');
  const eye = cardView(db, { id: 'j_ultra_eye' });
  assert.equal(eye.cost, 1);
  assert.equal(eye.effects[0].status, 'keen_sight');
  assert.equal(eye.effects[0].amount, 2);
  assert.equal(cardView(db, { id: 'j_spark_flash' }).effects[0].amount, 13);
  assert.equal(cardView(db, { id: 'j_spear' }).effects[0].amount, 17);
  assert.equal(cardView(db, { id: 'j_shield' }).effects[0].amount, 17);

  const { run, b } = newBattle(901, { protagonist: 'go_hideki' });
  assert.equal(run.ultra.name, '杰克奥特曼');
  b.transform();
  assert.equal(b.tiga.form, 'jack');
  b.tiga.turnsLeft = 4;
  b.tiga.energy = 3;
  b.piles.hand = [{ uid: 'jtest', id: 'j_bracelet', mode: 'tiga' }];
  const foe = b.aliveEnemies()[0];
  const res = b.playCard(0, foe.uid);
  assert.equal(res.ok, true);
  assert.equal(b.tiga.turnsLeft, 2, '奥特手镯消耗 2 持续回合');
  assert.equal(b.tiga.statuses.strength, 6);
  assert.equal(b.tiga.statuses.energy, 6);
  assert.equal(b.tiga.statuses.firepower, 6);
  assert.equal(b.tiga.energy, 3, '奥特手镯本身不消耗能量');
  assert.ok(b.piles.exhaust.some((c) => c.id === 'j_bracelet'), '奥特手镯打出后消耗');
  for (const id of ['j_spark_flash', 'j_spear', 'j_shield']) {
    assert.ok(b.piles.tigaDraw.some((c) => c.id === id), `${id} 加入本场牌库`);
  }

  // 奥特念力：指定一名敌人，失衡 2 回合并抽 1 张牌
  const { b: pb } = newBattle(902, { protagonist: 'go_hideki' });
  pb.transform();
  pb.tiga.turnsLeft = 4;
  pb.tiga.energy = 5;
  pb.piles.hand = [{ uid: 'ptest', id: 'j_psycho', mode: 'tiga' }];
  pb.piles.tigaDraw = [{ uid: 'ptdraw', id: 'j_chop', mode: 'tiga' }];
  pb.piles.tigaDiscard = [];
  const pe = pb.aliveEnemies()[0];
  assert.equal(pb.playCard(0, pe.uid).ok, true);
  assert.equal(pe.statuses.imbalance, 2);
  assert.equal(pe.statuses.stun, 1);
  assert.equal(pb.piles.hand.length, 1, '抽 1 张牌');

  // 奥特之眼：1 费获得 2 层锐视
  const { b: eb } = newBattle(903, { protagonist: 'go_hideki' });
  eb.transform();
  eb.tiga.turnsLeft = 4;
  eb.tiga.energy = 3;
  eb.piles.hand = [{ uid: 'etest', id: 'j_ultra_eye', mode: 'tiga' }];
  assert.equal(eb.playCard(0).ok, true);
  assert.equal(eb.tiga.statuses.keen_sight, 2);
  assert.equal(eb.tiga.energy, 2, '奥特之眼消耗 1 点能量');
});

test('乡秀树：六条羁绊招募事件齐全并可进入事件池', () => {
  const expected = ['sakata_akiko', 'sakata_ken', 'sakata_jiro', 'kishida', 'ibuki', 'ueno'];
  const events = db.eventList.filter((e) => e.protagonist === 'go_hideki');
  assert.deepEqual(events.map((e) => e.bond), expected);
  for (const ev of events) {
    assert.equal(ev.act, 0);
    assert.ok(
      ev.options.some((o) => (o.effects || []).some((e) => e.type === 'add_bond' && e.bond === ev.bond)),
      `${ev.id} 应有获得羁绊选项`
    );
  }
  const run = new Run(db, 1, { protagonist: 'go_hideki', bonds: [], mechId: 'mat_jiro', passives: [] });
  const pool = run.eventPool().filter((e) => e.protagonist === 'go_hideki').map((e) => e.bond);
  assert.deepEqual(pool, expected);
});

test('所有已设计羁绊都有对应的招募事件', () => {
  const ids = db.eventList.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length, '事件 id 不能重复');
  for (const bond of db.bondList) {
    const event = db.eventList.find((e) => e.bond === bond.id);
    assert.ok(event, `羁绊 ${bond.id} 缺少招募事件`);
    assert.equal(event.protagonist, bond.protagonist || 'daigo', `${bond.id} 的事件主角应与羁绊一致`);
    assert.ok(
      event.options.some((o) => (o.effects || []).some((e) => e.type === 'add_bond' && e.bond === bond.id)),
      `${event.id} 应有获得 ${bond.id} 的选项`
    );
  }
});

test('艾斯奥特曼：5 回合 / 1.6 倍耐久、奥特之孔与两条追击', () => {
  const { run, b } = newBattle(1101, {
    protagonist: 'hokuto_minami',
    mechId: 'tac_fighter',
    passives: [],
  });
  assert.equal(run.ultra.name, '艾斯奥特曼');
  assert.equal(run.tigaTurns, 5, '艾斯初始持续 5 回合');
  assert.equal(run.tigaMaxHp, Math.floor(run.vehicleMaxHp * 1.6), '艾斯耐久为机体 1.6 倍');

  b.transform();
  assert.equal(b.tiga.turnsLeft, 5);
  const max0 = b.tiga.maxHp;
  b.tiga.hp = 100;
  b.tiga.energy = 3;
  b.piles.hand = [{ uid: 'ace-hole', id: 'ace_ultra_hole', mode: 'tiga' }];
  assert.equal(b.playCard(0).ok, true);
  const gain = Math.floor(max0 * 0.2);
  assert.equal(b.tiga.maxHp, max0 + gain);
  assert.equal(b.tiga.hp, 100 + gain);
  assert.equal(b.tiga.turnsLeft, 4, '奥特之孔消耗 1 持续回合');
  assert.equal(b.tiga.statuses.ultimate_ray_charge, 1, '奥特之孔获得光能');
  assert.ok(b.piles.exhaust.some((c) => c.id === 'ace_ultra_hole'));

  const foe = b.aliveEnemies()[0];
  Object.assign(foe, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: [] });
  b.tiga.energy = 5;
  b.piles.hand = [{ uid: 'ace-met', id: 'ace_metallium', mode: 'tiga' }];
  let hp0 = foe.hp;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(hp0 - foe.hp, 67, '梅塔利姆 22；破甲后宇宙五重光 6×5 吃 1.5 倍 = 45');
  assert.equal(b.tiga.statuses.ultimate_ray_charge, undefined, '宇宙五重光消耗光能');

  // 没有光能时不追击
  foe.hp = 1000;
  foe.block = 0;
  foe.statuses = {};
  b.tiga.energy = 5;
  b.piles.hand = [{ uid: 'ace-met2', id: 'ace_metallium', mode: 'tiga' }];
  hp0 = foe.hp;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(hp0 - foe.hp, 22, '没有光能时只造成梅塔利姆本体 22');

  // 奥特断头刀：有装甲破损时追击究极断头刀
  foe.hp = 1000;
  foe.block = 0;
  foe.statuses = {};
  b.tiga.energy = 5;
  b.piles.hand = [{ uid: 'ace-ug1', id: 'ace_ultra_guillotine', mode: 'tiga' }];
  hp0 = foe.hp;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(hp0 - foe.hp, 28, '没有装甲破损不追击');
  foe.statuses = { vulnerable: 1 };
  b.tiga.energy = 5;
  b.piles.hand = [{ uid: 'ace-ug2', id: 'ace_ultra_guillotine', mode: 'tiga' }];
  hp0 = foe.hp;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(hp0 - foe.hp, 84, '奥特断头刀 28×1.5 + 究极断头刀 14×2×1.5');
});

test('艾斯：垂直断头刀施加装甲破损后，奥特断头刀可追击究极断头刀', () => {
  const { b } = newBattle(1102, {
    protagonist: 'hokuto_minami',
    mechId: 'tac_fighter',
    passives: [],
  });
  b.transform();
  const foe = b.aliveEnemies()[0];
  Object.assign(foe, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: [] });

  b.tiga.energy = 5;
  b.tiga.statuses = {};
  b.piles.hand = [{ uid: 'ace-v', id: 'ace_vertical_guillotine', mode: 'tiga' }];
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.statuses.vulnerable, 1, '垂直断头刀施加装甲破损');

  b.tiga.energy = 5;
  b.piles.hand = [{ uid: 'ace-u', id: 'ace_ultra_guillotine', mode: 'tiga' }];
  const hp0 = foe.hp;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(hp0 - foe.hp, 84, '奥特断头刀与究极断头刀均吃装甲破损增伤');
  assert.equal(b.followupUsedThisBattle.has('ace_supreme_guillotine'), true);
});

test('艾斯：装甲破损目标被奥特断头刀击倒时仍追击，转火存活敌人', () => {
  const { b } = newBattle(1103, {
    protagonist: 'hokuto_minami',
    mechId: 'tac_fighter',
    passives: [],
    encounter: enc('e1_gorzan_melba'),
  });
  b.transform();
  const [target, other] = b.aliveEnemies();
  assert.ok(target && other);
  Object.assign(target, { hp: 20, maxHp: 1000, def: 0, block: 0, statuses: { vulnerable: 1 }, tags: [] });
  Object.assign(other, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: [] });
  b.tiga.energy = 5;
  b.tiga.statuses = {};
  b.piles.hand = [{ uid: 'ace-u-kill', id: 'ace_ultra_guillotine', mode: 'tiga' }];
  const hpOther = other.hp;
  assert.equal(b.playCard(0, target.uid).ok, true);
  assert.equal(target.alive, false);
  assert.equal(hpOther - other.hp, 28, '究极断头刀转火另一名存活敌人');
  assert.equal(b.followupUsedThisBattle.has('ace_supreme_guillotine'), true);
});

test('泰罗奥特曼：4 回合 / 2.1 倍耐久、奥特炸弹与宇宙奇迹光线', () => {
  const cfg = db.config.taro;
  assert.equal(cfg.name, '泰罗奥特曼');
  assert.equal(cfg.hpMultiplier, 2.1);
  assert.equal(cfg.baseTurns, 4);
  assert.equal(ultraByName(db, '泰罗奥特曼'), cfg);
  assert.deepEqual(cfg.decks.taro, [
    'taro_swallow_kick', 'taro_swallow_kick',
    'taro_strium_beam',
    'taro_ultra_bomb',
    'taro_atomic_punch',
    'taro_tornado',
    'taro_punch', 'taro_punch', 'taro_punch',
    'taro_chop', 'taro_chop',
  ]);

  const { run, b } = newBattle(1201, {
    protagonist: 'higashi_kotaro',
    mechId: 'zat_andromeda',
    passives: [],
  });
  assert.equal(run.ultra.name, '泰罗奥特曼');
  assert.equal(run.tigaTurns, 4);
  assert.equal(run.tigaMaxHp, Math.floor(run.vehicleMaxHp * 2.1));

  b.transform();
  assert.equal(b.tiga.turnsLeft, 4);
  const foe = b.aliveEnemies()[0];
  Object.assign(foe, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: [] });
  const maxHp = b.tiga.maxHp;
  b.tiga.hp = 100;
  b.tiga.energy = 3;
  b.piles.hand = [{ uid: 'taro-bomb', id: 'taro_ultra_bomb', mode: 'tiga' }];
  assert.equal(b.playCard(0).ok, true);
  assert.equal(foe.hp, 965, '奥特炸弹对全体造成 35 物理伤害');
  assert.equal(b.tiga.hp, 100 - Math.floor(maxHp * 0.15), '失去 15% 最大耐久');

  // 不满足四兄弟条件：斯特利姆光线不追击
  b.run.fourBrothersPassive3 = false;
  foe.hp = 1000;
  foe.statuses = {};
  b.tiga.energy = 5;
  b.tiga.statuses = {};
  b.piles.hand = [{ uid: 'taro-strium-1', id: 'taro_strium_beam', mode: 'tiga' }];
  let hp0 = foe.hp;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(hp0 - foe.hp, 22, '条件不满足时只造成本体 22');

  // 满足条件：追击宇宙奇迹光线（斯特利姆获得爆发后，全体 25 光线翻倍）
  b.run.fourBrothersPassive3 = true;
  foe.hp = 1000;
  foe.statuses = {};
  b.tiga.energy = 5;
  b.tiga.statuses = {};
  b.piles.hand = [{ uid: 'taro-strium-2', id: 'taro_strium_beam', mode: 'tiga' }];
  hp0 = foe.hp;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(hp0 - foe.hp, 72, '22 + 宇宙奇迹光线 25×2');

  const restored = Run.fromJSON(db, JSON.parse(JSON.stringify(run.toJSON())));
  assert.equal(restored.fourBrothersPassive3, true, '四兄弟条件随 Run 存档往返');

  const meta = emptyMeta();
  for (const id of ['hayata', 'dan_moroboshi', 'go_hideki', 'hokuto_minami']) {
    const p = db.config.protagonists.find((x) => x.id === id);
    meta.protagonists[id] = { unlocked: true, owned: [...p.mechs], passives: p.passives.slice(0, 3) };
  }
  assert.equal(fourBrothersPassive3Ready(meta, db), true);
  meta.protagonists.hokuto_minami.passives = meta.protagonists.hokuto_minami.passives.slice(0, 2);
  assert.equal(fourBrothersPassive3Ready(meta, db), false, '少一条被动不满足');
});

test('雷欧奥特曼：2 回合 / 1.8 倍耐久、手刀无视防御与雷欧兄弟光线', () => {
  const cfg = db.config.leo;
  assert.equal(cfg.name, '雷欧奥特曼');
  assert.equal(cfg.hpMultiplier, 1.8);
  assert.equal(cfg.baseTurns, 2);
  assert.equal(ultraByName(db, '雷欧奥特曼'), cfg);
  assert.deepEqual(cfg.decks.leo, [
    'leo_flying_kick', 'leo_flying_kick',
    'leo_spin_kick', 'leo_spin_kick',
    'leo_nunchaku', 'leo_nunchaku',
    'leo_chop', 'leo_chop',
    'leo_windmill',
    'leo_flash',
    'leo_energy_ball', 'leo_energy_ball',
  ]);

  const { run, b } = newBattle(1301, {
    protagonist: 'ohtori_gen',
    mechId: 'mac_f106',
    passives: [],
    bonds: ['ohtori_astra'],
  });
  run.bondAbilities.push('ohtori_astra');
  assert.equal(run.ultra.name, '雷欧奥特曼');
  assert.equal(run.tigaTurns, 2);
  assert.equal(run.tigaMaxHp, Math.floor(run.vehicleMaxHp * 1.8));

  b.transform();
  assert.equal(b.tiga.turnsLeft, 2);
  b.hitChance = () => 1;
  b.critChanceOf = () => 0;
  b.enemyCritChance = () => 0;
  const foe = b.aliveEnemies()[0];
  Object.assign(foe, { hp: 1000, maxHp: 1000, def: 10, block: 0, statuses: {}, tags: [] });

  // 手刀切割无视防御：先拿掉阿斯特拉进阶，避免额外 8 点羁绊伤害干扰
  const advBonds = run.bondAbilities;
  run.bondAbilities = [];
  b.rng.next = () => 0.99;
  b.tiga.statuses = {};
  b.tiga.energy = 5;
  b.piles.hand = [{ uid: 'leo-chop', id: 'leo_chop', mode: 'tiga' }];
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 989, '10 防御下仍造成完整 11 点，无视防御生效');
  // 雷欧飞踢无视护盾：护盾不吸收伤害也不被消耗
  Object.assign(foe, { hp: 1000, def: 0, block: 30, statuses: {} });
  b.tiga.statuses = {};
  b.tiga.energy = 5;
  b.piles.hand = [{ uid: 'leo-kick', id: 'leo_flying_kick', mode: 'tiga' }];
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 978, '无视 30 点护盾，22 点全部打本体');
  assert.equal(foe.block, 30, '被无视的护盾不消耗');
  run.bondAbilities = advBonds;

  // 阿斯特拉进阶触发时，20% 几率追击雷欧兄弟光线
  Object.assign(foe, { hp: 1000, def: 0, block: 0, statuses: {} });
  b.tiga.statuses = {};
  b.tiga.energy = 5;
  b.piles.hand = [{ uid: 'leo-ball', id: 'leo_energy_ball', mode: 'tiga' }];
  b.rng.next = () => 0;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 950, '能量光球 12 + 阿斯特拉 8 + 雷欧兄弟光线 30');

  // 下一次阿斯特拉触发时同样可以再次追击（不是每场一次）
  b.beginPlayerTurn();
  Object.assign(foe, { hp: 1000, def: 0, block: 0, statuses: {} });
  b.tiga.statuses = {};
  b.tiga.energy = 5;
  b.piles.hand = [{ uid: 'leo-ball-2', id: 'leo_energy_ball', mode: 'tiga' }];
  b.rng.next = () => 0;
  assert.equal(b.playCard(0, foe.uid).ok, true);
  assert.equal(foe.hp, 950, '下一次触发再次追击');

  // 未命中 20% 时不追击
  const { run: run2, b: b2 } = newBattle(1302, {
    protagonist: 'ohtori_gen',
    mechId: 'mac_f106',
    passives: [],
    bonds: ['ohtori_astra'],
  });
  run2.bondAbilities.push('ohtori_astra');
  b2.transform();
  b2.hitChance = () => 1;
  b2.critChanceOf = () => 0;
  b2.enemyCritChance = () => 0;
  const foe2 = b2.aliveEnemies()[0];
  Object.assign(foe2, { hp: 1000, maxHp: 1000, def: 0, block: 0, statuses: {}, tags: [] });
  b2.tiga.statuses = {};
  b2.tiga.energy = 5;
  b2.piles.hand = [{ uid: 'leo-ball-3', id: 'leo_energy_ball', mode: 'tiga' }];
  b2.rng.next = () => 0.5;
  assert.equal(b2.playCard(0, foe2.uid).ok, true);
  assert.equal(foe2.hp, 980, '只触发能量光球 12 + 阿斯特拉 8，不触发兄弟光线');
});

test('爆发：持续期间能量上限 -1，回能同步减少，结束后恢复（机体 / 奥特曼 / 形态加成）', () => {
  // 机体：基础 3 能量；爆发期间上限 2，回合开始按 2 回能；爆发结束恢复 3。
  const { b } = newBattle(1401);
  assert.equal(b.v.energyMax, 3);
  b.v.energy = 0;
  b.addStatus(b.v, 'burst', 1);
  assert.equal(b.v.energyMax, 2, '机体爆发期间能量上限 -1');
  b.beginPlayerTurn();
  assert.equal(b.v.energy, 2, '回合开始按降低后的上限回能');
  assert.equal(b.v.statuses.burst, 1, '爆发在回合开始仍生效');
  b.v.energy = 0;
  b.decayStatuses(b.v);
  assert.equal(b.v.statuses.burst, undefined);
  assert.equal(b.v.energyMax, 3, '爆发结束后立即恢复上限');
  b.beginPlayerTurn();
  assert.equal(b.v.energy, 3, '下一回合按原上限回能');

  // 多层爆发只表示持续回合，不叠乘能量上限惩罚。
  const multi = newBattle(1402).b;
  multi.addStatus(multi.v, 'burst', 2);
  assert.equal(multi.v.statuses.burst, 2);
  assert.equal(multi.v.energyMax, 2, '多层爆发仍只 -1');
  multi.decayStatuses(multi.v);
  assert.equal(multi.v.energyMax, 2, '仍有一层爆发时保持 -1');
  multi.decayStatuses(multi.v);
  assert.equal(multi.v.energyMax, 3, '最后一层结束后恢复');

  // 直接清除爆发（净化 / 状态被删）也立刻恢复，派生值不依赖衰减时机。
  const cleansed = newBattle(1403).b;
  cleansed.addStatus(cleansed.v, 'burst', 1);
  assert.equal(cleansed.v.energyMax, 2);
  delete cleansed.v.statuses.burst;
  assert.equal(cleansed.v.energyMax, 3);

  // 奥特曼阶段：变身（继承爆发）与普通回能一致。
  const t = newBattle(1404);
  t.b.transform();
  assert.equal(t.b.tiga.energyMax, 3);
  t.b.addStatus(t.b.tiga, 'burst', 1);
  assert.equal(t.b.tiga.energyMax, 2, '奥特曼阶段爆发期间同样 -1');
  t.b.tiga.energy = 0;
  t.b.beginPlayerTurn();
  assert.equal(t.b.tiga.energy, 2, '奥特曼回合开始也按降低后的上限回能');
  t.b.tiga.energy = 0;
  t.b.decayStatuses(t.b.tiga);
  t.b.beginPlayerTurn();
  assert.equal(t.b.tiga.energyMax, 3);
  assert.equal(t.b.tiga.energy, 3, '奥特曼阶段爆发结束后恢复原上限');

  // 形态能量上限加成仍然生效，只在此基础上 -1（斯特利姆 3 + 1 = 4）。
  const g = newBattle(1405, { protagonist: 'ginga_sho', passives: ['toward_our_dream'] }).b;
  g.transform();
  assert.equal(g.tiga.energyMax, 4);
  g.addStatus(g.tiga, 'burst', 1);
  assert.equal(g.tiga.energyMax, 3, '形态加成 +1 后仍按爆发 -1');
  g.addStatus(g.tiga, 'burst', 1);
  assert.equal(g.tiga.energyMax, 3, '叠加持续回合不重复扣上限');
});
