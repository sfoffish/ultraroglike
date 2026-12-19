// ENEMY-FIRE-POISON-01 + HIPPORIT-01-QA · 独立真 Battle 验收
// 运行：node --test tests/enemy-fire-poison-acceptance.mjs
// 只读 data/js；仅写 QA 自有 .tmp 证据。覆盖：
// 全24个火焰伤害招式的数据+实际 enemyPhase；毒伤/自增益分流；火箭炮例外；
// 希波利特胶囊石化与玩家真正跳过行动（机体/Tiga、石化/麻痹、0费牌、下回合恢复）。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDatabase } from '../js/core/data.js';
import { Battle } from '../js/core/battle.js';
import { Run } from '../js/core/run.js';
import { Rng } from '../js/core/rng.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts']) {
  raw[name] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
}
const db = buildDatabase(raw);
const outDir = path.join(root, '.tmp/enemy-fire-qa');
fs.mkdirSync(outDir, { recursive: true });

function newBattle(seed, encounterId, opts = {}) {
  const run = new Run(db, seed, { protagonist: 'daigo', bonds: [], passives: [], mechId: opts.mechId });
  const b = new Battle({
    run, db, rng: new Rng(seed * 13 + 7),
    encounter: db.encounters.find((x) => x.id === encounterId),
  });
  b.start();
  b.critChanceOf = () => 0;
  b.enemyCritChance = () => 0; // 固定普通命中，胶囊基础伤害可确定性断言；暴击路径另由普通规则覆盖
  b.hitChance = () => 1;
  b.rng.next = () => 0.999; // 有意取高值：capsule 无 chance 仍必中；多段miss也不因低随机落空
  return { run, b };
}

function encounterFor(enemyId) {
  const enc = db.encounters.find((x) => (x.enemies || []).some((y) => (typeof y === 'string' ? y : y.id) === enemyId));
  assert.ok(enc, `数据库应有含 ${enemyId} 的遭遇`);
  return enc.id;
}

function setupEnemyMove(seed, enemyId, moveId) {
  const move = db.enemies.get(enemyId).moves.find((m) => m.id === moveId);
  assert.ok(move, `${enemyId}.${moveId} 应存在`);
  const { b } = newBattle(seed, encounterFor(enemyId));
  let e = b.enemies.find((x) => x.tid === enemyId);
  // 若随机遭遇没有指定个体（一般第一条即包含），从数据库模板构造实际敌人对象。
  if (!e) {
    e = b.makeEnemy(db.enemies.get(enemyId), 1);
    b.enemies.push(e);
  }
  for (const other of b.enemies) if (other !== e) { other.alive = false; other.hp = 0; }
  Object.assign(e, {
    hp: 5000, maxHp: 5000, def: 0, block: 0, statuses: {}, alive: true, state: undefined,
    plans: [move], move, freshStatuses: new Set(),
  });
  b.v.hp = b.v.maxHp; b.v.block = 0; b.v.statuses = {}; b.v.freshStatuses = new Set();
  return { b, e, move };
}

const firePattern = /火|焰|炎|熔岩/;
const fireMoves = [];
for (const e of raw.enemies.enemies) {
  for (const m of e.moves || []) {
    // 已确认口径：名字带火/焰/炎/熔岩的伤害招式，但火箭炮不是火焰攻击。
    if ((m.damage || 0) > 0 && firePattern.test(m.name || '') && !/火箭炮/.test(m.name || '')) {
      fireMoves.push({ enemyId: e.id, enemyName: e.name, move: m, key: `${e.id}.${m.id}` });
    }
  }
}
const expectedFireKeys = [
  'gorzan.lava', 'kyriel.flame', 'boss_gorzan.burst', 'kyriel_flame.hell', 'boss_kyriel.hell',
  'enomina.blue_fire', 'himala.flame_finger', 'mons.flame', 'satan_lovemos.flame', 'satan_lovemos.blast',
  'zetton.fireball', 'pandon.twin_flame', 'takkong.flame', 'black_king.flame', 'doragori.flame',
  'vakishim.flame', 'hipporit.flame', 'jumbo_king.flame', 'tyrant.flame', 'birdon.flame',
  'astromons.flame', 'red_giras.flame', 'gymaira.flame', 'alien_emperor.flame',
].sort();

test('DATA 火焰招式恰好24个，23个statuses条目毒2 opponent + 杰顿legacy毒5；无其它招式被误加opponent毒条目', () => {
  assert.equal(fireMoves.length, 24, '火焰伤害招式（排除火箭炮）总数24');
  assert.deepEqual(fireMoves.map((x) => x.key).sort(), expectedFireKeys, '24个火焰招式id集合精确');
  for (const { enemyId, move, key } of fireMoves) {
    const poisonEntries = (move.statuses || []).filter((s) => s.status === 'poison');
    if (key === 'zetton.fireball') {
      assert.equal(move.status, 'poison');
      assert.equal(move.amount, 5, '杰顿一兆度火球legacy poison amount 3→5');
      assert.equal(poisonEntries.length, 0, '杰顿沿用legacy字段，不重建statuses数组');
    } else {
      assert.equal(poisonEntries.length, 1, `${key} 恰有1条poison entry`);
      assert.deepEqual(poisonEntries[0], { status: 'poison', amount: 2, target: 'opponent' }, `${key} poison2 target opponent`);
      assert.equal(move.status, undefined, `${key} 不应有旧legacy status`);
    }
    assert.equal((move.statuses || []).filter((s) => s.status === 'poison' && s.target === 'opponent').length, key === 'zetton.fireball' ? 0 : 1);
  }
  // 全库statuses数组poison条目只出现在这23个火焰招式中，无其它（非火焰/无伤害）被误加。
  const arrayPoisonKeys = [];
  for (const e of raw.enemies.enemies) for (const m of e.moves || []) if ((m.statuses || []).some((s) => s.status === 'poison')) arrayPoisonKeys.push(`${e.id}.${m.id}`);
  assert.deepEqual(arrayPoisonKeys.sort(), expectedFireKeys.filter((k) => k !== 'zetton.fireball'), 'statuses数组炙蚀条目仅在23个新火焰招式中');
  // 同名火焰/岩/无伤边界。
  assert.equal(db.enemies.get('king_joe').moves.find((m) => m.id === 'rocket').name, '火箭炮');
  assert.equal((db.enemies.get('king_joe').moves.find((m) => m.id === 'rocket').statuses || []).some((s) => s.status === 'poison'), false, '火箭炮不加毒');
  const guard = db.enemies.get('satan_lovemos').moves.find((m) => m.id === 'guard');
  assert.equal(guard.name, '炎之壁'); assert.equal(guard.damage || 0, 0, '无伤害炎之壁不算');
  assert.equal((guard.statuses || []).length, 0);
  assert.equal(raw.enemies.enemies.some((e) => ['gakuma', 'red_king'].some((id) => id === e.id && e.moves.some((m) => m.id === 'rock' && (m.statuses || []).some((s) => s.status === 'poison')))), false, '岩石招式不因“岩”字被误加');
});

test('DATA 希波利特改动精确：capsule完整字段、无旧tentacle/触手；flame火焰放射12×2 weight40；doragori.desc精确', () => {
  const hippo = db.enemies.get('hipporit');
  const capsule = hippo.moves.find((m) => m.id === 'capsule');
  assert.deepEqual(capsule, {
    id: 'capsule', name: '希波利特胶囊', intent: 'attack_debuff', damage: 10,
    status: 'petrify', amount: 1, weight: 25,
  }, 'capsule精确对象，无chance字段');
  assert.equal(Object.hasOwn(capsule, 'chance'), false);
  assert.equal(hippo.moves.some((m) => m.id === 'tentacle'), false, '旧tentacle已删');
  assert.equal(hippo.moves.some((m) => m.name === '触手'), false, '无旧触手名招式');
  assert.deepEqual(hippo.moves.find((m) => m.id === 'flame'), {
    id: 'flame', name: '火焰放射', intent: 'attack', damage: 12, times: 2,
    statuses: [{ status: 'poison', amount: 2, target: 'opponent' }], weight: 40,
  });
  assert.equal(hippo.moves.filter((m) => m.id === 'flame').length, 1);
  assert.equal(hippo.moves.find((m) => m.id === 'ray').name, '希波利特光线');
  assert.equal(hippo.moves.find((m) => m.id === 'bind').name, '束缚');
  assert.equal(db.enemies.get('doragori').desc, '宇宙射线与飞蛾结合生成的超兽，被打穿了胸膛也不会死。');
});

test('BATTLE 全24个火焰招式逐个真 enemyPhase：玩家获得正确炙蚀层数，自增益仍归敌人，预览显示炙蚀', () => {
  const matrix = [];
  let i = 0;
  for (const entry of fireMoves) {
    const { enemyId, move, key } = entry;
    const { b, e } = setupEnemyMove(15400 + i++, enemyId, move.id);
    const preview = b.moveText(e, move);
    const expectedPoison = key === 'zetton.fireball' ? 5 : 2;
    assert.ok(preview.includes(`炙蚀 +${expectedPoison}`), `${key} moveText显示炙蚀 +${expectedPoison}: ${preview}`);
    assert.ok(b.intentText(e).includes(`炙蚀 +${expectedPoison}`), `${key} intentText意图预览显示炙蚀`);
    const playerHp0 = b.v.hp, enemyHp0 = e.hp;
    b.enemyPhase();
    assert.equal(b.v.statuses.poison, expectedPoison, `${key}: 玩家获得炙蚀${expectedPoison}`);
    assert.equal(Object.hasOwn(e.statuses, 'poison'), false, `${key}: 敌人不吃自己的炙蚀`);
    for (const s of (move.statuses || [])) {
      if (s.target === 'opponent' || s.status === 'poison') continue;
      assert.equal(e.statuses[s.status], s.amount, `${key}: 原自身条目 ${s.status}+${s.amount} 仍给敌人`);
    }
    // 原move级target:self的legacy firepower也保留（这里全部新火焰自身条目都在statuses数组里）。
    if (!(move.statuses || []).some((s) => s.status === 'poison') && move.status === 'poison') {
      assert.equal(expectedPoison, 5);
    }
    assert.ok(playerHp0 - b.v.hp > 0, `${key}: 造成实际伤害`);
    const row = {
      key, enemyName: entry.enemyName, moveName: move.name, damage: move.damage, times: move.times || 1,
      playerPoison: b.v.statuses.poison, enemyStatuses: { ...e.statuses }, playerHpLost: playerHp0 - b.v.hp, preview,
    };
    matrix.push(row);
  }
  fs.writeFileSync(path.join(outDir, 'fire-matrix.json'), JSON.stringify({ count: matrix.length, rows: matrix }, null, 2));
  assert.equal(matrix.length, 24);
  // 逐项明确核关键样例，避免只靠数据断言。
  const by = Object.fromEntries(matrix.map((x) => [x.key, x]));
  assert.equal(by['gorzan.lava'].playerPoison, 2);
  assert.equal(by['gorzan.lava'].enemyStatuses.firepower, 1);
  assert.equal(by['kyriel.flame'].playerPoison, 2);
  assert.equal(by['kyriel.flame'].enemyStatuses.firepower, 1);
  assert.equal(by['kyriel_flame.hell'].playerPoison, 2);
  assert.equal(by['kyriel_flame.hell'].enemyStatuses.firepower, undefined);
  assert.equal(by['kyriel_flame.hell'].enemyStatuses.poison, undefined);
  assert.equal(by['zetton.fireball'].playerPoison, 5);
  assert.equal(by['jumbo_king.flame'].playerPoison, 2);
  assert.equal(by['jumbo_king.flame'].enemyStatuses.firepower, 2);
  assert.equal(by['satan_lovemos.flame'].times, 2);
  assert.equal(by['satan_lovemos.flame'].playerPoison, 2, '恶魔火焰多段只施毒一次2层');
  assert.equal(by['satan_lovemos.flame'].enemyStatuses.firepower, 1);
  assert.equal(by['pandon.twin_flame'].times, 2);
  assert.equal(by['pandon.twin_flame'].playerPoison, 2, '双头火焰多段只施毒一次2层');
  assert.equal(by['pandon.twin_flame'].enemyStatuses.firepower, 1);
  assert.equal(by['hipporit.flame'].times, 2);
  assert.equal(by['hipporit.flame'].playerPoison, 2);
  assert.equal(by['hipporit.flame'].enemyStatuses.poison, undefined);
  assert.equal(by['doragori.flame'].playerPoison, 2);
  assert.equal(by['doragori.flame'].enemyStatuses.firepower, 1);
});

test('BATTLE 非火焰/负例：火箭炮玩家不毒且自炮火1；炎之壁无伤不毒；岩石炮弹不毒；旧毒雾legacy仍给玩家4', () => {
  // king_joe 火箭炮
  {
    const { b, e, move } = setupEnemyMove(15431, 'king_joe', 'rocket');
    assert.equal(b.moveText(e, move).includes('炙蚀'), false, '火箭炮预览不显示炙蚀');
    b.enemyPhase();
    assert.equal(b.v.statuses.poison, undefined, '火箭炮不会让玩家获得炙蚀');
    assert.equal(e.statuses.firepower, 1, '火箭炮原有自身炮火+1不动');
  }
  // 炎之壁：名字带炎但无伤害，不附毒
  {
    const { b, e } = setupEnemyMove(15432, 'satan_lovemos', 'guard');
    b.enemyPhase();
    assert.equal(b.v.statuses.poison, undefined, '无伤害炎之壁不算火焰攻击，不附毒');
    assert.equal(e.statuses.poison, undefined);
  }
  // 岩石炮弹：仅岩并非熔岩，不加毒；原有自身炮火1仍在
  {
    const { b, e } = setupEnemyMove(15433, 'gakuma', 'rock');
    b.enemyPhase();
    assert.equal(b.v.statuses.poison, undefined, '岩石炮弹不因“岩”字被误加毒');
    assert.equal(e.statuses.firepower, 1);
  }
  // 旧的非火焰毒雾保持原行为（legacy status字段默认给玩家）
  {
    const { b, e } = setupEnemyMove(15434, 'jumbo_king', 'poison');
    b.enemyPhase();
    assert.equal(b.v.statuses.poison, 4, '旧毒雾legacy仍给玩家炙蚀4');
    assert.equal(Object.hasOwn(e.statuses, 'poison'), false);
  }
});

test('BATTLE 玩家中毒于下回合开始结算：真 enemyPhase 给2层 → beginPlayerTurn掉2/to1 → 再下回合掉1/清', () => {
  const { b, e } = setupEnemyMove(15435, 'gorzan', 'lava');
  const hp0 = b.v.hp;
  b.enemyPhase();
  assert.equal(b.v.statuses.poison, 2);
  assert.equal(b.v.hp, hp0 - 8, '先吃熔岩射线8伤害（无暴击/无减伤基准）');
  const hpAfterAttack = b.v.hp;
  b.beginPlayerTurn();
  assert.equal(b.v.hp, hpAfterAttack - 2, '下回合beginPlayerTurn：炙蚀2掉2');
  assert.equal(b.v.statuses.poison, 1, '玩家炙蚀2→1');
  assert.equal(e.statuses.firepower, 1);
  b.beginPlayerTurn();
  assert.equal(b.v.hp, hpAfterAttack - 3, '再下回合炙蚀1掉1');
  assert.equal(Object.hasOwn(b.v.statuses, 'poison'), false, '玩家炙蚀1→消失');
});

test('BATTLE 完整真 endTurn 集成：gorzan.lava 命中当回合后玩家进下回合吃到炙蚀tick（HP-8-2/to1）', () => {
  const { b, e } = setupEnemyMove(15436, 'gorzan', 'lava');
  b.v.hp = b.v.maxHp; b.v.block = 0; b.v.statuses = {};
  b.v.energy = 0; // 无牌无能量也可结束回合；不通过打牌改状态
  b.piles.hand = [];
  const hp0 = b.v.hp;
  b.endTurn();
  assert.equal(b.v.hp, hp0 - 10, 'endTurn: 敌方熔岩射线8 + 下回合开始炙蚀2 = 10');
  assert.equal(b.v.statuses.poison, 1, '进入下一回合后毒2→1');
  assert.equal(e.statuses.firepower, 1, '敌人炮火自增益保留');
  assert.equal(e.statuses.poison, undefined);
});

test('BATTLE 希波利特胶囊：真招10伤害+玩家petrify1必中（无chance高rng也中）；真beginPlayerTurn锁行动含0费牌，结束回合可继续、下回合恢复', () => {
  const { b, e, move } = setupEnemyMove(15440, 'hipporit', 'capsule');
  assert.equal(move.chance, undefined);
  assert.equal(b.rng.next(), 0.999, '当前随机roll故意很高，not chance means still hit');
  // restore .999 consumed by probe call
  b.rng.next = () => 0.999;
  const hp0 = b.v.hp;
  b.enemyPhase();
  assert.equal(hp0 - b.v.hp, 10, '希波利特胶囊造成基础10伤害（本次固定不暴击）');
  assert.equal(b.v.statuses.petrify, 1, '玩家获得石化1层；无chance必中');
  assert.equal(Object.hasOwn(e.statuses, 'petrify'), false, '不会给敌人自己石化');
  // 下一玩家回合被石化：先用大量能量+0费牌证明不是只靠能量/卡费拒绝。
  b.v.energy = 99;
  b.piles.hand = [{ uid: 'qa_zero_boost', id: 'boost', mode: 'vehicle' }];
  assert.equal(db.cards.get('boost').cost, 0);
  b.beginPlayerTurn();
  assert.equal(Object.hasOwn(b.v.statuses, 'petrify'), false, '石化1层在玩家回合开始消耗');
  assert.equal(b.v.energy, 0, '被石化后本回合能量清零');
  assert.equal(b.actionSkipped, true, 'actionSkipped真标记锁定');
  assert.ok(b.fx.some((x) => x.kind === 'skip' && x.target === b.v.uid && x.status === 'petrify'));
  const can = b.canPlay(0);
  assert.equal(can.ok, false, '石化中连0费牌也canPlay拒绝');
  assert.ok(can.reason.includes('本回合被控制'));
  const handBeforeFailedPlay = b.piles.hand.length;
  const played = b.playCard(0);
  assert.equal(played.ok, false, 'playCard也直接拒绝，不只UI灰按钮');
  assert.equal(b.piles.hand.length, handBeforeFailedPlay, '失败出牌不消耗手牌');
  assert.equal(b.piles.hand.some((c) => c.id === 'boost'), true, '原0费牌仍在手');
  assert.equal(b.v.energy, 0);
  // 被控仍可结束回合，进入下回合后恢复；重新放一张0费牌应能正常打出。
  b.enemyAct = () => {}; // 只隔离敌方随机招式伤害，不影响玩家控制/回合重置逻辑
  b.endTurn();
  assert.equal(b.actionSkipped, false, '下回合开始actionSkipped重置');
  assert.ok(b.v.energy > 0, '下回合正常回能');
  b.piles.hand = [{ uid: 'qa_zero_boost_ok', id: 'boost', mode: 'vehicle' }];
  b.v.energy = 0; // 0费牌即使0能量也可打，以证明解除的是控制而非只是回能
  const fine = b.canPlay(0);
  assert.equal(fine.ok, true, '恢复后未受控的0费牌canPlay正常');
  const after = b.playCard(0);
  assert.equal(after.ok, true, '恢复后0费牌真实可打出');
});

test('BATTLE 麻痹同样真锁玩家（机体）；未麻痹/未石化的0费牌正常', () => {
  const { b } = newBattle(15441, 'e1_gorzan');
  b.v.statuses = { paralyze: 1 }; b.v.energy = 99;
  b.piles.hand = [{ uid: 'qa_par_boost', id: 'boost', mode: 'vehicle' }];
  b.beginPlayerTurn();
  assert.equal(Object.hasOwn(b.v.statuses, 'paralyze'), false, '麻痹1层在玩家回合开始消耗');
  assert.equal(b.v.energy, 0, '麻痹后本回合能量0');
  assert.equal(b.actionSkipped, true, '麻痹同样actionSkipped');
  assert.ok(b.fx.some((x) => x.kind === 'skip' && x.target === b.v.uid && x.status === 'paralyze'));
  assert.equal(b.canPlay(0).ok, false, '麻痹中0费牌也拒绝');
  assert.equal(b.playCard(0).ok, false);
  b.enemyAct = () => {};
  b.endTurn();
  assert.equal(b.actionSkipped, false, '麻痹下回合恢复');
  b.piles.hand = [{ uid: 'qa_free_boost', id: 'boost', mode: 'vehicle' }]; b.v.energy = 0;
  assert.equal(b.canPlay(0).ok, true, '没有麻痹/石化时0费牌正常可打');
  assert.equal(b.playCard(0).ok, true);
});

test('BATTLE 控制也覆盖 Tiga 阶段：petrify/paralyze 均锁0费Tiga牌，下回合恢复；无控制正常', () => {
  for (const key of ['petrify', 'paralyze']) {
    const { b } = newBattle(key === 'petrify' ? 15442 : 15443, 'e1_gorzan');
    b.enemyAct = () => {};
    b.transform();
    assert.equal(b.phase, 'tiga');
    b.tiga.turnsLeft = 5; b.tiga.statuses = { [key]: 1 }; b.tiga.energy = 99;
    b.piles.hand = [{ uid: `qa_t_${key}`, id: 'u_three_faces', mode: 'tiga' }];
    assert.equal(db.cards.get('u_three_faces').cost, 0);
    b.beginPlayerTurn();
    assert.equal(Object.hasOwn(b.tiga.statuses, key), false, `Tiga ${key}层在回合开始消耗`);
    assert.equal(b.tiga.energy, 0, `Tiga ${key}后能量0`);
    assert.equal(b.actionSkipped, true, `Tiga ${key} actionSkipped`);
    assert.equal(b.canPlay(0).ok, false, `Tiga ${key} 0费牌也被拒`);
    assert.equal(b.playCard(0).ok, false);
    b.endTurn();
    assert.equal(b.phase, 'tiga');
    assert.equal(b.actionSkipped, false, `Tiga ${key} 下回合恢复`);
    assert.ok(b.tiga.energy > 0);
    b.piles.hand = [{ uid: `qa_t_ok_${key}`, id: 'u_three_faces', mode: 'tiga' }];
    const can = b.canPlay(0);
    assert.equal(can.ok, true, `Tiga ${key}解除后0费牌正常可打: ${can.reason || ''}`);
    // 不在本探针实际切换形态，只证明canPlay放行；正常车辆0费真实打出已在上条验证。
  }
});

test('REGRESSION 敌人石化分支保持：敌人petrify跳过行动并消耗；stun不误设actionSkipped（旧STATUS语义保持）', () => {
  const { b } = newBattle(15444, 'e1_gorzan');
  const e = b.enemies[0];
  const atk = { id: 'qa_petrify_atk', name: 'QA攻击', intent: 'attack', damage: 7, times: 1 };
  Object.assign(e, { hp: 1000, maxHp: 1000, statuses: { petrify: 1 }, plans: [atk], move: atk });
  b.v.hp = b.v.maxHp; b.v.block = 0; b.v.statuses = {};
  b.enemyPhase();
  assert.equal(b.v.hp, b.v.maxHp, '敌人被石化跳过行动，玩家未掉血');
  assert.equal(Object.hasOwn(e.statuses, 'petrify'), false, '敌方petrify消耗');
  assert.ok(b.fx.some((f) => f.kind === 'skip' && f.target === e.uid && f.status === 'petrify'));
  // stun 只是限能量，不进入整回合 actionSkipped。
  const { b: bs } = newBattle(15445, 'e1_gorzan');
  bs.v.statuses = { stun: 1 }; bs.v.energy = 99;
  bs.beginPlayerTurn();
  assert.equal(bs.actionSkipped, false, 'stun不应被误变成actionSkipped');
  assert.equal(bs.v.energy, 1, 'stun仍只回1能量');
  assert.equal(Object.hasOwn(bs.v.statuses, 'stun'), false);
});
