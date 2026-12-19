import { h } from '../dom.js';
import { cardEl, hpBar, statusChips } from '../components.js';
import { FORM_NAME, FORM_COLOR } from '../../core/data.js';

// 敌人「攻 / 防 / 速」在本次战斗里实际给了它什么：全部按当前 Battle 状态现算。
// 数值来源：battle.js 的 enemyCritChance（攻→暴击率）、vehicleDamage 的防御减免、speedOf（有效速度）。
function enemyStatTips(b, e) {
  const base = b.db.enemies.get(e.tid) || {};
  const armor = b.run.vehicleUp.armor || 0;
  const crit = Math.round(b.enemyCritChance(e));
  const defPct = Math.min(60, Math.round((e.def || 0) * 6));
  const spd = b.speedOf(e);
  const diff = spd - (e.spd || 0);

  const atk = [`每段攻击独立判定：${crit}% 几率暴击，暴击伤害 ×2。`];
  atk.push(`算式：攻 ${e.atk} × (2 − 0.2 × 你机体防护 ${armor} 级) = ${crit}%。`);
  if ((e.tagAtk || 0) > 0) atk.push(`词条加成：每段伤害 +${e.tagAtk}。`);

  const def = [`你打它：每段伤害 −${defPct}%（防御 ×6%，上限 60%）。`];
  if (base.def != null && base.def !== e.def) def.push(`数值：基础 ${base.def} + 词条 ${e.def - base.def}。`);
  def.push('你处于「光明」时无视防御；它被「装甲破损」时受伤 +50%，被「冻结」时受伤 +25%。');
  const dr = b.tagValue(e, 'dr');
  if (dr > 0) def.push(`词条「机械」：它受到的攻击伤害再 −${dr}。`);
  const lightDr = b.tagValue(e, 'lightDr');
  if (lightDr > 0) def.push(`词条「负能量」：它受到的光线伤害 −${lightDr}。`);

  const spdLines = [];
  const miss = b.enemyMultiHitMiss(e);
  if (diff !== 0) {
    spdLines.push(`当前有效速度 ${spd}（评级 ${e.spd}，状态 ${diff > 0 ? '+' : ''}${diff}）。`);
  } else {
    spdLines.push(`当前速度 = 评级 ${e.spd}。`);
  }
  spdLines.push('速度评级 -5~7：决定谁是「最快目标」，速度差类伤害也按它结算。');
  const spdCfg = b.cfg.enemySpeed || {};
  const missBase = spdCfg.multiHitMissBase ?? 30;
  const missPer = spdCfg.multiHitMissPerLevel ?? 5;
  if (miss > 0) {
    spdLines.push(`评级 ${e.spd}：多段攻击的每一段有 ${Math.round(miss * 100)}% 几率落空（基础 ${missBase}% + 每级 ${missPer}%）。`);
  } else {
    spdLines.push('评级 ≥ 0：多段攻击不会因速度落空。');
  }

  return {
    atk: [`攻 ${e.atk} · 暴击 ${crit}%`, ...atk].join('\n'),
    def: [`防 ${e.def} · 减伤 ${defPct}%`, ...def].join('\n'),
    spd: [`速 ${e.spd}`, ...spdLines].join('\n'),
  };
}

// 机体协战专属面板：宇宙爱罗号的弹头切换、鹰号的银鲨炮充能进度。
function assistExtraPanel(app, b) {
  const id = b.assistId?.();
  if (id === 'mat_sub_recon') {
    const cost = b.assist?.warheadCost ?? 2;
    const modes = b.warheadModes?.() || [];
    const current = b.warheadModeInfo?.() || null;
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        { class: 'assist-extra-head' },
        h('span', {}, '弹头模式'),
        h('b', {}, current ? current.short || current.name : '未加装')
      ),
      h(
        'div',
        { class: 'warhead-modes' },
        ...modes.map((mode) => {
          const check = b.canSetWarhead?.(mode.id) || { ok: false, reason: '当前无法切换' };
          const active = b.warheadMode === mode.id;
          return h(
            'button',
            {
              class: `btn small ${active ? 'gold active' : ''}`,
              'aria-pressed': active ? 'true' : 'false',
              disabled: app.busy || !check.ok,
              title: check.ok ? `消耗 ${cost} 能量，切换为「${mode.short || mode.name}」` : check.reason,
              onclick: (ev) => {
                ev?.stopPropagation?.();
                app.setWarhead(mode.id);
              },
            },
            `${mode.short || mode.name}（${cost}）`
          );
        })
      )
    );
  }
  if (id === 'tac_silver_shark') {
    const charge = b.tacEagleCharge || 0;
    const filled = Math.min(6, Math.max(0, charge));
    const pips = h('div', { class: 'charge-pips' });
    for (let i = 0; i < 6; i++) pips.appendChild(h('i', { class: i < filled ? 'on' : '' }));
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        {
          class: 'assist-extra-head',
          title: b.tacEagleFiredThisTurn ? '本回合已发射' : charge >= 6 ? '充能完毕' : '累计命中 6 次后发射',
        },
        h('span', {}, '银鲨炮充能'),
        h('b', {}, `${charge} / 6`)
      ),
      pips
    );
  }
  if (id === 'mac_shark') {
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        {
          class: 'assist-extra-head',
          title: 'MAC铀燃料装填：下一次 UN-105X 炸弹炙蚀由 3 层提高至 6 层，并消耗装填效果',
        },
        h('span', {}, 'MAC铀燃料装填'),
        h('b', {}, b.macUraniumLoaded ? '已装填' : '未装填')
      )
    );
  }
  if (id === 'mac_heli' || id === 'mac_cross') {
    const separated = id === 'mac_cross';
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        { class: 'assist-extra-head', title: b.assist?.desc || '' },
        h('span', {}, '麦基二号形态'),
        h('b', {}, separated ? '分离' : '合体')
      ),
      h('div', { class: 'hint' }, b.assist?.name || '')
    );
  }
  if (id === 'zat_patrol') {
    const options = (b.nextEnemyDodgeChances || []).length;
    if (!options) return null;
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        {
          class: 'assist-extra-head',
          title: '下一次受到敌方攻击时按 40% 概率闪避，本回合结束后失效',
        },
        h('span', {}, '闪避准备'),
        h('b', {}, `${options} 次`)
      )
    );
  }
  if (id === 'ugm_space_support') {
    const erosion = b.mech?.erosion;
    const cardId = erosion?.card || 'amoeba_overflow';
    const amebas = b.piles.hand.filter((c) => c.id === cardId).length;
    const erosionLoss = erosion ? Math.max(1, Math.floor((b.v.maxHp * (erosion.hpPct ?? 4)) / 100)) : 0;
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        { class: 'assist-extra-head', title: erosion?.desc || '' },
        h('span', {}, erosion?.name || '阿米巴侵蚀'),
        h('b', {}, `手牌阿米巴 ${amebas}`)
      ),
      h(
        'div',
        { class: 'hint' },
        `回合结束 -${erosionLoss} 耐久（无视护盾）、弃牌堆 +1 阿米巴；手牌每张阿米巴再 -${erosion?.handPenalty ?? 3} 耐久。`
      ),
      h(
        'div',
        { class: 'assist-extra-head', style: { marginTop: '4px' }, title: b.assist?.desc || '' },
        h('span', {}, b.assist?.name || 'UGM的声援'),
        h('b', {}, `65% ${b.ugmSpaceSupport65Used ? '已触发' : '待触发'} · 30% ${b.ugmSpaceSupport30Used ? '已触发' : '待触发'}`)
      )
    );
  }
  if (id === 'ugm_father_voice') {
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        { class: 'assist-extra-head', title: b.assist?.desc || '' },
        h('span', {}, b.assist?.name || '响彻太空的奥特之父之声'),
        h('b', {}, b.ugmFatherVoiceUsed ? '已触发' : '待触发')
      ),
      h('div', { class: 'hint' }, '首次受到眩晕 / 冰冻 / 麻痹时，力量 +1、能源 +1')
    );
  }
  if (id === 'silver_eagle_formation' || id === 'silver_eagle_formation_split') {
    const separated = id === 'silver_eagle_formation_split';
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        { class: 'assist-extra-head', title: b.assist?.desc || '' },
        h('span', {}, b.assist?.name || '大和阵型编排'),
        h('b', {}, separated ? '分离' : '合体')
      ),
      h('div', { class: 'hint' }, b.assist?.desc || '')
    );
  }
  if (id === 'ugm_carrier') {
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        { class: 'assist-extra-head', title: b.assist?.desc || '' },
        h('span', {}, b.assist?.name || '空中战机搭乘'),
        h('b', {}, `手牌上限 ${b.handLimit?.() ?? b.cfg.vehicle.handLimit}`)
      ),
      h('div', { class: 'hint' }, '只提高手牌上限，不增加每回合抽牌数量。')
    );
  }
  if (id === 'xig_swordfish_support') {
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        { class: 'assist-extra-head', title: b.assist?.desc || '' },
        h('span', {}, b.assist?.name || '箭鱼队支援'),
        h('b', {}, b.xigSwordfishSupportUsed ? '已触发' : '待触发')
      ),
      h('div', { class: 'hint' }, '每场战斗首次火力攻击卡命中：目标额外炙蚀 +2。')
    );
  }
  if (id === 'xig_geo_hack') {
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        { class: 'assist-extra-head', title: b.assist?.desc || '' },
        h('span', {}, b.assist?.name || '吉欧基地数据侵入'),
        h('b', {}, b.xigGeoHackUsed ? '已触发' : '待触发')
      ),
      h('div', { class: 'hint' }, '首次攻击带护盾的敌人：攻击前削减其 8 点护盾。')
    );
  }
  if (id === 'xig_adventure') {
    const lastId = b.xigAdventureLastAttack;
    const lastName = lastId ? b.db.cards.get(lastId)?.name || lastId : '尚无';
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        { class: 'assist-extra-head', title: b.assist?.desc || '' },
        h('span', {}, b.assist?.name || '穿越时空的思念'),
        h('b', {}, b.xigAdventureCopyUsed ? '已复制' : '待变身')
      ),
      h('div', { class: 'hint' }, `人类阶段最后的非消耗攻击卡：${lastName}`)
    );
  }
  if (id === 'xig_pal_ai') {
    const state = b.xigPalDecayPending
      ? '待用'
      : b.xigPalDecayUsedThisTurn
        ? '本回合已用'
        : '待触发';
    return h(
      'div',
      { class: 'assist-extra' },
      h(
        'div',
        { class: 'assist-extra-head', title: b.assist?.desc || '' },
        h('span', {}, b.assist?.name || '人工智能帕尔'),
        h('b', {}, state)
      ),
      h('div', { class: 'hint' }, '首次技能卡后，下一张多段攻击卡的命中衰减 -10%。')
    );
  }
  // 东马快斗 / DASH 四机协战：当前模式与触发次数（飞鸟1号 / 母舰的两种模式共用每回合一次）。
  if (
    id === 'dash_bird3_assist' ||
    id === 'dash_bird2_assist' ||
    id === 'dash_bird1_assist' ||
    id === 'dash_bird1_assist_melee' ||
    id === 'dash_mothership_assist' ||
    id === 'dash_mothership_assist_attack'
  ) {
    const isBird1 = id === 'dash_bird1_assist' || id === 'dash_bird1_assist_melee';
    const isMothership = id === 'dash_mothership_assist' || id === 'dash_mothership_assist_attack';
    let mode = '';
    let state = '';
    let rule = '';
    if (isBird1) {
      mode = b.dashBird1Form === 'melee' ? '近战模式' : '默认模式';
      state = `本回合${b.kaitoDash1AssistTurn === b.playerTurns ? '已' : '待'}触发`;
      rule = '两种模式共用每回合一次';
    } else if (isMothership) {
      mode = b.dashMothershipForm === 'attack' ? '攻击模式' : '普通模式';
      state = `本回合${b.kaitoCarrierAssistTurn === b.playerTurns ? '已' : '待'}触发`;
      rule = '两种模式共用每回合一次';
    } else if (id === 'dash_bird3_assist') {
      state = `本场${b.kaitoDashBird3AssistUsed ? '已' : '待'}触发`;
      rule = '每场一次 · 20% 麻痹';
    } else {
      state = `本回合${b.kaitoDashBird2AssistTurn === b.playerTurns ? '已' : '待'}触发`;
      rule = '每回合一次 · 追加 3 点火伤';
    }
    const bonuses = b.kaitoNextAttackBonuses || [];
    const bonusTotal = bonuses.reduce((sum, item) => sum + (item.amount || 0), 0);
    const bonusNames = bonuses.map((item) => item.name).filter(Boolean);
    return h(
      'div',
      { class: 'assist-extra assist-dash', 'data-assist': id },
      h(
        'div',
        { class: 'assist-extra-head', title: b.assist?.desc || '' },
        h('span', {}, b.assist?.name || 'DASH协战'),
        h('b', {}, mode || state)
      ),
      h('div', { class: 'hint' }, mode ? `${state} · ${rule}` : rule),
      bonuses.length
        ? h(
            'div',
            {
              class: 'hint assist-pending',
              title: '下一张攻击卡结算时兑现，并清除这些加成（来源：土方茂 / 希恩羁绊）',
            },
            `下一张攻击卡 +${bonusTotal}（${bonusNames.join('、')}）`
          )
        : null
    );
  }
  return null;
}

// 左栏的下方提示：在途导弹等延迟效果在人类 / 奥特曼阶段都可见。
function battleNotes(b) {
  const missiles = (b.pendingTurnStart || []).filter((item) => item.kind === 'r1_missile');
  const notes = [];
  if (missiles.length) {
    const total = missiles.reduce((sum, item) => sum + (item.amount || 0), 0);
    notes.push(
      h(
        'div',
        { class: 'assist-extra battle-note', title: '这些武器将在下一回合开始时结算' },
        h(
          'div',
          { class: 'assist-extra-head' },
          h('span', {}, '在途R-1导弹'),
          h('b', {}, `× ${missiles.length}`)
        ),
        h('div', { class: 'hint' }, `下回合开始时：对敌方全体造成 ${total} 点火力伤害`)
      )
    );
  }
  return notes;
}

// 预览结果里已经计入的加成来源（暴击单独展示，不混在来源里）。
function previewBonusSources(pv) {
  const out = [];
  for (const r of [pv.normal, pv.crit]) {
    for (const hit of r?.hits || []) {
      for (const s of hit.sources || []) {
        if (s && s !== '暴击' && !out.includes(s)) out.push(s);
      }
    }
  }
  return out;
}

// 目标防御的减伤说明；光明 / 无视防御时这段减伤并没有生效，不再提示。
function previewDefenseNote(pv, sources) {
  if (!(pv.targetDefPct > 0)) return '';
  if (sources.includes('光明') || sources.includes('无视防御')) return '';
  return `${pv.targetName} 防御 ${pv.targetDef}：先计入加成，再 −${pv.targetDefPct}%（上限 60%）。`;
}

// 伤害预览面板的悬停说明：把普通 / 暴击两种结果、逐段命中率与未计入的随机项说清楚。
function previewTip(pv, view) {
  const lines = [];
  if (!pv.hasDamage) {
    lines.push(`${pv.cardName} → ${pv.targetName}`);
    lines.push('没有直接伤害，主要效果是附加状态。');
    if (view?.text) lines.push(view.text);
    return lines.join('\n');
  }
  const line = (r, label) => {
    const shield = r.blocked ? `护盾吸收 ${r.blocked}，` : '';
    return `${label}：${r.total} 点（${shield}耐久 -${r.hpLoss}）${r.lethal ? '，可击杀' : ''}`;
  };
  lines.push(`${pv.cardName} → ${pv.targetName}`);
  if (pv.critChance >= 100) {
    if (pv.crit) lines.push(line(pv.crit, '必定暴击'));
  } else {
    lines.push(line(pv.normal, '不暴击、全部命中'));
    if (pv.crit) lines.push(line(pv.crit, `全部暴击（${Math.round(pv.critChance)}%）`));
  }
  if (pv.critChance > 0 && pv.critChance < 100) lines.push(`每段独立判定暴击，暴击伤害 ×${pv.critMultiplier}。`);
  const bonusSources = previewBonusSources(pv);
  if (bonusSources.length) lines.push(`已计入加成：${bonusSources.join('、')}`);
  const defNote = previewDefenseNote(pv, bonusSources);
  if (defNote) lines.push(defNote);
  if (pv.hitChances.some((c) => c < 0.999)) {
    lines.push(`逐段命中率：${pv.hitChances.map((c) => `${Math.round(c * 100)}%`).join(' / ')}（数值按全部命中显示）`);
  }
  if (pv.chain) lines.push('连发段数按几率触发，这里只计首段。');
  lines.push('随机触发的追加伤害和后续持续伤害未计入。');
  return lines.join('\n');
}

function damagePreviewEl(pv, view) {
  const tip = previewTip(pv, view);
  const el = h('div', { class: 'dmg-preview', 'data-tip': tip, title: tip });
  if (!pv.hasDamage) {
    el.classList.add('none');
    el.appendChild(
      h(
        'div',
        { class: 'dp-top' },
        h('span', { class: 'dp-title' }, '效果预览'),
        h('span', { class: 'dp-none' }, '无直接伤害')
      )
    );
    return el;
  }
  const chance = pv.critChance;
  const alwaysCrit = chance >= 100;
  const primary = alwaysCrit && pv.crit ? pv.crit : pv.normal;
  const risky = pv.hitChances.some((c) => c < 0.999);
  if (primary.lethal) el.classList.add('lethal');
  el.appendChild(
    h(
      'div',
      { class: 'dp-top' },
      h(
        'span',
        { class: 'dp-title' },
        alwaysCrit ? '伤害预览 · 必暴' : '伤害预览',
        risky ? h('i', { class: 'dp-tag' }, '全中') : null
      ),
      h('b', { class: 'dp-main' }, primary.total)
    )
  );
  if (!alwaysCrit && pv.crit) {
    el.appendChild(h('div', { class: 'dp-crit' }, `暴击 ${Math.round(chance)}% → `, h('b', {}, pv.crit.total)));
  }
  const hp = h('div', { class: 'dp-hp' });
  if (primary.blocked > 0) hp.appendChild(h('span', { class: 'dp-blocked' }, `护盾 −${primary.blocked}`));
  if (primary.hpLoss > 0) hp.appendChild(h('span', {}, `耐久 −${primary.hpLoss}`));
  if (primary.hpLoss === 0 && primary.blocked > 0) hp.appendChild(h('span', {}, '未破盾'));
  if (primary.lethal) hp.appendChild(h('span', { class: 'dp-kill' }, '击杀'));
  else if (pv.crit && pv.crit.lethal && chance > 0) hp.appendChild(h('span', { class: 'dp-kill crit' }, '暴击可击杀'));
  el.appendChild(hp);
  const bonusSources = previewBonusSources(pv);
  const meta = [];
  if (bonusSources.length) meta.push(`含 ${bonusSources.join('、')}`);
  if (previewDefenseNote(pv, bonusSources)) meta.push(`防御 −${pv.targetDefPct}%`);
  if (meta.length) el.appendChild(h('div', { class: 'dp-src' }, meta.join(' · ')));
  return el;
}

export function battleScreen(app) {
  const b = app.battle;
  const run = app.run;
  if (!b) return h('div', { class: 'screen' }, '战斗数据丢失');
  const targeting = app.selected >= 0;
  const drag = app.drag?.started ? app.drag : null;
  const isTiga = b.phase === 'tiga';
  const actor = isTiga ? b.tiga : b.v;
  const L = run.labels || { mech: '机体', fuel: '燃油', firepower: '火力' };
  const corps = b.mech?.id?.startsWith('mat_')
    ? 'MAT'
    : b.mech?.id?.startsWith('tac_')
      ? 'TAC'
      : b.mech?.id?.startsWith('zat_')
        ? 'ZAT'
        : b.mech?.id?.startsWith('mac_')
          ? 'MAC'
          : b.mech?.id?.startsWith('dash_')
            ? 'DASH'
            : 'GUTS';
  const hasAssistExtra =
    [
      'mat_sub_recon',
      'tac_silver_shark',
      'mac_shark',
      'mac_heli',
      'mac_cross',
      'ugm_space_support',
      'ugm_father_voice',
      'silver_eagle_formation',
      'silver_eagle_formation_split',
      'ugm_carrier',
      'xig_swordfish_support',
      'xig_geo_hack',
      'xig_adventure',
      'xig_pal_ai',
      'dash_bird3_assist',
      'dash_bird2_assist',
      'dash_bird1_assist',
      'dash_bird1_assist_melee',
      'dash_mothership_assist',
      'dash_mothership_assist_attack',
    ].includes(b.assistId?.()) ||
    (b.assistId?.() === 'zat_patrol' && (b.nextEnemyDodgeChances || []).length > 0);
  // 选敌状态：给每名存活敌人算一份当前选中卡牌的伤害预览
  const selectedView = targeting && b.piles.hand[app.selected] ? b.viewCard(b.piles.hand[app.selected]) : null;
  const previews = new Map();
  if (selectedView) {
    for (const e of b.enemies) {
      if (!e.alive) continue;
      const pv = b.previewCard(app.selected, e.uid);
      if (pv?.ok) previews.set(e.uid, pv);
    }
  }

  // ---- 左侧：载具 / 迪迦 ----
  const leftCol = h('div', { class: 'player-col' });
  const unitArt = isTiga
    ? b.ultraCfg.forms?.[actor.form]?.art || b.ultraCfg.art
    : b.mech?.art || null;
  leftCol.appendChild(
    h(
      'div',
      { class: `portrait ${unitArt ? 'has-art' : ''}`, style: isTiga ? { borderColor: 'rgba(155,107,214,.6)' } : null },
      unitArt ? h('img', { class: 'unit-art', src: unitArt, alt: '' }) : null,
      h('div', { class: 'pglyph', style: isTiga ? { color: 'rgba(201,168,240,.28)' } : null }, isTiga ? '光' : b.mech?.glyph || '燕'),
      h('div', { class: 'pmark' }, `第 ${b.turn} 回合`),
      h('div', { class: 'pmark', style: { left: '9px', right: 'auto' } }, run.act.name)
    )
  );

  if (!isTiga) {
    // 机体暴击率：基础 + 瞄准 + 羁绊 + 被动余项 + 锐视×5 + 蓄力，和 battle.critChanceOf 同源
    const vehicleCrit = (() => {
      const cfg = b.cfg;
      const base = cfg.vehicle?.baseCrit ?? 5;
      const aim = (run.humanUp.aim || 0) * cfg.human.aimCrit;
      const bond = run.bondBonus('crit');
      const rest = run.vehicleCritChance - base - aim - bond;
      const sight = (b.v.statuses.keen_sight || 0) * 5;
      const charge = b.v.statuses.crit_up || 0;
      const total = Math.round(b.critChanceOf(b.v));
      const parts = [`基础 ${base}`, `瞄准 ${aim}`, `羁绊 ${bond}`];
      if (rest) parts.push(`被动 ${rest}`);
      if (sight) parts.push(`锐视 ${sight}`);
      if (charge) parts.push(`蓄力 ${charge}`);
      return {
        total,
        tip: [
          `暴击 ${total}%`,
          '机体每一段攻击独立判定，暴击伤害 ×2。',
          `算式：${parts.join(' + ')} = ${total}%。`,
          '（「锐视」每层 +5%，机体阶段拿到会带进变身后的奥特曼）',
        ].join('\n'),
      };
    })();
    leftCol.appendChild(
      h(
        'div',
        { class: `fighter player${hasAssistExtra ? ' has-assist-extra' : ''}`, 'data-uid': 'vehicle' },
        actor.block > 0 ? h('div', { class: 'block-badge', title: '护盾' }, actor.block) : null,
        h(
          'div',
          { class: 'fhead' },
          h('div', { class: 'fname' }, b.mech.name),
          h('div', { class: 'frole' }, run.isSummonForm ? '雷奥尼克斯' : `${corps} · 载具`)
        ),
        hpBar(actor.hp, actor.maxHp, 'fbar'),
        h('div', { class: 'fbartext' }, h('span', {}, `耐久 ${actor.hp} / ${actor.maxHp}`), h('span', {}, `护盾 ${actor.block}`)),
        h(
          'div',
          { class: 'fuel-block', style: { marginTop: '10px' } },
          h(
            'div',
            { class: 'fuel-head', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
            h('span', { class: 'tb-label' }, L.fuel),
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
          h('div', { class: 'vstat' }, h('span', {}, L.firepower), h('b', {}, `${L.firepower} +${run.firepower * 10}%`)),
          h('div', { class: 'vstat' }, h('span', {}, '防护'), h('b', {}, `护盾 +${run.armorLevel * 10}%`)),
          h('div', { class: 'vstat' }, h('span', {}, '速度'), h('b', {}, `命中衰减 ${Math.max(0, b.cfg.vehicle.accuracyDecay - (run.speedTotal + b.speedTemp) * b.cfg.vehicle.speedReduce)}%`)),
          h('div', { class: 'vstat', 'data-tip': vehicleCrit.tip, title: vehicleCrit.tip }, h('span', {}, '暴击'), h('b', {}, `${vehicleCrit.total}%`)),
          h('div', { class: 'vstat' }, h('span', {}, '能量'), h('b', {}, `${actor.energy} / ${actor.energyMax}`))
        ),
        statusChips(app, actor.statuses),
        assistExtraPanel(app, b)
      )
    );
  } else {
    leftCol.appendChild(
      h(
        'div',
        { class: 'fighter player tiga-panel', 'data-uid': 'vehicle' },
        actor.block > 0 ? h('div', { class: 'block-badge', title: '护盾' }, actor.block) : null,
        h('div', { class: 'fhead' }, h('div', { class: 'fname' }, run.tigaName), h('div', { class: 'frole' }, run.isSummonForm ? '怪兽' : '光之巨人')),
        hpBar(actor.hp, actor.maxHp, 'fbar'),
        h('div', { class: 'fbartext' }, h('span', {}, `生命 ${actor.hp} / ${actor.maxHp}`), h('span', { class: 'crit-badge' }, `暴击 ${Math.round(b.critChanceOf(actor))}%`)),
        h(
          'div',
          { class: 'tiga-form', style: { '--fc': b.ultraCfg.forms?.[actor.form]?.color || FORM_COLOR[actor.form] } },
          b.ultraCfg.forms?.[actor.form]?.name || FORM_NAME[actor.form] || actor.form
        ),
        b.ultraCfg.duo
          ? h(
              'div',
              { style: { textAlign: 'center', fontSize: '11px', letterSpacing: '2px', color: 'var(--ink-faint)' } },
      `${b.duoLabel} ${b.sv} / ${b.duoMax}${b.duoMerged ? ' · 已合体' : ''}`
            )
          : null,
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

  for (const note of battleNotes(b)) leftCol.appendChild(note);

  // ---- 敌人 ----
  const enemyArea = h('div', { class: `enemy-area${drag && !drag.target ? ' drop-ready' : ''}` });
  for (const e of b.enemies) {
    const dotClass = e.move?.intent?.startsWith('attack') ? '' : e.move?.intent === 'defend' ? 'def' : 'buf';
    const enemyArt = b.db.enemies.get(e.tid)?.art;
    const tips = enemyStatTips(b, e);
    const preview = previews.get(e.uid);
    enemyArea.appendChild(
      h(
        'div',
        {
          class: [
            'enemy-card',
            enemyArt ? 'has-art' : '',
            !e.alive ? 'dead' : '',
            targeting && e.alive ? 'targetable' : '',
            b.silverEagleMark === e.uid ? 'lured' : '',
          ].filter(Boolean).join(' '),
          'data-uid': e.uid,
          onclick: targeting && e.alive ? () => app.playSelected(e.uid) : null,
          title: b.db.enemies.get(e.tid)?.desc || '',
        },
        enemyArt ? h('img', { class: 'eart', src: enemyArt, alt: '' }) : h('div', { class: 'eglyph' }, e.glyph),
        h(
          'div',
          { class: 'ename' },
          h('span', {}, e.name),
          b.silverEagleMark === e.uid
            ? h(
                'span',
                { class: 'lure-mark', title: '诱敌目标：α号折刀飞行命中时伤害提高至 24 并无视护盾' },
                '诱敌'
              )
            : null,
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
        e.alive && b.run.hasBond('fuji') && (e.plans?.length || 0) > 1
          ? h(
              'div',
              {
                class: 'intent',
                style: { display: 'block' },
                'data-tip': (b.db.enemies.get(e.tid)?.moves || [])
                  .map((m) => `${m.name}：${b.moveText(e, m)}`)
                  .join('\n'),
              },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
                h('span', { class: `i-dot ${dotClass}` }),
                `意图 · 共 ${e.plans.length} 动`
              ),
              ...e.plans.map((m, i) =>
                h('div', { style: { paddingLeft: '11px', marginTop: '2px' } }, `${i + 1}. ${b.moveText(e, m)}`)
              )
            )
          : h(
              'div',
              { class: 'intent' },
              e.alive ? h('span', { class: `i-dot ${dotClass}` }) : null,
              e.alive ? `意图 · ${b.intentText(e)}` : '已倒下'
            ),
        preview ? damagePreviewEl(preview, selectedView) : null,
        hpBar(e.hp, e.maxHp, 'ebar'),
        h('div', { class: 'fbartext', style: { marginTop: '4px', fontSize: '11px' } }, h('span', {}, `${e.hp} / ${e.maxHp}`), h('span', {}, e.move?.name || '')),
        h(
          'div',
          { class: 'enemy-stats' },
          h('span', { 'data-tip': tips.atk, title: tips.atk }, `攻 ${e.atk}`),
          h('span', { 'data-tip': tips.def, title: tips.def }, `防 ${e.def}`),
          h('span', { 'data-tip': tips.spd, title: tips.spd }, `速 ${b.speedOf(e)}`)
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
  const hand = h('div', {
    class: `hand ${b.piles.hand.length <= 4 ? 'few' : ''} ${isTiga ? 'tiga-hand' : ''}`,
    onscroll: () => { app.handScroll = hand.scrollLeft; },
  });
  requestAnimationFrame(() => { hand.scrollLeft = app.handScroll || 0; });
  b.piles.hand.forEach((inst, i) => {
    const view = b.viewCard(inst);
    const cost = typeof b.costOf === 'function' ? b.costOf(inst) : view.cost;
    const blocked = !b.canPlay(i).ok;
    const card = cardEl(app, inst, {
      selected: app.selected === i,
      disabled: blocked,
      energyBlocked: blocked,
      costOverride: cost,
      onPointerDown: (e) => app.beginCardDrag(e, i),
    });
    hand.appendChild(card);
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
      class: `btn ghost log-toggle${app.mobileLog ? ' active' : ''}`,
      'aria-pressed': app.mobileLog ? 'true' : 'false',
      onclick: () => {
        app.mobileLog = !app.mobileLog;
        app.render();
      },
    }, app.mobileLog ? '收起日志' : '战斗日志'),
    h(
      'div',
      { class: `hint${targeting ? ' targeting-hint' : ''}`, style: { textAlign: 'center' } },
      drag
        ? (drag.target ? '拖到目标怪兽上松手 · Esc 取消' : '拖到中间区域松手 · Esc 取消')
        : targeting
          ? '点击敌人 · Esc 取消'
          : isTiga
            ? `拖牌出牌 · 剩余 ${actor.turnsLeft} 回合`
            : `拖牌出牌 · 牌堆 ${b.piles.draw.length} · 弃 ${b.piles.discard.length}`
    )
  );

  return h(
    'div',
    { class: `screen battle${b.isFinal ? ' final-battle' : ''}${app.mobileLog ? ' show-log' : ''}` },
    h('div', { class: 'battle-top' }, leftCol, enemyArea, logCol),
    b.forcedTransform && b.phase === 'tiga'
      ? h('div', { class: 'oath-hint' }, '光之代价 · 本场结束后，本局结束')
      : null,
    b.phase === 'vehicle' && b.refueling ? h('div', { class: 'refuel-banner' }, '补给中 · 本回合无法行动') : null,
    h('div', { class: 'hand-area' }, energy, hand, piles, endTurn)
  );
}
