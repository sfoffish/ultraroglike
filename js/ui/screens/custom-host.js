// 自定义人间体：玩家自己取名 + 挑一位奥特曼，之后进入羁绊选择。
import { h } from '../dom.js';
import { protagonistUnlocked } from '../../core/meta.js';

export function customHostScreen(app) {
  const db = app.db;
  const meta = app.meta || { protagonists: {} };
  // 只能选「已经解锁的人间体」的奥特曼
  const ultras = [
    ...new Set(
      (db.config.protagonists || [])
        .filter((p) => p.ultraman && p.ultraman.trim() && protagonistUnlocked(meta, db, p.id))
        .map((p) => p.ultraman)
    ),
  ];
  const name = app.customNameDraft ?? '';
  const picked = app.customUltraDraft || '';

  return h(
    'div',
    { class: 'screen center-screen custom-host-screen' },
    h('h2', { class: 'panel-title' }, '自定义人间体'),
    h(
      'div',
      { class: 'panel-sub' },
      '给自己起个名字，再挑一位要变身的奥特曼。羁绊完全随机，最多六位。'
    ),
    h(
      'div',
      { class: 'panel panel-wide custom-host-panel' },
      h('div', { class: 'custom-label' }, '你的名字'),
      h('input', {
        class: 'custom-name-input',
        type: 'text',
        maxlength: '8',
        placeholder: '最多 8 个字',
        value: name,
        oninput: (e) => {
          app.customNameDraft = e.target.value;
        },
      }),
      h('div', { class: 'custom-label' }, '变身的奥特曼'),
      h(
        'div',
        { class: 'ultra-pick-grid' },
        ...ultras.map((u) =>
          h(
            'button',
            {
              class: `ultra-pick ${picked === u ? 'active' : ''}`,
              onclick: () => {
                app.customUltraDraft = u;
                app.render();
              },
            },
            u
          )
        )
      ),
      h(
        'div',
        { class: 'custom-preview' },
        h('b', {}, (name || '').trim() || '你的名字'),
        h('span', {}, `　→　${picked || '还没选奥特曼'}`)
      ),
      h(
        'div',
        { class: 'host-actions' },
        h('button', { class: 'btn ghost', onclick: () => app.toMenu() }, '返回'),
        h('button', { class: 'btn primary', onclick: () => app.confirmCustomHost() }, '就他了')
      )
    )
  );
}
