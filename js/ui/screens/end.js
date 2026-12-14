import { h } from '../dom.js';

export function endScreen(app) {
  const run = app.run;
  const payload = app.payload || {};
  const win = !!payload.win;
  const transformed = payload.reason === 'transform';
  const stats = run.stats;
  const up = Object.values(run.vehicleUp).reduce((a, b) => a + b, 0) + Object.values(run.humanUp).reduce((a, b) => a + b, 0);
  const scenario = (app.db.scenarios || []).find((s) => s.id === run.scenarioId) || null;
  const difficulty = scenario ? (scenario.difficulties || []).find((d) => d.id === run.difficulty) : null;

  const title = transformed ? (win ? '燃尽' : '陨落') : win ? '光' : '陨落';
  const mechName = run.mechName;
  const tigaName = run.tigaName;
  // 剧本自带的通关剧情优先（简单 / 困难各一段）；第四幕道中坠机则说明这一局为什么没有变身
  const clearText = win && !transformed ? difficulty?.clearText || '' : '';
  const crashText =
    !win && payload.reason === 'crash'
      ? `${mechName}坠毁了。${run.act?.noTransformText || '这一次，光没有回应。'}`
      : '';
  const sub = clearText
    ? clearText
    : crashText
      ? crashText
      : transformed
        ? win
          ? `${mechName}在道中坠毁。${tigaName}替你赢下了这一场，但光只够走到这里——本局结束。`
          : `${mechName}坠毁，${tigaName}也没能撑住。光熄灭了。`
        : win
          ? '邪神沉入海底，天亮了。那一年，我们都变成了光。'
          : `${mechName}坠落在 ${run.act.name} · ${run.currentNode ? `第 ${run.currentNode.row + 1} 层` : '途中'}`;

  const stat = (k, v) => h('div', {}, h('div', { class: 'v' }, v), h('div', { class: 'k' }, k));

  return h(
    'div',
    { class: 'screen end-screen' },
    h('h1', { class: `end-title ${win ? 'win' : 'lose'}` }, title),
    h('div', { class: 'end-sub' }, sub),
    h(
      'div',
      { class: 'end-who' },
      scenario
        ? h(
            'span',
            { class: 'end-who-item' },
            h('em', {}, '剧本'),
            h('b', {}, scenario.name),
            difficulty ? h('i', { class: `end-who-tag ${run.difficulty === 'hard' ? 'hard' : ''}` }, difficulty.name) : null
          )
        : null,
      scenario ? h('span', { class: 'end-who-div' }) : null,
      h('span', { class: 'end-who-item' }, h('em', {}, '人间体'), h('b', {}, run.name)),
      h('span', { class: 'end-who-div' }),
      h('span', { class: 'end-who-item' }, h('em', {}, run.labels?.mech || '机体'), h('b', {}, mechName))
    ),
    transformed
      ? h(
          'div',
          {
            style: {
              marginBottom: '14px',
              padding: '5px 16px',
              border: '1px solid rgba(212,58,47,.5)',
              borderRadius: '999px',
              color: 'var(--red)',
              fontSize: '11px',
              letterSpacing: '3px',
            },
          },
          '道中变身 · 本局结束'
        )
      : null,
    h(
      'div',
      { class: 'end-stats' },
      stat('层数', stats.floors),
      stat('作战', stats.battles),
      stat('经费', run.budget),
      stat('羁绊', run.bonds.length),
      stat('强化', up),
      stat('种子', run.seed)
    ),
    payload.light
      ? h('div', { class: 'end-light' }, h('span', {}, '✦'), h('b', {}, `+${payload.light}`), h('em', {}, '光粒子 · 已存入光之羁绊'))
      : null,
    h(
      'div',
      { style: { display: 'flex', gap: '12px' } },
      h('button', { class: 'btn primary', onclick: () => app.startNewRun() }, '再次出击'),
      h('button', { class: 'btn ghost', onclick: () => app.toMenu() }, '返回主菜单')
    )
  );
}
