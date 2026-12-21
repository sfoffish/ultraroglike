// 春野武藏（高斯奥特曼）形态 / 切换 / 追击 / 直接击败 / 卡欧斯②与数据契约测试。
// 运行：node --test tests/cosmos-forms.test.mjs（沙箱内可直接 node tests/cosmos-forms.test.mjs）
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDatabase, cardView, needsTarget, ultraFor, ultraList, ultraByName, FORM_NAME, FORM_COLOR } from '../js/core/data.js';
import { ultraLightCandidates } from '../js/core/meta.js';
import { Rng } from '../js/core/rng.js';
import { Battle } from '../js/core/battle.js';
import { Run } from '../js/core/run.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts']) raw[name] = read(name);
const db = buildDatabase(raw);
const enc = (id) => db.encounters.find((e) => e.id === id);
const BOND_IDS = ['musashi_hiura', 'musashi_kazeki', 'musashi_doihara', 'musashi_morimoto', 'musashi_fujiwara', 'musashi_chaos'];

function makeBattle(seed = 1, opts = {}) {
  const run = new Run(db, seed, {
    protagonist: 'haruno_musashi',
    mechId: opts.mechId || 'falcon1',
    bonds: opts.bonds ? [...opts.bonds] : [],
    passives: opts.passives ? [...opts.passives] : [],
  });
  for (const id of opts.abilities || []) run.bondAbilities.push(id);
  if (opts.setup) opts.setup(run);
  const b = new Battle({ run, encounter: opts.encounter || enc('e1_gorzan'), db, rng: new Rng(seed * 7 + 1) });
  b.start();
  b.critChanceOf = () => 0;
  b.takeFx();
  return { run, b };
}

function toTiga(b) {
  b.transform();
  b.takeFx();
  return b;
}

let uidCounter = 0;
function cardInstance(id) {
  return { uid: `cosmos_test_${id}_${++uidCounter}`, id, mode: 'tiga' };
}

function playTigaCard(b, id, targetUid) {
  b.piles.hand = [cardInstance(id)];
  b.tiga.energy = 99;
  const result = b.playCard(0, targetUid);
  assert.equal(result.ok, true, `应能打出 ${id}：${result.reason || ''}`);
  return result;
}

function prepFoe(e, { maxHp = 1000, hp, pct, statuses = {}, block = 0, def = 0 } = {}) {
  const h = hp != null ? hp : Math.floor((maxHp * pct) / 100);
  Object.assign(e, { maxHp, hp: h, def, block, statuses: { ...statuses }, alive: h > 0, tags: [] });
  return e;
}

function customEncounter(ids, kind = 'normal') {
  return { id: `cosmos_test_${kind}_${ids.join('_')}`, name: '高斯测试遭遇', kind, enemies: ids };
}

// =====================================================================
// A. 数据契约
// =====================================================================

test('高斯数据契约：模板 / 形态图 / 四套牌组 / 新卡 / 启用接线', () => {
  assert.equal(db.warnings.length, 0, db.warnings.join('\n'));
  const cfg = db.config.cosmos;
  assert.ok(cfg, 'config.cosmos 已入库');
  assert.equal(cfg.name, '高斯奥特曼');
  assert.equal(cfg.hpMultiplier, 2);
  assert.equal(cfg.baseTurns, 4);
  assert.equal(cfg.baseCrit, 20);
  assert.equal(cfg.energy, 3);
  assert.equal(cfg.handSize, 3);
  assert.equal(cfg.startForm, 'luna');
  assert.equal(cfg.switchRamp, undefined, '两张普通切换卡都固定 2 费，不配 switchRamp');
  assert.deepEqual(cfg.switchGraph, { luna: ['corona'], corona: ['eclipse'], eclipse: ['future'], future: [] });

  const forms = ['luna', 'corona', 'eclipse', 'future'];
  assert.deepEqual(Object.keys(cfg.forms).sort(), [...forms].sort());
  assert.deepEqual(Object.keys(cfg.decks).sort(), [...forms].sort());
  for (const f of forms) {
    assert.equal(cfg.forms[f].name, FORM_NAME[f], `${f} FORM_NAME 同步`);
    assert.equal(cfg.forms[f].art, 'assets/art/ultra_cosmos.png');
    assert.ok(fs.existsSync(path.join(root, cfg.forms[f].art)), `${f} 立绘存在`);
    assert.ok(cfg.forms[f].color && cfg.forms[f].color === FORM_COLOR[f], `${f} FORM_COLOR 同步`);
    assert.equal(cfg.decks[f].length, 9, `${f} 牌组 9 张`);
    assert.ok(cfg.decks[f].every((id) => db.cards.has(id)), `${f} 牌组卡牌都存在`);
  }
  assert.equal(cfg.forms.eclipse.turnCost, 2, '日蚀型每回合自然消耗 2');
  for (const f of ['luna', 'corona', 'future']) assert.notEqual(cfg.forms[f].turnCost, 2, `${f} 不受日蚀惩罚`);
  assert.equal(cfg.forms.future.turnCost ?? 1, 1);

  // 查找链 / 可解锁接线
  assert.ok(ultraList(db).includes(cfg));
  assert.equal(ultraList(db).at(-1), cfg, '追加在 ultraList 末尾，旧模板顺序不变');
  assert.equal(ultraByName(db, '高斯奥特曼'), cfg);
  assert.equal(ultraFor(db, 'haruno_musashi'), cfg);
  const p = db.config.protagonists.find((x) => x.id === 'haruno_musashi');
  assert.equal(p.ultra, 'cosmos');
  assert.equal(p.locked, false);
  assert.equal(p.enabled, false, 'enabled 维持 false，不抢默认首位');
  assert.equal(p.lockNote, undefined);
  assert.equal(p.unlockCost, 600);
  assert.deepEqual(p.passives, ['cosmos_truth', 'love_is', 'gentle_power', 'fly_with_you', 'believe']);
  assert.deepEqual(p.mechs, [], 'mechs 仍为空（本轮未造机体线）');
  assert.ok(ultraLightCandidates(db).some((x) => x.id === 'haruno_musashi'), '开放后可进奥特之光池');
  const run = new Run(db, 999, { protagonist: 'haruno_musashi', passives: [], bonds: [] });
  assert.equal(run.ultra, cfg);
  assert.equal(run.tigaName, '高斯奥特曼');
  assert.equal(run.tigaTurns, 4);

  // 形态切换 / 追击卡
  const formCorona = db.cards.get('cosmos_form_corona');
  const formEclipse = db.cards.get('cosmos_form_eclipse');
  const formFuture = db.cards.get('cosmos_form_future');
  assert.equal(formCorona.cost, 2);
  assert.equal(formCorona.exhaust, true);
  assert.deepEqual(formCorona.effects, [{ type: 'switch_form', form: 'corona' }]);
  assert.equal(formCorona.followup, undefined);
  assert.equal(formEclipse.cost, 2);
  assert.equal(formEclipse.exhaust, true);
  assert.deepEqual(formEclipse.effects, [{ type: 'switch_form', form: 'eclipse' }]);
  assert.equal(formEclipse.followup.card, 'cosmos_form_future');
  assert.deepEqual(formEclipse.followup.require, { advancedBond: 'musashi_fujiwara', form: 'eclipse' });
  assert.equal(formFuture.cost, 0);
  assert.equal(formFuture.hidden, true);
  assert.equal(formFuture.unplayable, true);
  assert.equal(formFuture.form, 'future');
  assert.deepEqual(formFuture.effects, [{ type: 'switch_form', form: 'future' }]);

  // 牌组拓扑：只在前一形态放下一形态切换卡；未来只有未来重击，没有克兹缪姆和任何切换卡
  for (const f of forms) assert.ok(!cfg.decks[f].includes('cosmos_form_future'), '未来切换卡不进任何牌组');
  const switchIds = ['cosmos_form_corona', 'cosmos_form_eclipse', 'cosmos_form_future'];
  assert.deepEqual(cfg.decks.luna.filter((id) => switchIds.includes(id)), ['cosmos_form_corona']);
  assert.deepEqual(cfg.decks.corona.filter((id) => switchIds.includes(id)), ['cosmos_form_eclipse']);
  assert.deepEqual(cfg.decks.eclipse.filter((id) => switchIds.includes(id)), []);
  assert.deepEqual(cfg.decks.future.filter((id) => switchIds.includes(id)), []);
  assert.ok(cfg.decks.luna.includes('cosmos_moonlight_wave'));
  assert.ok(cfg.decks.eclipse.includes('cosmos_kuzumiu_ray'));
  assert.ok(cfg.decks.future.includes('cosmos_future_smash'));
  assert.ok(!cfg.decks.future.includes('cosmos_kuzumiu_ray'), '未来牌组不放克兹缪姆');
  assert.ok(!cfg.decks.eclipse.includes('cosmos_future_smash'));
  assert.ok(!(cfg.extraCards || []).includes('cosmos_form_future'));

  // 满月光波
  const moon = db.cards.get('cosmos_moonlight_wave');
  assert.equal(moon.name, '满月光波');
  assert.equal(moon.cost, 3);
  assert.equal(moon.damageType, undefined);
  assert.equal(moon.effects.length, 1, '满月光波没有伤害效果');
  assert.equal(moon.effects[0].type, 'execute_low_hp');
  assert.equal(moon.effects[0].thresholdPct, 40);
  assert.equal(moon.effects[0].scope, 'single');
  assert.equal(moon.effects[0].excludeBoss, true);
  assert.equal(moon.effects[0].requireStatus, null);
  assert.deepEqual(moon.effects[0].advancedOverride, {
    bond: 'musashi_chaos',
    scope: 'all',
    excludeBoss: false,
    requireStatus: null,
    text: '直接击败场上所有耐久低于 40% 的敌人（包含关底Boss，不要求同战）。',
  });

  // 克兹缪姆光线
  const kuz = db.cards.get('cosmos_kuzumiu_ray');
  assert.equal(kuz.name, '克兹缪姆光线');
  assert.equal(kuz.cost, 3);
  assert.equal(kuz.damageType, 'light');
  assert.equal(kuz.form, 'eclipse');
  assert.equal(kuz.effects.length, 2);
  assert.deepEqual(kuz.effects[0], { type: 'damage', amount: 30 });
  assert.equal(kuz.effects[1].type, 'execute_low_hp');
  assert.equal(kuz.effects[1].thresholdPct, 40);
  assert.equal(kuz.effects[1].scope, 'all');
  assert.equal(kuz.effects[1].excludeBoss, true);
  assert.equal(kuz.effects[1].requireStatus, 'ally');
  assert.equal(kuz.effects[1].advancedOverride.bond, 'musashi_chaos');
  assert.equal(kuz.effects[1].advancedOverride.requireStatus, null);
  assert.equal(kuz.effects[1].advancedOverride.excludeBoss, true, '卡欧斯②克兹缪姆仍保护关底 Boss');

  // 未来重击：独立卡，绝不复用克兹缪姆的 id / 名称 / 标记 / 进阶替代
  const smash = db.cards.get('cosmos_future_smash');
  assert.ok(smash);
  assert.equal(smash.name, '未来重击');
  assert.notEqual(smash.id, kuz.id);
  assert.notEqual(smash.name, kuz.name);
  assert.equal(smash.form, 'future');
  assert.equal(smash.cost, 3);
  assert.equal(smash.damageType, 'light');
  assert.equal(smash.followup, undefined);
  assert.equal(smash.effects.length, 2);
  assert.deepEqual(smash.effects[0], { type: 'damage', amount: 36 });
  assert.equal(smash.effects[1].type, 'execute_low_hp');
  assert.equal(smash.effects[1].thresholdPct, 45);
  assert.equal(smash.effects[1].scope, 'all');
  assert.equal(smash.effects[1].excludeBoss, true);
  assert.equal(smash.effects[1].requireStatus, 'ally');
  assert.ok(smash.effects.every((e) => e.advancedOverride === undefined), '未来重击不接受卡欧斯② advancedOverride');
  assert.ok(!/kuzumiu/i.test(smash.id));
  assert.ok(!(smash.tags || []).includes('kuzumiu'));

  // 效果注册 / 目标提示
  assert.equal(needsTarget(moon.effects), true);
  assert.equal(needsTarget(kuz.effects), true);
  assert.equal(needsTarget(smash.effects), true);
  assert.equal(needsTarget([{ type: 'execute_low_hp', scope: 'all' }]), false);
  const moonView = cardView(db, { id: 'cosmos_moonlight_wave', mode: 'tiga' });
  assert.equal(moonView.target, true);
  assert.match(moonView.text, /40%/);
  const smashView = cardView(db, { id: 'cosmos_future_smash', mode: 'tiga' });
  assert.equal(smashView.name, '未来重击');
  assert.match(smashView.text, /45%/);
});

test('高斯六条羁绊数据与六条招募事件', () => {
  assert.equal(db.bondList.length, 108, '102 → 108');
  const mine = db.bondList.filter((b) => b.protagonist === 'haruno_musashi');
  assert.deepEqual(mine.map((b) => b.id).sort(), [...BOND_IDS].sort());
  for (const id of BOND_IDS) {
    const b = db.bonds.get(id);
    assert.ok(b, `缺少羁绊 ${id}`);
    assert.deepEqual(
      Object.keys(b).sort(),
      ['id', 'name', 'glyph', 'role', 'desc', 'trigger', 'effects', 'abilityEffects', 'abilityName', 'abilityDesc', 'protagonist'].sort(),
      `${id} 字段集合`
    );
    assert.equal(b.trigger, 'passive');
    assert.deepEqual(b.effects, []);
    assert.deepEqual(b.abilityEffects, []);
    assert.ok(b.name.includes('·'));
    assert.ok(b.glyph && b.role && b.desc && b.abilityName && b.abilityDesc, `${id} 文案齐全`);
    assert.equal(b.protagonist, 'haruno_musashi');
  }
  assert.equal(db.bonds.get('musashi_chaos').abilityName, '我不想再战斗了');
  assert.equal(db.bonds.get('musashi_fujiwara').abilityName, '怎么样？很甜哦');
  assert.ok(db.bonds.get('musashi_fujiwara').desc.includes('迟缓'), '保留用户原文「迟缓」，引擎 key 仍是 stall');
  assert.ok(!db.bonds.get('musashi_fujiwara').desc.includes('weak'));

  const evByBond = new Map(db.eventList.filter((e) => e.protagonist === 'haruno_musashi').map((e) => [e.bond, e]));
  assert.equal(evByBond.size, 6, '六条专属招募事件');
  for (const id of BOND_IDS) {
    const ev = evByBond.get(id);
    assert.ok(ev, `${id} 的招募事件存在`);
    assert.equal(ev.act, 0);
    assert.ok(ev.options.some((o) => (o.effects || []).some((e) => e.type === 'add_bond' && e.bond === id)));
  }
  assert.equal(new Set(db.eventList.map((e) => e.id)).size, db.eventList.length, '事件 id 唯一');

  const run = new Run(db, 1, { protagonist: 'haruno_musashi', passives: [], bonds: [] });
  assert.deepEqual(run.bondPool.map((b) => b.id).sort(), [...BOND_IDS].sort());
  assert.equal(run.maxBonds, 6);
  assert.deepEqual(
    run.eventPool().filter((e) => e.protagonist === 'haruno_musashi').map((e) => e.bond).sort(),
    [...BOND_IDS].sort()
  );
  assert.equal(run.addBond('musashi_fujiwara'), true);
  run.budget = 200;
  assert.ok(run.unlockBondAbility('musashi_fujiwara'));
  assert.ok(run.bondAbilities.includes('musashi_fujiwara'));
  assert.equal(run.budget, 0);
});

// =====================================================================
// B. 形态、切换与追击
// =====================================================================

test('高斯变身：luna / 4 回合 / 2 倍耐久 / 3 能量 / 3 手牌；同 Run 下一场回到 luna', () => {
  const { run, b } = makeBattle(101);
  assert.equal(run.ultra, db.config.cosmos);
  toTiga(b);
  assert.equal(b.phase, 'tiga');
  assert.equal(b.ultraCfg, db.config.cosmos);
  assert.equal(b.tiga.form, 'luna');
  assert.equal(b.tiga.turnsLeft, 4);
  assert.equal(b.tiga.turnsMax, 4);
  assert.equal(b.tiga.roundNo, 1);
  assert.equal(b.tiga.maxHp, run.tigaMaxHp);
  assert.equal(b.tiga.maxHp, Math.floor(run.vehicleMaxHp * 2));
  assert.equal(b.tiga.energyMax, 3);
  assert.equal(b.tiga.energy, 3);
  assert.equal(b.piles.hand.length, 3);
  assert.equal(b.piles.hand.length + b.piles.tigaDraw.length, 9);
  assert.ok(b.piles.hand.every((c) => db.config.cosmos.decks.luna.includes(c.id)));
  assert.ok(b.log.some((l) => l.includes('高斯奥特曼第 1 回合')));

  const b2 = new Battle({ run, encounter: enc('e1_gorzan'), db, rng: new Rng(4242) });
  b2.start();
  b2.critChanceOf = () => 0;
  b2.transform();
  assert.equal(b2.tiga.form, 'luna', '形态不跨战斗保留');
});

test('单向形态图：luna→corona→eclipse→future，每张切换卡 2 费 / exhaust / 继承状态 / 不可逆', () => {
  const { b } = makeBattle(201);
  const cfg = db.config.cosmos;
  toTiga(b);
  assert.equal(b.canSwitchTo('corona'), true);
  assert.equal(b.canSwitchTo('eclipse'), false, '不能跳级');
  assert.equal(b.canSwitchTo('future'), false);
  assert.equal(b.canSwitchTo('luna'), false);
  assert.equal(b.switchForm('eclipse'), false, 'switchForm 也受图约束');
  assert.equal(b.tiga.form, 'luna');

  b.tiga.energy = 10;
  b.tiga.hp = Math.floor(b.tiga.maxHp * 0.6);
  b.tiga.block = 7;
  b.tiga.statuses = { strength: 2, vulnerable: 1 };
  b.tiga.turnsLeft = 3;
  b.tiga.turnsMax = 4;
  const hp0 = b.tiga.hp;
  const maxHp0 = b.tiga.maxHp;
  b.piles.hand = [cardInstance('cosmos_form_corona')];
  const s1 = b.piles.hand[0];
  b.takeFx();
  const res1 = b.playCard(0);
  assert.equal(res1.ok, true);
  assert.equal(b.tiga.form, 'corona');
  assert.equal(b.tiga.energy, 8, '切换卡 2 费');
  assert.equal(b.switchCount, 1);
  assert.equal(b.tiga.hp, hp0, '切换不改耐久');
  assert.equal(b.tiga.maxHp, maxHp0);
  assert.equal(b.tiga.block, 7, '切换不清护盾');
  assert.deepEqual(b.tiga.statuses, { strength: 2, vulnerable: 1 }, '切换不减状态 / 不回能量');
  assert.equal(b.tiga.turnsLeft, 3, '切换不立即扣回合');
  assert.equal(b.tiga.turnsMax, 4);
  assert.equal(b.tiga.roundNo, 1, '切换不改日志回合号');
  assert.ok(b.piles.exhaust.some((c) => c.uid === s1.uid), '切换卡进 exhaust');
  assert.ok(!b.piles.tigaDiscard.some((c) => c.uid === s1.uid));
  assert.equal(b.piles.hand.length, 3);
  assert.ok(b.piles.hand.every((c) => cfg.decks.corona.includes(c.id)), '手牌来自日冕牌组');
  assert.equal(b.piles.hand.length + b.piles.tigaDraw.length + b.piles.tigaDiscard.length, 9);
  assert.ok(!b.piles.hand.some((c) => c.id === 'cosmos_form_corona'));

  // 日冕：可去日蚀，不可回月神，也不能用洗回旧切换卡的方式倒退
  assert.equal(b.canSwitchTo('luna'), false);
  assert.equal(b.canSwitchTo('eclipse'), true);
  assert.equal(b.canSwitchTo('future'), false);
  assert.equal(b.switchForm('luna'), false);
  b.tiga.energy = 10;
  b.piles.hand = [{ uid: 'old-corona-switch', id: 'cosmos_form_corona', mode: 'tiga' }];
  const oldPlay = b.canPlay(0);
  assert.equal(oldPlay.ok, false);
  assert.match(oldPlay.reason, /锁定/);

  b.piles.hand = [cardInstance('cosmos_form_eclipse')];
  const s2 = b.piles.hand[0];
  const res2 = b.playCard(0);
  assert.equal(res2.ok, true);
  assert.equal(b.tiga.form, 'eclipse');
  assert.equal(b.tiga.energy, 8, '第二张切换卡仍是 2 费（没有 switchRamp）');
  assert.equal(b.switchCount, 2);
  assert.ok(b.piles.exhaust.some((c) => c.uid === s2.uid));
  assert.ok(b.piles.exhaust.some((c) => c.uid === s1.uid));
  assert.equal(b.tiga.turnsLeft, 3, '切换本身不扣持续回合');

  assert.equal(b.canSwitchTo('corona'), false);
  assert.equal(b.canSwitchTo('luna'), false);
  assert.equal(b.canSwitchTo('future'), true);
  assert.equal(b.switchForm('corona'), false);
  assert.equal(b.switchForm('luna'), false);
  // 只有日蚀→未来一条出边；未来是终点
  assert.equal(b.switchForm('future'), true);
  assert.equal(b.tiga.form, 'future');
  for (const f of ['luna', 'corona', 'eclipse', 'future']) assert.equal(b.canSwitchTo(f), false);
  assert.equal(b.switchForm('eclipse'), false);
  assert.equal(b.switchForm('luna'), false);
  assert.deepEqual(cfg.switchGraph.future, []);
  // 未来切换卡本身 unplayable：强行塞进手牌也不能通过 canPlay
  b.tiga.energy = 10;
  b.piles.hand = [cardInstance('cosmos_form_future')];
  const hiddenPlay = b.canPlay(0);
  assert.equal(hiddenPlay.ok, false);
  assert.match(hiddenPlay.reason, /无法使用/);

  // 下一场仍从 luna 开始，切换计数在 beginPlayerTurn 重置
  const b2 = new Battle({ run: b.run, encounter: enc('e1_gorzan'), db, rng: new Rng(333) });
  b2.start();
  b2.critChanceOf = () => 0;
  b2.transform();
  assert.equal(b2.tiga.form, 'luna');
  assert.equal(b2.switchCount, 0);
});

test('advancedBond 追击：必须同时有 musashi_fujiwara 普通羁绊与进阶；未来只能由日蚀切换卡自动进入', () => {
  // 只有普通羁绊：不追
  {
    const { b } = makeBattle(301, { bonds: ['musashi_fujiwara'] });
    toTiga(b);
    b.tiga.form = 'corona';
    b.tiga.energy = 10;
    b.tiga.turnsLeft = 4;
    b.piles.hand = [cardInstance('cosmos_form_eclipse')];
    b.takeFx();
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.tiga.form, 'eclipse', '没有进阶不追未来');
    assert.equal(b.followupUsedThisBattle.size, 0, '不占追击次数');
    assert.equal(b.tiga.energy, 8);
    assert.equal(b.tiga.turnsLeft, 4);
  }
  // 只有进阶能力、没有普通羁绊（异常状态）：也不追
  {
    const { b } = makeBattle(302, { abilities: ['musashi_fujiwara'] });
    toTiga(b);
    b.tiga.form = 'corona';
    b.tiga.energy = 10;
    b.piles.hand = [cardInstance('cosmos_form_eclipse')];
    b.takeFx();
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.tiga.form, 'eclipse', '只 hasAbility 不追未来');
    assert.equal(b.followupUsedThisBattle.size, 0);
  }
  // 两者齐：自动追击未来
  {
    const { run, b } = makeBattle(303, { bonds: ['musashi_fujiwara'], abilities: ['musashi_fujiwara'] });
    toTiga(b);
    b.tiga.form = 'corona';
    b.tiga.energy = 10;
    b.tiga.turnsLeft = 4;
    b.piles.hand = [cardInstance('cosmos_form_eclipse')];
    b.takeFx();
    assert.equal(b.playCard(0).ok, true);
    assert.equal(b.tiga.form, 'future');
    assert.equal(b.tiga.energy, 8, '追击不耗能量，只扣切换卡 2 费');
    assert.equal(b.tiga.turnsLeft, 4, '追击不立刻扣回合');
    assert.ok(b.followupUsedThisBattle.has('cosmos_form_future'));
    assert.equal(b.followupUsedThisBattle.size, 1);
    assert.equal(b.piles.hand.length, 3);
    assert.ok(b.piles.hand.every((c) => run.ultra.decks.future.includes(c.id)), '手牌立即换成未来牌组');
    assert.ok(!b.piles.hand.some((c) => c.id === 'cosmos_kuzumiu_ray'));
    assert.equal(b.piles.hand.length + b.piles.tigaDraw.length + b.piles.tigaDiscard.length, 9);
    assert.ok(b.piles.exhaust.some((c) => c.id === 'cosmos_form_eclipse'));

    // 每场一次：即使把形态改回日蚀、再满足条件也不会再触发（followupUsedThisBattle 门控）
    b.tiga.form = 'eclipse';
    b.resolveFollowup(b.viewCard({ id: 'cosmos_form_eclipse', mode: 'tiga' }), null);
    assert.equal(b.tiga.form, 'eclipse', '同场第二次不追');
    assert.equal(b.followupUsedThisBattle.size, 1);

    // transform / switchForm 不清 Set（这里 transform 重置到 luna，但 Set 保留）
    b.transform();
    assert.equal(b.followupUsedThisBattle.has('cosmos_form_future'), true, 'transform 不清追击记录');

    // 下一场重新开始，同一条件可以再追一次
    const { b: b2 } = makeBattle(304, { bonds: ['musashi_fujiwara'], abilities: ['musashi_fujiwara'] });
    toTiga(b2);
    assert.equal(b2.followupUsedThisBattle.size, 0, '新一场 Set 清空');
    b2.tiga.form = 'corona';
    b2.tiga.energy = 10;
    b2.piles.hand = [cardInstance('cosmos_form_eclipse')];
    b2.takeFx();
    assert.equal(b2.playCard(0).ok, true);
    assert.equal(b2.tiga.form, 'future', '新一场仍可追击');
  }
});

test('switchForm 不能绕过 advancedBond：无 future 直接 switch 的路径被图 / 牌组约束', () => {
  const { b } = makeBattle(305);
  toTiga(b);
  // 日蚀在图上可以进入 future（追击走的就是 switchForm），但月神 / 日冕不能直接跳
  assert.equal(b.switchForm('future'), false);
  b.tiga.form = 'corona';
  assert.equal(b.switchForm('future'), false);
  b.tiga.form = 'eclipse';
  assert.equal(b.canSwitchTo('future'), true);
  assert.equal(b.switchForm('future'), true);
  assert.equal(b.tiga.form, 'future');
});

// =====================================================================
// C. 日蚀每回合 -2 / 未来 -1 / cosmos_truth 适配 / 定点减回合不动
// =====================================================================

test('日蚀每回合自然消耗 2，月神 / 日冕 / 未来都是 1；自然减到 0 判负', () => {
  for (const [form, expected] of [['luna', 3], ['corona', 3], ['eclipse', 2], ['future', 3]]) {
    const { b } = makeBattle(310, {});
    toTiga(b);
    b.tiga.form = form;
    b.tiga.turnsLeft = 4;
    b.enemyPhase = () => {};
    b.takeFx();
    b.endTurn();
    assert.equal(b.tiga.turnsLeft, expected, `${form} 结束回合后剩余回合`);
    const fx = b.takeFx();
    if (form === 'eclipse') assert.ok(fx.some((f) => f.kind === 'turn' && f.amount === -2), '日蚀显示 -2');
    else assert.ok(!fx.some((f) => f.kind === 'turn' && f.amount === -2), `${form} 不扣 2`);
    assert.equal(b.tiga.turnsMax, 4, 'turnsMax 不被 turnCost 改写');
  }

  const { b } = makeBattle(311, {});
  toTiga(b);
  b.tiga.form = 'eclipse';
  b.tiga.turnsLeft = 4;
  b.enemyPhase = () => {};
  b.endTurn();
  assert.equal(b.tiga.turnsLeft, 2);
  b.takeFx();
  b.endTurn();
  assert.equal(b.tiga.turnsLeft, 0);
  assert.equal(b.phase, 'lost');
  const fx = b.takeFx();
  assert.ok(fx.some((f) => f.kind === 'defeat' && f.reason === 'time'));
});

test('cosmos_truth 在日蚀 turnsLeft<=2 时也触发；耐久门槛 / 回合数不变', () => {
  const { b } = makeBattle(320, { passives: ['cosmos_truth'] });
  toTiga(b);
  b.tiga.form = 'eclipse';
  b.tiga.hp = b.tiga.maxHp;
  b.tiga.turnsLeft = 2;
  const maxHp = b.tiga.maxHp;
  b.beginPlayerTurn();
  assert.equal(b.tiga.turnsLeft, 5, '2 + 3 回合');
  assert.equal(b.tiga.hp, maxHp - Math.max(1, Math.floor(maxHp * 0.35)));

  const { b: low } = makeBattle(321, { passives: ['cosmos_truth'] });
  toTiga(low);
  low.tiga.form = 'eclipse';
  low.tiga.turnsLeft = 2;
  low.tiga.hp = Math.floor(low.tiga.maxHp * 0.35);
  const hp0 = low.tiga.hp;
  low.beginPlayerTurn();
  assert.equal(low.tiga.turnsLeft, 2, '耐久不超过 35% 不换');
  assert.equal(low.tiga.hp, hp0);

  const { b: luna } = makeBattle(322, { passives: ['cosmos_truth'] });
  toTiga(luna);
  luna.tiga.turnsLeft = 1;
  luna.tiga.hp = luna.tiga.maxHp;
  luna.beginPlayerTurn();
  assert.equal(luna.tiga.turnsLeft, 4, '月神最后一回合仍是老的 1+3');
});

test('自然消耗的日志回合号逐回合 +1；定点 lose_turn 仍只减 1', () => {
  const { b } = makeBattle(330, {});
  toTiga(b);
  b.tiga.form = 'eclipse';
  b.tiga.turnsLeft = 10;
  b.enemyPhase = () => {};
  b.endTurn();
  assert.equal(b.tiga.turnsLeft, 8);
  assert.equal(b.tiga.roundNo, 2);
  assert.ok(b.log.some((l) => l.includes('第 2 回合') && l.includes('剩余 8')), '日志不因 -2 跳号');

  const { b: b2 } = makeBattle(331, {});
  toTiga(b2);
  b2.tiga.form = 'eclipse';
  b2.tiga.turnsLeft = 4;
  b2.applyEffects({ name: '测试卡', effects: [{ type: 'lose_turn', amount: 1 }], damageType: 'light' }, null);
  assert.equal(b2.tiga.turnsLeft, 3, 'lose_turn 1 仍只减 1，不会因日蚀翻倍');
});

test('同回合 日冕→日蚀→未来（追击）回合末只扣 1；上回合进入日蚀当回合扣 2', () => {
  const { b } = makeBattle(340, { bonds: ['musashi_fujiwara'], abilities: ['musashi_fujiwara'] });
  toTiga(b);
  b.tiga.form = 'corona';
  b.tiga.turnsLeft = 4;
  b.tiga.energy = 10;
  b.piles.hand = [cardInstance('cosmos_form_eclipse')];
  b.enemyPhase = () => {};
  b.takeFx();
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.tiga.form, 'future');
  assert.equal(b.tiga.turnsLeft, 4);
  b.endTurn();
  assert.equal(b.tiga.turnsLeft, 3, '未来形态回合末只扣 1');

  // 没有藤原进阶：停在日蚀，当回合结束扣 2
  const { b: e } = makeBattle(341, {});
  toTiga(e);
  e.tiga.form = 'corona';
  e.tiga.turnsLeft = 4;
  e.tiga.energy = 10;
  e.piles.hand = [cardInstance('cosmos_form_eclipse')];
  e.enemyPhase = () => {};
  e.takeFx();
  assert.equal(e.playCard(0).ok, true);
  assert.equal(e.tiga.form, 'eclipse');
  assert.equal(e.tiga.turnsLeft, 4);
  e.endTurn();
  assert.equal(e.tiga.turnsLeft, 2, '日蚀当回合结束就 -2');
});

test('胜利优先：日蚀 turnsLeft=2 用克兹缪姆直接击败最后一个敌人后 won 且不再扣回合 / 判负', () => {
  const { b } = makeBattle(350, {});
  toTiga(b);
  b.tiga.form = 'eclipse';
  b.tiga.turnsLeft = 2;
  const e = prepFoe(b.enemies[0], { hp: 420, statuses: { ally: 1 } });
  b.tiga.energy = 10;
  b.piles.hand = [cardInstance('cosmos_kuzumiu_ray')];
  b.takeFx();
  assert.equal(b.playCard(0, e.uid).ok, true);
  assert.equal(e.alive, false);
  assert.equal(b.phase, 'won');
  assert.equal(b.tiga.turnsLeft, 2, '击杀后不触发生命倒计时扣减');
  b.endTurn();
  assert.equal(b.phase, 'won');
  assert.equal(b.tiga.turnsLeft, 2);
});

// =====================================================================
// D. execute_low_hp 基础 / 卡欧斯②
// =====================================================================

test('满月光波基础：严格 <40% 单体处决，不造成伤害、不走护盾 / 防御，非目标不受伤', () => {
  {
    const { b } = makeBattle(401, {});
    toTiga(b);
    b.tiga.form = 'luna';
    const e = prepFoe(b.enemies[0], { hp: 390, block: 100, statuses: { stun: 1 } });
    b.takeFx();
    playTigaCard(b, 'cosmos_moonlight_wave', e.uid);
    assert.equal(e.alive, false);
    assert.equal(e.hp, 0);
    assert.equal(e.block, 100, '护盾不被消耗（没走 dealDamage）');
    const fx = b.takeFx();
    assert.ok(fx.some((f) => f.kind === 'execute' && f.target === e.uid));
    assert.ok(fx.some((f) => f.kind === 'death' && f.target === e.uid));
    assert.ok(!fx.some((f) => f.kind === 'damage'), '不产生 damage fx');
    assert.equal(b.phase, 'won');
    assert.equal(b.defeatEnemyDirectly(e, 'x'), false, '已死目标不会二次触发击败钩子');
  }
  {
    const { b } = makeBattle(402, {});
    toTiga(b);
    b.tiga.form = 'luna';
    const e = prepFoe(b.enemies[0], { hp: 400 });
    playTigaCard(b, 'cosmos_moonlight_wave', e.uid);
    assert.equal(e.alive, true, '40% 整不处决（严格小于）');
    assert.equal(e.hp, 400);
  }
  {
    const { b } = makeBattle(403, { encounter: customEncounter(['gorzan', 'gorzan']) });
    toTiga(b);
    b.tiga.form = 'luna';
    const [e1, e2] = b.enemies;
    prepFoe(e1, { hp: 390 });
    prepFoe(e2, { hp: 390 });
    playTigaCard(b, 'cosmos_moonlight_wave', e1.uid);
    assert.equal(e1.alive, false);
    assert.equal(e2.alive, true, '基础档只打传入的单体目标');
    assert.equal(e2.hp, 390, '非目标不受伤');
  }
});

test('非关底Boss门：月神基础对 boss/final 遭遇、boss 模板与精英 boss 都不处决', () => {
  const cases = [
    ['e3_final', 4031],
    ['e1_boss', 4032],
    ['f1_elite', 4033],
  ];
  for (const [id, seed] of cases) {
    const { b } = makeBattle(seed, { encounter: enc(id) });
    toTiga(b);
    b.tiga.form = 'luna';
    const e = prepFoe(b.enemies[0], { hp: 390 });
    playTigaCard(b, 'cosmos_moonlight_wave', e.uid);
    assert.equal(e.alive, true, `${id} 的 Boss 受保护`);
    assert.equal(e.hp, 390);
    assert.notEqual(b.phase, 'won');
  }
  // 普通遭遇里 boss:true 的模板同样受保护
  {
    const { b } = makeBattle(4034, { encounter: customEncounter(['boss_gorzan'], 'normal') });
    toTiga(b);
    b.tiga.form = 'luna';
    const e = prepFoe(b.enemies[0], { hp: 390 });
    playTigaCard(b, 'cosmos_moonlight_wave', e.uid);
    assert.equal(e.alive, true, 'boss 模板在普通遭遇也受保护');
  }
  // boss 遭遇里的普通敌人也整场受保护（与 believe 同口径）
  {
    const { b } = makeBattle(4035, { encounter: customEncounter(['gorzan'], 'boss') });
    toTiga(b);
    b.tiga.form = 'luna';
    const e = prepFoe(b.enemies[0], { hp: 390 });
    playTigaCard(b, 'cosmos_moonlight_wave', e.uid);
    assert.equal(e.alive, true, 'kind=boss 的遭遇整场保护');
  }
});

test('卡欧斯②满月光波：同时有 bond+进阶才变全体、包含关底 Boss、不要求同战且文本动态更新', () => {
  // 仅有普通 bond：不替换（仍单体）
  {
    const { b } = makeBattle(410, { bonds: ['musashi_chaos'], encounter: customEncounter(['gorzan', 'gorzan']) });
    toTiga(b);
    b.tiga.form = 'luna';
    const [e1, e2] = b.enemies;
    prepFoe(e1, { hp: 390, statuses: { ally: 1 } });
    prepFoe(e2, { hp: 390, statuses: { ally: 1 } });
    const v = b.viewCard({ id: 'cosmos_moonlight_wave', mode: 'tiga' });
    assert.match(v.text, /一名/, '未解锁进阶仍显示基础文本');
    assert.equal(v.target, true);
    playTigaCard(b, 'cosmos_moonlight_wave', e1.uid);
    assert.equal(e1.alive, false);
    assert.equal(e2.alive, true, '没有进阶不变成全体');
  }
  // 同时有 bond+进阶：e3_final 的关底 Boss 也直接击败
  {
    const { b } = makeBattle(411, {
      bonds: ['musashi_chaos'],
      abilities: ['musashi_chaos'],
      encounter: enc('e3_final'),
    });
    toTiga(b);
    b.tiga.form = 'luna';
    const e = prepFoe(b.enemies[0], { hp: 390, statuses: {} });
    const v = b.viewCard({ id: 'cosmos_moonlight_wave', mode: 'tiga' });
    assert.equal(v.target, false, '全体替代后不再要目标');
    assert.equal(v.text, db.cards.get('cosmos_moonlight_wave').effects[0].advancedOverride.text);
    playTigaCard(b, 'cosmos_moonlight_wave');
    assert.equal(e.alive, false, '卡欧斯②满月光波包含关底 Boss，且不要求同战');
    assert.equal(b.phase, 'won');
  }
  // 全体范围：普通 + boss 模板 + 40% 整都不杀
  {
    const { b } = makeBattle(412, {
      bonds: ['musashi_chaos'],
      abilities: ['musashi_chaos'],
      encounter: customEncounter(['gorzan', 'boss_gorzan', 'gorzan'], 'normal'),
    });
    toTiga(b);
    b.tiga.form = 'luna';
    const [e1, e2, e3] = b.enemies;
    prepFoe(e1, { hp: 390 });
    prepFoe(e2, { hp: 390 });
    prepFoe(e3, { hp: 400 });
    playTigaCard(b, 'cosmos_moonlight_wave');
    assert.equal(e1.alive, false, '普通低血敌人');
    assert.equal(e2.alive, false, 'boss:true 也包含（不排除 Boss）');
    assert.equal(e3.alive, true, '40% 整仍不杀');
    assert.equal(e3.hp, 400);
  }
});

test('克兹缪姆基础：先 30 光线伤害再按当前 HP 全体 <40% 同战非关底处决', () => {
  // 430 → 400（刚好 40%）不杀
  {
    const { b } = makeBattle(420, {});
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = prepFoe(b.enemies[0], { hp: 430, statuses: { ally: 1 } });
    playTigaCard(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.alive, true);
    assert.equal(e.hp, 400, '30 点伤害保留，400 = 40% 不处决');
  }
  // 420 → 390 处决
  {
    const { b } = makeBattle(421, {});
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = prepFoe(b.enemies[0], { hp: 420, statuses: { ally: 1 } });
    b.takeFx();
    playTigaCard(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.alive, false);
    assert.equal(e.hp, 0);
    const fx = b.takeFx();
    assert.ok(fx.some((f) => f.kind === 'damage'));
    assert.ok(fx.some((f) => f.kind === 'execute'));
    assert.equal(b.phase, 'won');
  }
  // 没有 ally 的低血不死；30 伤害照常打到高血目标
  {
    const { b } = makeBattle(422, {});
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = prepFoe(b.enemies[0], { hp: 390, statuses: {} });
    playTigaCard(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.alive, true, '没有同战不处决');
    assert.equal(e.hp, 360, '伤害仍为 30');
  }
  // 其他同战低血目标（不是选中目标）也会被全体处决
  {
    const { b } = makeBattle(423, { encounter: customEncounter(['gorzan', 'gorzan']) });
    toTiga(b);
    b.tiga.form = 'eclipse';
    const [e1, e2] = b.enemies;
    prepFoe(e1, { hp: 800, statuses: {} });
    prepFoe(e2, { hp: 390, statuses: { ally: 1 } });
    playTigaCard(b, 'cosmos_kuzumiu_ray', e1.uid);
    assert.equal(e1.alive, true);
    assert.equal(e1.hp, 770, '主目标吃 30');
    assert.equal(e2.alive, false, '同战低血的非主目标被全体处决');
  }
  // 护盾 / 防御仍参与 30 点光线伤害，但不影响后续直接击败
  {
    const { b } = makeBattle(424, {});
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = prepFoe(b.enemies[0], { hp: 800, block: 20, def: 0 });
    playTigaCard(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.alive, true);
    assert.equal(e.block, 0);
    assert.equal(e.hp, 790, '护盾吸收 20，剩余 10 点打到耐久');
  }
  {
    const { b } = makeBattle(425, {});
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = prepFoe(b.enemies[0], { hp: 800, def: 10 });
    playTigaCard(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.hp, 788, '10 防御：30 × (1 - 0.6) = 12（防御仍参与直伤，未被处决替换）');
  }
});

test('克兹缪姆基础受非关底Boss门；卡欧斯②保留 30 伤害 / 取消同战要求 / 仍保护关底 Boss', () => {
  // 普通遭遇 boss:true 模板：基础档不处决
  {
    const { b } = makeBattle(430, { encounter: customEncounter(['boss_gorzan'], 'normal') });
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = prepFoe(b.enemies[0], { hp: 420, statuses: { ally: 1 } });
    playTigaCard(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.alive, true);
    assert.equal(e.hp, 390, '伤害照常，但 Boss 不受处决');
  }
  // 卡欧斯②：无 ally 也被全体处决，伤害仍 30
  {
    const { b } = makeBattle(431, { bonds: ['musashi_chaos'], abilities: ['musashi_chaos'] });
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = prepFoe(b.enemies[0], { hp: 420, statuses: {} });
    const v = b.viewCard({ id: 'cosmos_kuzumiu_ray', mode: 'tiga' });
    assert.equal(v.target, true, '克兹缪姆仍要选主目标来吃伤害');
    assert.match(v.text, /不要求同战/);
    assert.equal(v.text, db.cards.get('cosmos_kuzumiu_ray').effects[1].advancedOverride.text);
    playTigaCard(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.alive, false, '没有同战也处决');
    assert.equal(b.phase, 'won');
  }
  // 卡欧斯②：430→400 整 40% 不杀（阈值不变）
  {
    const { b } = makeBattle(432, { bonds: ['musashi_chaos'], abilities: ['musashi_chaos'] });
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = prepFoe(b.enemies[0], { hp: 430, statuses: { ally: 1 } });
    playTigaCard(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.alive, true);
    assert.equal(e.hp, 400);
  }
  // 卡欧斯②：关底 Boss 仍受保护
  {
    const { b } = makeBattle(433, {
      bonds: ['musashi_chaos'],
      abilities: ['musashi_chaos'],
      encounter: enc('e3_final'),
    });
    toTiga(b);
    b.tiga.form = 'eclipse';
    const e = prepFoe(b.enemies[0], { hp: 420, statuses: {} });
    playTigaCard(b, 'cosmos_kuzumiu_ray', e.uid);
    assert.equal(e.alive, true, '卡欧斯②克兹缪姆仍不杀关底 Boss');
    assert.equal(e.hp, 390);
  }
  // 卡欧斯②：全体且不要求同战（2 只低血无 ally 都死）
  {
    const { b } = makeBattle(434, {
      bonds: ['musashi_chaos'],
      abilities: ['musashi_chaos'],
      encounter: customEncounter(['gorzan', 'gorzan']),
    });
    toTiga(b);
    b.tiga.form = 'eclipse';
    const [e1, e2] = b.enemies;
    prepFoe(e1, { hp: 390, statuses: {} });
    prepFoe(e2, { hp: 390, statuses: {} });
    playTigaCard(b, 'cosmos_kuzumiu_ray', e1.uid);
    assert.equal(e1.alive, false);
    assert.equal(e2.alive, false, '全体无同战处决');
    assert.equal(b.phase, 'won');
  }
});

test('卡欧斯②需同时有 bond 与进阶；未解锁进阶不改变克兹缪姆的同战条件', () => {
  const { b } = makeBattle(440, { bonds: ['musashi_chaos'] });
  toTiga(b);
  b.tiga.form = 'eclipse';
  const e = prepFoe(b.enemies[0], { hp: 420, statuses: {} });
  const v = b.viewCard({ id: 'cosmos_kuzumiu_ray', mode: 'tiga' });
  assert.match(v.text, /处于同战/);
  playTigaCard(b, 'cosmos_kuzumiu_ray', e.uid);
  assert.equal(e.alive, true, '未解锁进阶仍要求同战');
  assert.equal(e.hp, 390);
});

// =====================================================================
// E. 未来重击
// =====================================================================

test('未来重击：独立卡 / 36 光线 / 45% 严格阈值 / 同战 / 非关底；卡欧斯②不作用于它', () => {
  const chaosOpts = { bonds: ['musashi_chaos'], abilities: ['musashi_chaos'] };
  const baseText = db.cards.get('cosmos_future_smash').text;
  // viewCard 显示的是未来重击，不会变成克兹缪姆 / 被 chaos 改文案
  {
    const { b } = makeBattle(501, chaosOpts);
    toTiga(b);
    b.tiga.form = 'future';
    const v = b.viewCard({ id: 'cosmos_future_smash', mode: 'tiga' });
    assert.equal(v.id, 'cosmos_future_smash');
    assert.equal(v.name, '未来重击');
    assert.equal(v.text, baseText);
    assert.equal(v.target, true);
    assert.equal(v.cost, 3);
    assert.equal(v.damageType, 'light');
    assert.ok(!v.effects.some((e) => e.advancedOverride));
    // 同时持有卡欧斯②也不能改未来重击的 45% 阈值或去同战要求
    const e = prepFoe(b.enemies[0], { hp: 440, statuses: {} });
    playTigaCard(b, 'cosmos_future_smash', e.uid);
    assert.equal(e.alive, true, '无同战不处决（卡欧斯②不取消未来重击的同战条件）');
    assert.equal(e.hp, 404, '36 点光线伤害照常');
  }
  // 45% 严格边界：486 - 36 = 450（45%）活；485 - 36 = 449 死
  {
    const { b } = makeBattle(502, {});
    toTiga(b);
    b.tiga.form = 'future';
    const e = prepFoe(b.enemies[0], { hp: 486, statuses: { ally: 1 } });
    playTigaCard(b, 'cosmos_future_smash', e.uid);
    assert.equal(e.alive, true);
    assert.equal(e.hp, 450);
  }
  {
    const { b } = makeBattle(503, {});
    toTiga(b);
    b.tiga.form = 'future';
    const e = prepFoe(b.enemies[0], { hp: 485, statuses: { ally: 1 } });
    playTigaCard(b, 'cosmos_future_smash', e.uid);
    assert.equal(e.alive, false);
    assert.equal(e.hp, 0);
    assert.equal(b.phase, 'won');
  }
  // 伤害 36（同场景比克兹缪姆 30 高）
  {
    const { b } = makeBattle(504, {});
    toTiga(b);
    b.tiga.form = 'future';
    const e = prepFoe(b.enemies[0], { hp: 800, statuses: {} });
    playTigaCard(b, 'cosmos_future_smash', e.uid);
    assert.equal(e.hp, 764);
  }
  // 关底 Boss 保护：45% 以下且同战也不杀
  {
    const { b } = makeBattle(505, { encounter: enc('e3_final') });
    toTiga(b);
    b.tiga.form = 'future';
    const e = prepFoe(b.enemies[0], { hp: 450, statuses: { ally: 1 } });
    playTigaCard(b, 'cosmos_future_smash', e.uid);
    assert.equal(e.alive, true);
    assert.equal(e.hp, 414);
  }
  // 通用光线加成仍生效（不因为「不享受克兹缪姆专项」就屏蔽通用加成）
  {
    const { b } = makeBattle(506, { passives: ['light'] });
    toTiga(b);
    b.tiga.form = 'future';
    const e = prepFoe(b.enemies[0], { hp: 800, statuses: {} });
    playTigaCard(b, 'cosmos_future_smash', e.uid);
    assert.equal(e.hp, 761, '36 + 3（「光」：光线伤害 +3）');
  }
});

test('未来牌组抽到的卡是未来重击而不是克兹缪姆；未来重击没有切换 / 追击效果', () => {
  const { b } = makeBattle(510, { bonds: ['musashi_fujiwara'], abilities: ['musashi_fujiwara'] });
  toTiga(b);
  b.tiga.form = 'corona';
  b.tiga.energy = 10;
  b.piles.hand = [cardInstance('cosmos_form_eclipse')];
  b.takeFx();
  assert.equal(b.playCard(0).ok, true);
  assert.equal(b.tiga.form, 'future');
  const all = [...b.piles.hand, ...b.piles.tigaDraw, ...b.piles.tigaDiscard];
  assert.equal(all.length, 9);
  assert.ok(all.some((c) => c.id === 'cosmos_future_smash'));
  assert.ok(!all.some((c) => c.id === 'cosmos_kuzumiu_ray'), '未来牌组不含克兹缪姆');
  for (const c of all) {
    const v = b.viewCard(c);
    assert.notEqual(v.id, 'cosmos_kuzumiu_ray');
  }
  const def = db.cards.get('cosmos_future_smash');
  assert.ok(def.effects.every((e) => e.type === 'damage' || e.type === 'execute_low_hp'));
  assert.ok(!def.effects.some((e) => e.type === 'switch_form'));
  assert.equal(def.followup, undefined);
  assert.ok(!def.bondTrigger);
});
