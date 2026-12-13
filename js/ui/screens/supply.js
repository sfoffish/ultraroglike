// 道中补给：翻出经费，再从五张随机卡里挑最多两张，替换牌库里现有的卡。
import { h } from '../dom.js';
import { cardEl, cardRefreshButton } from '../components.js';

const MAX_PICKS = 2;

export function supplyScreen(app) {
  const payload = app.payload || {};
  const supply = payload.supply || { options: [], used: [] };
  const max = supply.max || MAX_PICKS;
  const left = max - supply.used.length;
  const full = left <= 0;

  const cards = supply.options.map((id, i) => {
    const used = supply.used.includes(id);
    return cardEl(app, { uid: 'sup' + i, id, mode: 'vehicle' }, {
      disabled: used || full,
      extraClass: used ? 'supply-used' : '',
      onClick: used || full ? null : () => app.pickSupplyCard(id),
    });
  });

  return h(
    'div',
    { class: 'screen center-screen supply-screen' },
    h(
      'div',
      { class: 'panel panel-wide', style: { maxWidth: '880px' } },
      h('h2', { class: 'panel-title' }, '道中补给'),
      h('div', { class: 'panel-sub' }, '从废墟里翻出来的物资，能换经费，也能换几张牌'),
      payload.budget
        ? h('div', { class: 'reward-budget' }, h('div', { class: 'n' }, `+${payload.budget}`), h('div', { class: 'l' }, '经费'))
        : null,
      h(
        'div',
        { class: 'supply-head' },
        h('span', {}, `本次可替换 ${max} 张 · 还剩 ${left} 张`),
        h('span', { class: 'hint' }, `当前经费 ${app.run.budget} · 牌库 ${app.run.deck.length} 张`),
        cardRefreshButton(app, supply, 'supply')
      ),
      h('div', { class: 'deck-grid supply-grid' }, ...cards),
      h(
        'div',
        { class: 'hint', style: { textAlign: 'center', margin: '16px 0 6px' } },
        full ? '替换名额用完了，可以走了。' : '点一张卡，再从当前牌库里点一张换掉它。不换也行。'
      ),
      h('div', { class: 'reward-actions' }, h('button', { class: 'btn primary', onclick: () => app.finishSupply() }, '完成补给'))
    )
  );
}
