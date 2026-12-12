import { h } from '../dom.js';
import { currentMech } from '../../core/meta.js';
import { updateBadge, manualCheck } from '../update.js';

export function menuScreen(app) {
  const save = app.loadSaveMeta();
  const meta = app.meta || { light: 0, protagonists: {} };
  const mech = currentMech(meta, app.db, app.metaProtagonist || 'daigo');
  // 版本号来自 version.json（随包发布），点一下可以手动查更新
  const ver = app.version || null;
  const buildText = ver && ver.version ? `build ${ver.date || '—'} · v${ver.version}` : 'build 2026-12-11 · 60';
  const buildEl = h('span', { class: 'menu-build', title: '点击检查更新', onclick: () => manualCheck(app) }, buildText);

  const actions = h('div', { class: 'menu-actions' });
  actions.appendChild(h('button', { class: 'btn primary', onclick: () => app.startNewRun() }, '新的出击'));
  if (save) {
    actions.appendChild(
      h('button', { class: 'btn', onclick: () => app.continueRun() }, `继续作战 · ${save.actName} 第 ${save.floor} 层`)
    );
  }
  actions.appendChild(h('button', { class: 'btn gold', onclick: () => app.openMeta() }, '强化'));
  actions.appendChild(h('button', { class: 'btn ghost', onclick: () => app.openCodex() }, '图鉴'));
  actions.appendChild(h('button', { class: 'btn ghost', onclick: () => app.showHelp() }, '作战手册'));

  const seedInput = h('input', {
    type: 'text',
    id: 'seed-input',
    name: 'seed',
    placeholder: '留空随机',
    value: app.seedInput || '',
    oninput: (e) => (app.seedInput = e.target.value),
  });

  return h(
    'div',
    { class: 'screen menu' },
    h(
      'div',
      { class: 'menu-left' },
      h('h1', { class: 'menu-title' }, h('span', {}, '光'), h('span', {}, '之'), h('span', {}, '羁'), h('span', {}, '绊')),
      h('div', { class: 'menu-sub' }, '飞燕与光 · 文字爬塔'),
      h('div', { style: { color: 'var(--ink-faint)', fontSize: '12px', letterSpacing: '6px', marginBottom: '18px' } }, '那一年，我们都变成了光'),
      h('div', { class: 'menu-rule' }),
      h(
        'div',
        { class: 'menu-meta' },
        h('span', { class: 'menu-meta-light' }, h('span', {}, '✦'), h('b', {}, meta.light || 0), h('em', {}, '光粒子')),
        h('span', { class: 'menu-meta-mech' }, mech ? `机体 · ${mech.name}` : '机体 · —')
      ),
      actions,
      updateBadge(app),
      h('div', { class: 'menu-seed' }, '种子', seedInput),
      h('div', { class: 'menu-foot' }, '光粒子 · 机体分线 · 迪迦变身　·　', buildEl)
    ),
    h(
      'div',
      { class: 'menu-right' },
      h('img', { class: 'menu-art', src: 'assets/art/tiga_multi.png', alt: '' }),
      h('div', { class: 'menu-art-fade' }),
      h('div', { class: 'menu-art-caption' }, h('b', {}, 'ULTRAMAN TIGA'), h('span', {}, 'MULTI TYPE'))
    )
  );
}
