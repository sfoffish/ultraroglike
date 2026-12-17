// 选择人间体：转轮式档案，一次看一位，左右翻页（点击箭头 / 拖动 / 方向键）。
// 本篇声明了 freeHosts 的人间体，没解锁也能免费试用：只有第一条被动与初始机体。
import { h } from '../dom.js';
import {
  currentMech,
  unlockedPassives,
  protagonistUnlocked,
  orderedProtagonists,
  canTrialHost,
  freeHostIds,
  trialLoadout,
} from '../../core/meta.js';
import { openUltraLight } from './ultra-light.js';

function lockNote(p) {
  if (p.locked) return p.lockNote || '内容制作中';
  return `未解锁 · ${p.unlockCost || 0} 光粒子`;
}

function profileCard(app, p, ctx) {
  const { info, owned, mech, unlocked, trial, declared } = ctx;
  const L = { mech: '机体', fuel: '燃油', ...(p.labels || {}) };
  // 自定义主角可以用玩家自己上传的头像
  const art = p.custom ? app.meta?.customArt || '' : p.art;
  const card = h(
    'div',
    { class: `protagonist-card host-card ${unlocked ? '' : trial ? 'trial' : 'locked'}` },
    art
      ? h('img', { class: 'protagonist-art', src: art, alt: '' })
      : null,
    h('div', { class: 'protagonist-glyph' }, p.glyph),
    h('div', { class: 'protagonist-name' }, p.name),
    h('div', { class: 'protagonist-title' }, p.title || '人间体'),
    trial
      ? h('div', { class: 'host-trial-note' }, '本篇免费试用：只有第一条被动与初始等级的机体，本局结束不会留下解锁。')
      : null,
    declared && !trial && !unlocked
      ? h('div', { class: 'host-trial-note muted' }, '本篇名单里有这位，但内容还在制作中，暂时不能试用。')
      : null,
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
      mech && mech.desc
        ? h('div', { class: 'pm-assist' }, h('b', {}, '机体说明'), h('span', {}, `　${mech.desc}`))
        : null,
      mech && mech.erosion
        ? h('div', { class: 'pm-assist' }, h('b', {}, `固有机制 · ${mech.erosion.name || '阿米巴侵蚀'}`), h('span', {}, `　${mech.erosion.desc || ''}`))
        : null,
      mech && mech.assist
        ? h('div', { class: 'pm-assist' }, h('b', {}, `协战 · ${mech.assist.name}`), h('span', {}, `　${mech.assist.desc}`))
        : null,
      mech && mech.assistSeparated
        ? h(
            'div',
            { class: 'pm-assist' },
            h('b', {}, `分离协战 · ${mech.assistSeparated.name}`),
            h('span', {}, `　${mech.assistSeparated.desc}`)
          )
        : null,
      mech && mech.assistAlt
        ? h(
            'div',
            { class: 'pm-assist' },
            h('b', {}, `协战（另一模式） · ${mech.assistAlt.name}`),
            h('span', {}, `　${mech.assistAlt.desc || ''}`)
          )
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
  const badge = unlocked
    ? null
    : trial
      ? h('div', { class: 'host-lock trial' }, '本篇试用 · 仅初始机体')
      : h('div', { class: 'host-lock' }, declared ? '本篇可试用 · 内容制作中' : lockNote(p));
  return h('div', { class: 'host-card-wrap' }, badge, card);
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
  const scenarioId = app.pendingScenario || '';
  // 已解锁的排前面，本篇能试用的其次
  const list = orderedProtagonists(meta, app.db, scenarioId);
  const info = app.db.config.passiveInfo || {};
  const idx = Math.min(Math.max(app.hostIndex || 0, 0), list.length - 1);
  const p = list[idx];
  const unlocked = protagonistUnlocked(meta, app.db, p.id);
  const trial = canTrialHost(meta, app.db, scenarioId, p.id);
  const declared = freeHostIds(app.db, scenarioId).includes(p.id);
  const load = trial ? trialLoadout(app.db, p.id) : null;
  const ctx = {
    info,
    owned: new Set(load ? load.passives : unlockedPassives(meta, app.db, p.id)),
    mech: load ? load.mech : currentMech(meta, app.db, p.id),
    unlocked,
    trial,
    declared,
  };
  // 本篇一位能用的人间体都没有（新存档又还没用过奥特之光）：给个去处
  const anyPlayable = list.some(
    (x) => !x.custom && (protagonistUnlocked(meta, app.db, x.id) || canTrialHost(meta, app.db, scenarioId, x.id))
  );

  const viewport = h('div', { class: 'host-viewport' }, profileCard(app, p, ctx));
  attachSwipe(app, viewport);

  // 出击按钮：已解锁 → 就是他；本篇可试用 → 试用出击；其余按光粒子解锁
  const cost = p.unlockCost || 0;
  const affordable = (meta.light || 0) >= cost;
  let label = '内容制作中';
  let onclick = null;
  let disabled = true;
  if (unlocked) {
    label = '就是他';
    disabled = false;
    onclick = () => app.chooseProtagonist(p.id);
  } else if (trial) {
    label = '试用出击';
    disabled = false;
    onclick = () => app.chooseProtagonist(p.id, true);
  } else if (!p.locked) {
    label = cost ? `解锁 · ${cost} 光粒子` : '解锁';
    disabled = !affordable;
    onclick = affordable ? () => app.buyProtagonist(p.id) : null;
  }

  return h(
    'div',
    { class: 'screen center-screen protagonist-screen' },
    h('h2', { class: 'panel-title', style: { marginBottom: '12px' } }, '选择人间体'),
    anyPlayable
      ? null
      : h(
          'div',
          { class: 'host-trial-hint' },
          h('span', {}, '本篇没有可免费试用的人间体，先用主菜单的「奥特之光」换一位。'),
          h('button', { class: 'btn ghost', onclick: () => openUltraLight(app) }, '去奥特之光')
        ),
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
          disabled,
          title: !unlocked && !trial && !p.locked && !affordable ? `光粒子不足（需要 ${cost}）` : null,
          onclick,
        },
        label
      )
    )
  );
}
