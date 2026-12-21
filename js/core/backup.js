// 存档备份：把「meta + 本局存档（含 pending）」打包成可读 JSON。
// 导入前做严格校验；导入时先快照再写 localStorage，失败回滚，不留下半套数据。
import {
  META_KEY,
  META_VERSION,
  MENU_HERO_ART_MAX,
  emptyMeta,
  normalizeMeta,
  protagonistUnlocked,
} from './meta.js';
import { Run } from './run.js';

// main.js 以前的本地存档 key。改由这里导出，避免两处各写一份字符串。
export const SAVE_KEY = 'ultraman_tiga.run.v2';
export const BACKUP_FORMAT = 'ultraroglike-backup';
export const BACKUP_VERSION = 1;
// 正常备份不超过 1 MB 级；超长文本直接拒绝，避免把浏览器拖死。
export const MAX_BACKUP_TEXT = 4 * 1024 * 1024;

// 与 meta.js 的 normalizeMeta 保持一致：自定义主角头像的 data URL 上限
const CUSTOM_ART_MAX = 300000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const TICKET_KEYS = ['mech', 'passive', 'host'];

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isCount = (v) => Number.isSafeInteger(v) && v >= 0;
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const fail = (error) => ({ ok: false, error });

export function getStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch (e) {
    return null;
  }
}

function isDateOnly(value) {
  if (typeof value !== 'string' || !DATE_ONLY.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function isIsoTimestamp(value) {
  if (typeof value !== 'string' || !value) return false;
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return false;
  try {
    return new Date(t).toISOString() === value;
  } catch (e) {
    return false;
  }
}

// meta.daily 可以整体缺失；一旦存在，就必须是完整的 { last, count, mech, passive, host }。
function dailyError(daily) {
  if (!isPlain(daily)) return 'meta.daily 结构无效。';
  if (!isDateOnly(daily.last)) return 'meta.daily.last 必须是有效的 YYYY-MM-DD 日期。';
  if (!Number.isSafeInteger(daily.count) || daily.count <= 0) return 'meta.daily.count 必须是正整数。';
  for (const key of TICKET_KEYS) {
    if (!isCount(daily[key])) return `meta.daily.${key} 必须是非负整数。`;
  }
  return '';
}

function heroArtOk(art) {
  return (
    typeof art === 'string' &&
    art.length > 0 &&
    art.length < MENU_HERO_ART_MAX &&
    (art.startsWith('assets/') || art.startsWith('data:image/'))
  );
}

function metaError(meta) {
  if (!isPlain(meta)) return '备份缺少 meta（局外进度）。';
  if (meta.v !== META_VERSION) return `meta 版本不兼容（当前支持 v${META_VERSION}）。`;
  if (!isCount(meta.light)) return 'meta.light 必须是非负整数。';

  if (!isPlain(meta.protagonists)) return 'meta.protagonists 结构无效。';
  for (const [id, rec] of Object.entries(meta.protagonists)) {
    if (!isPlain(rec)) return `meta.protagonists.${id} 结构无效。`;
    if (typeof rec.unlocked !== 'boolean') return `meta.protagonists.${id}.unlocked 必须是布尔值。`;
    if (!Array.isArray(rec.owned) || rec.owned.some((x) => typeof x !== 'string')) {
      return `meta.protagonists.${id}.owned 必须是字符串数组。`;
    }
    if (!Array.isArray(rec.passives) || rec.passives.some((x) => typeof x !== 'string')) {
      return `meta.protagonists.${id}.passives 必须是字符串数组。`;
    }
  }

  if (!isPlain(meta.cleared)) return 'meta.cleared 结构无效。';
  for (const key of Object.keys(meta.cleared)) {
    if (meta.cleared[key] !== true) return `meta.cleared.${key} 必须是 true。`;
  }

  if (has(meta, 'daily') && meta.daily != null) {
    const err = dailyError(meta.daily);
    if (err) return err;
  }
  if (has(meta, 'customArt') && meta.customArt != null) {
    if (
      typeof meta.customArt !== 'string' ||
      !meta.customArt.startsWith('data:image/') ||
      meta.customArt.length >= CUSTOM_ART_MAX
    ) {
      return 'meta.customArt 无效。';
    }
  }
  if (has(meta, 'menuHero') && meta.menuHero != null) {
    const hero = meta.menuHero;
    if (
      !isPlain(hero) ||
      typeof hero.id !== 'string' ||
      typeof hero.title !== 'string' ||
      typeof hero.sub !== 'string' ||
      !heroArtOk(hero.art)
    ) {
      return 'meta.menuHero 结构无效。';
    }
  }
  if (has(meta, 'ultraLight') && meta.ultraLight != null) {
    const ul = meta.ultraLight;
    if (
      !isPlain(ul) ||
      ul.used !== true ||
      typeof ul.name !== 'string' ||
      typeof ul.host !== 'string' ||
      !isCount(ul.at)
    ) {
      return 'meta.ultraLight 结构无效。';
    }
  }
  if (has(meta, 'redeemedCodes') && meta.redeemedCodes != null) {
    if (
      !Array.isArray(meta.redeemedCodes) ||
      meta.redeemedCodes.some((code) => typeof code !== 'string' || !code.trim())
    ) {
      return 'meta.redeemedCodes 必须是兑换码字符串数组。';
    }
  }
  return '';
}

// 地图是读档后最容易炸的部分：每层要有节点，节点要有 id/type/next，路线只能指向本图节点。
function mapsError(maps, actIndex) {
  if (!Array.isArray(maps) || maps.length <= actIndex) return '本局地图数据缺失，无法恢复。';
  for (const map of maps) {
    if (!isPlain(map) || !Array.isArray(map.rows) || !map.rows.length) return '本局地图数据损坏，无法恢复。';
    const ids = new Set();
    for (const row of map.rows) {
      if (!Array.isArray(row) || !row.length) return '本局地图数据损坏，无法恢复。';
      for (const node of row) {
        if (
          !isPlain(node) ||
          typeof node.id !== 'string' ||
          !node.id ||
          typeof node.type !== 'string' ||
          !node.type ||
          !Array.isArray(node.next)
        ) {
          return '本局地图节点损坏，无法恢复。';
        }
        if (ids.has(node.id)) return '本局地图节点重复，无法恢复。';
        ids.add(node.id);
      }
    }
    for (const row of map.rows) {
      for (const node of row) {
        if (node.next.some((id) => typeof id !== 'string' || !ids.has(id))) {
          return '本局地图路线损坏，无法恢复。';
        }
      }
    }
  }
  return '';
}

// 用真正的 Run.fromJSON 试恢复一次，再补它不会检查的引用：剧本、人间体、机体、卡牌、地图。
function runCheck(rawRun, db) {
  if (!isPlain(rawRun)) return { error: '本局存档缺少 run。' };
  if (!db) return { error: '缺少游戏数据，无法校验本局存档是否可恢复。' };

  let run = null;
  try {
    run = Run.fromJSON(db, rawRun);
  } catch (e) {
    run = null;
  }
  if (!run) return { error: '本局存档版本不兼容或已损坏，无法恢复。' };

  if (!(db.scenarios || []).some((s) => s.id === rawRun.scenarioId)) {
    return { error: '本局剧本不存在，无法恢复。' };
  }
  if (!(db.config.protagonists || []).some((p) => p.id === rawRun.protagonist)) {
    return { error: '本局人间体不存在，无法恢复。' };
  }
  if (!(db.config.mechs || []).some((m) => m.id === rawRun.mechId)) {
    return { error: '本局机体不存在，无法恢复。' };
  }
  if (
    !Array.isArray(rawRun.actIds) ||
    !rawRun.actIds.length ||
    rawRun.actIds.some((id) => typeof id !== 'string' || !(db.acts || []).some((a) => a.id === id))
  ) {
    return { error: '本局幕数据无效，无法恢复。' };
  }
  if (!Number.isSafeInteger(rawRun.actIndex) || rawRun.actIndex < 0 || rawRun.actIndex >= rawRun.actIds.length) {
    return { error: '本局幕进度无效，无法恢复。' };
  }
  if (!Number.isFinite(rawRun.seed) || !Number.isSafeInteger(rawRun.rngState) || rawRun.rngState < 0) {
    return { error: '本局随机种子数据无效，无法恢复。' };
  }
  if (
    !Array.isArray(rawRun.deck) ||
    !rawRun.deck.length ||
    rawRun.deck.some((c) => !isPlain(c) || typeof c.id !== 'string' || !db.cards.has(c.id))
  ) {
    return { error: '本局卡组无法识别，无法恢复。' };
  }
  if (!Array.isArray(rawRun.path) || rawRun.path.some((id) => typeof id !== 'string')) {
    return { error: '本局路线数据无效，无法恢复。' };
  }
  if (rawRun.current != null && typeof rawRun.current !== 'string') {
    return { error: '本局当前位置数据无效。' };
  }
  const mapErr = mapsError(rawRun.maps, rawRun.actIndex);
  if (mapErr) return { error: mapErr };
  if (!run.act || !run.map || !Array.isArray(run.map.rows) || !run.map.rows.length) {
    return { error: '本局地图无法加载。' };
  }
  if (rawRun.current != null && !run.currentNode) {
    return { error: '本局当前位置在地图中不存在。' };
  }
  return { run };
}

// main.js 的 save() 只写两种 pending：救援/脱离的 { light }，或关底奖励的 { reward }。
function pendingError(pending, run) {
  if (pending == null) return '';
  if (!isPlain(pending)) return '本局待处理状态（pending）结构无效。';
  const keys = Object.keys(pending);
  if (keys.length === 1 && keys[0] === 'light') {
    if (!isCount(pending.light)) return '本局待结算光粒子数据无效。';
    return '';
  }
  if (keys.length === 1 && keys[0] === 'reward') {
    const reward = pending.reward;
    if (!isPlain(reward)) return '本局待领取奖励数据无效。';
    if (!isCount(reward.budget)) return '本局待领取奖励的经费无效。';
    if (typeof reward.isBoss !== 'boolean' || typeof reward.isElite !== 'boolean') {
      return '本局待领取奖励的类型无效。';
    }
    if (!isCount(reward.repair) || !isCount(reward.light)) {
      return '本局待领取奖励的维修或光粒子数据无效。';
    }
    if (!run || !run.currentNode) return '本局待领取奖励缺少对应的地图节点。';
    return '';
  }
  return '本局待处理状态（pending）结构无效。';
}

// ---------- 导出 ----------

// 纯构建：导出当前 meta + 已保存的本局（含 pending），不读不写 localStorage。
export function buildBackup({ meta, save = null, gameVersion = '', now = Date.now() } = {}) {
  const stamp = now instanceof Date ? now.getTime() : Number(now);
  const ms = Number.isFinite(stamp) ? stamp : Date.now();
  const doc = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date(ms).toISOString(),
    meta: normalizeMeta(meta),
    save: null,
  };
  if (typeof gameVersion === 'string' && gameVersion.trim()) {
    doc.gameVersion = gameVersion.trim().slice(0, 40);
  }
  if (isPlain(save) && isPlain(save.run)) {
    doc.save = {
      at: Number.isFinite(save.at) ? save.at : ms,
      run: save.run,
      pending: save.pending == null ? null : save.pending,
    };
  }
  return doc;
}

export function serializeBackup(source = {}) {
  return `${JSON.stringify(buildBackup(source), null, 2)}\n`;
}

// ---------- 导入校验 ----------

export function validateBackup(raw, { db } = {}) {
  if (!isPlain(raw)) return fail('备份内容必须是一个 JSON 对象。');
  if (raw.format !== BACKUP_FORMAT) return fail('这不是《光之羁绊：同行》的存档备份（format 不匹配）。');
  if (!Number.isSafeInteger(raw.version) || raw.version < 1) return fail('备份缺少有效的版本号。');
  if (raw.version > BACKUP_VERSION) {
    return fail(`备份版本 v${raw.version} 比当前游戏支持的 v${BACKUP_VERSION} 更新，请先更新游戏。`);
  }
  if (raw.version !== BACKUP_VERSION) return fail(`不支持的备份版本：v${raw.version}。`);
  if (!isIsoTimestamp(raw.exportedAt)) return fail('备份的导出时间无效。');
  if (raw.gameVersion !== undefined && typeof raw.gameVersion !== 'string') return fail('备份的游戏版本字段无效。');

  const mErr = metaError(raw.meta);
  if (mErr) return fail(mErr);

  if (!has(raw, 'save')) return fail('备份缺少本局存档字段 save。');
  let save = null;
  if (raw.save != null) {
    if (!isPlain(raw.save)) return fail('备份的 save 字段结构无效。');
    if (!Number.isFinite(raw.save.at) || raw.save.at < 0) return fail('本局存档的时间戳无效。');
    if (!has(raw.save, 'run')) return fail('本局存档缺少 run。');
    if (!has(raw.save, 'pending')) return fail('本局存档缺少 pending。');
    const checked = runCheck(raw.save.run, db);
    if (checked.error) return fail(checked.error);
    const pErr = pendingError(raw.save.pending, checked.run);
    if (pErr) return fail(pErr);
    save = {
      at: raw.save.at,
      run: raw.save.run,
      pending: raw.save.pending == null ? null : raw.save.pending,
    };
  }

  const meta = normalizeMeta(raw.meta);
  const backup = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: raw.exportedAt,
    meta,
    save,
  };
  if (raw.gameVersion !== undefined) backup.gameVersion = raw.gameVersion;

  return {
    ok: true,
    backup,
    meta,
    save,
    summary: summarizeState({ meta, save, db }),
  };
}

export function parseBackup(text, { db } = {}) {
  if (typeof text !== 'string') return fail('备份内容必须是文本。');
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return fail('请先选择或粘贴备份内容。');
  if (clean.length > MAX_BACKUP_TEXT) return fail('备份文本过大，可能不是有效的存档备份。');
  let raw;
  try {
    raw = JSON.parse(clean);
  } catch (e) {
    return fail('备份文本不是有效的 JSON（可能复制不完整）。');
  }
  return validateBackup(raw, { db });
}

// ---------- 摘要 ----------

function pendingSummary(pending) {
  if (!isPlain(pending)) return { type: 'none', text: '' };
  if (isPlain(pending.reward)) {
    const budget = Number(pending.reward.budget);
    return {
      type: 'reward',
      text: `待领取：首领战利品（经费 +${Number.isFinite(budget) ? Math.max(0, budget) : 0}）`,
    };
  }
  if (has(pending, 'light')) {
    const light = Number(pending.light);
    return {
      type: 'rescue',
      text: `待选择：道中变身回队 / 脱离（本场光粒子 ${Number.isFinite(light) ? Math.max(0, light) : 0}）`,
    };
  }
  return { type: 'unknown', text: '待处理：未知状态' };
}

// 给导出区 / 覆盖确认区共用：把 meta 与本局压缩成几行人类能看懂的摘要。
export function summarizeState({ meta, save = null, db = null } = {}) {
  const m = normalizeMeta(meta);
  let unlockedHosts = 0;
  if (db && Array.isArray(db.config?.protagonists)) {
    unlockedHosts = db.config.protagonists.filter((p) => protagonistUnlocked(m, db, p.id)).length;
  } else {
    unlockedHosts = Object.values(m.protagonists || {}).filter((p) => p && p.unlocked).length;
  }
  const clearedCount = Object.keys(m.cleared || {}).length;
  const daily = m.daily
    ? { last: m.daily.last, count: m.daily.count, mech: m.daily.mech, passive: m.daily.passive, host: m.daily.host }
    : null;

  const metaLines = [
    `光粒子：${m.light}`,
    `已解锁人间体：${unlockedHosts} 位`,
    `通关记录：${clearedCount} 条`,
    daily
      ? `每日签到：${daily.last}，累计 ${daily.count} 次（机体券 ${daily.mech} · 被动券 ${daily.passive} · 人间体券 ${daily.host}）`
      : '每日签到：暂无记录',
  ];
  if (m.ultraLight?.used) metaLines.push(`奥特之光：已使用（${m.ultraLight.name || '无名'}）`);
  if (m.redeemedCodes?.length) metaLines.push(`已兑换兑换码：${m.redeemedCodes.length} 个`);

  const saveLines = [];
  let saveInfo = null;
  const rawRun = isPlain(save) && isPlain(save.run) ? save.run : null;
  if (!rawRun) {
    saveLines.push('本局作战：无（备份不含本局存档）');
  } else {
    const run = rawRun;
    const scenario = (db?.scenarios || []).find((s) => s.id === run.scenarioId) || null;
    const host = (db?.config?.protagonists || []).find((p) => p.id === run.protagonist) || null;
    const mech = (db?.config?.mechs || []).find((x) => x.id === run.mechId) || null;
    const actId = Array.isArray(run.actIds) ? run.actIds[run.actIndex] : '';
    const act = (db?.acts || []).find((a) => a.id === actId) || null;
    const floor = Array.isArray(run.path) ? run.path.length : 0;
    const scenarioName = scenario?.name || run.scenarioId || '未知剧本';
    const hostName =
      run.protagonist === 'custom' ? run.name || host?.name || '自定义人间体' : host?.name || run.protagonist || '未知人间体';
    const mechName = mech?.name || run.mechId || '未知机体';
    const actName = act?.name || actId || '未知幕';
    const pending = pendingSummary(save.pending);
    saveLines.push(`本局作战：${scenarioName} · ${hostName} · ${mechName}`);
    saveLines.push(`进度：${actName}${floor ? ` · 已走 ${floor} 层` : ''}`);
    if (pending.type !== 'none') saveLines.push(pending.text);
    saveInfo = {
      hasSave: true,
      scenarioName,
      hostName,
      mechName,
      actName,
      floor,
      pendingType: pending.type,
      pendingText: pending.text,
      lines: saveLines.slice(),
    };
  }

  return {
    meta: {
      light: m.light,
      unlockedHosts,
      clearedCount,
      daily,
      ultraLightUsed: !!m.ultraLight?.used,
    },
    save: saveInfo,
    metaLines,
    saveLines,
    lines: [...metaLines, ...saveLines],
  };
}

// ---------- 本地读写 ----------

// 读当前 localStorage 里的 meta 与本局；能解析出多少算多少，供导出前展示和本地摘要使用。
export function readStoredState(storage = getStorage()) {
  const out = {
    hasMeta: false,
    hasSave: false,
    meta: emptyMeta(),
    save: null,
    metaError: '',
    saveError: '',
  };
  if (!storage) {
    out.metaError = '浏览器本地存储不可用';
    out.saveError = '浏览器本地存储不可用';
    return out;
  }
  let metaRaw = null;
  let saveRaw = null;
  try {
    metaRaw = storage.getItem(META_KEY);
    saveRaw = storage.getItem(SAVE_KEY);
  } catch (e) {
    out.metaError = '无法读取本地进度';
    out.saveError = '无法读取本地本局存档';
    return out;
  }

  if (metaRaw != null) {
    out.hasMeta = true;
    try {
      const parsed = JSON.parse(metaRaw);
      if (!isPlain(parsed)) throw new Error('bad meta');
      out.meta = normalizeMeta(parsed);
    } catch (e) {
      out.metaError = '本地 meta 存档损坏';
    }
  }
  if (saveRaw != null) {
    out.hasSave = true;
    try {
      const parsed = JSON.parse(saveRaw);
      if (!isPlain(parsed) || !isPlain(parsed.run)) throw new Error('bad save');
      out.save = parsed;
    } catch (e) {
      out.saveError = '本地本局存档损坏';
    }
  }
  return out;
}

// 事务写入：先保留旧值；任一步失败（包括写入后回读校验）都恢复到导入前的两份原始字符串。
export function applyBackup(parsed, { storage = getStorage() } = {}) {
  if (!parsed || parsed.ok !== true || !isPlain(parsed.meta)) {
    return fail('备份尚未通过校验，不能导入。');
  }
  if (!storage) return fail('当前环境不支持本地存储，无法导入存档。');

  let prevMeta;
  let prevSave;
  try {
    prevMeta = storage.getItem(META_KEY);
    prevSave = storage.getItem(SAVE_KEY);
  } catch (e) {
    return fail('无法读取当前存档，已取消导入。');
  }

  const metaText = JSON.stringify(parsed.meta);
  const savePayload = isPlain(parsed.save)
    ? { at: parsed.save.at, run: parsed.save.run, pending: parsed.save.pending == null ? null : parsed.save.pending }
    : null;
  const saveText = savePayload ? JSON.stringify(savePayload) : null;

  const restore = () => {
    let ok = true;
    try {
      storage.removeItem(META_KEY);
      storage.removeItem(SAVE_KEY);
      if (prevMeta != null) storage.setItem(META_KEY, prevMeta);
      if (prevSave != null) storage.setItem(SAVE_KEY, prevSave);
      const nowMeta = storage.getItem(META_KEY);
      const nowSave = storage.getItem(SAVE_KEY);
      if (prevMeta == null ? nowMeta != null : nowMeta !== prevMeta) ok = false;
      if (prevSave == null ? nowSave != null : nowSave !== prevSave) ok = false;
    } catch (e) {
      ok = false;
    }
    return ok;
  };

  try {
    if (saveText == null) storage.removeItem(SAVE_KEY);
    else storage.setItem(SAVE_KEY, saveText);
    storage.setItem(META_KEY, metaText);
    const nowSave = storage.getItem(SAVE_KEY);
    const nowMeta = storage.getItem(META_KEY);
    if (nowMeta !== metaText) throw new Error('进度写入后回读不一致');
    if (saveText == null ? nowSave != null : nowSave !== saveText) throw new Error('本局写入后回读不一致');
    return { ok: true };
  } catch (e) {
    const rolledBack = restore();
    return {
      ok: false,
      rolledBack,
      error: rolledBack
        ? '写入本地存储失败，已回滚到导入前的存档。'
        : '写入本地存储失败，且未能完整恢复导入前的存档。',
    };
  }
}

// parse + apply 的便捷组合；需要“先摘要再确认”的界面请分开调用两个函数。
export function importBackupText(text, { db, storage } = {}) {
  const parsed = parseBackup(text, { db });
  if (!parsed.ok) return parsed;
  const applied = applyBackup(parsed, { storage });
  if (!applied.ok) return applied;
  return { ...parsed, applied: true };
}
