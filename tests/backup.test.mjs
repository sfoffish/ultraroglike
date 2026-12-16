// 存档导入导出核心独立测试：不依赖浏览器，运行：node --test tests/backup.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDatabase } from '../js/core/data.js';
import { Run } from '../js/core/run.js';
import { emptyMeta, normalizeMeta, META_KEY, META_VERSION } from '../js/core/meta.js';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  SAVE_KEY,
  applyBackup,
  buildBackup,
  importBackupText,
  parseBackup,
  readStoredState,
  serializeBackup,
  summarizeState,
  validateBackup,
} from '../js/core/backup.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios']) raw[name] = read(name);
const db = buildDatabase(raw);

const NOW = Date.UTC(2026, 11, 15, 4, 30, 0);
const AT = NOW - 5000;

function metaFixture(extra = {}) {
  return normalizeMeta({
    v: META_VERSION,
    light: 480,
    protagonists: {
      daigo: { unlocked: true, owned: ['falcon1', 'falcon2'], passives: ['ancient_gene'] },
      shin: { unlocked: true, owned: ['eagle_alpha'], passives: ['immortal_asuka'] },
    },
    cleared: { 'glory:normal': true, 'frontier:normal': true },
    ultraLight: { used: true, name: '星野', host: 'daigo', at: NOW - 1000 },
    menuHero: { id: 'tiga', art: 'assets/art/tiga_multi.png', title: 'ULTRAMAN TIGA', sub: 'MULTI TYPE' },
    daily: { last: '2026-12-15', count: 6, mech: 1, passive: 2, host: 0 },
    ...extra,
  });
}

function runFixture(opts = {}) {
  const run = new Run(db, 424242, {
    protagonist: opts.protagonist || 'daigo',
    bonds: opts.bonds || ['rena'],
    mechId: opts.mechId || 'falcon1',
    scenarioId: opts.scenarioId || 'glory',
    difficulty: opts.difficulty || 'normal',
  });
  if (opts.travel !== false) {
    const first = run.availableNodes()[0];
    if (first) run.travel(first);
  }
  return run;
}

function saveFixture(pending = { light: 12 }, opts = {}) {
  const run = runFixture(opts);
  if (opts.mutateRun) opts.mutateRun(run);
  return { at: AT, run: run.toJSON(), pending };
}

function documentFixture(overrides = {}) {
  return { meta: metaFixture(), save: saveFixture(), gameVersion: '0.2.4', now: NOW, ...overrides };
}

function failMessage(text) {
  const parsed = parseBackup(text, { db });
  assert.equal(parsed.ok, false, `应当拒绝：${text.slice(0, 120)}`);
  assert.equal(typeof parsed.error, 'string');
  assert.ok(parsed.error.length > 0);
  return parsed.error;
}

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  const store = {
    data,
    rejectSet: null,
    silentSet: null,
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      const text = String(value);
      if (store.rejectSet && store.rejectSet(key, text)) {
        const err = new Error('quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
      if (store.silentSet && store.silentSet(key, text)) return;
      data.set(key, text);
    },
    removeItem(key) {
      data.delete(key);
    },
  };
  return store;
}

test('备份 key 与版本常量', () => {
  assert.equal(SAVE_KEY, 'ultraman_tiga.run.v2');
  assert.equal(BACKUP_FORMAT, 'ultraroglike-backup');
  assert.equal(BACKUP_VERSION, 1);
});

test('导出 → 解析：meta、本局 run、rescue pending 与每日签到完整往返', () => {
  const text = serializeBackup(documentFixture());
  const parsed = parseBackup(text, { db });
  assert.equal(parsed.ok, true, parsed.error);
  assert.equal(parsed.backup.format, BACKUP_FORMAT);
  assert.equal(parsed.backup.version, BACKUP_VERSION);
  assert.equal(parsed.backup.exportedAt, new Date(NOW).toISOString());
  assert.equal(parsed.backup.gameVersion, '0.2.4');

  assert.equal(parsed.meta.v, META_VERSION);
  assert.equal(parsed.meta.light, 480);
  assert.deepEqual(parsed.meta.daily, { last: '2026-12-15', count: 6, mech: 1, passive: 2, host: 0 });
  assert.equal(parsed.meta.protagonists.daigo.unlocked, true);
  assert.equal(parsed.save.pending.light, 12);
  assert.equal(parsed.save.at, AT);
  assert.equal(parsed.save.run.mechId, 'falcon1');
  assert.equal(parsed.save.run.path.length, 1);

  assert.ok(parsed.summary.lines.some((line) => line.includes('光粒子：480')));
  assert.ok(parsed.summary.lines.some((line) => line.includes('每日签到：2026-12-15，累计 6 次（机体券 1 · 被动券 2 · 人间体券 0）')));
  assert.ok(parsed.summary.lines.some((line) => line.includes('本局作战：致以辉煌的人')));
  assert.ok(parsed.summary.lines.some((line) => line.includes('待选择：道中变身回队 / 脱离')));
});

test('导出 → 解析：关底奖励 pending 可恢复，摘要标明待领取', () => {
  const pending = { reward: { budget: 80, isBoss: true, isElite: false, repair: 4, light: 18 } };
  const text = serializeBackup(documentFixture({ save: saveFixture(pending) }));
  const parsed = parseBackup(text, { db });
  assert.equal(parsed.ok, true, parsed.error);
  assert.deepEqual(parsed.save.pending, pending);
  assert.ok(parsed.summary.lines.some((line) => line.includes('待领取：首领战利品（经费 +80）')));
});

test('meta 可以没有 daily；buildBackup 会规范化 meta', () => {
  const rawMeta = { ...emptyMeta(), light: 5, protagonists: {}, cleared: {}, daily: undefined };
  const doc = buildBackup({ meta: rawMeta, save: null, now: NOW });
  assert.equal(doc.save, null);
  assert.equal('daily' in doc.meta, false, '没有签到时不必凭空造出 daily 字段');
  const parsed = validateBackup(doc, { db });
  assert.equal(parsed.ok, true, parsed.error);
  assert.ok(parsed.summary.lines.some((line) => line === '每日签到：暂无记录'));
  assert.ok(parsed.summary.lines.some((line) => line.includes('本局作战：无')));
});

test('严格校验：格式、版本、顶层结构与 meta 字段', () => {
  const base = JSON.parse(serializeBackup(documentFixture()));

  assert.match(failMessage(''), /备份内容|粘贴/);
  assert.match(failMessage('{'), /JSON/);
  assert.match(failMessage('[]'), /JSON 对象/);
  assert.match(failMessage(JSON.stringify({ ...base, format: 'other' })), /format/);
  assert.match(failMessage(JSON.stringify({ ...base, version: 2 })), /更新/);
  assert.match(failMessage(JSON.stringify({ ...base, version: 0 })), /版本/);
  assert.match(failMessage(JSON.stringify({ ...base, exportedAt: '昨天' })), /导出时间/);

  const noSave = { ...base };
  delete noSave.save;
  assert.match(failMessage(JSON.stringify(noSave)), /save/);
  assert.match(failMessage(JSON.stringify({ ...base, meta: null })), /meta/);
  assert.match(failMessage(JSON.stringify({ ...base, meta: { ...base.meta, v: 99 } })), /meta 版本/);
  assert.match(failMessage(JSON.stringify({ ...base, meta: { ...base.meta, light: -1 } })), /meta\.light/);
  assert.match(failMessage(JSON.stringify({ ...base, meta: { ...base.meta, protagonists: { daigo: { unlocked: 'yes', owned: [], passives: [] } } } })), /unlocked/);
  assert.match(failMessage(JSON.stringify({ ...base, meta: { ...base.meta, cleared: { 'glory:normal': false } } })), /cleared/);
  assert.match(failMessage(JSON.stringify({ ...base, meta: { ...base.meta, ultraLight: { used: true, name: 'x', host: '', at: -1 } } })), /ultraLight/);
});

test('严格校验：daily 可缺，但存在时五个字段必须完整合法', () => {
  const base = JSON.parse(serializeBackup(documentFixture()));
  const withDaily = (daily) => JSON.stringify({ ...base, meta: { ...base.meta, daily } });

  assert.match(failMessage(withDaily({ last: '2026-02-30', count: 1, mech: 0, passive: 0, host: 0 })), /last/);
  assert.match(failMessage(withDaily({ last: '2026/12/15', count: 1, mech: 0, passive: 0, host: 0 })), /last/);
  assert.match(failMessage(withDaily({ last: '2026-12-15', count: 0, mech: 0, passive: 0, host: 0 })), /count/);
  assert.match(failMessage(withDaily({ last: '2026-12-15', count: 1, mech: 0, passive: 0 })), /host/);
  assert.match(failMessage(withDaily({ last: '2026-12-15', count: 1, mech: -1, passive: 0, host: 0 })), /mech/);
  assert.match(failMessage(withDaily({ last: '2026-12-15', count: 1, mech: 0, passive: 1.5, host: 0 })), /passive/);
  assert.match(failMessage(withDaily('bad')), /daily/);

  const noDaily = { ...base, meta: { ...base.meta } };
  delete noDaily.meta.daily;
  assert.equal(parseBackup(JSON.stringify(noDaily), { db }).ok, true, '缺 daily 的旧进度也可导入');
});

test('严格校验：本局 run 的版本、引用与地图必须可恢复', () => {
  const base = JSON.parse(serializeBackup(documentFixture()));
  const variant = (mutate) => {
    const copy = structuredClone(base);
    mutate(copy.save.run);
    return JSON.stringify(copy);
  };

  assert.match(failMessage(variant((run) => { run.v = 1; })), /版本|损坏|恢复/);
  assert.match(failMessage(variant((run) => { run.scenarioId = 'no_such_scenario'; })), /剧本/);
  assert.match(failMessage(variant((run) => { run.protagonist = 'no_such_host'; })), /人间体/);
  assert.match(failMessage(variant((run) => { run.mechId = 'no_such_mech'; })), /机体/);
  assert.match(failMessage(variant((run) => { run.actIds = ['no_such_act']; })), /幕/);
  assert.match(failMessage(variant((run) => { run.actIndex = 99; })), /幕/);
  assert.match(failMessage(variant((run) => { run.deck[0].id = 'no_such_card'; })), /卡组/);
  assert.match(failMessage(variant((run) => { run.current = 'no_such_node'; })), /当前位置/);
  assert.match(failMessage(variant((run) => { delete run.maps[0].rows; })), /地图|损坏|恢复/);
  assert.match(failMessage(variant((run) => { run.maps[0].rows[0][0].next = ['not_in_map']; })), /地图|路线/);

  const noDb = validateBackup(base, {});
  assert.equal(noDb.ok, false);
  assert.match(noDb.error, /游戏数据/);
});

test('严格校验：pending 只允许 rescue / reward 两种形状，且 reward 必须能对上当前地图节点', () => {
  const withPending = (pending, mutateRun) => {
    const save = saveFixture(pending);
    if (mutateRun) mutateRun(save.run);
    return serializeBackup(documentFixture({ save }));
  };

  assert.match(failMessage(withPending({ foo: 1 })), /pending/);
  assert.match(failMessage(withPending({ light: -3 })), /光粒子/);
  assert.match(failMessage(withPending({ light: 1, reward: {} })), /pending/);
  assert.match(failMessage(withPending({ reward: null })), /奖励/);
  assert.match(failMessage(withPending({ reward: { budget: 80, isBoss: true, isElite: false, repair: 4 } })), /光粒子|维修|奖励/);
  assert.match(failMessage(withPending({ reward: { budget: -1, isBoss: true, isElite: false, repair: 4, light: 18 } })), /经费/);
  assert.match(
    failMessage(withPending({ reward: { budget: 80, isBoss: true, isElite: false, repair: 4, light: 18 } }, (run) => { run.current = null; })),
    /地图节点/
  );
});

test('摘要同时覆盖 meta 与当前本局，并提示缺失的存档', () => {
  const meta = metaFixture({ light: 77, daily: undefined });
  delete meta.daily;
  const summary = summarizeState({ meta, save: null, db });
  assert.equal(summary.meta.light, 77);
  assert.equal(summary.meta.daily, null);
  assert.ok(summary.metaLines.includes('每日签到：暂无记录'));
  assert.ok(summary.saveLines.some((line) => line.includes('本局作战：无')));
  assert.equal(summary.save, null);
});

test('readStoredState：读取、空存档与损坏数据', () => {
  const store = memoryStorage({
    [META_KEY]: JSON.stringify(metaFixture()),
    [SAVE_KEY]: JSON.stringify(saveFixture()),
  });
  const state = readStoredState(store);
  assert.equal(state.hasMeta, true);
  assert.equal(state.hasSave, true);
  assert.equal(state.metaError, '');
  assert.equal(state.saveError, '');
  assert.deepEqual(state.meta.daily, { last: '2026-12-15', count: 6, mech: 1, passive: 2, host: 0 });
  assert.equal(state.save.pending.light, 12);

  const blank = readStoredState(memoryStorage());
  assert.equal(blank.hasMeta, false);
  assert.equal(blank.hasSave, false);
  assert.equal(blank.save, null);
  assert.equal('daily' in blank.meta, false);

  const broken = readStoredState(memoryStorage({ [META_KEY]: '{', [SAVE_KEY]: '[]' }));
  assert.equal(broken.hasMeta, true);
  assert.equal(broken.hasSave, true);
  assert.match(broken.metaError, /损坏/);
  assert.match(broken.saveError, /损坏/);
  assert.equal(broken.save, null);
  assert.equal(broken.meta.light, 0);
});

test('applyBackup：成功替换 meta 与本局；meta-only 备份清除本局', () => {
  const parsed = parseBackup(serializeBackup(documentFixture()), { db });
  assert.equal(parsed.ok, true, parsed.error);
  const oldMeta = JSON.stringify({ v: 1, light: 1, protagonists: {}, cleared: {} });
  const oldSave = JSON.stringify({ at: 1, run: { fake: true }, pending: null });
  const store = memoryStorage({ [META_KEY]: oldMeta, [SAVE_KEY]: oldSave });

  const result = applyBackup(parsed, { storage: store });
  assert.equal(result.ok, true, result.error);
  const storedMeta = JSON.parse(store.getItem(META_KEY));
  const storedSave = JSON.parse(store.getItem(SAVE_KEY));
  assert.equal(storedMeta.light, 480);
  assert.deepEqual(storedMeta.daily, { last: '2026-12-15', count: 6, mech: 1, passive: 2, host: 0 });
  assert.equal(storedSave.pending.light, 12);
  assert.equal(storedSave.run.mechId, 'falcon1');

  const metaOnlyDoc = documentFixture({ meta: metaFixture({ light: 9 }), save: null });
  const metaOnly = parseBackup(serializeBackup(metaOnlyDoc), { db });
  assert.equal(metaOnly.ok, true, metaOnly.error);
  const cleared = applyBackup(metaOnly, { storage: store });
  assert.equal(cleared.ok, true, cleared.error);
  assert.equal(store.getItem(SAVE_KEY), null, '备份不含本局时应清掉旧本局');
  assert.equal(JSON.parse(store.getItem(META_KEY)).light, 9);
});

test('applyBackup：写入失败回滚两把 key；写入后被静默改坏也能回滚', () => {
  const parsed = parseBackup(serializeBackup(documentFixture()), { db });
  assert.equal(parsed.ok, true, parsed.error);
  const oldMeta = JSON.stringify({ v: 1, light: 1, protagonists: {}, cleared: {} });
  const oldSave = JSON.stringify({ at: 1, run: { fake: true }, pending: null });

  // 1) 本局新数据写失败（第一把 key 就失败）
  const failSave = memoryStorage({ [META_KEY]: oldMeta, [SAVE_KEY]: oldSave });
  failSave.rejectSet = (key, value) => key === SAVE_KEY && value !== oldSave;
  const res1 = applyBackup(parsed, { storage: failSave });
  assert.equal(res1.ok, false);
  assert.equal(res1.rolledBack, true);
  assert.equal(failSave.getItem(META_KEY), oldMeta);
  assert.equal(failSave.getItem(SAVE_KEY), oldSave);

  // 2) 本局写入成功、meta 新数据写失败（跨 key 回滚）
  const newMetaText = JSON.stringify(parsed.meta);
  const failMeta = memoryStorage({ [META_KEY]: oldMeta, [SAVE_KEY]: oldSave });
  failMeta.rejectSet = (key, value) => key === META_KEY && value === newMetaText;
  const res2 = applyBackup(parsed, { storage: failMeta });
  assert.equal(res2.ok, false);
  assert.equal(res2.rolledBack, true);
  assert.equal(failMeta.getItem(META_KEY), oldMeta);
  assert.equal(failMeta.getItem(SAVE_KEY), oldSave);
  assert.deepEqual(JSON.parse(failMeta.getItem(SAVE_KEY)), JSON.parse(oldSave));

  // 3) setItem 不报错但悄悄没写进去：回读校验失败后回滚
  const silent = memoryStorage({ [META_KEY]: oldMeta, [SAVE_KEY]: oldSave });
  silent.silentSet = (key, value) => key === SAVE_KEY && value !== oldSave;
  const res3 = applyBackup(parsed, { storage: silent });
  assert.equal(res3.ok, false);
  assert.equal(res3.rolledBack, true);
  assert.equal(silent.getItem(META_KEY), oldMeta);
  assert.equal(silent.getItem(SAVE_KEY), oldSave);
});

test('applyBackup：meta-only 导入失败也会把旧本局恢复；完全不支持存储时明确报错', () => {
  const metaOnly = parseBackup(
    serializeBackup(documentFixture({ meta: metaFixture({ light: 321 }), save: null })),
    { db }
  );
  assert.equal(metaOnly.ok, true, metaOnly.error);
  const oldMeta = JSON.stringify({ v: 1, light: 1, protagonists: {}, cleared: {} });
  const oldSave = JSON.stringify(saveFixture());
  const store = memoryStorage({ [META_KEY]: oldMeta, [SAVE_KEY]: oldSave });
  store.rejectSet = (key, value) => key === META_KEY && value === JSON.stringify(metaOnly.meta);
  const res = applyBackup(metaOnly, { storage: store });
  assert.equal(res.ok, false);
  assert.equal(res.rolledBack, true);
  assert.equal(store.getItem(META_KEY), oldMeta);
  assert.equal(store.getItem(SAVE_KEY), oldSave, '清掉本局之后失败，必须把旧本局补回来');

  const none = applyBackup(metaOnly, { storage: null });
  assert.equal(none.ok, false);
  assert.match(none.error, /本地存储/);
});

test('importBackupText：校验、写入一步完成；校验失败不会触碰本地存档', () => {
  const text = serializeBackup(documentFixture());
  const store = memoryStorage();
  const res = importBackupText(text, { db, storage: store });
  assert.equal(res.ok, true, res.error);
  assert.equal(res.applied, true);
  assert.equal(JSON.parse(store.getItem(SAVE_KEY)).pending.light, 12);

  const store2 = memoryStorage({ [META_KEY]: 'keep-meta', [SAVE_KEY]: 'keep-save' });
  const bad = importBackupText('{bad', { db, storage: store2 });
  assert.equal(bad.ok, false);
  assert.equal(store2.getItem(META_KEY), 'keep-meta');
  assert.equal(store2.getItem(SAVE_KEY), 'keep-save');
});

test('界面入口：js/ui/screens/backup.js 导出 openBackup(app)', async () => {
  const mod = await import('../js/ui/screens/backup.js');
  assert.equal(typeof mod.openBackup, 'function');
});
