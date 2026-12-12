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

  const pips = h('div', { class: 'fuel-pips', title: '燃油：每次行动消耗 1 点，耗尽后需补给 1 回合' });
  for (let i = 0; i < Math.max(fuelMax, 1); i++) {
    pips.appendChild(h('i', { class: i < fuel ? 'on' : '' }));
  }

  return h(
    'div',
    { class: 'topbar' },
    h('div', { class: 'brand' }, '光之羁绊', h('small', {}, 'ULTRA')),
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
      h('span', { class: 'tb-label' }, inTiga ? '剩余' : '燃油'),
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
  const view = cardView(app.db, inst);
  // 空仓战法之类的本回合减费：显示与点数都用覆盖后的费用
  const shownCost = opts.costOverride != null ? opts.costOverride : view.cost;
  const cls = ['card'];
  if (opts.selected) cls.push('selected');
  if (opts.disabled) cls.push('disabled');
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
    },
    h('div', { class: 'cost' }, shownCost),
    h('div', { class: view.name.length >= 6 ? 'cname long' : 'cname' }, view.name),
    h('div', { class: 'cart' }, view.glyph),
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
            h('li', {}, '每位人间体的第一条被动默认解锁，其余需要光粒子，在「光之羁绊」面板里逐条解锁。'),
            h('li', {}, '解锁是永久的，跨局保留；同一位人间体换机体不会影响已解锁的被动。'),
            h('li', {}, '被动会自动参与战斗结算，不需要手动装配。'),
            h('li', {}, '下面列出的是当前已实装的人间体被动，未解锁的也可以先看效果。')
          ),
          ...Object.values(db.config.passiveInfo || {}).map((p) =>
            h('div', { class: 'help-ability' }, h('b', {}, p.name), h('span', {}, p.desc))
          )
        ),
        h(
          'div',
          { class: 'help-section' },
          h('h4', {}, '五、最终战'),
          h(
            'p',
            {},
            '奥特曼的生命是当前机体基础耐久的 2 倍，基础存在 4 回合、暴击 20%。体格提升生命，操纵提升回合，瞄准提升暴击。加坦杰厄每回合行动 2 次；石化光线威力 40、消耗 2 次行动，50% 石化 1 回合。战斗中可切换形态（当前实装：迪迦的复合型 / 空中型 / 力量型），形态切换消耗 1 行动，且切换卡不会每回合都上手。'
          ),
          h(
            'p',
            { style: { color: 'var(--red)', marginTop: '8px' } },
            '道中机体被击毁时，人间体会立即变身，但这一场无论胜负，本局都会直接结束。机体要留到最后一战。'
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
            '机体路线：飞燕一号 → 飞燕二号 → 飞燕EX-J号 → 雅格迪斯号。每台机体的耐久、能量、燃油、战术卡组与协战效果都不同，开局时按当前机体生效。'
          ),
          h(
            'ul',
            {},
            h('li', {}, '飞燕一号 · 斯特加摩托车：羁绊 > 1 时，每次攻击 20% 追加 2 点伤害。'),
            h('li', {}, '飞燕二号 · 装甲车：奇数回合 +4 护盾，偶数回合 +3 伤害；羁绊 > 3 时两者同时生效。'),
            h('li', {}, '飞燕EX-J号 · 皮帕坦克：敌人身上有护盾时，本回合伤害 +4。'),
            h('li', {}, '雅格迪斯号 · 海豚号：受到致命伤害时 20% 压低 5 点，并获得 1 回合「弹药充足」（行动次数 +1）。')
          ),
          h('p', {}, '飞鸟信、早田进是预留人间体，内容制作中，面板上看得见但暂时无法解锁。')
        ),
        h(
          'div',
          { class: 'help-section' },
          h('h4', {}, '八、剧本与难度'),
          h(
            'p',
            {},
            '「新的出击」之后先选剧本，再选难度。每条剧本都是简单通关后才解锁困难。现在开放三条：「致以辉煌的人」（迪迦本篇）三幕打完邪神加坦杰厄通关，困难追加第四幕·超古代沉睡的光；「探寻新领域」（戴拿篇）三幕打完泰拉诺伊德与奈奥盖加雷德通关，困难追加第四幕·太阳系毁灭；「散落在银河的五颗星」（昭和群星）三幕打完布莱克王与纳克尔星人通关，困难追加第四幕·你是未来的艾斯。'
          ),
          h(
            'ul',
            {},
            h('li', {}, '致以辉煌的人 · 第四幕的对手是卡蜜拉、希特拉、达拉姆与佐加群，首领是迪莫杰厄。'),
            h('li', {}, '该幕道中机体被击毁不会变身，直接判负——这一次没有光来救你。'),
            h('li', {}, '迪莫杰厄带「魔超兽」：攻击没有「光明」的角色时，15% 令其眩晕。'),
            h('li', {}, '探寻新领域 · 道中除了斯菲亚球体，还会遇到奈奥达兰比尔、姑获鸟、火焰哥尔赞、加拉翁、莫斯阿甲、希尔巴贡、奈奥扎尔斯、古雷格尔人与撒旦拉布摩斯；第四幕要面对古兰斯菲亚本体。'),
            h('li', {}, '两条剧本的第四幕道中都是「坠机即判负、不给变身」，但缘由不同：迪迦线是神光棒化作灰烬，戴拿线是权藤参谋的光能量只够撑最后一次战斗。首领战仍保留一次变身。'),
            h('li', {}, '散落在银河的五颗星 · 三幕分别对上杰顿、噶次星人（成对）与布莱克王＋纳克尔星人，强敌是哥莫拉、金古桥、贝蒙斯坦；第四幕强敌换成希波利特星人，首领是强博王。')
          )
        )
      ),
  });
}

export function bondModal(app, onPick) {
  setModal(app, {
    title: '选择羁绊',
    build: () => {
      const grid = h('div', { class: 'bond-grid' });
      for (const b of app.db.bondList.filter((x) => (x.protagonist || 'daigo') === (app.run?.protagonist || 'daigo'))) {
        const owned = app.run.hasBond(b.id);
        grid.appendChild(
          h(
            'button',
            {
              class: `bond-card ${owned ? 'owned' : ''}`,
              disabled: owned,
              onclick: owned ? null : () => onPick(b.id),
            },
            h('div', { class: 'bond-glyph' }, b.glyph),
            h('div', { class: 'bond-name' }, b.name),
            h('div', { class: 'bond-role' }, b.role),
            h('div', { class: 'bond-desc' }, b.desc)
          )
        );
      }
      return grid;
    },
  });
}
