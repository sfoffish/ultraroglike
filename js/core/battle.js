// 战斗引擎：机体战 + 最终战奥特曼形态战。纯逻辑，UI 只播放 takeFx()。
import { Rng } from './rng.js';
import { cardView, FORM_NAME } from './data.js';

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

export class Battle {
  constructor({ run, encounter, db, rng }) {
    this.run = run;
    this.db = db;
    this.rng = rng || new Rng(Date.now());
    this.encounter = encounter;
    this.cfg = db.config;
    this.mech = run.mech;
    this.isFinal = encounter.kind === 'final';
    // 第四幕的遭遇标了这个：机体在此坠毁没有变身机会，直接判负
    this.noTransformOnCrash = !!encounter.noTransformOnCrash;
    this.phase = 'vehicle'; // vehicle | tiga | won | lost
    this.separated = false;
    this.digBonusUsed = false;
    this.turn = 0;
    this.fx = [];
    this.log = [];
    this.uidSeq = 0;
    this.refueling = false;
    this.refuelFreeUsed = false;
    this.pendingTransform = false;
    this.forcedTransform = false;
    // 绝不会逃避：耐久归零但这一回合还没结束，先不判负
    this.lastStand = false;
    this.lastStandActor = null;
    this.fiveOathsGiven = false;
    // 第四幕道中坠机：没有变身，本局直接结束（缘由由该幕的 noTransformText 说明）
    this.crashNoTransform = false;
    this.speedTemp = 0;
    this.turnDamageBonus = 0;
    // 本回合所有卡的费用减免（空仓战法），回合开始时归零
    this.costDown = 0;
    // 引爆器：本回合每次攻击额外造成目标侵蚀层数的伤害
    this.detonator = false;
    this.attackedThisTurn = false;
    this.defendedThisTurn = false;
    this.blockGainedThisTurn = 0;
    this.assistUsed = {};
    this.lastChainHits = 0;
    this.fuel = run.fuelMax;
    this.fuelMax = run.fuelMax;

    const plist = run.passives || [];
    this.passives = {
      ancientGene: plist.includes('ancient_gene'),
      light: plist.includes('light'),
      human: plist.includes('human'),
      neverGiveUp: plist.includes('never_give_up'),
      becomeLight: plist.includes('become_light'),
      // 飞鸟信
      immortalAsuka: plist.includes('immortal_asuka'),
      raceNotOver: plist.includes('race_not_over'),
      neverFlee: plist.includes('never_flee'),
      onlyProtectYou: plist.includes('only_protect_you'),
      iAmMe: plist.includes('i_am_me'),
      // 自定义主角
      seeStar: plist.includes('see_star'),
      afterEons: plist.includes('after_eons'),
      lightWarrior: plist.includes('light_warrior'),
      heroNeeded: plist.includes('hero_needed'),
      justLikeYou: plist.includes('just_like_you'),
      // 早田进
      beginning: plist.includes('beginning'),
      tooStrong: plist.includes('too_strong'),
      twoLives: plist.includes('two_lives'),
      goodbyeUltra: plist.includes('goodbye_ultra'),
      // 诸星团
      miracleMan: plist.includes('miracle_man'),
      planetObserver: plist.includes('planet_observer'),
      seventhMember: plist.includes('seventh_member'),
      morningStar: plist.includes('morning_star'),
      // 风森正辉
      friendship: plist.includes('friendship'),
      noRegret: plist.includes('no_regret'),
      evolutionTree: plist.includes('evolution_tree'),
      // 乡秀树
      matSalute: plist.includes('mat_salute'),
      becomeUltraman: plist.includes('become_ultraman'),
      flowers: plist.includes('flowers'),
      thankYouSeven: plist.includes('thank_you_seven'),
      fiveOaths: plist.includes('five_oaths'),
      // 北斗星司 & 南夕子
      galacticRing: plist.includes('galactic_ring'),
      noPain: plist.includes('no_pain'),
      moonSister: plist.includes('moon_sister'),
      grudge: plist.includes('grudge'),
    };

    this.v = {
      uid: 'vehicle',
      name: this.mech.name,
      isVehicle: true,
      hp: run.vehicleHp,
      maxHp: run.vehicleMaxHp,
      block: 0,
      energy: 0,
      energyMax: this.mech.energy,
      statuses: {},
      alive: true,
    };
    this.tiga = null;

    this.enemies = encounter.enemies.map((id) => this.createEnemy(id));
    this.piles = { draw: [], hand: [], discard: [], exhaust: [] };
    this.bonds = run.bonds.map((id) => db.bonds.get(id)).filter(Boolean);
    this.buildPiles();
  }

  // ---------- 初始化 ----------

  createEnemy(id) {
    const t = this.db.enemies.get(id);
    if (!t) throw new Error(`未知敌人：${id}`);
    const hp = this.rng.int(t.hp[0], t.hp[1]);
    const e = {
      uid: 'e' + ++this.uidSeq,
      tid: id,
      name: t.name,
      glyph: t.glyph,
      tags: t.tags || [],
      atk: t.atk,
      def: t.def,
      spd: t.spd,
      isPlayer: false,
      hp,
      maxHp: hp,
      block: 0,
      statuses: {},
      move: null,
      turnCount: 0,
      uses: {},
      lastUse: {},
      alive: true,
      actions: t.actions || 1,
      plans: [],
      summonTick: 0,
    };
    this.applyTagStats(e);
    return e;
  }

  // 斯菲亚召唤：词条里带 summon 的敌人
  summonInfo(e) {
    return this.tagEffects(e).find((f) => f.type === 'summon') || null;
  }

  // 随机召唤一只合成兽；场上最多 5 只，挤满就召唤失败
  summonMinion(e, why = '') {
    const info = this.summonInfo(e);
    if (!info) return null;
    const pool = (info.pool || []).filter((id) => this.db.enemies.has(id));
    if (!pool.length) return null;
    if (this.aliveEnemies().length >= 5) {
      this.logMsg(`${e.name}想召唤同伴，但场上已经挤满了`);
      return null;
    }
    const minion = this.createEnemy(this.rng.pick(pool));
    this.enemies.push(minion);
    this.rollIntent(minion);
    this.fx.push({ kind: 'summon', target: minion.uid, name: minion.name });
    this.logMsg(`${e.name}${why}召唤了「${minion.name}」`);
    return minion;
  }

  tagEffects(e) {
    const defs = this.cfg.tags || {};
    return (e.tags || []).flatMap((t) => defs[t]?.effects || []);
  }

  // 某个词条效果的数值合计（例如机械的减伤 2）
  tagValue(e, type) {
    return this.tagEffects(e)
      .filter((f) => f.type === type)
      .reduce((n, f) => n + (f.amount || 0), 0);
  }

  applyTagStats(e) {
    e.tagAtk = 0;
    for (const f of this.tagEffects(e)) {
      if (f.type === 'def') e.def += f.amount;
      else if (f.type === 'spd') e.spd += f.amount;
      else if (f.type === 'atk') e.tagAtk += f.amount;
      else if (f.type === 'actions') e.actions = (e.actions || 1) + f.amount;
      else if (f.type === 'hpPct') {
        e.maxHp = Math.round(e.maxHp * (1 + f.amount / 100));
        e.hp = e.maxHp;
      }
    }
  }

  // 词条回复：植物按最大耐久百分比回血，其余按固定值
  regenOf(e) {
    let total = 0;
    for (const f of this.tagEffects(e)) {
      if (f.type !== 'regen') continue;
      total += f.pct ? Math.floor((e.maxHp * f.amount) / 100) : f.amount;
    }
    return total;
  }

  buildPiles() {
    let uid = 0;
    this.piles.draw = this.rng.shuffle(
      this.run.deck.map((c) => ({ uid: 'c' + ++uid, id: c.id, mode: 'vehicle' }))
    );
  }

  start() {
    this.logMsg(`遭遇「${this.encounter.name}」`);
    for (const b of this.bonds) {
      if (b.trigger !== 'combat_start') continue;
      for (const e of b.effects) {
        if (e.type === 'bond_damage_all') {
          const amount = e.amount + (this.passives.human ? 5 : 0);
          this.fx.push({ kind: 'bond', name: b.name });
          for (const en of this.aliveEnemies()) this.dealDamage(en, amount, { bond: true });
          for (const s of e.statuses || []) {
            for (const en of this.aliveEnemies()) {
              if (this.rng.next() * 100 >= (s.chance || 0)) continue;
              this.addStatus(en, s.status, s.amount || 1);
              this.logMsg(`${b.name}：${en.name} 附加 ${this.cfg.statuses?.[s.status]?.name || s.status}`);
            }
          }
        } else if (e.type === 'bond_damage_fastest') {
          const alive = this.aliveEnemies();
          if (alive.length) {
            const target = alive.reduce((a, x) => (this.speedOf(x) > this.speedOf(a) ? x : a));
            const amount = e.amount + (this.passives.human ? 5 : 0);
            this.fx.push({ kind: 'bond', name: b.name });
            this.dealDamage(target, amount, { bond: true });
            if (e.status) this.addStatus(target, e.status, e.duration || 3);
          }
        } else if (e.type === 'bond_damage_highest') {
          const hpAlive = this.aliveEnemies();
          if (hpAlive.length) {
            const target = hpAlive.reduce((a, x) => (x.hp > a.hp ? x : a));
            this.fx.push({ kind: 'bond', name: b.name });
            this.dealDamage(target, e.amount, { bond: true });
            this.logMsg(`${b.name}：对耐久最高的 ${target.name} 造成 ${e.amount} 点伤害`);
          }
        } else if (e.type === 'status_self') {
          this.addStatus(this.v, e.status, e.amount || 1);
        } else if (e.type === 'block') {
          this.gainBlock(this.v, e.amount);
        } else if (e.type === 'draw') {
          this.drawCards(e.amount);
        }
      }
    }
    for (const en of this.enemies) {
      for (const f of this.tagEffects(en)) if (f.type === 'shield') this.gainBlock(en, f.amount);
    }
    if (this.run.hasBond('kariya') && ['elite', 'boss', 'final'].includes(this.encounter.kind)) {
      this.fx.push({ kind: 'bond', name: '库拉克呼主炮支援' });
      this.logMsg('库拉克呼主炮支援：强力敌人出现，直接造成 20 点伤害');
      for (const en of this.aliveEnemies()) this.dealDamage(en, 20, { bond: true, sources: ['库拉克呼主炮支援'] });
      if (this.checkEnd()) return this.fx;
    }
    for (const e of this.enemies) this.rollIntent(e);
    // 首次登场必定召唤一次（古兰斯菲亚）
    for (const e of [...this.enemies]) {
      const info = this.summonInfo(e);
      if (info && info.first) this.summonMinion(e, '初次登场就');
    }
    this.beginPlayerTurn(true);
    this.applyStartAssist();
    return this.fx;
  }

  get actor() {
    return this.phase === 'tiga' ? this.tiga : this.v;
  }

  // ---------- 回合 ----------

  beginPlayerTurn(first = false) {
    this.turn++;
    this.attackedThisTurn = false;
    this.defendedThisTurn = false;
    this.blockGainedThisTurn = 0;
    this.costDown = 0;
    this.detonator = false;
    this.assistUsed = {};
    // 五大誓言：第五回合的一次性加成
    if (this.passives.fiveOaths && this.turn === 5 && !this.fiveOathsGiven) {
      this.fiveOathsGiven = true;
      this.addStatus(this.actor, 'strength', 5);
      this.addStatus(this.actor, 'firepower', 5);
      this.logMsg('「五大誓言」：第 5 回合，力量 / 火力各 +5');
    }
    // 羁绊的回合开始效果，每个回合只结算一次（放在护盾重置之后）
    if (this.bondTurnDone !== this.turn) {
      this.bondTurnDone = this.turn;
    }
    if (this.run.hasBond('midorikawa')) {
      for (const e of this.aliveEnemies()) {
        const keys = ['strength', 'energy', 'firepower'].filter((k) => (e.statuses[k] || 0) > 0);
        if (!keys.length) continue;
        const key = this.rng.pick(keys);
        e.statuses[key] -= 1;
        if (e.statuses[key] <= 0) delete e.statuses[key];
        this.fx.push({ kind: 'status', target: e.uid, status: key, amount: -1 });
      }
    }
    if (this.hasAbility('midorikawa')) this.addStatus(this.actor, 'strength', 1);
    if (this.phase === 'vehicle') {
      this.v.block = 0;
      this.speedTemp = 0;
      if (this.fuel <= 0) {
        // 两个生命：最终战里燃油耗尽也不强制变身，撑到机体坠毁再说
        if (this.isFinal && !this.passives.twoLives) {
          // 快变成奥特曼：燃油耗尽时机体耐久还过一半，先炸一波再变身
          if (this.passives.becomeUltraman && this.v.hp > this.v.maxHp * 0.5) {
            const burst = Math.floor(this.v.hp - this.v.maxHp * 0.5);
            if (burst > 0) {
              this.logMsg(`「快变成奥特曼」：${this.mech.name}撞了上去，对全体敌人造成 ${burst} 点伤害`);
              this.fx.push({ kind: 'assist', name: '快变成奥特曼', text: `全体 ${burst}` });
              for (const t of this.aliveEnemies()) {
                this.dealDamage(t, burst, { attack: true, pierce: true, type: 'physical', sources: ['快变成奥特曼'] });
              }
              if (this.checkEnd()) return;
            }
          }
          this.transform();
          return;
        }
        // 比赛还没有结束：本场第一次补给不占回合
        if (this.passives.raceNotOver && !this.refuelFreeUsed) {
          this.refuelFreeUsed = true;
          this.fuel = this.fuelMax;
          this.refueling = false;
          this.fx.push({ kind: 'refuel', active: false });
          this.logMsg('「比赛还没有结束」——这次补给不占用回合');
        } else {
          this.refueling = true;
          this.v.energy = 0;
          this.logMsg('—— 燃油耗尽，本回合补给 ——');
          this.fx.push({ kind: 'refuel', active: true });
          return;
        }
      } else {
        this.refueling = false;
      }
      this.turnDamageBonus = 0;
      this.v.energy = this.v.energyMax;
      if (this.v.statuses.ammo) {
        this.v.energy += 1;
        this.fx.push({ kind: 'status', target: this.v.uid, status: 'ammo', amount: this.v.statuses.ammo });
        this.logMsg('弹药充足：本回合行动次数 +1');
      }
      let denied = false;
      if (this.v.statuses.stun) {
        this.v.energy = Math.min(1, this.v.energyMax);
        this.v.statuses.stun -= 1;
        if (this.v.statuses.stun <= 0) delete this.v.statuses.stun;
        this.fx.push({ kind: 'skip', target: this.v.uid, status: 'stun' });
        this.logMsg('机体处于眩晕：本回合只恢复 1 点能量');
        denied = true;
      }
      this.applyTurnAssist();
      this.rollBecomeLight();
      if (this.v.statuses.petrify) {
        this.v.statuses.petrify -= 1;
        if (this.v.statuses.petrify <= 0) delete this.v.statuses.petrify;
        this.v.energy = 0;
        this.fx.push({ kind: 'skip', target: this.v.uid, status: 'petrify' });
        this.logMsg(`${this.mech.name}被石化，无法行动`);
        denied = true;
      }
      // 冻结 / 麻痹同样无法行动
      for (const key of ['freeze', 'paralyze']) {
        if (!this.v.statuses[key]) continue;
        this.v.statuses[key] -= 1;
        if (this.v.statuses[key] <= 0) delete this.v.statuses[key];
        this.v.energy = 0;
        this.fx.push({ kind: 'skip', target: this.v.uid, status: key });
        this.logMsg(`${this.mech.name}${key === 'freeze' ? '被冻结' : '麻痹'}，无法行动`);
        denied = true;
        break;
      }
      // 无悔的大罪：被眩晕 / 石化 / 冻结 / 麻痹时也留 1 点能量
      if (this.passives.noRegret && denied) this.v.energy = Math.max(this.v.energy, 1);
      this.logMsg(`—— 第 ${this.turn} 回合 · 剩余燃油 ${this.fuel} ——`);
      this.tickPoison(this.v);
      if (this.checkEnd()) return;
      const pb = this.v.statuses.power_block || 0;
      if (pb) this.gainBlock(this.v, pb);
      const drawCount =
        this.mech.draw +
        (this.v.statuses.power_draw || 0) +
        (first && this.passives.beginning ? 2 : 0) +
        (this.passives.morningStar && this.v.hp / this.v.maxHp < 0.5 ? 2 : 0);
      if (first && this.passives.beginning) this.logMsg('「一切的开始」：第一回合多抽 2 张卡');
      this.applyTurnBonds();
      this.drawCards(drawCount);
      return;
    }

    // 迪迦回合
    this.tiga.block = 0;
    if (this.tiga.turnsLeft <= 0) {
      this.phase = 'lost';
      this.logMsg('光熄灭了');
      this.fx.push({ kind: 'defeat', reason: 'time' });
      return;
    }
    this.tiga.energy = this.cfg.tiga.energy;
    let deniedT = !!this.tiga.statuses.stun;
    if (this.tiga.statuses.stun) {
      this.tiga.energy = Math.min(1, this.tiga.energy);
      this.tiga.statuses.stun -= 1;
      if (this.tiga.statuses.stun <= 0) delete this.tiga.statuses.stun;
      this.fx.push({ kind: 'skip', target: this.tiga.uid, status: 'stun' });
      this.logMsg(`${this.run.tigaName}处于眩晕：本回合只恢复 1 点能量`);
    }
    if (this.tiga.statuses.petrify) {
      this.tiga.statuses.petrify -= 1;
      if (this.tiga.statuses.petrify <= 0) delete this.tiga.statuses.petrify;
      this.tiga.energy = 0;
      this.fx.push({ kind: 'skip', target: this.tiga.uid, status: 'petrify' });
      this.logMsg(`${this.run.tigaName}被石化，无法行动`);
      deniedT = true;
    }
    // 冻结 / 麻痹同样无法行动
    for (const key of ['freeze', 'paralyze']) {
      if (!this.tiga.statuses[key]) continue;
      this.tiga.statuses[key] -= 1;
      if (this.tiga.statuses[key] <= 0) delete this.tiga.statuses[key];
      this.tiga.energy = 0;
      this.fx.push({ kind: 'skip', target: this.tiga.uid, status: key });
      this.logMsg(`${this.run.tigaName}${key === 'freeze' ? '被冻结' : '麻痹'}，无法行动`);
      deniedT = true;
      break;
    }
    // 无悔的大罪：被眩晕 / 石化 / 冻结 / 麻痹时也留 1 点能量
    if (this.passives.noRegret && deniedT) this.tiga.energy = Math.max(this.tiga.energy, 1);
    this.tickPoison(this.tiga);
    if (this.checkEnd()) return;
    this.logMsg(`—— ${this.run.tigaName}第 ${this.cfg.tiga.baseTurns + this.run.humanUp.control - this.tiga.turnsLeft + 1} 回合 · 剩余 ${this.tiga.turnsLeft} ——`);
    this.rollBecomeLight();
    this.applyTurnBonds();
    this.drawTigaHand();
  }

  endTurn() {
    if (this.phase !== 'vehicle' && this.phase !== 'tiga') return this.fx;
    if (this.phase === 'vehicle' && this.v.energy === 0 && this.refueling) {
      // 补给回合：直接结束
    }
    for (const c of this.piles.hand) {
      if (c.mode === 'tiga') this.piles.tigaDiscard.push(c);
      else this.piles.discard.push(c);
    }
    this.piles.hand = [];
    const target = this.actor;
    this.decayStatuses(target);
    this.applyEndTurnBonds();

    this.enemyPhase();
    if (this.checkEnd()) return this.fx;
    if (this.pendingTransform) {
      this.pendingTransform = false;
      this.transform();
      return this.fx;
    }

    if (this.phase === 'vehicle' && this.refueling) {
      this.fuel = this.fuelMax;
      this.refueling = false;
      this.fx.push({ kind: 'refuel', active: false });
      this.logMsg('补给完成，燃油已加满');
    } else if (this.phase === 'vehicle') {
      this.fuel = Math.max(0, this.fuel - 1);
    }
    if (this.mg5Strike() && this.checkEnd()) return this.fx;
    if (this.phase === 'tiga') {
      this.tiga.turnsLeft--;
      if (this.tiga.turnsLeft <= 0) {
        this.phase = 'lost';
        this.logMsg(`${this.run.tigaName}的能量耗尽，光熄灭了`);
        this.fx.push({ kind: 'defeat', reason: 'time' });
        return this.fx;
      }
    }
    // 绝不会逃避：这一回合的所有结算都走完，仍然没有胜利才判负
    if (this.lastStand) {
      this.phase = 'lost';
      this.logMsg(`${this.lastStandActor?.name || '光'}倒下了……这一回合没能分出胜负`);
      this.fx.push({ kind: 'defeat', reason: 'last_stand' });
      return this.fx;
    }
    if (this.phase === 'vehicle' || this.phase === 'tiga') this.beginPlayerTurn();
    return this.fx;
  }

  // ---------- 出牌 ----------

  // 这张牌本回合的实际费用（空仓战法会把它压低，最低 0）
  costOf(inst) {
    const base = cardView(this.db, inst).cost;
    let cost = Math.max(0, base - (this.costDown || 0));
    // 向勇敢的 MAT 战士致敬：燃油将尽、或奥特曼最后一个回合，所有卡只花 1 点
    if (this.passives.matSalute) {
      const fuelLow = this.phase === 'vehicle' && this.fuel <= 1;
      const tigaLast = this.phase === 'tiga' && this.tiga.turnsLeft <= 1;
      if (fuelLow || tigaLast) cost = Math.min(cost, 1);
    }
    return cost;
  }

  canPlay(index) {
    if (this.phase !== 'vehicle' && this.phase !== 'tiga') return { ok: false, reason: '战斗已结束' };
    if (this.phase === 'vehicle' && this.refueling) return { ok: false, reason: '补给中，无法行动' };
    const inst = this.piles.hand[index];
    if (!inst) return { ok: false, reason: '没有这张牌' };
    const view = cardView(this.db, inst);
    if (view.unplayable) return { ok: false, reason: '这张牌无法使用', view };
    const actor = this.actor;
    const cost = Math.max(0, view.cost - (this.costDown || 0));
    if (cost > actor.energy) return { ok: false, reason: '能量不足', view };
    return { ok: true, view, cost };
  }

  playCard(index, targetUid) {
    this.digBonusUsed = false;
    const check = this.canPlay(index);
    if (!check.ok) return check;
    const inst = this.piles.hand[index];
    const view = check.view;
    const actor = this.actor;
    actor.energy -= check.cost != null ? check.cost : view.cost;
    this.piles.hand.splice(index, 1);
    this.fx.push({ kind: 'card', card: view.name });
    this.logMsg(`使用「${view.name}」`);

    let target = null;
    if (view.target) {
      target = this.enemies.find((e) => e.uid === targetUid && e.alive);
      if (!target) target = this.aliveEnemies()[0];
    }
    this.lastChainHits = 0;
    this.applyEffects(view, target);
    // 奥特曼太强了：使用物理伤害卡时，得到 1 力量 1 能源
    if (this.passives.tooStrong && view.damageType === 'physical') {
      const cur = this.actor;
      if (cur) {
        this.addStatus(cur, 'strength', 1);
        this.addStatus(cur, 'energy', 1);
        this.logMsg('「奥特曼太强了」：力量 / 能源各 +1');
      }
    }
    if (this.phase === 'tiga' || this.phase === 'vehicle') this.resolveFollowup(view, target);
    if (inst.mode === 'tiga') {
      // 奥特曼形态的卡池循环使用：打出的卡回到专属弃牌堆，抽空后洗回
      if (view.exhaust) this.piles.exhaust.push(inst);
      else this.piles.tigaDiscard.push(inst);
    } else if (view.exhaust || view.type === 'power') this.piles.exhaust.push(inst);
    else this.piles.discard.push(inst);
    this.checkEnd();
    return { ok: true, view };
  }

  // 追击：卡牌满足条件时，立刻自动追加打出另一张卡（不消耗能量、不进牌堆）
  resolveFollowup(view, target) {
    const f = view.followup;
    if (!f || !f.card) return;
    const need = f.require || {};
    if (need.physique != null && (this.run.humanUp.physique || 0) < need.physique) return;
    if (need.hpBelowPct != null) {
      const me = this.actor;
      if (!me || !me.maxHp) return;
      if (me.hp * 100 >= me.maxHp * need.hpBelowPct) return;
    }
    if (need.form && (!this.tiga || this.tiga.form !== need.form)) return;
    if (need.status) {
      const me = this.actor;
      if (!me || !me.statuses || !me.statuses[need.status]) return;
    }
    if (need.speedAbove != null && !(this.actorSpeed() > need.speedAbove)) return;
    if (need.chainHitsAbove != null && !((this.lastChainHits || 0) > need.chainHitsAbove)) return;
    if (!this.db.cards.get(f.card)) return;
    const fv = cardView(this.db, { id: f.card });
    this.fx.push({ kind: 'followup', name: fv.name });
    this.logMsg(`追击「${fv.name}」`);
    this.applyEffects(fv, this.resolveTarget(target));
  }

  // 奥特曼当前速度（空中型 +1）
  actorSpeed() {
    if (!this.tiga) return 0;
    return this.tiga.speed + (this.tiga.form === 'sky' ? 1 : 0);
  }

  applyEffects(view, target) {
    for (const e of view.effects) {
      switch (e.type) {
        case 'damage': {
          const hits = e.times || 1;
          const bonus = e.bondBonus && this.hasAbility('hibiki') ? (this.run.bonds?.length || 0) : 0;
          for (let i = 0; i < hits; i++) {
            const t = this.resolveTarget(target);
            if (!t) break;
            if (this.phase === 'vehicle') {
              const chance = this.hitChance(i);
              if (this.rng.next() > chance) {
                this.fx.push({ kind: 'miss', target: t.uid, hit: i + 1, chance });
                continue;
              }
              let amount = e.amount + bonus;
              if (e.bonusVsStatus && t.statuses?.[e.bonusVsStatus]) {
                amount = Math.round(amount * (1 + (e.bonusPct || 25) / 100));
              }
              this.vehicleStrike(t, amount, view);
            } else {
              this.tigaAttack(t, e.amount + bonus, view.damageType);
            }
            if (this.checkEnd()) return;
          }
          break;
        }
        case 'damage_firepower': {
          const t = this.resolveTarget(target);
          if (!t) break;
          const amount = (e.base || 0) + (e.perLevel || 0) * (this.run.vehicleUp.firepower || 0);
          this.vehicleStrike(t, amount, view, { skipFirepower: true });
          if (this.checkEnd()) return;
          break;
        }
        case 'damage_speed': {
          const t = this.resolveTarget(target);
          if (!t) break;
          const lvl = this.run.speedLevel || 0;
          // incremental：按 1、3、6、10、15 递增（第 N 级累加 1+2+…+N）
          const bonus = e.incremental ? (lvl * (lvl + 1)) / 2 : (e.perLevel || 0) * lvl;
          this.vehicleStrike(t, (e.base || 0) + bonus, view, {});
          if (this.checkEnd()) return;
          break;
        }
        case 'separate':
          this.enterSeparated();
          break;
        case 'clear_block_self':
          this.v.block = 0;
          this.fx.push({ kind: 'assist', id: 'clear_block', text: '护盾清零' });
          this.logMsg('新麦克斯炮的后坐力清空了自身护盾');
          break;
        case 'damage_all': {
          const hits = e.times || 1;
          for (const t of this.aliveEnemies()) {
            for (let i = 0; i < hits; i++) {
              if (!t.alive) break;
              if (this.phase === 'vehicle') {
                const chance = this.hitChance(i);
                if (this.rng.next() > chance) {
                  this.fx.push({ kind: 'miss', target: t.uid, hit: i + 1, chance });
                  continue;
                }
                this.vehicleStrike(t, e.amount, view);
              } else {
                this.tigaAttack(t, e.amount, view.damageType);
              }
              if (this.checkEnd()) return;
            }
          }
          this.checkEnd();
          break;
        }
        case 'damage_random': {
          for (let i = 0; i < (e.times || 1); i++) {
            const alive = this.aliveEnemies();
            if (!alive.length) break;
            const t = this.rng.pick(alive);
            if (this.phase === 'vehicle') this.vehicleStrike(t, e.amount, view);
            else this.tigaAttack(t, e.amount, view.damageType);
            if (this.checkEnd()) return;
          }
          break;
        }
        case 'damage_pierce': {
          const t = this.resolveTarget(target);
          if (t) {
            const dmg = this.vehicleDamage(e.amount, t, view.damageType);
            const crit = Array.isArray(this._sources) && this._sources.includes('暴击');
            this.dealDamage(t, dmg, { attack: true, pierce: true, type: view.damageType || 'physical', crit });
            this.tryStega(t);
          }
          this.checkEnd();
          break;
        }
        case 'damage_bond': {
          const t = this.resolveTarget(target);
          if (!t) break;
          const bonds = this.run.bonds?.length || 0;
          const upgraded = this.run.bondAbilities?.length || 0;
          const bondBonus = bonds + (e.bondsDouble === false ? 0 : upgraded);
          const amount = e.base + bondBonus + (this.passives.human ? 5 : 0);
          if (e.bondsDouble !== false && upgraded > 0) {
            this.logMsg(`羁绊加成 +${bondBonus}（${bonds} 位羁绊，${upgraded} 位已晋升）`);
          }
          this.tigaAttack(t, amount, 'light');
          this.checkEnd();
          break;
        }
        case 'damage_turns': {
          const t = this.resolveTarget(target);
          if (!t) break;
          const used = Math.max(0, this.run.tigaTurns - this.tiga.turnsLeft) + (e.offset || 0);
          this.tigaAttack(t, e.base + used, view.damageType || 'light');
          this.checkEnd();
          break;
        }        case 'damage_physique': {
          const t = this.resolveTarget(target);
          if (!t) break;
          const amount = (e.base || 0) + (this.run.humanUp.physique || 0) * (e.scale || 1);
          this.tigaAttack(t, amount, view.damageType || 'physical');
          this.checkEnd();
          break;
        }
        case 'lose_turn': {
          if (!this.tiga) break;
          const n = e.amount || 1;
          this.tiga.turnsLeft = Math.max(0, this.tiga.turnsLeft - n);
          this.fx.push({ kind: 'turn', amount: -n });
          this.logMsg(`光的持续回合 -${n}（剩余 ${this.tiga.turnsLeft}）`);
          if (this.hasAbility('kariya')) {
            const punish = this.aliveEnemies()[0];
            if (punish) {
              this.fx.push({ kind: 'assist', id: 'kariya', name: '飞鸟换回的生命' });
              this.logMsg(`飞鸟换回的生命：对${punish.name}造成 20 点伤害`);
              this.dealDamage(punish, 20, { attack: true, type: 'physical', sources: ['飞鸟换回的生命'] });
              if (this.checkEnd()) return;
            }
          }
          if (this.tiga.turnsLeft <= 0) {
            const cleared = this.enemies.every((en) => !en.alive);
            if (cleared) {
              // 光熄灭的同时把对方打倒了 —— 先判胜
              if (this.phase !== 'won') {
                this.phase = 'won';
                this.logMsg('最后一刻击倒了敌人');
                this.fx.push({ kind: 'victory' });
              }
            } else if (this.phase !== 'won') {
              this.phase = 'lost';
              this.logMsg('能量耗尽，光熄灭了');
              this.fx.push({ kind: 'defeat', reason: 'time' });
            }
          }
          break;
        }
        case 'damage_chain': {
          const first = this.resolveTarget(target);
          if (!first) break;
          const baseChance = e.baseChance ?? 25;
          const speedScale = e.speedScale ?? 10;
          const decay = e.decay ?? 20;
          const speed = this.actorSpeed();
          let hits = 1;
          this.tigaAttack(first, e.amount, view.damageType || 'light');
          this.lastChainHits = hits;
          if (this.checkEnd()) return;
          let chance = Math.min(100, baseChance + speed * speedScale);
          let guard = 0;
          while (chance > 0 && guard++ < 10) {
            if (this.rng.next() * 100 >= chance) break;
            const t = this.resolveTarget(first);
            if (!t) break;
            this.logMsg(`${view.name}连发（${chance}%）`);
            this.tigaAttack(t, e.amount, view.damageType || 'light');
            hits++;
            this.lastChainHits = hits;
            if (this.checkEnd()) return;
            chance -= decay;
          }
          break;
        }
        case 'damage_speed_diff': {
          const t = this.resolveTarget(target);
          if (!t) break;
          const spd = this.tiga ? this.tiga.speed + (this.tiga.form === 'sky' ? 1 : 0) : 0;
          const diff = Math.max(0, spd - this.speedOf(t));
          this.tigaAttack(t, e.amount + diff * 5, view.damageType || 'physical');
          this.checkEnd();
          break;
        }
        case 'block':
          this.gainBlock(this.actor, e.amount);
          break;
        case 'draw':
          this.drawCards(e.amount);
          break;
        case 'energy':
          this.actor.energy += e.amount;
          this.fx.push({ kind: 'energy', target: this.actor.uid, amount: e.amount });
          break;
        case 'detonator': {
          this.detonator = true;
          this.logMsg('引爆器已装填：本回合每次攻击额外造成目标侵蚀层数的伤害');
          this.fx.push({ kind: 'assist', name: '引爆器', text: '本回合攻击附带侵蚀伤害' });
          break;
        }
        case 'cleanse':
          this.cleanseOne(this.actor);
          break;
        case 'cost_down': {
          const add = e.amount || 1;
          this.costDown = (this.costDown || 0) + add;
          this.logMsg(`本回合所有卡的消耗 -${add}`);
          this.fx.push({ kind: 'assist', name: '空仓战法', text: `本回合消耗 -${add}` });
          break;
        }
        case 'heal':
          this.heal(this.actor, e.amount);
          break;
        case 'heal_pct': {
          const n = Math.floor((this.actor.maxHp * (e.amount || 0)) / 100);
          if (n > 0) this.heal(this.actor, n);
          break;
        }
        case 'lose_hp':
          this.dealDamage(this.actor, e.amount, {});
          break;
        case 'fuel': {
          const before = this.fuel;
          this.fuel = Math.min(this.fuelMax, this.fuel + e.amount);
          this.fx.push({ kind: 'fuel', amount: this.fuel - before });
          break;
        }
        case 'status_self':
          this.addStatus(this.actor, e.status, e.amount);
          break;
        case 'status_enemy': {
          const t = this.resolveTarget(target);
          if (!t) break;
          // 机械：中麻痹的几率翻倍
          let chance = e.chance;
          if (chance != null && e.status === 'paralyze') {
            chance = Math.min(100, chance * (1 + this.tagValue(t, 'paralyzeChance') / 100));
          }
          if (chance != null && this.rng.next() * 100 >= chance) {
            this.fx.push({ kind: 'resist', target: t.uid, status: e.status });
            break;
          }
          this.addStatus(t, e.status, e.amount);
          break;
        }
        case 'poison_double': {
          const t = this.resolveTarget(target);
          if (!t) break;
          const stacks = t.statuses.poison || 0;
          if (stacks > 0) {
            this.addStatus(t, 'poison', stacks);
            this.logMsg(`侵蚀层数翻倍：${stacks} → ${stacks * 2}`);
          } else {
            this.logMsg(`${t.name}身上没有侵蚀，翻倍落空`);
          }
          break;
        }
        case 'status_all':
          for (const t of this.aliveEnemies()) this.addStatus(t, e.status, e.amount);
          break;
        case 'purge': {
          const t = this.resolveTarget(target);
          if (t) {
            for (const key of ['strength', 'dexterity', 'thorns']) delete t.statuses[key];
            this.fx.push({ kind: 'purge', target: t.uid });
          }
          break;
        }
        case 'switch_form':
          this.switchForm(e.form);
          break;
        case 'speed_temp':
          this.speedTemp += e.amount;
          this.fx.push({ kind: 'speed', amount: e.amount });
          break;
        default:
          break;
      }
    }
  }

  resolveTarget(target) {
    if (target && target.alive) return target;
    return this.aliveEnemies()[0] || null;
  }

  speedOf(e) {
    if (!e) return 0;
    const st = e.statuses || {};
    return Math.max(
      0,
      (e.spd || 0) + (st.haste || 0) - (st.imbalance ? 1 : 0) - (st.slow ? 1 : 0)
    );
  }

  bondSpeed() {
    return this.run.hasBond('nakajima') ? 1 : 0;
  }

  enemyCritChance(e) {
    return Math.max(0, (e.atk || 0) * (2 - 0.2 * (this.run.vehicleUp.armor || 0)));
  }

  hitChance(hitIndex) {
    const decay = Math.max(
      0,
      this.cfg.vehicle.accuracyDecay - (this.run.speedTotal + this.speedTemp + this.bondSpeed()) * this.cfg.vehicle.speedReduce
    ) / 100;
    return Math.max(0.05, 1 - decay * hitIndex);
  }

  // ---------- 机体协战 ----------

  get assist() {
    return this.mech.assist || null;
  }

  assistId() {
    return this.assist?.id || null;
  }

  // 装甲车协战：奇数回合夏洛克车屏障 +4 护盾；偶数回合德拉姆车光束炮 +3 伤害；羁绊 > 3 时两者同时生效。
  enterSeparated() {
    if (this.separated) return;
    this.separated = true;
    const swap = (arr) => {
      for (const c of arr || []) if (c.id === 'tornado') c.id = 'tornado_three';
    };
    swap(this.piles.hand);
    swap(this.piles.draw);
    swap(this.piles.discard);
    swap(this.piles.exhaust);
    this.fx.push({ kind: 'form', form: 'separated' });
    this.logMsg('三体战术：胜利神鹰号分离，龙卷雷鸣改为三机齐射');
    // 只想守护你：战机的形态切换同样算一次切换
    if (this.passives.onlyProtectYou) {
      this.gainBlock(this.v, 10);
      this.logMsg('「只想守护你」：分离形态展开，获得 10 点护盾');
    }
  }

  applyStartAssist() {
    // 康纳利07 现在是火力增伤，不再开局给护盾
  }

  applyTurnAssist() {
    if (this.phase !== 'vehicle') return;
    if (this.separated) {
      this.gainBlock(this.v, 3);
      const clean = (key) => {
        if (!this.v.statuses[key]) return;
        this.v.statuses[key] -= 1;
        if (this.v.statuses[key] <= 0) delete this.v.statuses[key];
        this.fx.push({ kind: 'cleanse', target: this.v.uid, status: key });
      };
      clean('vulnerable');
      clean('poison');
      this.fx.push({ kind: 'assist', id: 'separated', name: '三体战术', text: '分离形态护盾 +3、净化 1 层' });
      return;
    }
    const id = this.assistId();
    const odd = this.turn % 2 === 1;
    if (id === 'sereg') {
      this.gainBlock(this.v, 3);
      this.fx.push({ kind: 'assist', id: 'sereg', name: this.assist.name, text: '巡逻车护盾' });
      return;
    }
    if (id !== 'convoy') return;
    const both = this.run.bondCount() > 3;
    if (odd || both) {
      this.gainBlock(this.v, 4);
      this.fx.push({ kind: 'assist', id: 'convoy', name: this.assist.name, text: '夏洛克车屏障' });
    }
    if (!odd || both) {
      this.turnDamageBonus += 3;
      this.fx.push({ kind: 'assist', id: 'convoy', name: this.assist.name, text: '德拉姆车光束炮' });
    }
  }

  mg5Strike() {
    if (this.phase !== 'vehicle' || this.assistId() !== 'mg5') return false;
    if (this.fuel <= 0) return false;
    const alive = this.aliveEnemies();
    if (!alive.length) return false;
    const target = this.rng.pick(alive);
    this.fx.push({ kind: 'assist', id: 'mg5', name: this.assist.name, text: `MG5 炮击 ${this.fuel}` });
    this.logMsg(`MG5 协战：对${target.name}造成 ${this.fuel} 点伤害`);
    this.dealDamage(target, this.fuel, { attack: true, type: 'physical', sources: ['MG5'] });
    return true;
  }

  // 斯特加摩托车：羁绊数量 > 1 时，每次攻击 20% 追加一次 2 点伤害。
  tryStega(target) {
    if (this.assistId() !== 'stega') return;
    if (this.run.bondCount() <= 1) return;
    if (!target || target.alive === false) return;
    if (this.rng.next() * 100 >= 20) return;
    this.fx.push({ kind: 'assist', id: 'stega', name: this.assist.name });
    this.dealDamage(target, 2, { attack: true, type: 'physical', sources: ['斯特加'] });
  }

  // 皮帕坦克：敌方有角色带护盾时，本回合伤害 +4。
  pipaBonus() {
    if (this.assistId() !== 'pipa') return 0;
    if (!this.aliveEnemies().some((e) => (e.block || 0) > 0)) return 0;
    return 4;
  }

  // 海豚号：受到伤害时 20% 降低 5 点并获得 1 回合弹药充足；每回合最多触发一次。
  tryDolphinSave(target, loss) {
    if (this.assistId() !== 'dolphin') return 0;
    if (!target || !target.isVehicle || target.hp <= 0) return 0;
    if (this.assistUsed.dolphin) return 0;
    if (this.rng.next() * 100 >= 20) return 0;
    this.assistUsed.dolphin = true;
    this.addStatus(target, 'ammo', 1);
    this.fx.push({ kind: 'assist', id: 'dolphin', name: this.assist.name });
    this.logMsg('海豚号协战：伤害被压低 5 点，获得弹药充足');
    return 5;
  }

  vehicleStrike(target, base, view, opts = {}) {
    const dmg = this.vehicleDamage(base, target, view.damageType, opts);
    const crit = Array.isArray(this._sources) && this._sources.includes('暴击');
    this.dealDamage(target, dmg, { attack: true, type: view.damageType, crit });
    this.tryStega(target);
  }

  vehicleDamage(base, enemy, damageType, opts = {}) {
    const src = [];
    const firepowerScale = opts.skipFirepower ? 0 : (this.cfg.vehicle.firepowerScale / 100) * this.run.vehicleUp.firepower;
    let d = Math.floor(base * (1 + firepowerScale));
    if (this.run.vehicleUp.firepower > 0) src.push('火力');
    const typeKey = damageType === 'physical' ? 'strength' : damageType === 'light' ? 'energy' : damageType === 'firepower' ? 'firepower' : null;
    if (typeKey) {
      const st = this.v.statuses[typeKey] || 0;
      d += st;
      if (st) src.push({ strength: '力量', energy: '能源', firepower: '炮火' }[typeKey]);
    }
    if (this.turnDamageBonus) { d += this.turnDamageBonus; src.push('德拉姆车'); }
    const pipa = this.pipaBonus();
    if (pipa) { d += pipa; src.push('皮帕坦克'); }
    if (this.assistId() === 'connery' && damageType === 'firepower') { d += 2; src.push('康纳利07'); }
    if (enemy.tags.includes('超古代') && this.passives.ancientGene) { d += 2; src.push('超古代基因'); }
    if (damageType === 'light' && this.passives.light) { d += 3; src.push('既是光'); }
    if (this.passives.neverGiveUp && this.outmatched()) { d += this.run.bondCount(); src.push('根本赢不了'); }
    if (this.hasAbility('rena')) { const extra = Math.floor(this.run.speedTotal * 0.4); if (extra > 0) { d += extra; src.push('飞的更高'); } }
    if (this.hasAbility('nakajima')) {
      const sp = this.run.speedTotal + this.speedTemp + this.bondSpeed();
      if (sp > 5) { d += (sp - 5) * 3; src.push('出色的矛盾'); }
    }
    if (this.hasAbility('yazumi') && this.fuel <= 1) { d *= 2; src.push('我怎么可能不怕死呢'); }
    const pb = this.playerDamageBonus(this.v);
    if (pb.flat) {
      d += pb.flat;
      src.push(...pb.sources);
    }
    // 行星观测员：对宇宙词条的敌人 +2
    if (this.passives.planetObserver && enemy.tags?.includes('宇宙')) { d += 2; src.push('行星观测员'); }
    // 友谊的背后：火力每升 1 级，伤害 +1
    if (this.passives.friendship && this.run.vehicleUp.firepower > 0) {
      d += this.run.vehicleUp.firepower;
      src.push('友谊的背后');
    }
    // 神秘进化树：对植物词条的敌人 +2
    if (this.passives.evolutionTree && enemy.tags?.includes('植物')) { d += 2; src.push('神秘进化树'); }
    // 花·太阳·雨：场上敌人多于一个时 +2
    if (this.passives.flowers && this.aliveEnemies().length > 1) { d += 2; src.push('花·太阳·雨'); }
    // 超兽没有痛觉：对超兽词条的敌人 +2
    if (this.passives.noPain && enemy.tags?.includes('超兽')) { d += 2; src.push('超兽没有痛觉'); }
    // 奇迹之人：第七回合伤害翻倍
    if (this.passives.miracleMan && this.turn === 7) { d *= 2; src.push('奇迹之人'); }
    if (this.v.statuses.weak) d = Math.floor(d * 0.75);
    if (this.lightPiercesDefense(this.actor)) src.push('光明');
    else d = Math.max(1, Math.round(d * (1 - Math.min(0.6, (enemy.def || 0) * 0.06))));
    if (enemy.statuses.vulnerable) d = Math.floor(d * 1.5);
    // 机体阶段同样吃暴击率：人间体被动（比如飞鸟的锐利）与「锐视」在这里都生效
    const crit = this.rng.next() * 100 < this.critChanceOf(this.v);
    if (crit) { d *= 2; src.push('暴击'); }
    this._sources = src;
    return d;
  }

  tigaAttack(enemy, base, damageType) {
    const src = [];
    let d = base;
    if (damageType === 'light' && this.passives.light) { d += 3; src.push('既是光'); }
    if (this.tiga.form === 'multi' && damageType === 'light') { d += 1; src.push('复合型'); }
    if (this.tiga.form === 'power' && damageType === 'physical') { d += 1; src.push('力量型'); }
    if (enemy.tags.includes('超古代') && this.passives.ancientGene) { d += 2; src.push('超古代基因'); }
    if (this.passives.neverGiveUp && this.outmatched()) { d += this.run.bondCount(); src.push('根本赢不了'); }
    // 羁绊能力对光之巨人一样生效，速度按当前形态算
    const tgSpeed = (this.tiga.speed || 0) + (this.tiga.form === 'sky' ? 1 : 0);
    if (this.hasAbility('rena')) {
      const extra = Math.floor(tgSpeed * 0.4);
      if (extra > 0) { d += extra; src.push('飞的更高'); }
    }
    if (this.hasAbility('nakajima') && tgSpeed > 5) { d += (tgSpeed - 5) * 3; src.push('出色的矛盾'); }
    const typeKey = damageType === 'physical' ? 'strength' : damageType === 'light' ? 'energy' : damageType === 'firepower' ? 'firepower' : null;
    if (typeKey) {
      const st = this.tiga.statuses[typeKey] || 0;
      d += st;
      if (st) src.push({ strength: '力量', energy: '能源', firepower: '炮火' }[typeKey]);
    }
    if (this.hasAbility('yazumi') && this.tiga.turnsLeft <= 1) { d *= 2; src.push('我怎么可能不怕死呢'); }
    const pb = this.playerDamageBonus(this.tiga);
    if (pb.flat) {
      d += pb.flat;
      src.push(...pb.sources);
    }
    // 行星观测员 / 奇迹之人
    if (this.passives.planetObserver && enemy.tags?.includes('宇宙')) { d += 2; src.push('行星观测员'); }
    if (this.passives.friendship && this.run.vehicleUp.firepower > 0) {
      d += this.run.vehicleUp.firepower;
      src.push('友谊的背后');
    }
    if (this.passives.evolutionTree && enemy.tags?.includes('植物')) { d += 2; src.push('神秘进化树'); }
    if (this.passives.flowers && this.aliveEnemies().length > 1) { d += 2; src.push('花·太阳·雨'); }
    if (this.passives.noPain && enemy.tags?.includes('超兽')) { d += 2; src.push('超兽没有痛觉'); }
    if (this.passives.miracleMan && this.turn === 7) { d *= 2; src.push('奇迹之人'); }
    if (this.tiga.statuses.weak) d = Math.floor(d * 0.75);
    if (this.lightPiercesDefense(this.actor)) src.push('光明');
    else d = Math.max(1, Math.round(d * (1 - Math.min(0.6, (enemy.def || 0) * 0.06))));
    if (enemy.statuses.vulnerable) d = Math.floor(d * 1.5);
    const crit = this.rng.next() * 100 < this.critChanceOf(this.tiga);
    if (crit) { d *= 2; src.push('暴击'); }
    this._sources = src;
    this.dealDamage(enemy, d, { attack: true, type: damageType, crit, sources: src });
  }

  // 自定义主角的加伤：光之战士 +3；英雄是必要的按缺失耐久每 10% +1
  playerDamageBonus(actor = this.actor) {
    const out = { flat: 0, sources: [] };
    if (this.passives.lightWarrior) {
      out.flat += 2;
      out.sources.push('光之战士');
    }
    if (this.passives.heroNeeded && actor && actor.maxHp) {
      const missing = 1 - Math.max(0, actor.hp) / actor.maxHp;
      const steps = Math.floor(missing * 10 + 1e-9);
      if (steps > 0) {
        out.flat += steps;
        out.sources.push('英雄是必要的');
      }
    }
    return out;
  }

  // 暴击率：基础值 + 每层「锐视」5%（机体阶段拿到的锐视会带进迪迦形态）
  critChanceOf(actor = this.actor) {
    let sight = actor?.statuses?.keen_sight || 0;
    if (actor && actor !== this.v) sight += this.v?.statuses?.keen_sight || 0;
    return this.run.critChance + sight * 5;
  }

  // 根本赢不了：自身当前耐久低于对方时，攻击力提升
  outmatched() {
    const me = this.actor;
    if (!me || !me.alive) return false;
    const total = this.aliveEnemies().reduce((sum, e) => sum + Math.max(0, e.hp), 0);
    return total > 0 && me.hp < total;
  }

  // 有效羁绊数：解锁了能力的羁绊视为 2 人
  effectiveBonds() {
    return (this.run.bonds?.length || 0) + (this.run.bondAbilities?.length || 0);
  }

  hasAbility(id) {
    return (this.run.bondAbilities || []).includes(id);
  }

  // 光明：机体 / 人类 / 奥特曼 / 光系怪兽 攻击无视防御；其他角色无法获得力量
  isLightAttuned(actor) {
    return !!(actor && (actor.isVehicle || actor.isTiga || actor.isHuman || (actor.tags || []).includes('光')));
  }

  applyLight(target) {
    if (!target || target.alive === false) return;
    this.addStatus(target, this.isLightAttuned(target) ? 'light' : 'radiance', 1);
  }

  lightPiercesDefense(actor) {
    return !!(actor && actor.statuses?.light && this.isLightAttuned(actor));
  }

  // 每一个人都能靠自己的力量变成光：回合开始按（体格+操纵+瞄准）×4% 触发
  rollBecomeLight() {
    if (!this.passives.becomeLight) return;
    const up = this.run.humanUp;
    const chance = (up.physique + up.control + up.aim) * 4;
    if (chance <= 0) return;
    if (this.rng.next() * 100 >= chance) return;
    this.fx.push({ kind: 'passive', name: '变成光' });
    this.logMsg(`每一个人都能靠自己的力量变成光！（${chance}%）`);
    this.applyLight(this.actor);
    for (const e of this.aliveEnemies()) this.applyLight(e);
  }

  // 羁绊的回合开始效果（薛定谔的山中、奥特曼的第六个弟弟）
  applyTurnBonds() {
    const actor = this.actor;
    if (!actor) return;
    if (this.run.hasBond('yamamoto') && this.hasAbility('yamamoto')) {
      if (this.rng.next() * 100 < 55) {
        this.gainBlock(actor, 5);
        this.fx.push({ kind: 'assist', id: 'yamamoto', name: '我替你去', text: '护盾 +5' });
        this.logMsg('薛定谔的山中：「我替你去！」护盾 +5');
      } else {
        this.addStatus(actor, 'weak', 1);
        this.fx.push({ kind: 'assist', id: 'yamamoto', name: '你是否清醒', text: '干扰 1' });
        this.logMsg('薛定谔的山中：「你是否清醒？」自身干扰 1 回合');
      }
    }
    if (this.run.hasBond('umezu') && this.hasAbility('umezu') && this.turn === 6) {
      this.drawCards(3);
      this.fx.push({ kind: 'assist', id: 'umezu', name: '奥特曼的第六个弟弟', text: '抽 3 张' });
      this.logMsg('「奥特曼的第六个弟弟」：第六回合额外抽 3 张卡');
    }
  }

  applyEndTurnBonds() {
    const actor = this.actor;
    if (this.run.hasBond('yumimura') && !this.attackedThisTurn) {
      const bonus = Math.floor(this.blockGainedThisTurn * 0.3);
      if (bonus > 0) {
        actor.block += bonus;
        this.fx.push({ kind: 'assist', id: 'yumimura', name: '守护之曲', text: `护盾 +${bonus}` });
        this.logMsg(`守护之曲：本回合获得的护盾 +30%（+${bonus}）`);
      }
    }
    if (this.run.hasBond('kouda') && !this.defendedThisTurn) {
      const key = this.rng.pick(['strength', 'energy', 'firepower']);
      this.addStatus(actor, key, 1);
      const label = { strength: '力量', energy: '能源', firepower: '炮火' }[key];
      this.logMsg(`滑翔机突进：本回合没有防御，随机获得 1 层${label}`);
    }
    if (this.hasAbility('yumimura') && !this.attackedThisTurn) {
      this.fx.push({ kind: 'assist', id: 'yumimura', name: '勇敢之人的手' });
      this.cleanseOne(actor);
    }
    if (this.hasAbility('kouda') && !this.defendedThisTurn) {
      this.gainBlock(actor, 2);
      this.fx.push({ kind: 'assist', id: 'kouda', name: '成为左右手的人', text: '护盾 +2' });
      this.logMsg('成为左右手的人：本回合没有防御，获得 2 点护盾');
    }
  }

  triggerAttackedTags(target, attacker) {
    for (const f of this.tagEffects(target)) {
      if (f.type !== 'on_attacked') continue;
      if (this.rng.next() * 100 >= (f.chance || 0)) continue;
      if (f.selfStatus) this.addStatus(target, f.selfStatus, f.selfAmount || 1);
      if (f.attackerStatus) this.addStatus(attacker, f.attackerStatus, f.attackerAmount || 1);
      this.fx.push({ kind: 'tag', target: target.uid, tag: '黑暗的支配者' });
      this.logMsg(`${target.name} 发动「黑暗的支配者」：能量吸收，${attacker.name} 获得 ${f.attackerAmount || 0} 点侵蚀`);
    }
  }

  // 绝不会逃避：机体或奥特曼耐久归零的当回合不立即判负，等这一回合的行动全部结束
  tryLastStand(target) {
    if (!this.passives.neverFlee) return false;
    if (target !== this.v && target !== this.tiga) return false;
    if (this.lastStand) return true;
    this.lastStand = true;
    this.lastStandActor = target;
    target.hp = 0;
    this.logMsg(`「绝不会逃避」——${target.name}撑住了最后一口气，这一回合还没结束`);
    this.fx.push({ kind: 'save', target: target.uid });
    return true;
  }

  // 机体耐久归零：默认还有一次变身机会；第四幕的遭遇不给这个机会。
  vehicleDown() {
    if (this.noTransformOnCrash) {
      this.phase = 'lost';
      this.crashNoTransform = true;
      this.fx.push({ kind: 'defeat', reason: 'crash' });
      // 两条剧本的缘由不同：迪迦线是神光棒成灰，戴拿线是权藤参谋的最后一点光
      const why = this.run.act?.noTransformText || '这一次，光没有回应。';
      this.logMsg(`${this.mech.name}坠毁了……${why}`);
      return;
    }
    this.pendingTransform = true;
    if (!this.isFinal) {
      this.forcedTransform = true;
      this.logMsg(`${this.mech.name}被击落！${this.run.name}举起了${this.run.deviceName}——`);
    } else {
      this.logMsg(`${this.mech.name}坠毁了……`);
    }
  }

  // 攻击型词条（迪莫杰厄的「魔超兽」）：命中时按条件追加状态。
  triggerAttackTags(target, attacker) {
    for (const f of this.tagEffects(attacker)) {
      if (f.type !== 'on_attack') continue;
      if (f.requireNoStatus && target.statuses?.[f.requireNoStatus]) continue;
      if (this.rng.next() * 100 >= (f.chance || 0)) continue;
      this.addStatus(target, f.status, f.amount || 1);
      const tagName = (attacker.tags || []).find((t) => (this.cfg.tags?.[t]?.effects || []).includes(f)) || '词条';
      const statusName = this.cfg.statuses?.[f.status]?.name || f.status;
      this.fx.push({ kind: 'assist', name: `${attacker.name} · ${tagName}`, text: `${target.name} ${statusName}` });
      this.logMsg(`${attacker.name} 的「${tagName}」发动：${target.name} 陷入${statusName}`);
    }
  }

  dealDamage(target, amount, opts = {}) {
    if (!target || target.alive === false || amount <= 0) return 0;
    let dmg = amount;
    if (opts.crit && this.run.hasBond('hibiki')) dmg += 5;
    const isPlayerTarget = target === this.v || target === this.tiga;
    const attacker = opts.attacker || (isPlayerTarget ? null : this.actor);
    if (opts.attack && attacker && (attacker === this.v || attacker === this.tiga)) this.attackedThisTurn = true;
    const sources = opts.sources || (isPlayerTarget ? [] : this._sources || []);
    // 引爆器：本回合玩家每次攻击，额外造成目标身上「侵蚀」层数的伤害
    if (opts.attack && this.detonator && !opts.assistBonus && !isPlayerTarget) {
      const stacks = target.statuses?.poison || 0;
      if (stacks > 0) {
        dmg += stacks;
        if (Array.isArray(sources)) sources.push('引爆器');
      }
    }
    if (opts.attack && isPlayerTarget && this.passives.ancientGene && opts.attacker?.tags?.includes('超古代')) {
      // 超古代基因：受到超古代怪兽的伤害 -2（机体与奥特曼都生效）
      dmg = Math.max(1, dmg - 2);
    }
    // 机械：受到的所有攻击伤害 -2
    if (opts.attack && !isPlayerTarget) {
      const dr = this.tagValue(target, 'dr');
      if (dr > 0) dmg = Math.max(1, dmg - dr);
    }
    // 行星观测员：来自「宇宙」词条敌人的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.planetObserver && opts.attacker?.tags?.includes('宇宙')) {
      dmg = Math.max(1, dmg - 2);
    }
    // 第七号队员：六个羁绊齐了，受到的所有伤害 -7
    if (opts.attack && isPlayerTarget && this.passives.seventhMember && (this.run.bonds?.length || 0) >= 6) {
      dmg = Math.max(1, dmg - 7);
    }
    // 神秘进化树：受到「植物」词条敌人的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.evolutionTree && opts.attacker?.tags?.includes('植物')) {
      dmg = Math.max(1, dmg - 2);
    }
    // 花·太阳·雨：场上敌人多于一个时受到的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.flowers && this.aliveEnemies().length > 1) {
      dmg = Math.max(1, dmg - 2);
    }
    // 超兽没有痛觉：受到超兽词条敌人的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.noPain && opts.attacker?.tags?.includes('超兽')) {
      dmg = Math.max(1, dmg - 2);
    }
    // 即使经过了几亿年漫长时光：受到的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.afterEons) {
      dmg = Math.max(1, dmg - 2);
    }
    if (opts.attack && (target === this.tiga || target === this.v) && this.passives.neverGiveUp) {
      // 根本赢不了：自身受到伤害降低 floor(有效羁绊数 / 2)，机体与奥特曼都吃
      const cut = Math.floor(this.effectiveBonds() / 2);
      if (cut > 0) dmg = Math.max(1, dmg - cut);
    }
    if (opts.attack && this.hasAbility('horii') && attacker && attacker.isPlayer === false) {
      if (target === this.v) dmg = Math.max(1, dmg - 2);
      else if (target === this.tiga) dmg = Math.max(1, dmg - 5);
    }
    const hadBlock = (target.block || 0) > 0;
    const canBlock = !opts.pierce && !opts.bond;
    let blocked = canBlock ? Math.min(target.block, dmg) : 0;
    // 海豚号协战：致命一击被压低的 5 点
    const saved = opts.attack ? this.tryDolphinSave(target, dmg - blocked) : 0;
    if (saved > 0) {
      dmg = Math.max(1, dmg - saved);
      blocked = canBlock ? Math.min(target.block, dmg) : 0;
    }
    if (canBlock) target.block -= blocked;
    const brokeShield = canBlock && hadBlock && blocked > 0 && target.block <= 0;
    const loss = dmg - blocked;
    target.hp -= loss;
    if (
      brokeShield &&
      target.hp > 0 &&
      this.assistId() === 'pipa' &&
      opts.attack &&
      (attacker === this.v || attacker === this.tiga)
    ) {
      this.fx.push({ kind: 'assist', id: 'pipa', name: this.assist.name, text: '击破护盾' });
      this.logMsg(`皮帕坦克协战：击破${target.name}的护盾，追加 10 点伤害`);
      this.dealDamage(target, 10, { attack: true, pierce: true, type: 'physical', sources: ['皮帕坦克'] });
    }
    // 再见了奥特曼：击破敌方护盾时，得到 3 力量 3 能源 3 火力
    if (
      brokeShield &&
      opts.attack &&
      !isPlayerTarget &&
      this.passives.goodbyeUltra &&
      attacker &&
      (attacker === this.v || attacker === this.tiga)
    ) {
      this.addStatus(attacker, 'strength', 3);
      this.addStatus(attacker, 'energy', 3);
      this.addStatus(attacker, 'firepower', 3);
      this.fx.push({ kind: 'assist', name: '再见了奥特曼', text: '击破护盾' });
      this.logMsg('「再见了奥特曼」：击破护盾，力量 / 能源 / 火力各 +3');
    }
    if (
      opts.attack &&
      !opts.assistBonus &&
      target.hp > 0 &&
      (target.block || 0) > 0 &&
      this.assistId() === 'dig' &&
      !this.separated &&
      (attacker === this.v || attacker === this.tiga)
    ) {
      this.digBonusUsed = true;
      this.fx.push({ kind: 'assist', id: 'dig', name: this.assist.name, text: '护盾未破' });
      this.logMsg(`胜利掘进机协战：${target.name}的护盾未被击破，追加 5 点伤害`);
      this.dealDamage(target, 5, { attack: true, pierce: true, type: 'physical', sources: ['胜利掘进机'], assistBonus: true });
    }
    if (opts.attack && !opts.assistBonus && target.hp > 0 && attacker) this.triggerAttackedTags(target, attacker);
    if (opts.attack && !opts.assistBonus && target.hp > 0 && isPlayerTarget && attacker && attacker.isPlayer === false) {
      this.triggerAttackTags(target, attacker);
    }
    this.fx.push({
      kind: 'damage',
      target: target.uid,
      amount: loss,
      blocked,
      crit: !!opts.crit,
      type: opts.type || 'physical',
      sources,
    });
    // 银河联邦的戒指：每次攻击 20% 让对方装甲破碎 1 回合
    if (
      opts.attack &&
      !isPlayerTarget &&
      target.hp > 0 &&
      this.passives.galacticRing &&
      attacker &&
      (attacker === this.v || attacker === this.tiga) &&
      this.rng.next() * 100 < 20
    ) {
      this.addStatus(target, 'vulnerable', 1);
      this.fx.push({ kind: 'assist', name: '银河联邦的戒指', text: '装甲破碎' });
      this.logMsg(`「银河联邦的戒指」：${target.name} 装甲破碎 1 回合`);
    }
    if (loss > 0 && opts.attacker && opts.attacker.statuses?.lifesteal) {
      const drain = Math.max(1, Math.ceil(loss * 0.3));
      this.heal(opts.attacker, drain);
      this.fx.push({ kind: 'heal', target: opts.attacker.uid, amount: drain });
    }
    if (loss > 0 && this.hasAbility('shinjoh') && isPlayerTarget) {
      if (this.rng.next() * 100 < 30) this.cleanseOne(target);
    }
    if (loss > 0 && this.hasAbility('munakata') && attacker && (attacker === this.v || attacker === this.tiga)) {
      if (this.rng.next() * 100 < 30) this.applyLight(attacker);
    }
    // 绝不会逃避：耐久归零先挂起，回合结束还没赢才判负
    if (target.hp <= 0) {
      const overkill = Math.max(0, -target.hp);
      target.hp = 0;
      if (this.tryLastStand(target)) return loss;
      if (target.isVehicle) {
        if (this.phase === 'vehicle') {
          this.vehicleDown();
        } else {
          this.phase = 'lost';
          this.fx.push({ kind: 'defeat', reason: 'crash' });
        }
      } else if (target === this.tiga) {
        this.phase = 'lost';
        this.fx.push({ kind: 'defeat', reason: 'tiga' });
      } else {
        target.alive = false;
        this.fx.push({ kind: 'death', target: target.uid });
        // 背负败者的怨念：溢出的伤害翻倍砸向剩下的敌人
        if (this.passives.grudge && overkill > 0 && !opts.grudgeChain) {
          const rest = this.aliveEnemies();
          if (rest.length) {
            const splash = overkill * 2;
            this.fx.push({ kind: 'assist', name: '背负败者的怨念', text: `溢出 ${splash}` });
            this.logMsg(`「背负败者的怨念」：溢出的 ${overkill} 点翻倍，砸向剩下的敌人`);
            for (const other of rest) {
              this.dealDamage(other, splash, {
                attack: true,
                pierce: true,
                grudgeChain: true,
                type: 'physical',
                sources: ['背负败者的怨念'],
              });
            }
          }
        }
        this.checkEnd();
      }
    } else if (opts.attack && target.statuses && target.statuses.thorns) {
      const a = opts.attacker;
      if (a && a.alive) this.dealDamage(a, target.statuses.thorns, {});
    }
    // 恰如你我：被暴击时，按该次伤害的 25% 获得护盾（护盾留到后面的攻击）
    if (opts.attack && isPlayerTarget && opts.crit && this.passives.justLikeYou && target.hp > 0) {
      const shield = Math.floor(dmg * 0.25);
      if (shield > 0) {
        this.gainBlock(target, shield);
        this.fx.push({ kind: 'assist', name: '恰如你我', text: `护盾 +${shield}` });
        this.logMsg(`「恰如你我」：硬吃这一记暴击，获得 ${shield} 点护盾`);
      }
    }
    return loss;
  }

  heal(target, amount) {
    if (!target || amount <= 0) return;
    const before = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + amount);
    const gained = target.hp - before;
    if (gained > 0) this.fx.push({ kind: 'heal', target: target.uid, amount: gained });
  }

  gainBlock(target, amount) {
    if (!target || amount <= 0) return;
    let add = amount + (target.statuses.dexterity || 0);
    if (target.isVehicle) add = Math.floor(amount * (1 + (this.cfg.vehicle.armorScale / 100) * this.run.armorLevel)) + (target.statuses.dexterity || 0);
    if ((target === this.v || target === this.tiga) && this.hasAbility('iruma')) add = Math.round(add * 1.5);
    // 我就是我：每有 1 位羁绊，获得护盾时 +1；完成进阶的羁绊额外 +1
    if ((target === this.v || target === this.tiga) && this.passives.iAmMe) {
      add += (this.run.bonds?.length || 0) + (this.run.bondAbilities?.length || 0);
    }
    if (target !== this.v && target !== this.tiga && target.tags?.includes('超古代')) add += 1;
    target.block += add;
    if (target === this.v || target === this.tiga) {
      this.defendedThisTurn = true;
      this.blockGainedThisTurn += add;
    }
    this.fx.push({ kind: 'block', target: target.uid, amount: add });
  }

  cleanseOne(target) {
    const keys = ['poison', 'weak', 'vulnerable', 'imbalance', 'freeze', 'paralyze', 'petrify'];
    const key = keys.find((k) => target.statuses[k]);
    if (!key) return;
    delete target.statuses[key];
    this.fx.push({ kind: 'cleanse', target: target.uid, status: key });
    this.logMsg(`解除 ${this.cfg.statuses[key]?.name || key}`);
  }

  addStatus(target, key, amount, opts = {}) {
    if (!target || !key || !amount) return;
    // 神秘进化树：不会受到侵蚀影响
    if (
      key === 'poison' &&
      this.passives.evolutionTree &&
      (target === this.v || target === this.tiga) &&
      (amount || 0) > 0
    ) {
      this.fx.push({ kind: 'status_block', target: target.uid, status: key });
      this.logMsg(`${target.name} 不惧侵蚀`);
      return;
    }
    if (key === 'strength' && target.statuses?.radiance) {
      this.fx.push({ kind: 'status_block', target: target.uid, status: key });
      this.logMsg(`${target.name} 被光芒笼罩，无法获得力量`);
      return;
    }
    // 北斗星司 & 南夕子的羁绊会在玩家侧被上状态时回应
    if ((target === this.v || target === this.tiga) && (amount || 0) > 0) {
      // 再见月之妹：被施加干扰时得到 6 力量 3 能源
      if (key === 'weak' && this.passives.moonSister) {
        this.addStatus(target, 'strength', 6);
        this.addStatus(target, 'energy', 3);
        this.logMsg('「再见月之妹」：被干扰激怒，力量 +6、能源 +3');
      }
      // 决死的挑战：被侵蚀 / 石化时恢复 10% 耐久
      if ((key === 'poison' || key === 'petrify') && this.hasAbility('ryu')) {
        const heal = Math.max(1, Math.floor((target.maxHp || 0) * 0.1));
        this.heal(target, heal);
        this.fx.push({ kind: 'heal', target: target.uid, amount: heal });
        this.logMsg(`「决死的挑战」：恢复 ${heal} 点耐久`);
      }
      // 看见奥特之星：受到不良状态影响时附加 1 回合光明
      const debuffs = ['poison', 'weak', 'vulnerable', 'imbalance', 'freeze', 'paralyze', 'petrify', 'weathering', 'slow'];
      if (debuffs.includes(key) && this.run.hasBond('umezu')) {
        this.addStatus(target, 'light', 1);
        this.logMsg('「看见奥特之星」：不良状态反而点起了光明');
      }
    }
    target.statuses[key] = (target.statuses[key] || 0) + amount;
    if (target.statuses[key] <= 0) delete target.statuses[key];
    // 自己在自己回合拿到的增益，当回合不衰减，留到下一次轮到它
    if (opts.fresh) {
      if (!target.freshStatuses) target.freshStatuses = new Set();
      target.freshStatuses.add(key);
    }
    this.fx.push({ kind: 'status', target: target.uid, status: key, amount });
  }

  decayStatuses(target) {
    for (const key of ['strength', 'energy', 'firepower', 'vulnerable', 'weak', 'imbalance', 'light', 'radiance', 'slow', 'ammo', 'lifesteal', 'weathering', 'keen_sight', 'haste', 'thorns']) {
      if (target.freshStatuses && target.freshStatuses.has(key)) continue;
      if (
        (target === this.v || target === this.tiga) &&
        this.hasAbility('midorikawa') &&
        ['strength', 'energy', 'firepower'].includes(key)
      ) {
        continue;
      }
      // 谢谢你赛文：自己的锐视层数不会下降
      if (key === 'keen_sight' && this.passives.thankYouSeven && (target === this.v || target === this.tiga)) {
        continue;
      }
      if (target.statuses[key]) {
        target.statuses[key] -= 1;
        if (target.statuses[key] <= 0) delete target.statuses[key];
      }
    }
    if (target.freshStatuses) target.freshStatuses.clear();
  }

  tickPoison(target) {
    // 神秘进化树：侵蚀不生效
    if (this.passives.evolutionTree && (target === this.v || target === this.tiga)) return;
    const p = target.statuses.poison;
    if (!p) return;
    // 风化：侵蚀造成的伤害翻倍
    const weathered = !!target.statuses.weathering;
    const dmg = weathered ? p * 2 : p;
    this.logMsg(`${target.name} 受到 ${dmg} 点侵蚀${weathered ? '（风化翻倍）' : ''}`);
    target.hp -= dmg;
    this.fx.push({ kind: 'damage', target: target.uid, amount: dmg, blocked: 0 });
    target.statuses.poison = p - 1;
    if (target.statuses.poison <= 0) delete target.statuses.poison;
    if (target.hp <= 0) {
      target.hp = 0;
      if (this.tryLastStand(target)) return;
      if (target.isVehicle) {
        if (this.phase === 'vehicle') {
          this.vehicleDown();
        } else {
          this.phase = 'lost';
          this.fx.push({ kind: 'defeat', reason: 'crash' });
        }
      } else {
        target.alive = false;
        this.fx.push({ kind: 'death', target: target.uid });
        this.checkEnd();
      }
    }
  }

  drawCards(n) {
    for (let i = 0; i < n; i++) {
      if (this.piles.hand.length >= this.cfg.vehicle.handLimit) break;
      if (!this.piles.draw.length) {
        if (!this.piles.discard.length) break;
        this.piles.draw = this.rng.shuffle(this.piles.discard);
        this.piles.discard = [];
        this.fx.push({ kind: 'reshuffle' });
        this.logMsg('弃牌堆洗回抽牌堆');
      }
      const c = this.piles.draw.pop();
      this.piles.hand.push(c);
      this.fx.push({ kind: 'draw', card: c.id });
    }
  }

  // ---------- 迪迦 ----------

  transform() {
    this.phase = 'tiga';
    this.refueling = false;
    this.pendingTransform = false;
    const maxHp = this.run.tigaMaxHp;
    this.tiga = {
      uid: 'tiga',
      name: this.run.tigaName,
      isTiga: true,
      hp: maxHp,
      maxHp,
      block: 0,
      energy: 0,
      energyMax: this.cfg.tiga.energy,
      statuses: {},
      turnsLeft: this.run.tigaTurns,
      form: 'multi',
      speed: 3,
      alive: true,
    };
    // 锐视是侦查得来的情报，变身之后依然有效
    if (this.v?.statuses?.keen_sight) {
      this.tiga.statuses.keen_sight = this.v.statuses.keen_sight;
      delete this.v.statuses.keen_sight;
    }
    this.turn = 0;
    this.fx.push({
      kind: 'transform',
      hp: maxHp,
      turns: this.run.tigaTurns,
      crit: this.critChanceOf(this.tiga),
      forced: this.forcedTransform,
    });
    this.logMsg(
      this.forcedTransform
        ? `${this.mech.name}的残骸坠向海面。${this.run.name}举起${this.run.deviceName}——${this.run.tigaName}，登场！`
        : `${this.run.name}举起了${this.run.deviceName}——${this.run.tigaName}，登场！`
    );
    this.beginPlayerTurn(true);
  }

  switchForm(form) {
    if (!this.tiga || !this.cfg.tiga.decks[form]) return;
    this.tiga.form = form;
    this.fx.push({ kind: 'form', form });
    this.logMsg(`${this.run.tigaName}切换为${FORM_NAME[form] || form}`);
    // 只想守护你：切换形态时获得 10 护盾
    if (this.passives.onlyProtectYou) this.gainBlock(this.tiga, 10);
    for (const c of this.piles.hand) {
      if (c.mode === 'tiga') this.piles.tigaDiscard.push(c);
      else this.piles.discard.push(c);
    }
    this.piles.hand = [];
    this.resetTigaPiles(form);
    this.drawTigaHand();
  }

  resetTigaPiles(form) {
    this.tigaUid = this.tigaUid || 0;
    const ids = this.cfg.tiga.decks[form] || [];
    this.piles.tigaDraw = this.rng.shuffle(ids.map((id) => ({ uid: `tg${++this.tigaUid}`, id, mode: 'tiga' })));
    this.piles.tigaDiscard = [];
  }

  drawTigaHand() {
    if (!this.piles.tigaDraw) this.resetTigaPiles(this.tiga.form);
    for (const c of this.piles.hand) if (c.mode === 'tiga') this.piles.tigaDiscard.push(c);
    this.piles.hand = [];
    const size =
      (this.cfg.tiga.handSize || 4) +
      (this.passives.morningStar && this.tiga.hp / this.tiga.maxHp < 0.5 ? 2 : 0);
    for (let i = 0; i < size; i++) {
      if (!this.piles.tigaDraw.length) {
        this.piles.tigaDraw = this.rng.shuffle(this.piles.tigaDiscard);
        this.piles.tigaDiscard = [];
      }
      const c = this.piles.tigaDraw.pop();
      if (!c) break;
      this.piles.hand.push(c);
    }
    this.fx.push({ kind: 'redraw' });
  }

  // ---------- 敌人 ----------

  aliveEnemies() {
    return this.enemies.filter((e) => e.alive);
  }

  rollIntent(e) {
    const t = this.db.enemies.get(e.tid);
    const pct = (e.hp / e.maxHp) * 100;
    const moves = t.moves || [];
    const candidates = moves.filter((m) => {
      if (m.minHpPct != null && pct < m.minHpPct) return false;
      if (m.maxHpPct != null && pct > m.maxHpPct) return false;
      if (m.maxUses != null && (e.uses[m.id] || 0) >= m.maxUses) return false;
      if (m.cooldown && e.lastUse[m.id] != null && e.turnCount - e.lastUse[m.id] < m.cooldown) return false;
      return true;
    });
    const base = candidates.length ? candidates : moves;
    let left = e.actions || 1;
    const plans = [];
    let guard = 0;
    while (left > 0 && guard++ < 6) {
      let pool = base.filter((m) => (m.cost || 1) <= left);
      if (!pool.length) break;
      if (plans.length && plans[plans.length - 1].damage) {
        const utility = pool.filter((m) => !m.damage);
        if (utility.length) pool = utility;
      }
      const m = this.rng.weighted(pool, (x) => x.weight || 1) || pool[0];
      plans.push(m);
      left -= m.cost || 1;
    }
    e.plans = plans;
    e.move = plans[0] || null;
  }

  enemyPhase() {
    for (const e of this.aliveEnemies()) {
      if (this.phase !== 'vehicle' && this.phase !== 'tiga') break;
      if (this.pendingTransform) break;
      if (e.statuses.freeze || e.statuses.paralyze) {
        const key = e.statuses.freeze ? 'freeze' : 'paralyze';
        e.statuses[key] -= 1;
        if (e.statuses[key] <= 0) delete e.statuses[key];
        this.fx.push({ kind: 'skip', target: e.uid, status: key });
        this.logMsg(`${e.name} ${key === 'freeze' ? '被冻结' : '麻痹'}，无法行动`);
        continue;
      }
      e.block = 0;
      // 斯菲亚召唤：到点先跳过这一回合的行动，改去召唤一只合成兽
      const summonInfo = this.summonInfo(e);
      if (summonInfo) {
        e.summonTick = (e.summonTick || 0) + 1;
        if (e.summonTick >= (summonInfo.interval || 4)) {
          e.summonTick = 0;
          if (this.summonMinion(e, '跳过了行动，')) {
            if (this.checkEnd()) break;
            this.decayStatuses(e);
            this.rollIntent(e);
            continue;
          }
        }
      }
      const stunned = !!e.statuses.stun;
      if (stunned) {
        e.statuses.stun -= 1;
        if (e.statuses.stun <= 0) delete e.statuses.stun;
        this.fx.push({ kind: 'skip', target: e.uid, status: 'stun' });
        this.logMsg(`${e.name} 处于眩晕：本回合只行动 1 次`);
      }
      const plans = e.plans && e.plans.length ? e.plans : [e.move];
      let acted = 0;
      for (const m of plans) {
        if (!m || this.checkEnd()) break;
        if (stunned && acted >= 1) break;
        e.move = m;
        this.enemyAct(e);
        acted += 1;
      }
      if (this.checkEnd()) break;
      const regen = this.regenOf(e);
      if (regen > 0 && e.hp < e.maxHp) this.heal(e, regen);
      this.decayStatuses(e);
      this.rollIntent(e);
    }
  }

  enemyAct(e) {
    const m = e.move;
    if (!m) return;
    e.turnCount++;
    e.uses[m.id] = (e.uses[m.id] || 0) + 1;
    e.lastUse[m.id] = e.turnCount;
    this.fx.push({ kind: 'enemy_move', target: e.uid, name: m.name, intent: m.intent });
    this.logMsg(`${e.name} 使用「${m.name}」`);

    if (m.damage) {
      const target = this.actor;
      for (let i = 0; i < (m.times || 1); i++) {
        if (!target.alive) break;
        let d = m.damage + (e.statuses.strength || 0) + (e.tagAtk || 0);
        if (e.statuses.weak) d = Math.floor(d * 0.75);
        if (target.statuses.vulnerable) d = Math.floor(d * 1.5);
        const crit = this.rng.next() * 100 < this.enemyCritChance(e);
        if (crit) d *= 2;
        this.dealDamage(target, Math.max(1, d), { attack: true, attacker: e, type: 'physical', crit });
      }
    }
    if (m.block) this.gainBlock(e, m.block);
    if (m.heal) this.heal(e, m.heal);
    const buffs = [];
    if (m.status) buffs.push({ status: m.status, amount: m.amount });
    if (Array.isArray(m.statuses)) buffs.push(...m.statuses);
    if (buffs.length) {
      const self = m.intent === 'buff' || m.target === 'self';
      for (const s of buffs) {
        if (!s || !s.status) continue;
        // 招式带 chance 时按几率生效（例如石化的 35%）
        if (!self && m.chance != null && this.rng.next() * 100 >= m.chance) {
          this.fx.push({ kind: 'resist', target: this.actor.uid, status: s.status });
          continue;
        }
        this.addStatus(self ? e : this.actor, s.status, s.amount, self ? { fresh: true } : {});
      }
    }
  }

  enemyAttackPreview(e, m = e.move) {
    if (!m || !m.damage) return 0;
    let d = m.damage + (e.statuses.strength || 0) + (e.tagAtk || 0);
    if (e.statuses.weak) d = Math.floor(d * 0.75);
    if (this.actor.statuses.vulnerable) d = Math.floor(d * 1.5);
    return Math.max(1, d);
  }

  moveText(e, m) {
    if (!m) return '';
    const parts = [];
    if (m.damage) {
      const dmg = this.enemyAttackPreview(e, m);
      parts.push(m.times > 1 ? `攻击 ${dmg}×${m.times}` : `攻击 ${dmg}`);
    }
    if (m.block) parts.push(`防御 ${m.block}`);
    if (m.heal) parts.push(`回复 ${m.heal}`);
    const statList = [];
    if (m.status) statList.push({ status: m.status, amount: m.amount });
    if (Array.isArray(m.statuses)) statList.push(...m.statuses);
    for (const s of statList) {
      const name = this.db.config.statuses[s.status]?.name || s.status;
      parts.push(`${name} ${s.amount > 0 ? '+' : ''}${s.amount}`);
    }
    return parts.join(' · ') || INTENT_LABEL[m.intent] || m.name;
  }

  intentText(e) {
    const plans = e.plans && e.plans.length ? e.plans : [e.move];
    return plans.filter(Boolean).map((m) => this.moveText(e, m)).join(' + ') || '……';
  }

  // ---------- 结算 ----------

  checkEnd() {
    if (this.phase === 'won' || this.phase === 'lost') return true;
    if (this.enemies.every((e) => !e.alive)) {
      this.phase = 'won';
      this.logMsg('敌人被击倒了');
      this.fx.push({ kind: 'victory' });
      return true;
    }
    return false;
  }

  finish() {
    this.run.vehicleHp = Math.max(0, this.v.hp);
    return this.phase;
  }

  logMsg(text) {
    this.log.push(text);
    if (this.log.length > 80) this.log.shift();
  }

  takeFx() {
    const out = this.fx;
    this.fx = [];
    return out;
  }
}

export function intentLabel(intent) {
  return INTENT_LABEL[intent] || intent;
}
