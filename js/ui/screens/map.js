import { h } from '../dom.js';
import { NODE_META } from '../../core/mapgen.js';
import { bondStrip, toast } from '../components.js';

function statPips(level, max = 5) {
  const wrap = h('div', { class: 'stat-pips', style: { marginTop: '2px' } });
  for (let i = 0; i < max; i++) wrap.appendChild(h('i', { class: i < level ? 'on' : '', style: { width: '14px' } }));
  return wrap;
}

export function mapScreen(app, { preserveScrollTop = null } = {}) {
  const run = app.run;
  const map = run.map;
  const lanes = app.db.config.map?.lanes || 7;
  const rowGap = app.db.config.map?.rowGap || 150;
  const width = Math.max(780, lanes * 104 + 140);
  const canvasH = (map.rows.length - 1) * rowGap + 210;
  const reachable = new Set(run.availableNodes());

  const canvas = h('div', { class: 'map-canvas', style: { width: `${width}px`, height: `${canvasH}px` } });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'map-svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${canvasH}`);
  svg.setAttribute('width', width);
  svg.setAttribute('height', canvasH);
  canvas.appendChild(svg);

  const pos = (n) => ({
    x: width / 2 + (n.lane - (lanes - 1) / 2) * 104,
    y: canvasH - 112 - n.row * rowGap,
  });

  for (const row of map.rows) {
    for (const n of row) {
      const a = pos(n);
      for (const id of n.next) {
        const t = map.nodes.get(id);
        if (!t) continue;
        const b = pos(t);
        const hot = run.current === n.id && reachable.has(id);
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', a.x);
        line.setAttribute('y1', a.y);
        line.setAttribute('x2', b.x);
        line.setAttribute('y2', b.y);
        if (hot) line.setAttribute('class', 'hot');
        svg.appendChild(line);
      }
    }
  }

  for (const row of map.rows) {
    const n = row[0];
    const y = pos(n).y;
    canvas.appendChild(
      h(
        'div',
        {
          class: 'floor-tag',
          style: {
            position: 'absolute',
            left: '18px',
            top: `${y - 10}px`,
            fontSize: '11px',
            letterSpacing: '2px',
            color: 'var(--ink-faint)',
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          },
        },
        n.type === 'boss' ? '敌酋' : `第 ${n.row + 1} 层`
      )
    );
  }

  const currentId = run.current;
  for (const row of map.rows) {
    for (const n of row) {
      const meta = NODE_META[n.type] || NODE_META.battle;
      const p = pos(n);
      const cls = ['node'];
      if (n.type === 'boss') cls.push('boss');
      if (n.cleared) cls.push('cleared');
      if (reachable.has(n.id)) cls.push('reachable');
      if (currentId === n.id) cls.push('current');
      canvas.appendChild(
        h(
          'div',
          {
            class: cls.join(' '),
            style: { left: `${p.x}px`, top: `${p.y}px` },
            title: `${meta.name} · ${meta.desc}`,
            onclick: () => {
              if (!reachable.has(n.id)) {
                toast('道路未通，先从当前可选的节点走');
                return;
              }
              app.enterNode(n.id);
            },
          },
          h('span', { class: 'glyph', style: { color: n.cleared ? 'var(--ink-faint)' : meta.color } }, meta.glyph),
          h('span', { class: 'nlabel', style: { color: reachable.has(n.id) ? 'var(--gold-soft)' : null } }, meta.name)
        )
      );
    }
  }

  const scroller = h('div', { class: 'map-scroll' }, canvas);
  requestAnimationFrame(() => {
    if (preserveScrollTop != null) {
      // 同屏重绘：恢复用户原来的位置，不做平滑滚动，避免弹窗关闭时先跳回顶部。
      scroller.style.scrollBehavior = 'auto';
      scroller.scrollTop = preserveScrollTop;
      requestAnimationFrame(() => {
        if (scroller.isConnected) scroller.style.scrollBehavior = '';
      });
      return;
    }
    const curEl = canvas.querySelector('.node.current') || canvas.querySelector('.node.reachable');
    if (!curEl) return;
    const y = Number.parseFloat(curEl.style.top) || 0;
    scroller.scrollTop = Math.max(0, y - scroller.clientHeight * 0.62);
  });

  const legend = h('div', { class: 'side-panel panel' },
    h('div', { class: 'side-title' }, '图例'),
    ...Object.entries(NODE_META).map(([k, m]) =>
      h('div', { class: 'legend-row' },
        h('span', { class: 'legend-dot', style: { color: m.color, borderColor: m.color + '66' } }, m.glyph),
        h('span', {}, m.name),
        h('span', { style: { marginLeft: 'auto', color: 'var(--ink-faint)', fontSize: '10px' } }, m.desc)
      )
    )
  );

  const act = run.act;
  const v = app.db.config.vehicle;
  const statRow = (label, level, text) =>
    h('div', { style: { marginBottom: '8px' } },
      h('div', { class: 'vstat' }, h('span', {}, label), h('b', {}, text)),
      statPips(level, v.maxLevel)
    );

  return h(
    'div',
    { class: 'screen map-layout' },
    scroller,
    h(
      'div',
      { class: 'map-side' },
      h(
        'div',
        { class: 'side-panel panel' },
        h('h2', { class: 'act-name' }, act.name),
        h('div', { class: 'act-sub' }, act.title),
        h('p', { class: 'act-intro' }, act.intro || ''),
        h(
          'div',
          { style: { display: 'flex', gap: '8px', marginTop: '12px' } },
          h('button', { class: 'btn small ghost', style: { flex: '1' }, onclick: () => app.showDeck() }, `卡组 ${run.deck.length}`)
        )
      ),
      h(
        'div',
        { class: 'side-panel panel' },
        h('div', { class: 'side-title' }, run.mechName, h('span', { class: 'count' }, `耐久 ${run.vehicleHp} / ${run.vehicleMaxHp}`)),
        statRow(run.labels.fuel, run.vehicleUp.fuel, `续航 ${run.fuelMax} 回合`),
        statRow('防护', run.vehicleUp.armor, `护盾 +${run.armorLevel * 10}%`),
        statRow('速度', run.vehicleUp.speed, `衰减 ${Math.max(0, v.accuracyDecay - (run.speedLevel + run.bondBonus('speed')) * v.speedReduce)}%`),
        statRow(run.labels.firepower, run.vehicleUp.firepower, `伤害 +${run.firepower * 10}%`)
      ),
      h(
        'div',
        { class: 'side-panel panel' },
        h('div', { class: 'side-title' }, '羁绊', h('span', { class: 'count' }, `${run.bonds.length} / ${run.maxBonds}`)),
        run.bonds.length
          ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
              ...run.bonds.map((id) => {
                const b = app.db.bonds.get(id);
                return h('div', { style: { display: 'flex', gap: '9px', alignItems: 'center' } },
                  h('span', { class: 'legend-dot', style: { color: '#c9a8f0', borderColor: 'rgba(155,107,214,.5)' } }, b.glyph),
                  h('div', {},
                    h('div', { style: { fontSize: '12px', color: 'var(--ink-2)' } }, b.name),
                    h('div', { class: 'hint', style: { fontSize: '10px' } }, b.desc)
                  )
                );
              })
            )
          : h('div', { class: 'hint' }, '尚无羁绊'),
        h('div', { style: { marginTop: '10px' } },
          h('button', { class: 'btn small ghost', style: { width: '100%' }, onclick: () => app.showBonds() }, '查看 / 招募羁绊')
        )
      ),
      legend,
      h(
        'div',
        { class: 'side-panel panel', style: { marginTop: 'auto' } },
        h('div', { class: 'side-title' }, '本局'),
        h('div', { class: 'hint', style: { lineHeight: '1.9' } },
          `种子 ${run.seed}`, h('br'),
          `已行 ${run.stats.floors} 层 · 作战 ${run.stats.battles} 场`, h('br'),
          `累计经费 ${run.stats.budgetEarned}`
        )
      )
    )
  );
}
