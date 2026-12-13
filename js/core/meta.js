// 元进度：光粒子、人间体解锁、机体分线。跨局持久化在 localStorage，和单局存档互不影响。
//
// meta 结构：
//   {
//     v: 1,
//     light: 0,                                  // 光粒子余额
//     protagonists: {                            // 每个已解锁人间体的机体拥有情况
//       daigo: { unlocked: true, owned: ['falcon1'] }
//     },
//     cleared: { 'glory:normal': true },         // 剧本·难度 已通关，用来解锁更高难度
//     menuHero: { id, art, title, sub }          // 开局界面右侧立绘（默认迪迦，可换人或上传）
//   }

import { menuHeroOptions } from './data.js';

export const META_KEY = 'ultraman_tiga.meta.v1';
export const META_VERSION = 1;

// 自己上传的开局立绘：压到 900px 以内再存，data URL 不能撑爆 localStorage
export const MENU_HERO_ART_MAX = 400000;
const MENU_HERO_TEXT_MAX = 40;

function heroText(value, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const text = value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MENU_HERO_TEXT_MAX);
  return text || fallback;
}

function heroArtOk(art) {
  return typeof art === 'string' && art.length > 0 && art.length < MENU_HERO_ART_MAX && (art.startsWith('assets/') || art.startsWith('data:image/'));
}

export function emptyMeta() {
  return { v: META_VERSION, light: 0, protagonists: {}, cleared: {} };
}

function storage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch (e) {
    return null;
  }
}

export function normalizeMeta(raw) {
  const meta = emptyMeta();
  if (!raw || typeof raw !== 'object') return meta;
  meta.light = Math.max(0, Math.floor(Number(raw.light) || 0));
  const src = raw.protagonists && typeof raw.protagonists === 'object' ? raw.protagonists : {};
  for (const [id, val] of Object.entries(src)) {
    if (!val || typeof val !== 'object') continue;
    meta.protagonists[id] = {
      unlocked: !!val.unlocked,
      owned: Array.isArray(val.owned) ? [...new Set(val.owned.filter((x) => typeof x === 'string'))] : [],
      passives: Array.isArray(val.passives) ? [...new Set(val.passives.filter((x) => typeof x === 'string'))] : [],
    };
  }
  const cleared = raw.cleared && typeof raw.cleared === 'object' ? raw.cleared : {};
  for (const [key, val] of Object.entries(cleared)) {
    if (val) meta.cleared[key] = true;
  }
  // 自定义主角的头像（玩家自己上传的 data URL，限制体积免得撑爆 localStorage）
  if (typeof raw.customArt === 'string' && raw.customArt.startsWith('data:image/') && raw.customArt.length < 300000) {
    meta.customArt = raw.customArt;
  }
  // 开局界面右侧立绘：预设存 id（文案跟配置走），自定义图存 data URL 与英文标题
  const hero = raw.menuHero;
  if (hero && typeof hero === 'object' && heroArtOk(hero.art)) {
    meta.menuHero = {
      id: heroText(hero.id, ''),
      art: hero.art,
      title: heroText(hero.title, ''),
      sub: heroText(hero.sub, ''),
    };
  }
  return meta;
}

export function loadMeta() {
  const s = storage();
  if (!s) return emptyMeta();
  try {
    const raw = s.getItem(META_KEY);
    if (!raw) return emptyMeta();
    return normalizeMeta(JSON.parse(raw));
  } catch (e) {
    console.warn('光粒子存档读取失败', e);
    return emptyMeta();
  }
}

export function saveMeta(meta) {
  const s = storage();
  if (!s) return false;
  try {
    s.setItem(META_KEY, JSON.stringify(meta));
    return true;
  } catch (e) {
    console.warn('光粒子存档写入失败', e);
    return false;
  }
}

// ---------- 开局立绘 ----------

// 当前开局立绘：预设按 id 取（图与英文文案永远跟配置走），自定义图用存下来的 data URL。
export function resolveMenuHero(meta, db) {
  const list = menuHeroOptions(db);
  const saved = meta && meta.menuHero;
  const preset = saved ? list.find((h) => h.id === saved.id) : null;
  if (preset) return { ...preset, isCustom: false };
  if (saved && saved.art) {
    const named = list.find((h) => h.art === saved.art);
    return {
      id: saved.id || 'custom',
      name: named ? named.name : '自定义',
      art: saved.art,
      title: saved.title || 'ULTRAMAN',
      sub: saved.sub || '',
      isCustom: true,
    };
  }
  const cfg = db.config.menuHeroes || {};
  // 配置没写 default 的时候也认迪迦，别让别的奥特曼抢了默认位
  const preferred = cfg.default || '迪迦奥特曼';
  const fallback = list.find((h) => h.id === preferred) || list[0];
  if (fallback) return { ...fallback, isCustom: false };
  // 配置缺失时的兜底：开局界面永远是迪迦
  return {
    id: 'tiga',
    name: '迪迦奥特曼',
    art: 'assets/art/tiga_multi.png',
    title: 'ULTRAMAN TIGA',
    sub: 'MULTI TYPE',
    isCustom: false,
  };
}

export function setMenuHeroPreset(meta, option) {
  if (!meta || !option) return null;
  meta.menuHero = {
    id: option.id,
    art: option.art,
    title: option.title || '',
    sub: option.sub || '',
  };
  return meta.menuHero;
}

export function setMenuHeroCustom(meta, art, title, sub) {
  if (!meta || !heroArtOk(art)) return null;
  meta.menuHero = {
    id: 'custom',
    art,
    title: heroText(title, 'ULTRAMAN'),
    sub: heroText(sub, 'CUSTOM HERO'),
  };
  return meta.menuHero;
}

export function resetMenuHero(meta) {
  if (!meta) return null;
  delete meta.menuHero;
  return null;
}

// ---------- 人间体 ----------

export function protagonistDef(db, id) {
  return db.config.protagonists.find((p) => p.id === id) || null;
}

export function protagonistUnlocked(meta, db, id) {
  const def = protagonistDef(db, id);
  if (!def) return false;
  if (def.locked) return false; // 内容未制作的预留位，永远不可解锁
  if (def.unlocked) return true;
  return !!meta.protagonists[id]?.unlocked;
}

export function unlockCost(meta, db, id) {
  const def = protagonistDef(db, id);
  return def?.unlockCost || 0;
}

// 人间体转轮的顺序：已解锁的排前面，其余保持原有顺序
export function orderedProtagonists(meta, db) {
  const list = db.config.protagonists || [];
  const unlocked = [];
  const locked = [];
  for (const p of list) (protagonistUnlocked(meta, db, p.id) ? unlocked : locked).push(p);
  return [...unlocked, ...locked];
}

export function unlockProtagonist(meta, db, id) {
  const def = protagonistDef(db, id);
  if (!def || def.locked || protagonistUnlocked(meta, db, id)) return { ok: false, reason: '不可解锁' };
  const cost = def.unlockCost || 0;
  if (meta.light < cost) return { ok: false, reason: '光粒子不足' };
  meta.light -= cost;
  meta.protagonists[id] = {
    unlocked: true,
    owned: (def.mechs || []).slice(0, 1),
    passives: (def.passives || []).slice(0, 1),
  };
  return { ok: true, cost };
}

// ---------- 机体 ----------

export function mechList(db, protagonistId) {
  const def = protagonistDef(db, protagonistId);
  if (!def) return [];
  const all = db.config.mechs || [];
  return (def.mechs || []).map((id) => all.find((m) => m.id === id)).filter(Boolean);
}

export function ownedMechIds(meta, db, protagonistId) {
  const list = mechList(db, protagonistId);
  const owned = meta.protagonists[protagonistId]?.owned || [];
  const first = list[0]?.id;
  const ids = list.filter((m) => owned.includes(m.id)).map((m) => m.id);
  if (first && !ids.includes(first)) ids.unshift(first); // 首台机体永远算拥有
  return ids;
}

export function currentMech(meta, db, protagonistId) {
  const list = mechList(db, protagonistId);
  const owned = ownedMechIds(meta, db, protagonistId);
  let best = list[0] || null;
  for (const m of list) if (owned.includes(m.id) && m.tier >= (best?.tier || 0)) best = m;
  return best;
}

// 所有已解锁人间体名下「已拥有」的机体（自定义主角从这里自由挑选）
export function unlockedMechIds(meta, db) {
  const ids = [];
  for (const p of db.config.protagonists || []) {
    if (!protagonistUnlocked(meta, db, p.id)) continue;
    for (const id of ownedMechIds(meta, db, p.id)) if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

export function nextMech(meta, db, protagonistId) {
  const list = mechList(db, protagonistId);
  const owned = ownedMechIds(meta, db, protagonistId);
  return list.find((m) => !owned.includes(m.id)) || null;
}

export function mechCost(db, mech) {
  if (!mech) return null;
  const table = db.config.mechCosts || [];
  return table[mech.tier - 1] ?? 0;
}

export function canUpgradeMech(meta, db, protagonistId) {
  const next = nextMech(meta, db, protagonistId);
  if (!next) return { ok: false, reason: '已是最高级机体' };
  const cost = mechCost(db, next);
  if (meta.light < cost) return { ok: false, reason: `光粒子不足（需要 ${cost}）`, cost, mech: next };
  return { ok: true, cost, mech: next };
}

export function upgradeMech(meta, db, protagonistId) {
  const check = canUpgradeMech(meta, db, protagonistId);
  if (!check.ok) return check;
  meta.light -= check.cost;
  const rec = meta.protagonists[protagonistId] || { unlocked: true, owned: [] };
  const owned = new Set(rec.owned || []);
  for (const id of ownedMechIds(meta, db, protagonistId)) owned.add(id);
  owned.add(check.mech.id);
  meta.protagonists[protagonistId] = { ...rec, owned: [...owned] };
  return check;
}

// ---------- 人间体被动 ----------

export function passiveList(db, protagonistId) {
  return protagonistDef(db, protagonistId)?.passives || [];
}

// 第一条被动（超古代基因）永远免费解锁。
export function unlockedPassives(meta, db, protagonistId) {
  const all = passiveList(db, protagonistId);
  if (!all.length) return [];
  const owned = meta.protagonists[protagonistId]?.passives || [];
  const out = all.filter((k) => owned.includes(k));
  if (!out.includes(all[0])) out.unshift(all[0]);
  return out;
}

export function nextPassive(meta, db, protagonistId) {
  const owned = unlockedPassives(meta, db, protagonistId);
  return passiveList(db, protagonistId).find((k) => !owned.includes(k)) || null;
}

export function passiveCost(db, protagonistId, key) {
  const list = passiveList(db, protagonistId);
  const i = list.indexOf(key);
  if (i < 0) return null;
  const table = protagonistDef(db, protagonistId)?.passiveCosts || [];
  return table[i] ?? 0;
}

export function canUnlockPassive(meta, db, protagonistId) {
  const key = nextPassive(meta, db, protagonistId);
  if (!key) return { ok: false, reason: '被动已全部解锁' };
  const cost = passiveCost(db, protagonistId, key);
  if (meta.light < cost) return { ok: false, reason: `光粒子不足（需要 ${cost}）`, cost, key };
  return { ok: true, cost, key };
}

export function unlockPassive(meta, db, protagonistId) {
  const check = canUnlockPassive(meta, db, protagonistId);
  if (!check.ok) return check;
  meta.light -= check.cost;
  const rec = meta.protagonists[protagonistId] || { unlocked: true, owned: [], passives: [] };
  const owned = new Set(unlockedPassives(meta, db, protagonistId));
  owned.add(check.key);
  meta.protagonists[protagonistId] = { ...rec, passives: [...owned] };
  return check;
}

// 机体会增加开局可携带的羁绊数量：T1 = 1、T2 = 2、T3 = 2、T4 = 3
const STARTING_BOND_PICKS = [1, 2, 2, 3];
export function startingBondLimit(mech) {
  const tier = Math.max(1, Math.min(4, Math.floor(Number(mech?.tier) || 1)));
  return STARTING_BOND_PICKS[tier - 1];
}

// ---------- 剧本 / 难度 ----------

export function scenarioClearKey(scenarioId, difficulty) {
  return `${scenarioId}:${difficulty}`;
}

export function isScenarioCleared(meta, scenarioId, difficulty) {
  return !!meta?.cleared?.[scenarioClearKey(scenarioId, difficulty)];
}

// 通关记录：简单通关后才放开困难。只在胜利结算时调用。
export function markScenarioCleared(meta, scenarioId, difficulty) {
  if (!meta || !scenarioId || !difficulty) return false;
  if (!meta.cleared) meta.cleared = {};
  const key = scenarioClearKey(scenarioId, difficulty);
  if (meta.cleared[key]) return false;
  meta.cleared[key] = true;
  return true;
}

// 难度是否可选：没有 requires 的永远可选；有 requires 的要先通关它指向的难度。
export function difficultyUnlocked(meta, scenarioId, difficulty) {
  if (!difficulty) return false;
  if (!difficulty.requires) return true;
  return isScenarioCleared(meta, scenarioId, difficulty.requires);
}

// ---------- 光粒子 ----------

export function awardLight(meta, amount) {
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  meta.light += n;
  return n;
}

export function rollLight(db, rng, kind) {
  const table = db.config.lightParticle || {};
  const range = table[kind] || table.battle || [0, 0];
  return rng.int(range[0], range[1]);
}
