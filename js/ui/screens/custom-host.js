// 自定义人间体：玩家自己取名 + 挑一位奥特曼与一台已解锁的机体，之后进入羁绊选择。
import { h } from '../dom.js';
import { protagonistUnlocked, unlockedMechIds } from '../../core/meta.js';

function field(label, note, select) {
  return h(
    'div',
    { class: 'custom-field' },
    h('div', { class: 'custom-label' }, label),
    select,
    note ? h('div', { class: 'custom-note' }, note) : null
  );
}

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
  // 机体从所有已解锁人间体名下的机体里选
  const mechIds = unlockedMechIds(meta, db);
  const mechs = mechIds.map((id) => db.config.mechs.find((m) => m.id === id)).filter(Boolean);

  const name = app.customNameDraft ?? '';
  const ultra = ultras.includes(app.customUltraDraft) ? app.customUltraDraft : ultras[0] || '';
  const mechId = mechs.some((m) => m.id === app.customMechDraft) ? app.customMechDraft : mechs[0]?.id || '';

  const ultraSelect = h(
    'select',
    {
      class: 'custom-select',
      onchange: (e) => {
        app.customUltraDraft = e.target.value;
        app.render();
      },
    },
    ...ultras.map((u) => h('option', { value: u, selected: u === ultra ? 'selected' : null }, u))
  );

  const mechSelect = h(
    'select',
    {
      class: 'custom-select',
      onchange: (e) => {
        app.customMechDraft = e.target.value;
        app.render();
      },
    },
    ...mechs.map((m) =>
      h(
        'option',
        { value: m.id, selected: m.id === mechId ? 'selected' : null },
        `T${m.tier} ${m.name}　耐久 ${m.maxHp} · 能量 ${m.energy} · 抽 ${m.draw} · 燃油 ${m.fuelBase}`
      )
    )
  );

  const pickedMech = mechs.find((m) => m.id === mechId);

  return h(
    'div',
    { class: 'screen center-screen custom-host-screen' },
    h('h2', { class: 'panel-title' }, '自定义人间体'),
    h(
      'div',
      { class: 'panel-sub' },
      '给自己起个名字，再挑一位要变身的奥特曼和一台机体。羁绊完全随机，最多六位。'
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
      field('变身的奥特曼', `已解锁的可选 ${ultras.length} 位`, ultraSelect),
      field(
        '驾驶的机体',
        mechs.length ? `已解锁 ${mechs.length} 台 · 按机体自身的耐久与卡组出击` : '还没有可用的机体',
        mechSelect
      ),
      h(
        'div',
        { class: 'custom-preview' },
        h('b', {}, (name || '').trim() || '你的名字'),
        h('span', {}, `　→　${ultra || '还没选奥特曼'}`),
        h('span', {}, `　·　${pickedMech ? pickedMech.name : '还没选机体'}`)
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
