// 模板数据层：加载 JSON → 建索引 → 校验 → 卡牌视图（合并形态、生成描述）。
// 所有玩法数值都来自 data/*.json。

export const DATA_FILES = ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios'];

// 攻击分三类：火力（实弹 / 火炮）、光线（光束 / 光弹）、物理（格斗 / 冲击）。
const DAMAGE_TYPES = new Set(['firepower', 'light', 'physical']);

const KNOWN_EFFECTS = new Set([
  'damage', 'damage_all', 'damage_random', 'damage_pierce', 'damage_speed_diff', 'damage_turns', 'damage_bond', 'damage_chain', 'damage_physique',
  'block', 'draw', 'energy', 'heal', 'lose_hp', 'fuel',
  'status_self', 'status_enemy', 'status_all', 'purge', 'switch_form',
  'bond_damage_all', 'speed_temp', 'speed', 'crit',
  'max_hp', 'gold', 'gamble', 'budget',
  'add_card_random', 'add_curse', 'add_bond', 'add_bond_random', 'choose_upgrade', 'choose_remove',
  'lose_turn', 'damage_bonus', 'damage_firepower', 'damage_speed', 'separate', 'clear_block_self', 'cost_down', 'heal_pct', 'detonator', 'cleanse', 'poison_double', 'gold_bonus', 'shop_discount', 'lethal_save', 'rest_bonus', 'first_turn_energy',
]);

export async function loadDatabase(baseUrl = 'data') {
  const raws = {};
  for (const name of DATA_FILES) {
    const res = await fetch(`${baseUrl}/${name}.json`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`无法读取 data/${name}.json（HTTP ${res.status}）`);
    raws[name] = await res.json();
  }
  return buildDatabase(raws);
}

export function buildDatabase(raws) {
  const config = raws.config;
  const db = {
    config,
    cards: new Map(),
    cardList: [],
    enemies: new Map(),
    encounters: [],
    bonds: new Map(),
    bondList: [],
    events: new Map(),
    eventList: [],
    acts: raws.acts.acts,
    scenarios: (raws.scenarios && raws.scenarios.scenarios) || [],
    warnings: [],
  };

  for (const c of raws.cards.cards) {
    if (db.cards.has(c.id)) db.warnings.push(`卡牌 id 重复：${c.id}`);
    c.effects = c.effects || [];
    c.mode = c.mode || 'vehicle';
    db.cards.set(c.id, c);
    db.cardList.push(c);
  }
  for (const e of raws.enemies.enemies) {
    e.moves = e.moves || [];
    e.tags = e.tags || [];
    e.atk = e.atk || 8;
    e.def = e.def || 0;
    e.spd = e.spd || 0;
    db.enemies.set(e.id, e);
  }
  db.encounters = raws.encounters.encounters;
  for (const b of raws.bonds.bonds) {
    b.effects = b.effects || [];
    db.bonds.set(b.id, b);
    db.bondList.push(b);
  }
  for (const ev of raws.events.events) {
    ev.options = ev.options || [];
    db.events.set(ev.id, ev);
    db.eventList.push(ev);
  }

  validate(db);
  return db;
}

function validate(db) {
  const warn = (m) => db.warnings.push(m);
  for (const id of db.config.vehicle.deck) if (!db.cards.has(id)) warn(`飞燕一号牌组缺少卡牌：${id}`);
  for (const m of db.config.mechs || []) {
    for (const id of m.deck || []) if (!db.cards.has(id)) warn(`机体 ${m.id} 牌组缺少卡牌：${id}`);
    for (const id of m.special || []) if (!db.cards.has(id)) warn(`机体 ${m.id} 的特有卡不存在：${id}`);
  }
  for (const p of db.config.protagonists || []) {
    for (const id of p.mechs || []) {
      if (!(db.config.mechs || []).some((m) => m.id === id)) warn(`人间体 ${p.id} 指向未知机体：${id}`);
    }
  }
  for (const [form, ids] of Object.entries(db.config.tiga.decks)) {
    for (const id of ids) if (!db.cards.has(id)) warn(`${db.config.tiga.name || '奥特曼'} ${form} 形态缺少卡牌：${id}`);
  }
  for (const c of db.cardList) {
    for (const e of c.effects) {
      if (!KNOWN_EFFECTS.has(e.type)) warn(`卡牌 ${c.id} 含有未知效果：${e.type}`);
    }
    if (c.damageType && !DAMAGE_TYPES.has(c.damageType)) warn(`卡牌 ${c.id} 的伤害类型未知：${c.damageType}`);
    if (c.followup?.card && !db.cards.has(c.followup.card)) warn(`卡牌 ${c.id} 的追击卡不存在：${c.followup.card}`);
  }
  for (const enc of db.encounters) {
    for (const id of enc.enemies) if (!db.enemies.has(id)) warn(`遭遇 ${enc.id} 缺少敌人：${id}`);
  }
  for (const act of db.acts) {
    if (!db.encounters.find((e) => e.id === act.boss)) warn(`幕 ${act.id} 的首领遭遇不存在：${act.boss}`);
    for (const id of act.events) if (!db.events.has(id)) warn(`幕 ${act.id} 的事件不存在：${id}`);
  }
  const finalEnc = db.encounters.find((e) => e.kind === 'final');
  if (!finalEnc) warn('缺少最终战遭遇（kind=final）');
  for (const s of db.scenarios) {
    const diffs = s.difficulties || [];
    if (!diffs.length && s.enabled) warn(`剧本 ${s.id} 已开放但没有难度配置`);
    for (const d of diffs) {
      for (const id of d.acts || []) {
        if (!db.acts.some((a) => a.id === id)) warn(`剧本 ${s.id}·${d.id} 指向未知幕：${id}`);
      }
    }
  }
  if (db.warnings.length) console.warn('[迪迦] 模板校验警告：\n' + db.warnings.join('\n'));
}

export function statusName(db, key) {
  return db.config.statuses[key]?.name || key;
}

export function formatText(text, effects = []) {
  if (!text) return '';
  return text.replace(/\{(\d+)(\.t)?\}/g, (_, i, times) => {
    const e = effects[Number(i)];
    if (!e) return '?';
    if (times) return String(e.times || 1);
    return e.amount != null ? String(e.amount) : '?';
  });
}

export function describeEffects(db, effects = []) {
  const parts = [];
  for (const e of effects) {
    const n = e.amount;
    switch (e.type) {
      case 'damage':
        parts.push(e.times > 1 ? `造成 ${n} 点伤害，共 ${e.times} 次` : `造成 ${n} 点伤害`);
        break;
      case 'damage_all':
        parts.push(`对所有敌人造成 ${n} 点伤害`);
        break;
      case 'damage_random':
        parts.push(`随机对敌人造成 ${n} 点伤害，共 ${e.times || 1} 次`);
        break;
      case 'damage_pierce':
        parts.push(`造成 ${n} 点伤害，无视护盾`);
        break;
      case 'damage_speed_diff':
        parts.push(`造成 ${n} 点物理伤害，速度差每点 +5`);
        break;
      case 'damage_turns':
        parts.push(`造成 ${e.base} 点光线伤害，本场每经过 1 回合 +1`);
        break;
      case 'damage_chain':
        parts.push(
          `造成 ${n} 点光线伤害；随后有（${e.baseChance || 25}% + 速度×${e.speedScale || 10}）的几率再打一次，每次连发几率 -${e.decay || 30}%`
        );
        break;
      case 'damage_physique':
        parts.push(`造成 ${e.base} + 体格×${e.scale || 1} 点物理伤害`);
        break;
      case 'lose_turn':
        parts.push(`自身持续回合 -${e.amount || 1}`);
        break;
      case 'damage_bond':
        parts.push(
          `造成 ${e.base} 点光线伤害，每位羁绊 +1` + (e.bondsDouble === false ? '' : '，已解锁能力的羁绊算 2')
        );
        break;
      case 'block':
        parts.push(`获得 ${n} 点护盾`);
        break;
      case 'draw':
        parts.push(`抽 ${n} 张牌`);
        break;
      case 'energy':
        parts.push(`获得 ${n} 点能量`);
        break;
      case 'heal':
        parts.push(`回复 ${n} 点耐久`);
        break;
      case 'lose_hp':
        parts.push(`失去 ${n} 点耐久`);
        break;
      case 'fuel':
        parts.push(`补充 ${n} 点燃油`);
        break;
      case 'status_self':
      case 'status_enemy':
      case 'status_all': {
        const who = e.type === 'status_self' ? '自己' : e.type === 'status_all' ? '所有敌人' : '目标';
        const name = db ? statusName(db, e.status) : e.status;
        parts.push(`使${who}获得 ${n} 层${name}`);
        break;
      }
      case 'purge':
        parts.push('清除敌人的全部增益');
        break;
      case 'switch_form': {
        const names = { multi: '复合型', sky: '空中型', power: '力量型' };
        parts.push(`变身为${names[e.form] || e.form}`);
        break;
      }
      case 'speed_temp':
        parts.push(`本回合速度 +${n}`);
        break;
      case 'bond_damage_all':
        parts.push(`对所有敌人造成 ${n} 点羁绊伤害`);
        break;
      default:
        parts.push('');
    }
  }
  return parts.filter(Boolean).join('，') + '。';
}

export function needsTarget(effects = []) {
  return effects.some((e) =>
    ['damage', 'damage_pierce', 'damage_speed_diff', 'damage_speed', 'damage_turns', 'damage_bond', 'damage_chain', 'damage_physique', 'status_enemy', 'poison_double'].includes(e.type)
  );
}

export const FORM_NAME = { multi: '复合型', sky: '空中型', power: '力量型' };
export const FORM_COLOR = { multi: '#b06fd0', sky: '#4fa3d8', power: '#d0604a' };

export function cardView(db, inst) {
  const c = db.cards.get(inst.id);
  if (!c) throw new Error(`未知卡牌：${inst.id}`);
  const effects = c.effects;
  const text = c.text ? formatText(c.text, effects) : describeEffects(db, effects);
  return {
    id: c.id,
    name: c.name,
    mode: c.mode,
    form: c.form || null,
    type: c.type,
    rarity: c.rarity,
    glyph: c.glyph || '？',
    cost: c.cost,
    damageType: c.damageType || null,
    text,
    effects,
    exhaust: !!c.exhaust,
    innate: !!c.innate,
    unplayable: !!c.unplayable,
    hidden: !!c.hidden,
    followup: c.followup || null,
    target: needsTarget(effects),
  };
}

export function bondView(db, id) {
  const b = db.bonds.get(id);
  return b || { id, name: id, glyph: '？', role: '', desc: '', effects: [] };
}

export function rollBudget(db, rng, kind) {
  const table = db.config.budget;
  const range = table[kind] || table.battle;
  return rng.int(range[0], range[1]);
}
