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
      h('div', { class: 'panel-sub' }, `${run.mechName}的装甲上还带着怪兽的血。维修班正在等你。`),
      h(
        'div',
        { class: 'rest-options' },
        h(
          'div',
          { class: `rest-card ${canHeal ? '' : 'disabled'}`, onclick: canHeal ? () => app.restHeal() : null },
          h('div', { class: 'r-glyph' }, '修'),
          h('div', { class: 'r-title' }, '全面维修'),
          h('div', { class: 'r-desc' }, canHeal ? `回复 ${amount} 点耐久。` : `${run.labels?.mech || '机体'}完好，无需维修。`)
        ),
        h(
          'div',
          { class: 'rest-card', onclick: () => app.restUpgrade() },
          h('div', { class: 'r-glyph' }, '强'),
          h('div', { class: 'r-title' }, '进行强化'),
          h('div', { class: 'r-desc' }, '不维修，改为在机库里强化一次。')
        )
      )
    )
  );
}
