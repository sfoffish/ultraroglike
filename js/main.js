// 应用入口：状态机 + 流程编排。屏幕渲染在 js/ui/screens/*，引擎在 js/core/*。
import { loadDatabase, cardView } from './core/data.js';
import { Run } from './core/run.js';
import { Battle } from './core/battle.js';
import { Rng, randomSeed, hashSeed } from './core/rng.js';
import { loadLocalVersion, checkForUpdate } from './core/update.js';
import {
  loadMeta,
  saveMeta,
  awardLight,
  rollLight,
  currentMech,
  upgradeMech,
  unlockedPassives,
  unlockPassive,
  protagonistUnlocked,
  protagonistDef,
  orderedProtagonists,
  startingBondLimit,
  unlockProtagonist,
  claimUltraLight,
  canTrialHost,
  trialLoadout,
  fourBrothersPassive3Ready,
  markScenarioCleared,
  difficultyUnlocked,
} from './core/meta.js';
import { initTooltip } from './ui/tooltip.js';
import { openUpdateModal } from './ui/update.js';
import { h, pct, morph } from './ui/dom.js';
import { topBar, toast, banner, showPopup, hitFlash, deckModal, helpModal, setModal, cardEl, bondModal, bondInfoModal } from './ui/components.js';
import { menuScreen } from './ui/screens/menu.js';
import { openMenuHeroPicker } from './ui/screens/menu-hero.js';
import { scenarioScreen } from './ui/screens/scenario.js';
import { difficultyScreen } from './ui/screens/difficulty.js';
import { protagonistScreen } from './ui/screens/protagonist.js';
import { customHostScreen, customOptions } from './ui/screens/custom-host.js';
import { bondScreen } from './ui/screens/bond.js';
import { mapScreen } from './ui/screens/map.js';
import { battleScreen } from './ui/screens/battle.js';
import { rewardScreen } from './ui/screens/reward.js';
import { supplyScreen } from './ui/screens/supply.js';
import { upgradeScreen } from './ui/screens/upgrade.js';
import { restScreen } from './ui/screens/rest.js';
import { finalPrepScreen } from './ui/screens/finalPrep.js';
import { eventScreen } from './ui/screens/event.js';
import { endScreen } from './ui/screens/end.js';
import { rescueScreen } from './ui/screens/rescue.js';
import { codexScreen } from './ui/screens/codex.js';
import { metaScreen } from './ui/screens/meta.js';

import { SAVE_KEY } from './core/backup.js';
import { checkLogin } from './ui/screens/daily.js';

class App {
  constructor() {
    this.db = null;
    this.run = null;
    this.battle = null;
    this.screen = 'menu';
    this.payload = null;
    this.selected = -1;
    this.drag = null;
    this.busy = false;
    this.modal = null;
    this.seedInput = '';
    this.fxScale = 1;
    this.pendingProtagonist = null;
    this.pendingScenario = null;
    this.pendingDifficulty = null;
    this.upgradeReturn = 'map';
    this.postBattleNode = null;
    this.meta = null;
    this.metaProtagonist = 'daigo';
    this.pendingTrial = false; // 本篇免费试用的人间体（未解锁、但剧本名单里给了）
    this.codexTab = 'host';
    this.codexSel = null;
    this.mobileLog = false;
    this.bondDraft = [];
  this.handScroll = 0;
    this.version = null; // 本地 version.json 的内容
    this.update = null; // 最近一次远端检测结果
    this._renderedScreen = null;
    this._screenEl = null;
    this._barEl = null;
  }

  // ---------- 渲染 ----------

  render() {
    const root = document.getElementById('app');
    if (!root) return;
    const prevScreen = this._renderedScreen;
    const prevEl = this._screenEl && this._screenEl.isConnected ? this._screenEl : null;
    const prevBar = this._barEl && this._barEl.isConnected ? this._barEl : null;
    // 同屏刷新（例如打开 / 关闭卡组弹窗）时保留地图滚动位置；否则地图会在重建后
    // 先回顶部，再由 mapScreen 的平滑滚动拉回当前节点。
    const prevMapScroll = this.screen === 'map' && prevScreen === 'map' && prevEl
      ? prevEl.querySelector('.map-scroll')
      : null;
    const mapScrollTop = prevMapScroll ? prevMapScroll.scrollTop : null;
    let bar = null;
    if (this.run && this.screen !== 'menu' && this.screen !== 'end' && this.screen !== 'protagonist' && this.screen !== 'bond' && this.screen !== 'codex' && this.screen !== 'meta') {
      bar = topBar(this);
    }
    let el;
    switch (this.screen) {
      case 'menu': el = menuScreen(this); break;
      case 'scenario': el = scenarioScreen(this); break;
      case 'difficulty': el = difficultyScreen(this); break;
      case 'protagonist': el = protagonistScreen(this); break;
      case 'customHost': el = customHostScreen(this); break;
      case 'bond': el = bondScreen(this); break;
      case 'map': el = mapScreen(this, { preserveScrollTop: mapScrollTop }); break;
      case 'battle': el = battleScreen(this); break;
      case 'reward': el = rewardScreen(this); break;
      case 'supply': el = supplyScreen(this); break;
      case 'upgrade': el = upgradeScreen(this); break;
      case 'rest': el = restScreen(this); break;
      case 'finalPrep': el = finalPrepScreen(this); break;
      case 'event': el = eventScreen(this); break;
      case 'end': el = endScreen(this); break;
      case 'rescue': el = rescueScreen(this); break;
      case 'codex': el = codexScreen(this); break;
      case 'meta': el = metaScreen(this); break;
      default: el = h('div', { class: 'screen' }, '未知界面');
    }
    // 战斗里出牌 / 结束回合后只是在同一屏刷新状态：复用已有 DOM（图片不重载、悬停和滚动不丢），
    // 也不重播整屏入场动画——这两件事叠在一起就是玩家看到的「闪一下」。
    if (this.screen === 'battle' && prevScreen === 'battle' && prevEl) {
      if (prevEl.classList.contains('in')) el.classList.add('in');
      this._screenEl = morph(prevEl, el);
      if (bar && prevBar) this._barEl = morph(prevBar, bar);
      else {
        if (prevBar) prevBar.remove();
        if (bar) root.insertBefore(bar, root.firstChild);
        this._barEl = bar;
      }
    } else {
      while (root.firstChild) root.removeChild(root.firstChild);
      if (bar) root.appendChild(bar);
      root.appendChild(el);
      this._barEl = bar;
      this._screenEl = el;
      // 只有真的切到另一个界面才播入场动画；同屏重绘直接呈现新状态。
      if (prevScreen !== this.screen) {
        requestAnimationFrame(() => {
          if (el.isConnected) el.classList.add('in');
        });
      }
    }
    this._renderedScreen = this.screen;
    this.renderModal();
  }

  renderModal() {
    const mr = document.getElementById('modal-root');
    if (!mr) return;
    while (mr.firstChild) mr.removeChild(mr.firstChild);
    if (!this.modal) return;
    const build = this.modal.build;
    mr.appendChild(
      h(
        'div',
        {
          class: 'modal-backdrop',
          onclick: (e) => {
            if (e.target === e.currentTarget) {
              this.modal = null;
              this.render();
            }
          },
        },
        h(
          'div',
          { class: 'modal' },
          h(
            'div',
            { class: 'modal-head' },
            h('h3', {}, this.modal.title),
            h(
              'button',
              {
                class: 'modal-close',
                onclick: () => {
                  this.modal = null;
                  this.render();
                },
              },
              '×'
            )
          ),
          h('div', { class: 'modal-body' }, build())
        )
      )
    );
  }

  // ---------- 存档 ----------

  save() {
    if (!this.run || !this.run.toJSON) return;
    try {
      // 待救援不能跳回地图；首领奖励必须保留推进下一幕的入口。
      const pending = this.screen === 'rescue' ? { light: this.payload.light }
        : this.screen === 'reward' && this.postBattleNode?.type === 'boss' ? { reward: this.payload.reward } : null;
      localStorage.setItem(SAVE_KEY, JSON.stringify({ at: Date.now(), run: this.run.toJSON(), pending }));
    } catch (e) {
      console.warn('保存失败', e);
    }
  }

  loadSaveMeta() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !data.run) return null;
      const act = this.db.acts[data.run.actIndex] || this.db.acts[0];
      return { actName: act.name, floor: data.run.path ? data.run.path.length : 0, raw: data };
    } catch (e) {
      return null;
    }
  }

  continueRun() {
    const meta = this.loadSaveMeta();
    if (!meta) {
      toast('没有可继续的作战');
      return;
    }
    const run = Run.fromJSON(this.db, meta.raw.run);
    if (!run) {
      toast('存档版本不兼容，已清除');
      this.clearSave();
      this.render();
      return;
    }
    this.run = run;
    this.battle = null;
    this.modal = null;
    const pending = meta.raw.pending;
    this.postBattleNode = pending?.reward ? run.currentNode : null;
    this.screen = pending?.reward ? 'reward' : pending ? 'rescue' : 'map';
    this.payload = pending ? { ...pending, node: run.currentNode } : null;
    this.render();
  }

  clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (e) {}
  }

  parseSeed() {
    const text = (this.seedInput || '').trim();
    if (!text) return randomSeed();
    if (/^\d+$/.test(text)) return Number(text) % 900000000;
    return hashSeed(text);
  }

  // ---------- 开局 ----------

  startNewRun() {
    this.openScenarios();
  }

  // ---------- 剧本 / 难度 ----------

  openScenarios() {
    this.screen = 'scenario';
    this.modal = null;
    this.run = null;
    this.battle = null;
    this.pendingScenario = null;
    this.pendingDifficulty = null;
    this.pendingTrial = false;
    this.render();
  }

  currentScenario() {
    if (!this.pendingScenario) return null;
    return (this.db.scenarios || []).find((s) => s.id === this.pendingScenario) || null;
  }

  currentDifficulty() {
    const s = this.currentScenario();
    if (!s || !this.pendingDifficulty) return null;
    return (s.difficulties || []).find((d) => d.id === this.pendingDifficulty) || null;
  }

  chooseScenario(id) {
    const s = (this.db.scenarios || []).find((x) => x.id === id);
    if (!s || s.enabled === false) {
      toast('这个剧本还没做完');
      return;
    }
    if (!this.meta) this.meta = loadMeta();
    this.pendingScenario = id;
    this.pendingDifficulty = null;
    this.screen = 'difficulty';
    this.render();
  }

  chooseDifficulty(id) {
    const s = this.currentScenario();
    const d = (s?.difficulties || []).find((x) => x.id === id);
    if (!s || !d) return;
    if (!this.meta) this.meta = loadMeta();
    if (!difficultyUnlocked(this.meta, s.id, d)) {
      toast(`通关「${s.name} · 简单」后解锁`);
      return;
    }
    this.pendingDifficulty = id;
    // 首次进入时把转轮停在默认启用的人间体上；他不能用就停在第一位能用的（已解锁或本篇可试用）
    if (this.hostIndex == null) {
      const sid = this.pendingScenario || '';
      const ordered = orderedProtagonists(this.meta, this.db, sid);
      const isOn = (p) => protagonistUnlocked(this.meta, this.db, p.id) || canTrialHost(this.meta, this.db, sid, p.id);
      const preferred = ordered.findIndex((p) => p.enabled && isOn(p));
      const anyOn = ordered.findIndex((p) => !p.custom && isOn(p));
      this.hostIndex = preferred >= 0 ? preferred : anyOn >= 0 ? anyOn : 0;
    }
    this.screen = 'protagonist';
    this.render();
  }

  chooseProtagonist(id, trial = false) {
    const def = protagonistDef(this.db, id);
    if (!def) return;
    const meta = this.meta || loadMeta();
    // 本篇名单里能免费试用的，未解锁也放行；其余未解锁的拦下来
    const trialOk = !!trial && canTrialHost(meta, this.db, this.pendingScenario, id);
    if (!protagonistUnlocked(meta, this.db, id) && !trialOk) {
      toast(def.locked ? def.lockNote || '内容制作中' : '尚未解锁');
      return;
    }
    this.pendingProtagonist = id;
    this.pendingTrial = trialOk;
    this.bondDraft = [];
    // 自定义人间体先让玩家填名字、挑奥特曼
    this.screen = id === 'custom' ? 'customHost' : 'bond';
    this.render();
  }

  confirmCustomHost() {
    // 玩家没动过下拉时，用界面上显示的默认选项
    const fallback = customOptions(this);
    const name = (this.customNameDraft ?? '你').trim();
    const ultra = this.customUltraDraft || fallback.ultra;
    const mechId = this.customMechDraft || fallback.mechId;
    if (!name) {
      toast('先给自己起个名字');
      return;
    }
    if (!ultra) {
      toast('还没选要变身的奥特曼');
      return;
    }
    if (!mechId) {
      toast('还没选要驾驶的机体');
      return;
    }
    this.customNameDraft = name;
    this.customUltraDraft = ultra;
    this.customMechDraft = mechId;
    this.pendingProtagonist = 'custom';
    this.customName = name.slice(0, 8);
    this.customUltra = ultra;
    this.customMech = mechId;
    this.bondDraft = [];
    this.screen = 'bond';
    this.render();
  }

  // 人间体转轮：循环翻页（已解锁的在前，本篇能试用的其次）
  cycleHost(step) {
    const list = orderedProtagonists(this.meta || loadMeta(), this.db, this.pendingScenario || '');
    if (!list.length) return;
    const cur = Math.min(Math.max(this.hostIndex || 0, 0), list.length - 1);
    this.hostIndex = (cur + step + list.length) % list.length;
    this.render();
  }

  // 当前选择/驾驶的机体（试用只有初始机体，自定义人间体用玩家挑的那台）
  bondMech() {
    const protagonist = this.pendingProtagonist || 'daigo';
    if (protagonist === 'custom') {
      return (this.db.config.mechs || []).find((m) => m.id === this.customMech) || null;
    }
    if (this.pendingTrial) return trialLoadout(this.db, protagonist).mech;
    return currentMech(this.meta || loadMeta(), this.db, protagonist);
  }

  // 开局最多能带几位羁绊：由机体阶级决定（T1=1 / T2=2 / T3=2 / T4=3），且不超过羁绊池
  bondPickLimit() {
    const protagonist = this.pendingProtagonist || 'daigo';
    const pool =
      protagonist === 'custom'
        ? this.db.bondList
        : this.db.bondList.filter((b) => (b.protagonist || 'daigo') === protagonist);
    return Math.min(startingBondLimit(this.bondMech()), pool.length);
  }

  toggleBond(id) {
    const limit = this.bondPickLimit();
    const list = Array.isArray(this.bondDraft) ? this.bondDraft.slice() : [];
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1);
    else if (list.length < limit) list.push(id);
    else {
      toast(`当前机体最多先带 ${limit} 位羁绊`);
      return;
    }
    this.bondDraft = list;
    this.render();
  }

  startBondRun() {
    if (!this.bondDraft.length) {
      toast('至少选一位羁绊');
      return;
    }
    this.chooseBonds(this.bondDraft);
  }

  chooseBonds(ids) {
    const seed = this.parseSeed();
    const protagonist = this.pendingProtagonist || 'daigo';
    const custom = protagonist === 'custom';
    // 只接受本主角羁绊池里的（自定义主角全收），并按机体上限截断
    const pool = custom
      ? this.db.bondList
      : this.db.bondList.filter((b) => (b.protagonist || 'daigo') === protagonist);
    const poolIds = new Set(pool.map((b) => b.id));
    const list = [...new Set((ids || []).filter((id) => poolIds.has(id)))].slice(0, this.bondPickLimit());
    // 没有羁绊可选的预留位允许空手出发；有羁绊池的必须至少选一位
    if (!list.length && pool.length) return;
    const meta = this.meta || loadMeta();
    // 本篇免费试用：只有第一条被动与初始机体，本局结束也不会留下解锁
    const trial = !!this.pendingTrial && canTrialHost(meta, this.db, this.pendingScenario, protagonist);
    const load = trial ? trialLoadout(this.db, protagonist) : null;
    const mech = trial ? load.mech : currentMech(meta, this.db, protagonist);
    const passives = trial ? load.passives : unlockedPassives(meta, this.db, protagonist);
    // 东光太郎「现在正是拯救地球之时」：四位奥特兄弟里已经解锁了几位
    const allies = ['hayata', 'dan_moroboshi', 'go_hideki', 'hokuto_minami'].filter((id) =>
      protagonistUnlocked(meta, this.db, id)
    ).length;
    const fourBrothersPassive3 = fourBrothersPassive3Ready(meta, this.db);
    const diff = this.currentDifficulty();
    this.run = new Run(this.db, seed, {
      protagonist,
      bonds: list,
      mechId: custom ? this.customMech : mech?.id,
      passives,
      trial,
      allies,
      fourBrothersPassive3,
      // 自定义人间体：玩家取的名字与挑选的奥特曼
      name: custom ? this.customName || '无名战士' : undefined,
      ultraman: custom ? this.customUltra || '' : undefined,
      device: custom ? '变身器' : undefined,
      scenarioId: this.pendingScenario || 'glory',
      difficulty: this.pendingDifficulty || 'normal',
      acts: diff?.acts || null,
    });
    this.pendingTrial = false;
    this.battle = null;
    this.screen = 'map';
    this.payload = null;
    this.selected = -1;
    this.busy = false;
    this.modal = null;
    this.bondDraft = [];
    this.save();
    this.render();
    banner(this.run.act.name, this.run.act.title, 1500);
  }

  chooseBond(bondId) {
    this.chooseBonds([bondId]);
  }

  // ---------- 光粒子 / 机体 / 人间体 ----------

  accumulateLightFor(node) {
    const kind = node?.type === 'boss' ? 'boss' : node?.type === 'elite' ? 'elite' : 'battle';
    const n = rollLight(this.db, this.run.rng, kind);
    this.run.lightEarned = (this.run.lightEarned || 0) + n;
    return n;
  }

  settleLight(bonus = 0) {
    if (!this.run || this.run.lightAwarded) return 0;
    this.run.lightAwarded = true;
    if (!this.meta) this.meta = loadMeta();
    let n = Math.max(0, this.run.lightEarned || 0);
    // 你也能看见奥特之星：结算的光粒子 +20%
    if ((this.run.passives || []).includes('see_star')) n = Math.round(n * 1.2);
    n += bonus;
    awardLight(this.meta, n);
    saveMeta(this.meta);
    return n;
  }

  selectMetaProtagonist(id) {
    const def = protagonistDef(this.db, id);
    if (!def) return;
    if (!protagonistUnlocked(this.meta, this.db, id)) {
      toast(def.lockNote || '尚未解锁');
      return;
    }
    this.metaProtagonist = id;
    this.render();
  }

  buyMech() {
    if (!this.meta) this.meta = loadMeta();
    const res = upgradeMech(this.meta, this.db, this.metaProtagonist);
    if (!res.ok) {
      toast(res.reason);
      return;
    }
    saveMeta(this.meta);
    toast(`机体升级 · ${res.mech.name}（-${res.cost} 光粒子）`);
    this.render();
  }

  buyProtagonist(id) {
    if (!this.meta) this.meta = loadMeta();
    const res = unlockProtagonist(this.meta, this.db, id);
    if (!res.ok) {
      toast(res.reason);
      return;
    }
    saveMeta(this.meta);
    this.metaProtagonist = id;
    toast('人间体已解锁');
    this.render();
  }

  buyPassive() {
    if (!this.meta) this.meta = loadMeta();
    const res = unlockPassive(this.meta, this.db, this.metaProtagonist);
    if (!res.ok) {
      toast(res.reason);
      return;
    }
    saveMeta(this.meta);
    toast(`被动解锁（-${res.cost} 光粒子）`);
    this.render();
  }

  // ---------- 奥特之光 ----------

  claimUltraLightName(name) {
    if (!this.meta) this.meta = loadMeta();
    const res = claimUltraLight(this.meta, this.db, name);
    if (!res.ok) return res;
    saveMeta(this.meta);
    this.metaProtagonist = res.host.id;
    this.hostIndex = null; // 重新算转轮落点，下次进人间体选择先看到刚拿到的这位
    return res;
  }

  // 结果弹窗按「记下了」之后：回到主菜单
  afterUltraLight() {
    this.modal = null;
    this.render();
  }

  toMenu() {
    this.screen = 'menu';
    this.modal = null;
    this.battle = null;
    this.render();
  }

  openCodex() {
    if (!this.meta) this.meta = loadMeta();
    this.screen = 'codex';
    this.codexTab = this.codexTab || 'host';
    this.codexSel = null;
    this.modal = null;
    this.render();
  }

  closeCodex() {
    this.screen = 'menu';
    this.render();
  }

  openMeta() {
    if (!this.meta) this.meta = loadMeta();
    // 默认停在一位已解锁的人间体上：大古不再初始解锁，别一进来就对着锁着的档案
    if (!protagonistUnlocked(this.meta, this.db, this.metaProtagonist)) {
      const first = (this.db.config.protagonists || []).find(
        (p) => !p.custom && protagonistUnlocked(this.meta, this.db, p.id)
      );
      if (first) this.metaProtagonist = first.id;
    }
    this.screen = 'meta';
    this.modal = null;
    this.render();
  }

  closeMeta() {
    this.screen = 'menu';
    this.render();
  }

  confirmMenus() {
    setModal(this, {
      title: '返回主菜单',
      build: () =>
        h(
          'div',
          { style: { textAlign: 'center' } },
          h('p', { class: 'hint', style: { marginBottom: '18px' } }, '当前进度会保存，下次可以继续。'),
          h(
            'div',
            { style: { display: 'flex', gap: '12px', justifyContent: 'center' } },
            h('button', { class: 'btn ghost', onclick: () => { this.modal = null; this.render(); } }, '取消'),
            h('button', { class: 'btn primary', onclick: () => { this.save(); this.toMenu(); } }, '回主菜单')
          )
        ),
    });
  }

  showDeck() {
    const mech = this.run?.mech;
    deckModal(this, { title: `战术卡组 · ${this.run.deck.length} 张`, note: `${mech?.name || '载具'}的固定武装，不会随战斗增加。` });
  }

  showBondInfo(id) {
    bondInfoModal(this, id);
  }

  showBonds() {
    bondModal(this, (id) => {
      this.modal = null;
      this.render();
      toast('羁绊只能在事件中招募');
    });
  }

  showHelp() {
    helpModal(this);
  }

  // 开局界面右侧立绘：换奥特曼或上传自己的图（英文标题跟着换）
  showMenuHero() {
    if (!this.meta) this.meta = loadMeta();
    openMenuHeroPicker(this);
  }

  // ---------- 整备 ----------

  showUpgrade() {
    if (!this.run) return;
    if (this.battle && this.battle.phase !== 'won' && this.battle.phase !== 'lost') {
      toast('战斗中无法进行整备');
      return;
    }
    if (this.screen !== 'upgrade') this.upgradeReturn = this.screen === 'reward' ? 'postBattle' : this.screen;
    this.screen = 'upgrade';
    this.modal = null;
    this.render();
  }

  unlockBondAbility(id) {
    const bond = this.run.unlockBondAbility(id);
    if (!bond) {
      toast('经费不足，或该伙伴能力已解锁');
      return;
    }
    toast(`解锁「${bond.abilityName}」`);
    this.save();
    this.render();
  }
  buyUpgrade(kind, key) {
    const run = this.run;
    const before = run.upgradeLevel(kind, key);
    if (!run.upgrade(kind, key)) {
      toast('经费不足或已满级');
      return;
    }
    if (kind === 'vehicle' && key === 'armor') run.repair(5);
    this.save();
    this.render();
    const free = kind === 'vehicle' && run.lastUpgradeFree;
    toast(`整备完成 · ${kind === 'vehicle' ? run.mechName : run.name} +1${free ? '（极速开发：没花经费）' : ''}`);
  }

  finishUpgrade() {
    if (this.upgradeReturn === 'postBattle') {
      this.upgradeReturn = 'map';
      const node = this.postBattleNode;
      this.postBattleNode = null;
      if (node && node.type === 'boss') {
        const won = this.run.advanceAct();
        if (won) {
          // 通关记进 meta：简单通了才放开困难
          if (!this.meta) this.meta = loadMeta();
          markScenarioCleared(this.meta, this.run.scenarioId, this.run.difficulty);
          this.clearSave();
          const settled = this.settleLight();
          this.payload = { win: true, light: settled };
          this.screen = 'end';
          this.render();
          return;
        }
        this.screen = 'map';
        this.save();
        this.render();
        banner(this.run.act.name, this.run.act.title, 1600);
        return;
      }
      this.screen = 'map';
      this.save();
      this.render();
      return;
    }
    this.screen = this.upgradeReturn || 'map';
    this.payload = null;
    this.save();
    this.render();
  }

  // ---------- 地图 / 节点 ----------

  enterNode(id) {
    if (!this.run || this.busy) return;
    if (!this.run.canTravel(id)) return;
    this.run.travel(id);
    const node = this.run.currentNode;
    this.modal = null;
    if (!node) return;

    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      const enc = this.run.encounterFor(node);
      if (!enc) {
        toast('未知的敌人（模板缺失）');
        this.screen = 'map';
        this.render();
        return;
      }
      if (node.type === 'boss' && enc.kind === 'final' && !this.run.finalPrepped) {
        this.payload = { node, enc };
        this.screen = 'finalPrep';
        this.save();
        this.render();
        return;
      }
      this.handScroll = 0;
    this.battle = new Battle({ run: this.run, encounter: enc, db: this.db, rng: new Rng(randomSeed()) });
      this.battle.start();
      this.screen = 'battle';
      this.selected = -1;
      this.busy = false;
      this.render();
      const fx = this.battle.takeFx();
      if (fx.length) this.playFx(fx, () => this.render());
      if (node.type === 'boss') banner(enc.name, enc.kind === 'final' ? '最终决战' : '敌酋', 1600);
      return;
    }

    if (node.type === 'event') {
      const pool = this.run.eventPool();
      const event = pool.length ? this.run.rng.pick(pool) : null;
      this.payload = {
        event: event || { title: '空无一物', text: '这里什么都没有。', options: [{ label: '离开', effects: [] }] },
      };
      this.screen = 'event';
      this.render();
      return;
    }

    if (node.type === 'shop') {
      this.run.clearCurrent();
      this.postBattleNode = node;
      this.upgradeReturn = 'map';
      // 每次整备都随机给两张卡，二选一换掉牌库里现有的卡
      this.payload = { node, shop: { options: this.run.supplyOptions(this.run.rng, 2), used: [], max: 1, count: 2 } };
      this.screen = 'upgrade';
      this.save();
      this.render();
      return;
    }

    if (node.type === 'rest') {
      this.screen = 'rest';
      this.render();
      return;
    }

    if (node.type === 'treasure') {
      const budget = this.run.rng.int(this.db.config.budget.treasure[0], this.db.config.budget.treasure[1]);
      this.run.addBudget(budget);
      this.run.clearCurrent();
      // 道中补给：经费之外，还给一次「五选二」的换牌机会
      this.payload = {
        node,
        budget,
        supply: { options: this.run.supplyOptions(this.run.rng), used: [], count: 5 },
      };
      this.screen = 'supply';
      this.save();
      this.render();
      return;
    }

    this.screen = 'map';
    this.render();
  }

  // ---------- 战斗 ----------

  clickCard(index) {
    if (this.busy || !this.battle || this.drag) return;
    const check = this.battle.canPlay(index);
    if (!check.ok) {
      toast(check.reason);
      return;
    }
    if (check.view.target) {
      this.selected = this.selected === index ? -1 : index;
      this.render();
    } else {
      this.playCard(index, null);
    }
  }

  playSelected(uid) {
    if (this.selected < 0) return;
    this.playCard(this.selected, uid);
  }

  beginCardDrag(e, index) {
    if (this.busy || !this.battle || this.drag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const check = this.battle.canPlay(index);
    if (!check.ok) {
      toast(check.reason);
      return;
    }
    const state = {
      index,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      target: !!check.view.target,
      started: false,
      ghost: null,
      hover: null,
      onMove: null,
      onUp: null,
      onCancel: null,
    };
    state.onMove = (ev) => this.moveCardDrag(state, ev);
    state.onUp = (ev) => this.endCardDrag(state, ev);
    state.onCancel = () => this.cancelCardDrag();
    this.drag = state;
    window.addEventListener('pointermove', state.onMove, { passive: false });
    window.addEventListener('pointerup', state.onUp);
    window.addEventListener('pointercancel', state.onCancel);
  }

  moveCardDrag(state, e) {
    if (this.drag !== state || e.pointerId !== state.pointerId) return;
    if (!state.started) {
      if (Math.hypot(e.clientX - state.startX, e.clientY - state.startY) < 6) return;
      state.started = true;
      this.selected = state.target ? state.index : -1;
      // 重新渲染后由 window 上的指针监听继续接管；触屏横向滑动仍留给手牌滚动。
      this.render();
      const source = document.querySelectorAll('.hand .card')[state.index];
      if (source) {
        const ghost = source.cloneNode(true);
        ghost.classList.remove('selected', 'disabled');
        ghost.classList.add('card-ghost');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.style.position = 'fixed';
        ghost.style.left = `${e.clientX}px`;
        ghost.style.top = `${e.clientY}px`;
        ghost.style.transform = 'translate(-50%, -50%) scale(0.9) rotate(2deg)';
        ghost.style.pointerEvents = 'none';
        ghost.style.zIndex = '80';
        ghost.style.opacity = '0.95';
        ghost.style.transition = 'none';
        document.body.appendChild(ghost);
        state.ghost = ghost;
      }
      document.body.classList.add('card-dragging');
    }
    if (e.cancelable) e.preventDefault();
    if (state.ghost) {
      state.ghost.style.left = `${e.clientX}px`;
      state.ghost.style.top = `${e.clientY}px`;
    }
    this.updateCardDragHover(state, e);
  }

  updateCardDragHover(state, e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    let hover = null;
    if (el) {
      if (state.target) {
        const enemy = el.closest?.('.enemy-card');
        if (enemy && !enemy.classList.contains('dead')) hover = enemy;
      } else {
        hover = el.closest?.('.enemy-area') || null;
      }
    }
    if (hover === state.hover) return;
    state.hover?.classList.remove('drop-hover');
    state.hover = hover || null;
    state.hover?.classList.add('drop-hover');
  }

  cleanupCardDrag(state) {
    if (!state) return;
    window.removeEventListener('pointermove', state.onMove);
    window.removeEventListener('pointerup', state.onUp);
    window.removeEventListener('pointercancel', state.onCancel);
    state.ghost?.remove();
    document.body.classList.remove('card-dragging');
    state.hover?.classList.remove('drop-hover');
    document.querySelectorAll('.drop-ready, .drop-hover').forEach((el) => el.classList.remove('drop-ready', 'drop-hover'));
    if (this.drag === state) this.drag = null;
  }

  cancelCardDrag() {
    const state = this.drag;
    if (!state) return;
    const started = state.started;
    this.cleanupCardDrag(state);
    if (started) {
      this.selected = -1;
      this.render();
    }
  }

  endCardDrag(state, e) {
    if (this.drag !== state || e.pointerId !== state.pointerId) return;
    if (!state.started) {
      this.cleanupCardDrag(state);
      return;
    }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    let uid = null;
    let valid = false;
    if (state.target) {
      const enemy = el?.closest?.('.enemy-card');
      if (enemy && !enemy.classList.contains('dead') && enemy.dataset.uid) {
        uid = enemy.dataset.uid;
        valid = true;
      }
    } else {
      valid = !!el?.closest?.('.enemy-area');
    }
    this.cleanupCardDrag(state);
    if (valid) {
      this.playCard(state.index, uid);
    } else {
      this.selected = -1;
      this.render();
    }
  }

  playCard(index, uid) {
    if (this.busy || !this.battle) return;
    const b = this.battle;
    const res = b.playCard(index, uid);
    if (!res.ok) {
      toast(res.reason);
      return;
    }
    this.run.stats.cardsPlayed++;
    this.selected = -1;
    const fx = b.takeFx();
    this.playFx(fx, () => {
      if (b.phase === 'won' || b.phase === 'lost') this.afterBattle();
      else this.render();
    });
  }

  // 宇宙爱罗号：独立于手牌的弹头加装
  setWarhead(modeId) {
    if (this.busy || !this.battle) return;
    const b = this.battle;
    const res = b.setWarhead(modeId);
    if (!res.ok) {
      toast(res.reason);
      return;
    }
    this.selected = -1;
    const fx = b.takeFx();
    this.playFx(fx, () => {
      if (b.phase === 'won' || b.phase === 'lost') this.afterBattle();
      else this.render();
    });
  }

  endTurn() {
    if (this.busy || !this.battle) return;
    const b = this.battle;
    if (b.phase !== 'vehicle' && b.phase !== 'tiga') return;
    // 引擎把这一回合的结算（我方收尾 → 敌方行动 → 抽下一回合的手牌）按顺序塞进 fx；
    // 这里必须立刻取走，否则残留的敌方攻击会在下一张牌打出时被重新播一遍。
    b.endTurn();
    const fx = b.takeFx();
    this.selected = -1;
    this.playFx(fx, () => {
      if (b.phase === 'won' || b.phase === 'lost') this.afterBattle();
      else this.render();
    });
  }

  playFx(fx, done) {
    if (!fx || !fx.length) {
      done();
      return;
    }
    this.busy = true;
    const scale = this.fxScale || 1;
    let t = 0;
    const at = (ms, fn) => setTimeout(fn, ms);
    for (const e of fx) {
      switch (e.kind) {
        case 'damage': {
          const d = t;
          at(d, () => {
            if (e.amount > 0)
              showPopup(
                e.target,
                `-${e.amount}${e.crit ? '!' : ''}${e.sources && e.sources.length ? ' [' + e.sources.join('+') + ']' : ''}`,
                e.crit ? 'crit' : ''
              );
            else if (e.blocked > 0) showPopup(e.target, `挡 ${e.blocked}`, 'block');
            if (e.amount > 0) hitFlash(e.target);
          });
          t += (e.crit ? 220 : 160) * scale;
          break;
        }
        case 'miss':
          at(t, () => showPopup(e.target, 'MISS', 'miss'));
          t += 120 * scale;
          break;
        case 'heal':
          at(t, () => showPopup(e.target, `+${e.amount}`, 'heal'));
          t += 110 * scale;
          break;
        case 'block':
          at(t, () => showPopup(e.target, `盾 +${e.amount}`, 'block'));
          t += 95 * scale;
          break;
        case 'fuel':
          at(t, () => showPopup('vehicle', `${this.run?.labels?.fuel || '燃油'} ${e.amount >= 0 ? '+' : ''}${e.amount}`, 'block'));
          t += 90 * scale;
          break;
        case 'drain':
          at(t, () => {
            showPopup(e.target, e.text || '资源流失', 'status');
            toast(e.text || '资源流失');
          });
          t += 140 * scale;
          break;
        case 'cleanse': {
          at(t, () => {
            const name = this.db.config.statuses[e.status]?.name || e.status;
            showPopup(e.target, `解除${name}`, 'status');
          });
          t += 110 * scale;
          break;
        }
        case 'status':
          at(t, () => {
            const name = this.db.config.statuses[e.status]?.name || e.status;
            showPopup(e.target, `${name} ${e.amount > 0 ? '+' : ''}${e.amount}`, 'status');
          });
          t += 95 * scale;
          break;
        case 'purge':
          at(t, () => showPopup(e.target, '增益清除', 'status'));
          t += 110 * scale;
          break;
        case 'skip':
          at(t, () => showPopup(e.target, e.status === 'freeze' ? '冻结' : e.status === 'petrify' ? '石化' : '麻痹', 'block'));
          t += 120 * scale;
          break;
        case 'bond':
          at(t, () => banner(e.name, '羁绊', 700));
          t += 260 * scale;
          break;
        case 'assist':
          at(t, () => toast(`${e.name}${e.text ? ' · ' + e.text : ''}`));
          t += 130 * scale;
          break;
        case 'passive':
          at(t, () => banner(e.name, '人间体被动', 900));
          t += 300 * scale;
          break;
        case 'followup':
          at(t, () => banner(e.name, '追击', 1000));
          t += 420 * scale;
          break;
        case 'turn':
          at(t, () => toast(`持续回合 ${e.amount}`));
          t += 120 * scale;
          break;
        case 'enemy_move': {
          // 敌方出手：卡片压向玩家，并飘出招式名——这是「敌方行动」的起手帧，
          // 紧跟着的 damage 特效才是打在机体上的伤害。
          const d = t;
          at(d, () => {
            const el = document.querySelector(`[data-uid="${e.target}"]`);
            if (el) {
              // 连动的敌人（boss 一回合多次行动）会把高亮接上，别让上一段定时器提前收灯
              clearTimeout(el.__actTimer);
              el.classList.add('acting');
              el.__actTimer = setTimeout(() => {
                el.classList.remove('acting');
                el.__actTimer = null;
              }, 430 * scale);
            }
            showPopup(e.target, e.name ? `「${e.name}」` : '行动', 'enemy');
          });
          t += 220 * scale;
          break;
        }
        case 'death':
          at(t, () => {
            const el = document.querySelector(`[data-uid="${e.target}"]`);
            if (el) el.classList.add('dead');
          });
          t += 110 * scale;
          break;
        case 'execute':
          at(t, () => showPopup(e.target, '直接击败', 'enemy'));
          t += 160 * scale;
          break;
        case 'card':
          t += 50 * scale;
          break;
        case 'draw':
          // 抽牌：排在敌方动作之后，抽完才重绘，下一回合的手牌不会抢在敌方动画前面出现
          t += 55 * scale;
          break;
        case 'reshuffle':
          t += 90 * scale;
          break;
        case 'refuel':
          at(t, () => {
            if (e.active) banner('补给中', '本回合无法行动', 900);
          });
          t += 260 * scale;
          break;
        case 'transform':
          at(t, () => {
            banner(
              this.run?.tigaName || '奥特曼',
              e.prompt ||
                (e.forced
                  ? `${this.run?.mechName || '载具'}坠毁 · 光之代价`
                  : this.run?.isSummonForm
                    ? '怪兽 · 登场'
                    : '光之巨人 · 登场'),
              1700
            );
            document.body.classList.add('flash');
            setTimeout(() => document.body.classList.remove('flash'), 420);
          });
          t += 700 * scale;
          break;
        case 'form':
          at(t, () => banner(this.battle?.ultraCfg?.forms?.[e.form]?.name || { multi: '复合型', sky: '空中型', power: '力量型', separated: '分离形态', combined: '合体形态', melee: '近战模式', attack: '攻击模式' }[e.form] || '形态切换', '', 700));
          t += 240 * scale;
          break;
        case 'victory':
        case 'defeat':
          t += 220 * scale;
          break;
        default:
          break;
      }
    }
    // 最后一条特效（含收招与抽牌）播完才回调 done()，done() 里才会重绘出手牌。
    // 这里不能再按上限截断：一旦截断，下一回合的手牌就会在敌方行动动画播完前出现。
    const total = Math.max(t, 340 * scale) + 300 * scale;
    setTimeout(() => {
      this.busy = false;
      done();
    }, total);
  }

  afterBattle() {
    const b = this.battle;
    if (!b) return;
    const forcedTransform = b.forcedTransform;
    const phase = b.finish();
    const node = this.run.currentNode;
    this.battle = null;
    this.selected = -1;
    const light = this.accumulateLightFor(node);

    if (forcedTransform && phase === 'won') {
      this.run.stats.battles++;
      this.run.recordVictory();
      this.screen = 'rescue';
      this.payload = { light };
      this.save();
      this.render();
      return;
    }

    if (phase === 'lost') {
      this.run.defeated = true;
      this.clearSave();
      const settled = this.settleLight();
      if (forcedTransform) this.run.stats.battles++;
      this.payload = { win: false, reason: forcedTransform ? 'transform' : b.crashNoTransform ? 'crash' : 'defeat', light: settled };
      this.screen = 'end';
      this.render();
      return;
    }
    this.run.stats.battles++;
    this.run.recordVictory();
    this.grantBattleReward(light);
  }

  resolveRescue(choice) {
    if (this.screen !== 'rescue' || this.run.lightAwarded) return;
    if (choice === 'return') {
      if (this.run.returnToTeam()) this.grantBattleReward(this.payload.light, true);
      return;
    }
    if (choice !== 'withdraw') return;
    const bonus = this.run.withdrawBonus();
    this.clearSave();
    this.payload = { win: true, reason: 'transform', bonus, light: this.settleLight(bonus) };
    this.screen = 'end';
    this.render();
  }

  grantBattleReward(light, rescued = false) {
    const node = this.run.currentNode;
    this.run.clearCurrent();
    if (node && node.type === 'elite') this.run.stats.elites++;
    const repair = rescued ? 0 : this.run.afterBattleRepair(this.db.config.afterBattleRepair || 0);
    this.run.repair(repair);
    const reward = this.run.rewardFor(node, !rescued);
    reward.repair = repair;
    reward.light = light;
    reward.rescued = !!rescued;
    this.run.addBudget(reward.budget);
    this.payload = { reward, node, rescued: !!rescued };
    this.postBattleNode = node;
    this.screen = 'reward';
    this.save();
    this.render();
  }

  // ---------- 奖励 / 整备 ----------

  finishReward() {
    this.upgradeReturn = 'postBattle';
    this.finishUpgrade();
  }

  skipUpgrade() {
    this.upgradeReturn = 'postBattle';
    this.finishUpgrade();
  }

  // ---------- 道中补给 ----------

  pickDeckSwapCard(record, id) {
    if (!record || record.used.length >= (record.max || 2) || record.used.includes(id)) return;
    const card = this.db.cards.get(id);
    deckModal(this, {
      title: `用「${card ? card.name : id}」替换哪张卡？`,
      note: '点一张现有卡片换掉它，或者直接关掉窗口放弃这次替换。',
      onPick: (index) => this.replaceDeckCard(index, id, record),
    });
  }

  pickSupplyCard(id) {
    this.pickDeckSwapCard(this.payload && this.payload.supply, id);
  }

  pickShopCard(id) {
    this.pickDeckSwapCard(this.payload && this.payload.shop, id);
  }

  // 补给 / 整备：花经费刷新随机到的可替换卡牌（第一次免费，之后 10 / 20 / 40 / 80…）
  refreshCards(kind) {
    const rec = this.payload && (kind === 'shop' ? this.payload.shop : this.payload.supply);
    if (!rec) return;
    const max = rec.max || (kind === 'shop' ? 1 : 2);
    if ((rec.used || []).length >= max) {
      toast('替换名额已经用完了');
      return;
    }
    const result = this.run.refreshOptions(rec);
    if (!result.ok) {
      toast(`经费不足，刷新需要 ${result.cost} 经费`);
      return;
    }
    toast(result.cost === 0 ? '卡牌已刷新（免费）' : `卡牌已刷新，消耗 ${result.cost} 经费`);
    this.save();
    this.render();
  }

  replaceDeckCard(index, newId, record) {
    const rec = record || (this.payload && (this.payload.supply || this.payload.shop));
    if (!rec || rec.used.length >= (rec.max || 2)) return;
    const inst = this.run.deck[index];
    if (!inst) return;
    const name = (id) => (this.db.cards.get(id) || {}).name || id;
    this.run.deck[index] = { id: newId };
    rec.used.push(newId);
    this.modal = null;
    toast(`「${name(newId)}」替换了「${name(inst.id)}」`);
    this.save();
    this.render();
  }

  finishSupply() {
    this.run.clearCurrent();
    this.payload = null;
    this.screen = 'map';
    this.save();
    this.render();
  }

  // ---------- 休息 ----------

  prepUpgrade() {
    this.upgradeReturn = 'finalPrep';
    this.modal = null;
    this.screen = 'upgrade';
    this.save();
    this.render();
  }

  startFinalBattle() {
    const { node, enc } = this.payload || {};
    if (!enc) {
      this.screen = 'map';
      this.render();
      return;
    }
    this.payload = null;
    this.run.finalPrepped = true;
    this.handScroll = 0;
    this.battle = new Battle({ run: this.run, encounter: enc, db: this.db, rng: new Rng(randomSeed()) });
    this.battle.start();
    this.screen = 'battle';
    this.selected = -1;
    this.busy = false;
    this.save();
    this.render();
    const fx = this.battle.takeFx();
    if (fx.length) this.playFx(fx, () => this.render());
    banner(enc.name, '最终决战', 1600);
  }

  restHeal() {
    const n = this.run.restHealAmount();
    const healed = this.run.repair(n);
    toast(`回复 ${healed} 点耐久`);
    this.leaveRest();
  }

  restUpgrade() {
    this.run.clearCurrent();
    this.postBattleNode = null;
    this.upgradeReturn = 'map';
    this.payload = { shop: { options: this.run.supplyOptions(this.run.rng, 2), used: [], max: 1, count: 2 } };
    this.screen = 'upgrade';
    this.save();
    this.render();
  }

  leaveRest() {
    this.run.clearCurrent();
    this.screen = 'map';
    this.save();
    this.render();
  }

  // ---------- 事件 ----------

  meetsRequirement(req) {
    if (!req) return true;
    if (typeof req === 'object') {
      if (req.gold != null && this.run.budget < req.gold) return false;
      if (req.hp != null && this.run.vehicleHp < req.hp) return false;
    }
    return true;
  }

  chooseEvent(index) {
    const ev = this.payload.event;
    const opt = ev.options[index];
    if (!opt) return;
    const outcome = this.applyEventEffects(opt.effects || []);
    this.payload.resultText = outcome.result || opt.result || '';
    this.payload.resultSummary = outcome.summary;
    if (this.run.vehicleHp <= 0) {
      this.run.defeated = true;
      this.clearSave();
      const settled = this.settleLight();
      this.payload = { win: false, light: settled };
      this.screen = 'end';
      this.render();
      return;
    }
    this.save();
    this.render();
  }

  applyEventEffects(effects) {
    const summary = [];
    let result = '';
    for (const e of effects) {
      switch (e.type) {
        case 'heal': {
          const n = this.run.repair(e.amount);
          summary.push(`回复 ${n} 点耐久`);
          break;
        }
        case 'damage':
          this.run.damageVehicle(e.amount);
          summary.push(`失去 ${e.amount} 点耐久`);
          break;
        case 'budget':
          this.run.addBudget(e.amount);
          summary.push(`获得 ${e.amount} 经费`);
          break;
        case 'add_bond': {
          const ok = this.run.addBond(e.bond);
          if (ok) {
            let text = `获得羁绊「${this.db.bonds.get(e.bond)?.name || e.bond}」`;
            if (this.run.lastBondNote) text += ` · ${this.run.lastBondNote}`;
            summary.push(text);
          }
          else {
            this.run.addBudget(40);
            const full = this.run.bonds.length >= this.run.maxBonds;
            summary.push(full ? '羁绊已满，改为获得 40 经费' : '这名羁绊不在本局路线上，改为获得 40 经费');
          }
          this.run.lastBondNote = null;
          break;
        }
        case 'add_bond_random': {
          const pool = this.run.bondPool.filter((b) => !this.run.hasBond(b.id));
          if (pool.length && this.run.bonds.length < this.run.maxBonds) {
            const b = this.run.rng.pick(pool);
            this.run.addBond(b.id);
            let text = `获得羁绊「${b.name}」`;
            if (this.run.lastBondNote) text += ` · ${this.run.lastBondNote}`;
            summary.push(text);
          } else {
            this.run.addBudget(40);
            summary.push('羁绊已满，改为获得 40 经费');
          }
          this.run.lastBondNote = null;
          break;
        }
        case 'max_hp': {
          this.run.vehicleMaxHp = Math.max(20, this.run.vehicleMaxHp + e.amount);
          this.run.syncBondMaxHp();
          this.run.vehicleHp = Math.min(this.run.vehicleHp, this.run.vehicleMaxHp);
          summary.push(`载具耐久上限 ${e.amount > 0 ? '+' : ''}${e.amount}`);
          break;
        }
        default:
          result = result || '';
          break;
      }
    }
    return { summary: summary.join(' · '), result };
  }

  leaveEvent() {
    this.run.clearCurrent();
    this.payload = null;
    // 人类自己的意志：这次事件拿到羁绊，先补一次整备
    if (this.run.pendingUpgrade) {
      this.run.pendingUpgrade = false;
      this.upgradeReturn = 'map';
      this.payload = { shop: { options: this.run.supplyOptions(this.run.rng, 2), used: [], max: 1, count: 2 } };
      this.screen = 'upgrade';
      this.save();
      this.render();
      return;
    }
    this.screen = 'map';
    this.save();
    this.render();
  }

  // ---------- 牌堆 ----------

  showPile(kind) {
    const b = this.battle;
    if (!b) return;
    const pile = b.piles[kind] || [];
    const names = { draw: '抽牌堆', discard: '弃牌堆', exhaust: '消耗堆' };
    const order = { attack: 0, skill: 1, power: 2, curse: 3 };
    setModal(this, {
      title: `${names[kind] || '牌堆'} · ${pile.length} 张`,
      build: () => {
        if (!pile.length) return h('p', { class: 'hint', style: { textAlign: 'center' } }, '这里空空如也。');
        const grid = h('div', { class: 'deck-grid' });
        [...pile]
          .sort((x, y) => {
            const a = cardView(this.db, x);
            const c = cardView(this.db, y);
            return order[a.type] - order[c.type] || a.cost - c.cost || a.name.localeCompare(c.name);
          })
          .forEach((inst) => grid.appendChild(cardEl(this, inst, {})));
        return grid;
      },
    });
  }
}

// ---------- 启动 ----------

const app = new App();
window.__app = app;

async function boot() {
  const root = document.getElementById('app');
  root.innerHTML = '<div style="display:grid;place-items:center;height:100%;color:#5c6675;letter-spacing:6px;font-family:serif">正在与光之国建立通讯……</div>';
  try {
    app.db = await loadDatabase('data');
  } catch (err) {
    console.error(err);
    if (window.__bootClear) window.__bootClear(); // 先撤掉 index.html 的兜底面板，换成真实错误
    root.innerHTML = '';
    root.appendChild(
      h(
        'div',
        { class: 'boot-hint' },
        h('h2', {}, '信号中断'),
        h('p', {}, String(err.message || err)),
        h('p', {}, '请确认通过本地服务器打开，且 data/ 目录完整。')
      )
    );
    window.__booted = true;
    return;
  }
  window.__booted = true;
  if (window.__bootClear) window.__bootClear(); // 数据加载成功，撤掉兜底面板
  app.meta = loadMeta();
  app.version = await loadLocalVersion();
  if (app.db.warnings.length) console.warn('[迪迦] 模板警告：', app.db.warnings);

  const params = new URLSearchParams(location.search);
  if (params.has('still')) document.body.classList.add('no-anim');

  if (!params.has('demo')) {
    checkLogin(app);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && app.screen === 'menu' && !app.modal) {
        const before = app.meta;
        checkLogin(app);
        if (app.meta !== before) app.render();
      }
    });
  }
  app.render();

  // 版本检测放后台：离线、被墙、请求失败都只当没这回事，绝不影响开局。
  // 只在打包的 APK 里问远端：远端是本仓库的 Release，而网页版靠重新部署更新，
  // 网页上问一次只会在控制台刷出 jsDelivr 404 和 GitHub 的 CORS 红字。?update 可强制打开。
  const packaged = location.hostname === 'appassets.local';
  if (!params.has('demo') && !params.has('still') && !params.has('noupdate') && (packaged || params.has('update'))) {
    checkForUpdate(app.version)
      .then((res) => {
        app.update = res;
        if (app.screen !== 'menu') return;
        app.render();
        if (res.force) openUpdateModal(app); // 低于最低支持版本：直接把更新弹窗顶出来
      })
      .catch(() => {});
  }

  const demo = params.get('demo');
  if (demo !== null) {
    setTimeout(() => {
      try {
        app.demo(demo);
      } catch (err) {
        console.error('demo 失败', err);
      }
    }, 30);
  }

  window.addEventListener('keydown', (e) => {
    if (app.modal) {
      if (e.key === 'Escape') {
        app.modal = null;
        app.render();
      }
      return;
    }
    if (app.screen === 'protagonist' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      app.cycleHost(e.key === 'ArrowRight' ? 1 : -1);
      return;
    }
    if (app.screen === 'battle' && app.battle) {
      if (e.key === 'Escape') {
        if (app.drag) {
          app.cancelCardDrag();
          return;
        }
        if (app.selected >= 0) {
          app.selected = -1;
          app.render();
          return;
        }
      }
      if (app.drag) return;
      if (/^[1-9]$/.test(e.key)) {
        const i = Number(e.key) - 1;
        if (i < app.battle.piles.hand.length) app.clickCard(i);
      } else if (e.key === ' ') {
        e.preventDefault();
        app.endTurn();
      }
    }
  });

  window.addEventListener('contextmenu', (e) => {
    if (app.screen === 'battle' && (app.drag || app.selected >= 0)) {
      e.preventDefault();
      if (app.drag) {
        app.cancelCardDrag();
      } else {
        app.selected = -1;
        app.render();
      }
    }
  });
}

// ---------- 开发用：?demo=menu|map|battle|final|upgrade|event|end|deck ----------

App.prototype.demo = function (kind) {
  if (kind === 'menu') {
    this.toMenu();
    return;
  }
  this.pendingProtagonist = 'daigo';
  this.run = new Run(this.db, 20261210, { protagonist: 'daigo', bonds: ['rena'] });
  if (kind === 'map' || !kind) {
    this.screen = 'map';
    this.render();
    return;
  }
  if (kind === 'upgrade') {
    this.run.addBudget(520);
    this.screen = 'upgrade';
    this.render();
    return;
  }
  if (kind === 'event') {
    this.payload = { event: this.db.eventList[0] };
    this.screen = 'event';
    this.render();
    return;
  }
  if (kind === 'end') {
    this.run.stats.floors = 21;
    this.run.stats.battles = 19;
    this.payload = { win: false };
    this.screen = 'end';
    this.render();
    return;
  }
  if (kind === 'win') {
    this.run.stats.floors = 29;
    this.run.stats.battles = 26;
    this.payload = { win: true };
    this.screen = 'end';
    this.render();
    return;
  }
  if (kind === 'sunakage') {
    const enc = this.db.encounters.find((e) => e.id === 'e2_gijera');
    this.battle = new Battle({ run: this.run, encounter: enc, db: this.db, rng: new Rng(9) });
    this.battle.start();
    this.battle.takeFx();
    this.screen = 'battle';
    this.render();
    return;
  }  if (kind === 'bondboss') {
    this.run.humanUp.bond = 5;
    const enc = this.db.encounters.find((e) => e.kind === 'final');
    this.battle = new Battle({ run: this.run, encounter: enc, db: this.db, rng: new Rng(7) });
    this.battle.start();
    this.battle.takeFx();
    this.screen = 'battle';
    this.render();
    return;
  }  if (kind === 'imbalance') {
    this.run.bonds = ['rena'];
    const enc = this.db.encounters.find((e) => e.id === 'e1_gorzan_melba') || this.db.encounters[0];
    this.battle = new Battle({ run: this.run, encounter: enc, db: this.db, rng: new Rng(11) });
    this.battle.start();
    this.battle.takeFx();
    this.screen = 'battle';
    this.render();
    return;
  }  if (kind === 'qijiela') {
    const enc = this.db.encounters.find((e) => e.id === 'e3_spawn');
    this.battle = new Battle({ run: this.run, encounter: enc, db: this.db, rng: new Rng(12) });
    this.battle.start();
    this.battle.takeFx();
    this.screen = 'battle';
    this.render();
    return;
  }  if (kind === 'cards') {
    const enc = this.db.encounters.find((e) => e.id === 'e1_gorzan_melba');
    this.battle = new Battle({ run: this.run, encounter: enc, db: this.db, rng: new Rng(21) });
    this.battle.start();
    this.battle.takeFx();
    this.battle.piles.hand = ['vulcan', 'missile', 'evade', 'laser', 'boost'].map((id, i) => ({
      uid: 'demo' + i,
      id,
      mode: 'vehicle',
    }));
    this.battle.v.energy = 3;
    this.screen = 'battle';
    this.render();
    return;
  }  if (kind === 'deck') {
    this.screen = 'map';
    this.render();
    this.showDeck();
    return;
  }
  const node =
    kind === 'final'
      ? this.db.encounters.find((e) => e.kind === 'final')
      : this.db.encounters.find((e) => e.id === 'e1_gorzan_melba');
  this.battle = new Battle({ run: this.run, encounter: node, db: this.db, rng: new Rng(999) });
  this.battle.start();
  this.battle.takeFx();
  this.screen = 'battle';
  this.render();
  if (kind === 'final') {
    // 直接展示迪迦阶段
    this.battle.transform();
    this.battle.takeFx();
    this.render();
  }
};

initTooltip();
boot();
