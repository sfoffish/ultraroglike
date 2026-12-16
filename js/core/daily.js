import {
  awardLight, currentMech, nextMech, nextPassive, protagonistUnlocked,
  unlockPassive, unlockProtagonist, upgradeMech, unlockedPassives,
} from './meta.js';

export const WEEK = [
  { light: 30 }, { light: 40 }, { light: 50, ticket: 'mech' }, { light: 60 },
  { light: 70, ticket: 'passive' }, { light: 80 }, { light: 100, ticket: 'host' },
];
export const TICKETS = { mech: '机体晋升券', passive: '人间体晋升券', host: '人间体自选券' };

// 按设备的本地日历日计算，不要求相邻两次登录间隔 24 小时。
export function localDay(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function login(meta, now) {
  const today = localDay(now);
  const d = meta.daily || { count: 0, mech: 0, passive: 0, host: 0 };
  if (d.last && d.last >= today) return null;
  const index = d.count % WEEK.length;
  const { light, ticket } = WEEK[index];
  meta.daily = { ...d, last: today, count: d.count + 1 };
  if (ticket) meta.daily[ticket]++;
  awardLight(meta, light);
  return { day: index + 1, light, ticket };
}

export function choices(meta, db, kind) {
  const options = [];
  for (const p of db.config.protagonists) {
    if (p.locked) continue;
    const owned = protagonistUnlocked(meta, db, p.id);
    let detail;
    if (kind === 'host' && !owned && !p.custom) detail = `永久解锁 · ${p.ultraman}`;
    if (kind === 'mech') {
      const next = nextMech(meta, db, p.id);
      if (next) {
        const current = currentMech(meta, db, p.id);
        detail = `${current.name} → ${next.name}（T${next.tier}）${owned ? '' : ' · 解锁后生效'}`;
      }
    }
    if (kind === 'passive') {
      const key = nextPassive(meta, db, p.id);
      const level = unlockedPassives(meta, db, p.id).length;
      if (key) detail = `Lv.${level} → ${level + 1} · ${db.config.passiveInfo[key]?.name || key}${owned ? '' : ' · 解锁后生效'}`;
    }
    if (detail) options.push({ id: p.id, name: p.custom ? '自定义主角' : p.name, detail });
  }
  return options;
}

export function redeem(meta, db, kind, id) {
  if (!(meta.daily?.[kind] > 0)) return { ok: false, reason: '没有可用的自选券' };
  if (!choices(meta, db, kind).some((item) => item.id === id)) return { ok: false, reason: '当前目标不可用' };
  const grant = { mech: upgradeMech, passive: unlockPassive, host: unlockProtagonist }[kind];
  const result = grant(meta, db, id, { free: true });
  if (result.ok) meta.daily[kind]--;
  return result;
}
