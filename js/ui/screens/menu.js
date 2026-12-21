import { h } from '../dom.js';
import { currentMech, resolveMenuHero } from '../../core/meta.js';
import { updateBadge, manualCheck } from '../update.js';
import { openMenuHeroPicker } from './menu-hero.js';
import { ultraLightSeal } from './ultra-light.js';
import { openDaily } from './daily.js';
import { openBackup } from './backup.js';
import { openRedeem } from './redeem.js';

export function menuScreen(app) {
  const save = app.loadSaveMeta();
  const meta = app.meta || { light: 0, protagonists: {} };
  const mech = currentMech(meta, app.db, app.metaProtagonist || 'daigo');
  // 右侧立绘：默认迪迦，玩家换过就按 meta 里存的来（英文标题跟着图走）
  const hero = resolveMenuHero(meta, app.db);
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
  const daily = meta.daily;
  const tickets = daily ? daily.mech + daily.passive + daily.host : 0;
  actions.appendChild(h('div', { class: 'menu-tools' },
    h('button', { class: 'btn gold menu-redeem', onclick: () => openRedeem(app) }, '兑换码'),
    h('button', { class: 'btn gold', onclick: () => openDaily(app) }, '每日登录', tickets ? ` · ${tickets}券` : ''),
    h('button', { class: 'btn ghost', onclick: () => openBackup(app) }, '存档管理'),
    h('button', { class: 'btn ghost', onclick: () => app.openCodex() }, '图鉴'),
    h('button', { class: 'btn ghost', onclick: () => app.showHelp() }, '作战手册')));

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
      h(
        'h1',
        { class: 'menu-title' },
        h('span', {}, '光'),
        h('span', {}, '之'),
        h('span', {}, '羁'),
        h('span', {}, '绊'),
        h('span', {}, '：'),
        h('span', {}, '同'),
        h('span', {}, '行')
      ),
      h('div', { class: 'menu-sub' }, '飞燕与光 · 文字爬塔'),
      h('div', { style: { color: 'var(--ink-faint)', fontSize: '12px', letterSpacing: '6px', marginBottom: '18px' } }, '那一年，我们都变成了光'),
      h('div', { class: 'menu-rule' }),
      h(
        'div',
        { class: 'menu-meta' },
        h('span', { class: 'menu-meta-light' }, h('span', {}, '✦'), h('b', {}, meta.light || 0), h('em', {}, '光粒子')),
        h('span', { class: 'menu-meta-mech' }, mech ? `机体 · ${mech.name}` : '机体 · —')
      ),
      h(
        'div',
        { class: 'menu-main' },
        actions,
        // 奥特之光：独立入口，浮在按钮旁边，不跟它们排成一列
        h('div', { class: 'ultra-light-row' }, ultraLightSeal(app))
      ),
      // 窄屏没有右侧立绘：从这里换，标题跟着当前选择走
      h(
        'button',
        { class: 'menu-hero-entry', title: '更换开局立绘', onclick: () => openMenuHeroPicker(app) },
        h('span', {}, '开局立绘'),
        h('b', {}, hero.title),
        hero.sub ? h('em', {}, hero.sub) : null,
        h('i', {}, '更换')
      ),
      updateBadge(app),
      h('div', { class: 'menu-seed' }, '种子', seedInput),
      h('div', { class: 'menu-foot' }, '光粒子 · 机体分线 · 迪迦变身　·　', buildEl)
    ),
    h(
      'div',
      { class: 'menu-right' },
      h('img', {
        class: `menu-art${hero.isCustom ? ' custom' : ''}`,
        src: hero.art,
        alt: hero.isCustom ? '自己上传的开局立绘' : hero.label || hero.name,
        title: '点击更换开局立绘',
        onclick: () => openMenuHeroPicker(app),
      }),
      h('div', { class: 'menu-art-fade' }),
      h('button', { class: 'menu-art-pick', onclick: () => openMenuHeroPicker(app) }, '更换立绘'),
      h(
        'div',
        { class: `menu-art-caption${hero.title.length > 18 ? ' long' : ''}` },
        h('b', {}, hero.title),
        hero.sub ? h('span', {}, hero.sub) : null
      )
    )
  );
}
