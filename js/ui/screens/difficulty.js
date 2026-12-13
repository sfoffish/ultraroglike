// 难度选择：属于某个剧本。简单通关后才放开困难。
import { h } from '../dom.js';
import { starsText, toast } from '../components.js';
import { difficultyUnlocked, isScenarioCleared } from '../../core/meta.js';

function diffCard(app, scenario, d) {
  const unlocked = difficultyUnlocked(app.meta, scenario.id, d);
  const cleared = isScenarioCleared(app.meta, scenario.id, d.id);
  const acts = d.acts || [];

  return h(
    'div',
    {
      class: `diff-card ${unlocked ? '' : 'locked'}`,
      onclick: () =>
        unlocked
          ? app.chooseDifficulty(d.id)
          : toast(`通关「${scenario.name} · 简单」后解锁`),
    },
    h('div', { class: 'diff-head' }, h('b', { class: 'diff-name' }, d.name), h('span', { class: 'diff-acts' }, `${acts.length} 幕`)),
    d.stars
      ? h(
          'div',
          { class: 'diff-rating', title: d.starNote ? `难度评级：${d.starNote}` : '难度评级' },
          h('span', { class: 'diff-stars' }, starsText(d.stars)),
          h('span', { class: 'diff-rating-label' }, `难度评级 ${d.stars} / 5`)
        )
      : null,
    h('div', { class: 'diff-tagline' }, d.tagline || ''),
    d.desc ? h('div', { class: 'diff-desc' }, d.desc) : null,
    d.starNote ? h('div', { class: 'diff-star-note' }, `主要卡点：${d.starNote}`) : null,
    h(
      'div',
      { class: 'diff-foot' },
      cleared ? h('span', { class: 'diff-chip done' }, '已通关') : null,
      unlocked ? null : h('span', { class: 'diff-chip lock' }, '通关简单模式后解锁')
    )
  );
}

export function difficultyScreen(app) {
  const scenario = app.currentScenario();
  if (!scenario) {
    return h(
      'div',
      { class: 'screen center-screen' },
      h('h2', { class: 'panel-title' }, '剧本不存在'),
      h('button', { class: 'btn ghost', onclick: () => app.openScenarios() }, '返回')
    );
  }
  const diffs = scenario.difficulties || [];
  return h(
    'div',
    { class: 'screen center-screen difficulty-screen' },
    h('h2', { class: 'panel-title' }, scenario.name),
    h('div', { class: 'panel-sub' }, scenario.subtitle || '选择难度'),
    h('div', { class: 'diff-grid' }, ...diffs.map((d) => diffCard(app, scenario, d))),
    h(
      'div',
      { class: 'scenario-actions' },
      h('button', { class: 'btn ghost', onclick: () => app.openScenarios() }, '重选剧本')
    )
  );
}
