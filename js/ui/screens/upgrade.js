import { h } from '../dom.js';
import { cardEl, cardRefreshButton } from '../components.js';

function pips(level, max) {
  const wrap = h('div', { class: 'stat-pips' });
  for (let i = 0; i < max; i++) wrap.appendChild(h('i', { class: i < level ? 'on' : '' }));
  return wrap;
}

// 当前模式（飞鸟1号 / 母舰的协战名称相同，需要补一个模式标签才看得出当前是哪套）
function assistModeLabel(run) {
  const mech = run.mech;
  if (mech?.id === 'dash_bird1') return run.dashBird1Form === 'melee' ? mech.altModeName || '近战模式' : '默认模式';
  if (mech?.id === 'dash_mothership') {
    return run.dashMothershipForm === 'attack' ? mech.altModeName || '攻击模式' : '普通模式';
  }
  if (mech?.id === 'ugm_silver_eagle' && run.silverEagleForm === 'separated') return '分离';
  if (mech?.id === 'mac_2' && run.mac2Form === 'separated') return '分离';
  return '';
}

function row(app, kind, key, name, sub, effect, next) {
  const run = app.run;
  const cfg = kind === 'vehicle' ? app.db.config.vehicle : app.db.config.human;
  const level = run.upgradeLevel(kind, key);
  const max = cfg.maxLevel;
  const cost = run.upgradeCost(kind, key);
  const can = cost != null && run.budget >= cost;
  return h(
    'div',
    { class: 'upgrade-row' },
    h(
      'div',
      { class: 'upgrade-info' },
      h(
        'div',
        { class: 'upgrade-name' },
        name,
        h('small', {}, sub),
        h('small', { style: { marginLeft: 'auto', color: 'var(--ink-faint)' } }, `${level} / ${max}`)
      ),
      h('div', { class: 'upgrade-effect' }, level < max ? `${effect}　→　${next}` : effect),
      pips(level, max)
    ),
    h(
      'div',
      { class: 'upgrade-buy' },
      cost == null
        ? h('span', { class: 'price no' }, '已满级')
        : h(
            'button',
            {
              class: `btn small ${can ? 'gold' : ''}`,
              disabled: !can,
              onclick: () => app.buyUpgrade(kind, key),
            },
            `${cost} 经费`
          )
    )
  );
}

// 整备补给：每次进整备都会随机给两张卡，二选一换掉牌库里现有的卡
function shopSwap(app) {
  const shop = app.payload && app.payload.shop;
  if (!shop || !shop.options || !shop.options.length) return null;
  const max = shop.max || 1;
  const full = shop.used.length >= max;
  const cards = shop.options.map((id, i) => {
    const used = shop.used.includes(id);
    return cardEl(app, { uid: 'shop' + i, id, mode: 'vehicle' }, {
      disabled: used || full,
      extraClass: used ? 'supply-used' : '',
      onClick: used || full ? null : () => app.pickShopCard(id),
    });
  });
  return h(
    'div',
    { class: 'panel shop-swap-panel' },
    h(
      'div',
      { class: 'upgrade-head' },
      h('h3', {}, '整备补给'),
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
        h('span', { class: 'sub' }, full ? '这次的两张已经选过了' : '随机两张卡，二选一换掉牌库里现有的卡，不换也行'),
        cardRefreshButton(app, shop, 'shop')
      )
    ),
    h('div', { class: 'deck-grid shop-swap-grid' }, ...cards)
  );
}

export function upgradeScreen(app) {
  const run = app.run;
  const protag =
    app.db.config.protagonists.find((p) => p.id === run.protagonist) || app.db.config.protagonists[0];
  const daigoArt = protag?.banner || protag?.art;
  const v = app.db.config.vehicle;
  const hc = app.db.config.human;
  const fuelBond = run.bondBonus('fuel');
  const L = run.labels || { mech: '机体', fuel: '燃油', firepower: '火力' };
  const currentAssist = run.currentAssist;
  const currentAssistMode = currentAssist ? assistModeLabel(run) : '';

  const vehicleRows = [
    row(app, 'vehicle', 'fuel', L.fuel, '每级 +1 回合续航',
      `续航 ${run.fuelMax} 回合`, `续航 ${run.fuelMax + 1} 回合`),
    row(app, 'vehicle', 'armor', '防护', '每级 +10% 护盾',
      `护盾 +${run.armorLevel * 10}% · 耐久 ${run.vehicleMaxHp}`, `护盾 +${(run.armorLevel + 1) * 10}% · 耐久 ${run.vehicleMaxHp + 5}`),
    row(app, 'vehicle', 'speed', '速度', '每级 -6% 连射衰减',
      `衰减 ${Math.max(0, v.accuracyDecay - (run.speedLevel + run.bondBonus('speed')) * v.speedReduce)}%`,
      `衰减 ${Math.max(0, v.accuracyDecay - (run.speedLevel + 1 + run.bondBonus('speed')) * v.speedReduce)}%`),
    row(app, 'vehicle', 'firepower', L.firepower, '每级 +10% 伤害',
      `伤害 +${run.firepower * 10}%`, `伤害 +${(run.firepower + 1) * 10}%`),
  ];

  const humanRows = [
    row(app, 'human', 'physique', '体格', '最终战生命',
      `${run.tigaName}生命 ${run.tigaMaxHp}`, `${run.tigaName}生命 ${Math.floor(run.vehicleMaxHp * run.ultra.hpMultiplier * (1 + (hc.physiqueScale / 100) * (run.humanUp.physique + 1)))}`),
    row(app, 'human', 'control', '操纵', '最终战回合',
      `${run.tigaName}存在 ${run.tigaTurns} 回合`, `${run.tigaName}存在 ${run.tigaTurns + hc.controlTurns} 回合`),
    row(app, 'human', 'aim', '瞄准', `${L.mech}与奥特曼暴击`,
      `${L.mech} ${run.vehicleCritChance}% / ${run.tigaName} ${run.critChance}%`,
      `${L.mech} ${run.vehicleCritChance + hc.aimCrit}% / ${run.tigaName} ${run.critChance + hc.aimCrit}%`),
  ];

  return h(
    'div',
    { class: 'screen center-screen upgrade-screen' },
    h(
      'div',
      { class: 'panel panel-wide', style: { width: 'min(1080px, 96%)' } },
      h(
        'div',
        { style: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: '18px' } },
        h('div', {},
          h('h2', { class: 'panel-title', style: { textAlign: 'left', marginBottom: '2px' } }, '整备'),
          h('div', { class: 'panel-sub', style: { textAlign: 'left', marginBottom: 0 } }, `经费可以强化${run.mechName}，也可以锻炼人间体。`)
        ),
        h('div', { style: { textAlign: 'right' } },
          h('div', { class: 'budget-big' }, run.budget),
          h('div', { class: 'hint', style: { letterSpacing: '4px' } }, '可用经费')
        )
      ),
      h(
        'div',
        { class: 'upgrade-layout' },
        h(
          'div',
          { class: 'upgrade-panel panel' },
          run.mech?.art
            ? h('img', { class: 'upgrade-art', src: run.mech.art, alt: '' })
            : h('div', { class: 'upgrade-art mech-glyph' }, run.mech?.glyph || '机'),
          h('div', { class: 'upgrade-head' },
            h('h3', {}, run.mechName),
            h(
              'span',
              { class: 'sub', title: currentAssist?.desc || null },
              currentAssist
                ? `协战 · ${currentAssist.name}${currentAssistMode ? `（${currentAssistMode}）` : ''}`
                : fuelBond
                  ? `${L.fuel} +${fuelBond}（羁绊）`
                  : 'GUTS 主力机'
            )
          ),
          ...vehicleRows
        ),
        h(
          'div',
          { class: 'upgrade-panel panel' },
          h('img', { class: 'upgrade-art daigo-art', src: daigoArt, alt: '' }),
          h('div', { class: 'upgrade-head' },
            h('h3', {}, run.name),
            h('span', { class: 'sub' }, '最终战生效')
          ),
          ...humanRows
        )
      ),
      shopSwap(app),
      h(
        'div',
        { class: 'panel bond-ability-panel' },
        h('div', { class: 'upgrade-head' },
          h('h3', {}, '伙伴能力'),
          h('span', { class: 'sub' }, `${app.run.bondAbilityCost} 经费解锁一位伙伴的新能力`)
        ),
        h('div', { class: 'bond-ability-grid' },
          ...run.bonds.map((id) => {
            const b = app.db.bonds.get(id);
            if (!b) return null;
            const unlocked = run.bondAbilities.includes(id);
            const can = run.canUnlockBondAbility(id);
            return h('div', { class: `bond-ability ${unlocked ? 'unlocked' : ''}` },
              h('div', { class: 'ba-head' },
                h('span', { class: 'ba-glyph' }, b.glyph),
                h('div', {}, h('b', {}, b.name), h('small', {}, b.abilityName))
              ),
              h('p', {}, `羁绊能力「${b.abilityName}」：${b.abilityDesc}`),
              h('button', {
                class: `btn small ${unlocked ? '' : 'gold'}`,
                disabled: unlocked || !can,
                onclick: () => app.unlockBondAbility(id),
              }, unlocked ? '已解锁' : `${app.run.bondAbilityCost} 经费解锁`)
            );
          })
        )
      ),
      h(
        'div',
        { class: 'reward-actions' },
        h('button', { class: 'btn primary', onclick: () => app.finishUpgrade() }, '完成整备')
      )
    )
  );
}
