import { h } from '../dom.js';

export function bondScreen(app) {
  const protagonist = app.pendingProtagonist || 'daigo';
  const bond = app.db.bondList.filter((b) => (b.protagonist || 'daigo') === protagonist);
  return h(
    'div',
    { class: 'screen center-screen bond-screen' },
    h('h2', { class: 'panel-title', style: { marginBottom: '4px' } }, '选择羁绊'),
    h('div', { class: 'panel-sub' }, '出击前，选一位最信任的人。之后还能在事件中招募更多羁绊。'),
    h(
      'div',
      { class: 'panel panel-wide', style: { padding: '22px 24px' } },
      h(
        'div',
        { class: 'bond-grid' },
        ...bond.map((b) =>
          h(
            'button',
            { class: 'bond-card', onclick: () => app.chooseBond(b.id) },
            h('div', { class: 'bond-glyph' }, b.glyph),
            h('div', { class: 'bond-name' }, b.name),
            h('div', { class: 'bond-role' }, b.role),
            h('div', { class: 'bond-desc' }, b.desc)
          )
        )
      ),
      h(
        'div',
        { style: { textAlign: 'center', marginTop: '18px' } },
        h('button', { class: 'btn ghost', onclick: () => app.toMenu() }, '返回')
      )
    )
  );
}
