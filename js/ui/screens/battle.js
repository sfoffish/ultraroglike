import { h } from '../dom.js';
import { cardEl, hpBar, statusChips } from '../components.js';
import { cardView, FORM_NAME, FORM_COLOR } from '../../core/data.js';

export function battleScreen(app) {
  const b = app.battle;
  const run = app.run;
  if (!b) return h('div', { class: 'screen' }, '战斗数据丢失');
  const targeting = app.selected >= 0;
  const isTiga = b.phase === 'tiga';
  const actor = isTiga ? b.tiga : b.v;

  // ---- 左侧：载具 / 迪迦 ----
  const leftCol = h('div', { class: 'player-col' });
  const unitArt = isTiga
    ? b.cfg.tiga.forms?.[actor.form]?.art || b.cfg.tiga.art
    : b.mech?.art || b.cfg.vehicle.art;
  leftCol.appendChild(
    h(
      'div',
      { class: `portrait ${unitArt ? 'has-art' : ''}`, style: isTiga ? { borderColor: 'rgba(155,107,214,.6)' } : null },
      unitArt ? h('img', { class: 'unit-art', src: unitArt, alt: '' }) : null,
      h('div', { class: 'pglyph', style: isTiga ? { color: 'rgba(201,168,240,.28)' } : null }, isTiga ? '光' : '燕'),
      h('div', { class: 'pmark' }, `第 ${b.turn} 回合`),
      h('div', { class: 'pmark', style: { left: '9px', right: 'auto' } }, run.act.name)
    )
  );

  if (!isTiga) {
    leftCol.appendChild(
      h(
        'div',
        { class: 'fighter player', 'data-uid': 'vehicle' },
        actor.block > 0 ? h('div', { class: 'block-badge', title: '护盾' }, actor.block) : null,
        h('div', { class: 'fhead' }, h('div', { class: 'fname' }, b.mech.name), h('div', { class: 'frole' }, 'GUTS · 载具')),
        hpBar(actor.hp, actor.maxHp, 'fbar'),
        h('div', { class: 'fbartext' }, h('span', {}, `耐久 ${actor.hp} / ${actor.maxHp}`), h('span', {}, `护盾 ${actor.block}`)),
        h(
          'div',
          { class: 'fuel-block', style: { marginTop: '10px' } },
          h(
            'div',
            { class: 'fuel-head', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
            h('span', { class: 'tb-label' }, '燃油'),
            h('span', { style: { color: b.fuel <= 1 ? 'var(--red)' : 'var(--blue)', fontSize: '12px' } }, `${b.fuel} / ${b.fuelMax}`)
          ),
          (() => {
            const g = h('div', { class: 'fuel-gauge' });
            for (let i = 0; i < b.fuelMax; i++) g.appendChild(h('i', { class: i < b.fuel ? 'on' : '' }));
            return g;
          })()
        ),
        h(
          'div',
          { class: 'vehicle-stats' },
          h('div', { class: 'vstat' }, h('span', {}, '火力'), h('b', {}, `火力 +${run.firepower * 10}%`)),
          h('div', { class: 'vstat' }, h('span', {}, '防护'), h('b', {}, `护盾 +${run.armorLevel * 10}%`)),
          h('div', { class: 'vstat' }, h('span', {}, '速度'), h('b', {}, `命中衰减 ${Math.max(0, b.cfg.vehicle.accuracyDecay - (run.speedTotal + b.speedTemp) * b.cfg.vehicle.speedReduce)}%`)),
          h('div', { class: 'vstat' }, h('span', {}, '能量'), h('b', {}, `${actor.energy} / ${actor.energyMax}`))
        ),
        statusChips(app, actor.statuses)
      )
    );
  } else {
    leftCol.appendChild(
      h(
        'div',
        { class: 'fighter player tiga-panel', 'data-uid': 'vehicle' },
        actor.block > 0 ? h('div', { class: 'block-badge', title: '护盾' }, actor.block) : null,
        h('div', { class: 'fhead' }, h('div', { class: 'fname' }, run.tigaName), h('div', { class: 'frole' }, '光之巨人')),
        hpBar(actor.hp, actor.maxHp, 'fbar'),
        h('div', { class: 'fbartext' }, h('span', {}, `生命 ${actor.hp} / ${actor.maxHp}`), h('span', { class: 'crit-badge' }, `暴击 ${run.critChance}%`)),
        h(
          'div',
          { class: 'tiga-form', style: { '--fc': FORM_COLOR[actor.form] } },
          FORM_NAME[actor.form] || actor.form
        ),
        h(
          'div',
          { class: 'tiga-timer' },
          h('div', {}, h('div', { class: 'n' }, actor.turnsLeft), h('div', { class: 'l' }, '剩余回合')),
          h('div', { style: { textAlign: 'right' } },
            h('div', { class: 'n', style: { fontSize: '18px', color: 'var(--gold-soft)' } }, `${actor.energy} / ${actor.energyMax}`),
            h('div', { class: 'l' }, '能量')
          )
        ),
        statusChips(app, actor.statuses)
      )
    );
  }

  // ---- 敌人 ----
  const enemyArea = h('div', { class: 'enemy-area' });
  for (const e of b.enemies) {
    const dotClass = e.move?.intent?.startsWith('attack') ? '' : e.move?.intent === 'defend' ? 'def' : 'buf';
    const enemyArt = b.db.enemies.get(e.tid)?.art;
    enemyArea.appendChild(
      h(
        'div',
        {
          class: [`enemy-card`, enemyArt ? 'has-art' : '', !e.alive ? 'dead' : '', targeting && e.alive ? 'targetable' : ''].filter(Boolean).join(' '),
          'data-uid': e.uid,
          onclick: targeting && e.alive ? () => app.playSelected(e.uid) : null,
          title: b.db.enemies.get(e.tid)?.desc || '',
        },
        enemyArt ? h('img', { class: 'eart', src: enemyArt, alt: '' }) : h('div', { class: 'eglyph' }, e.glyph),
        h(
          'div',
          { class: 'ename' },
          h('span', {}, e.name),
          e.block > 0 ? h('span', { class: 'block-badge', style: { position: 'static' }, title: '护盾' }, e.block) : null
        ),
        e.tags.length
          ? h(
              'div',
              { class: 'enemy-tags' },
              ...e.tags.map((t) => {
                const info = b.cfg.tags?.[t];
                const tip = info ? `${info.name}\n${info.desc}` : t;
                return h('span', { class: 'enemy-tag', 'data-tip': tip, title: tip }, t);
              })
            )
          : null,
        h('div', { class: 'intent' }, e.alive ? h('span', { class: `i-dot ${dotClass}` }) : null, e.alive ? `意图 · ${b.intentText(e)}` : '已倒下'),
        hpBar(e.hp, e.maxHp, 'ebar'),
        h('div', { class: 'fbartext', style: { marginTop: '4px', fontSize: '11px' } }, h('span', {}, `${e.hp} / ${e.maxHp}`), h('span', {}, e.move?.name || '')),
        h(
          'div',
          { class: 'enemy-stats' },
          h('span', { title: `暴击率 ${Math.round(b.enemyCritChance?.(e) || 0)}%` }, `攻 ${e.atk}`),
          h('span', {}, `防 ${e.def}`),
          h('span', {}, `速 ${e.spd}`)
        ),
        statusChips(app, e.statuses)
      )
    );
  }

  // ---- 战斗记录 ----
  const log = h('div', { class: 'log-panel' });
  for (const line of b.log.slice(-9)) {
    log.appendChild(h('p', { class: line.startsWith('——') ? 'turn' : line.includes('使用') || line.includes('「') ? 'hl' : '' }, line));
  }
  const logCol = h('div', { class: 'log-col' }, h('div', { class: 'side-title', style: { marginBottom: '6px' } }, '战斗记录'), log);

  // ---- 手牌 ----
  const hand = h('div', { class: `hand ${b.piles.hand.length <= 4 ? 'few' : ''} ${isTiga ? 'tiga-hand' : ''}` });
  hand.addEventListener('scroll', () => { app.handScroll = hand.scrollLeft; }, { passive: true });
  requestAnimationFrame(() => { hand.scrollLeft = app.handScroll || 0; });
  b.piles.hand.forEach((inst, i) => {
    const view = cardView(app.db, inst);
    const cost = typeof b.costOf === 'function' ? b.costOf(inst) : view.cost;
    const blocked = view.unplayable || cost > actor.energy || (b.phase === 'vehicle' && b.refueling) || (b.phase !== 'vehicle' && b.phase !== 'tiga');
    hand.appendChild(cardEl(app, inst, { selected: app.selected === i, disabled: blocked, energyBlocked: blocked, costOverride: cost, onClick: () => app.clickCard(i) }));
  });

  const energy = h(
    'div',
    { class: 'energy', title: '能量：每回合回满', style: isTiga ? { borderColor: 'rgba(155,107,214,.55)', background: 'radial-gradient(circle at 40% 30%, #2c2140, #100c18)' } : null },
    h('b', {}, `${actor.energy}`),
    h('span', {}, `${isTiga ? '光能' : '能量'} / ${actor.energyMax}`)
  );

  const piles = h(
    'div',
    { class: 'piles' },
    h('div', { class: 'pile', title: '查看抽牌堆', onclick: () => app.showPile('draw') }, '抽牌', h('b', {}, b.piles.draw.length)),
    h('div', { class: 'pile', title: '查看弃牌堆', onclick: () => app.showPile('discard') }, '弃牌', h('b', {}, b.piles.discard.length)),
    h('div', { class: 'pile', title: '查看消耗堆', onclick: () => app.showPile('exhaust') }, '消耗', h('b', {}, b.piles.exhaust.length))
  );

  const canEnd = (b.phase === 'vehicle' || b.phase === 'tiga') && !app.busy;
  const endTurn = h(
    'div',
    { class: 'endturn-wrap' },
    h('button', { class: 'endturn', disabled: !canEnd, onclick: () => app.endTurn() }, '结束回合', h('small', {}, '空格')),
    h('button', {
      class: 'btn ghost log-toggle',
      onclick: () => {
        app.mobileLog = !app.mobileLog;
        app.render();
      },
    }, app.mobileLog ? '收起日志' : '战斗日志'),
    h('div', { class: 'hint', style: { textAlign: 'center' } }, isTiga ? `剩余 ${actor.turnsLeft} 回合` : `牌堆 ${b.piles.draw.length} · 弃 ${b.piles.discard.length}`)
  );

  return h(
    'div',
    { class: `screen battle${b.isFinal ? ' final-battle' : ''}${app.mobileLog ? ' show-log' : ''}` },
    h('div', { class: 'battle-top' }, leftCol, enemyArea, logCol),
    targeting ? h('div', { class: 'target-hint' }, '选择目标 · 点击敌人（Esc 取消）') : null,
    b.forcedTransform && b.phase === 'tiga'
      ? h('div', { class: 'oath-hint' }, '光之代价 · 本场结束后，本局结束')
      : null,
    b.phase === 'vehicle' && b.refueling ? h('div', { class: 'refuel-banner' }, '补给中 · 本回合无法行动') : null,
    h('div', { class: 'hand-area' }, energy, hand, piles, endTurn)
  );
}
