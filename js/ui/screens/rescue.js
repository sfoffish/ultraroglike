import { h } from '../dom.js';

// 道中机体坠毁、变身形态赢下战斗后的抉择：保留这一局回队，或带额外光粒子脱离。
export function rescueScreen(app) {
  const run = app.run;
  const payload = app.payload || {};
  if (!run) return h('div', { class: 'screen center-screen' }, h('div', { class: 'panel rescue-panel' }, '作战记录丢失。'));

  const maxHp = Math.max(0, Math.floor(Number(run.vehicleMaxHp) || 0));
  const rescueHp = Math.max(0, Math.floor(Number(run.rescueHp) || 0));
  const used = Math.max(0, Number(run.rescueCount) || 0);
  const limit = Math.max(0, Number(run.rescueLimit) || 0);
  const canReturn = used < limit;
  const battleLight = Math.max(0, Math.floor(Number(payload.light) || 0));
  const totalLight = Math.max(0, Math.floor(Number(run.lightEarned) || 0));
  const bonus = Math.max(0, Math.floor(Number(run.withdrawBonus()) || 0));
  const mechLabel = run.labels?.mech || '机体';
  const mechName = run.mechName || mechLabel;
  const tigaName = run.tigaName || '奥特曼';
  const node = run.currentNode || payload.node || null;
  const floor = node ? node.row + 1 : null;
  const floors = run.map?.floors;
  const floorText = floor != null ? `第 ${floor}${floors != null ? ` / ${floors}` : ''} 层` : '';
  const progress = [run.act?.name, floorText].filter(Boolean).join(' · ') || '道中';
  const returnState = canReturn
    ? `本局回队 ${used} / ${limit} 次已用 · 还可回队 ${limit - used} 次`
    : `本局回队 ${used} / ${limit} 次已用 · 回队机会已用完`;

  const stat = (label, value) => h('div', { class: 'rescue-stat' }, h('span', {}, label), h('b', {}, value));

  return h(
    'div',
    { class: 'screen center-screen rescue-screen' },
    h(
      'div',
      { class: 'panel rescue-panel' },
      h('div', { class: 'rescue-crest', 'aria-hidden': 'true' }, '✦'),
      h('h2', { class: 'panel-title rescue-title' }, '光未熄灭'),
      h(
        'div',
        { class: 'panel-sub rescue-lead' },
        `${mechName}在道中坠毁。${tigaName}接过这道光，替你赢下了这一战。现在，要怎么走下去？`
      ),
      h(
        'div',
        { class: 'rescue-stats' },
        stat(`${mechLabel}耐久`, `${Math.max(0, Number(run.vehicleHp) || 0)} / ${maxHp}`),
        stat('经费', `${run.budget ?? 0}`),
        stat('当前进度', progress)
      ),
      h(
        'div',
        { class: 'end-light rescue-light' },
        h('span', {}, '✦'),
        h('b', {}, `+${battleLight}`),
        h('em', {}, `本战光粒子 · 本局累计 ${totalLight}`)
      ),
      h(
        'div',
        { class: 'rescue-options' },
        h(
          'button',
          {
            class: `btn primary rescue-option rescue-return${canReturn ? '' : ' disabled'}`,
            disabled: !canReturn,
            onclick: canReturn ? () => app.resolveRescue('return') : null,
          },
          h('span', { class: 'rescue-option-kicker' }, '保留这一局'),
          h('span', { class: 'rescue-option-title' }, '挥手回队'),
          h(
            'span',
            { class: 'rescue-option-desc' },
            `回到队伍继续作战。${tigaName}的光会护住${mechLabel}：耐久恢复至 `,
            h('b', {}, `${rescueHp} / ${maxHp}`),
            '（上限的 50%，向上取整）。本次回队不叠加战地维修。'
          ),
          h('span', { class: 'rescue-option-meta' }, returnState)
        ),
        h(
          'button',
          {
            class: 'btn ghost rescue-option rescue-withdraw',
            onclick: () => app.resolveRescue('withdraw'),
          },
          h('span', { class: 'rescue-option-kicker' }, '就此告别这一段旅程'),
          h('span', { class: 'rescue-option-title' }, '脱离剧本'),
          h(
            'span',
            { class: 'rescue-option-desc' },
            '就此离开本局。结算本局累计光粒子（含本战），并额外获得 ',
            h('b', {}, `+${bonus} 光粒子`),
            '（累计光粒子的 10%，四舍五入）。'
          ),
          h('span', { class: 'rescue-option-meta' }, '本局结束 · 不计为通关')
        )
      ),
      canReturn
        ? h('div', { class: 'rescue-note' }, '回队后若再次在道中变身获胜：回队机会未尽仍可回队，用完后只能脱离剧本。')
        : h('div', { class: 'rescue-note rescue-note-exhausted' }, '本局回队机会已用完，现在只能脱离剧本。')
    )
  );
}
