// 一局游戏的状态：飞燕一号、人间体强化、羁绊、经费、地图进度、存档。
import { Rng, randomSeed, hashSeed } from './rng.js';
import { generateActMap } from './mapgen.js';
import {
  rollBudget,
  ultraFor,
  ultraByName,
  mechFor,
  SILVER_EAGLE_CARD_SWAP,
  DASH_BIRD1_CARD_SWAP,
  DASH_MOTHERSHIP_CARD_SWAP,
  DASH_MOTHERSHIP_CARD_SWAP_REVERSE,
} from './data.js';

const SAVE_VERSION = 2;
const MAC2_CARD_SWAP = {
  mac2_separate: 'mac2_combine',
  mac2_combine: 'mac2_separate',
  mac2_laser_missile: 'mac2_wide_strike',
  mac2_wide_strike: 'mac2_laser_missile',
};

export class Run {
  constructor(db, seed = randomSeed(), opts = {}) {
    this.db = db;
    this.seed = seed;
    this.rng = new Rng(seed);
    this.scenarioId = opts.scenarioId || 'glory';
    this.difficulty = opts.difficulty || 'normal';
    // 剧本站几条幕：简单三幕，困难追加第四幕（超古代沉睡的光）
    this.actList = resolveActs(db, opts.acts);
    this.protagonist = opts.protagonist || 'daigo';
    // 本篇免费试用：只有第一条被动与初始机体，本局结束不会留下解锁
    this.trial = !!opts.trial;
    const protagonistDef = db.config.protagonists?.find((p) => p.id === this.protagonist);
    // 自定义人间体由玩家自己取名、自己挑奥特曼
    this.name = opts.name || protagonistDef?.name || '真角大古';
    this.ultraman = opts.ultraman || protagonistDef?.ultraman || '';
    this.device = opts.device || protagonistDef?.device || '';
    this.mechId =
      opts.mechId ||
      protagonistDef?.mechs?.[0] ||
      db.config.mechs?.[0]?.id ||
      'falcon1';
    // 麦基二号：合体 / 分离形态跨战斗保留
    this.mac2Form = 'combined';
    // 银色雄鹰：合体 / 分离形态跨战斗保留，首次获得默认合体
    this.silverEagleForm = 'combined';
    // 东马快斗：飞鸟1号的默认 / 近战模式、母舰的默认 / 攻击模式跨战斗保留，首次获得均为默认模式
    this.dashBird1Form = 'default';
    this.dashMothershipForm = 'default';
    this.bonds = opts.bonds ? [...opts.bonds] : [];
    this.passives = opts.passives
      ? [...opts.passives]
      : (protagonistDef?.passives || []).slice(0, 1);
    // 东光太郎「现在正是拯救地球之时」：出击时已解锁的奥特兄弟数量
    this.unlockedAllies = Math.max(0, Math.min(4, Number(opts.allies) || 0));
    // 泰罗「宇宙奇迹光线」：早田 / 诸星 / 乡 / 北斗全部解锁且各自至少解锁 3 条被动
    this.fourBrothersPassive3 = !!opts.fourBrothersPassive3;
    // 东光太郎「母亲的相片」：一局只能救一次，跨战斗持久化
    this.motherPhotoUsed = false;
    // 高山我梦「人类自己的意志」：获得羁绊后排队一次整备
    this.pendingUpgrade = false;
    this.budget = 0;
    this.vehicleUp = { fuel: 0, armor: 0, speed: 0, firepower: 0 };
    this.humanUp = { physique: 0, control: 0, aim: 0 };
    this.bondAbilities = [];
    this.lightEarned = 0;
    this.lightAwarded = false;
    this.rescueUsed = false;
    this.rescueCount = 0;
    // 夜袭队机体的奥特曼耐久：跨战斗继承，只在第三 / 四幕最终 boss 战回满。
    this.ultraHp = null;
    // 异生兽：本局中已死亡、但还没在下一只异生兽登场时兑现的层数。
    this.spaceBeastPending = 0;
    // 跨战斗保留的羁绊进度（海本胜场、根来已记录敌人种类等）；随 Run 存档。
    this.bondProgress = {};
    const mech = this.mech;
    this.vehicleMaxHp = mech.maxHp;
    this.testTubeMaxHpApplied = 0;
    this.bondMaxHpApplied = 0;
    this.deck = mech.deck.map((id) => ({ id }));
    // 矢的战法：出击时给机体牌组补一张「大和战法」（0 费，单体装甲破损）
    if ((this.passives || []).includes('yamato_art') && this.db.cards?.has('yamato_tactics')) {
      this.deck.push({ id: 'yamato_tactics' });
    }
    // 与你再翱翔：机体牌组补一张「未来能源」（0 费，回 2 能量）
    if ((this.passives || []).includes('fly_with_you') && this.db.cards?.has('future_energy')) {
      this.deck.push({ id: 'future_energy' });
    }
    // 麦克斯银河充能：机组卡组补一张「麦克斯银河充能」
    if ((this.passives || []).includes('max_galaxy_charge') && this.db.cards?.has('max_galaxy_charge')) {
      this.deck.push({ id: 'max_galaxy_charge' });
    }
    // 回应奥特曼的期盼：机组卡组补一张「最终流星技术」
    if ((this.passives || []).includes('ultraman_wish') && this.db.cards?.has('final_meteor')) {
      this.deck.push({ id: 'final_meteor' });
    }
    // 同伴的救助：机组卡组补两张「救援的红球」
    if ((this.passives || []).includes('companion_rescue') && this.db.cards?.has('rescue_red_ball')) {
      this.deck.push({ id: 'rescue_red_ball' });
      this.deck.push({ id: 'rescue_red_ball' });
    }
    // 开局就带着的羁绊：结算「获得时」效果（升级 / 追加卡牌），再统一结算最大耐久被动。
    for (const id of this.bonds) this.applyBondEffects(id);
    // 离开太空七号后不再保留阿米巴侵蚀的污染卡
    if (!mech.erosion?.card) this.deck = this.deck.filter((c) => c.id !== 'amoeba_overflow');
    this.syncBondMaxHp();
    this.vehicleHp = this.vehicleMaxHp;
    this.actIndex = 0;
    this.maps = [];
    this.current = null;
    this.path = [];
    this.stats = { floors: 0, battles: 0, wins: 0, elites: 0, budgetEarned: 0, cardsPlayed: 0, startedAt: Date.now() };
    // 星野勇·跟随登机：开局就带着他时直接给 50 经费
    if (this.bonds.includes('hoshino')) this.addBudget(50);
    this.victory = false;
    this.finalPrepped = false;
    this.defeated = false;
    this.ensureAct();
  }

  // ---------- 数值 ----------

  // 当前机体定义（飞燕一号 / 二号 / EX-J / 雅格迪斯号）。缺配置时回退到 config.vehicle。
  get mech() {
    const found = mechFor(this.db, this.mechId, this.protagonist);
    if (found) return this.mechAlias ? { ...found, name: this.mechAlias } : found;
    const v = this.db.config.vehicle;
    const fallback = {
      id: this.mechId || 'falcon1',
      name: v.name,
      tier: 1,
      maxHp: v.maxHp,
      energy: v.energy,
      draw: v.draw,
      fuelBase: v.fuelBase,
      deck: v.deck,
      special: [],
      assist: null,
    };
    if (this.mechAlias) fallback.name = this.mechAlias;
    return fallback;
  }

  setMac2Form(form) {
    const next = form === 'separated' ? 'separated' : 'combined';
    if (this.mechId !== 'mac_2' || this.mac2Form === next) return false;
    this.deck = this.deck.map((c) => ({ ...c, id: MAC2_CARD_SWAP[c.id] || c.id }));
    this.mac2Form = next;
    return true;
  }

  setSilverEagleForm(form) {
    const next = form === 'separated' ? 'separated' : 'combined';
    if (this.mechId !== 'ugm_silver_eagle' || this.silverEagleForm === next) return false;
    this.deck = this.deck.map((c) => ({ ...c, id: SILVER_EAGLE_CARD_SWAP[c.id] || c.id }));
    this.silverEagleForm = next;
    return true;
  }

  // 飞鸟1号：默认模式 → 近战模式（单向，跨战斗保留）。只替换对应卡牌，不改资源。
  setDashBird1Form(form) {
    if (form !== 'melee' || this.mechId !== 'dash_bird1' || this.dashBird1Form === 'melee') return false;
    this.deck = this.deck.map((c) => ({ ...c, id: DASH_BIRD1_CARD_SWAP[c.id] || c.id }));
    this.dashBird1Form = 'melee';
    return true;
  }

  // 母舰：默认模式 ⇄ 攻击模式（可逆，跨战斗保留）。只替换对应卡牌，不改资源。
  setDashMothershipForm(form) {
    if (form !== 'attack' && form !== 'default') return false;
    if (this.mechId !== 'dash_mothership' || this.dashMothershipForm === form) return false;
    const swap = form === 'attack' ? DASH_MOTHERSHIP_CARD_SWAP : DASH_MOTHERSHIP_CARD_SWAP_REVERSE;
    this.deck = this.deck.map((c) => ({ ...c, id: swap[c.id] || c.id }));
    this.dashMothershipForm = form;
    return true;
  }

  // 当前形态对应的协战（供整备等局外界面显示）
  get currentAssist() {
    const mech = this.mech;
    if (!mech) return null;
    if (mech.id === 'ugm_silver_eagle' && this.silverEagleForm === 'separated' && mech.assistSeparated) {
      return mech.assistSeparated;
    }
    if (mech.id === 'dash_bird1' && this.dashBird1Form === 'melee' && mech.assistAlt) {
      return mech.assistAlt;
    }
    if (mech.id === 'dash_mothership' && this.dashMothershipForm === 'attack' && mech.assistAlt) {
      return mech.assistAlt;
    }
    return mech.assist || null;
  }

  // 人间体对「机体」的称呼（雷蒙：怪兽 / 饵食 / 膂力）
  get mechAlias() {
    const def = this.db.config.protagonists?.find((p) => p.id === this.protagonist);
    return def?.mechAlias || '';
  }

  get labels() {
    const def = this.db.config.protagonists?.find((p) => p.id === this.protagonist);
    return { mech: '机体', fuel: '燃油', firepower: '火力', ...(def?.labels || {}) };
  }

  get mechName() {
    return this.mech.name;
  }

  // 当前人间体变身后的奥特曼模板（迪迦 / 戴拿）：数值、形态、牌组都从这里取。
  // 自定义人间体会在出击时选一位人间体的奥特曼，所以先按名字认，再按归属。
  get ultra() {
    return (this.ultraman && ultraByName(this.db, this.ultraman)) || ultraFor(this.db, this.protagonist);
  }

  // 当前人间体变身后的奥特曼名字（优先取人间体配置，回退到模板里的全局名字）
  get tigaName() {
    return this.ultraman || this.ultra?.name || '奥特曼';
  }

  // 雷蒙这类「自己不变身、用战斗仪把怪兽带上场」的主角：最终形态是怪兽而不是光之巨人
  get isSummonForm() {
    const def = this.db.config.protagonists?.find((p) => p.id === this.protagonist);
    return !!def?.summon;
  }

  // 当前人间体的变身器名字（每位人间体各不相同，缺省用「变身器」）
  get deviceName() {
    return this.device || '变身器';
  }

  // 夜袭队机体：燃料耗尽直接变身，不进入补给回合，也不强制结束本局。
  get fuelTransform() {
    return !!this.mech?.fuelTransform;
  }

  // 变身提示：人间体专属文案优先（姬矢准 / 千树怜），其次机体文案。
  get transformPrompt() {
    const def = this.db.config.protagonists?.find((p) => p.id === this.protagonist);
    if (def?.transformPrompt) return def.transformPrompt;
    if (this.mech?.fuelTransform) {
      return this.mech.fuelTransformPrompt || '夜袭队的支援到达极限，你果断变身。';
    }
    return '';
  }

  // 可以招募的羁绊池：自定义主角不设限，其余按所属人间体
  get bondPool() {
    if (this.protagonist === 'custom') return this.db.bondList;
    return this.db.bondList.filter((b) => (b.protagonist || 'daigo') === this.protagonist);
  }

  // 羁绊上限：自定义主角固定 6 位，其余用完自己的池子
  get maxBonds() {
    if (this.protagonist === 'custom') {
      const def = this.db.config.protagonists?.find((p) => p.id === 'custom');
      return def?.maxBonds || 6;
    }
    return this.bondPool.length;
  }

  get firepower() { return this.vehicleUp.firepower; }
  get armorLevel() { return this.vehicleUp.armor; }
  get speedLevel() { return this.vehicleUp.speed; }
  get fuelLevel() { return this.vehicleUp.fuel; }

  get fuelMax() {
    return this.mech.fuelBase + this.vehicleUp.fuel + this.bondBonus('fuel');
  }

  get speedTotal() {
    return this.vehicleUp.speed + this.bondBonus('speed') + ((this.passives || []).includes('two_ten_thousand_years') ? 1 : 0);
  }

  // 机体与奥特曼共享的暴击加成：瞄准、羁绊、人间体被动都在这里，两边同吃
  get critBonusShared() {
    const cfg = this.db.config;
    let extra = this.passives?.includes('immortal_asuka') ? 10 : 0;
    // 这份力量，属于那些绝不放弃希望的人：操纵 / 体格每级 +2% 暴击
    if (this.passives?.includes('hope_power')) {
      extra += (this.humanUp.control + this.humanUp.physique) * 2;
    }
    // 朝仓陆·试管英雄：机体与奥特曼基础暴击率 +5%
    if (this.passives?.includes('test_tube_hero')) extra += 5;
    return this.humanUp.aim * cfg.human.aimCrit + this.bondBonus('crit') + extra;
  }

  // 奥特曼（变身）暴击率：基础 20% + 共享加成
  get critChance() {
    return this.ultra.baseCrit + this.critBonusShared;
  }

  // 机体暴击率：基础只有 5%，共享加成照样吃
  get vehicleCritChance() {
    const base = this.db.config.vehicle?.baseCrit ?? 5;
    return base + this.critBonusShared;
  }

  get tigaMaxHp() {
    const cfg = this.db.config;
    const mult = 1 + (cfg.human.physiqueScale / 100) * this.humanUp.physique;
    return Math.floor(this.vehicleMaxHp * this.ultra.hpMultiplier * mult);
  }

  get tigaTurns() {
    let extra = 0;
    // 不要放弃这份感情：每 2 位羁绊再多撑 1 回合
    if ((this.passives || []).includes('bond_time')) extra += Math.floor((this.bonds?.length || 0) / 2);
    // 时间所剩无几：燃料等级每 2 级，奥特曼的持续回合 +1
    if ((this.passives || []).includes('time_running_out')) extra += Math.floor((this.vehicleUp.fuel || 0) / 2);
    return this.ultra.baseTurns + this.humanUp.control * this.db.config.human.controlTurns + extra;
  }

  bondBonus(type) {
    let sum = 0;
    for (const id of this.bonds) {
      for (const e of this.db.bonds.get(id)?.effects || []) {
        if (e.type === type) sum += e.amount;
      }
    }
    return sum;
  }

  bondCount() {
    return this.bonds.length;
  }

  hasBond(id) {
    return this.bonds.includes(id);
  }

  // 羁绊的「获得时 / 进阶时」效果：升级、追加卡牌、经费
  applyBondEffects(id, key = 'effects') {
    const bond = this.db.bonds.get(id);
    for (const e of bond?.[key] || []) {
      if (e.type === 'upgrade') {
        const up = e.kind === 'vehicle' ? this.vehicleUp : this.humanUp;
        if (!up || !(e.key in up)) continue;
        up[e.key] += e.amount || 1;
        if (e.kind === 'vehicle' && e.key === 'armor') this.vehicleMaxHp += 5 * (e.amount || 1);
      } else if (e.type === 'add_card' && this.db.cards?.has(e.card)) {
        this.deck.push({ id: e.card });
      } else if (e.type === 'budget') {
        this.addBudget(e.amount || 0);
      }
    }
    this.syncBondMaxHp();
  }

  // 事件池：本幕事件 + 本主角尚未招募的羁绊事件；自定义主角可以遇到所有人的羁绊
  eventPool() {
    const out = [];
    const seen = new Set();
    const add = (ev) => {
      if (!ev || seen.has(ev.id)) return;
      if (ev.protagonist && this.protagonist !== 'custom' && ev.protagonist !== this.protagonist) return;
      if (ev.bond && this.bonds.includes(ev.bond)) return;
      seen.add(ev.id);
      out.push(ev);
    };
    for (const id of this.act?.events || []) add(this.db.events.get(id));
    for (const ev of this.db.eventList) if (ev.protagonist) add(ev);
    if (!out.length) {
      const fallback = this.db.events.get('supply_drop');
      if (fallback) out.push(fallback);
    }
    return out;
  }

  addBond(id) {
    if (!id || this.bonds.includes(id) || !this.db.bonds.has(id)) return false;
    const bond = this.db.bonds.get(id);
    // 自定义主角谁都能招；其他主角只能招自己那条线的
    if (this.protagonist !== 'custom' && (bond.protagonist || 'daigo') !== this.protagonist) return false;
    if (this.bonds.length >= this.maxBonds) return false;
    this.bonds.push(id);
    // 人类自己的意志：每获得一位羁绊，就能额外整备一次
    if ((this.passives || []).includes('human_will')) this.pendingUpgrade = true;
    // 星野勇·跟随登机：获得时立刻 +50 经费
    if (id === 'hoshino') this.addBudget(50);
    this.applyBondEffects(id);
    // 共同作战的青年：获得羁绊时恢复 5% 最大耐久
    if ((this.passives || []).includes('young_ally')) {
      const heal = Math.max(1, Math.floor(this.vehicleMaxHp * 0.05));
      const gained = this.repair(heal);
      if (gained > 0) this.lastBondNote = `「共同作战的青年」恢复 ${gained} 点耐久`;
    }
    // 总监的责任：33% 几率直接解锁该羁绊的进阶
    if (
      (this.passives || []).includes('director_duty') &&
      !this.bondAbilities.includes(id) &&
      this.rng.next() * 100 < 33
    ) {
      this.bondAbilities.push(id);
      this.applyBondEffects(id, 'abilityEffects');
      this.lastBondNote = `「总监的责任」直接解锁了「${bond.abilityName || bond.name}」的进阶`;
    }
    return true;
  }

  // 羁绊进阶的价格：奥特曼并不是神会让它减半
  get bondAbilityCost() {
    const base = this.db.config.bondAbilityCost || 200;
    return (this.passives || []).includes('not_god') ? Math.floor(base * 0.5) : base;
  }

  canUnlockBondAbility(id) {
    const cost = this.bondAbilityCost;
    return this.bonds.includes(id) && !this.bondAbilities.includes(id) && this.budget >= cost;
  }

  unlockBondAbility(id) {
    if (!this.canUnlockBondAbility(id)) return null;
    this.budget -= this.bondAbilityCost;
    this.bondAbilities.push(id);
    this.applyBondEffects(id, 'abilityEffects');
    // 共同作战的青年：升级羁绊时同样恢复 5% 最大耐久
    if ((this.passives || []).includes('young_ally')) {
      this.repair(Math.max(1, Math.floor(this.vehicleMaxHp * 0.05)));
    }
    return this.db.bonds.get(id);
  }

  advancedBondCount() {
    return this.bondAbilities.length;
  }

  // ---------- 强化 ----------

  upgradeConfig(kind) {
    return kind === 'vehicle' ? this.db.config.vehicle : this.db.config.human;
  }

  upgradeLevel(kind, key) {
    return kind === 'vehicle' ? this.vehicleUp[key] : this.humanUp[key];
  }

  // 战斗结束时的耐久恢复（挚友的嘱托会额外多 2%）
  afterBattleRepair(percent) {
    let n = Math.floor((this.vehicleMaxHp * (percent || 0)) / 100);
    if ((this.passives || []).includes('friend_will')) {
      n += Math.max(1, Math.floor(this.vehicleMaxHp * 0.02));
    }
    // 令人·繁忙的社畜：战地维修额外恢复 5% 最大耐久
    if ((this.passives || []).includes('busy_worker')) {
      n += Math.max(1, Math.floor(this.vehicleMaxHp * 0.05));
    }
    // 真中剑悟·微笑吧微笑吧：战斗结束时耐力低于 40%，额外恢复 3% 最大耐久
    if ((this.passives || []).includes('smile_smile') && this.vehicleHp * 100 < this.vehicleMaxHp * 40) {
      n += Math.max(1, Math.floor(this.vehicleMaxHp * 0.03));
    }
    return n;
  }

  // 朝仓陆·试管英雄（最大耐久 +10%）与红凯·羁绊 +2%/进阶再 +2% 的统一重算入口。
  syncBondMaxHp() {
    const passives = this.passives || [];
    const hasTestTube = passives.includes('test_tube_hero');
    const hasLove = passives.includes('only_eternal_is_love');
    if (!hasTestTube && !hasLove) return;
    const previous = (this.testTubeMaxHpApplied || 0) + (this.bondMaxHpApplied || 0);
    const base = Math.max(0, this.vehicleMaxHp - previous);
    const testBonus = hasTestTube ? Math.floor(base * 0.1) : 0;
    const count = (this.bonds?.length || 0) + (this.bondAbilities?.length || 0);
    const bondBonus = hasLove ? Math.floor((base + testBonus) * 0.02 * count) : 0;
    this.vehicleMaxHp = base + testBonus + bondBonus;
    this.testTubeMaxHpApplied = testBonus;
    this.bondMaxHpApplied = bondBonus;
    if (this.vehicleHp > this.vehicleMaxHp) this.vehicleHp = this.vehicleMaxHp;
  }

  upgradeCost(kind, key) {
    const cfg = this.upgradeConfig(kind);
    const lvl = this.upgradeLevel(kind, key);
    if (lvl >= cfg.maxLevel) return null;
    const raw = cfg.costs[lvl];
    // 吐血的马拉松：机体强化费用 -30%
    if (kind === 'vehicle' && (this.passives || []).includes('blood_marathon')) {
      return Math.floor(raw * 0.7);
    }
    // 夏川遥辉·队长的特训：人间体强化费用 -20%
    if (kind === 'human' && (this.passives || []).includes('captain_training')) {
      return Math.floor(raw * 0.8);
    }
    return raw;
  }

  canUpgrade(kind, key) {
    const cost = this.upgradeCost(kind, key);
    return cost != null && this.budget >= cost;
  }

  upgrade(kind, key) {
    let cost = this.upgradeCost(kind, key);
    if (cost == null || this.budget < cost) return false;
    // 木梶洋一·极速开发：机体强化 5% 几率不花经费
    let free = false;
    if (kind === 'vehicle' && (this.bonds || []).includes('kaji') && this.rng.next() * 100 < 5) {
      free = true;
      cost = 0;
    }
    if (!free) this.budget -= cost;
    this.lastUpgradeFree = free;
    if (kind === 'vehicle') this.vehicleUp[key]++;
    else this.humanUp[key]++;
    if (kind === 'vehicle' && key === 'armor') this.vehicleMaxHp += 5;
    this.syncBondMaxHp();
    return true;
  }

  // ---------- 幕与地图 ----------

  get act() { return this.actList[this.actIndex]; }
  get map() { return this.maps[this.actIndex]; }

  get actCount() { return this.actList.length; }
  get isHardMode() { return this.difficulty === 'hard'; }

  ensureAct() {
    while (this.maps.length <= this.actIndex) {
      const i = this.maps.length;
      const act = this.actList[i];
      if (!act) break;
      const rng = new Rng(hashSeed(`${this.seed}:act:${i}`) ^ (i + 1));
      const map = generateActMap(act, rng, this.db.config.map?.lanes || 7);
      map.actIndex = i;
      this.maps.push(map);
    }
  }

  get currentNode() {
    return this.current ? this.map.nodes.get(this.current) : null;
  }

  availableNodes() {
    if (this.victory || this.defeated) return [];
    if (!this.current) return this.map.rows[0].map((n) => n.id);
    const cur = this.map.nodes.get(this.current);
    return (cur?.next || []).slice();
  }

  canTravel(id) {
    return this.availableNodes().includes(id);
  }

  travel(id) {
    if (!this.canTravel(id)) return false;
    this.current = id;
    this.path.push(id);
    this.stats.floors++;
    // 姬矢准·佐久田惠（普通）：每次进入休整节点，额外恢复奈克瑟斯 5% 最大耐久。
    if (this.currentNode?.type === 'rest' && (this.bonds || []).includes('himeya_sakuta')) {
      this.healUltraPct(5);
    }
    return true;
  }

  clearCurrent() {
    const n = this.currentNode;
    if (n) n.cleared = true;
  }

  advanceAct() {
    this.actIndex++;
    this.current = null;
    this.path = [];
    if (this.actIndex >= this.actList.length) {
      this.victory = true;
      return true;
    }
    const pct = this.db.config.actClearHeal || 0;
    if (pct > 0) this.repair(Math.floor((this.vehicleMaxHp * pct) / 100));
    this.ensureAct();
    return false;
  }

  // ---------- 遭遇 / 奖励 ----------

  encounterFor(node) {
    const kind = node.type === 'elite' ? 'elite' : node.type === 'boss' ? 'boss' : 'normal';
    if (kind === 'boss') {
      const boss = this.db.encounters.find((e) => e.id === this.act.boss);
      if (boss) return boss;
    }
    const floor = node.row + 1;
    // 遭遇按剧本分池：同一个「第 N 幕」在不同剧本里是完全不同的敌人
    const inPool = (e) =>
      (e.scenario || 'glory') === this.scenarioId && e.act === this.actIndex + 1 && e.kind === kind;
    const pool = this.db.encounters.filter(
      (e) => inPool(e) && (e.minFloor == null || floor >= e.minFloor) && (e.maxFloor == null || floor <= e.maxFloor)
    );
    const list = pool.length ? pool : this.db.encounters.filter(inPool);
    return this.rng.weighted(list, (e) => e.weight || 1) || list[0] || null;
  }

  // 道中补给：本机自带牌 + 通用补给牌，抽 5 张；绝不掺别的机体特有卡
  supplyOptions(rng = this.rng, count = 5, exclude = []) {
    // 封禁其他机体（以及同一机体其他主角 loadout）的特有卡；当前主角可用 loadout 的特有卡保留。
    const activeSpecial = new Set(this.mech.special || []);
    const banned = new Set();
    for (const m of this.db.config.mechs || []) {
      const special = new Set(m.special || []);
      for (const loadout of Object.values(m.loadouts || {})) {
        for (const id of loadout?.special || []) special.add(id);
      }
      for (const id of special) {
        if (m.id === this.mechId && activeSpecial.has(id)) continue;
        banned.add(id);
      }
    }
    const skip = new Set(exclude || []);
    const pool = [];
    const baseDeck = this.mech.deck || [];
    const formDeck =
      this.mech.id === 'mac_2' && this.mac2Form === 'separated'
        ? baseDeck.map((id) => MAC2_CARD_SWAP[id] || id)
        : this.mech.id === 'ugm_silver_eagle' && this.silverEagleForm === 'separated'
          ? baseDeck.map((id) => SILVER_EAGLE_CARD_SWAP[id] || id)
          : this.mech.id === 'dash_bird1' && this.dashBird1Form === 'melee'
            ? baseDeck.map((id) => DASH_BIRD1_CARD_SWAP[id] || id)
            : this.mech.id === 'dash_mothership' && this.dashMothershipForm === 'attack'
              ? baseDeck.map((id) => DASH_MOTHERSHIP_CARD_SWAP[id] || id)
        : baseDeck;
    for (const id of formDeck) pool.push(id);
    for (const id of this.db.config.supplyPool || []) pool.push(id);
    const ids = [...new Set(pool)].filter((id) => {
      const card = this.db.cards.get(id);
      return card && !banned.has(id) && !skip.has(id) && card.rarity !== 'curse' && card.type !== 'curse';
    });
    // 炼金之星：补给 / 整备时选择列表多一张
    const extra = (this.passives || []).includes('alchemy_star') ? 1 : 0;
    return rng.shuffle(ids).slice(0, Math.min(count + extra, ids.length));
  }

  // 补给 / 整备的换牌刷新：每个节点第一次免费，之后 10 / 20 / 40 / 80…
  refreshCost(refreshes = 0) {
    return refreshes === 0 ? 0 : 10 * 2 ** (refreshes - 1);
  }

  // 重新随机可替换卡牌；已经换到牌库里的卡不会再次出现。
  refreshOptions(record) {
    if (!record) return { ok: false, reason: 'none' };
    const n = record.refreshes || 0;
    const cost = this.refreshCost(n);
    if (this.budget < cost) return { ok: false, cost, reason: 'budget' };
    const count = record.count || (record.options || []).length || 2;
    this.budget -= cost;
    record.refreshes = n + 1;
    record.options = this.supplyOptions(this.rng, count, record.used || []);
    return { ok: true, cost, options: record.options };
  }

  rewardFor(node, repaired = true) {
    const kind = node.type === 'elite' ? 'elite' : node.type === 'boss' ? 'boss' : 'battle';
    let budget = rollBudget(this.db, this.rng, kind);
    // 终有一日：战斗结束时得到的经费 +20%
    if ((this.passives || []).includes('someday')) budget = Math.round(budget * 1.2);
    // 明日见奏大·比宇宙煎饼还硬：发生战地维修时额外获得 50 经费
    if (repaired && (this.passives || []).includes('pancake_hard')) budget += 50;
    return { budget, isBoss: node.type === 'boss', isElite: node.type === 'elite' };
  }

  addBudget(n) {
    const amount = Math.max(0, Math.round(n));
    this.budget += amount;
    this.stats.budgetEarned += amount;
    return amount;
  }

  repair(n) {
    const before = this.vehicleHp;
    this.vehicleHp = Math.min(this.vehicleMaxHp, this.vehicleHp + n);
    return this.vehicleHp - before;
  }

  damageVehicle(n) {
    this.vehicleHp = Math.max(0, this.vehicleHp - n);
    if (this.vehicleHp <= 0) this.defeated = true;
  }

  // 战斗外 / 胜利结算后治疗奈克瑟斯：只改 run.ultraHp，不触发战斗内 heal / 塞拉护盾等联动。
  // ultraHp 尚未初始化时视为满耐久：返回 0 且保持 null。
  healUltraPct(percent) {
    if (this.ultraHp == null) return 0;
    const pct = Number(percent) || 0;
    if (pct <= 0) return 0;
    const max = this.tigaMaxHp;
    const amount = Math.max(1, Math.floor((max * pct) / 100));
    const before = this.ultraHp;
    if (before >= max) return 0;
    this.ultraHp = Math.min(max, before + amount);
    return Math.max(0, this.ultraHp - before);
  }

  // 雷蒙：一局中每战胜一位对手，耐久上限 +5；6 / 10 / 15 胜触发额外成长。
  recordVictory() {
    if (!this.stats) this.stats = {};
    this.stats.wins = (this.stats.wins || 0) + 1;
    const wins = this.stats.wins;
    const has = (k) => (this.passives || []).includes(k);
    const vCap = this.db.config.vehicle?.maxLevel || 5;
    const hCap = this.db.config.human?.maxLevel || 5;
    if (has('reionics_fight')) {
      this.vehicleMaxHp += 5;
      this.vehicleHp = Math.min(this.vehicleMaxHp, this.vehicleHp + 5);
    }
    if (wins === 6 && has('neo_battle_nizer')) {
      this.humanUp.control = Math.min(hCap, this.humanUp.control + 1);
      this.humanUp.physique = Math.min(hCap, this.humanUp.physique + 1);
      this.humanUp.aim = Math.min(hCap, this.humanUp.aim + 1);
    }
    if (wins === 10 && has('not_for_domination')) {
      this.vehicleUp.fuel = Math.min(vCap, this.vehicleUp.fuel + 1);
      this.vehicleUp.firepower = Math.min(vCap, this.vehicleUp.firepower + 1);
      if (this.vehicleUp.armor < vCap) {
        this.vehicleUp.armor += 1;
        this.vehicleMaxHp += 5;
        this.vehicleHp = Math.min(this.vehicleMaxHp, this.vehicleHp + 5);
      }
    }
    if (wins === 15 && has('scar_on_heart')) this.addBudget(400);
    // 千树怜·海本隼人（进阶）：解锁进阶后累计胜场，每 3 场恢复奈克瑟斯 6% 最大耐久。
    if ((this.bonds || []).includes('chigusa_umimoto') && (this.bondAbilities || []).includes('chigusa_umimoto')) {
      if (!this.bondProgress || typeof this.bondProgress !== 'object') this.bondProgress = {};
      const rec =
        this.bondProgress.chigusa_umimoto && typeof this.bondProgress.chigusa_umimoto === 'object'
          ? this.bondProgress.chigusa_umimoto
          : (this.bondProgress.chigusa_umimoto = { victories: 0 });
      const prev = Number.isFinite(rec.victories) && rec.victories >= 0 ? Math.floor(rec.victories) : 0;
      rec.victories = prev + 1;
      if (rec.victories % 3 === 0) this.healUltraPct(6);
    }
    this.syncBondMaxHp();
    return wins;
  }

  restHealAmount() {
    const pct = this.db.config.rest.healPercent + this.bondBonus('rest_bonus');
    return Math.floor((this.vehicleMaxHp * pct) / 100);
  }

  // 道中变身获胜后，先记胜（可能改变耐久上限），再按新上限回队。
  get rescueHp() {
    return Math.ceil(this.vehicleMaxHp / 2);
  }

  // 道中变身回队次数：默认每局 1 次；「闪耀吧，闪耀吧」额外 +1。
  get rescueLimit() {
    return 1 + ((this.passives || []).includes('shine_shine') ? 1 : 0);
  }

  returnToTeam() {
    if (this.rescueCount >= this.rescueLimit || this.defeated || this.victory || this.lightAwarded) {
      return false;
    }
    this.rescueCount++;
    this.rescueUsed = true;
    this.vehicleHp = this.rescueHp;
    return true;
  }

  withdrawBonus() {
    return Math.round(this.lightEarned / 10);
  }

  // ---------- 存档 ----------

  toJSON() {
    return {
      v: SAVE_VERSION,
      seed: this.seed,
      scenarioId: this.scenarioId,
      difficulty: this.difficulty,
      actIds: this.actList.map((a) => a.id),
      protagonist: this.protagonist,
      trial: this.trial,
      name: this.name,
      ultraman: this.ultraman,
      device: this.device,
      mechId: this.mechId,
      mac2Form: this.mac2Form,
      silverEagleForm: this.silverEagleForm,
      dashBird1Form: this.dashBird1Form,
      dashMothershipForm: this.dashMothershipForm,
      passives: this.passives,
      unlockedAllies: this.unlockedAllies,
      fourBrothersPassive3: this.fourBrothersPassive3,
      motherPhotoUsed: this.motherPhotoUsed,
      pendingUpgrade: this.pendingUpgrade,
      bonds: this.bonds,
      bondAbilities: this.bondAbilities,
      lightEarned: this.lightEarned,
      lightAwarded: this.lightAwarded,
      rescueUsed: this.rescueUsed,
      rescueCount: this.rescueCount,
      ultraHp: this.ultraHp,
      spaceBeastPending: this.spaceBeastPending,
      bondProgress: this.bondProgress,
      finalPrepped: this.finalPrepped,
      budget: this.budget,
      vehicleUp: this.vehicleUp,
      humanUp: this.humanUp,
      vehicleMaxHp: this.vehicleMaxHp,
      testTubeMaxHpApplied: this.testTubeMaxHpApplied,
      bondMaxHpApplied: this.bondMaxHpApplied,
      vehicleHp: this.vehicleHp,
      deck: this.deck,
      actIndex: this.actIndex,
      maps: this.maps.map((m) => ({
        actId: m.actId,
        actIndex: m.actIndex,
        floors: m.floors,
        lanes: m.lanes,
        rows: m.rows.map((row) => row.map((n) => ({ ...n }))),
        boss: m.boss,
      })),
      current: this.current,
      path: this.path,
      stats: this.stats,
      rngState: this.rng.state,
      victory: this.victory,
      defeated: this.defeated,
    };
  }

  static fromJSON(db, data) {
    if (!data || data.v !== SAVE_VERSION) return null;
    const run = Object.create(Run.prototype);
    run.db = db;
    run.seed = data.seed;
    run.rng = new Rng(1);
    run.rng.state = data.rngState >>> 0;
    run.scenarioId = data.scenarioId || 'glory';
    run.difficulty = data.difficulty || 'normal';
    run.actList = resolveActs(db, data.actIds);
    run.protagonist = data.protagonist || 'daigo';
    run.trial = !!data.trial;
    run.name = data.name || '真角大古';
    run.ultraman = data.ultraman || '';
    run.device = data.device || '';
    run.mechId =
      data.mechId ||
      db.config.protagonists?.find((p) => p.id === run.protagonist)?.mechs?.[0] ||
      db.config.mechs?.[0]?.id ||
      'falcon1';
    run.mac2Form = data.mac2Form === 'separated' ? 'separated' : 'combined';
    run.silverEagleForm = data.silverEagleForm === 'separated' ? 'separated' : 'combined';
    run.dashBird1Form = data.dashBird1Form === 'melee' ? 'melee' : 'default';
    run.dashMothershipForm = data.dashMothershipForm === 'attack' ? 'attack' : 'default';
    run.bonds = data.bonds || [];
    run.passives = Array.isArray(data.passives)
      ? data.passives
      : (db.config.protagonists?.find((p) => p.id === run.protagonist)?.passives || []).slice(0, 1);
    run.unlockedAllies = Math.max(0, Math.min(4, Number(data.unlockedAllies) || 0));
    run.fourBrothersPassive3 = !!data.fourBrothersPassive3;
    run.motherPhotoUsed = !!data.motherPhotoUsed;
    run.pendingUpgrade = !!data.pendingUpgrade;
    run.budget = data.budget || 0;
    run.vehicleUp = data.vehicleUp || { fuel: 0, armor: 0, speed: 0, firepower: 0 };
    run.humanUp = { physique: 0, control: 0, aim: 0, ...(data.humanUp || {}) };
    run.bondAbilities = data.bondAbilities || [];
    run.lightEarned = data.lightEarned || 0;
    run.lightAwarded = !!data.lightAwarded;
    run.rescueUsed = !!data.rescueUsed;
    run.rescueCount = Number.isFinite(data.rescueCount) ? data.rescueCount : data.rescueUsed ? 1 : 0;
    run.ultraHp = Number.isFinite(data.ultraHp) && data.ultraHp > 0 ? data.ultraHp : null;
    run.spaceBeastPending = Number.isFinite(data.spaceBeastPending)
      ? Math.max(0, Math.floor(data.spaceBeastPending))
      : 0;
    run.bondProgress = normalizeBondProgress(data.bondProgress);
    run.finalPrepped = !!data.finalPrepped;
    run.vehicleMaxHp = data.vehicleMaxHp || run.mech.maxHp;
    run.testTubeMaxHpApplied = data.testTubeMaxHpApplied || 0;
    run.bondMaxHpApplied = data.bondMaxHpApplied || 0;
    run.vehicleHp = data.vehicleHp != null ? data.vehicleHp : run.vehicleMaxHp;
    run.deck = data.deck || run.mech.deck.map((id) => ({ id }));
    // 旧档未写模式字段时，以牌堆中是否已有替换卡兜底推断；再保证牌堆与当前模式一致。
    if (run.mechId === 'dash_bird1' && run.deck.some((c) => c.id === 'dash_cutting_blade')) {
      run.dashBird1Form = 'melee';
    }
    if (run.mechId === 'dash_mothership' && run.deck.some((c) => c.id === 'dash_final_laser')) {
      run.dashMothershipForm = 'attack';
    }
    if (run.dashBird1Form === 'melee') {
      run.deck = run.deck.map((c) => ({ ...c, id: DASH_BIRD1_CARD_SWAP[c.id] || c.id }));
    }
    if (run.dashMothershipForm === 'attack') {
      run.deck = run.deck.map((c) => ({ ...c, id: DASH_MOTHERSHIP_CARD_SWAP[c.id] || c.id }));
    }
    if (!run.mech.erosion?.card) run.deck = run.deck.filter((c) => c.id !== 'amoeba_overflow');
    run.actIndex = data.actIndex || 0;
    run.maps = (data.maps || []).map((m) => {
      const nodes = new Map();
      for (const row of m.rows) for (const n of row) nodes.set(n.id, n);
      return { ...m, nodes, boss: m.boss || m.rows[m.rows.length - 1][0] };
    });
    run.current = data.current || null;
    run.path = data.path || [];
    run.stats = data.stats || { floors: 0, battles: 0, wins: 0, elites: 0, budgetEarned: 0, cardsPlayed: 0 };
    if (run.stats.wins == null) run.stats.wins = 0;
    run.victory = !!data.victory;
    run.defeated = !!data.defeated;
    run.ensureAct();
    return run;
  }
}

// 剧本指定了幕序列就按顺序取；没指定（老存档、测试里直接 new Run）就用全量幕。
function resolveActs(db, ids) {
  if (!Array.isArray(ids) || !ids.length) return db.acts;
  const list = ids.map((id) => db.acts.find((a) => a.id === id)).filter(Boolean);
  return list.length ? list : db.acts;
}

// bondProgress 旧档安全归一化：只接受已知字段的合法形状。
function normalizeBondProgress(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  const umimoto = raw.chigusa_umimoto;
  if (umimoto && typeof umimoto === 'object' && !Array.isArray(umimoto)) {
    out.chigusa_umimoto = {
      victories:
        typeof umimoto.victories === 'number' && Number.isFinite(umimoto.victories)
          ? Math.max(0, Math.floor(umimoto.victories))
          : 0,
    };
  }
  const negoro = raw.himeya_negoro;
  if (negoro && typeof negoro === 'object' && !Array.isArray(negoro)) {
    const species = Array.isArray(negoro.species)
      ? [...new Set(negoro.species.filter((id) => typeof id === 'string' && id.length > 0))]
      : [];
    out.himeya_negoro = { species };
  }
  return out;
}
