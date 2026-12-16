import { h } from '../dom.js';
import { toast, setModal } from '../components.js';
import { META_KEY, normalizeMeta, saveMeta } from '../../core/meta.js';
import { WEEK, TICKETS, localDay, login, choices, redeem } from '../../core/daily.js';

// 不把尚未成功写入本地的奖励显示为已获得，也不覆盖其他窗口刚写入的进度。
function commit(app, draft) {
  try {
    const raw = localStorage.getItem(META_KEY);
    const disk = normalizeMeta(raw ? JSON.parse(raw) : null);
    if (JSON.stringify(disk) !== JSON.stringify(normalizeMeta(app.meta))) {
      toast('存档已在其他窗口变更，请刷新后再试');
      return false;
    }
    if (saveMeta(draft)) {
      app.meta = draft;
      return true;
    }
  } catch { /* 本地存储被禁用或旧存档无法读取 */ }
  toast('无法保存登录奖励，请检查设备存储后重试');
  return false;
}

export function checkLogin(app) {
  if (app.meta.daily?.last >= localDay()) return;
  const draft = normalizeMeta(app.meta);
  const reward = login(draft);
  if (!reward || !commit(app, draft)) return;
  toast(`登录第 ${reward.day} 天 · 光粒子 +${reward.light}${reward.ticket ? ` · ${TICKETS[reward.ticket]} ×1` : ''}`);
}

export function openDaily(app) {
  checkLogin(app);
  setModal(app, { title: '每日登录', build: () => calendar(app) });
}

function calendar(app) {
  const d = app.meta.daily;
  const count = d?.count || 0;
  const completed = count ? (count - 1) % WEEK.length + 1 : 0;
  const today = d?.last === localDay();
  return h('div', { class: 'daily-panel' },
    h('div', { class: 'daily-status' },
      h('b', {}, `第 ${Math.ceil(count / WEEK.length) || 1} 轮 · ${completed} / 7`),
      today ? `今日已领取 · 光粒子 +${WEEK[completed - 1].light}` : d ? `上次领取：${d.last}，请检查设备日期` : '尚未领取'),
    h('div', { class: 'daily-grid' }, WEEK.map(({ light, ticket }, i) => {
      const current = today && i === completed - 1;
      return h('div', { class: `daily-day${current ? ' current' : i < completed ? ' done' : ''}` },
        h('span', {}, `第 ${i + 1} 天`), h('strong', {}, `✦ ${light}`),
        h('small', {}, ticket ? TICKETS[ticket] : '光粒子'),
        h('span', {}, current ? '今日 ✓' : i < completed ? '已领 ✓' : i === completed ? '下次登录' : '待领取'));
    })),
    h('div', {}, '每天首次登录自动领取，按设备当地零点换日。漏登不清零，第 7 天后重新循环。'),
    h('b', {}, '我的自选券 · 跨轮保留'),
    h('div', { class: 'daily-tickets' }, Object.entries(TICKETS).map(([kind, name]) =>
      h('button', { class: 'btn gold', disabled: !d?.[kind], onclick: () => pick(app, kind) },
        `${name} ×${d?.[kind] || 0}${d?.[kind] ? ' · 使用' : ''}`))),
    h('div', {}, '晋升券可为已开放的人间体升级一阶机体或解锁下一项被动；尚未解锁的人间体会在解锁后生效。自选券可永久解锁一位已开放的人间体。'));
}

function pick(app, kind, selected = null) {
  setModal(app, { title: TICKETS[kind], build: () => {
    const options = choices(app.meta, app.db, kind);
    return h('div', { class: 'daily-panel' },
      selected ? h('b', {}, `${selected.name} · ${selected.detail}`) :
        options.length ? '选择目标，再确认使用。不会消耗光粒子。' : '暂无可选目标。券会保留，可以稍后再来。',
      selected ? h('button', { class: 'btn gold', onclick: () => {
        const draft = normalizeMeta(app.meta);
        const result = redeem(draft, app.db, kind, selected.id);
        if (!result.ok) return toast(result.reason);
        if (!commit(app, draft)) return;
        openDaily(app);
        toast(`${selected.name} · ${selected.detail}`);
      } }, '确认使用 1 张') : options.map((item) => h('button', {
        class: 'btn daily-choice', onclick: () => pick(app, kind, item),
      }, `${item.name} · ${item.detail}`)),
      h('button', { class: 'btn ghost', onclick: () => selected ? pick(app, kind) : openDaily(app) }, '返回'));
  } });
}
