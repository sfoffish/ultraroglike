// 版本检测（纯逻辑，不碰 DOM）：本地 version.json 说明「我是谁」，远端同名文件说明「最新是谁」。
// 远端地址按顺序试，全挂就当没网——静默跳过，绝不能影响开局。
// 界面部分在 js/ui/update.js。

// 打包进客户端的那份，随 index.html 同级放在站点根目录。
export const LOCAL_VERSION_PATH = 'version.json';

// 依次尝试，先到先得。jsDelivr 是国内最容易通的；Release 资产永远指向最新且不吃 CDN 缓存；raw 兜底。
export const REMOTE_SOURCES = [
  'https://cdn.jsdelivr.net/gh/sfoffish/ultraroglike@main/version.json',
  'https://github.com/sfoffish/ultraroglike/releases/latest/download/version.json',
  'https://raw.githubusercontent.com/sfoffish/ultraroglike/main/version.json',
];

// 同一台机器 6 小时内只问一次远端。
export const CHECK_INTERVAL = 6 * 60 * 60 * 1000;
export const STORAGE_KEY = 'ultraman_tiga.update.v1';

// 拿不到 version.json 时的兜底，保证界面还能显示版本位。
export const FALLBACK_VERSION = Object.freeze({
  version: '0.0.0',
  code: 0,
  date: '',
  minVersion: '0.0.0',
  notes: [],
  apk: '',
  web: '',
});

// '0.3.0' / 'v0.3' / '0.3.0-beta.1' → [0,3,0]
export function parseVersion(text) {
  if (typeof text !== 'string') return [];
  const core = text.trim().replace(/^v/i, '').split(/[+-]/)[0];
  return core.split('.').map((seg) => {
    const n = parseInt(seg.replace(/[^\d]/g, ''), 10);
    return Number.isFinite(n) ? n : 0;
  });
}

// 返回 1 / 0 / -1，缺位按 0 补（0.3 等于 0.3.0）。
export function compareVersions(a, b) {
  const x = parseVersion(a);
  const y = parseVersion(b);
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

// 把远端/本地拿到的任意 JSON 收敛成固定结构，脏数据直接判空。
export function normalizeVersion(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const version = String(raw.version == null ? '' : raw.version).trim();
  if (!version) return null;
  // 没写 minVersion 表示「不强制」；写超了（高于本次版本）按本次版本封顶
  let minVersion = typeof raw.minVersion === 'string' ? raw.minVersion.trim() : '';
  if (!minVersion) minVersion = '0.0.0';
  if (compareVersions(minVersion, version) > 0) minVersion = version;
  return {
    version,
    code: Number(raw.code) || 0,
    date: typeof raw.date === 'string' ? raw.date : '',
    minVersion,
    notes: Array.isArray(raw.notes) ? raw.notes.filter((n) => typeof n === 'string' && n.trim()) : [],
    apk: typeof raw.apk === 'string' ? raw.apk : '',
    web: typeof raw.web === 'string' ? raw.web : '',
  };
}

function safeStorage(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage || null;
  } catch (e) {
    return null;
  }
}

export function readCache(storage) {
  const store = safeStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data.at !== 'number') return null;
    const info = normalizeVersion(data.info);
    if (!info) return null;
    return { at: data.at, info };
  } catch (e) {
    return null;
  }
}

export function writeCache(at, info, storage) {
  const store = safeStorage(storage);
  if (!store) return;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify({ at, info }));
  } catch (e) {
    // 隐私模式 / 配额满：忽略，下次再试
  }
}

// 读本地 version.json（站点根目录，随包发布）。
export async function loadLocalVersion({ fetchImpl = globalThis.fetch, baseUrl = '' } = {}) {
  if (typeof fetchImpl !== 'function') return null;
  try {
    const res = await fetchImpl(`${baseUrl}${LOCAL_VERSION_PATH}`, { cache: 'no-store' });
    if (!res || !res.ok) return null;
    return normalizeVersion(await res.json());
  } catch (e) {
    return null;
  }
}

// 逐个源试；每个源单独计时，超时就换下一个。全失败返回 null。
export async function fetchLatestVersion({
  fetchImpl = globalThis.fetch,
  sources = REMOTE_SOURCES,
  timeout = 4000,
} = {}) {
  if (typeof fetchImpl !== 'function') return null;
  for (const url of sources) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeout) : null;
    try {
      const res = await fetchImpl(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
      if (!res || !res.ok) continue;
      const info = normalizeVersion(await res.json());
      if (info) return { ...info, source: url };
    } catch (e) {
      // 换下一个源
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  return null;
}

function decide(current, latest, { checkedAt, cached }) {
  const cmp = compareVersions(latest.version, current.version);
  const belowMin = compareVersions(current.version, latest.minVersion) < 0;
  let status = 'latest';
  if (cmp > 0) status = 'update';
  else if (cmp < 0) status = 'ahead';
  return {
    status, // update：有新版本 / latest：已是最新 / ahead：本地比远端还新（开发版）
    force: status === 'update' && belowMin, // 低于远端要求的最低版本 → 必须更新
    current,
    latest,
    checkedAt,
    cached,
  };
}

// 对外主入口。force=true 时跳过缓存直接问远端（手动点「检查更新」用）。
export async function checkForUpdate(current, { force = false, storage, now = Date.now(), ...options } = {}) {
  const cur = normalizeVersion(current) || { ...FALLBACK_VERSION };
  if (!force) {
    const hit = readCache(storage);
    if (hit && now - hit.at >= 0 && now - hit.at < CHECK_INTERVAL) {
      return decide(cur, hit.info, { checkedAt: hit.at, cached: true });
    }
  }
  const latest = await fetchLatestVersion(options);
  if (!latest) {
    return { status: 'unknown', force: false, current: cur, latest: null, checkedAt: now, cached: false };
  }
  writeCache(now, latest, storage);
  return decide(cur, latest, { checkedAt: now, cached: false });
}
