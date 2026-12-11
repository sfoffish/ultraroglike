import { h } from '../dom.js';
import {
  protagonistDef,
  protagonistUnlocked,
  mechList,
  ownedMechIds,
  nextMech,
  mechCost,
  nextPassive,
  passiveCost,
  unlockedPassives,
} from '../../core/meta.js';

function mechStatLine(m) {
  return `耐久 ${m.maxHp} · 能量 ${m.energy} · 抽 ${m.draw} · 燃油 ${m.fuelBase}`;
}

function specialNames(db, m) {
  const ids = (m.special || []).filter(Boolean);
  if (!ids.length) return '';
  return ids.map((id) => db.cards.get(id)?.name || id).join(' / ');
}

function hostRow(app, def) {
  const unlocked = protagonistUnlocked(app.meta, app.db, def.id);
  const active = app.metaProtagonist === def.id;
  const cls = ['lp-host', unlocked ? 'unlocked' : 'locked', active ? 'active' : ''].filter(Boolean).join(' ');
  const state = def.locked ? def.lockNote || '未开放' : unlocked ? '已解锁' : `${def.unlockCost || 0} ✦`;
  return h(
    'button',
    {
      class: cls,
      disabled: !unlocked,
      onclick: unlocked ? () => app.selectMetaProtagonist(def.id) : null,
      title: def.desc || '',
    },
    h('span', { class: 'lp-host-glyph' }, def.glyph || '人'),
    h('span', { class: 'lp-host-name' }, def.name),
    h('span', { class: 'lp-host-state' }, state)
  );
}

function mechRow(app, mech, { owned, current }) {
  const canBuy = !owned && nextMech(app.meta, app.db, app.metaProtagonist)?.id === mech.id;
  const cost = mechCost(app.db, mech);
  const cls = ['lp-mech', owned ? 'owned' : 'locked', current ? 'current' : ''].filter(Boolean).join(' ');
  const special = specialNames(app.db, mech);
  return h(
    'div',
    { class: cls },
    h(
      'div',
      { class: 'lp-mech-row' },
      h('span', { class: 'lp-tier' }, `T${mech.tier}`),
      h('b', { class: 'lp-mech-name' }, mech.name),
      h('span', { class: 'lp-state' }, current ? '当前' : owned ? '已拥有' : canBuy ? '可升级' : '未解锁')
    ),
    h('div', { class: 'lp-mech-sub' }, mechStatLine(mech)),
    mech.assist
      ? h('div', { class: 'lp-mech-assist' }, h('b', {}, `协战 · ${mech.assist.name}`), h('span', {}, mech.assist.desc))
      : null,
    special ? h('div', { class: 'lp-mech-special' }, h('span', {}, '特有卡'), h('b', {}, special)) : null,
    canBuy
      ? h(
          'button',
          {
            class: 'lp-buy',
            disabled: (app.meta?.light || 0) < cost,
            onclick: () => app.buyMech(),
          },
          `升级 · ${cost} ✦`
        )
      : null
  );
}

function passiveRow(app, key, unlocked) {
  const info = (app.db.config.passiveInfo || {})[key] || { name: key, desc: '' };
  const host = app.metaProtagonist;
  const isNext = nextPassive(app.meta, app.db, host) === key;
  const cost = passiveCost(app.db, host, key);
  const cls = ['lp-passive', unlocked ? 'owned' : 'locked'].filter(Boolean).join(' ');
  return h(
    'div',
    { class: cls },
    h(
      'div',
      { class: 'lp-passive-row' },
      h('b', {}, info.name),
      h('span', { class: 'lp-state' }, unlocked ? '已解锁' : isNext ? '可解锁' : '未解锁')
    ),
    h('div', { class: 'lp-passive-desc' }, info.desc),
    isNext
      ? h(
          'button',
          { class: 'lp-buy', disabled: (app.meta?.light || 0) < cost, onclick: () => app.buyPassive() },
          `解锁 · ${cost} ✦`
        )
      : null
  );
}

export function lightPanel(app) {
  const meta = app.meta || { light: 0, protagonists: {} };
  const hosts = app.db.config.protagonists || [];
  const currentId = app.metaProtagonist || 'daigo';
  const def = protagonistDef(app.db, currentId);
  const mechs = mechList(app.db, currentId);
  const owned = ownedMechIds(meta, app.db, currentId);
  const current = mechs.filter((m) => owned.includes(m.id)).reduce((a, b) => (b.tier >= (a?.tier || 0) ? b : a), null);
  const passives = def?.passives || [];
  const ownedPassives = new Set(unlockedPassives(meta, app.db, currentId));

  return h(
    'div',
    { class: 'lp' },
    h(
      'div',
      { class: 'lp-head' },
      h('div', { class: 'lp-title' }, '光之继承者'),
      h('div', { class: 'lp-light', title: '光粒子：每场战斗结束结算，用于升级机体与解锁人间体、被动' }, h('span', {}, '✦'), h('b', {}, meta.light || 0), h('em', {}, '光粒子'))
    ),
    h(
      'div',
      { class: 'lp-section' },
      h('div', { class: 'lp-label' }, '人间体'),
      h('div', { class: 'lp-hosts' }, ...hosts.map((p) => hostRow(app, p)))
    ),
    passives.length
      ? h(
          'div',
          { class: 'lp-section' },
          h('div', { class: 'lp-label' }, '被动', def ? h('span', { class: 'lp-label-sub' }, ` · ${def.name}`) : null),
          h('div', { class: 'lp-passives' }, ...passives.map((k) => passiveRow(app, k, ownedPassives.has(k))))
        )
      : null,
    h(
      'div',
      { class: 'lp-section' },
      h(
        'div',
        { class: 'lp-label' },
        '机体路线',
        def ? h('span', { class: 'lp-label-sub' }, ` · ${def.name}${current ? ` · ${current.name}` : ''}`) : null
      ),
      mechs.length
        ? h('div', { class: 'lp-mechs' }, ...mechs.map((m) => mechRow(app, m, { owned: owned.includes(m.id), current: current?.id === m.id })))
        : h('div', { class: 'lp-empty' }, '这一位人间体的机体路线还在制作中。')
    ),
    h('div', { class: 'lp-foot' }, '战斗结束获得光粒子 · 机体、被动与解锁永久保留')
  );
}

export function menuScreen(app) {
  const save = app.loadSaveMeta();
  const actions = h('div', { class: 'menu-actions' });
  actions.appendChild(h('button', { class: 'btn primary', onclick: () => app.startNewRun() }, '新的出击'));
  if (save) {
    actions.appendChild(
      h('button', { class: 'btn', onclick: () => app.continueRun() }, `继续作战 · ${save.actName} 第 ${save.floor} 层`)
    );
  }
  actions.appendChild(h('button', { class: 'btn ghost', onclick: () => app.openCodex() }, '图鉴'));
  actions.appendChild(h('button', { class: 'btn ghost', onclick: () => app.showHelp() }, '作战手册'));

  const seedInput = h('input', {
    type: 'text',
    id: 'seed-input',
    name: 'seed',
    placeholder: '留空随机',
    value: app.seedInput || '',
    oninput: (e) => (app.seedInput = e.target.value),
  });

  return h(
    'div',
    { class: 'screen menu' },
    h(
      'div',
      { class: 'menu-left' },
      h('h1', { class: 'menu-title' }, h('span', {}, '迪'), h('span', {}, '迦')),
      h('div', { class: 'menu-sub' }, '光之继承者 · 文字爬塔'),
      h('div', { style: { color: 'var(--ink-faint)', fontSize: '12px', letterSpacing: '6px', marginBottom: '18px' } }, '那一年，我们都变成了光'),
      h('div', { class: 'menu-rule' }),
      actions,
      h('div', { class: 'menu-seed' }, '种子', seedInput),
      h('div', { class: 'menu-foot' }, '光粒子 · 机体分线 · 迪迦变身　·　build 2026-12-11 · 21')
    ),
    h(
      'div',
      { class: 'menu-right' },
      h('img', { class: 'menu-art', src: 'assets/art/tiga_multi.png', alt: '' }),
      h('div', { class: 'menu-art-fade' }),
      h('div', { class: 'menu-art-caption' }, h('b', {}, 'ULTRAMAN TIGA'), h('span', {}, 'MULTI TYPE')),
      lightPanel(app)
    )
  );
}
