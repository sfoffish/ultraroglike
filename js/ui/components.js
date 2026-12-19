// 通用 UI 组件：顶栏、战术卡、耐久条、状态、羁绊、飘字、弹窗。
import { h } from './dom.js';
import { cardView, FORM_NAME, FORM_COLOR } from '../core/data.js';
import { pct } from './dom.js';

export const TYPE_NAME = { attack: '攻击', skill: '战术', power: '强化', curse: '诅咒' };
export const RARITY_NAME = { common: '普通', rare: '稀有', epic: '史诗', tiga: '光', curse: '诅咒' };
export const DAMAGE_NAME = { physical: '物理', light: '光线', firepower: '火力', bond: '羁绊' };

export function topBar(app) {
  const run = app.run;
  if (!run) return null;
  const b = app.battle;
  const inTiga = b && b.phase === 'tiga' && b.tiga;
  const hp = inTiga ? b.tiga.hp : b && b.phase === 'vehicle' ? b.v.hp : run.vehicleHp;
  const maxHp = inTiga ? b.tiga.maxHp : b && b.phase === 'vehicle' ? b.v.maxHp : run.vehicleMaxHp;
  const node = run.currentNode;
  const floor = node ? node.row + 1 : 0;
  const act = run.act;
  const fuel = b && b.phase === 'vehicle' ? b.fuel : run.fuelMax;
  const fuelMax = b && b.phase === 'vehicle' ? b.fuelMax : run.fuelMax;
  const L = run.labels || { fuel: '燃油' };

  const pips = h('div', { class: 'fuel-pips', title: `${L.fuel}：每次行动消耗 1 点，耗尽后需补给 1 回合` });
  for (let i = 0; i < Math.max(fuelMax, 1); i++) {
    pips.appendChild(h('i', { class: i < fuel ? 'on' : '' }));
  }

  return h(
    'div',
    { class: 'topbar' },
    h('div', { class: 'brand' }, '光之羁绊：同行', h('small', {}, 'ULTRA')),
    run.trial ? h('span', { class: 'tb-trial', title: '本篇免费试用：只有第一条被动与初始机体' }, '试用') : null,
    h(
      'div',
      { class: 'tb-group hp-wrap', title: inTiga ? `${run.tigaName || '奥特曼'}生命` : `${run.mechName}耐久` },
      h('span', { class: 'tb-label' }, inTiga ? '光' : '耐久'),
      h('div', { class: 'hp-bar' }, h('i', { style: { width: `${pct(hp, maxHp)}%` } })),
      h('span', { class: 'hp-text' }, h('b', {}, hp), ` / ${maxHp}`)
    ),
    h(
      'div',
      { class: 'tb-group' },
      h('span', { class: 'tb-label' }, '经费'),
      h('span', { class: 'gold' }, run.budget)
    ),
    h(
      'div',
      { class: 'tb-group' },
      h('span', { class: 'tb-label' }, inTiga ? '剩余' : L.fuel),
      inTiga ? h('span', { class: 'gold', style: { fontSize: '12px' } }, `${b.tiga.turnsLeft} 回合`) : pips
    ),
    bondStrip(app),
    h('div', { class: 'tb-spacer' }),
    h('div', { class: 'tb-act' }, `${act.name} · ${act.title}　第 ${floor} / ${run.map.floors} 层`),
    h(
      'div',
      { class: 'tb-group' },
      h('button', { class: 'tb-btn', onclick: () => app.showDeck(), title: '查看战术卡' }, '卡组'),
      h('button', { class: 'tb-btn', onclick: () => app.showHelp(), title: '玩法说明' }, '说明'),
      h('button', { class: 'tb-btn', onclick: () => app.confirmMenus(), title: '返回主菜单' }, '菜单')
    )
  );
}

export function bondStrip(app) {
  const wrap = h('div', { class: 'bond-strip' });
  for (const id of app.run.bonds) {
    const b = app.db.bonds.get(id);
    if (!b) continue;
    wrap.appendChild(
      h(
        'div',
        { class: 'bond', title: `${b.name} · ${b.role}\n${b.desc}`, onclick: () => app.showBondInfo?.(id) },
        b.glyph || '绊'
      )
    );
  }
  return wrap;
}

export function bondInfoModal(app, id) {
  const b = app.db.bonds.get(id);
  if (!b) return;
  const unlocked = !!app.run?.bondAbilities?.includes(id);
  const hasBase = (b.effects || []).length > 0;
  const trigger = { combat_start: '战斗开始时', passive: '常驻', on_attack: '攻击时', turn_start: '回合开始时' }[b.trigger] || '常驻';
  setModal(app, {
    title: '羁绊详情',
    build: () =>
      h(
        'div',
        { class: 'bond-info' },
        h(
          'div',
          { class: 'bond-info-head' },
          h('div', { class: 'bond-glyph' }, b.glyph || '绊'),
          h('div', {}, h('div', { class: 'bond-name' }, b.name), h('div', { class: 'bond-role' }, b.role))
        ),
        h(
          'div',
          { class: 'bond-info-sec' },
          h('h4', {}, '总体效果'),
          h('p', {}, b.desc || ''),
          h('p', { class: 'hint' }, `基础：${hasBase ? `${trigger}触发` : '无额外基础效果（提供 1 名羁绊人数）'}`),
          b.abilityName
            ? h('p', { class: 'hint' }, `羁绊能力「${b.abilityName}」：${b.abilityDesc || ''}`)
            : null
        ),
        h(
          'div',
          { class: 'bond-info-sec' },
          h('h4', {}, '当前实现效果'),
          h(
            'div',
            { class: 'bond-info-row' },
            h('span', { class: 'chip' }, '基础'),
            h('span', {}, b.desc || '无额外基础效果（只提供 1 名羁绊人数）')
          ),
          h(
            'div',
            { class: 'bond-info-row' },
            h('span', { class: 'chip' }, '能力'),
            h(
              'span',
              {},
              unlocked
                ? `已解锁「${b.abilityName}」：${b.abilityDesc || ''}`
                : hasBase
                  ? `未解锁${b.abilityName ? `「${b.abilityName}」` : ''}，当前仅基础效果生效（整备花 200 经费解锁）`
                  : `未解锁${b.abilityName ? `「${b.abilityName}」` : ''}，当前无额外效果（整备花 200 经费解锁）`
            )
          )
        ),
        h(
          'div',
          { class: 'bond-info-foot hint' },
          `已招募 ${app.run?.bonds?.length || 0} 名羁绊 · 有效羁绊 ${app.battle?.effectiveBonds?.() ?? 0}`
        )
      ),
  });
}

export function hpBar(hp, max, cls = 'fbar') {
  return h('div', { class: `hp-bar ${cls}` }, h('i', { style: { width: `${pct(hp, max)}%` } }));
}

// 难度星级：1-5 星，用实心/空心星拼出来（剧本选择与难度选择共用）
export function starsText(n) {
  const v = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
  return '★'.repeat(v) + '☆'.repeat(5 - v);
}

export function statusChips(app, statuses) {
  const wrap = h('div', { class: 'status-row' });
  const cfg = app.db.config.statuses;
  for (const [key, value] of Object.entries(statuses || {})) {
    if (!value) continue;
    const info = cfg[key] || { name: key, glyph: key[0], color: '#999', desc: '' };
    const title = `${info.name}${value > 1 ? ` ×${value}` : ''}`;
    const tip = `${title}\n${info.desc || ''}`;
    wrap.appendChild(
      h(
        'span',
        { class: 'chip', style: { '--c': info.color }, 'data-tip': tip, title: tip },
        h('b', {}, value),
        info.name
      )
    );
  }
  return wrap;
}

export function cardEl(app, inst, opts = {}) {
  const view = app.battle?.viewCard ? app.battle.viewCard(inst) : cardView(app.db, inst);
  // 空仓战法之类的本回合减费：显示与点数都用覆盖后的费用
  const shownCost = opts.costOverride != null ? opts.costOverride : view.cost;
  const cls = ['card'];
  if (opts.selected) cls.push('selected');
  if (opts.disabled) cls.push('disabled');
  if (opts.onClick || opts.onPointerDown) cls.push('clickable');
  if (opts.extraClass) cls.push(opts.extraClass);
  const dataType = view.mode === 'tiga' ? 'tiga' : view.type;
  const el = h(
    'div',
    {
      class: cls.join(' '),
      'data-type': dataType,
      'data-form': view.form || '',
      style: view.mode === 'tiga' ? { '--c': FORM_COLOR[view.form] || '#9b6bd6' } : null,
      title: `${view.name}　${view.mode === 'tiga' ? FORM_NAME[view.form] || '光' : TYPE_NAME[view.type]}\n${view.text}${view.exhaust ? '\n消耗' : ''}`,
      onclick: opts.onClick || null,
      onpointerdown: opts.onPointerDown || null,
    },
    h('div', { class: 'cost' }, shownCost),
    h('div', { class: view.name.length >= 6 ? 'cname long' : 'cname' }, view.name),
    h(
      'div',
      { class: view.art ? 'cart art' : 'cart' },
      view.art
        ? h('img', {
            class: 'cart-art',
            src: view.art,
            alt: '',
            draggable: false,
            decoding: 'async',
            onerror: (e) => {
              const wrap = e.currentTarget.parentNode;
              wrap.classList.remove('art');
              wrap.textContent = view.glyph;
            },
          })
        : view.glyph
    ),
    h('div', { class: 'ctext' }, view.text),
    h(
      'div',
      { class: 'cfoot' },
      h('span', {}, view.mode === 'tiga' ? FORM_NAME[view.form] || '光之技' : TYPE_NAME[view.type] || view.type),
      h(
        'span',
        { class: 'tag' },
        [
          view.damageType ? DAMAGE_NAME[view.damageType] : '',
          view.exhaust ? '消耗' : '',
          view.unplayable ? '封印' : '',
        ]
          .filter(Boolean)
          .join(' · ')
      )
    )
  );
  if (opts.energyBlocked) el.classList.add('disabled');
  return el;
}

export function toast(text, kind = '') {
  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) {
    wrap = h('div', { class: 'toast-wrap' });
    document.body.appendChild(wrap);
  }
  const t = h('div', { class: `toast ${kind}` }, text);
  wrap.appendChild(t);
  setTimeout(() => {
    t.classList.add('out');
    setTimeout(() => t.remove(), 320);
  }, 1600);
}

export function banner(title, sub = '', ms = 1500) {
  const b = h('div', { class: 'banner' }, h('h2', {}, title), sub ? h('p', {}, sub) : null);
  document.body.appendChild(b);
  setTimeout(() => {
    b.classList.add('out');
    setTimeout(() => b.remove(), 520);
  }, ms);
}

function centerOf(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height * 0.42 };
}

export function showPopup(uid, text, cls = '') {
  const el = uid === 'vehicle' || uid === 'player' ? document.querySelector('[data-uid="vehicle"]') : document.querySelector(`[data-uid="${uid}"]`);
  const layer = document.getElementById('fx-layer');
  if (!layer) return;
  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  if (el) {
    const c = centerOf(el);
    x = c.x;
    y = c.y;
  }
  const p = h('div', { class: `popup ${cls}` }, text);
  p.style.left = `${x}px`;
  p.style.top = `${y + (Math.random() * 18 - 9)}px`;
  layer.appendChild(p);
  setTimeout(() => p.remove(), 1000);
}

export function hitFlash(uid) {
  const el = uid === 'vehicle' || uid === 'player' ? document.querySelector('[data-uid="vehicle"]') : document.querySelector(`[data-uid="${uid}"]`);
  if (!el) return;
  el.classList.remove('hit');
  void el.offsetWidth;
  el.classList.add('hit');
}

export function setModal(app, modal) {
  app.modal = modal;
  app.render();
}

export function deckModal(app, { title = '卡组', onPick = null, filter = null, note = '' } = {}) {
  setModal(app, {
    title,
    build: () => {
      const wrap = h('div', {});
      if (note) wrap.appendChild(h('p', { class: 'hint', style: { textAlign: 'center', marginBottom: '14px' } }, note));
      if (onPick) {
        wrap.appendChild(
          h('p', { class: 'hint', style: { textAlign: 'center', marginBottom: '14px', color: 'var(--gold-soft)' } }, '点击一张卡牌以选择')
        );
      }
      const grid = h('div', { class: 'deck-grid' });
      const order = { attack: 0, skill: 1, power: 2, curse: 3 };
      const list = app.run.deck
        .map((c, i) => ({ c, i }))
        .filter(({ c, i }) => (onPick ? !filter || filter(c, i) : true))
        .sort((a, b) => {
          const va = cardView(app.db, a.c);
          const vb = cardView(app.db, b.c);
          return order[va.type] - order[vb.type] || va.cost - vb.cost || va.name.localeCompare(vb.name);
        });
      if (!list.length) grid.appendChild(h('p', { class: 'hint' }, '没有符合条件的卡牌。'));
      for (const { c, i } of list) grid.appendChild(cardEl(app, c, { onClick: onPick ? () => onPick(i) : null }));
      wrap.appendChild(grid);
      return wrap;
    },
  });
}

export function helpModal(app) {
  const db = app.db;
  const statusRows = Object.entries(db.config.statuses).map(([k, s]) =>
    h('div', { class: 'help-kv' }, h('b', { style: { color: s.color } }, s.name), s.desc)
  );
  setModal(app, {
    title: '作战手册',
    build: () =>
      h(
        'div',
        {},
        h(
          'div',
          { class: 'help-section' },
          h('h4', {}, '一、你的两条战线'),
          h(
            'p',
            {},
            '地面战斗驾驶当前机体，用战术卡击退怪兽；机体耐久归零或燃油耗尽即坠毁。最终战里，机体撑不住时人间体会举起自己的变身器（比如大古的神光棒），变身为自己的奥特曼继续战斗。'
          )
        ),
        h(
          'div',
          { class: 'help-section' },
          h('h4', {}, '二、燃油与连射'),
          h(
            'ul',
            {},
            h('li', {}, '每次行动消耗 1 点燃油；燃油耗尽后，下一回合必须补给，无法行动。'),
            h('li', {}, '燃油每强化 1 级，续航 +1 回合。'),
            h('li', {}, '连射第一次必定命中，之后每段命中率 -30%；速度每级降低 6% 衰减，满级不再衰减。'),
            h('li', {}, '火力每级 +10% 伤害；防护每级 +10% 护盾。')
          )
        ),
        h(
          'div',
          { class: 'help-section' },
          h('h4', {}, '三、经费与强化'),
          h(
            'p',
            {},
            '每场战斗结束按进度发放经费，但不会自动进入整备。强化只在道中的「整备」节点，或在「维修」时放弃维修、改为强化。经费可强化当前机体的燃油 / 防护 / 速度 / 火力，或锻炼当前人间体的体格 / 操纵 / 瞄准，各 5 级；另可花 200 经费解锁一位伙伴的新能力。'
          ),
          h(
            'p',
            {},
            '道上的「补给」节点除了给一笔经费，还会给出五张随机战术卡：可以从中挑最多两张，替换掉当前牌库里现有的卡。候选卡只来自本机自带的牌（火神炮、防御机动之类）和通用补给卡（火力整备、麻醉弹之类），不会出现别的机体的特有卡。不想换也能直接走。'
          )
        ),
        h(
          'div',
          { class: 'help-section' },
          h('h4', {}, '四、人间体被动'),
          h(
            'p',
            {},
            '每位人间体都有自己的一组被动，内容和数值各不相同。被动的加成会同时作用于驾驶的机体和变身后的奥特曼——也就是说，它们不是「只有奥特曼才吃」的加成。'
          ),
          h(
            'ul',
            {},
            h('li', {}, '每位人间体的第一条被动默认解锁，其余需要光粒子，在「强化」页里逐条解锁。'),
            h('li', {}, '解锁是永久的，跨局保留；同一位人间体换机体不会影响已解锁的被动。'),
            h('li', {}, '被动会自动参与战斗结算，不需要手动装配。'),
            h('li', {}, '具体效果在「图鉴 · 人间体」里逐位查看。')
          )
        ),
        h(
          'div',
          { class: 'help-section' },
          h('h4', {}, '五、最终战'),
          h(
            'p',
            {},
            '奥特曼的生命按机体基础耐久计算：迪迦 ×2、4 回合；戴拿 ×1.8、3 回合。两者基础暴击 20%。体格提升生命，操纵提升回合，瞄准提升暴击。迪迦可自由切换三种形态（每次 1 行动）；戴拿只能进入强壮型 / 奇迹型其中一条分支（之后只能切回闪亮型），但切换费用按本回合第几次切换递增：0 / 1 / 2…，每回合重置。三幂或者四幂的关底BOSS每回合行动 2 次。'
          ),
          h(
            'p',
            { style: { color: 'var(--red)', marginTop: '8px' } },
            '道中坠机变身获胜后，可脱离剧本（本局累计光粒子额外 +10%），或挥手回队（耐久恢复至 50%，默认每局一次，可通过被动增加）。回队用尽后获胜只能脱离。变身战败无加成，第四幕道中坠机不能变身。'
          )
        ),
        h('div', { class: 'help-section' }, h('h4', {}, '六、状态'), ...statusRows),
        h(
          'div',
          { class: 'help-section' },
          h('h4', {}, '七、光粒子与机体分线'),
          h(
            'p',
            {},
            '每场战斗结束按战果结算光粒子，存入主菜单右侧的「光之羁绊」面板，跨局永久保留。光粒子用来升级机体、解锁新的人间体。'
          ),
          h(
            'p',
            {},
            '新存档不再默认拥有任何人间体：主菜单上独立的「奥特之光」可以写下一个名字，光会按名字为你挑一位已经开放的人间体——同一个名字永远对应同一位，每个存档只有一次机会。之后再想换人，就在「选择人间体」的卡片上花 600 光粒子解锁。'
          ),
          h(
            'p',
            {},
            '还没解锁的人间体，可以在他所属的篇章里免费试用：迪迦篇是大古、戴拿篇是飞鸟信、五颗星篇是早田进与诸星团（乡秀树、北斗星司待实装）。试用只有第一条被动和初始等级的机体，本局结束不会留下解锁——想永久拥有，还是得靠光粒子或「奥特之光」。'
          ),
          h(
            'p',
            {},
            '每个人间体各有不同的机体路线。每台机体的耐久、能量、燃油、战术卡组与协战效果都不同，开局时按当前机体生效。'
          )
        ),
        h(
          'div',
          { class: 'help-section' },
          h('h4', {}, '八、剧本与难度'),
          h(
            'p',
            {},
            '「新的出击」之后先选剧本，再选难度。每条剧本都是简单通关后才解锁困难。简单难度只有三幂，困难难度会出现第四幂，困难难度中，玩家会解锁新的玩法。'
          )
        )
      ),
  });
}

// 羁绊一览：按本局能招募的池子列出（自定义人间体不限出身 = 全部羁绊），
// 已招募的排在前面并标出来——自选人间体打开时不能是一片空白。
export function bondModal(app, onPick) {
  const run = app.run;
  const pool = run?.bondPool || app.db.bondList;
  const ownedOf = (b) => !!(run && run.hasBond(b.id));
  const list = [...pool].sort((a, b) => Number(ownedOf(b)) - Number(ownedOf(a)));
  setModal(app, {
    title: '羁绊一览',
    build: () => {
      const owned = list.filter(ownedOf).length;
      const wrap = h('div', { class: 'bond-view' });
      wrap.appendChild(
        h(
          'p',
          { class: 'hint bond-view-head' },
          `已招募 ${owned} / ${run?.maxBonds ?? list.length} 位` +
            (run?.protagonist === 'custom' ? ' · 自定义人间体不限出身' : '') +
            ' · 新羁绊只能在事件中招募'
        )
      );
      const grid = h('div', { class: 'bond-grid' });
      for (const b of list) {
        const has = ownedOf(b);
        grid.appendChild(
          h(
            'button',
            {
              class: `bond-card ${has ? 'owned' : ''}`,
              disabled: has,
              onclick: has ? null : () => onPick && onPick(b.id),
            },
            h('div', { class: 'bond-glyph' }, b.glyph || '绊'),
            h('div', { class: 'bond-name' }, b.name),
            h('div', { class: 'bond-role' }, b.role),
            h('div', { class: 'bond-desc' }, b.desc),
            has ? h('div', { class: 'bond-owned' }, '已招募') : null
          )
        );
      }
      wrap.appendChild(grid);
      return wrap;
    },
  });
}

// 补给 / 整备的换牌刷新按钮：第一次免费，之后 10 / 20 / 40 / 80…
// record 是 payload.supply 或 payload.shop（含 options / used / refreshes）。
export function cardRefreshButton(app, record, kind) {
  if (!record) return null;
  const max = record.max || (kind === 'shop' ? 1 : 2);
  const full = (record.used || []).length >= max;
  const cost = app.run.refreshCost(record.refreshes || 0);
  const enough = app.run.budget >= cost;
  return h(
    'button',
    {
      class: 'btn small',
      disabled: full || !enough,
      title: full ? '替换名额已经用完' : enough ? '重新随机可替换的卡牌' : `经费不足（需要 ${cost}）`,
      onclick: full || !enough ? null : () => app.refreshCards(kind),
    },
    cost === 0 ? '刷新（免费）' : `刷新 ${cost} 经费`
  );
}
