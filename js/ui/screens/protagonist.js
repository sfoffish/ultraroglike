// 选择人间体：转轮式档案，一次看一位，左右翻页（点击箭头 / 拖动 / 方向键）。
import { h } from '../dom.js';
import { currentMech, unlockedPassives, protagonistUnlocked, orderedProtagonists } from '../../core/meta.js';

function lockNote(p) {
  if (p.locked) return p.lockNote || '内容制作中';
  return `未解锁 · ${p.unlockCost || 0} 光粒子`;
}

function profileCard(app, p, ctx) {
  const { info, owned, mech, unlocked } = ctx;
  const L = { mech: '机体', fuel: '燃油', ...(p.labels || {}) };
  // 自定义主角可以用玩家自己上传的头像
  const art = p.custom ? app.meta?.customArt || '' : p.art;
  const card = h(
    'div',
    { class: `protagonist-card host-card ${unlocked ? '' : 'locked'}` },
    art
      ? h('img', { class: 'protagonist-art', src: art, alt: '' })
      : null,
    h('div', { class: 'protagonist-glyph' }, p.glyph),
    h('div', { class: 'protagonist-name' }, p.name),
    h('div', { class: 'protagonist-title' }, p.title || '人间体'),
    h('div', { class: 'protagonist-desc' }, p.desc),
    h(
      'div',
      { class: 'proto-mech' },
      h('div', { class: 'pm-head' }, `${p.custom || p.summon ? '道具' : p.ultraman ? '变身器' : '道具'} · ${p.device || '待补'}`),
      h(
        'div',
        { class: 'pm-stats' },
        p.custom
          ? '形态 · 出击时选择奥特曼'
          : p.summon
            ? `召唤之后 · ${p.ultraman || '怪兽'}`
            : p.ultraman
              ? `变身之后 · ${p.ultraman}`
              : '形态 · 不变身'
      ),
      mech
        ? h('div', { class: 'pm-stats' }, `${L.mech} · ${mech.name}　耐久 ${mech.maxHp} · 能量 ${mech.energy} · 抽 ${mech.draw} · ${L.fuel} ${mech.fuelBase}`)
        : h('div', { class: 'pm-stats' }, p.custom ? `${L.mech} · 出击时自由选择` : `${L.mech} · 尚未配置`),
      mech && mech.assist
        ? h('div', { class: 'pm-assist' }, h('b', {}, `协战 · ${mech.assist.name}`), h('span', {}, `　${mech.assist.desc}`))
        : null
    ),
    (p.passives || []).length
      ? h(
          'div',
          { class: 'passive-list' },
          ...p.passives.map((key) => {
            const meta2 = info[key] || { name: key, desc: '' };
            const has = owned.has(key);
            return h(
              'div',
              { class: `passive-item ${has ? '' : 'locked'}` },
              h('b', {}, meta2.name + (has ? '' : ' · 未解锁')),
              h('span', {}, meta2.desc)
            );
          })
        )
      : h('div', { class: 'passive-list host-empty' }, h('div', { class: 'passive-item' }, '这一位人间体的专属被动还在制作中。'))
  );
  // 锁定角标放在滚动容器外面，卡片内容再长也不会挡住它
  return h(
    'div',
    { class: 'host-card-wrap' },
    unlocked ? null : h('div', { class: 'host-lock' }, lockNote(p)),
    card
  );
}

// 拖动 / 滑动翻页
function attachSwipe(app, el) {
  let startX = null;
  let dx = 0;
  el.addEventListener('pointerdown', (e) => {
    startX = e.clientX;
    dx = 0;
    el.classList.add('dragging');
    try {
      el.setPointerCapture?.(e.pointerId);
    } catch {
      /* 合成事件下拿不到指针捕获，忽略即可 */
    }
  });
  el.addEventListener('pointermove', (e) => {
    if (startX == null) return;
    dx = e.clientX - startX;
    el.style.transform = `translateX(${Math.max(-90, Math.min(90, dx * 0.35))}px)`;
  });
  const settle = () => {
    if (startX == null) return;
    el.classList.remove('dragging');
    el.style.transform = '';
    const moved = dx;
    startX = null;
    dx = 0;
    if (Math.abs(moved) > 40) app.cycleHost(moved < 0 ? 1 : -1);
  };
  el.addEventListener('pointerup', (e) => {
    if (startX != null) dx = e.clientX - startX;
    settle();
  });
  el.addEventListener('pointercancel', () => {
    startX = null;
    dx = 0;
    el.classList.remove('dragging');
    el.style.transform = '';
  });
}

export function protagonistScreen(app) {
  const meta = app.meta || { protagonists: {} };
  // 已解锁的人间体排在转轮前面
  const list = orderedProtagonists(meta, app.db);
  const info = app.db.config.passiveInfo || {};
  const idx = Math.min(Math.max(app.hostIndex || 0, 0), list.length - 1);
  const p = list[idx];
  const unlocked = protagonistUnlocked(meta, app.db, p.id);
  const ctx = {
    info,
    owned: new Set(unlockedPassives(meta, app.db, p.id)),
    mech: currentMech(meta, app.db, p.id),
    unlocked,
  };

  const viewport = h('div', { class: 'host-viewport' }, profileCard(app, p, ctx));
  attachSwipe(app, viewport);

  return h(
    'div',
    { class: 'screen center-screen protagonist-screen' },
    h('h2', { class: 'panel-title', style: { marginBottom: '12px' } }, '选择人间体'),
    h(
      'div',
      { class: 'host-stage' },
      h('button', { class: 'host-nav', 'aria-label': '上一位', onclick: () => app.cycleHost(-1) }, '‹'),
      viewport,
      h('button', { class: 'host-nav', 'aria-label': '下一位', onclick: () => app.cycleHost(1) }, '›')
    ),
    h(
      'div',
      { class: 'host-meta' },
      h('span', { class: 'host-count' }, `${idx + 1} / ${list.length}`),
      h('span', { class: 'host-tip' }, '方向键或拖动可翻页')
    ),
    h(
      'div',
      { class: 'host-actions' },
      h('button', { class: 'btn ghost', onclick: () => app.toMenu() }, '返回'),
      h(
        'button',
        {
          class: 'btn primary',
          disabled: !unlocked,
          onclick: unlocked ? () => app.chooseProtagonist(p.id) : null,
        },
        unlocked ? '就是他' : p.locked ? '内容制作中' : '未解锁'
      )
    )
  );
}
