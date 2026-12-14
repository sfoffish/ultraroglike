import { h } from '../dom.js';

// 一位羁绊的进阶能力（整备时花经费解锁）在开局选择时也完整展示出来
function bondAdvance(b) {
  if (!b.abilityName && !b.abilityDesc) return null;
  return h(
    'div',
    { class: 'bond-adv' },
    h(
      'div',
      { class: 'bond-adv-head' },
      h('span', { class: 'bond-adv-tag' }, '进阶'),
      b.abilityName ? h('b', {}, b.abilityName) : null
    ),
    b.abilityDesc ? h('div', { class: 'bond-adv-desc' }, b.abilityDesc) : null
  );
}

export function bondScreen(app) {
  const protagonist = app.pendingProtagonist || 'daigo';
  const custom = protagonist === 'custom';
  // 自定义人间体的羁绊不分人间体，谁都能来
  const bond = custom
    ? app.db.bondList
    : app.db.bondList.filter((b) => (b.protagonist || 'daigo') === protagonist);
  const mech = app.bondMech ? app.bondMech() : null;
  const hostDef = app.db.config.protagonists?.find((p) => p.id === protagonist);
  const mechLabel = hostDef?.labels?.mech || '机体';
  const limit = app.bondPickLimit ? app.bondPickLimit() : 1;
  const picked = Array.isArray(app.bondDraft) ? app.bondDraft : [];
  const multi = limit > 1;
  const noBonds = bond.length === 0;
  const startNow = (id) => app.chooseBonds([id]);

  return h(
    'div',
    { class: 'screen center-screen bond-screen' },
    h('h2', { class: 'panel-title', style: { marginBottom: '4px' } }, '选择羁绊'),
    h(
      'div',
      { class: 'panel-sub' },
      noBonds
        ? '这一位人间体还没有羁绊同伴，直接出击吧。'
        : `${mechLabel} T${mech?.tier || 1}：出发前可以先带 ${limit} 位羁绊${multi ? `（已选 ${picked.length} / ${limit}）` : ''}。之后还能在事件里招募更多。` +
            (custom ? '自定义人间体的羁绊不限出身，谁的都可能出现。' : '')
    ),
    h(
      'div',
      { class: 'panel-sub bond-adv-hint' },
      `卡下方的「进阶」是伙伴的进阶能力：整备节点花 ${app.db.config.bondAbilityCost ?? 200} 经费解锁，未解锁时只有基础效果。`
    ),
    app.pendingTrial
      ? h(
          'div',
          { class: 'host-trial-note', style: { maxWidth: '760px', margin: '0 auto 10px', textAlign: 'center' } },
          '本篇免费试用：这位人间体你还没有解锁，本局只有第一条被动与初始等级的机体，结束后不会留下解锁。'
        )
      : null,
    h(
      'div',
      { class: 'panel panel-wide', style: { padding: '22px 24px' } },
      h(
        'div',
        { class: 'bond-grid' },
        ...bond.map((b) => {
          const on = picked.includes(b.id);
          return h(
            'button',
            {
              class: `bond-card${on ? ' picked' : ''}`,
              style: on ? { borderColor: 'rgba(201,162,39,.85)', boxShadow: '0 0 0 1px rgba(201,162,39,.35) inset' } : null,
              onclick: () => (multi ? app.toggleBond(b.id) : startNow(b.id)),
            },
            h('div', { class: 'bond-glyph' }, b.glyph),
            h('div', { class: 'bond-name' }, b.name),
            h('div', { class: 'bond-role' }, b.role),
            h('div', { class: 'bond-desc' }, b.desc),
            bondAdvance(b),
            on ? h('div', { class: 'hint', style: { marginTop: '6px', color: 'var(--gold-soft)' } }, '已选') : null
          );
        })
      ),
      h(
        'div',
        { style: { display: 'flex', gap: '12px', justifyContent: 'center', alignItems: 'center', marginTop: '18px' } },
        multi
          ? h(
              'button',
              {
                class: 'btn primary',
                disabled: picked.length ? null : 'disabled',
                style: picked.length ? null : { opacity: '0.45', cursor: 'not-allowed' },
                onclick: () => app.startBondRun(),
              },
              `出击（${picked.length} / ${limit}）`
            )
          : noBonds
            ? h('button', { class: 'btn primary', onclick: () => app.chooseBonds([]) }, '出击')
            : null,
        h('button', { class: 'btn ghost', onclick: () => app.toMenu() }, '返回')
      )
    )
  );
}
