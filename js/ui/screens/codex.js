// 图鉴：人间体 / 奥特曼 / 机体 / 怪兽。开局界面进入，纯查看，不改任何状态。
import { h } from '../dom.js';
import { cardEl } from '../components.js';
import {
  FORM_NAME,
  FORM_COLOR,
  ultraByName,
  mechFor,
  mechVariants,
  SILVER_EAGLE_CARD_SWAP,
  DASH_BIRD1_CARD_SWAP,
  DASH_MOTHERSHIP_CARD_SWAP,
} from '../../core/data.js';
import { unlockedPassives, protagonistUnlocked, mechList, ownedMechIds } from '../../core/meta.js';

const TABS = [
  { id: 'host', label: '人间体' },
  { id: 'ultra', label: '奥特曼' },
  { id: 'mech', label: '机体' },
  { id: 'monster', label: '怪兽' },
  { id: 'supply', label: '补给' },
];

const INTENT_LABEL = {
  attack: '攻击',
  defend: '防御',
  buff: '强化',
  debuff: '干扰',
  attack_debuff: '攻击 + 干扰',
  attack_block: '攻击 + 防御',
  attack_heal: '攻击 + 回复',
  heal: '回复',
};

// 图鉴头图。立绘原本取景不统一（有的画得像半身像，有的把整条身子都画进去），
// 所以允许在配置里给一个 artFocus = { zoom, x, y }：在固定框里放大 + 裁切，
// 让各家头部落在同一个高度、同一个大小，看起来才是同一套立绘。
function heroArt(src, focus) {
  if (!src) return null;
  const style = focus
    ? {
        transform: `scale(${focus.zoom || 1})`,
        transformOrigin: `${focus.x ?? 50}% ${focus.y ?? 50}%`,
      }
    : null;
  return h(
    'div',
    { class: 'codex-hero-frame' },
    h('img', { class: 'codex-hero-art', src, alt: '', style })
  );
}

function moveText(db, m) {
  const parts = [];
  if (m.damage) parts.push(m.times > 1 ? `攻击 ${m.damage}×${m.times}` : `攻击 ${m.damage}`);
  if (m.block) parts.push(`护盾 ${m.block}`);
  if (m.heal) parts.push(`回复 ${m.heal}`);
  if (m.status) {
    const s = db.config.statuses[m.status]?.name || m.status;
    parts.push(`${s} ${m.amount > 0 ? '+' : ''}${m.amount}`);
  }
  if (m.drain) parts.push(`${m.drain.chance != null ? m.drain.chance + '% ' : ''}燃料/持续回合 -${m.drain.fuel || 1}`);
  if (m.cost > 1) parts.push(`消耗 ${m.cost} 行动`);
  if (m.bonusVsUltraBrothers) parts.push(`对奥特六兄弟 +${m.bonusVsUltraBrothers}`);
  return parts.join(' · ') || '—';
}

function entriesFor(app, tab) {
  const db = app.db;
  if (tab === 'host') {
    return (db.config.protagonists || []).map((p) => ({
      id: p.id,
      name: p.name,
      glyph: p.glyph || '人',
      sub: p.title || '',
      locked: !!p.locked,
    }));
  }
  if (tab === 'ultra') {
    const seen = new Set();
    const out = [];
    for (const p of db.config.protagonists || []) {
      const name = p.ultraman;
      if (!name || seen.has(name)) continue;
      seen.add(name);
      const implemented = !!ultraByNameLoose(db, name);
      out.push({ id: name, name, glyph: name.slice(0, 1), sub: implemented ? '已实装' : '内容制作中', locked: !implemented });
    }
    return out;
  }
  if (tab === 'mech') {
    return (db.config.mechs || []).map((m) => ({
      id: m.id,
      name: m.name,
      glyph: `T${m.tier}`,
      sub: m.assist ? m.assist.name : '',
      locked: false,
    }));
  }
  return [...db.enemies.values()].map((e) => ({
    id: e.id,
    name: e.name,
    glyph: e.glyph || e.name.slice(0, 1),
    sub: e.tags?.length ? e.tags.join(' / ') : '',
    locked: false,
  }));
}

function cardGrid(app, ids) {
  const grid = h('div', { class: 'deck-grid codex-cards' });
  for (const id of ids || []) {
    if (!app.db.cards.get(id)) continue;
    grid.appendChild(cardEl(app, { id }, {}));
  }
  return grid;
}

function statRow(pairs) {
  return h(
    'div',
    { class: 'codex-stats' },
    ...pairs.filter(([, v]) => v != null && v !== '').map(([k, v]) =>
      h('div', { class: 'codex-stat' }, h('span', {}, k), h('b', {}, String(v)))
    )
  );
}

function section(title, ...children) {
  return h('div', { class: 'codex-section' }, h('h4', {}, title), ...children);
}

// 追击条件 → 中文说明。字段与 Battle.resolveFollowup 的判定一一对应。
function requireText(db, req = {}) {
  const parts = [];
  if (req.advancedBond) {
    const b = db.bonds.get(req.advancedBond);
    parts.push(`已招募「${b?.name || req.advancedBond}」并解锁进阶「${b?.abilityName || req.advancedBond}」`);
  }
  if (req.form) parts.push(`当前为${FORM_NAME[req.form] || req.form}`);
  if (req.status) parts.push(`自身处于「${db.config.statuses?.[req.status]?.name || req.status}」状态`);
  if (req.physique != null) parts.push(`体格 ≥ ${req.physique}`);
  if (req.hpBelowPct != null) parts.push(`自身生命低于 ${req.hpBelowPct}%`);
  if (req.speedAbove != null) parts.push(`当前速度 > ${req.speedAbove}`);
  if (req.energyAbove != null) parts.push(`自身「能源」> ${req.energyAbove} 层`);
  if (req.chainHitsAbove != null) parts.push(`本次连击命中 > ${req.chainHitsAbove}`);
  if (req.advancedBondsAbove != null) parts.push(`已解锁的进阶羁绊 > ${req.advancedBondsAbove} 个`);
  if (req.protagonist) {
    const list = Array.isArray(req.protagonist) ? req.protagonist : [req.protagonist];
    const names = list.map((id) =>
      id === 'custom' ? '自定义主角' : db.config.protagonists?.find((p) => p.id === id)?.name || id
    );
    parts.push(`人间体为${names.join(' / ')}`);
  }
  if (req.crit) parts.push('这张卡造成暴击');
  if (req.turnsFull) parts.push('剩余持续回合为最大值');
  if (req.sameIceAx) parts.push('本回合连续使用冰斧劈砍 / 冰斧念力切割');
  return parts.join('，');
}

// 追击关系索引：追击卡 id → [{ card, require }]
function followupSources(db) {
  const map = new Map();
  for (const c of db.cardList || []) {
    const f = c.followup;
    if (!f?.card) continue;
    if (!map.has(f.card)) map.set(f.card, []);
    map.get(f.card).push({ card: c, require: f.require || {} });
  }
  return map;
}

function followupSection(app, cfg = {}) {
  const db = app.db;
  const forms = cfg.forms || {};
  const hidden = (db.cardList || []).filter((c) => c.mode === 'tiga' && c.hidden && forms[c.form]);
  if (!hidden.length) return null;
  const sources = followupSources(db);
  return section(
    '追击卡（平时抽不到，满足条件时自动追击打出）',
    h(
      'div',
      { class: 'codex-followups' },
      ...hidden.map((c) => {
        const list = sources.get(c.id) || [];
        return h(
          'div',
          { class: 'codex-followup' },
          cardEl(app, { id: c.id }, {}),
          h(
            'div',
            { class: 'codex-followup-info' },
            h('div', { class: 'codex-followup-label' }, '触发条件'),
            list.length
              ? h(
                  'ul',
                  { class: 'codex-followup-list' },
                  ...list.map((s) => {
                    const cond = requireText(db, s.require);
                    return h(
                      'li',
                      {},
                      '使用「',
                      h('b', {}, s.card.name),
                      '」后',
                      cond ? `，若满足：${cond}` : '',
                      ' → 自动打出这张卡'
                    );
                  })
                )
              : c.bondTrigger
                ? h('div', { class: 'hint' }, c.bondTrigger)
                : h('div', { class: 'hint' }, '没有追击来源，只能通过其它方式获得。'),
            h(
              'div',
              { class: 'codex-followup-note' },
              c.repeatable
                ? '追击不消耗能量、不进入牌堆；每次满足条件时均可触发。'
                : '追击不消耗能量、不进入牌堆；每张追击卡在一场战斗中只能触发一次。'
            )
          )
        );
      })
    )
  );
}

function hostDetail(app, id) {
  const db = app.db;
  const meta = app.meta || { protagonists: {} };
  const p = (db.config.protagonists || []).find((x) => x.id === id);
  if (!p) return h('p', { class: 'hint' }, '没有这位人间体。');
  const info = db.config.passiveInfo || {};
  const owned = new Set(unlockedPassives(meta, db, id));
  const mechs = mechList(db, id);
  // 锁定角色尚未开放，不能把“首机默认拥有”画成已拥有的机体进度。
  const ownedMechs = p.locked ? [] : ownedMechIds(meta, db, id);
  const bonds = db.bondList.filter((b) => (b.protagonist || 'daigo') === id);

  return h(
    'div',
    { class: 'codex-detail-inner' },
    h(
      'div',
      { class: 'codex-hero' },
      p.art ? heroArt(p.art, p.artFocus) : h('div', { class: 'codex-hero-glyph' }, p.glyph || '人'),
      h(
        'div',
        { class: 'codex-hero-info' },
        h('div', { class: 'codex-hero-name' }, p.name, p.locked ? h('span', { class: 'codex-badge locked' }, p.lockNote || '未开放') : null),
        h('div', { class: 'codex-hero-sub' }, p.title || ''),
        h('div', { class: 'codex-hero-desc' }, p.desc || '')
      )
    ),
    statRow([
      [p.summon ? '道具' : '变身器', p.device || '变身器'],
      ['变身后', p.custom ? '出击时选择' : p.ultraman || '奥特曼'],
      [
        '可用机体',
        p.custom
          ? '自由选择'
          : mechs.length
            ? p.locked
              ? `${mechs.length} 台 · 未开放`
              : `${ownedMechs.length} / ${mechs.length} 台`
            : '内容制作中',
      ],
    ]),
    section(
      '被动',
      p.passives?.length
        ? h(
            'div',
            { class: 'codex-passives' },
            ...p.passives.map((key) => {
              const info2 = info[key] || { name: key, desc: '' };
              const on = owned.has(key);
              return h(
                'div',
                { class: `codex-passive ${on ? 'owned' : 'locked'}` },
                h('div', { class: 'codex-passive-head' }, h('b', {}, info2.name), h('span', {}, on ? '已解锁' : '未解锁')),
                h('div', { class: 'codex-passive-desc' }, info2.desc)
              );
            })
          )
        : h('p', { class: 'hint' }, '这一位人间体的被动还在制作中。')
    ),
    section(
      '机体路线',
      mechs.length
        ? h(
            'div',
            { class: 'codex-route' },
            ...mechs.map((m, i) =>
              h(
                'span',
                { class: `codex-route-item ${ownedMechs.includes(m.id) ? 'owned' : ''}` },
                i > 0 ? h('em', {}, '→') : null,
                m.name
              )
            )
          )
        : h('p', { class: 'hint' }, p.custom ? '自由选择 —— 出击时从已解锁的机体里挑一台。' : '内容制作中。')
    ),
    section(
      '羁绊',
      bonds.length
        ? h(
            'div',
            { class: 'codex-bonds' },
            ...bonds.map((b) =>
              h(
                'div',
                { class: 'codex-bond' },
                h(
                  'div',
                  { class: 'codex-bond-head' },
                  h('span', { class: 'codex-bond-glyph' }, b.glyph || '绊'),
                  h('span', { class: 'codex-bond-name' }, b.name),
                  h('span', { class: 'codex-bond-role' }, b.role || '')
                ),
                h('div', { class: 'codex-bond-desc' }, b.desc || ''),
                b.abilityName
                  ? h(
                      'div',
                      { class: 'codex-bond-ability' },
                      h('b', {}, `羁绊能力「${b.abilityName}」`),
                      h('span', {}, b.abilityDesc || '')
                    )
                  : null
              )
            )
          )
        : h('p', { class: 'hint' }, '这一位人间体还没有羁绊。')
    )
  );
}

// 「盖亚奥特曼/阿古茹奥特曼」这类双人名称：按 / 拆开，命中任意一位就算实装
function ultraByNameLoose(db, name) {
  if (!name) return null;
  const direct = ultraByName(db, name);
  if (direct) return direct;
  for (const part of String(name).split('/')) {
    const hit = ultraByName(db, part.trim());
    if (hit) return hit;
  }
  return null;
}

// 图鉴立绘解析（导出给测试用）：
// 1) 双人条目优先用 ultraArts 中“完整双人名”的同框立绘（盖亚&阿古茹、罗索&布鲁、银河&维克特利）；
// 2) 已实装模板用它的 art；
// 3) 未实装但同名怪兽（如人间体条目“哥莫拉”）借用怪兽图鉴立绘。
export function ultraCodexArt(db, id) {
  const cfg = ultraByNameLoose(db, id) || {};
  const arts = db.config.ultraArts || {};
  const teamArt = String(id).includes('/') ? arts[id] || '' : '';
  let enemyArt = '';
  if (!cfg.name) {
    for (const enemy of db.enemies?.values?.() || []) {
      if (enemy.name === id && enemy.art) {
        enemyArt = enemy.art;
        break;
      }
    }
  }
  return { cfg, art: teamArt || cfg.art || arts[cfg.name || id] || enemyArt || '' };
}

function ultraDetail(app, id) {
  const db = app.db;
  const { cfg, art } = ultraCodexArt(db, id);
  if (!cfg.name) {
    // 还没实装的奥特曼：有立绘就先展示立绘，别只给一句「制作中」
    return h(
      'div',
      { class: 'codex-detail-inner' },
      h(
        'div',
        { class: 'codex-hero' },
        art ? heroArt(art, null) : h('div', { class: 'codex-hero-glyph' }, id.slice(0, 1)),
        h(
          'div',
          { class: 'codex-hero-info' },
          h('div', { class: 'codex-hero-name' }, id),
          h('div', { class: 'codex-hero-sub' }, '内容制作中'),
          h('div', { class: 'codex-hero-desc' }, '这位奥特曼的最终战形态还在制作中，先放一张立绘。')
        )
      )
    );
  }
  const forms = Object.keys(cfg.decks || {});
  return h(
    'div',
    { class: 'codex-detail-inner' },
    h(
      'div',
      { class: 'codex-hero' },
      art ? heroArt(art, cfg.artFocus) : h('div', { class: 'codex-hero-glyph' }, '光'),
      h(
        'div',
        { class: 'codex-hero-info' },
        h('div', { class: 'codex-hero-name' }, String(id).includes('/') ? id : cfg.name || '奥特曼'),
        h('div', { class: 'codex-hero-sub' }, '最终战的形态'),
        h('div', { class: 'codex-hero-desc' }, '机体坠毁或燃油耗尽后变身登场。生命、回合与暴击由人间体的体格 / 操纵 / 瞄准决定。')
      )
    ),
    statRow([
      ['生命', `机体基础耐久 ×${cfg.hpMultiplier || 2}`],
      ['存在回合', `${cfg.baseTurns || 3} 回合`],
      ['基础暴击', `${cfg.baseCrit || 20}%`],
      ['机体基础暴击', `${db.config.vehicle?.baseCrit ?? 5}%`],
      ['每回合能量', cfg.energy || 3],
      ['每回合手牌', cfg.handSize || 4],
    ]),
    ...forms.map((form) =>
      section(
        `${cfg.forms?.[form]?.name || FORM_NAME[form] || form} · 卡槽`,
        h(
          'div',
          { class: 'codex-form-note', style: { '--fc': cfg.forms?.[form]?.color || FORM_COLOR[form] || '#9b6bd6' } },
          cfg.forms?.[form]?.note || ''
        ),
        cardGrid(app, cfg.decks[form])
      )
    ),
    ...(cfg.extraCards?.length
      ? [
          section(
            '额外卡牌（战斗中生成）',
            h('div', { class: 'codex-form-note' }, '由「奥特手镯」在本场战斗中加入牌库'),
            cardGrid(app, cfg.extraCards)
          ),
        ]
      : []),
    followupSection(app, cfg)
  );
}

// 共用机体（如 T4 切斯特）按适能者展示各自的专属卡与初始卡组。
function mechLoadoutSection(app, m, protagonistId) {
  const db = app.db;
  const view = mechFor(db, m.id, protagonistId);
  const host = (db.config.protagonists || []).find((p) => p.id === protagonistId);
  const special = (view.special || []).map((sid) => db.cards.get(sid)?.name || sid);
  return section(
    `${host?.name || protagonistId}版`,
    h(
      'div',
      { class: 'hint', style: { margin: '-3px 0 10px' } },
      special.length ? `专属卡：${special.join(' / ')}` : '专属卡：无'
    ),
    cardGrid(app, view.deck)
  );
}

// 东马快斗 / DASH：飞鸟1号与母舰有默认 / 另一模式两套卡槽，图鉴把两套都列出来。
function dashModeDeckSections(app, m) {
  const swap =
    m.id === 'dash_bird1'
      ? DASH_BIRD1_CARD_SWAP
      : m.id === 'dash_mothership'
        ? DASH_MOTHERSHIP_CARD_SWAP
        : null;
  if (!swap) return null;
  const altName = m.altModeName || (m.id === 'dash_bird1' ? '近战模式' : '攻击模式');
  const baseName = m.id === 'dash_mothership' ? '普通模式' : '默认模式';
  const swapped = (m.deck || []).map((id) => swap[id] || id);
  const changed = (m.deck || []).filter((id) => swap[id]);
  const fromNames = changed.map((id) => app.db.cards.get(id)?.name || id);
  const toNames = changed.map((id) => app.db.cards.get(swap[id])?.name || swap[id]);
  return [
    section(
      `${baseName}卡槽`,
      h(
        'div',
        { class: 'hint', style: { margin: '-3px 0 10px' } },
        fromNames.length ? `初始牌组，含「${fromNames.join('」「')}」。` : ''
      ),
      cardGrid(app, m.deck)
    ),
    section(
      `${altName}卡槽`,
      h(
        'div',
        { class: 'hint', style: { margin: '-3px 0 10px' } },
        toNames.length ? `切换后「${fromNames.join('」「')}」同步替换为「${toNames.join('」「')}」。` : ''
      ),
      cardGrid(app, swapped)
    ),
  ];
}

function mechDetail(app, id) {
  const db = app.db;
  const m = (db.config.mechs || []).find((x) => x.id === id);
  if (!m) return h('p', { class: 'hint' }, '没有这台机体。');
  const loadouts = Object.entries(m.loadouts || {});
  const special = (m.special || []).map((sid) => db.cards.get(sid)?.name || sid);
  const variants = mechVariants(db, m);
  return h(
    'div',
    { class: 'codex-detail-inner' },
    h(
      'div',
      { class: 'codex-hero' },
      m.art ? heroArt(m.art, m.artFocus) : h('div', { class: 'codex-hero-glyph' }, m.glyph || `T${m.tier}`),
      h(
        'div',
        { class: 'codex-hero-info' },
        h('div', { class: 'codex-hero-name' }, m.name, h('span', { class: 'codex-badge' }, `T${m.tier}`)),
        m.desc ? h('div', { class: 'codex-hero-desc' }, m.desc) : null,
        h('div', { class: 'codex-hero-sub' }, m.assist ? `协战${m.assistSeparated ? '（合体）' : ''} · ${m.assist.name}` : ''),
        h('div', { class: 'codex-hero-desc' }, m.assist?.desc || ''),
        m.assistSeparated
          ? h('div', { class: 'codex-hero-sub' }, `协战（分离） · ${m.assistSeparated.name}`)
          : null,
        m.assistSeparated ? h('div', { class: 'codex-hero-desc' }, m.assistSeparated.desc) : null,
        m.assistAlt
          ? h('div', { class: 'codex-hero-sub' }, `协战（另一模式） · ${m.assistAlt.name}`)
          : null,
        m.assistAlt ? h('div', { class: 'codex-hero-desc' }, m.assistAlt.desc || '') : null
      )
    ),
    statRow([
      ['耐久', m.maxHp],
      ['每回合能量', m.energy],
      ['每回合抽牌', m.draw],
      ['燃油', m.fuelBase],
    ]),
    !loadouts.length && special.length
      ? section('特有卡', h('div', { class: 'codex-tags' }, ...special.map((s) => h('span', { class: 'codex-tag' }, s))))
      : null,
    m.erosion
      ? section(
          `固有机制 · ${m.erosion.name || '阿米巴侵蚀'}`,
          h('div', { class: 'hint' }, m.erosion.desc || '')
        )
      : null,
    m.assistSeparated
      ? section(
          '分离 / 合体',
          h(
            'div',
            { class: 'hint' },
            m.splitNote ||
              '分离机动与合体机动互相替换；激光导弹连发与分离广域打击互相替换。切换时同步替换手牌、抽牌堆与弃牌堆，不恢复耐久、能量、燃油，不重置协战触发次数；战斗结束后保留当前形态，下场战斗以该形态进入。首次获得时默认为合体形态。'
          )
        )
      : null,
    m.modeNote || m.modeSwitchCard
      ? section(
          '模式切换',
          m.modeNote ? h('div', { class: 'hint' }, m.modeNote) : null,
          m.modeSwitchCard
            ? h(
                'div',
                { class: 'hint' },
                `切换卡：${db.cards.get(m.modeSwitchCard)?.name || m.modeSwitchCard}`
              )
            : null
        )
      : null,
    m.assist?.warheadModes?.length
      ? section(
          '弹头加装',
          h(
            'div',
            { class: 'hint' },
            `每次切换消耗 ${m.assist.warheadCost ?? 2} 能量，操作独立于手牌，切换后持续到战斗结束。`
          ),
          h(
            'div',
            { class: 'codex-tags' },
            ...m.assist.warheadModes.map((mode) =>
              h('span', { class: 'codex-tag' }, `${mode.name}（${m.assist.warheadCost ?? 2}）`)
            )
          )
        )
      : null,
    variants.length
      ? section(
          '形态卡',
          h(
            'div',
            { class: 'codex-variants' },
            ...variants.map((v) =>
              h(
                'div',
                { class: 'codex-variant' },
                cardEl(app, { id: v.id }, {}),
                h(
                  'div',
                  { class: 'codex-variant-info' },
                  h('div', { class: 'codex-variant-label' }, v.from ? `${v.tag}替换「${v.from.name}」` : `${v.tag}追加`),
                  v.note ? h('div', { class: 'codex-variant-note' }, v.note) : null
                )
              )
            )
          )
        )
      : null,
    m.id === 'ugm_silver_eagle'
      ? section(
          '分离形态卡槽',
          cardGrid(
            app,
            (m.deck || []).map((id) => SILVER_EAGLE_CARD_SWAP[id] || id)
          )
        )
      : null,
    ...(loadouts.length
      ? loadouts.map(([protagonistId]) => mechLoadoutSection(app, m, protagonistId))
      : m.id === 'dash_bird1' || m.id === 'dash_mothership'
        ? dashModeDeckSections(app, m) || []
        : [section('卡槽', cardGrid(app, m.deck))])
  );
}

function monsterDetail(app, id) {
  const db = app.db;
  const e = db.enemies.get(id);
  if (!e) return h('p', { class: 'hint' }, '没有这只怪兽。');
  const tags = e.tags || [];
  // 速度评级 -5~7：负评级的多段攻击每段按「基础 30% + 每级 5%」落空
  const missCfg = db.config.enemySpeed || {};
  const speedMiss =
    e.spd < 0
      ? Math.min(95, (missCfg.multiHitMissBase ?? 30) + (missCfg.multiHitMissPerLevel ?? 5) * Math.abs(e.spd))
      : 0;
  return h(
    'div',
    { class: 'codex-detail-inner' },
    h(
      'div',
      { class: 'codex-hero' },
      e.art ? heroArt(e.art, e.artFocus) : h('div', { class: 'codex-hero-glyph' }, e.glyph || e.name.slice(0, 1)),
      h(
        'div',
        { class: 'codex-hero-info' },
        h('div', { class: 'codex-hero-name' }, e.name),
        h('div', { class: 'codex-hero-sub' }, `第 ${e.act || 1} 幕`),
        h('div', { class: 'codex-hero-desc' }, e.desc || '')
      )
    ),
    statRow([
      ['耐久', Array.isArray(e.hp) ? `${e.hp[0]} – ${e.hp[1]}` : e.hp],
      ['攻击', e.atk],
      ['防御', e.def],
      ['速度评级', speedMiss ? `${e.spd}（连击 miss ${speedMiss}%）` : e.spd],
      ['每回合行动', e.actions && e.actions > 1 ? `${e.actions} 次` : null],
    ]),
    speedMiss
      ? h(
          'p',
          { class: 'hint', style: { marginTop: '-4px' } },
          `速度评级 ${e.spd}：多段攻击的每一段有 ${speedMiss}% 几率落空（评级 0 及以上不会因速度落空）。`
        )
      : null,
    tags.length
      ? section(
          '词条',
          h(
            'div',
            { class: 'codex-tag-list' },
            ...tags.map((t) => {
              const info = db.config.tags?.[t];
              return h(
                'div',
                { class: 'codex-tag-row' },
                h('span', { class: 'codex-tag' }, info?.name || t),
                h('span', { class: 'codex-tag-desc' }, info?.desc || '无额外效果')
              );
            })
          )
        )
      : null,
    section(
      '招式',
      h(
        'div',
        { class: 'codex-moves' },
        ...(e.moves || []).map((m) =>
          h(
            'div',
            { class: 'codex-move' },
            h('b', {}, m.name),
            h('span', { class: 'codex-move-intent' }, INTENT_LABEL[m.intent] || m.intent || ''),
            h('span', { class: 'codex-move-effect' }, moveText(db, m) + ((m.times || 1) > 1 && speedMiss ? `（每段 miss ${speedMiss}%）` : ''))
          )
        )
      )
    )
  );
}

function detailFor(app, tab, id) {
  if (tab === 'host') return hostDetail(app, id);
  if (tab === 'ultra') return ultraDetail(app, id);
  if (tab === 'mech') return mechDetail(app, id);
  return monsterDetail(app, id);
}

// 补给：道中「补给」节点能换到的卡，一整页列出来
function supplyDetail(app) {
  const db = app.db;
  const ids = (db.config.supplyPool || []).filter((id) => db.cards.has(id));
  return h(
    'div',
    { class: 'codex-detail-inner' },
    h(
      'div',
      { class: 'codex-hero' },
      h('div', { class: 'codex-hero-glyph' }, '补'),
      h(
        'div',
        { class: 'codex-hero-info' },
        h('div', { class: 'codex-hero-name' }, '补给卡', h('span', { class: 'codex-badge' }, `${ids.length} 张`)),
        h('div', { class: 'codex-hero-sub' }, '道中补给节点 · 五选二'),
        h(
          'div',
          { class: 'codex-hero-desc' },
          '地图上的「补给」节点除了给经费，还会给出五张随机战术卡：最多挑两张替换当前牌库里的卡。候选池是本机自带牌加上下面这些，不会出现别的机体特有的牌。'
        )
      )
    ),
    section('可替换的卡牌', cardGrid(app, ids))
  );
}

export function codexScreen(app) {
  const tab = app.codexTab || 'host';

  const head = h(
    'div',
    { class: 'codex-head' },
    h('h2', { class: 'codex-title' }, '图鉴'),
    h(
      'div',
      { class: 'codex-tabs' },
      ...TABS.map((t) =>
        h(
          'button',
          {
            class: `codex-tab ${t.id === tab ? 'active' : ''}`,
            onclick: () => {
              app.codexTab = t.id;
              app.codexSel = null;
              app.render();
            },
          },
          t.label
        )
      )
    ),
    h('button', { class: 'btn ghost codex-back', onclick: () => app.closeCodex() }, '返回')
  );

  // 补给页不需要左侧条目列，直接一整页卡片
  if (tab === 'supply') {
    return h(
      'div',
      { class: 'screen codex-screen' },
      head,
      h('div', { class: 'codex-body' }, h('div', { class: 'codex-detail' }, supplyDetail(app)))
    );
  }

  const entries = entriesFor(app, tab);
  const selId = entries.some((e) => e.id === app.codexSel) ? app.codexSel : entries[0]?.id;

  const detail = h('div', { class: 'codex-detail' }, detailFor(app, tab, selId));

  const list = h('div', { class: 'codex-list' });
  for (const e of entries) {
    const btn = h(
      'button',
      {
        class: `codex-entry ${e.id === selId ? 'active' : ''} ${e.locked ? 'locked' : ''}`,
        onclick: () => {
          if (app.codexSel === e.id) return;
          app.codexSel = e.id;
          // 只换右侧详情，不整页重绘 —— 左侧列表的滚动位置保持不变
          for (const child of list.children) child.classList.toggle('active', child === btn);
          detail.replaceChildren(detailFor(app, tab, e.id));
          detail.scrollTop = 0;
        },
      },
      h('span', { class: 'codex-entry-glyph' }, e.glyph),
      h(
        'span',
        { class: 'codex-entry-text' },
        h('b', {}, e.name),
        e.sub ? h('small', {}, e.sub) : null
      )
    );
    list.appendChild(btn);
  }

  return h('div', { class: 'screen codex-screen' }, head, h('div', { class: 'codex-body' }, list, detail));
}
