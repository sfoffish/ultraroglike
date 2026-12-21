// 模板数据层：加载 JSON → 建索引 → 校验 → 卡牌视图（合并形态、生成描述）。
// 所有玩法数值都来自 data/*.json。

export const DATA_FILES = ['config', 'cards', 'enemies', 'encounters', 'bonds', 'events', 'acts', 'scenarios'];

// 攻击分三类：火力（实弹 / 火炮）、光线（光束 / 光弹）、物理（格斗 / 冲击）。
const DAMAGE_TYPES = new Set(['firepower', 'light', 'physical']);

const KNOWN_EFFECTS = new Set([
  'damage', 'damage_all', 'damage_random', 'damage_pierce', 'damage_speed_diff', 'damage_speed_gap', 'damage_bonus_if', 'damage_turns', 'damage_bond', 'damage_chain', 'damage_physique', 'damage_taken',
  'block', 'draw', 'energy', 'heal', 'lose_hp', 'lose_hp_pct', 'fuel', 'fuel_full',
  'status_self', 'status_enemy', 'status_all', 'status_self_chance', 'status_enemy_if_extra', 'consume_status', 'purge', 'switch_form',
  'bond_damage_all', 'speed_temp', 'speed', 'crit',
  'max_hp', 'max_hp_pct', 'gold', 'gamble', 'budget',
  'add_card_random', 'add_curse', 'add_bond', 'add_bond_random', 'choose_upgrade', 'choose_remove',
  'lose_turn', 'add_turns', 'damage_bonus', 'damage_firepower', 'damage_speed', 'damage_salvo', 'damage_energy_ray', 'damage_energy_spend', 'separate', 'recombine', 'clear_block_self', 'cost_down', 'heal_pct', 'detonator', 'cleanse', 'cleanse_all', 'poison_double', 'gold_bonus', 'shop_discount', 'lethal_save', 'rest_bonus', 'first_turn_energy', 'strip_defense',
  'duo_switch', 'duo_v2', 'final_meteor', 'warhead_effect', 'next_multi_hit_no_decay',
  'meteor_unlock', 'meteor_rearm',
  'status_self_if_firepower_used', 'next_attack_dodge', 'poison_grow', 'mac2_switch', 'uranium_load', 'un105x_poison',
  'status_self_if_hp_below', 'delayed_strike', 'strip_block', 'remove_hand_card',
  'silver_eagle_switch', 'silver_eagle_mark', 'silver_eagle_dash', 'add_cards_to_tiga_deck',
  'dash_bird1_switch', 'dash_mothership_switch',
  'execute_low_hp',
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
    for (const [protagonistId, loadout] of Object.entries(m.loadouts || {})) {
      for (const id of loadout?.deck || []) {
        if (!db.cards.has(id)) warn(`机体 ${m.id} 的 ${protagonistId} 牌组缺少卡牌：${id}`);
      }
      for (const id of loadout?.special || []) {
        if (!db.cards.has(id)) warn(`机体 ${m.id} 的 ${protagonistId} 特有卡不存在：${id}`);
      }
    }
    for (const v of m.variants || []) {
      if (!db.cards.has(v.id)) warn(`机体 ${m.id} 的形态卡不存在：${v.id}`);
      if (v.from && !db.cards.has(v.from)) warn(`机体 ${m.id} 的形态卡 ${v.id} 指向的替换目标不存在：${v.from}`);
    }
  }
  for (const p of db.config.protagonists || []) {
    for (const id of p.mechs || []) {
      if (!(db.config.mechs || []).some((m) => m.id === id)) warn(`人间体 ${p.id} 指向未知机体：${id}`);
    }
    if (p.ultra && !db.config[p.ultra]) warn(`人间体 ${p.id} 指向未知奥特曼：${p.ultra}`);
  }
  for (const ultra of ultraList(db)) {
    for (const [form, ids] of Object.entries(ultra.decks || {})) {
      for (const id of ids) if (!db.cards.has(id)) warn(`${ultra.name || '奥特曼'} ${form} 形态缺少卡牌：${id}`);
    }
    for (const form of Object.keys(ultra.forms || {})) {
      if (!(ultra.decks || {})[form]) warn(`${ultra.name || '奥特曼'} 的形态 ${form} 没有配牌组`);
    }
    for (const id of ultra.extraCards || []) {
      if (!db.cards.has(id)) warn(`${ultra.name || '奥特曼'} 的额外卡牌不存在：${id}`);
    }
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
  // 速度评级：-5~7，负评级会让多段攻击落空
  const speedCfg = db.config.enemySpeed || {};
  const minSpd = speedCfg.min ?? -5;
  const maxSpd = speedCfg.max ?? 7;
  for (const e of db.enemies.values()) {
    if (!Number.isInteger(e.spd) || e.spd < minSpd || e.spd > maxSpd) {
      warn(`敌人 ${e.id} 的速度评级 ${e.spd} 不在 ${minSpd}~${maxSpd} 内`);
    }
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
  // 开局立绘：英文标题与默认位都要能对上立绘
  const heroCfg = db.config.menuHeroes || {};
  const heroArts = { ...(db.config.ultraArts || {}), ...(heroCfg.arts || {}) };
  for (const name of Object.keys(heroCfg.english || {})) {
    if (!heroArts[name]) warn(`开局立绘「${name}」没有配立绘`);
  }
  if (heroCfg.default && !heroArts[heroCfg.default]) {
    warn(`开局立绘默认位「${heroCfg.default}」没有配立绘`);
  }
  if (db.warnings.length) console.warn('[迪迦] 模板校验警告：\n' + db.warnings.join('\n'));
}

// 已实装的奥特曼（迪迦 / 戴拿 / 盖亚&阿古茹 / 初代 / 赛文 / 杰克 / 艾斯 / 泰罗 / 雷欧 / 银河 / 艾克斯 / 爱迪 / 高斯）。人间体用 ultra 字段指向这里的 config key。
export function ultraList(db) {
  return [db.config.tiga, db.config.dyna, db.config.gaia, db.config.ultraman, db.config.seven, db.config.jack, db.config.ace, db.config.taro, db.config.leo, db.config.ginga, db.config.x, db.config.eighty, db.config.cosmos].filter(Boolean);
}

// 开局界面右侧立绘：迪迦默认排第一，其余奥特曼按 menuHeroes.order / ultraArts 的顺序。
// 英文标题 / 副标题来自 config.menuHeroes.english，保证「换图就换字」；
// labels 是列表里的短中文名（长名字会撑破格子），duo 是「两位奥特曼同框」的立绘。
export function menuHeroOptions(db) {
  const cfg = db.config.menuHeroes || {};
  const arts = { ...(db.config.ultraArts || {}), ...(cfg.arts || {}) };
  const english = cfg.english || {};
  const labels = cfg.labels || {};
  const duos = new Set(cfg.duo || []);
  const names = [cfg.default, ...(cfg.order || []), ...Object.keys(arts)];
  const seen = new Set();
  const out = [];
  for (const name of names) {
    if (!name || seen.has(name) || !arts[name]) continue;
    seen.add(name);
    const en = english[name] || {};
    out.push({
      id: name,
      name,
      label: labels[name] || name,
      art: arts[name],
      title: en.title || 'ULTRAMAN',
      sub: en.sub || '',
      duo: duos.has(name),
    });
  }
  return out;
}

export function ultraFor(db, protagonistId) {
  const p = (db.config.protagonists || []).find((x) => x.id === protagonistId);
  return db.config[p?.ultra || 'tiga'] || db.config.tiga;
}

export function ultraByName(db, name) {
  return ultraList(db).find((u) => u.name === name) || null;
}

// 当前主角可用的机体定义：若机体配置了 loadouts[protagonistId]，合并对应 deck / special。
// 返回浅拷贝，不修改 db 中的原始配置；未配置 loadout 时返回原定义。
export function mechFor(db, mechId, protagonistId) {
  const found = (db?.config?.mechs || []).find((m) => m.id === mechId);
  if (!found) return null;
  const loadout = protagonistId != null ? found.loadouts?.[protagonistId] : null;
  return loadout ? { ...found, ...loadout } : found;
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
      case 'damage_turns': {
        const perTurn = e.perTurn == null ? 1 : e.perTurn;
        parts.push(`造成 ${e.base} 点光线伤害，本场每经过 1 回合 +${perTurn}`);
        break;
      }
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
      case 'fuel_full':
        parts.push('燃料回满');
        break;
      case 'status_self':
      case 'status_enemy':
      case 'status_all': {
        const who = e.type === 'status_self' ? '自己' : e.type === 'status_all' ? '所有敌人' : '目标';
        const name = db ? statusName(db, e.status) : e.status;
        parts.push(`使${who}获得 ${n} 层${name}`);
        break;
      }
      case 'status_self_chance': {
        const name = db ? statusName(db, e.status) : e.status;
        parts.push(`${e.chance}% 几率获得 ${n} 层${name}`);
        break;
      }
      case 'damage_salvo': {
        parts.push(`造成 ${e.base} + 炮火×${(e.perFire == null ? 1 : e.perFire) + 1} 的火力伤害`);
        break;
      }
      case 'damage_energy_ray': {
        parts.push(`造成 ${e.base} + 自身能源×${e.per == null ? 1 : e.per} 的光线伤害`);
        break;
      }
      case 'damage_speed_gap': {
        parts.push(`造成 ${e.base} + 速度差×${e.per == null ? 5 : e.per} 的物理伤害`);
        break;
      }
      case 'damage_bonus_if': {
        const name = db ? statusName(db, e.status) : e.status;
        parts.push(`造成 ${n} 点伤害，目标处于「${name}」时伤害 ×${e.multiplier || 2}`);
        break;
      }
      case 'status_enemy_if_extra': {
        const name = db ? statusName(db, e.status) : e.status;
        parts.push(`使目标获得 ${e.amount || 1} 层${name}，若已在减速状态则再 +${e.extra || 1}`);
        break;
      }
      case 'consume_status': {
        const name = db ? statusName(db, e.status) : e.status;
        parts.push(`消耗${e.on === 'enemy' ? '目标' : '自身'}全部${name}`);
        break;
      }
      case 'purge':
        parts.push('清除敌人的全部增益');
        break;
      case 'switch_form': {
        const names = { multi: '复合型', sky: '空中型', power: '力量型', flash: '闪亮型', strong: '强壮型', miracle: '奇迹型', luna: '月神型', corona: '日冕型', eclipse: '日蚀型', future: '未来型' };
        parts.push(`变身为${names[e.form] || e.form}`);
        break;
      }
      case 'execute_low_hp':
        // 有手写 text 的卡优先走 c.text；这里给没有 text 的卡兜底。
        parts.push(
          e.scope === 'all'
            ? `直接击败所有耐久低于 ${e.thresholdPct ?? 40}% 的敌人`
            : `直接击败一名耐久低于 ${e.thresholdPct ?? 40}% 的敌人`
        );
        break;
      case 'speed_temp':
        parts.push(`本回合速度 +${n}`);
        break;
      case 'bond_damage_all':
        parts.push(`对所有敌人造成 ${n} 点羁绊伤害`);
        break;
      case 'status_self_if_hp_below': {
        const name = db ? statusName(db, e.status) : e.status;
        parts.push(`耐久低于 ${e.pct ?? 50}% 时获得 ${n} 层${name}`);
        break;
      }
      case 'delayed_strike':
        parts.push(`下一回合开始时对敌方全体造成 ${n} 点火力伤害`);
        break;
      case 'strip_block':
        parts.push(`攻击前削减目标 ${n} 点护盾`);
        break;
      case 'remove_hand_card':
        parts.push(`移除手牌中 ${n} 张指定卡牌`);
        break;
      case 'silver_eagle_switch':
        parts.push(e.form === 'separated' ? '分离为α号与β号' : '恢复合体形态');
        break;
      case 'silver_eagle_mark':
        parts.push('将目标标记为诱敌目标');
        break;
      case 'silver_eagle_dash':
        parts.push(
          `造成 ${e.amount} 点火力伤害；目标是诱敌目标时伤害提高至 ${e.markedAmount ?? e.amount} 并无视护盾`
        );
        break;
      case 'dash_bird1_switch':
        parts.push('切换至近战模式并替换专属卡牌');
        break;
      case 'dash_mothership_switch':
        parts.push('切换至攻击模式并替换专属卡牌');
        break;
      default:
        parts.push('');
    }
  }
  return parts.filter(Boolean).join('，') + '。';
}

export function needsTarget(effects = []) {
  return effects.some((e) =>
    ['damage', 'damage_pierce', 'damage_speed_diff', 'damage_speed', 'damage_speed_gap', 'damage_bonus_if', 'damage_turns', 'damage_bond', 'damage_chain', 'damage_physique', 'damage_salvo', 'damage_energy_ray', 'damage_energy_spend', 'status_enemy', 'status_enemy_if_extra', 'poison_double', 'strip_block', 'silver_eagle_mark', 'silver_eagle_dash'].includes(e.type) ||
    (e.type === 'execute_low_hp' && e.scope !== 'all')
  );
}

export const FORM_NAME = { multi: '复合型', sky: '空中型', power: '力量型', flash: '闪亮型', strong: '强壮型', miracle: '奇迹型', seven: '赛文', jack: '杰克', ace: '艾斯', taro: '泰罗', leo: '雷欧', eighty: '爱迪', luna: '月神型', corona: '日冕型', eclipse: '日蚀型', future: '未来型' };
export const FORM_COLOR = { multi: '#b06fd0', sky: '#4fa3d8', power: '#d0604a', flash: '#5aa9dc', strong: '#d0604a', miracle: '#9b6bd6', seven: '#c8443c', jack: '#c8443c', ace: '#c8443c', taro: '#c8443c', leo: '#c8443c', eighty: '#c8443c', luna: '#6fa8d6', corona: '#db6d4b', eclipse: '#c7a84a', future: '#e8e1c2' };

// 银色雄鹰：分离 / 合体时成对替换的卡牌（引擎、存档与图鉴共用同一张表）
export const SILVER_EAGLE_CARD_SWAP = {
  silver_eagle_joint: 'silver_eagle_dash',
  silver_eagle_dash: 'silver_eagle_joint',
  silver_eagle_tactic: 'silver_eagle_lure',
  silver_eagle_lure: 'silver_eagle_tactic',
  silver_eagle_split: 'silver_eagle_merge',
  silver_eagle_merge: 'silver_eagle_split',
};

// 东马快斗 / DASH：单向模式切换时替换的专属卡牌（引擎、单局、存档与图鉴共用）。
export const DASH_BIRD1_CARD_SWAP = {
  dash_energy_burst: 'dash_cutting_blade',
};

export const DASH_MOTHERSHIP_CARD_SWAP = {
  dash_ragnarok_missile: 'dash_final_laser',
};

// 母舰：攻击模式 → 普通模式的独立反向映射（不要并进正向表，fromJSON 只做正向幂等映射）。
export const DASH_MOTHERSHIP_CARD_SWAP_REVERSE = {
  dash_final_laser: 'dash_ragnarok_missile',
};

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
    art: c.art || null,
    cost: c.cost,
    damageType: c.damageType || null,
    text,
    effects,
    // 冒险号「穿越时空的思念」等临时复制卡：通过实例字段追加消耗属性。
    exhaust: !!(c.exhaust || inst.copyExhaust),
    innate: !!c.innate,
    unplayable: !!c.unplayable,
    hidden: !!c.hidden,
    minHp: c.minHp ?? null,
    minFuel: c.minFuel ?? null,
    oncePerBattle: !!c.oncePerBattle,
    // 流星技术解禁 / 二次解禁 / 最终流星技术等：不吃普通减费（costOf 早返回，恒定为基础费用）。
    unreducible: !!c.unreducible,
    followup: c.followup || null,
    target: needsTarget(effects),
  };
}

// 机体形态卡：开战不在牌组里，满足条件（例如三体战术分离）后替换指定卡。
export function mechVariants(db, mech = {}) {
  return (mech.variants || [])
    .map((v) => ({
      id: v.id,
      card: db.cards.get(v.id) || null,
      from: v.from ? db.cards.get(v.from) || null : null,
      tag: v.tag || '形态',
      note: v.note || '',
    }))
    .filter((v) => v.card);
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
