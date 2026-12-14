import { h } from '../dom.js';

export function finalPrepScreen(app) {
  const run = app.run;
  const enc = app.payload?.enc;
  return h(
    'div',
    { class: 'screen center-screen final-prep-screen' },
    h(
      'div',
      { class: 'panel', style: { maxWidth: '620px' } },
      h('h2', { class: 'panel-title' }, '最终整备'),
      h('p', { class: 'panel-sub' }, `即将迎战「${enc?.name || '邪神加坦杰厄'}」。这是最后的整备机会。`),
      h(
        'div',
        { class: 'prep-stats' },
        h('div', {}, `${run.labels?.mech || '机体'}耐久 ${run.vehicleHp} / ${run.vehicleMaxHp}`),
        h('div', {}, `经费 ${run.budget}`),
        h('div', {}, `羁绊 ${run.bonds.length} 人 · 已进阶 ${run.bondAbilities.length} 人`)
      ),
      h(
        'div',
        { class: 'prep-actions' },
        h('button', { class: 'btn', onclick: () => app.prepUpgrade() }, '进行强化'),
        h('button', { class: 'btn primary', onclick: () => app.startFinalBattle() }, '出击')
      ),
      h(
        'p',
        { class: 'hint', style: { textAlign: 'center', marginTop: '14px' } },
        '整备会打开强化界面，可花经费升级机体、锻炼人间体、解锁羁绊能力；返回后即可出击。'
      )
    )
  );
}
