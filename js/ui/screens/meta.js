// 强化页：光粒子消费（人间体被动解锁、机体升级）。从主菜单「强化」进入。
import { h } from '../dom.js';
import { mechVariants } from '../../core/data.js';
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

function mechRow(app, mech, { owned, current }) {
  const canBuy = !owned && nextMech(app.meta, app.db, app.metaProtagonist)?.id === mech.id;
  const cost = mechCost(app.db, mech);
  const cls = ['lp-mech', owned ? 'owned' : 'locked', current ? 'current' : ''].filter(Boolean).join(' ');
  const special = [
    ...(mech.special || []).map((id) => app.db.cards.get(id)?.name || id),
    ...mechVariants(app.db, mech).map((v) => `${v.card.name}（${v.tag}）`),
  ].join(' / ');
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
    h('div', { class: 'lp-mech-sub' }, `耐久 ${mech.maxHp} · 能量 ${mech.energy} · 抽 ${mech.draw} · 燃油 ${mech.fuelBase}`),
    mech.desc ? h('div', { class: 'lp-mech-assist' }, mech.desc) : null,
    mech.erosion
      ? h(
          'div',
          { class: 'lp-mech-assist' },
          h('b', {}, `固有机制 · ${mech.erosion.name || '阿米巴侵蚀'}`),
          h('span', {}, mech.erosion.desc || '')
        )
      : null,
    mech.assist
      ? h('div', { class: 'lp-mech-assist' }, h('b', {}, `协战 · ${mech.assist.name}`), h('span', {}, mech.assist.desc))
      : null,
    mech.assistSeparated
      ? h(
          'div',
          { class: 'lp-mech-assist' },
          h('b', {}, `分离协战 · ${mech.assistSeparated.name}`),
          h('span', {}, mech.assistSeparated.desc)
        )
      : null,
    mech.assistAlt
      ? h(
          'div',
          { class: 'lp-mech-assist' },
          h('b', {}, `协战（另一模式） · ${mech.assistAlt.name}`),
          h('span', {}, mech.assistAlt.desc)
        )
      : null,
    special ? h('div', { class: 'lp-mech-special' }, h('span', {}, '特有卡'), h('b', {}, special)) : null,
    canBuy
      ? h(
          'button',
          { class: 'lp-buy', disabled: (app.meta?.light || 0) < cost, onclick: () => app.buyMech() },
          `升级 · ${cost} ✦`
        )
      : null
  );
}

export function metaScreen(app) {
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
    { class: 'screen meta-screen' },
    h(
      'div',
      { class: 'meta-head' },
      h('h2', { class: 'meta-title' }, '强化'),
      h(
        'div',
        { class: 'meta-light', title: '光粒子：每场战斗结束结算' },
        h('span', {}, '✦'),
        h('b', {}, meta.light || 0),
        h('em', {}, '光粒子')
      ),
      h('button', { class: 'btn ghost meta-back', onclick: () => app.closeMeta() }, '返回')
    ),
    h(
      'div',
      { class: 'meta-body' },
      h(
        'div',
        { class: 'meta-col meta-col-side' },
        h('div', { class: 'lp-label' }, '人间体'),
        h('div', { class: 'lp-hosts' }, ...hosts.map((p) => hostRow(app, p)))
      ),
      h(
        'div',
        { class: 'meta-col' },
        passives.length
          ? h(
              'div',
              { class: 'meta-section' },
              h('div', { class: 'lp-label' }, '被动', def ? h('span', { class: 'lp-label-sub' }, ` · ${def.name}`) : null),
              h('div', { class: 'lp-passives' }, ...passives.map((k) => passiveRow(app, k, ownedPassives.has(k))))
            )
          : null,
        h(
          'div',
          { class: 'meta-section' },
          h(
            'div',
            { class: 'lp-label' },
            '机体路线',
            def ? h('span', { class: 'lp-label-sub' }, ` · ${def.name}${current ? ` · ${current.name}` : ''}`) : null
          ),
          mechs.length
            ? h('div', { class: 'lp-mechs' }, ...mechs.map((m) => mechRow(app, m, { owned: owned.includes(m.id), current: current?.id === m.id })))
            : h(
                'div',
                { class: 'lp-empty' },
                def?.custom ? '自定义主角没有固定机体路线，出击时自由选择一台已解锁的机体。' : '这一位人间体的机体路线还在制作中。'
              )
        )
      )
    )
  );
}
