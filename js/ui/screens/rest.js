import { h } from '../dom.js';

export function restScreen(app) {
  const run = app.run;
  const amount = run.restHealAmount();
  const canHeal = run.vehicleHp < run.vehicleMaxHp;

  return h(
    'div',
    { class: 'screen center-screen' },
    h(
      'div',
      { class: 'panel panel-wide' },
      h('h2', { class: 'panel-title' }, '机库维修'),
      h('div', { class: 'panel-sub' }, '飞燕一号的装甲上还带着怪兽的血。维修班正在等你。'),
      h(
        'div',
        { class: 'rest-options' },
        h(
          'div',
          { class: `rest-card ${canHeal ? '' : 'disabled'}`, onclick: canHeal ? () => app.restHeal() : null },
          h('div', { class: 'r-glyph' }, '修'),
          h('div', { class: 'r-title' }, '全面维修'),
          h('div', { class: 'r-desc' }, canHeal ? `回复 ${amount} 点耐久。` : '机体完好，无需维修。')
        ),
        h(
          'div',
          { class: 'rest-card', onclick: () => app.leaveRest() },
          h('div', { class: 'r-glyph' }, '发'),
          h('div', { class: 'r-title' }, '立即出击'),
          h('div', { class: 'r-desc' }, '不修了，直接赶下一场。')
        )
      )
    )
  );
}
