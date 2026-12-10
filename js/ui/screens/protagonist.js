import { h } from '../dom.js';

const PASSIVE_DESC = {
  ancient_gene: ['超古代基因', '对拥有【超古代】词条的敌人伤害 +1，受到的伤害 -1。'],
  light: ['既是光', '光线伤害 +1。'],
  human: ['也是人', '羁绊伤害 +1。'],
  never_give_up: ['根本赢不了，我听不懂', '敌人只剩一个、且自身火力/防护/速度都低于它时，伤害与速度随羁绊数量提升。'],
};

export function protagonistScreen(app) {
  const p = app.db.config.protagonists.find((x) => x.enabled) || app.db.config.protagonists[0];
  return h(
    'div',
    { class: 'screen center-screen protagonist-screen' },
    h('h2', { class: 'panel-title', style: { marginBottom: '18px' } }, '选择人间体'),
    h(
      'div',
      { class: 'protagonist-card' },
      h('img', { class: 'protagonist-art', src: p.art || app.db.config.tiga.art, alt: '' }),
      h('div', { class: 'protagonist-glyph' }, p.glyph),
      h('div', { class: 'protagonist-name' }, p.name),
      h('div', { class: 'protagonist-title' }, p.title),
      h('div', { class: 'protagonist-desc' }, p.desc),
      h(
        'div',
        { class: 'passive-list' },
        ...(p.passives || []).map((key) => {
          const [name, desc] = PASSIVE_DESC[key] || [key, ''];
          return h('div', { class: 'passive-item' }, h('b', {}, name), h('span', {}, desc));
        })
      ),
      h(
        'div',
        { style: { display: 'flex', gap: '12px', justifyContent: 'center' } },
        h('button', { class: 'btn ghost', onclick: () => app.toMenu() }, '返回'),
        h('button', { class: 'btn primary', onclick: () => app.chooseProtagonist(p.id) }, '就是他')
      )
    )
  );
}
