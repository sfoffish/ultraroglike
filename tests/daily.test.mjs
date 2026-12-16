import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDatabase } from '../js/core/data.js';
import { emptyMeta, normalizeMeta, protagonistUnlocked } from '../js/core/meta.js';
import { WEEK, localDay, login, choices, redeem } from '../js/core/daily.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = {};
for (const name of ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts']) {
  raw[name] = JSON.parse(fs.readFileSync(path.join(root, 'data', `${name}.json`), 'utf8'));
}
const db = buildDatabase(raw);

const atNoon = (offset) => new Date(2026, 11, 10 + offset, 12, 0, 0);
const daigo = db.config.protagonists.find((p) => p.id === 'daigo');
const firstMech = daigo.mechs[0];
const secondMech = daigo.mechs[1];
const firstPassive = daigo.passives[0];
const secondPassive = daigo.passives[1];

test('每日登录：连续七天循环领取光粒子与三张自选券', () => {
  const meta = emptyMeta();
  const expected = [30, 40, 50, 60, 70, 80, 100];
  for (let i = 0; i < 7; i++) {
    const reward = login(meta, atNoon(i));
    assert.equal(reward.day, i + 1);
    assert.equal(reward.light, expected[i]);
    assert.equal(reward.ticket, i === 2 ? 'mech' : i === 4 ? 'passive' : i === 6 ? 'host' : undefined);
  }
  assert.equal(meta.light, expected.reduce((a, b) => a + b, 0));
  assert.deepEqual(meta.daily, {
    last: localDay(atNoon(6)),
    count: 7,
    mech: 1,
    passive: 1,
    host: 1,
  });
  assert.equal(login(meta, atNoon(6)), null, '同一天不会重复领取');
  const day8 = login(meta, atNoon(7));
  assert.equal(day8.day, 1, '第八天从第一天重新循环');
  assert.equal(day8.light, WEEK[0].light);
  assert.equal(meta.daily.count, 8);
  assert.equal(meta.daily.host, 1, '跨轮保留未使用的券');
});

test('每日登录：漏登不清零，日期倒退不补发', () => {
  const meta = emptyMeta();
  assert.equal(login(meta, atNoon(0)).day, 1);
  const missed = login(meta, atNoon(10));
  assert.equal(missed.day, 2, '中间漏登六天仍接着第二天');
  assert.equal(meta.daily.count, 2);
  assert.equal(login(meta, atNoon(9)), null, '日期倒退不发放奖励');
  assert.equal(meta.light, WEEK[0].light + WEEK[1].light);
});

test('每日登录：跨月仍按设备本地日历日换日', () => {
  const meta = emptyMeta();
  login(meta, new Date(2026, 11, 31, 23, 59, 59));
  const next = login(meta, new Date(2027, 0, 1, 0, 0, 1));
  assert.equal(next.day, 2);
  assert.equal(meta.daily.last, '2027-01-01');
});

test('每日登录记录：normalizeMeta 保留合法记录并剔除非法记录', () => {
  const meta = normalizeMeta({
    light: 12,
    daily: { last: '2026-12-15', count: 6, mech: 1, passive: 2, host: 0 },
  });
  assert.deepEqual(meta.daily, { last: '2026-12-15', count: 6, mech: 1, passive: 2, host: 0 });

  for (const daily of [
    { last: '2026-02-30', count: 1, mech: 0, passive: 0, host: 0 },
    { last: '2026-12-15', count: 0, mech: 0, passive: 0, host: 0 },
    { last: '2026-12-15', count: 1.5, mech: 0, passive: 0, host: 0 },
  ]) {
    assert.equal(normalizeMeta({ daily }).daily, undefined);
  }
  assert.deepEqual(
    normalizeMeta({ daily: { last: '2026-12-15', count: 1, mech: -1, passive: 2, host: 'x' } }).daily,
    { last: '2026-12-15', count: 1, mech: 0, passive: 2, host: 0 },
    '单张券的脏数据不丢弃整份登录记录'
  );
});

test('自选晋升：新存档也能为尚未解锁的人间体使用机体券，解锁后保留进度', () => {
  const meta = emptyMeta();
  meta.daily = { last: '2026-12-12', count: 3, mech: 1, passive: 0, host: 0 };
  const option = choices(meta, db, 'mech').find((x) => x.id === 'daigo');
  assert.ok(option, '尚未解锁的人间体也可以选择');
  assert.match(option.detail, /解锁后生效/);
  assert.match(option.detail, /T2/);

  const result = redeem(meta, db, 'mech', 'daigo');
  assert.equal(result.ok, true);
  assert.equal(meta.light, 0, '晋升券不消耗光粒子');
  assert.equal(meta.daily.mech, 0);
  assert.equal(protagonistUnlocked(meta, db, 'daigo'), false, '机体券不会直接解锁人间体');
  assert.deepEqual(meta.protagonists.daigo.owned, [firstMech, secondMech]);

  const hostTicket = { ...meta.daily, host: 1 };
  meta.daily = hostTicket;
  assert.equal(redeem(meta, db, 'host', 'daigo').ok, true);
  assert.equal(protagonistUnlocked(meta, db, 'daigo'), true);
  assert.deepEqual(meta.protagonists.daigo.owned, [firstMech, secondMech], '解锁不会清掉已晋升的机体');
  assert.deepEqual(meta.protagonists.daigo.passives, [firstPassive]);
});

test('自选晋升：人间体券免费解锁下一项被动，解锁后保留已学被动', () => {
  const meta = emptyMeta();
  meta.daily = { last: '2026-12-14', count: 5, mech: 0, passive: 1, host: 0 };
  const option = choices(meta, db, 'passive').find((x) => x.id === 'daigo');
  assert.ok(option);
  assert.match(option.detail, /Lv\.1 → 2/);
  assert.ok(option.detail.includes(db.config.passiveInfo[secondPassive].name));

  const result = redeem(meta, db, 'passive', 'daigo');
  assert.equal(result.ok, true);
  assert.equal(meta.light, 0, '晋升券不消耗光粒子');
  assert.equal(meta.daily.passive, 0);
  assert.equal(protagonistUnlocked(meta, db, 'daigo'), false);
  assert.deepEqual(meta.protagonists.daigo.passives, [firstPassive, secondPassive]);
  assert.equal(choices(meta, db, 'passive').find((x) => x.id === 'daigo').detail.startsWith('Lv.2 → 3'), true);
});

test('自选人间体：自由选择一位永久解锁，不能重复解锁或消耗失败券', () => {
  const meta = emptyMeta();
  meta.daily = { last: '2026-12-16', count: 7, mech: 0, passive: 0, host: 2 };
  const hosts = choices(meta, db, 'host');
  assert.ok(hosts.some((x) => x.id === 'shin'));
  assert.ok(!hosts.some((x) => x.id === 'custom'), '自定义主角不需要解锁');

  const result = redeem(meta, db, 'host', 'shin');
  assert.equal(result.ok, true);
  assert.equal(meta.light, 0);
  assert.equal(meta.daily.host, 1);
  assert.equal(protagonistUnlocked(meta, db, 'shin'), true);

  const hostTicket = meta.daily.host;
  assert.equal(redeem(meta, db, 'host', 'shin').ok, false, '已解锁的人间体不可再次选择');
  assert.equal(meta.daily.host, hostTicket, '失败不会扣券');
  assert.equal(redeem(meta, db, 'host', 'no_such_host').ok, false);
  assert.equal(meta.daily.host, hostTicket);
});

test('自选晋升：没有券、目标已满级或目标不可用时不会改动进度', () => {
  const meta = emptyMeta();
  meta.daily = { last: '2026-12-15', count: 3, mech: 0, passive: 0, host: 0 };
  assert.equal(redeem(meta, db, 'mech', 'daigo').ok, false);
  assert.equal(redeem(meta, db, 'unknown', 'daigo').ok, false);
  assert.equal(meta.light, 0);
  assert.equal(meta.daily.mech, 0);

  const full = emptyMeta();
  full.protagonists.daigo = { unlocked: true, owned: [...daigo.mechs], passives: [...daigo.passives] };
  full.daily = { last: '2026-12-15', count: 7, mech: 2, passive: 2, host: 0 };
  assert.ok(!choices(full, db, 'mech').some((x) => x.id === 'daigo'));
  assert.ok(!choices(full, db, 'passive').some((x) => x.id === 'daigo'));
  assert.equal(redeem(full, db, 'mech', 'daigo').ok, false);
  assert.equal(redeem(full, db, 'passive', 'daigo').ok, false);
  assert.equal(full.daily.mech, 2);
  assert.equal(full.daily.passive, 2);
});
