// 剧本选择：一个剧本 = 一条完整作战线，剧本站里再分难度。
import { h } from '../dom.js';
import { starsText } from '../components.js';
import { isScenarioCleared } from '../../core/meta.js';

// 立绘位：scenarios.json 里填了 art 就用图，没填（图还没生成）就先摆占位框。
function scenarioArt(s) {
  const box = h('div', { class: 'scenario-art' });
  if (s.art) {
    const img = h('img', {
      src: s.art,
      alt: '',
      onerror: () => {
        img.remove();
        box.classList.add('placeholder');
        box.appendChild(h('span', { class: 'scenario-glyph' }, s.glyph || '剧'));
      },
    });
    box.appendChild(img);
  } else {
    box.classList.add('placeholder');
    box.appendChild(h('span', { class: 'scenario-glyph' }, s.glyph || '剧'));
    box.appendChild(h('em', {}, '立绘待生成'));
  }
  return box;
}

function scenarioCard(app, s) {
  const enabled = s.enabled !== false;
  const diffs = s.difficulties || [];
  const cleared = diffs.filter((d) => isScenarioCleared(app.meta, s.id, d.id)).map((d) => d.name);

  const foot = enabled
    ? h(
        'div',
        { class: 'scenario-foot' },
        ...diffs.map((d) =>
          h(
            'span',
            { class: 'scenario-chip', title: d.starNote ? `${d.name}：${d.starNote}` : '' },
            d.name,
            d.stars ? h('span', { class: 'stars' }, starsText(d.stars)) : null
          )
        ),
        cleared.length ? h('span', { class: 'scenario-chip done' }, `已通关 ${cleared.join('/')}`) : null
      )
    : h('div', { class: 'scenario-foot' }, h('span', { class: 'scenario-soon' }, '敬请期待'));

  return h(
    'div',
    {
      class: `scenario-card ${enabled ? '' : 'locked'}`,
      onclick: enabled ? () => app.chooseScenario(s.id) : null,
      title: enabled ? '选择这个剧本' : '内容制作中',
    },
    scenarioArt(s),
    h(
      'div',
      { class: 'scenario-body' },
      h('div', { class: 'scenario-name' }, s.name),
      h('div', { class: 'scenario-sub' }, s.subtitle || ''),
      h('div', { class: 'scenario-desc' }, s.desc || ''),
      foot
    )
  );
}

export function scenarioScreen(app) {
  const list = app.db.scenarios || [];
  return h(
    'div',
    { class: 'screen center-screen scenario-screen' },
    h('h2', { class: 'panel-title' }, '选择剧本'),
    h('div', { class: 'panel-sub' }, '每条剧本是一整条作战线，难度在下一屏挑'),
    h('div', { class: 'scenario-rating-hint' }, '星级为难度评级，提升自我，挑战更难的剧本吧！'),
    h('div', { class: 'scenario-grid' }, ...list.map((s) => scenarioCard(app, s))),
    h('div', { class: 'scenario-actions' }, h('button', { class: 'btn ghost', onclick: () => app.toMenu() }, '返回主菜单'))
  );
}
