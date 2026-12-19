import { h } from '../dom.js';

export function rewardScreen(app) {
  const payload = app.payload || {};
  const reward = payload.reward;
  const node = payload.node;
  if (!reward) return h('div', { class: 'screen' }, '无奖励');
  const title =
    node?.type === 'boss' ? '敌酋击破' : node?.type === 'elite' ? '强敌击破' : node?.type === 'treasure' ? '补给回收' : '作战结束';
  const sub =
    node?.type === 'treasure' ? '从废墟里翻出来的物资，能换不少经费' : '基地按战果批下的经费，够做一些改造了';

  return h(
    'div',
    { class: 'screen center-screen' },
    h(
      'div',
      { class: 'panel panel-wide', style: { maxWidth: '720px' } },
      h('h2', { class: 'panel-title' }, title),
      h('div', { class: 'panel-sub' }, sub),
      h('div', { class: 'reward-budget' }, h('div', { class: 'n' }, `+${reward.budget}`), h('div', { class: 'l' }, '经费')),
      reward.light
        ? h('div', { class: 'reward-light' }, h('span', {}, '✦'), h('b', {}, `+${reward.light}`), h('em', {}, reward.rescued ? '本战累计光粒子 · 回队保留' : '光粒子 · 本局结束结算'))
        : null,
      h('div', { class: 'hint', style: { textAlign: 'center', marginBottom: reward.repair ? '6px' : '22px' } },
        `当前经费 ${app.run.budget} · 耐久 ${app.run.vehicleHp} / ${app.run.vehicleMaxHp}`),
      reward.repair
        ? h('div', { class: 'hint', style: { textAlign: 'center', marginBottom: '20px', color: 'var(--green)' } },
            `战地维修 +${reward.repair} 耐久`)
        : null,
      h(
        'div',
        { class: 'reward-actions' },
        h('button', { class: 'btn primary', onclick: () => app.finishReward() }, '返回地图')
      )
    )
  );
}
