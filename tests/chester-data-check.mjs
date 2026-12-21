// CHESTER-Q0/Q1 · 独立数据与接线静态审计（QA）
// 运行：node tests/chester-data-check.mjs
// 只读审计 data/** 与 js/core/data.js；不改产品代码、数据或现有测试。
// 基线为 CHESTER 实施前的提交 7516432；仅用于区分本次改动与既有 WIP 文案。
// ART-QF/QF2/QF3/QF4/QF5（2026-12-17）复用：仅更新过时期望——art 64→128，并显式列明既有外部 WIP
// （BAL-Q1 四张数值卡、BAL2-Q jet_vtol.assist）；其他 CHESTER 检查保持不变。
// KAITO-DASH（2026-12-17）扩展：加入东马快斗四台 DASH 机体、八张专属卡、六组羁绊后，更新总数与
// KNOWN_EFFECTS 的两个模式切换 type，并把 DASH 新增项列为允许新增；切斯特逐项契约保持不变。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { buildDatabase, mechFor, ultraList } from '../js/core/data.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = '7516432e599c9cf2da5a2a35df86896dc08e469e';
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const raw = {};
for (const key of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) {
  raw[key] = readJson(`data/${key}.json`);
}
const db = buildDatabase(raw);
const config = raw.config;
const git = (args, options = {}) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options });
const duplicates = (list) => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];
const norm = (value) => String(value ?? '').replace(/\s+/g, '');

let passed = 0;
const failures = [];
function check(name, condition, detail = '') {
  if (condition) {
    passed++;
    console.log(`PASS  ${name}`);
  } else {
    failures.push({ name, detail });
    console.log(`FAIL  ${name}${detail ? ` :: ${detail}` : ''}`);
  }
}
function checkEq(name, actual, expected) {
  const ok = isDeepStrictEqual(actual, expected);
  check(name, ok, ok ? '' : `实际=${JSON.stringify(actual)} 期望=${JSON.stringify(expected)}`);
}
const info = (message) => console.log(`INFO  ${message}`);

let baseConfig;
let baseCards;
let baseBonds;
let baseDataJs;
try {
  baseConfig = JSON.parse(git(['show', `${BASELINE}:data/config.json`]));
  baseCards = JSON.parse(git(['show', `${BASELINE}:data/cards.json`])).cards;
  baseBonds = JSON.parse(git(['show', `${BASELINE}:data/bonds.json`])).bonds;
  baseDataJs = git(['show', `${BASELINE}:js/core/data.js`]);
  check(`基线提交可读（${BASELINE.slice(0, 7)}）`, true);
} catch (error) {
  check('基线提交可读', false, String(error.message || error));
}
if (!baseConfig) {
  console.log(`\nSUMMARY checks=${passed + failures.length} passed=${passed} failed=${failures.length}`);
  console.log('RESULT FAIL: 无法读取基线提交，后续基线对比未执行');
  process.exit(1);
}

// ---------- 0. 改动范围与基线 ----------
const changedDataFiles = git(['diff', '--name-only', BASELINE, '--', 'data'])
  .trim().split(/\r?\n/).filter(Boolean).sort();
checkEq('data/ 仅改动 config.json、cards.json、bonds.json', changedDataFiles,
  ['data/bonds.json', 'data/cards.json', 'data/config.json']);
const untrackedData = git(['ls-files', '--others', '--exclude-standard', 'data']).trim();
check('data/ 无新增未跟踪文件', untrackedData === '', untrackedData);
for (const file of ['data/events.json', 'data/enemies.json', 'data/encounters.json', 'data/scenarios.json', 'data/acts.json']) {
  let same = true;
  try {
    git(['diff', '--quiet', BASELINE, '--', file], { stdio: 'ignore' });
  } catch {
    same = false;
  }
  check(`${file} 相对基线无改动`, same);
}
check('未开放的剧本 freeHosts 不含两位锁定角色',
  !raw.scenarios.scenarios.some((s) => (s.freeHosts || []).some((id) => id === 'himeya_jun' || id === 'chigusa_ren')));

// ---------- 1. 基础计数与结构 ----------
checkEq('机体总数 = 56（48 既有 + 切斯特 4 + DASH 4）', db.config.mechs.length, 56);
checkEq('卡牌总数 = 255（247 + DASH 8）', db.cardList.length, 255);
checkEq('羁绊总数 = 81（75 + DASH 6）', db.bondList.length, 81);
check('buildDatabase 无校验警告', db.warnings.length === 0, db.warnings.join(' | '));
checkEq('卡牌 id 唯一', duplicates(db.cardList.map((c) => c.id)), []);
checkEq('机体 id 唯一', duplicates(db.config.mechs.map((m) => m.id)), []);
checkEq('羁绊 id 唯一', duplicates(db.bondList.map((b) => b.id)), []);
checkEq('主角 id 唯一', duplicates(config.protagonists.map((p) => p.id)), []);
const baseEvents = JSON.parse(git(['show', `${BASELINE}:data/events.json`])).events;
checkEq('事件总数保持基线（无新增事件）', db.eventList.length, baseEvents.length);
checkEq('主角数量与顺序与基线一致',
  config.protagonists.map((p) => p.id), baseConfig.protagonists.map((p) => p.id));

// ---------- 2. 无 nexus 模板 / ultraList 为 13 个（加入杰克、艾斯、泰罗、雷欧与高斯） ----------
const ultraKeys = ['tiga', 'dyna', 'gaia', 'ultraman', 'seven', 'ginga', 'x', 'eighty'];
const baseUltraNames = ultraKeys.map((k) => baseConfig[k]).filter(Boolean).map((u) => u.name);
checkEq(
  'ultraList 为基线 8 个模板 + 杰克、艾斯、泰罗、雷欧、高斯（名称/顺序）',
  ultraList(db).map((u) => u.name),
  [...baseUltraNames.slice(0, 5), '杰克奥特曼', '艾斯奥特曼', '泰罗奥特曼', '雷欧奥特曼', ...baseUltraNames.slice(5), '高斯奥特曼']
);
check('config 无 nexus 模板 key', !Object.keys(config).some((k) => /nexus/i.test(k)),
  Object.keys(config).filter((k) => /nexus/i.test(k)).join(','));
checkEq('既有 8 个奥特曼模板未被改动', ultraKeys.map((k) => config[k]), ultraKeys.map((k) => baseConfig[k]));
const missingUltraRefs = config.protagonists.filter((p) => p.ultra && !config[p.ultra]).map((p) => `${p.id}→${p.ultra}`);
check('主角 ultra 引用均存在', missingUltraRefs.length === 0, missingUltraRefs.join(','));

// ---------- 3. 两位锁定角色 / 被动 / WIP 文案 ----------
const CHESTER_IDS = ['chester_assault', 'chester_combine', 'chester_mega_cannon', 'chester_hyper_strike'];
const HOST_EXPECT = {
  himeya_jun: {
    passives: ['war_camera', 'stone_wing', 'fight_fate', 'hope_power', 'light_bond'],
    passiveCosts: [0, 120, 200, 320, 480],
  },
  chigusa_ren: {
    passives: ['prometheus_son', 'life_countdown', 'desperate_cry', 'star_bird', 'raphael'],
    passiveCosts: [0, 120, 200, 320, 480],
  },
};
for (const [id, expected] of Object.entries(HOST_EXPECT)) {
  const p = config.protagonists.find((x) => x.id === id);
  const bp = baseConfig.protagonists.find((x) => x.id === id);
  check(`${id} 仍 locked:true`, p?.locked === true);
  check(`${id} 仍 enabled:false`, p?.enabled === false);
  check(`${id} lockNote 仍为「内容制作中」`, p?.lockNote === '内容制作中', String(p?.lockNote));
  check(`${id} 无 ultra 字段（不写入正式配置）`, p != null && !Object.hasOwn(p, 'ultra'), String(p?.ultra));
  checkEq(`${id} mechs 顺序为 T1–T4 切斯特`, p?.mechs, CHESTER_IDS);
  checkEq(`${id} 五项被动及顺序与契约一致`, p?.passives, expected.passives);
  checkEq(`${id} 五项被动与基线一致`, p?.passives, bp?.passives);
  checkEq(`${id} passiveCosts 未变`, p?.passiveCosts, expected.passiveCosts);
  check(`${id} unlockCost 仍为 600（与基线一致）`,
    p?.unlockCost === 600 && p?.unlockCost === bp?.unlockCost, String(p?.unlockCost));
  for (const key of ['name', 'title', 'glyph', 'device', 'ultraman', 'transformPrompt', 'art']) {
    checkEq(`${id}.${key} 与基线一致`, p?.[key], bp?.[key]);
  }
}
// 其他主角只允许既有 WIP 的 desc 文案改动；两位切斯特宿主额外允许 mechs / desc（WIP）。
const unexpectedProtagonistChanges = [];
for (const bp of baseConfig.protagonists) {
  const cur = config.protagonists.find((p) => p.id === bp.id);
  const isChesterHost = bp.id === 'himeya_jun' || bp.id === 'chigusa_ren';
  const isDashHost = bp.id === 'toma_kaito';
  const curRest = isDashHost
    ? (({ desc, mechs, ...rest }) => rest)(cur || {})
    : isChesterHost ? (({ desc, mechs, ...rest }) => rest)(cur || {}) : (({ desc, ...rest }) => rest)(cur || {});
  const baseRest = isDashHost
    ? (({ desc, mechs, ...rest }) => rest)(bp)
    : isChesterHost ? (({ desc, mechs, ...rest }) => rest)(bp) : (({ desc, ...rest }) => rest)(bp);
  if (!isDeepStrictEqual(curRest, baseRest)) unexpectedProtagonistChanges.push(bp.id);
}
check('其他主角（及两位宿主除 desc/mechs 外）功能字段未变',
  unexpectedProtagonistChanges.length === 0, unexpectedProtagonistChanges.join(','));
const wipDescChanged = config.protagonists
  .filter((p) => { const bp = baseConfig.protagonists.find((x) => x.id === p.id); return bp && bp.desc !== p.desc; })
  .map((p) => p.id);
info(`既有主角 desc WIP 文案改动（保留，不判失败）：${wipDescChanged.join(', ')}`);
const WIP_PASSIVE_INFO = {
  life_countdown: {
    name: '生命的倒计时',
    desc: '机体燃油只剩 1 格或奥特曼处于最后一回合时，受到的伤害翻倍；其他时候造成的物理伤害 +5。',
  },
  raphael: {
    name: '拉斐尔',
    desc: '受到的光线伤害免疫；受到的物理与火力伤害下降 50%。',
  },
};
for (const [key, expected] of Object.entries(WIP_PASSIVE_INFO)) {
  const cur = config.passiveInfo?.[key];
  check(`${key} WIP 名称保留`, cur?.name === expected.name, String(cur?.name));
  check(`${key} WIP 文案保留（非基线旧文案）`,
    cur?.desc === expected.desc && cur?.desc !== baseConfig.passiveInfo?.[key]?.desc,
    `实际=${cur?.desc}`);
}
const passiveInfoChanged = [...new Set([...Object.keys(baseConfig.passiveInfo || {}), ...Object.keys(config.passiveInfo || {})])]
  .filter((k) => !isDeepStrictEqual(config.passiveInfo?.[k], baseConfig.passiveInfo?.[k])).sort();
checkEq('passiveInfo 键集合未新增/删除（只允许既有条目文本 WIP 改动）',
  Object.keys(config.passiveInfo || {}).sort(), Object.keys(baseConfig.passiveInfo || {}).sort());
const passiveInfoNonTextChanged = passiveInfoChanged.filter((k) => {
  const stripText = ({ name, desc, ...rest }) => rest;
  return !isDeepStrictEqual(stripText(config.passiveInfo?.[k] || {}), stripText(baseConfig.passiveInfo?.[k] || {}));
});
check('passiveInfo 既有条目仅允许 name/desc 文本改动（外部 WIP；功能字段不变）',
  passiveInfoNonTextChanged.length === 0, passiveInfoNonTextChanged.join(','));
check('切斯特 WIP 的 life_countdown / raphael 在 passiveInfo 改动清单中',
  passiveInfoChanged.includes('life_countdown') && passiveInfoChanged.includes('raphael'));
info(`passiveInfo WIP 文案改动（外部并行改动，保留，不判失败；切斯特要求保留的 2 项在内）：${passiveInfoChanged.join(', ')}`);

// ---------- 4. 四台切斯特机体 / T4 loadouts / mechFor ----------
const deckT1 = ['vulcan', 'vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'abylock_missile'];
const deckT2 = ['vulcan', 'vulcan', 'evade', 'evade', 'evade', 'laser', 'laser', 'missile', 'strike_vanisher', 'strike_vanisher'];
const deckT3 = ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'mega_cannon_vanisher', 'mega_cannon_vanisher'];
const deckT4Himeya = ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'ultimate_vanisher_charge', 'ultimate_vanisher_shot'];
const deckT4Chigusa = ['vulcan', 'vulcan', 'evade', 'evade', 'laser', 'laser', 'missile', 'missile', 'hyper_strike_vanisher', 'hyper_strike_vanisher'];
const CHESTER_MECHS = [
  { id: 'chester_assault', name: '突击型切斯特', tier: 1, maxHp: 155, energy: 3, draw: 5, fuelBase: 3, glyph: '切',
    deck: deckT1, special: ['abylock_missile'], assistId: 'chester_meta_field', assistName: '突入美塔领域' },
  { id: 'chester_combine', name: '突击型切斯特·合体', tier: 2, maxHp: 180, energy: 3, draw: 5, fuelBase: 3, glyph: '合',
    deck: deckT2, special: ['strike_vanisher'], assistId: 'chester_memory_clear', assistName: '记忆警察影响消除' },
  { id: 'chester_mega_cannon', name: '百万加农炮切斯特', tier: 3, maxHp: 205, energy: 4, draw: 5, fuelBase: 4, glyph: '百',
    deck: deckT3, special: ['mega_cannon_vanisher'], assistId: 'chester_precog', assistName: '预知者战术指导' },
  { id: 'chester_hyper_strike', name: '超高音速强击型切斯特', tier: 4, maxHp: 230, energy: 4, draw: 5, fuelBase: 4, glyph: '强',
    deck: deckT4Chigusa, special: ['hyper_strike_vanisher'], assistId: 'chester_cheer', assistName: '加油！' },
];
const mechsById = new Map(config.mechs.map((m) => [m.id, m]));
const chesterMechs = config.mechs.filter((m) => m.id.startsWith('chester_'));
checkEq('新增切斯特机体恰为 4 台', chesterMechs.map((m) => m.id).sort(),
  CHESTER_MECHS.map((m) => m.id).sort());
for (const spec of CHESTER_MECHS) {
  const m = mechsById.get(spec.id);
  check(`机体 ${spec.id} 存在`, Boolean(m));
  if (!m) continue;
  checkEq(`${spec.id} 名称/阶级/耐久/能量/抽牌/燃油/布尔标记`,
    { name: m.name, tier: m.tier, maxHp: m.maxHp, energy: m.energy, draw: m.draw, fuelBase: m.fuelBase,
      fuelTransform: m.fuelTransform, glyph: m.glyph },
    { name: spec.name, tier: spec.tier, maxHp: spec.maxHp, energy: spec.energy, draw: spec.draw, fuelBase: spec.fuelBase,
      fuelTransform: true, glyph: spec.glyph });
  check(`${spec.id} art 已接线为约定机体图路径`,
    m.art === `assets/art/${spec.id}.png`, String(m.art));
  checkEq(`${spec.id} deck 与契约精确一致`, m.deck, spec.deck);
  checkEq(`${spec.id} special 与契约精确一致`, m.special, spec.special);
  check(`${spec.id} special 均在 deck 中`, (m.special || []).every((id) => (m.deck || []).includes(id)));
  check(`${spec.id} desc/assist 文案齐全`,
    typeof m.desc === 'string' && m.desc.trim() !== '' && m.assist?.id === spec.assistId &&
    m.assist?.name === spec.assistName && typeof m.assist?.desc === 'string' && m.assist.desc.trim() !== '',
    `assist=${JSON.stringify(m.assist)}`);
  const refsBad = [
    ...(m.deck || []).map((id) => `${m.id}.deck→${id}`),
    ...(m.special || []).map((id) => `${m.id}.special→${id}`),
  ].filter((entry) => !db.cards.has(entry.split('→')[1]));
  check(`${spec.id} deck/special 引用有效`, refsBad.length === 0, refsBad.join(', '));
}
checkEq('T1–T3 不带 loadouts（仅 T4 共用机体配置 loadouts）',
  ['chester_assault', 'chester_combine', 'chester_mega_cannon'].map((id) => Object.hasOwn(mechsById.get(id) || {}, 'loadouts')),
  [false, false, false]);
const expectedLoadouts = {
  himeya_jun: {
    deck: deckT4Himeya,
    special: ['ultimate_vanisher_charge', 'ultimate_vanisher_shot'],
  },
  chigusa_ren: {
    deck: deckT4Chigusa,
    special: ['hyper_strike_vanisher'],
  },
};
const t4 = mechsById.get('chester_hyper_strike');
checkEq('T4 loadouts 恰为 himeya_jun / chigusa_ren', Object.keys(t4?.loadouts || {}).sort(),
  ['chigusa_ren', 'himeya_jun']);
checkEq('T4 顶层 base deck = 千树怜版', t4?.deck, expectedLoadouts.chigusa_ren.deck);
checkEq('T4 顶层 base special = 千树怜版', t4?.special, expectedLoadouts.chigusa_ren.special);
for (const [host, expected] of Object.entries(expectedLoadouts)) {
  const loadout = t4?.loadouts?.[host];
  checkEq(`T4 loadouts.${host}.deck 精确匹配`, loadout?.deck, expected.deck);
  checkEq(`T4 loadouts.${host}.special 精确匹配`, loadout?.special, expected.special);
  check(`T4 loadouts.${host} special 均在 loadout deck 中`,
    (loadout?.special || []).every((id) => (loadout?.deck || []).includes(id)));
  const refsBad = [
    ...(loadout?.deck || []).map((id) => `deck→${id}`),
    ...(loadout?.special || []).map((id) => `special→${id}`),
  ].filter((entry) => !db.cards.has(entry.split('→')[1]));
  check(`T4 loadouts.${host} 卡牌引用有效`, refsBad.length === 0, refsBad.join(', '));
  const merged = mechFor(db, 'chester_hyper_strike', host);
  checkEq(`mechFor(T4, ${host}) 合并 loadout 正确`,
    { deck: merged?.deck, special: merged?.special }, expected);
}
const existingMechDiffs = [];
for (const m of config.mechs.filter((m) => !m.id.startsWith('chester_') && !m.id.startsWith('dash_'))) {
  const b = baseConfig.mechs.find((x) => x.id === m.id);
  if (!b) { existingMechDiffs.push(`${m.id}:NEW`); continue; }
  for (const k of new Set([...Object.keys(m), ...Object.keys(b)])) {
    if (!isDeepStrictEqual(m[k], b[k])) existingMechDiffs.push(`${m.id}.${k}`);
  }
}
checkEq('既有 48 台机体仅允许已知外部 WIP 改动（BAL2-Q jet_vtol.assist）；新增 DASH 四机另审',
  existingMechDiffs.sort(), ['jet_vtol.assist']);
checkEq('mechCosts 与基线一致', config.mechCosts, baseConfig.mechCosts);

// ---------- 5. 新状态 ----------
const expectedChargeStatus = {
  name: '终极射线充能',
  glyph: '充',
  color: '#e8d48a',
  type: 'buff',
  decay: false,
  maxStacks: 1,
  clearOnTransform: true,
  desc: '终极射线射击的基础伤害提高至 55，使用后消耗；不可叠加、跨回合保留、不跨战斗、变身时清除。',
};
checkEq('ultimate_ray_charge 状态字段与契约一致', config.statuses?.ultimate_ray_charge, expectedChargeStatus);
const changedExistingStatuses = Object.keys(baseConfig.statuses || {})
  .filter((k) => !isDeepStrictEqual(config.statuses?.[k], baseConfig.statuses[k]));
checkEq('既有状态未被改动', changedExistingStatuses, []);

// ---------- 6. 六张卡（数据精确匹配契约） ----------
const NEW_CARDS = [
  {
    id: 'abylock_missile', name: '阿比洛克导弹', type: 'attack', cost: 2, damageType: 'firepower',
    effects: [
      { type: 'damage', amount: 8, times: 3 },
      { type: 'status_enemy', status: 'poison', amount: 2, requireAllHits: true, onlyOriginalTarget: true },
    ],
    // ABYLOCK-DESC-01：仅文案精确更新；非消耗由 data 不写 exhaust 的断言检查，文案不再重复写“非消耗”。
    tokens: ['8×3点火力伤害', '全部命中时', '2层炙蚀'],
  },
  {
    id: 'strike_vanisher', name: '突击射线', type: 'attack', cost: 2, damageType: 'light',
    effects: [
      { type: 'damage', amount: 24 },
      { type: 'status_enemy', status: 'vulnerable', amount: 2, ifSelfNoDebuff: true, onlyOriginalTarget: true },
    ],
    tokens: ['24点光线伤害', '自身没有不良状态', '2层装甲破损', '非消耗'],
  },
  {
    id: 'mega_cannon_vanisher', name: '百万加农突击射线', type: 'attack', cost: 3, damageType: 'light',
    effects: [{ type: 'damage', amount: 36, shieldIgnorePct: 50 }],
    tokens: ['36点光线伤害', '无视目标50%的护盾', '非消耗'],
  },
  {
    id: 'ultimate_vanisher_charge', name: '终极射线充能', type: 'skill', cost: 1, damageType: undefined,
    effects: [
      { type: 'status_self', status: 'ultimate_ray_charge', amount: 1 },
      { type: 'draw', amount: 2 },
    ],
    tokens: ['获得「终极射线充能」状态', '抽2张牌', '不可叠加', '跨回合保留', '不跨战斗保留', '不继承至奥特曼', '变身时清除', '非消耗'],
  },
  {
    id: 'ultimate_vanisher_shot', name: '终极射线射击', type: 'attack', cost: 3, damageType: 'light',
    effects: [
      { type: 'damage', amount: 30, boostIfSelfStatus: 'ultimate_ray_charge', boostAmount: 55, consumeSelfStatus: true },
    ],
    tokens: ['30点光线伤害', '终极射线充能', '消耗该状态', '提高至55', '非消耗'],
  },
  {
    id: 'hyper_strike_vanisher', name: '超级突入射击', type: 'attack', cost: 2, damageType: 'light',
    effects: [
      { type: 'damage', amount: 20 },
      { type: 'status_enemy', status: 'vulnerable', amount: 2, onlyOriginalTarget: true },
      { type: 'status_enemy', status: 'imbalance', amount: 1, onlyOriginalTarget: true },
      { type: 'status_enemy', status: 'poison', amount: 2, ifSelfStatus: 'light', onlyOriginalTarget: true },
    ],
    tokens: ['20点光线伤害', '2层装甲破损', '1回合失衡', '自身拥有光明时', '额外施加2层炙蚀', '非消耗'],
  },
];
const newCardIds = new Set(NEW_CARDS.map((c) => c.id));
checkEq('新增卡牌恰为契约六张', db.cardList.filter((c) => newCardIds.has(c.id)).map((c) => c.id).sort(),
  [...newCardIds].sort());
const stripArt = ({ art, ...rest }) => rest;
const baseCardById = new Map(baseCards.map((c) => [c.id, c]));
const existingCardDiffs = db.cardList
  .filter((c) => !newCardIds.has(c.id) && !c.id.startsWith('dash_'))
  .filter((c) => {
    const b = baseCardById.get(c.id);
    return !b || !isDeepStrictEqual(stripArt(c), stripArt(b));
  })
  .map((c) => c.id).sort();
checkEq('既有 241 张卡牌除 art 接线外仅 4 张已知外部 WIP 数值卡与基线不同（DASH 新卡另审）',
  existingCardDiffs, ['detonator', 'hurricane_fan', 'strong_beam', 'twin_cannon']);
for (const spec of NEW_CARDS) {
  const card = db.cards.get(spec.id);
  check(`新卡 ${spec.id} 存在且唯一`,
    Boolean(card) && db.cardList.filter((c) => c.id === spec.id).length === 1);
  if (!card) continue;
  checkEq(`${spec.id} 名称/mode/type/cost/damageType`,
    { name: card.name, mode: card.mode, type: card.type, cost: card.cost, damageType: card.damageType },
    { name: spec.name, mode: 'vehicle', type: spec.type, cost: spec.cost, damageType: spec.damageType });
  check(`${spec.id} 非消耗（不写 exhaust）`, !Object.hasOwn(card, 'exhaust') && card.exhaust !== true,
    `exhaust=${String(card.exhaust)}`);
  checkEq(`${spec.id} effects 与契约精确一致`, card.effects, spec.effects);
  checkEq(`${spec.id} art 路径`, card.art, `assets/art/cards/${spec.id}.png`);
  const artPath = card.art ? path.join(root, card.art) : '';
  check(`${spec.id} art 文件存在且非空`, Boolean(artPath) && fs.existsSync(artPath) && fs.statSync(artPath).size > 0,
    String(card.art));
  check(`${spec.id} glyph/rarity/text 字段齐全`,
    [card.glyph, card.rarity, card.text].every((v) => typeof v === 'string' && v.trim() !== ''));
  const missingTokens = spec.tokens.filter((t) => !norm(card.text).includes(norm(t)));
  check(`${spec.id} text 覆盖需求限制与关键数值`, missingTokens.length === 0, missingTokens.join(','));
}
const missingArtRefs = db.cardList
  .filter((c) => c.art)
  .filter((c) => {
    const file = path.join(root, c.art);
    return !fs.existsSync(file) || fs.statSync(file).size === 0;
  })
  .map((c) => `${c.id}→${c.art}`);
check('cards.json.art 全部解析到非空文件', missingArtRefs.length === 0, missingArtRefs.join(', '));
const artCards = db.cardList.filter((c) => c.art);
const cardArtFiles = fs.readdirSync(path.join(root, 'assets/art/cards')).filter((f) => f.endsWith('.png'));
info(`带 art 字段的卡牌 ${artCards.length} 张；assets/art/cards 下 PNG ${cardArtFiles.length} 个`);
checkEq('带 art 的卡牌数 = 136（ART-QF5 的 128 + DASH 8）', artCards.length, 136);

// ---------- 7. KNOWN_EFFECTS 仅新增 DASH 模式切换 type ----------
const extractKnown = (source) => {
  const m = source.match(/const KNOWN_EFFECTS = new Set\(\[([\s\S]*?)\]\);/);
  return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort() : null;
};
const currentKnown = extractKnown(fs.readFileSync(path.join(root, 'js/core/data.js'), 'utf8'));
const baseKnown = extractKnown(baseDataJs);
check('KNOWN_EFFECTS 可解析', Array.isArray(currentKnown) && Array.isArray(baseKnown));
const dashEffectTypes = ['dash_bird1_switch', 'dash_mothership_switch'];
checkEq('KNOWN_EFFECTS 仅新增 DASH 模式切换 2 个 type', currentKnown, [...baseKnown, ...dashEffectTypes].sort());
const unknownNewTypes = [];
for (const spec of NEW_CARDS) {
  for (const effect of spec.effects) {
    if (!(currentKnown || []).includes(effect.type)) unknownNewTypes.push(`${spec.id}:${effect.type}`);
  }
}
check('六张新卡未使用 KNOWN_EFFECTS 之外的 type', unknownNewTypes.length === 0, unknownNewTypes.join(','));

// ---------- 8. 12 条羁绊 ----------
const NEW_BONDS = [
  {
    id: 'chigusa_nonomiya', protagonist: 'chigusa_ren', char: '野野宫瑞生', abilityName: '现在，我只想保护怜',
    descTokens: ['每次成功清除自身一种不良状态', '获得6点护盾'],
    abilityTokens: ['自身耐久低于40%时', '获得的护盾提高25%'],
  },
  {
    id: 'chigusa_komon', protagonist: 'chigusa_ren', char: '孤门一辉', abilityName: '怜会活下来的',
    descTokens: ['每累计获得4回合光明', '获得1层能源'],
    abilityTokens: ['奈克瑟斯取得战斗胜利后', '恢复4%最大耐久'],
  },
  {
    id: 'chigusa_nagi', protagonist: 'chigusa_ren', char: '西条凪', abilityName: '为了活下去而战斗吧，就算没有明天',
    descTokens: ['自身耐久低于50%时', '闪避率提高10个百分点'],
    abilityTokens: ['机体最后一个燃油回合或奈克瑟斯最后一个持续回合', '攻击卡每次成功命中敌人', '恢复自身1点耐久'],
  },
  {
    id: 'chigusa_kirazawa', protagonist: 'chigusa_ren', char: '吉良泽优', abilityName: '怜，相信光！',
    descTokens: ['自身每次成功受到不良状态影响时', '获得1层战术分析', '每回合最多触发一次', '被免疫或抵抗的不良状态不触发'],
    abilityTokens: ['自身拥有光明时', '攻击命中拥有至少两种不良状态的敌人', '额外造成3点伤害', '每张攻击卡最多触发一次'],
  },
  {
    id: 'chigusa_umimoto', protagonist: 'chigusa_ren', char: '海本隼人', abilityName: '被默许的研究',
    descTokens: ['每场战斗胜利后', '奈克瑟斯剩余耐久低于50%', '恢复其2%最大耐久'],
    abilityTokens: ['每累计取得3场战斗胜利', '恢复奈克瑟斯6%最大耐久', '计数跨战斗保留'],
  },
  {
    id: 'chigusa_mizuhara', protagonist: 'chigusa_ren', char: '水原沙罗',
    abilityName: '想要跨越恐惧所需要的情感，并不是憎恨',
    descTokens: ['异生兽通过异生兽词条获得累计死亡层数带来的强化时', '玩家获得1层战术分析', '每只异生兽最多触发一次',
      '不按获得的强化层数重复触发'],
    abilityTokens: ['自身拥有光明时', '新受到的不良状态层数或持续回合减少1', '最低为0', '减少至0时视为未成功施加',
      '不触发受到不良状态的相关效果'],
  },
  {
    id: 'himeya_sera', protagonist: 'himeya_jun', char: '塞拉', abilityName: '这份力量并不是惩罚',
    descTokens: ['每累计触发3次暴击', '获得1层战术分析', '多段攻击的暴击独立计数'],
    abilityTokens: ['奈克瑟斯每次在战斗中恢复耐久时', '额外获得实际恢复量50%的护盾', '向下取整'],
  },
  {
    id: 'himeya_komon', protagonist: 'himeya_jun', char: '孤门一辉', abilityName: '不要放弃',
    descTokens: ['每累计使用5张光线攻击卡', '获得1回合光明', '按卡牌使用次数计数', '不按攻击段数计数'],
    abilityTokens: ['自身耐久低于30%时', '每回合开始获得1层力量、1层能源'],
  },
  {
    id: 'himeya_nagi', protagonist: 'himeya_jun', char: '西条凪', abilityName: '或许姬矢真的值得信任',
    descTokens: ['攻击未命中时', '获得1层锐视', '每回合最多触发2次'],
    abilityTokens: ['每回合首次成功暴击时', '获得8点护盾'],
  },
  {
    id: 'himeya_kirazawa', protagonist: 'himeya_jun', char: '吉良泽优', abilityName: '给你一个忠告',
    descTokens: ['奈克瑟斯每累计受到3次敌方攻击命中', '获得1层战术分析', '自身损血及持续状态伤害不计入'],
    abilityTokens: ['每回合首次攻击拥有护盾的敌人时', '无视其25%的护盾', '仅作用于该次命中的伤害结算'],
  },
  {
    id: 'himeya_sakuta', protagonist: 'himeya_jun', char: '佐久田惠', abilityName: '不要一直责怪自己',
    descTokens: ['每次进入休整节点', '额外恢复奈克瑟斯5%最大耐久'],
    abilityTokens: ['每回合结束时', '若自身本回合没有损失耐久', '恢复1%最大耐久', '独立于「疗伤的石之翼」结算',
      '两者满足条件时可以同时触发'],
  },
  {
    id: 'himeya_negoro', protagonist: 'himeya_jun', char: '根来甚藏', abilityName: '你在和什么东西战斗',
    descTokens: ['每累计击杀2种此前未计入过该羁绊的敌人', '获得15点经费', '按敌人基础ID区分种类', '记录与计数跨战斗保留'],
    abilityTokens: ['攻击命中拥有力量、能源或炮火的敌人时', '额外造成5点伤害', '每张攻击卡最多触发一次'],
  },
];
const newBondIds = new Set(NEW_BONDS.map((b) => b.id));
const DASH_BOND_IDS = ['kaito_mizuki', 'kaito_elly', 'kaito_hijikata', 'kaito_sean', 'kaito_kiba', 'kaito_tomioka'];
const baseBondIds = new Set(baseBonds.map((b) => b.id));
checkEq('新增羁绊恰为切斯特 12 条 + DASH 6 条',
  db.bondList.filter((b) => !baseBondIds.has(b.id)).map((b) => b.id).sort(), [...newBondIds, ...DASH_BOND_IDS].sort());
checkEq('既有 63 条羁绊未被删除/替换',
  db.bondList.filter((b) => baseBondIds.has(b.id)).length, baseBonds.length);
for (const spec of NEW_BONDS) {
  const bond = db.bonds.get(spec.id);
  check(`羁绊 ${spec.id} 存在`, Boolean(bond));
  if (!bond) continue;
  check(`${spec.id} 归属 ${spec.protagonist}`, bond.protagonist === spec.protagonist, String(bond.protagonist));
  check(`${spec.id} trigger=passive`, bond.trigger === 'passive', String(bond.trigger));
  check(`${spec.id} effects=[]（由引擎钩子实现）`, Array.isArray(bond.effects) && bond.effects.length === 0);
  check(`${spec.id} abilityEffects=[]`, Array.isArray(bond.abilityEffects) && bond.abilityEffects.length === 0);
  check(`${spec.id} name/glyph/role/desc/abilityName/abilityDesc 齐全`,
    ['name', 'glyph', 'role', 'desc', 'abilityName', 'abilityDesc']
      .every((k) => typeof bond[k] === 'string' && bond[k].trim() !== ''));
  check(`${spec.id} 名称沿用「人物·普通能力名」`, bond.name.startsWith(`${spec.char}·`), bond.name);
  checkEq(`${spec.id} 进阶标题与需求精确一致`, bond.abilityName, spec.abilityName);
  const missingDesc = spec.descTokens.filter((t) => !norm(bond.desc).includes(norm(t)));
  check(`${spec.id} 普通 desc 覆盖需求关键内容`, missingDesc.length === 0, missingDesc.join(','));
  const missingAbility = spec.abilityTokens.filter((t) => !norm(bond.abilityDesc).includes(norm(t)));
  check(`${spec.id} 进阶 abilityDesc 覆盖需求关键内容`, missingAbility.length === 0, missingAbility.join(','));
}
checkEq('千树怜专属羁绊恰为 6 条',
  db.bondList.filter((b) => b.protagonist === 'chigusa_ren').map((b) => b.id).sort(),
  NEW_BONDS.filter((b) => b.protagonist === 'chigusa_ren').map((b) => b.id).sort());
checkEq('姬矢准专属羁绊恰为 6 条',
  db.bondList.filter((b) => b.protagonist === 'himeya_jun').map((b) => b.id).sort(),
  NEW_BONDS.filter((b) => b.protagonist === 'himeya_jun').map((b) => b.id).sort());
checkEq('新增羁绊 name 互不重复（同名人物用独立名称/ID）',
  duplicates(NEW_BONDS.map((spec) => db.bonds.get(spec.id)?.name).filter(Boolean)), []);
for (const [a, b, character] of [
  ['chigusa_komon', 'himeya_komon', '孤门一辉'],
  ['chigusa_nagi', 'himeya_nagi', '西条凪'],
  ['chigusa_kirazawa', 'himeya_kirazawa', '吉良泽优'],
]) {
  const ba = db.bonds.get(a);
  const bb = db.bonds.get(b);
  check(`同名人物 ${character} 在两人配置中使用独立 ID 与独立效果`,
    Boolean(ba) && Boolean(bb) && a !== b && ba.name !== bb.name && ba.desc !== bb.desc &&
    ba.abilityDesc !== bb.abilityDesc);
}
// 既有羁绊只允许既有 WIP 文案（desc / abilityDesc）改动，其他字段必须保持基线。
const stripBondText = ({ desc, abilityDesc, ...rest }) => rest;
const changedOldBonds = baseBonds
  .filter((b) => {
    const cur = db.bonds.get(b.id);
    return !cur || !isDeepStrictEqual(stripBondText(cur), stripBondText(b));
  })
  .map((b) => b.id);
check('既有羁绊除文案外功能字段未被改动', changedOldBonds.length === 0, changedOldBonds.join(','));
const oldBondTextChanged = baseBonds
  .filter((b) => {
    const cur = db.bonds.get(b.id);
    return cur && (cur.desc !== b.desc || cur.abilityDesc !== b.abilityDesc);
  })
  .map((b) => b.id);
info(`既有羁绊 WIP 文案改动（保留，不判失败）${oldBondTextChanged.length} 条：${oldBondTextChanged.join(', ')}`);
const newBondEventRefs = db.eventList.filter((e) => newBondIds.has(e.bond) || DASH_BOND_IDS.includes(e.bond));
check('无新增切斯特招募事件引用新羁绊（本轮不新增事件）', newBondEventRefs.length === 0,
  newBondEventRefs.map((e) => e.id).join(','));

// ---------- 汇总 ----------
const total = passed + failures.length;
console.log(`\nSUMMARY checks=${total} passed=${passed} failed=${failures.length}`);
if (failures.length) {
  console.log('FAILURES:');
  for (const failure of failures) console.log(` - ${failure.name}${failure.detail ? `: ${failure.detail}` : ''}`);
  console.log('RESULT FAIL: 数据/接线静态审计存在失败项');
  process.exitCode = 1;
} else {
  console.log('RESULT PASS: 数据/接线静态审计全部通过');
}
