// 版本检测核心逻辑的单元测试。跑法：npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHECK_INTERVAL,
  STORAGE_KEY,
  compareVersions,
  parseVersion,
  normalizeVersion,
  readCache,
  checkForUpdate,
} from '../js/core/update.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => map,
  };
}

// 模拟一个总是返回同一份 version.json 的远端
function fakeFetch(info) {
  const fn = async () => {
    fn.calls += 1;
    return { ok: true, json: async () => info };
  };
  fn.calls = 0;
  return fn;
}

test('parseVersion 去掉前缀与预发布后缀', () => {
  assert.deepEqual(parseVersion('v0.3.0'), [0, 3, 0]);
  assert.deepEqual(parseVersion('0.3.0-beta.1'), [0, 3, 0]);
  assert.deepEqual(parseVersion('1.2'), [1, 2]);
  assert.deepEqual(parseVersion(''), [0]);
  assert.deepEqual(parseVersion(null), []);
});

test('compareVersions 按段比较、缺位补 0', () => {
  assert.equal(compareVersions('0.3.0', '0.2.9'), 1);
  assert.equal(compareVersions('0.2.0', '0.3.0'), -1);
  assert.equal(compareVersions('v0.3.0', '0.3.0'), 0);
  assert.equal(compareVersions('0.3', '0.3.0'), 0);
  assert.equal(compareVersions('0.10.0', '0.9.9'), 1);
});

test('normalizeVersion 收敛结构、拒绝脏数据', () => {
  assert.equal(normalizeVersion(null), null);
  assert.equal(normalizeVersion({}), null);
  assert.equal(normalizeVersion({ version: '   ' }), null);

  const info = normalizeVersion({ version: '0.3.0', code: '3', notes: ['a', '', 1], apk: 'x' });
  assert.equal(info.version, '0.3.0');
  assert.equal(info.code, 3);
  assert.deepEqual(info.notes, ['a']);
  assert.equal(info.minVersion, '0.0.0'); // 没写 minVersion 视为不强制
  assert.equal(info.web, '');

  // 高于本次版本的最低要求没意义，按本次版本封顶
  assert.equal(normalizeVersion({ version: '0.3.0', minVersion: '0.9.0' }).minVersion, '0.3.0');
});

test('checkForUpdate 发现新版本并写缓存', async () => {
  const storage = memoryStorage();
  const fetchImpl = fakeFetch({ version: '0.3.0', date: '2026-12-12', notes: ['飞鸟四机实装'] });
  const res = await checkForUpdate({ version: '0.2.0' }, { fetchImpl, storage });

  assert.equal(res.status, 'update');
  assert.equal(res.force, false);
  assert.equal(res.cached, false);
  assert.equal(res.latest.version, '0.3.0');
  assert.equal(fetchImpl.calls, 1);
  assert.ok(readCache(storage), '应该写入缓存');
  assert.ok(storage.dump().has(STORAGE_KEY));
});

test('缓存期内不重复请求远端', async () => {
  const storage = memoryStorage();
  const fetchImpl = fakeFetch({ version: '0.3.0' });
  const first = await checkForUpdate({ version: '0.2.0' }, { fetchImpl, storage });
  const second = await checkForUpdate({ version: '0.2.0' }, { fetchImpl, storage });

  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.equal(second.status, 'update');
  assert.equal(fetchImpl.calls, 1, '第二次应该命中缓存');
});

test('force 时越过缓存重新请求', async () => {
  const storage = memoryStorage();
  const fetchImpl = fakeFetch({ version: '0.2.0' });
  await checkForUpdate({ version: '0.2.0' }, { fetchImpl, storage });
  const res = await checkForUpdate({ version: '0.2.0' }, { fetchImpl, storage, force: true });

  assert.equal(fetchImpl.calls, 2);
  assert.equal(res.status, 'latest');
  assert.equal(res.cached, false);
});

test('本地比远端新时是 ahead，不是 update', async () => {
  const fetchImpl = fakeFetch({ version: '0.2.0' });
  const res = await checkForUpdate({ version: '0.3.0' }, { fetchImpl, storage: memoryStorage() });
  assert.equal(res.status, 'ahead');
  assert.equal(res.force, false);
});

test('低于远端最低版本 → 强制更新', async () => {
  const fetchImpl = fakeFetch({ version: '0.4.0', minVersion: '0.3.0' });
  const res = await checkForUpdate({ version: '0.2.0' }, { fetchImpl, storage: memoryStorage() });
  assert.equal(res.status, 'update');
  assert.equal(res.force, true);
});

test('所有远端都失败时返回 unknown，不抛异常', async () => {
  const fetchImpl = async () => {
    throw new Error('offline');
  };
  const res = await checkForUpdate({ version: '0.2.0' }, { fetchImpl, storage: memoryStorage() });
  assert.equal(res.status, 'unknown');
  assert.equal(res.latest, null);
  assert.equal(res.current.version, '0.2.0');
});

test('缓存过期后重新请求', async () => {
  const storage = memoryStorage();
  const fetchImpl = fakeFetch({ version: '0.3.0' });
  const now = Date.now();
  await checkForUpdate({ version: '0.2.0' }, { fetchImpl, storage, now });
  const res = await checkForUpdate(
    { version: '0.2.0' },
    { fetchImpl, storage, now: now + CHECK_INTERVAL + 1000 }
  );
  assert.equal(res.cached, false);
  assert.equal(fetchImpl.calls, 2);
});
