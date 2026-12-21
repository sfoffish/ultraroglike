// 战斗引擎：机体战 + 最终战奥特曼形态战。纯逻辑，UI 只播放 takeFx()。
import { Rng } from './rng.js';
import {
  cardView,
  FORM_NAME,
  needsTarget,
  SILVER_EAGLE_CARD_SWAP,
  DASH_BIRD1_CARD_SWAP,
  DASH_MOTHERSHIP_CARD_SWAP,
  DASH_MOTHERSHIP_CARD_SWAP_REVERSE,
} from './data.js';

// 母舰·海陆支援的“战术卡”判定：效果中没有任何直接伤害或护盾（不按卡牌 type 判断）。
// 直接伤害效果按 applyEffects 的 damage* 家族；另含银鹰突进与下回合延迟打击。
const DASH_TACTICAL_DAMAGE_TYPES = new Set(['silver_eagle_dash', 'delayed_strike']);
function dashEffectDealsDamageOrShield(effect) {
  if (!effect) return false;
  const type = effect.type || '';
  return type === 'block' || DASH_TACTICAL_DAMAGE_TYPES.has(type) || /^damage/.test(type);
}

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

// 玩家侧战斗单位（机体 v / 奥特曼 tiga）共用的能量上限派生属性：
// 基础上限放在 energyMaxBase（形态加成等既有逻辑仍通过给 energyMax 赋值更新基础值），
// 爆发持续期间（statuses.burst > 0）实时 -1，多层只减一次；爆发结束 / 被清除后自动恢复。
const PLAYER_ACTOR_ENERGY_MAX = {
  get energyMax() {
    return Math.max(0, (this.energyMaxBase || 0) - ((this.statuses?.burst || 0) > 0 ? 1 : 0));
  },
  set energyMax(value) {
    this.energyMaxBase = value;
  },
};

// 反向状态：力量/能源/炮火 各自对应的削弱层数（虚弱/空能/弹尽），伤害计算时直接相减。
const REVERSE_STATUS = {
  strength: 'weakness',
  energy: 'power_drain',
  firepower: 'out_of_ammo',
};

// 正反状态互相抵消：3 炮火 + 2 弹尽 = 1 炮火（获取时先扣掉对方已有的层数）
const OPPOSITE_STATUS = {
  strength: 'weakness',
  weakness: 'strength',
  energy: 'power_drain',
  power_drain: 'energy',
  firepower: 'out_of_ammo',
  out_of_ammo: 'firepower',
};

// 不良状态（千树怜「星空之鸟欲渡大洋」判定用）
const DEBUFF_STATUS = [
  'poison',
  'weak',
  'vulnerable',
  'imbalance',
  'freeze',
  'paralyze',
  'petrify',
  'stun',
  'weathering',
  'weakness',
  'out_of_ammo',
  'power_drain',
  'stall',
  'intel',
];

// 春野武藏·藤原树理（①/②）随机不良状态池：虚弱 / 凝滞 / 空能 / 弹尽。
// 注意 `weak` 是“干扰”，不在这个池里。
const MUSASHI_DEBUFF_POOL = ['weakness', 'stall', 'power_drain', 'out_of_ammo'];

// 奥特六兄弟：佐菲、初代、赛文、杰克、艾斯、泰罗。
// 「奥特兄弟必杀光线」这类招式按对手的奥特曼身份判定，人间体阶段同样生效。
const ULTRA_BROTHERS = new Set(['佐菲', '奥特曼', '奥特赛文', '杰克奥特曼', '艾斯奥特曼', '泰罗奥特曼']);

// 奥特飞鹰一号 / 一号改：分离战术展开成 α / β / γ 三机时追加三机特有卡，
// 同时收起「高能激光」；打出 0 费「空中合体」可以恢复成一体形态。
const HAWK_SPLIT_MECHS = new Set(['hawk1', 'hawk1_kai']);
const HAWK_SPLIT_CARDS = ['hawk_alpha_beam', 'hawk_beta_cannon', 'hawk_gamma_rocket'];
const HAWK_COMBINE_CARD = 'hawk_air_combine';
const HAWK_HIGH_LASER = 'hawk_high_laser';

const MAC2_CARD_SWAP = {
  mac2_separate: 'mac2_combine',
  mac2_combine: 'mac2_separate',
  mac2_laser_missile: 'mac2_wide_strike',
  mac2_wide_strike: 'mac2_laser_missile',
};

export class Battle {
  constructor({ run, encounter, db, rng }) {
    this.run = run;
    this.db = db;
    this.rng = rng || new Rng(Date.now());
    this.encounter = encounter;
    this.cfg = db.config;
    this.mech = run.mech;
    // 夜袭队机体：燃料耗尽即变身；变身提示与奥特曼耐久继承都跟着这台机体走。
    this.fuelTransform = !!this.mech?.fuelTransform;
    this.transformPrompt = run.transformPrompt || '';
    // 麦基二号：读取跨战斗保留的形态
    this.mac2Form = this.mech?.id === 'mac_2' && run.mac2Form === 'separated' ? 'separated' : 'combined';
    // 银色雄鹰：读取跨战斗保留的形态
    this.silverEagleForm =
      this.mech?.id === 'ugm_silver_eagle' && run.silverEagleForm === 'separated' ? 'separated' : 'combined';
    // 人间体的显示名词（雷蒙：机体→怪兽、燃油→饵食、火力→膂力）
    this.labels = run.labels || { mech: '机体', fuel: '燃油', firepower: '火力' };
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
    // 战斗中动态生成卡牌的 uid（奥特飞鹰分离 / 合体追加的特有卡）
    this.cardUid = 0;
    // 续命被动排队等待加入手牌的卡（见 addCardToHand / flushBonusHand）
    this.bonusHand = [];
    this.refueling = false;
    this.refuelFreeUsed = false;
    this.pendingTransform = false;
    this.forcedTransform = false;
    // 矢的猛相关：每个阶段一次的羁绊触发、延迟到账的在途武器、诱敌标记等
    this.phaseFirstUsed = new Set();
    this.pendingTurnStart = [];
    this.nextTurnDrawBonus = 0;
    this.playingView = null;
    this.ryokoLightCardCount = 0;
    this.silverEagleMark = null;
    this.silverFormationUsedThisTurn = false;
    this.ugmFatherVoiceUsed = false;
    this.ugmSpaceSupport65Used = false;
    this.ugmSpaceSupport30Used = false;
    // 高山我梦：机体协战、羁绊与冒险号复制卡状态
    this.xigSwordfishSupportUsed = false;
    this.xigGeoHackUsed = false;
    this.xigAdventureLastAttack = null;
    this.xigAdventureCopyUsed = false;
    this.xigPalDecayPending = false;
    this.xigPalDecayActive = false;
    this.xigPalDecayUsedThisTurn = false;
    this.xigSasakiSkillCount = 0;
    this.xigIshiExhaustSkillUsedThisTurn = false;
    this.xigKajioAttackCount = 0;
    this.xigNunakiSupportUsedThisTurn = false;
    this.xigDanielDebuffCount = 0;
    this.xigYoshiiAttackTurnStreak = 0;
    // 绝不会逃避：耐久归零但这一回合还没结束，先不判负
    this.lastStand = false;
    this.lastStandActor = null;
    // 玩家被石化 / 麻痹时整回合无法出牌（即使手里有 0 费牌）；每次 beginPlayerTurn 重置。
    this.actionSkipped = false;
    this.fiveOathsGiven = false;
    // 木梶洋一·细胞破坏弹：一场战斗只炸一次
    this.cellBombUsed = false;
    // 岩本博士·无重力弹：一场战斗只炸一次
    this.iwamotoUsed = false;
    // 当前打出的卡是否为单段攻击卡（岚大助·进阶）
    this.cardSingleHit = false;
    // 玩家已经历的回合数（变身不重置，用于「战斗前 N 回合」类词条）
    this.playerTurns = 0;
    // 大空大地·你与我的名字：每个玩家回合只触发一次
    this.daichiDebuffPlayerTurn = 0;
    // 三名新人间体的每战 / 每回合状态
    this.harmonicaTriggeredThisTurn = false;
    this.holdingHandUsed = false;
    this.lendMePowerPending = false;
    this.cardDamageBonus = 0;
    this.cardDamageBonusSources = [];
    this.attackCardsThisTurn = 0;
    this.noLimitsUsedThisTurn = false;
    this.damageHitsThisTurn = 0;
    this.stillGoUsedThisTurn = false;
    this.geedFirstCritUsed = false;
    this.geedVehicleSaveUsed = false;
    this.geedTigaSaveUsed = false;
    // 飞世优马：每回合 / 每场状态
    this.believeFirstUsedThisTurn = false;
    this.myGivasUsedThisTurn = false;
    this.nextCardDiscount = 0;
    this.cardsPlayedThisTurn = 0;
    // 比留间弦人 / 通用的卡牌伤害上下文
    this.attackCardDamageContext = false;
    this.blazarFirstAttackUsed = false;
    this.blazarGuaranteedCrit = false;
    this.blazarFullyBlockedUsed = false;
    this.blazarLowHpUsed = false;
    // 朝日胜人：每场战斗开始 / 变身后各有一次减益免疫
    this.zearthDebuffWardUsed = false;
    // 神乐元气：每场 / 每阶段、每回合状态
    this.neosCourageUsed = false;
    this.neosFutureUsed = false;
    this.transcendMiracleUsedThisTurn = false;
    // 光石息吹：每回合首次恢复牌
    this.earthCommonSenseUsedThisTurn = false;
    // 乡秀树 / 东光太郎羁绊状态
    this.akikoWatchUsed = false;
    this.kenTurmoilUsed = false;
    this.jiroCourageUsed = false;
    this.kishidaAlienDrawUsed = false;
    this.ibukiStreetEnergyUsedThisTurn = false;
    this.uenoSupportUsed = false;
    this.uenoBombUsed = false;
    this.saoriFoodUsed = false;
    this.kenichiZatEnergyUsed = false;
    this.nambaraMotherUsed = false;
    this.nambaraBombUsed = false;
    this.izumiSwallowUsedThisTurn = false;
    this.izumiMatchUsed = false;
    this.arakakiCommandUsedThisTurn = false;
    this.kitajimaTruthUsedThisTurn = false;
    // 凑家兄弟的每回合 / 每战状态
    this.scorecardFirstDefenseUsed = false;
    this.scorecardPending = false;
    this.usedAttackCardThisTurn = false;
    this.usedDefenseCardThisTurn = false;
    this.lastCardCategory = null;
    this.siblingsTogetherUsedThisTurn = false;
    this.formSwitchBenefitUsedThisTurn = false;
    this.hasteGrantedThisTurn = false;
    this.warriorFirstLightHitUsed = false;
    this.needleCritStrengthCount = 0;
    this.smilingFlowerCount = 0;
    this.attackCardDebuffContext = false;
    this.attackCardDebuffRewarded = false;
    // 白勇三四郎·用双手改写人类的未来：一场战斗只能救一次
    this.shiroganeUsed = false;
    // 第四幕道中坠机：没有变身，本局直接结束（缘由由该幕的 noTransformText 说明）
    this.crashNoTransform = false;
    this.speedTemp = 0;
    this.turnDamageBonus = 0;
    // 赛文上司·只有一个忠告：战斗开始时的能量代价，在第一回合扣掉
    this.firstTurnEnergyPenalty = 0;
    // 本回合所有卡的费用减免（空仓战法），回合开始时归零
    this.costDown = 0;
    // 引爆器：本回合每次攻击额外造成目标炙蚀层数的伤害
    this.detonator = false;
    this.attackedThisTurn = false;
    this.defendedThisTurn = false;
    this.blockGainedThisTurn = 0;
    this.assistUsed = {};
    this.finishSettled = false;
    // MAT / TAC 新机体协战状态
    this.warheadMode = null;
    this.airo1DefenseTriggeredThisTurn = false;
    this.airo1MultiDecayPending = false;
    this.airo1MultiDecayActive = false;
    this.supersonicNoDecayPending = false;
    this.ignoreAccuracyDecayActive = false;
    this.airo2HitTypesThisTurn = {};
    this.tacOilTruckUsed = false;
    this.tacPantherUsedThisTurn = false;
    this.tacSpaceAllHitsThisTurn = 0;
    this.tacEagleCharge = 0;
    this.tacEagleFiredThisTurn = false;
    this.cardHitsThisCard = 0;
    this.cardHitsByTargetThisCard = new Map();
    this.cardAttackSegments = 0;
    this.cardMissesThisCard = 0;
    this.cardHitTargetsThisCard = new Set();
    // 夜袭队切斯特 T1：每回合首次攻击卡命中异生兽的触发回合（playerTurns）。
    this.chesterMetaFieldTurn = 0;
    // 切斯特羁绊（E2）：战斗内累计计数（跨变身保留、新战斗清零）、每回合 / 每卡标记。
    this.bondTriggeredThisCard = new Set();
    this.himeyaSeraCritCount = 0;
    this.himeyaKomonLightCardCount = 0;
    this.himeyaKirazawaEnemyHitCount = 0;
    this.chigusaKomonLightTurnCount = 0;
    this.chigusaKirazawaAnalysisTurn = -1;
    this.himeyaKirazawaShieldIgnoreTurn = -1;
    this.himeyaNagiCritShieldTurn = -1;
    this.himeyaNagiMissTurn = -1;
    this.himeyaNagiMissCount = 0;
    this.playerHpLostThisTurn = false;
    this.playingCard = null;
    // 东马快斗 / DASH：模式（跨战斗由 Run 保留）、每回合首次标记、待结算的“下一张攻击卡”加伤。
    this.dashBird1Form =
      this.mech?.id === 'dash_bird1' && run.dashBird1Form === 'melee' ? 'melee' : 'default';
    this.dashMothershipForm =
      this.mech?.id === 'dash_mothership' && run.dashMothershipForm === 'attack' ? 'attack' : 'default';
    this.cardsUsedOncePerBattle = new Set();
    // 追击卡：每张追击卡每场战斗只能触发一次（按追击卡 id 去重，变身不清）。
    this.followupUsedThisBattle = new Set();
    // 流星技术（日比野未来 / 迫水真吾）：本场解锁次数与上限、待机/生效窗口、换卡记录与幻影飞行实例。
    this.meteorUnlockUsed = 0;
    this.meteorUnlockLimit = 1;
    this.meteorPending = false;
    this.meteorActive = false;
    this.meteorSwapped = [];
    this.meteorPhantom = null;
    this.meteorPhantomSpent = false;
    // 通用“每回合首次”标记（oncePerTurn(key)）与“成功闪避”事件计数：每次 beginPlayerTurn 重置。
    this.oncePerTurnKeys = new Set();
    // 通用“每场战斗首次”标记（oncePerBattle(key)）与每回合技能卡标记：每次 start 重置。
    this.oncePerBattleKeys = new Set();
    this.usedSkillCardThisTurn = false;
    this.dodgeSuccessThisTurn = 0;
    this.dodgeSuccessTotal = 0;
    this.lastDodgeSource = null;
    this.kaitoNextAttackBonuses = [];
    this.kaitoDash1AssistTurn = -1;
    this.kaitoDashBird2AssistTurn = -1;
    this.kaitoDashBird3AssistUsed = false;
    this.kaitoCarrierAssistTurn = -1;
    this.kaitoMizukiDebuffTurn = -1;
    this.kaitoMizukiBuffedHitTurn = -1;
    this.kaitoEllyDrawTurn = -1;
    this.kaitoEllySkillTurn = -1;
    this.kaitoHijikataDefenseTurn = -1;
    this.kaitoHijikataSpecialTurn = -1;
    this.kaitoSeanSkillTurn = -1;
    this.kaitoSeanMaserTurn = -1;
    this.kaitoTomiokaSpecialTurn = -1;
    this.kaitoTomiokaMitigationTurn = -1;
    this.kaitoKibaAttackTurn = -1;
    this.kaitoKibaDefenseUsed = false;
    // 东光太郎 / 凤源新机体协战状态
    this.usedFirepowerAttackThisTurn = false;
    this.nextEnemyDodgeChances = [];
    this.zatTsubameMissUsedThisTurn = false;
    this.condorPoisonUsedThisTurn = false;
    this.enemyPhaseRunning = false;
    this.zatChemUsedThisTurn = false;
    this.macMoleUsedThisTurn = false;
    this.mac2HeliUsedThisTurn = false;
    this.mac2CrossUsedThisTurn = false;
    this.macUraniumLoaded = false;
    this.macSortieUsed = false;
    // 屏障制造器：一场战斗只挡第一下
    this.barrierUsed = false;
    // 本张卡累计造成的伤害（宇宙威托·鱼雷支援）
    this.cardDamage = 0;
    this.lastChainHits = 0;
    // 本张卡是否打出暴击（赛文·奥特十字攻击的追击条件）
    this.cardCrit = false;
    // 本回合上一张打出的卡（赛文·幻影冰斧的连招判定）
    this.lastCardId = null;
    this.prevCardId = null;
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
      awakening: plist.includes('awakening'),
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
      // 东光太郎
      boxer: plist.includes('boxer'),
      motherPhoto: plist.includes('mother_photo'),
      saveEarthNow: plist.includes('save_earth_now'),
      kitajimaBeside: plist.includes('kitajima_beside'),
      liveOnMyOwn: plist.includes('live_on_my_own'),
      // 凤源
      lionEye: plist.includes('lion_eye'),
      yourTears: plist.includes('your_tears'),
      kingMiracle: plist.includes('king_miracle'),
      seventhBrother: plist.includes('seventh_brother'),
      risingSun: plist.includes('rising_sun'),
      // 矢的猛
      wholehearted: plist.includes('wholehearted'),
      yamatoArt: plist.includes('yamato_art'),
      migrantSong: plist.includes('migrant_song'),
      memoryTeacher: plist.includes('memory_teacher'),
      liveLikeHuman: plist.includes('live_like_human'),
      // 高山我梦 & 藤宫博也
      alchemyStar: plist.includes('alchemy_star'),
      earthLight: plist.includes('earth_light'),
      oceanLight: plist.includes('ocean_light'),
      humanWill: plist.includes('human_will'),
      undyingWorld: plist.includes('undying_world'),
      // 春野武藏
      cosmosTruth: plist.includes('cosmos_truth'),
      loveIs: plist.includes('love_is'),
      gentlePower: plist.includes('gentle_power'),
      flyWithYou: plist.includes('fly_with_you'),
      believe: plist.includes('believe'),
      // 姬矢准
      warCamera: plist.includes('war_camera'),
      stoneWing: plist.includes('stone_wing'),
      fightFate: plist.includes('fight_fate'),
      lightBond: plist.includes('light_bond'),
      // 千树怜
      prometheusSon: plist.includes('prometheus_son'),
      lifeCountdown: plist.includes('life_countdown'),
      desperateCry: plist.includes('desperate_cry'),
      starBird: plist.includes('star_bird'),
      raphael: plist.includes('raphael'),
      // 东马快斗
      civilizationObserver: plist.includes('civilization_observer'),
      grabFuture: plist.includes('grab_future'),
      iAmMax: plist.includes('i_am_max'),
      // 日比野未来
      excellentRookie: plist.includes('excellent_rookie'),
      protectedSomething: plist.includes('protected_something'),
      futureDays: plist.includes('future_days'),
      flamePattern: plist.includes('flame_pattern'),
      turaygaGun: plist.includes('turayga_gun'),
      // 迫水真吾
      together: plist.includes('together'),
      heartfeltWords: plist.includes('heartfelt_words'),
      // 杰克辛多
      marsRescue: plist.includes('mars_rescue'),
      itsFree: plist.includes('its_free'),
      proudOfLife: plist.includes('proud_of_life'),
      evenIfYouWin: plist.includes('even_if_you_win'),
      fireChaosStone: plist.includes('fire_chaos_stone'),
      // 建一凯恩
      brighterThanSun: plist.includes('brighter_than_sun'),
      jujutsu: plist.includes('jujutsu'),
      openEyes: plist.includes('open_eyes'),
      // 雷蒙
      hundredMonsters: plist.includes('hundred_monsters'),
      // 礼堂光 & 翔
      lightResonance: plist.includes('light_resonance'),
      shepardonDoll: plist.includes('shepardon_doll'),
      meaningOfLife: plist.includes('meaning_of_life'),
      towardOurDream: plist.includes('toward_our_dream'),
      beyondYesterday: plist.includes('beyond_yesterday'),
      // 大空大地
      gomoraCompanion: plist.includes('gomora_companion'),
      earthNotOnlyHumans: plist.includes('earth_not_only_humans'),
      yourNameAndMine: plist.includes('your_name_and_mine'),
      bestFusion: plist.includes('best_fusion'),
      lightConnectingSkyAndEarth: plist.includes('light_connecting_sky_and_earth'),
      // 飞世优马
      believeFirst: plist.includes('believe_first'),
      lunaSolis: plist.includes('luna_solis'),
      releaseImagination: plist.includes('release_imagination'),
      myGivas: plist.includes('my_givas'),
      runYuma: plist.includes('run_yuma'),
      // 比留间弦人
      quickEscape: plist.includes('quick_escape'),
      oreGaIKu: plist.includes('ore_ga_iku'),
      firdran: plist.includes('firdran'),
      togetherWithBlazar: plist.includes('together_with_blazar'),
      iGoToo: plist.includes('i_go_too'),
      // 朝日胜人
      loveClean: plist.includes('love_clean'),
      howCouldILose: plist.includes('how_could_i_lose'),
      powerOfHeart: plist.includes('power_of_heart'),
      iHaveCourageToo: plist.includes('i_have_courage_too'),
      believeOwnStrength: plist.includes('believe_own_strength'),
      // 神乐元气
      friendsPower: plist.includes('friends_power'),
      newCenturyHero: plist.includes('new_century_hero'),
      neosCourage: plist.includes('neos_courage'),
      transcendMiracle: plist.includes('transcend_miracle'),
      forUniverseFuture: plist.includes('for_universe_future'),
      // 光石息吹
      wanderLostHome: plist.includes('wander_lost_home'),
      earthCommonSense: plist.includes('earth_common_sense'),
      battleAwakening: plist.includes('battle_awakening'),
      connectedToYou: plist.includes('connected_to_you'),
      evenLightYears: plist.includes('even_light_years'),
      // 红凯
      secondRateJustice: plist.includes('second_rate_justice'),
      holdingYourHand: plist.includes('holding_your_hand'),
      exorcismHarmonica: plist.includes('exorcism_harmonica'),
      lendMeYourPower: plist.includes('lend_me_your_power'),
      // 朝仓陆
      cantJustStandBy: plist.includes('cant_just_stand_by'),
      dongShine: plist.includes('dong_shine'),
      fateIsMine: plist.includes('fate_is_mine'),
      dontUseMyFather: plist.includes('dont_use_my_father'),
      // 伊栗贺令人
      twoTenThousandYears: plist.includes('two_ten_thousand_years'),
      familyNotWeakness: plist.includes('family_not_weakness'),
      noLimits: plist.includes('no_limits'),
      butIStillGo: plist.includes('but_i_still_go'),
      // 凑活海 & 凑勇海
      dyeMeMyColors: plist.includes('dye_me_my_colors'),
      ultramanScorecard: plist.includes('ultraman_scorecard'),
      sisterAndWitch: plist.includes('sister_and_witch'),
      becauseWeAreUltraman: plist.includes('because_we_are_ultraman'),
      threeSiblingsTogether: plist.includes('three_siblings_together'),
      // 工藤优幸
      threePersonSquad: plist.includes('three_person_squad'),
      sageOfStrength: plist.includes('sage_of_strength'),
      overlordOfWind: plist.includes('overlord_of_wind'),
      heroOfLight: plist.includes('hero_of_light'),
      fourPersonSquad: plist.includes('four_person_squad'),
      // 夏川遥辉
      secretKarate: plist.includes('secret_karate'),
      warriorsFightingStyle: plist.includes('warriors_fighting_style'),
      needleOfUniverse: plist.includes('needle_of_universe'),
      lastHero: plist.includes('last_hero'),
      // 真中剑悟
      youAreLight: plist.includes('you_are_light'),
      stillHuman: plist.includes('still_human'),
      trueUltraman: plist.includes('true_ultraman'),
      smilingFlower: plist.includes('smiling_flower'),
      // 明日见奏大
      braveWarrior: plist.includes('brave_warrior'),
      entrustedRedemption: plist.includes('entrusted_redemption'),
      crossTragedy: plist.includes('cross_tragedy'),
    };

    // 双形态机制（盖亚 & 阿古茹 / 银河 & 维克特利）：合体槽与各侧强化状态
    this.sv = 0;
    this.duoUp = {};
    this.duoMerged = false;
    this.duoSwitchGiven = false;
    this.duoUid = 0;

    this.v = {
      uid: 'vehicle',
      name: this.mech.name,
      isVehicle: true,
      hp: run.vehicleHp,
      maxHp: run.vehicleMaxHp,
      block: 0,
      energy: 0,
      energyMaxBase: this.mech.energy + ((run.bondAbilities || []).includes('furuhashi_k') ? 1 : 0),
      statuses: {},
      alive: true,
    };
    Object.setPrototypeOf(this.v, PLAYER_ACTOR_ENERGY_MAX);
    this.tiga = null;
    this.switchCount = 0; // 本回合已切换形态次数（戴拿的切换费用随次数递增）
    this.formBranch = null; // 戴拿本场已进入的形态分支：strong / miracle
    this.damageTakenThisTurn = 0; // 本回合玩家受到的伤害
    this.lastTurnDamageTaken = 0; // 上回合玩家受到的伤害

    this.enemies = encounter.enemies.map((id) => this.createEnemy(id));
    this.piles = { draw: [], hand: [], discard: [], exhaust: [] };
    this.bonds = run.bonds.map((id) => db.bonds.get(id)).filter(Boolean);
    this.buildPiles();
  }

  // 当前人间体对应的奥特曼模板（迪迦 / 戴拿）：数值、形态、牌组都从这里取。
  get ultraCfg() {
    return this.run.ultra || this.cfg.tiga;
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
      // 凤源·奥特之王的奇迹：每位敌人每场战斗仅一次（首次护盾被清零时记录）。
      kingMiracleUsed: false,
      kingMiraclePending: 0,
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
    this.applySpaceBeastSpawn(minion);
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

  // 词条回复：植物按最大耐久百分比回血（至少 1 点），其余按固定值
  regenOf(e) {
    let total = 0;
    for (const f of this.tagEffects(e)) {
      if (f.type !== 'regen') continue;
      total += f.pct ? Math.max(1, Math.floor((e.maxHp * f.amount) / 100)) : f.amount;
    }
    return total;
  }

  // 异生兽：整局累计的死亡层数，会在下一只异生兽登场时随机兑现为力量 / 能源 / 炮火。
  applySpaceBeastSpawn(e) {
    if (!e) return;
    const effect = this.tagEffects(e).find((f) => f.type === 'space_beast');
    if (!effect) return;
    const pending = Math.max(0, Math.floor(this.run.spaceBeastPending || 0));
    if (pending <= 0) return;
    this.run.spaceBeastPending = 0;
    const stats = (effect.stats || []).filter((key) => this.cfg.statuses?.[key]);
    const pool = stats.length ? stats : ['strength', 'energy', 'firepower'];
    for (let i = 0; i < pending; i++) {
      const key = this.rng.pick(pool);
      this.addStatus(e, key, 1);
      this.logMsg(`「异生兽」：${e.name} 获得 ${this.cfg.statuses?.[key]?.name || key} +1`);
    }
    // 千树怜·水原沙罗（普通）：异生兽兑现累计死亡层数强化时，当前 actor +1 战术分析；每个敌人实例仅一次。
    if (this.run.hasBond('chigusa_mizuhara') && !e.chigusaMizuharaTriggered) {
      e.chigusaMizuharaTriggered = true;
      const actor = this.actor;
      if (actor) {
        this.addStatus(actor, 'power_draw', 1);
        this.fx.push({ kind: 'bond', name: '被禁止的研究' });
        this.logMsg('「被禁止的研究」：异生兽获得累计死亡层数强化，战术分析 +1');
      }
    }
  }

  buildPiles() {
    let uid = 0;
    this.piles.draw = this.rng.shuffle(
      this.run.deck.map((c) => ({ uid: 'c' + ++uid, id: c.id, mode: 'vehicle' }))
    );
  }

  start() {
    this.logMsg(`遭遇「${this.encounter.name}」`);
    // 奥特之王的奇迹：每场战斗重置每位敌人的“首次护盾被清零”资格与待结算记录。
    for (const e of this.enemies) {
      e.kingMiracleUsed = false;
      e.kingMiraclePending = 0;
    }
    // 异生兽：先兑现上一批死亡积蓄，再结算羁绊 / 回合开始效果。
    for (const e of this.enemies) this.applySpaceBeastSpawn(e);
    this.phaseFirstUsed = new Set();
    this.pendingTurnStart = [];
    this.nextTurnDrawBonus = 0;
    this.ryokoLightCardCount = 0;
    this.silverEagleMark = null;
    this.silverFormationUsedThisTurn = false;
    this.ugmFatherVoiceUsed = false;
    this.ugmSpaceSupport65Used = false;
    this.ugmSpaceSupport30Used = false;
    this.xigSwordfishSupportUsed = false;
    this.xigGeoHackUsed = false;
    this.xigAdventureLastAttack = null;
    this.xigAdventureCopyUsed = false;
    this.xigSasakiSkillCount = 0;
    this.xigKajioAttackCount = 0;
    this.xigDanielDebuffCount = 0;
    this.xigYoshiiAttackTurnStreak = 0;
    // 切斯特羁绊的战斗内累计计数：每战清零，变身不重置。
    this.bondTriggeredThisCard = new Set();
    this.himeyaSeraCritCount = 0;
    this.himeyaKomonLightCardCount = 0;
    this.himeyaKirazawaEnemyHitCount = 0;
    this.chigusaKomonLightTurnCount = 0;
    this.chigusaKirazawaAnalysisTurn = -1;
    this.himeyaKirazawaShieldIgnoreTurn = -1;
    this.himeyaNagiCritShieldTurn = -1;
    this.himeyaNagiMissTurn = -1;
    this.himeyaNagiMissCount = 0;
    // 东马快斗 / DASH：每场战斗只清战斗内标记、已用次数与待结算加伤；跨战斗模式保留。
    this.cardsUsedOncePerBattle = new Set();
    this.followupUsedThisBattle = new Set();
    // 流星技术：新战斗不继承上一场的窗口、换卡或次数（Battle 实例本身不入档）。
    this.meteorUnlockUsed = 0;
    this.meteorUnlockLimit = 1;
    this.meteorPending = false;
    this.meteorActive = false;
    this.meteorSwapped = [];
    this.meteorPhantom = null;
    this.meteorPhantomSpent = false;
    this.oncePerTurnKeys = new Set();
    this.oncePerBattleKeys = new Set();
    this.usedSkillCardThisTurn = false;
    this.dodgeSuccessThisTurn = 0;
    this.dodgeSuccessTotal = 0;
    this.lastDodgeSource = null;
    this.kaitoNextAttackBonuses = [];
    this.kaitoDash1AssistTurn = -1;
    this.kaitoDashBird2AssistTurn = -1;
    this.kaitoDashBird3AssistUsed = false;
    this.kaitoCarrierAssistTurn = -1;
    this.kaitoMizukiDebuffTurn = -1;
    this.kaitoMizukiBuffedHitTurn = -1;
    this.kaitoEllyDrawTurn = -1;
    this.kaitoEllySkillTurn = -1;
    this.kaitoHijikataDefenseTurn = -1;
    this.kaitoHijikataSpecialTurn = -1;
    this.kaitoSeanSkillTurn = -1;
    this.kaitoSeanMaserTurn = -1;
    this.kaitoTomiokaSpecialTurn = -1;
    this.kaitoTomiokaMitigationTurn = -1;
    this.kaitoKibaAttackTurn = -1;
    this.kaitoKibaDefenseUsed = false;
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
        } else if (e.type === 'first_turn_energy') {
          this.firstTurnEnergyPenalty += e.amount || 1;
        }
      }
    }
    for (const en of this.enemies) {
      for (const f of this.tagEffects(en)) if (f.type === 'shield') this.gainBlock(en, f.amount);
    }
    // 白鸟健一·ZAT也在拼命干：开场对全体造成 4 点伤害，并恢复自身 3 点耐久
    if (this.run.hasBond('shirahata_kenichi')) {
      this.fx.push({ kind: 'bond', name: 'ZAT也在拼命干' });
      for (const en of this.aliveEnemies()) this.dealDamage(en, 4, { bond: true, sources: ['ZAT也在拼命干'] });
      this.heal(this.v, 3);
      this.logMsg('「ZAT也在拼命干」：对全体敌人造成 4 点伤害，恢复 3 点耐久');
      if (this.checkEnd()) return this.fx;
    }
    // 荒垣修平·天鲸号道具支援：开场对随机一名敌人施加 1 回合干扰
    if (this.run.hasBond('arakaki')) {
      const alive = this.aliveEnemies();
      if (alive.length) {
        const target = this.rng.pick(alive);
        this.addStatus(target, 'weak', 1);
        this.fx.push({ kind: 'bond', name: '天鲸号道具支援' });
        this.logMsg(`「天鲸号道具支援」：${target.name} 干扰 1 回合`);
      }
    }
    // 美川典子·胸针炸弹：开场对所有「宇宙」词条的敌人造成 7 点伤害
    if (this.run.hasBond('mikawa')) {
      const spaceFoes = this.aliveEnemies().filter((en) => en.tags?.includes('宇宙'));
      if (spaceFoes.length) {
        this.fx.push({ kind: 'bond', name: '胸针炸弹' });
        this.logMsg(`胸针炸弹：对 ${spaceFoes.length} 名宇宙词条的敌人造成 7 点伤害`);
        for (const en of spaceFoes) this.dealDamage(en, 7, { attack: true, type: 'firepower', sources: ['胸针炸弹'] });
        if (this.checkEnd()) return this.fx;
      }
    }
    // 吉村公三·奏响TAC之歌（进阶）：每有 1 位羁绊，开场获得 1 层炮火与 1 层能源
    if (this.run.hasBond('yoshimura') && this.hasAbility('yoshimura')) {
      const n = this.run.bonds?.length || 0;
      if (n > 0) {
        this.addStatus(this.v, 'firepower', n);
        this.addStatus(this.v, 'energy', n);
        this.fx.push({ kind: 'assist', name: '奏响TAC之歌', text: `炮火 ${n} · 能源 ${n}` });
        this.logMsg(`「奏响TAC之歌」：${n} 位羁绊，炮火 / 能源各 +${n}`);
      }
    }
    // 富士明子·加班的咖啡（进阶）：机体燃油 +2
    if (this.run.hasBond('fuji') && this.hasAbility('fuji')) {
      this.fuelMax += 2;
      this.fuel += 2;
      this.logMsg(`「加班的咖啡」：${this.labels.fuel}上限 +2`);
    }
    // 桐山薰·V3的支援：开场眩晕耐久最少的敌人
    if (this.run.hasBond('kiriyama')) {
      const alive = this.aliveEnemies();
      if (alive.length) {
        const t = alive.reduce((a, x) => (x.hp < a.hp ? x : a));
        this.addStatus(t, 'stun', 1);
        this.fx.push({ kind: 'bond', name: 'V3的支援' });
        this.logMsg(`「V3的支援」：${t.name} 眩晕 1 回合`);
      }
    }
    // 地球要靠我们人类自己来守卫（进阶）：开场 5 层炮火
    if (this.run.hasBond('kiriyama') && this.hasAbility('kiriyama')) {
      this.addStatus(this.v, 'firepower', 5);
      this.logMsg('「地球要靠我们人类自己来守卫」：炮火 +5');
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
    // 日比野未来·保护了些什么：战斗开始时 2 层护盾强化
    if (this.passives.protectedSomething) {
      this.addStatus(this.v, 'dexterity', 2);
      this.logMsg('「保护了些什么」：护盾强化 +2');
    }
    // 大空大地·朝夕相处的哥莫拉：战斗开始时 1 层护盾强化
    if (this.passives.gomoraCompanion) {
      this.addStatus(this.v, 'dexterity', 1);
      this.logMsg('「朝夕相处的哥莫拉」：护盾强化 +1');
    }
    // 工藤优幸·三人小队：战斗开始时获得 2 层力量、能源、炮火
    if (this.passives.threePersonSquad) {
      this.addStatus(this.v, 'strength', 2);
      this.addStatus(this.v, 'energy', 2);
      this.addStatus(this.v, 'firepower', 2);
      this.fx.push({ kind: 'passive', name: '三人小队' });
      this.logMsg('「三人小队」：力量 / 能源 / 炮火各 +2');
    }
    // 夏川遥辉·宇宙的针：开始战斗时获得 4 层锐视
    if (this.passives.needleOfUniverse) {
      this.addStatus(this.v, 'keen_sight', 4);
      this.fx.push({ kind: 'passive', name: '宇宙的针' });
      this.logMsg('「宇宙的针」：开场锐视 +4');
    }
    // XIO 机体协战的开场状态：必须在首次抽牌前生效，战术分析才能影响第一回合手牌。
    if (Array.isArray(this.assist?.startStatuses)) {
      for (const s of this.assist.startStatuses) {
        this.addStatus(this.v, s.status, s.amount || 1);
        this.logMsg(`${this.assist.name}：${this.cfg.statuses?.[s.status]?.name || s.status} +${s.amount || 1}`);
      }
    }
    this.beginPlayerTurn(true);
    // 比留间弦人·上吧，布莱泽！：战斗开始时，每有 1 位羁绊获得 3 点护盾
    // 放在 beginPlayerTurn 之后，避免被回合开始时的 v.block = 0 清掉。
    if (this.passives.togetherWithBlazar) {
      const n = this.run.bonds?.length || 0;
      if (n > 0) {
        this.gainBlock(this.v, n * 3);
        this.fx.push({ kind: 'passive', name: '上吧，布莱泽！' });
        this.logMsg(`「上吧，布莱泽！」：${n} 位羁绊，护盾 +${n * 3}`);
      }
    }
    // 迫水真吾·日比野未来，以及 GUYS 专属机体协战。
    this.applyMiraiShingoStartBonds();
    this.applyStartAssist();
    return this.fx;
  }

  get actor() {
    return this.phase === 'tiga' ? this.tiga : this.v;
  }

  // 冻结：只降低基础能量（最低 1），不再让玩家整回合无法行动。
  applyFreezeEnergyPenalty(actor, label) {
    if (!actor?.statuses?.freeze) return false;
    actor.energy = Math.max(1, actor.energy - 1);
    actor.statuses.freeze -= 1;
    if (actor.statuses.freeze <= 0) delete actor.statuses.freeze;
    this.logMsg(`${label}被冻结：本回合基础能量 -1（最低保留 1 点）`);
    return true;
  }

  // ---------- 回合 ----------

  beginPlayerTurn(first = false) {
    this.turn++;
    this.playerTurns++;
    this.oncePerTurnKeys.clear();
    this.usedSkillCardThisTurn = false;
    this.actionSkipped = false;
    this.dodgeSuccessThisTurn = 0;
    // 流星技术窗口只在下一次常规回合开始起止；战斗开始与 transform() 的 beginPlayerTurn(true)
    // 是同一回合内的重建，不触发窗口开始或到期。
    if (!first) {
      if (this.meteorActive) this.endMeteorWindow();
      if (this.meteorPending) this.startMeteorWindow();
    }
    // 礼堂光·谢帕顿人偶：回合数为 3 的倍数时，为自身施加 1 回合光明
    if (this.passives.shepardonDoll && this.turn % 3 === 0) {
      const self = this.actor;
      if (self) {
        this.addStatus(self, 'light', 1);
        this.logMsg('「谢帕顿人偶」：谢帕顿的灵力附身，光明 1 回合');
      }
    }
    this.lastTurnDamageTaken = this.damageTakenThisTurn;
    this.damageTakenThisTurn = 0;
    // 姬矢准·佐久田惠（进阶）：本回合（含敌方阶段）是否损失过 HP；治疗回满不抵消。
    this.playerHpLostThisTurn = false;
    this.switchCount = 0;
    // 东马快斗：上一回合未使用的“下一张攻击卡”加伤不跨回合保留。
    this.kaitoNextAttackBonuses = [];
    this.attackedThisTurn = false;
    this.defendedThisTurn = false;
    this.blockGainedThisTurn = 0;
    this.harmonicaTriggeredThisTurn = false;
    this.cardDamageBonus = 0;
    this.cardDamageBonusSources = [];
    this.attackCardsThisTurn = 0;
    this.noLimitsUsedThisTurn = false;
    this.damageHitsThisTurn = 0;
    this.stillGoUsedThisTurn = false;
    this.scorecardFirstDefenseUsed = false;
    this.scorecardPending = false;
    this.usedAttackCardThisTurn = false;
    this.usedDefenseCardThisTurn = false;
    this.lastCardCategory = null;
    this.siblingsTogetherUsedThisTurn = false;
    this.formSwitchBenefitUsedThisTurn = false;
    this.hasteGrantedThisTurn = false;
    this.needleCritStrengthCount = 0;
    this.believeFirstUsedThisTurn = false;
    this.myGivasUsedThisTurn = false;
    this.nextCardDiscount = 0;
    this.cardsPlayedThisTurn = 0;
    this.attackCardDamageContext = false;
    this.blazarGuaranteedCrit = false;
    this.transcendMiracleUsedThisTurn = false;
    this.earthCommonSenseUsedThisTurn = false;
    this.ibukiStreetEnergyUsedThisTurn = false;
    this.izumiSwallowUsedThisTurn = false;
    this.arakakiCommandUsedThisTurn = false;
    this.kitajimaTruthUsedThisTurn = false;
    // 连招类追击只看「本回合」的上一张卡
    this.lastCardId = null;
    this.prevCardId = null;
    this.costDown = 0;
    this.detonator = false;
    this.assistUsed = {};
    this.airo1DefenseTriggeredThisTurn = false;
    this.airo2HitTypesThisTurn = {};
    this.tacPantherUsedThisTurn = false;
    this.tacSpaceAllHitsThisTurn = 0;
    this.tacEagleFiredThisTurn = false;
    this.usedFirepowerAttackThisTurn = false;
    this.nextEnemyDodgeChances = [];
    this.zatTsubameMissUsedThisTurn = false;
    this.condorPoisonUsedThisTurn = false;
    this.zatChemUsedThisTurn = false;
    this.macMoleUsedThisTurn = false;
    this.mac2HeliUsedThisTurn = false;
    this.mac2CrossUsedThisTurn = false;
    this.xigPalDecayPending = false;
    this.xigPalDecayActive = false;
    this.xigPalDecayUsedThisTurn = false;
    this.xigIshiExhaustSkillUsedThisTurn = false;
    this.xigNunakiSupportUsedThisTurn = false;
    // 银色雄鹰：两种形态共享每回合一次的协战触发次数
    this.silverFormationUsedThisTurn = false;
    // 在途R-1导弹等延迟效果：在本回合开始时结算
    if (this.resolvePendingTurnStart()) return;
    const akikoWatchArmed =
      this.turn === 5 &&
      !this.akikoWatchUsed &&
      this.run.hasBond('sakata_akiko') &&
      this.hasAbility('sakata_akiko');
    const kenichiZatArmed =
      this.turn === 1 &&
      !this.kenichiZatEnergyUsed &&
      ['boss', 'final'].includes(this.encounter.kind) &&
      this.run.hasBond('shirahata_kenichi') &&
      this.hasAbility('shirahata_kenichi');
    // 上野一平·爆破预备：第 2 回合开始时引爆
    if (this.applyUenoBomb()) return;
    // F-106战斗机·多机出动：第 2 回合开始时轰炸
    if (this.tryMacSortie()) return;
    // 异次元：战斗开始的前 2 回合，每回合开始给持有者护盾
    if (this.playerTurns <= 2) {
      for (const e of this.aliveEnemies()) {
        const amt = this.tagValue(e, 'shield_turn');
        if (amt > 0) this.gainBlock(e, amt);
      }
    }
    // 木梶洋一·细胞破坏弹（进阶）：第 5 回合炸耐久最高的敌人
    if (this.turn === 5 && !this.cellBombUsed && this.run.hasBond('kaji') && this.hasAbility('kaji')) {
      this.cellBombUsed = true;
      const alive = this.aliveEnemies();
      if (alive.length) {
        const target = alive.reduce((a, x) => (x.hp > a.hp ? x : a));
        this.fx.push({ kind: 'assist', name: '细胞破坏弹', text: `20 → ${target.name}` });
        this.logMsg(`「细胞破坏弹」：第 5 回合，对 ${target.name} 造成 20 点伤害`);
        this.dealDamage(target, 20, { attack: true, type: 'firepower', sources: ['细胞破坏弹'] });
        if (this.checkEnd()) return;
      }
    }
    // 五大誓言：第五回合的一次性加成
    if (this.passives.fiveOaths && this.turn === 5 && !this.fiveOathsGiven) {
      this.fiveOathsGiven = true;
      this.addStatus(this.actor, 'strength', 5);
      this.addStatus(this.actor, 'firepower', 5);
      this.logMsg('「五大誓言」：第 5 回合，力量 / 火力各 +5');
    }
    // 凭自己的力量生存下去：最终决战的第一回合，登场即 5 层炮火
    if (this.passives.liveOnMyOwn && this.isFinal && this.turn === 1) {
      this.addStatus(this.actor, 'firepower', 5);
      this.fx.push({ kind: 'passive', name: '凭自己的力量生存下去' });
      this.logMsg('「凭自己的力量生存下去」：最终决战的第一回合，炮火 +5');
    }
    // 羁绊的回合开始效果，每个回合只结算一次（放在护盾重置之后）
    if (this.bondTurnDone !== this.turn) {
      this.bondTurnDone = this.turn;
    }
    if (this.run.hasBond('midorikawa')) {
      for (const e of this.aliveEnemies()) {
        if ((e.statuses.firepower || 0) <= 0) continue;
        e.statuses.firepower -= 1;
        if (e.statuses.firepower <= 0) delete e.statuses.firepower;
        this.fx.push({ kind: 'status', target: e.uid, status: 'firepower', amount: -1 });
      }
    }
    // 水野琢磨·情报分析：敌方每回合失去 1 层能源
    if (this.run.hasBond('mizuno')) {
      for (const e of this.aliveEnemies()) {
        if ((e.statuses.energy || 0) <= 0) continue;
        e.statuses.energy -= 1;
        if (e.statuses.energy <= 0) delete e.statuses.energy;
        this.fx.push({ kind: 'status', target: e.uid, status: 'energy', amount: -1 });
      }
    }
    // 白勇三四郎·真相不会永远被埋没：每回合 25% 消除敌方护盾
    this.shiroganeBreak();
    if (this.hasAbility('midorikawa')) this.addStatus(this.actor, 'strength', 1);
    if (this.phase === 'vehicle') {
      this.v.block = 0;
      this.speedTemp = 0;
      this.yuriannuCleanse();
      if (this.fuel <= 0) {
        // 夜袭队机体：燃料耗尽直接变身为奥特曼，不进入补给回合；
        // 只要机体耐久没归零，这种变身没有次数限制，也不按道中坠机强制结束本局。
        if (this.fuelTransform) {
          this.transform();
          return;
        }
        // 两个生命：最终战里燃油耗尽也不强制变身，撑到机体坠毁再说
        // 大山一树·地球应该靠地球人亲自来守护：燃油耗尽也不触发变身，只保留补给回合的限制。
        const noFuelTransform = this.run.hasBond('oyama_kazuki') && this.hasAbility('oyama_kazuki');
        if (this.isFinal && !this.passives.twoLives && !noFuelTransform) {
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
          this.onFuelRefilled();
        } else {
          this.refueling = true;
          this.v.energy = 0;
          this.logMsg(`—— ${this.labels.fuel}耗尽，本回合补给 ——`);
          this.fx.push({ kind: 'refuel', active: true });
          return;
        }
      } else {
        this.refueling = false;
      }
      // 夜袭队 T2 协战：必须在能量初始化 / 冻结惩罚 / 眩晕、石化、麻痹判定之前清。
      this.applyChesterMemoryClear();
      this.turnDamageBonus = 0;
      this.applyTurnStartPassives(first);
      this.v.energy = this.v.energyMax + this.desperateEnergy(this.v);
      let denied = this.applyFreezeEnergyPenalty(this.v, this.mech.name);
      this.applyFourPersonSquad();
      this.applyStillHumanEnergy();
      this.applySmilingFlower();
      // 赛文上司·只有一个忠告：第一回合能量 -1（换取 1 回合爆发）
      if (this.firstTurnEnergyPenalty) {
        const n = this.firstTurnEnergyPenalty;
        this.firstTurnEnergyPenalty = 0;
        this.v.energy = Math.max(0, this.v.energy - n);
        this.fx.push({ kind: 'assist', name: '只有一个忠告', text: `能量 -${n}` });
        this.logMsg(`「只有一个忠告」：本回合能量 -${n}`);
      }
      if (this.v.statuses.ammo) {
        this.v.energy += 1;
        this.fx.push({ kind: 'status', target: this.v.uid, status: 'ammo', amount: this.v.statuses.ammo });
        this.logMsg('弹药充足：本回合行动次数 +1');
      }
      if (this.v.statuses.stun) {
        this.v.energy = Math.min(1, this.v.energyMax);
        this.v.statuses.stun -= 1;
        if (this.v.statuses.stun <= 0) delete this.v.statuses.stun;
        this.fx.push({ kind: 'skip', target: this.v.uid, status: 'stun' });
        this.logMsg(`${this.labels.mech}处于眩晕：本回合只恢复 1 点能量`);
        denied = true;
      }
      this.applyTurnAssist();
      this.rollBecomeLight();
      if (this.v.statuses.petrify) {
        this.v.statuses.petrify -= 1;
        if (this.v.statuses.petrify <= 0) delete this.v.statuses.petrify;
        this.v.energy = 0;
        this.actionSkipped = true;
        this.fx.push({ kind: 'skip', target: this.v.uid, status: 'petrify' });
        this.logMsg(`${this.mech.name}被石化，无法行动`);
        denied = true;
      }
      // 麻痹仍会跳过行动
      for (const key of ['paralyze']) {
        if (!this.v.statuses[key]) continue;
        this.v.statuses[key] -= 1;
        if (this.v.statuses[key] <= 0) delete this.v.statuses[key];
        this.v.energy = 0;
        this.actionSkipped = true;
        this.fx.push({ kind: 'skip', target: this.v.uid, status: key });
        this.logMsg(`${this.mech.name}被麻痹，无法行动`);
        denied = true;
        break;
      }
      // 无悔的大罪：被眩晕 / 石化 / 冻结 / 麻痹时也留 2 点能量
      if (this.passives.noRegret && denied) {
        this.v.energy = Math.max(this.v.energy, 2);
        this.logMsg('「无悔的大罪」：本回合仍保留 2 点能量');
      }
      // 朝日胜人·心的力量：第 7 回合额外获得 2 点能量
      if (this.passives.powerOfHeart && this.turn === 7) {
        this.v.energy += 2;
        this.fx.push({ kind: 'passive', name: '心的力量' });
        this.logMsg('「心的力量」：第 7 回合，额外获得 2 点能量');
      }
      // 白鸟健一·忘掉父亲，忘掉泰罗：关底战第 1 回合额外获得 1 点能量
      if (kenichiZatArmed) {
        this.kenichiZatEnergyUsed = true;
        this.v.energy += 1;
        this.fx.push({ kind: 'bond', name: '忘掉父亲，忘掉泰罗' });
        this.logMsg('「忘掉父亲，忘掉泰罗」：关底战第 1 回合，能量 +1');
      }
      // 坂田秋子·送不出去的手表：第 5 回合额外获得 1 点能量
      if (akikoWatchArmed) {
        this.akikoWatchUsed = true;
        this.v.energy += 1;
        this.fx.push({ kind: 'bond', name: '送不出去的手表' });
        this.logMsg('「送不出去的手表」：第 5 回合，能量 +1');
      }
      this.logMsg(`—— 第 ${this.turn} 回合 · 剩余${this.labels.fuel} ${this.fuel} ——`);
      this.tickPoison(this.v);
      if (this.checkEnd()) return;
      const pb = this.v.statuses.power_block || 0;
      if (pb) this.gainBlock(this.v, pb);
      this.seventhMemberShield();
      const drawCount =
        this.mech.draw +
        (this.v.statuses.power_draw || 0) +
        (first && this.passives.beginning ? 3 : 0) +
        (this.passives.morningStar && this.v.hp / this.v.maxHp < 0.5 ? 2 : 0) +
        (this.passives.proudOfLife && this.v.hp / this.v.maxHp > 0.75 ? 1 : 0) +
        ((this.run.bondAbilities || []).includes('kashiwa') ? 2 : 0) +
        (akikoWatchArmed ? 1 : 0) +
        (first && this.run.hasBond('xio_rui') ? 1 : 0) +
        (this.nextTurnDrawBonus || 0);
      if (first && this.passives.beginning) this.logMsg('「一切的开始」：第一回合多抽 3 张卡');
      if (first && this.run.hasBond('xio_rui')) {
        this.fx.push({ kind: 'bond', name: '与奥特曼的合照', text: '抽 1 张牌' });
        this.logMsg('「与奥特曼的合照」：战斗开始首回合，多抽 1 张牌');
      }
      this.applyTurnBonds();
      this.drawCards(drawCount);
      this.nextTurnDrawBonus = 0;
      this.flushBonusHand();
      // 夜袭队 T3 协战：抽牌与补牌都结束后，随机减一张当前费用≥2 的攻击卡。
      this.applyChesterPrecog();
      return;
    }

    // 迪迦回合
    this.tiga.block = 0;
    this.yuriannuCleanse();
    if (this.tiga.statuses.power_block) this.gainBlock(this.tiga, this.tiga.statuses.power_block);
    this.seventhMemberShield();
    // 奥特曼是真实存在的：最后一个回合用 35% 最大耐久换 3 回合
    // 日蚀型每回合自然消耗 2 回合：用「本轮结束就会熄灭」来判断最后一回合，月神 / 日冕 / 未来仍等价于 ===1。
    if (this.passives.cosmosTruth && this.isLastTigaRound() && this.tiga.hp > this.tiga.maxHp * 0.35) {
      const cost = Math.max(1, Math.floor(this.tiga.maxHp * 0.35));
      const beforeHp = this.tiga.hp;
      this.tiga.hp = Math.max(1, this.tiga.hp - cost);
      this.markPlayerHpLoss(this.tiga, beforeHp - this.tiga.hp);
      this.tiga.turnsLeft += 3;
      this.fx.push({ kind: 'passive', name: '奥特曼是真实存在的' });
      this.logMsg(`「奥特曼是真实存在的」：燃掉 ${cost} 点耐久，换来 3 个回合`);
    }
    if (this.tiga.turnsLeft <= 0) {
      this.iwamotoBomb();
      if (this.checkEnd()) return;
      this.phase = 'lost';
      this.logMsg('光熄灭了');
      this.fx.push({ kind: 'defeat', reason: 'time' });
      return;
    }
    this.tiga.energy = this.tiga.energyMax + this.desperateEnergy(this.tiga);
    let deniedT = this.applyFreezeEnergyPenalty(this.tiga, this.run.tigaName);
    this.applyTurnStartPassives(first);
    this.applyFourPersonSquad();
    this.applyStillHumanEnergy();
    this.applySmilingFlower();
    // 形态加成：强壮型每回合护盾 / 骑士维克特利每回合光剑
    const formBonus = this.ultraCfg.forms?.[this.tiga.form] || {};
    if (formBonus.blockPerTurn) this.gainBlock(this.tiga, formBonus.blockPerTurn);
    if (formBonus.dexterityPerTurn) this.addStatus(this.tiga, 'dexterity', formBonus.dexterityPerTurn);
    if (formBonus.lightSwordPerTurn) this.addStatus(this.tiga, 'light_sword', formBonus.lightSwordPerTurn);
    if (this.tiga.statuses.ammo) {
      this.tiga.energy += 1;
      this.fx.push({ kind: 'status', target: this.tiga.uid, status: 'ammo', amount: this.tiga.statuses.ammo });
      this.logMsg(`${this.run.tigaName}弹药充足：本回合行动次数 +1`);
    }
    if (this.tiga.statuses.stun) {
      this.tiga.energy = Math.min(1, this.tiga.energy);
      this.tiga.statuses.stun -= 1;
      if (this.tiga.statuses.stun <= 0) delete this.tiga.statuses.stun;
      this.fx.push({ kind: 'skip', target: this.tiga.uid, status: 'stun' });
      this.logMsg(`${this.run.tigaName}处于眩晕：本回合只恢复 1 点能量`);
      deniedT = true;
    }
    if (this.tiga.statuses.petrify) {
      this.tiga.statuses.petrify -= 1;
      if (this.tiga.statuses.petrify <= 0) delete this.tiga.statuses.petrify;
      this.tiga.energy = 0;
      this.actionSkipped = true;
      this.fx.push({ kind: 'skip', target: this.tiga.uid, status: 'petrify' });
      this.logMsg(`${this.run.tigaName}被石化，无法行动`);
      deniedT = true;
    }
    // 麻痹仍会跳过行动
    for (const key of ['paralyze']) {
      if (!this.tiga.statuses[key]) continue;
      this.tiga.statuses[key] -= 1;
        if (this.tiga.statuses[key] <= 0) delete this.tiga.statuses[key];
        this.tiga.energy = 0;
        this.actionSkipped = true;
        this.fx.push({ kind: 'skip', target: this.tiga.uid, status: key });
      this.logMsg(`${this.run.tigaName}被麻痹，无法行动`);
      deniedT = true;
      break;
    }
    // 无悔的大罪：被眩晕 / 石化 / 冻结 / 麻痹时也留 2 点能量
    if (this.passives.noRegret && deniedT) {
      this.tiga.energy = Math.max(this.tiga.energy, 2);
      this.logMsg('「无悔的大罪」：本回合仍保留 2 点能量');
    }
    // 朝日胜人·心的力量：第 7 回合额外获得 2 点能量
    if (this.passives.powerOfHeart && this.turn === 7) {
      this.tiga.energy += 2;
      this.fx.push({ kind: 'passive', name: '心的力量' });
      this.logMsg('「心的力量」：第 7 回合，额外获得 2 点能量');
    }
    // 白鸟健一·忘掉父亲，忘掉泰罗：关底战第 1 回合额外获得 1 点能量
    if (kenichiZatArmed) {
      this.kenichiZatEnergyUsed = true;
      this.tiga.energy += 1;
      this.fx.push({ kind: 'bond', name: '忘掉父亲，忘掉泰罗' });
      this.logMsg('「忘掉父亲，忘掉泰罗」：关底战第 1 回合，能量 +1');
    }
    // 坂田秋子·送不出去的手表：第 5 回合额外获得 1 点能量
    if (akikoWatchArmed) {
      this.akikoWatchUsed = true;
      this.tiga.energy += 1;
      this.fx.push({ kind: 'bond', name: '送不出去的手表' });
      this.logMsg('「送不出去的手表」：第 5 回合，能量 +1');
    }
    this.tickPoison(this.tiga);
    if (this.checkEnd()) return;
    // 装甲板吸能会把回合数抬到上限以上，这里用 turnsMax 保证回合编号从 1 开始
    const turnNo =
      this.tiga.roundNo || Math.max(1, (this.tiga.turnsMax || this.run.tigaTurns) - this.tiga.turnsLeft + 1);
    this.logMsg(`—— ${this.run.tigaName}第 ${turnNo} 回合 · 剩余 ${this.tiga.turnsLeft} ——`);
    this.rollBecomeLight();
    this.applyTurnBonds();
    // 双形态：每回合重置切换卡；「这个世界绝不会灭亡」按敌人数积攒合体槽
    if (this.duoCfg) {
      this.duoSwitchGiven = false;
      if (this.passives.undyingWorld && !this.duoMerged) {
        const n = this.aliveEnemies().length;
        if (n > 0) {
          this.sv = Math.min(this.duoMax, this.sv + n);
          this.logMsg(`「这个世界绝不会灭亡」：敌方 ${n} 体，${this.duoLabel} ${this.sv} / ${this.duoMax}`);
          this.checkDuoFusion(false);
        }
      }
    }
    if (first && this.run.hasBond('xio_rui')) {
      this.fx.push({ kind: 'bond', name: '与奥特曼的合照', text: '抽 1 张牌' });
      this.logMsg('「与奥特曼的合照」：变身第一回合，多抽 1 张牌');
    }
    this.drawTigaHand((akikoWatchArmed ? 1 : 0) + (this.nextTurnDrawBonus || 0) + (first && this.run.hasBond('xio_rui') ? 1 : 0));
    this.nextTurnDrawBonus = 0;
    this.flushBonusHand();
  }

  endTurn() {
    if (this.phase !== 'vehicle' && this.phase !== 'tiga') return this.fx;
    // 东马快斗：结束回合后不再有可用的“下一张攻击卡”，待结算加伤作废。
    this.kaitoNextAttackBonuses = [];
    // 人工智能帕尔的待用效果只在当前回合有效，未使用也在这里清除。
    this.xigPalDecayPending = false;
    this.xigPalDecayActive = false;
    if (this.phase === 'vehicle' && this.v.energy === 0 && this.refueling) {
      // 补给回合：直接结束
    }
    // 太空七号：回合结束时先结算阿米巴侵蚀（此时手牌还在手中）
    if (this.phase === 'vehicle') this.applyAmoebaEndTurn();
    const keptHand = [];
    for (const c of this.piles.hand) {
      // 飞龙直升机回收的牌：若下回合是补给回合，保留到补给结束后再使用
      if (this.refueling && c.keepThroughRefuelTurn === this.turn) {
        keptHand.push(c);
        continue;
      }
      if (c.temp) continue;
      if (c.mode === 'tiga') this.piles.tigaDiscard.push(c);
      else this.piles.discard.push(c);
    }
    this.piles.hand = keptHand;
    const target = this.actor;
    this.decayStatuses(target);
    // 飞世优马·亚刻，释放你的想象力吧：回合结束时，每点未使用能量换 1 回合随机增益
    this.applyReleaseImaginationEndTurn(target);
    // 凑家兄弟·妹妹与美魔女：本回合用过攻击卡与防御卡，回合结束获得力量 / 能源。
    if (this.passives.sisterAndWitch && this.usedAttackCardThisTurn && this.usedDefenseCardThisTurn) {
      this.addStatus(target, 'strength', 1);
      this.addStatus(target, 'energy', 1);
      this.fx.push({ kind: 'passive', name: '妹妹与美魔女' });
      this.logMsg('「妹妹与美魔女」：本回合攻防兼备，力量 +1、能源 +1');
    }
    this.applyEndTurnBonds();
    this.stoneWingHeal(target);
    this.risingSunHeal(target);
    this.tryMacSharkShield();
    this.tryMatRocket();
    if (this.checkEnd()) return this.fx;
    // 只要肯去相信：残血敌人退场
    this.retreatWeak();
    if (this.checkEnd()) return this.fx;

    this.enemyPhase();
    // 流星技术窗口覆盖本玩家回合与随后敌方阶段；敌方阶段打完即到期（被强制变身打断也到期）。
    if (this.meteorActive) this.endMeteorWindow({ battleOver: this.phase === 'won' || this.phase === 'lost' });
    if (this.checkEnd()) return this.fx;
    // 反击只持续到本回合敌方的攻击结束
    this.decayCounter();
    this.sogaStrike();
    if (this.checkEnd()) return this.fx;
    if (this.pendingTransform) {
      // 先结算旧回合末的奥特之王的奇迹（若击杀全部敌人则直接胜利，不再变身）；之后再进入新的奥特曼回合。
      if (this.kingMiracleAtTurnEnd()) return this.fx;
      this.pendingTransform = false;
      this.transform();
      return this.fx;
    }

    if (this.phase === 'vehicle' && this.refueling) {
      this.fuel = this.fuelMax;
      this.refueling = false;
      this.fx.push({ kind: 'refuel', active: false });
      this.logMsg(`补给完成，${this.labels.fuel}已加满`);
      this.onFuelRefilled();
    } else if (this.phase === 'vehicle') {
      // 古桥茂·团一定还活着（进阶）：15% 几率本回合不消耗燃料
      if (
        this.run.hasBond('furuhashi') &&
        this.hasAbility('furuhashi') &&
        this.rng.next() * 100 < 15
      ) {
        this.fx.push({ kind: 'assist', name: '团一定还活着', text: '燃油未消耗' });
        this.logMsg('「团一定还活着」：这回合的燃料没烧掉');
      } else {
        const beforeFuel = this.fuel;
        this.fuel = Math.max(0, this.fuel - 1);
        if (beforeFuel > 0 && this.fuel === 0) this.onFuelExhausted();
      }
    }
    if (this.mg5Strike() && this.checkEnd()) return this.fx;
    if (this.phase === 'tiga') {
      const cost = this.formTurnCost();
      const before = this.tiga.turnsLeft;
      this.tiga.turnsLeft = Math.max(0, this.tiga.turnsLeft - cost);
      if (cost > 1 && this.tiga.turnsLeft !== before) {
        this.fx.push({ kind: 'turn', amount: this.tiga.turnsLeft - before });
      }
      if (this.tiga.turnsLeft <= 0) {
        this.iwamotoBomb();
        if (this.checkEnd()) return this.fx;
        // 无重力弹等回合末伤害清零的护盾也在判负前结算（击杀全部敌人则胜利）。
        if (this.kingMiracleAtTurnEnd()) return this.fx;
        this.phase = 'lost';
        this.logMsg(`${this.run.tigaName}的能量耗尽，光熄灭了`);
        this.fx.push({ kind: 'defeat', reason: 'time' });
        return this.fx;
      }
    }
    // 绝不会逃避：这一回合的所有结算都走完，仍然没有胜利才判负
    if (this.lastStand) {
      // 判负前先结算本回合已记录的奥特之王的奇迹：若结算击杀全部敌人则 phase 变 won 并返回胜利；
      // 否则才走原 lastStand 判负逻辑（不再漏掉 pending）。
      if (this.kingMiracleAtTurnEnd()) return this.fx;
      this.phase = 'lost';
      this.logMsg(`${this.lastStandActor?.name || '光'}倒下了……这一回合没能分出胜负`);
      this.fx.push({ kind: 'defeat', reason: 'last_stand' });
      return this.fx;
    }
    if (this.phase === 'vehicle' || this.phase === 'tiga') {
      // 姬矢准·佐久田惠（进阶）：完整回合（含敌方阶段）结束后，本回合未损失过 HP 才治疗。
      this.applyHimeyaSakutaEndTurnHeal();
      // 奥特之王的奇迹：在 endTurn 所有回合末效果（火箭炮 / 敌方阶段反击 / MG5 / 无重力弹等）之后、
      // 新回合 beginPlayerTurn 之前统一结算本回合记录的首次清零；击杀则直接胜利、不再开新回合。
      if (this.kingMiracleAtTurnEnd()) return this.fx;
      // 日蚀型每回合消耗 2 回合，但日志回合号仍逐回合 +1，不因 turnsLeft 跳号。
      if (this.phase === 'tiga' && this.tiga) this.tiga.roundNo = (this.tiga.roundNo || 1) + 1;
      this.beginPlayerTurn();
    }
    return this.fx;
  }

  // ---------- 出牌前伤害预览 ----------

  // 预览试算用的深拷贝：db / 模板配置只读共享，战斗、单局与敌人状态全部复制。
  // 这样预览可以复用真正的 playCard 结算，又不会改动原战斗、牌堆、特效队列与 RNG。
  _previewClone() {
    const seen = new WeakMap();
    for (const shared of [this.db, this.cfg, this.mech, this.encounter, this.ultraCfg]) {
      if (shared && typeof shared === 'object') seen.set(shared, shared);
    }
    const copy = (v) => {
      if (!v || typeof v !== 'object') return v;
      if (seen.has(v)) return seen.get(v);
      if (Array.isArray(v)) {
        const arr = [];
        seen.set(v, arr);
        for (const item of v) arr.push(copy(item));
        return arr;
      }
      if (v instanceof Map) {
        const map = new Map();
        seen.set(v, map);
        for (const [key, val] of v) map.set(copy(key), copy(val));
        return map;
      }
      if (v instanceof Set) {
        const set = new Set();
        seen.set(v, set);
        for (const val of v) set.add(copy(val));
        return set;
      }
      const out = Object.create(Object.getPrototypeOf(v));
      seen.set(v, out);
      for (const key of Object.keys(v)) out[key] = copy(v[key]);
      return out;
    };
    const sim = Object.create(Object.getPrototypeOf(this));
    seen.set(this, sim);
    for (const key of Object.keys(this)) {
      const val = this[key];
      const shared = val === this.db || val === this.cfg || val === this.mech || val === this.encounter || val === this.ultraCfg;
      sim[key] = shared ? val : copy(val);
    }
    return sim;
  }

  // 出牌前伤害预览：在状态完全相同的影子战斗里试打这张牌，只读取它对指定目标造成的伤害事件。
  // 规则：每段都按命中、不触发概率事件；普通与「全部暴击」各试算一次。
  // 必定触发的追击、协战追加、破盾追伤、引爆器等都会自然计入；随机触发的追加伤害不计。
  previewCard(index, targetUid) {
    const check = this.canPlay(index);
    if (!check.ok) return { ok: false, reason: check.reason };
    const view = check.view;
    if (!view.target) return { ok: false, reason: '这张牌不需要选择目标' };
    const target = this.enemies.find((e) => e.uid === targetUid && e.alive);
    if (!target) return { ok: false, reason: '目标不存在或已倒下' };

    const critChance = Math.max(0, this.critChanceOf(this.actor));
    // 机体多段攻击：逐段命中率只用于提示，预览数值按全部命中计算
    const hitChances = [];
    if (this.phase === 'vehicle') {
      const multiHitCard = view.type === 'attack' && this.attackSegments(view) >= 2;
      for (const e of view.effects || []) {
        if (e.type !== 'damage' && e.type !== 'damage_all') continue;
        for (let i = 0; i < (e.times || 1); i++) hitChances.push(this.hitChance(i, { multiHit: multiHitCard }));
      }
    }

    const simulate = (forceCrit) => {
      const sim = this._previewClone();
      sim.fx = [];
      sim.log = [];
      // 概率判定尽量失败，只有 100% 必定触发的通过（概率追加伤害不计）
      sim.rng.next = () => 0.999999;
      sim.hitChance = () => 1;
      sim.critChanceOf = () => (forceCrit ? 101 : 0);
      const played = sim.playCard(index, targetUid);
      const after = sim.enemies.find((e) => e.uid === targetUid);
      const hits = [];
      let hpLoss = 0;
      let blocked = 0;
      for (const f of sim.fx) {
        if (f.kind !== 'damage' || f.target !== targetUid) continue;
        hpLoss += f.amount || 0;
        blocked += f.blocked || 0;
        hits.push({
          amount: f.amount || 0,
          blocked: f.blocked || 0,
          crit: !!f.crit,
          type: f.type || 'physical',
          sources: [...(f.sources || [])],
        });
      }
      return {
        ok: !!played.ok,
        hpLoss,
        blocked,
        total: hpLoss + blocked,
        hits,
        lethal: !!after && (!after.alive || after.hp <= 0),
        hpAfter: after ? Math.max(0, after.hp) : 0,
      };
    };

    const normal = simulate(false);
    const crit = critChance > 0 ? simulate(true) : null;
    return {
      ok: normal.ok,
      cardId: view.id,
      cardName: view.name,
      targetUid,
      targetName: target.name,
      targetHp: target.hp,
      targetMaxHp: target.maxHp,
      targetBlock: target.block || 0,
      targetDef: target.def || 0,
      targetDefPct: Math.min(60, Math.round((target.def || 0) * 6)),
      critChance,
      critMultiplier: this.critMultiplier(),
      hitChances,
      normal,
      crit,
      hasDamage: normal.total > 0 || !!(crit && crit.total > 0),
      chain: (view.effects || []).some((e) => e.type === 'damage_chain'),
    };
  }

  // ---------- 出牌 ----------

  // 这张牌本回合的实际费用（空仓战法会把它压低，最低 0；戴拿的形态切换按次数递增）
  costOf(inst) {
    const view = cardView(this.db, inst);
    const base = view.cost;
    // 流星技术解禁 / 二次解禁 / 最终流星技术等不可减费牌：不吃任何普通减费，恒定为基础费用。
    if (view.unreducible) return Math.max(0, base);
    let cost = Math.max(0, base - (this.costDown || 0));
    // 天鲸号·内置化学分析室：本回合抽到的那张技能卡费用 -1
    if (inst.discountTurn === this.turn) cost = Math.max(0, cost - (inst.discount || 0));
    // 我的吉巴斯：上一张带护盾效果的牌给出的下一张减费
    if (this.nextCardDiscount) cost = Math.max(0, cost - this.nextCardDiscount);
    // 藤泽麻美·新流星技术（普通）：每场战斗首次使用特殊卡时费用 -1。
    // 叠加顺序：基础费 → 空仓战法 → 单卡折扣 → 下一张牌折扣 → 这里 → 优马第 4 张 → MAT 保底 1 费 → 形态切换涨费。
    // unreducible 已在上方早返回；未被实际打出的特殊卡不会消耗这次机会。
    if (this.fujisawaDiscountEligible(view)) cost = Math.max(0, cost - 1);
    // 跑起来，优马！：本回合第 4 张牌费用 -1
    if (this.passives.runYuma && this.cardsPlayedThisTurn === 3) cost = Math.max(0, cost - 1);
    // 向勇敢的 MAT 战士致敬：燃油将尽、或奥特曼最后一个回合，所有卡只花 1 点
    if (this.passives.matSalute) {
      const fuelLow = this.phase === 'vehicle' && this.fuel <= 1;
      const tigaLast = this.isLastTigaRound();
      if (fuelLow || tigaLast) cost = Math.min(cost, 1);
    }
    const ramp = this.ultraCfg.switchRamp || 0;
    if (ramp && (view.effects || []).some((e) => e.type === 'switch_form')) {
      cost += this.switchCount * ramp;
    }
    return cost;
  }

  canPlay(index) {
    if (this.phase !== 'vehicle' && this.phase !== 'tiga') return { ok: false, reason: '战斗已结束' };
    if (this.actionSkipped) return { ok: false, reason: '本回合被控制，无法行动' };
    if (this.phase === 'vehicle' && this.refueling) return { ok: false, reason: '补给中，无法行动' };
    const inst = this.piles.hand[index];
    if (!inst) return { ok: false, reason: '没有这张牌' };
    const view = this.viewCard(inst);
    if (view.unplayable) return { ok: false, reason: '这张牌无法使用', view };
    const cost = this.costOf(inst);
    const actor = this.actor;
    // 流星技术解禁：由本场次数（默认 1 次，二次解禁后最多 2 次）门控，不依赖普通 oncePerBattle 集合；
    // 同一时间只允许一个待机 / 生效窗口，避免两次解禁叠成同一窗口或丢次数。
    const meteorUnlockCard = (view.effects || []).some((e) => e.type === 'meteor_unlock');
    if (meteorUnlockCard) {
      if (this.meteorActive || this.meteorPending) {
        return { ok: false, reason: '流星技术已处于待机或生效状态', view, cost };
      }
      if (this.meteorUnlockUsed >= this.meteorUnlockLimit) {
        return { ok: false, reason: '流星技术解禁次数已用尽', view, cost };
      }
    }
    if (view.minHp != null && actor.hp < view.minHp) {
      return { ok: false, reason: `耐久不足 ${view.minHp} 点`, view, cost };
    }
    if (view.minFuel != null && this.phase === 'vehicle' && this.fuel < view.minFuel) {
      return { ok: false, reason: `剩余${this.labels.fuel}不足 ${view.minFuel} 点`, view, cost };
    }
    if (view.oncePerBattle && !meteorUnlockCard && this.cardsUsedOncePerBattle?.has(view.id)) {
      return { ok: false, reason: '每场战斗限用一次，本场已使用过', view, cost };
    }
    const switchEffect = (view.effects || []).find((e) => e.type === 'switch_form');
    if (switchEffect && this.phase === 'tiga' && !this.canSwitchTo(switchEffect.form)) {
      return { ok: false, reason: '本场已锁定另一种形态', view, cost };
    }
    if (cost > actor.energy) return { ok: false, reason: '能量不足', view, cost };
    return { ok: true, view, cost };
  }

  playCard(index, targetUid) {
    this.digBonusUsed = false;
    const check = this.canPlay(index);
    if (!check.ok) return check;
    const inst = this.piles.hand[index];
    this.playingCard = inst;
    if (inst.meteorPhantom) this.meteorPhantomSpent = true;
    let view = check.view;
    // 东马快斗：本张攻击卡若已挂有“下一张攻击卡额外造成 N 点伤害”，先取出并在结算后兑现。
    let kaitoAttackBonuses = [];
    this.playingView = view;
    const actor = this.actor;
    const category = this.cardCategory(view);
    const previousCategory = this.lastCardCategory;
    // 藤泽麻美·新流星技术：costOf 已给出本场首次特殊卡减费时，实际打出才消耗本场机会。
    if (this.fujisawaDiscountEligible(view)) this.oncePerBattle('sakomizu_fujisawa_discount');
    if (view.type === 'skill') this.usedSkillCardThisTurn = true;
    if (category === 'attack' && this.cardHasFirepowerDamage(view)) this.usedFirepowerAttackThisTurn = true;
    // 机体协战：下一张多段攻击卡的命中衰减修正
    const multiHitAttackCard =
      this.phase === 'vehicle' && view.type === 'attack' && this.attackSegments(view) >= 2;
    this.airo1MultiDecayActive = false;
    this.ignoreAccuracyDecayActive = false;
    if (multiHitAttackCard) {
      if (this.airo1MultiDecayPending) {
        this.airo1MultiDecayActive = true;
        this.airo1MultiDecayPending = false;
        this.fx.push({ kind: 'assist', id: 'mat_tank_cover', name: this.assist?.name || 'MAT战车掩护', text: '连射命中衰减 -15%' });
        this.logMsg('「MAT战车掩护」：这张多段攻击卡的连射命中衰减降低 15 个百分点');
      }
      if (this.supersonicNoDecayPending) {
        this.ignoreAccuracyDecayActive = true;
        this.supersonicNoDecayPending = false;
        this.fx.push({ kind: 'assist', name: '超音速飞行', text: '不受连射命中衰减影响' });
        this.logMsg('「超音速飞行」：这张多段攻击卡不受连射命中衰减影响');
      }
    }
    // 冒险号：记录人类机体阶段最后使用的一张非消耗攻击卡。
    if (this.phase === 'vehicle' && view.type === 'attack' && !view.exhaust) {
      this.xigAdventureLastAttack = view.id;
    }
    // 希格战斗机EX·人工智能帕尔：下一张攻击卡消费待用效果；只对多段攻击生效。
    this.xigPalDecayActive = false;
    if (this.phase === 'vehicle' && view.type === 'attack' && this.xigPalDecayPending) {
      this.xigPalDecayPending = false;
      if (multiHitAttackCard) {
        this.xigPalDecayActive = true;
        this.fx.push({ kind: 'assist', id: 'xig_pal_ai', name: this.assist?.name || '人工智能帕尔', text: '连射命中衰减 -10%' });
        this.logMsg('「人工智能帕尔」：这张多段攻击卡的连射命中衰减降低 10 个百分点');
      } else {
        this.fx.push({ kind: 'assist', id: 'xig_pal_ai', name: this.assist?.name || '人工智能帕尔', text: '单段攻击 · 效果移除' });
        this.logMsg('「人工智能帕尔」：下一张攻击卡为单段攻击，效果移除');
      }
    }
    // 记录连招顺序，并清空本张卡的暴击标记（追击条件要用）
    this.prevCardId = this.lastCardId;
    this.lastCardId = view.id;
    this.cardCrit = false;
    actor.energy -= check.cost != null ? check.cost : view.cost;
    // 每场战斗限用一次的卡：成功进入出牌结算即记为已使用（消耗标签另行进消耗堆）。
    if (view.oncePerBattle) this.cardsUsedOncePerBattle.add(view.id);
    // 流星技术解禁：成功出牌即计一次本场使用（默认 1 次，二次解禁后上限 2 次）。
    if ((view.effects || []).some((e) => e.type === 'meteor_unlock')) this.meteorUnlockUsed += 1;
    // 我的吉巴斯给的下一张减费只作用一张牌，打出去后清空
    if (this.nextCardDiscount) this.nextCardDiscount = 0;
    this.piles.hand.splice(index, 1);
    this.fx.push({ kind: 'card', card: view.name });
    this.logMsg(`使用「${view.name}」`);
    // 光石息吹·链接：每次使用卡牌时恢复最大耐久 0.5%
    this.applyLinkHeal();

    let target = null;
    if (view.target) {
      target = this.enemies.find((e) => e.uid === targetUid && e.alive);
      if (!target) target = this.aliveEnemies()[0];
    }
    this.lastChainHits = 0;
    // 一张卡造成的累计伤害归零（宇宙威托·鱼雷支援）
    this.cardDamage = 0;
    this.cardHitsThisCard = 0;
    this.cardHitsByTargetThisCard = new Map();
    this.cardMissesThisCard = 0;
    this.cardHitTargetsThisCard = new Set();
    this.bondTriggeredThisCard = new Set();
    if (view.type === 'attack' && this.kaitoNextAttackBonuses.length) {
      kaitoAttackBonuses = this.kaitoNextAttackBonuses;
      this.kaitoNextAttackBonuses = [];
    }
    // 计算攻击 / 防御卡相关被动；防御卡按非攻击的护盾卡计算（攻击卡即使带护盾也只算攻击卡）。
    if (category === 'attack') this.usedAttackCardThisTurn = true;
    if (category === 'defense') this.usedDefenseCardThisTurn = true;
    const siblingPair =
      this.passives.threeSiblingsTogether &&
      !this.siblingsTogetherUsedThisTurn &&
      ((previousCategory === 'attack' && category === 'defense') ||
        (previousCategory === 'defense' && category === 'attack'));
    if (this.passives.ultramanScorecard) {
      if (category === 'defense' && !this.scorecardFirstDefenseUsed) {
        this.scorecardFirstDefenseUsed = true;
        this.scorecardPending = true;
        this.fx.push({ kind: 'passive', name: '奥特曼的打分表' });
        this.logMsg('「奥特曼的打分表」：首次使用防御卡，下一张攻击卡将追击 5 点伤害');
      }
    }
    const scorecardFollowup =
      this.passives.ultramanScorecard && category === 'attack' && this.scorecardPending;
    if (scorecardFollowup) this.scorecardPending = false;
    this.lastCardCategory = category;
    // 卡牌级增伤只在当前这张牌生效（第三张攻击卡、切换后的下一张攻击卡，以及每回合首张多段卡）。
    this.cardDamageBonus = 0;
    this.cardDamageBonusSources = [];
    if (view.type === 'attack') {
      this.attackCardsThisTurn++;
      if (this.passives.cantJustStandBy && this.attackCardsThisTurn === 3) {
        this.cardDamageBonus += 5;
        this.cardDamageBonusSources.push('遇到事情不能坐以待毙');
        this.fx.push({ kind: 'passive', name: '遇到事情不能坐以待毙' });
        this.logMsg('「遇到事情不能坐以待毙」：本回合第 3 张攻击卡伤害 +5');
      }
      if (this.lendMePowerPending) {
        const bondPower = this.run.bondAbilities?.length || 0;
        this.lendMePowerPending = false;
        if (bondPower > 0) {
          this.cardDamageBonus += bondPower;
          this.cardDamageBonusSources.push('羁绊之力，借我一用');
          this.fx.push({ kind: 'passive', name: '羁绊之力，借我一用' });
          this.logMsg(`「羁绊之力，借我一用」：这张攻击卡伤害 +${bondPower}`);
        }
      }
    }
    // 姬矢准·孤门一辉（普通）：每使用 5 张光线攻击卡（按出牌次数，不按段数），当前 actor 获得 1 回合光明。
    if (
      this.run.hasBond('himeya_komon') &&
      view.type === 'attack' &&
      view.damageType === 'light'
    ) {
      this.himeyaKomonLightCardCount += 1;
      if (this.himeyaKomonLightCardCount % 5 === 0) {
        const actor = this.actor;
        if (actor) {
          this.addStatus(actor, 'light', 1);
          this.fx.push({ kind: 'bond', name: '寻找光的意义' });
          this.logMsg('「寻找光的意义」：累计使用 5 张光线攻击卡，获得 1 回合光明');
        }
      }
    }
    const isFirepowerAttack = view.type === 'attack' && view.damageType === 'firepower';
    const multiEnemyAtPlay = this.aliveEnemies().length > 1;
    // 光太郎羁绊：按“本回合 / 本场战斗第一张炮火攻击卡”的时机分别计数
    const izumiSwallowNow =
      isFirepowerAttack && this.run.hasBond('izumi') && !this.izumiSwallowUsedThisTurn;
    if (izumiSwallowNow) this.izumiSwallowUsedThisTurn = true;
    const izumiMatchNow =
      isFirepowerAttack &&
      this.run.hasBond('izumi') &&
      this.hasAbility('izumi') &&
      !this.izumiMatchUsed;
    if (izumiMatchNow) {
      this.izumiMatchUsed = true;
      const cur = this.actor;
      if (cur) {
        this.addStatus(cur, 'light', 1);
        this.fx.push({ kind: 'bond', name: '圣诞的火柴' });
        this.logMsg('「圣诞的火柴」：第一次炮火攻击卡，获得 1 回合光明');
      }
    }
    const ibukiEnergyNow =
      view.type === 'attack' &&
      multiEnemyAtPlay &&
      this.attackCardsThisTurn === 1 &&
      this.run.hasBond('ibuki') &&
      this.hasAbility('ibuki') &&
      !this.ibukiStreetEnergyUsedThisTurn;
    if (ibukiEnergyNow) this.ibukiStreetEnergyUsedThisTurn = true;
    const arakakiCommandNow =
      isFirepowerAttack &&
      this.run.hasBond('arakaki') &&
      this.hasAbility('arakaki') &&
      !this.arakakiCommandUsedThisTurn;
    if (arakakiCommandNow) this.arakakiCommandUsedThisTurn = true;
    const kitajimaTruthNow =
      isFirepowerAttack &&
      this.run.hasBond('kitajima') &&
      this.hasAbility('kitajima') &&
      !this.kitajimaTruthUsedThisTurn;
    if (kitajimaTruthNow) this.kitajimaTruthUsedThisTurn = true;
    let kitajimaTriggeredThisCard = false;
    if (this.passives.noLimits && view.type === 'attack' && !this.noLimitsUsedThisTurn) {
      const damageTypes = ['damage', 'damage_all', 'damage_random', 'damage_pierce', 'silver_eagle_dash'];
      const effects = view.effects || [];
      const segments = this.attackSegments(view);
      const firstDamage = effects.findIndex((e) => damageTypes.includes(e.type));
      if (segments >= 2 && firstDamage >= 0) {
        view = {
          ...view,
          effects: effects.map((e, i) => (i === firstDamage ? { ...e, times: (e.times || 1) + 1 } : e)),
        };
        this.noLimitsUsedThisTurn = true;
        this.fx.push({ kind: 'passive', name: '我是没有极限的' });
        this.logMsg(`「我是没有极限的」：${view.name}额外增加 1 段攻击`);
      }
    }
    // 岚大助·不要射击，岚（进阶）：单段攻击卡伤害 +1
    this.cardSingleHit = this.isSingleHitAttack(view);
    // 本卡的总攻击伤害段数（含「我是没有极限的」追加段），供 requireAllHits 判定。
    this.cardAttackSegments = this.attackSegments(view);
    // 比留间弦人 / 通用：当前正在结算的是不是攻击卡伤害
    const prevCardDamageContext = this.attackCardDamageContext;
    this.attackCardDamageContext = view.type === 'attack';
    if (this.passives.oreGaIKu && view.type === 'attack' && !this.blazarFirstAttackUsed) {
      this.blazarFirstAttackUsed = true;
      this.blazarGuaranteedCrit = true;
      this.fx.push({ kind: 'passive', name: '我去解决' });
      this.logMsg('「我去解决」：本场战斗第一张攻击卡必定暴击');
    }
    // 明日见奏大·勇敢的战士啊：只统计当前这张攻击卡自身施加的不良状态。
    const prevDebuffContext = this.attackCardDebuffContext;
    this.attackCardDebuffContext = view.type === 'attack';
    this.attackCardDebuffRewarded = false;
    const followupEnemyStatusBefore =
      view.followup?.require?.enemyStatus
        ? !!(target && target.alive && (target.statuses?.[view.followup.require.enemyStatus] || 0) > 0)
        : null;
    this.applyEffects(view, target);
    this.attackCardDebuffContext = prevDebuffContext;
    this.applyKaitoPendingAttackBonuses(kaitoAttackBonuses, view, target);
    // 神乐元气·朋友的力量：本回合第一张攻击卡造成伤害后追加速度差 ×2
    this.applyFriendsPower(view, target, this.cardDamage > 0);
    // 鸭嘴兽装载机支援：多段攻击卡全部攻击段命中时获得炮火
    if (
      this.phase === 'vehicle' &&
      this.assistId() === 'tac_platypus' &&
      view.type === 'attack' &&
      this.attackSegments(view) >= 2 &&
      this.cardHitsThisCard > 0 &&
      this.cardMissesThisCard === 0 &&
      this.tacSpaceAllHitsThisTurn < 2
    ) {
      this.tacSpaceAllHitsThisTurn += 1;
      const cur = this.actor;
      if (cur) {
        this.addStatus(cur, 'firepower', 2);
        this.fx.push({ kind: 'assist', id: 'tac_platypus', name: this.assist.name, text: '多段全中 · 炮火 +2' });
        this.logMsg('「鸭嘴兽装载机支援」：多段攻击全部命中，炮火 +2');
      }
    }
    // MAT战车掩护：每回合首次使用防御卡后，准备下一张多段攻击卡的衰减减免
    if (
      this.phase === 'vehicle' &&
      this.assistId() === 'mat_tank_cover' &&
      category === 'defense' &&
      !this.airo1DefenseTriggeredThisTurn
    ) {
      this.airo1DefenseTriggeredThisTurn = true;
      this.airo1MultiDecayPending = true;
      this.fx.push({ kind: 'assist', id: 'mat_tank_cover', name: this.assist.name, text: '下一张多段攻击衰减 -15%' });
      this.logMsg('「MAT战车掩护」：首次使用防御卡，下一张多段攻击卡的连射命中衰减降低 15 个百分点');
    }
    // 森山泉·燕子号炮火打击：本回合第一张炮火攻击卡追加 2 点火伤
    if (izumiSwallowNow) this.applyIzumiSwallow(target);
    // MAC直升机道具运输 / α号与β号交叉掩护
    this.tryMac2HeliAssist(view);
    this.tryMac2CrossAssist(view);
    // 凑家兄弟·奥特曼的打分表：首次防御卡后的下一张攻击卡追加一次 5 点追击。
    if (scorecardFollowup) {
      const follow = this.resolveTarget(target);
      if (follow) {
        this.fx.push({ kind: 'passive', name: '奥特曼的打分表' });
        this.logMsg(`「奥特曼的打分表」：追击${follow.name}，造成 5 点伤害`);
        this.dealDamage(follow, 5, {
          attack: true,
          type: view.damageType || 'physical',
          sources: ['奥特曼的打分表'],
        });
      }
    }
    // 飞鹰解体攻击：多段卡额外打一次「机体速度」的物理伤害
    this.tryHawkBreak(view, target);
    // 北岛在旁边：火力攻击的卡牌有 25% 几率额外使用一次（不耗能量、只多打一次）
    if (
      this.passives.kitajimaBeside &&
      view.type === 'attack' &&
      view.damageType === 'firepower' &&
      this.aliveEnemies().length &&
      this.rng.next() * 100 < 25
    ) {
      kitajimaTriggeredThisCard = true;
      this.fx.push({ kind: 'passive', name: '北岛在旁边' });
      this.logMsg(`「北岛在旁边」：${view.name}再来一次`);
      this.applyEffects(view, target);
    }
    // 特殊航潜艇鱼雷支援：单张卡造成 25 点以上伤害时，获得 3 层炮火
    if (this.assistId() === 'torpedo' && this.cardDamage > 25) {
      this.addStatus(this.v, 'firepower', 3);
      this.fx.push({ kind: 'assist', id: 'torpedo', name: this.assist.name, text: '鱼雷支援 · 炮火 +3' });
      this.logMsg(`特殊航潜艇鱼雷支援：${view.name}造成 ${this.cardDamage} 点伤害，炮火 +3`);
    }
    // 因温柔而生的力量：每张攻击卡只判定一次
    if (
      this.passives.gentlePower &&
      view.type === 'attack' &&
      this.aliveEnemies().length > 1 &&
      this.rng.next() * 100 < 15
    ) {
      const picked = target && target.alive ? target : this.rng.pick(this.aliveEnemies());
      if (picked) {
        this.addStatus(picked, 'ally', 1);
        this.fx.push({ kind: 'passive', name: '因温柔而生的力量' });
        this.logMsg(`「因温柔而生的力量」：${picked.name} 倒戈 1 回合`);
      }
    }
    // 奥特曼太强了：使用物理伤害卡时，得到 1 力量 1 能源
    if (this.passives.tooStrong && view.damageType === 'physical') {
      const cur = this.actor;
      if (cur) {
        this.addStatus(cur, 'strength', 1);
        this.addStatus(cur, 'energy', 1);
        this.logMsg('「奥特曼太强了」：力量 / 能源各 +1');
      }
    }
    // 工藤优幸：力之贤者 / 风之霸者 / 光之勇者
    this.applyElementCardPassive(view);
    // 矢的猛羁绊：光线攻击卡（星凉子）
    this.applyYamatoCardBonds(view);
    // 火焰的图案：使用攻击卡时，40% 几率对敌方施加 1 层炙蚀
    if (this.passives.flamePattern && view.type === 'attack' && this.aliveEnemies().length && this.rng.next() * 100 < 40) {
      const t = this.resolveTarget(target);
      if (t) {
        this.addStatus(t, 'poison', 1);
        this.fx.push({ kind: 'passive', name: '火焰的图案' });
        this.logMsg(`「火焰的图案」：${t.name} 炙蚀 +1`);
      }
    }
    // 必定暴击只作用于本张攻击卡本体，不带给追击卡
    this.blazarGuaranteedCrit = false;
    if (this.phase === 'tiga' || this.phase === 'vehicle') this.resolveFollowup(view, target, followupEnemyStatusBefore);
    this.attackCardDamageContext = prevCardDamageContext;
    // 凑家兄弟·三兄妹同心协力：本回合首次连续打出不同类别的攻击卡与防御卡。
    if (siblingPair) {
      this.siblingsTogetherUsedThisTurn = true;
      const cur = this.actor;
      if (cur) {
        cur.energy += 1;
        this.addStatus(cur, 'strength', 2);
        this.addStatus(cur, 'energy', 2);
        this.fx.push({ kind: 'passive', name: '三兄妹同心协力' });
        this.logMsg('「三兄妹同心协力」：恢复 1 点能量，力量 +2、能源 +2');
      }
    }
    // 神乐元气·超越奇迹：每回合首次连续打出两张攻击卡时获得 1 层加速
    if (
      this.passives.transcendMiracle &&
      !this.transcendMiracleUsedThisTurn &&
      category === 'attack' &&
      previousCategory === 'attack'
    ) {
      this.transcendMiracleUsedThisTurn = true;
      const cur = this.actor;
      if (cur) {
        this.addStatus(cur, 'haste', 1);
        this.fx.push({ kind: 'passive', name: '超越奇迹' });
        this.logMsg('「超越奇迹」：连续打出两张攻击卡，加速 +1');
      }
    }
    // 飞世优马·我的吉巴斯：每回合首次打出带护盾效果的牌后，下一张牌费用 -1
    if (
      this.passives.myGivas &&
      !this.myGivasUsedThisTurn &&
      (view.effects || []).some((e) => e.type === 'block')
    ) {
      this.myGivasUsedThisTurn = true;
      this.nextCardDiscount = (this.nextCardDiscount || 0) + 1;
      this.fx.push({ kind: 'passive', name: '我的吉巴斯' });
      this.logMsg('「我的吉巴斯」：本回合下一张牌费用 -1');
    }
    // 飞世优马·首先，要去相信：每回合首次打出 0 费牌后抽 1 张牌
    if (this.passives.believeFirst && !this.believeFirstUsedThisTurn && check.cost === 0) {
      this.believeFirstUsedThisTurn = true;
      this.fx.push({ kind: 'passive', name: '首先，要去相信' });
      this.logMsg('「首先，要去相信」：抽 1 张牌');
      this.drawCards(1);
    }
    // 乡秀树 / 光太郎羁绊的炮火卡后续效果
    if (ibukiEnergyNow) {
      const cur = this.actor;
      if (cur) {
        cur.energy += 1;
        this.fx.push({ kind: 'bond', name: '大街上已经乱糟糟的了' });
        this.logMsg('「大街上已经乱糟糟的了」：多敌时首次攻击卡，能量 +1');
      }
    }
    if (arakakiCommandNow) {
      this.drawCards(1);
      this.fx.push({ kind: 'bond', name: '战阵指挥' });
      this.logMsg('「战阵指挥」：首次炮火攻击卡后，抽 1 张牌');
    }
    if (kitajimaTruthNow) {
      const cur = this.actor;
      if (cur) {
        this.addStatus(cur, 'firepower', 1);
        this.fx.push({ kind: 'bond', name: '地球是真理的故乡' });
        this.logMsg('「地球是真理的故乡」：首次炮火攻击卡后，炮火 +1');
        if (kitajimaTriggeredThisCard) {
          this.drawCards(1);
          this.logMsg('「地球是真理的故乡」：北岛在旁边触发，抽 1 张牌');
        }
      }
    }
    this.applyXigCardUse(view, target);
    this.xigPalDecayActive = false;
    // 东马快斗羁绊：护盾与“下一张攻击卡”类效果在卡牌效果结算后触发。
    this.applyKaitoCardUseBonds(view, category);
    // 日比野未来 / 迫水真吾羁绊的“使用卡牌后”触发（在卡牌效果结算后读取实际形态 / 手牌）。
    this.applyMiraiShingoCardUseBonds(view, category);
    // 春野武藏羁绊的“使用卡牌后”触发：风吹① / 土井原① / 土井原②（需实际支付的 check.cost）。
    this.applyMusashiCardUseBonds(view, category, check);
    this.cardsPlayedThisTurn += 1;
    if (inst.temp) {
      // 每回合临时生成的切换卡不进牌堆（切换时牌堆整体重置）
    } else if (inst.mode === 'tiga') {
      // 奥特曼形态的卡池循环使用：打出的卡回到专属弃牌堆，抽空后洗回
      if (view.exhaust) this.piles.exhaust.push(inst);
      else this.piles.tigaDiscard.push(inst);
    } else if (view.exhaust || view.type === 'power') this.piles.exhaust.push(inst);
    else this.piles.discard.push(inst);
    this.cardSingleHit = false;
    this.cardDamageBonus = 0;
    this.cardDamageBonusSources = [];
    this.airo1MultiDecayActive = false;
    this.ignoreAccuracyDecayActive = false;
    this.playingCard = null;
    this.playingView = null;
    this.checkEnd();
    return { ok: true, view };
  }

  // 本次攻击卡的伤害段数（与飞鹰解体、极限之类的判定保持一致）。
  attackSegments(view) {
    const damageTypes = ['damage', 'damage_all', 'damage_random', 'damage_pierce', 'silver_eagle_dash'];
    return (view?.effects || [])
      .filter((e) => damageTypes.includes(e.type))
      .reduce((n, e) => n + (e.times || 1), 0);
  }

  // 卡牌类别：攻击卡按 type=attack；防御卡由 type=defense 或带护盾效果的非攻击卡担任。
  cardCategory(view) {
    if (!view) return 'other';
    if (view.type === 'attack') return 'attack';
    if (view.type === 'defense') return 'defense';
    if ((view.effects || []).some((e) => e.type === 'block')) return 'defense';
    return 'other';
  }

  // 单段攻击卡：只有一段伤害（不含多段 / 群攻多段）
  isSingleHitAttack(view) {
    const dmg = (view.effects || []).filter((e) =>
      ['damage', 'damage_all', 'damage_random', 'damage_pierce', 'damage_salvo', 'silver_eagle_dash'].includes(e.type)
    );
    if (dmg.length !== 1) return false;
    return (dmg[0].times || 1) === 1;
  }

  // 追击：卡牌满足条件时，立刻自动追加打出另一张卡（不消耗能量、不进牌堆）
  resolveFollowup(view, target, preEnemyStatusOk = null) {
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
    if (need.enemyStatus) {
      const hasStatus =
        preEnemyStatusOk != null
          ? preEnemyStatusOk
          : !!(target && target.alive && (target.statuses?.[need.enemyStatus] || 0) > 0);
      if (!hasStatus) return;
    }
    if (need.speedAbove != null && !(this.actorSpeed() > need.speedAbove)) return;
    if (need.energyAbove != null) {
      // 初代·千兆斯派修姆：自身「能源」层数严格大于该值才追击
      const me = this.actor;
      if (!me || (me.statuses?.energy || 0) <= need.energyAbove) return;
    }
    if (need.chainHitsAbove != null && !((this.lastChainHits || 0) > need.chainHitsAbove)) return;
    if (need.protagonist) {
      const list = Array.isArray(need.protagonist) ? need.protagonist : [need.protagonist];
      if (!list.includes(this.run.protagonist)) return;
    }
    // 「进阶羁绊大于 N 条」类条件：严格大于 need.advancedBondsAbove。
    if (need.advancedBondsAbove != null && !((this.run.bondAbilities?.length || 0) > need.advancedBondsAbove)) return;
    // 必须同时已招募普通羁绊并解锁同一 id 的进阶能力。
    if (need.advancedBond) {
      const id = need.advancedBond;
      if (!this.run.hasBond(id) || !this.hasAbility(id)) return;
    }
    if (need.fourBrothersPassive3 && !this.run.fourBrothersPassive3) return;
    // 赛文·奥特十字攻击：这张卡要打出暴击
    if (need.crit && !this.cardCrit) return;
    // 赛文·头镖撞击战法：持续回合处于最大值（或更高）
    if (need.turnsFull && (!this.tiga || this.tiga.turnsLeft < (this.tiga.turnsMax || 0))) return;
    // 赛文·幻影冰斧：本回合连续两张都是冰斧卡
    if (need.sameIceAx && !this.isIceAxChain(view.id)) return;
    if (!this.db.cards.get(f.card)) return;
    // 每张追击卡每场战斗仅触发一次；同一追击卡 id 的多次条件机会共享这一次（如两张冰斧 → 同一张幻影冰斧）。
    if (this.followupUsedThisBattle.has(f.card)) return;
    this.followupUsedThisBattle.add(f.card);
    this.triggerFollowupCard(f.card, target);
  }

  // 直接执行一张追击卡（不经过 followupUsedThisBattle，供“每次触发时几率追击”的羁绊使用）。
  triggerFollowupCard(cardId, target) {
    if (!this.db.cards.get(cardId)) return false;
    const fv = cardView(this.db, { id: cardId });
    this.fx.push({ kind: 'followup', name: fv.name });
    this.logMsg(`追击「${fv.name}」`);
    const savedSingle = this.cardSingleHit;
    this.cardSingleHit = this.isSingleHitAttack(fv);
    const prevAttackContext = this.attackCardDamageContext;
    this.attackCardDamageContext = fv.type === 'attack';
    this.applyEffects(fv, this.resolveTarget(target));
    this.attackCardDamageContext = prevAttackContext;
    this.cardSingleHit = savedSingle;
    return true;
  }

  // 赛文·幻影冰斧：本回合连续使用的两张卡都是冰斧劈砍 / 冰斧念力切割
  isIceAxChain(id) {
    const axes = ['s_ice_axe', 's_psycho_axe'];
    return axes.includes(id) && axes.includes(this.prevCardId || '');
  }

  // 奥特曼当前速度（空中型 +1，加速 / 凝滞会改变有效速度）
  actorSpeed() {
    if (!this.tiga) return 0;
    const st = this.tiga.statuses || {};
    return this.tiga.speed + (this.tiga.form === 'sky' ? 1 : 0) + (st.haste || 0) - (st.stall || 0) - (st.imbalance ? 1 : 0);
  }

  // 当前行动者的有效速度：机体取机体速度、速度临时值、速度类羁绊和加速 / 凝滞。
  playerSpeed() {
    if (this.phase === 'vehicle' && this.v) {
      const st = this.v.statuses || {};
      return (
        this.run.speedTotal +
        (this.speedTemp || 0) +
        this.bondSpeed() +
        (st.haste || 0) -
        (st.stall || 0) -
        (st.imbalance ? 1 : 0)
      );
    }
    if (this.phase === 'tiga' && this.tiga) return this.actorSpeed();
    return 0;
  }

  applyEffects(view, target) {
    for (const e of view.effects) {
      switch (e.type) {
        case 'damage': {
          const hits = e.times || 1;
          const bonus = e.bondBonus && this.hasAbility('hibiki') ? (this.run.bonds?.length || 0) : 0;
          const damageType = e.damageType || view.damageType;
          // 自身状态条件强化：拥有状态时以 boostAmount 替换 amount；可选在伤害结算前消耗该状态。
          let baseAmount = e.amount;
          const boostStatus = e.boostIfSelfStatus;
          const actor = this.actor;
          const boosted = !!(boostStatus && actor && (actor.statuses?.[boostStatus] || 0) > 0);
          if (boosted) {
            if (e.boostAmount != null) baseAmount = e.boostAmount;
            if (e.consumeSelfStatus) {
              const n = actor.statuses[boostStatus] || 0;
              delete actor.statuses[boostStatus];
              if (actor.freshStatuses) actor.freshStatuses.delete(boostStatus);
              this.fx.push({ kind: 'cleanse', target: actor.uid, status: boostStatus });
              this.logMsg(`消耗 ${n} 层${this.cfg.statuses?.[boostStatus]?.name || boostStatus}`);
            }
            if (e.boostAmount != null) {
              this.logMsg(`「${this.cfg.statuses?.[boostStatus]?.name || boostStatus}」：基础伤害提高至 ${baseAmount}`);
            }
          }
          const firstTarget = this.resolveTarget(target);
          const selfLower =
            !!e.statusIfSelfHpLower &&
            !!this.actor &&
            !!firstTarget &&
            this.actor.hp * firstTarget.maxHp < firstTarget.hp * this.actor.maxHp;
          let current = firstTarget;
          let statusTarget = null;
          for (let i = 0; i < hits; i++) {
            let t = current && current.alive ? current : null;
            if (!t) {
              if (e.retargetLowest) t = this.lowestHpEnemy();
              else t = this.resolveTarget(target);
            }
            if (!t) break;
            current = t;
            statusTarget = t;
            if (this.phase === 'vehicle') {
              // 对空间激光系统：无视闪避 / 命中判定（单段仍只结算一次伤害）。
              const chance = e.ignoreDodge ? 1 : this.hitChance(i);
              if (this.rng.next() > chance) {
                this.cardMissesThisCard = (this.cardMissesThisCard || 0) + 1;
                this.fx.push({ kind: 'miss', target: t.uid, hit: i + 1, chance });
                this.tryZatPatrolMiss(t);
                this.onHimeyaNagiMiss();
                continue;
              }
              let amount = baseAmount + bonus;
              if (e.bonusVsStatus && t.statuses?.[e.bonusVsStatus]) {
                amount = Math.round(amount * (1 + (e.bonusPct || 25) / 100));
              }
              const pierce = !!e.pierce || !!(e.pierceIfStatus && t.statuses?.[e.pierceIfStatus]);
              this.vehicleStrike(t, amount, view, {
                damageType,
                pierce,
                shieldIgnorePct: e.shieldIgnorePct,
                ignoreDef: !!e.ignoreDef,
              });
              // 火星133辅助射击：多段卡每一段都有 5% 几率追击
              if (hits > 1 && t.alive) this.tryMars133(t);
            } else {
              const pierce = !!e.pierce || !!(e.pierceIfStatus && t.statuses?.[e.pierceIfStatus]);
              this.tigaAttack(t, baseAmount + bonus, damageType, {
                pierce,
                shieldIgnorePct: e.shieldIgnorePct,
                ignoreDef: !!e.ignoreDef,
              });
            }
            if (this.checkEnd()) return;
          }
          if (selfLower && e.statusIfSelfHpLower && statusTarget && statusTarget.alive) {
            this.addStatus(statusTarget, e.statusIfSelfHpLower, e.statusIfSelfHpLowerAmount || 1);
          }
          break;
        }
        case 'damage_salvo': {
          // 火花8号掩护：11 + 炮火×2（车体自身再按炮火 +1/层结算一次）
          const t = this.resolveTarget(target);
          if (!t) break;
          const stacks = this.phase === 'vehicle' ? this.v.statuses.firepower || 0 : 0;
          const amount = (e.base || 0) + stacks * (e.perFire == null ? 1 : e.perFire);
          this.vehicleStrike(t, amount, view);
          if (this.checkEnd()) return;
          break;
        }
        case 'damage_energy_spend': {
          // 赛文·集束光线：把剩余能量全部打出去，每点造成 per 点伤害
          const t = this.resolveTarget(target);
          if (!t) break;
          const pool = this.actor?.energy || 0;
          const amount = pool * (e.per || 8);
          this.actor.energy = 0;
          this.logMsg(`集束光线：消耗 ${pool} 点能量，造成 ${amount} 点光线伤害`);
          this.tigaAttack(t, amount, view.damageType || 'light', { skipStatus: true });
          if (this.checkEnd()) return;
          break;
        }
        case 'damage_energy_ray': {
          // 千兆斯派修姆：25 + 自身能源×3，能源加成不再叠加（skipStatus）
          const t = this.resolveTarget(target);
          if (!t) break;
          const stacks = this.actor?.statuses?.energy || 0;
          const amount = (e.base || 0) + stacks * (e.per || 1);
          if (stacks) this.logMsg(`能源 ${stacks} 层：伤害 ${e.base || 0} + ${stacks * (e.per || 1)}`);
          this.tigaAttack(t, amount, view.damageType || 'light', { skipStatus: true });
          if (this.checkEnd()) return;
          break;
        }
        case 'damage_speed_gap': {
          // 高速打击：9 + 我方速度高于对方的部分 ×5
          const t = this.resolveTarget(target);
          if (!t) break;
          const mine = this.playerSpeed();
          const gap = Math.max(0, mine - this.speedOf(t));
          const amount = (e.base || 0) + gap * (e.per || 5);
          if (gap) this.logMsg(`速度差 ${gap}：伤害 +${gap * (e.per || 5)}`);
          this.vehicleStrike(t, amount, view);
          if (this.checkEnd()) return;
          break;
        }
        case 'damage_bonus_if': {
          // 铁球作战：对方有「冰冻」时伤害翻倍
          const t = this.resolveTarget(target);
          if (!t) break;
          let amount = e.amount || 0;
          if (e.status && (t.statuses?.[e.status] || 0) > 0) {
            amount = Math.round(amount * (e.multiplier || 2));
            this.logMsg(`${t.name}处于「${this.cfg.statuses?.[e.status]?.name || e.status}」，伤害加倍`);
          }
          this.vehicleStrike(t, amount, view);
          if (this.checkEnd()) return;
          break;
        }
        case 'status_enemy_if_extra': {
          // 粘黏弹：先施加减速，若对方已经被减速则再多 1 层
          const t = this.resolveTarget(target);
          if (!t) break;
          const slowed = (e.ifStatuses || [e.ifStatus || 'stall']).some((k) => (t.statuses?.[k] || 0) > 0);
          const amount = (e.amount || 1) + (slowed ? e.extra || 1 : 0);
          this.addStatus(t, e.status, amount);
          if (slowed) this.logMsg(`${t.name}已经在减速状态，追加 ${e.extra || 1} 层`);
          break;
        }
        case 'consume_status': {
          // 消耗状态层数（默认清空自身）：千兆斯派修姆打完把能源清零
          const who = e.on === 'enemy' ? this.resolveTarget(target) : this.actor;
          const n = who?.statuses?.[e.status] || 0;
          if (n > 0) {
            delete who.statuses[e.status];
            this.fx.push({ kind: 'cleanse', target: who.uid, status: e.status });
            this.logMsg(`消耗 ${n} 层${this.cfg.statuses?.[e.status]?.name || e.status}`);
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
        case 'recombine':
          this.leaveSeparated();
          break;
        case 'clear_block_self':
          this.v.block = 0;
          this.fx.push({ kind: 'assist', id: 'clear_block', text: '护盾清零' });
          this.logMsg('新麦克斯炮的后坐力清空了自身护盾');
          break;
        case 'damage_taken': {
          const t = this.resolveTarget(target);
          if (!t) break;
          const amount = (this.lastTurnDamageTaken || 0) + (e.bonus || 5);
          this.logMsg(`立波留姆光波·反转：上回合受伤 ${this.lastTurnDamageTaken || 0} + ${e.bonus || 5}`);
          this.tigaAttack(t, amount, view.damageType || 'light');
          this.checkEnd();
          break;
        }
        case 'damage_all': {
          const hits = e.times || 1;
          const damageType = e.damageType || view.damageType;
          for (const t of this.aliveEnemies()) {
            for (let i = 0; i < hits; i++) {
              if (!t.alive) break;
              if (this.phase === 'vehicle') {
                const chance = this.hitChance(i);
                if (this.rng.next() > chance) {
                  this.cardMissesThisCard = (this.cardMissesThisCard || 0) + 1;
                  this.fx.push({ kind: 'miss', target: t.uid, hit: i + 1, chance });
                  this.tryZatPatrolMiss(t);
                  this.onHimeyaNagiMiss();
                  continue;
                }
                this.vehicleStrike(t, e.amount, view, { damageType });
              } else {
                this.tigaAttack(t, e.amount, damageType);
              }
              if (this.checkEnd()) return;
            }
          }
          this.checkEnd();
          break;
        }
        case 'damage_random': {
          const damageType = e.damageType || view.damageType;
          for (let i = 0; i < (e.times || 1); i++) {
            const alive = this.aliveEnemies();
            if (!alive.length) break;
            const t = this.rng.pick(alive);
            if (this.phase === 'vehicle') {
              const chance = this.hitChance(i);
              if (this.rng.next() > chance) {
                this.cardMissesThisCard = (this.cardMissesThisCard || 0) + 1;
                this.fx.push({ kind: 'miss', target: t.uid, hit: i + 1, chance });
                this.tryZatPatrolMiss(t);
                this.onHimeyaNagiMiss();
                continue;
              }
              this.vehicleStrike(t, e.amount, view, { damageType });
            } else {
              this.tigaAttack(t, e.amount, damageType);
            }
            if (this.checkEnd()) return;
          }
          break;
        }
        case 'damage_pierce': {
          const t = this.resolveTarget(target);
          if (t) {
            if (this.phase === 'tiga') {
              // 奥特曼形态：走奥特曼的伤害公式，可带无视防御
              this.tigaAttack(t, e.amount, view.damageType || 'light', {
                pierce: true,
                ignoreDef: !!e.ignoreDef,
              });
            } else {
              const dmg = this.vehicleDamage(e.amount, t, view.damageType);
              const crit = Array.isArray(this._sources) && this._sources.includes('暴击');
              this.dealDamage(t, dmg, { attack: true, pierce: true, type: view.damageType || 'physical', crit });
              this.tryStega(t);
            }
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
          const used = Math.max(0, this.run.tigaTurns - this.tiga.turnsLeft);
          const perTurn = e.perTurn == null ? 1 : e.perTurn;
          this.tigaAttack(t, e.base + used * perTurn + (e.offset || 0), view.damageType || 'light');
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
        case 'add_turns': {
          if (!this.tiga) break;
          const n = e.amount || 1;
          this.tiga.turnsLeft += n;
          this.fx.push({ kind: 'turn', amount: n });
          this.logMsg(`光的持续回合 +${n}（剩余 ${this.tiga.turnsLeft}）`);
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
            this.iwamotoBomb();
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
          const spd = this.tiga ? this.actorSpeed() : 0;
          const diff = Math.max(0, spd - this.speedOf(t));
          this.tigaAttack(t, e.amount + diff * 5, view.damageType || 'physical');
          this.checkEnd();
          break;
        }
        case 'block':
          this.gainBlock(this.actor, e.amount, { fromCard: true });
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
          this.logMsg('引爆器已装填：本回合每次攻击额外造成目标炙蚀层数的伤害');
          this.fx.push({ kind: 'assist', name: '引爆器', text: '本回合攻击附带炙蚀伤害' });
          break;
        }
        case 'cleanse':
          this.cleanseOne(this.actor);
          break;
        case 'cleanse_all': {
          const actor = this.actor;
          const keys = ['poison', 'weak', 'vulnerable', 'imbalance', 'freeze', 'paralyze', 'petrify', 'stun', 'weathering'];
          const had = [];
          for (const k of keys) if (this.clearDebuffByKey(actor, k, 'cleanse_all')) had.push(k);
          if (had.length) this.logMsg(`解除 ${had.length} 个不良状态`);
          break;
        }
        case 'cost_down': {
          const add = e.amount || 1;
          this.costDown = (this.costDown || 0) + add;
          this.logMsg(`本回合所有卡的消耗 -${add}`);
          this.fx.push({ kind: 'assist', name: '空仓战法', text: `本回合消耗 -${add}` });
          break;
        }
        case 'heal':
          this.healFromCard(e.amount);
          break;
        case 'heal_pct': {
          const n = Math.floor((this.actor.maxHp * (e.amount || 0)) / 100);
          if (n > 0) this.healFromCard(n);
          break;
        }
        case 'max_hp_pct': {
          const who = this.actor;
          if (!who || !(who.maxHp > 0)) break;
          const pct = Number(e.amount) || 0;
          if (pct <= 0) break;
          const beforeMax = who.maxHp;
          const gain = Math.max(1, Math.floor((beforeMax * pct) / 100));
          who.maxHp = beforeMax + gain;
          who.hp = Math.min(who.maxHp, (who.hp || 0) + gain);
          this.fx.push({ kind: 'heal', target: who.uid, amount: gain });
          this.logMsg(`「${view.name}」：最大耐久 +${gain}（${beforeMax} → ${who.maxHp}），当前耐久同步提高`);
          break;
        }
        case 'lose_hp': {
          // 主动损失耐久：不经过伤害/受击结算（不触发凤源「闪光的雄狮之瞳」等受伤被动）
          const who = this.actor;
          if (!who || !(e.amount > 0)) break;
          const before = who.hp;
          who.hp = Math.max(0, who.hp - e.amount);
          const lost = before - who.hp;
          if (lost > 0) {
            this.markPlayerHpLoss(who, lost);
            this.fx.push({ kind: 'damage', target: who.uid, amount: lost, blocked: 0 });
            this.logMsg(`${who.name} 主动失去 ${lost} 点耐久`);
            this.tryYamatoLowHpBonds(who, before);
          }
          break;
        }
        case 'lose_hp_pct': {
          const who = this.actor;
          if (!who || !(who.maxHp > 0)) break;
          const pct = Number(e.amount) || 0;
          if (pct <= 0) break;
          const before = who.hp;
          const loss = Math.max(1, Math.floor((who.maxHp * pct) / 100));
          who.hp = Math.max(0, who.hp - loss);
          const lost = before - who.hp;
          if (lost > 0) {
            this.markPlayerHpLoss(who, lost);
            this.fx.push({ kind: 'damage', target: who.uid, amount: lost, blocked: 0 });
            this.logMsg(`${who.name} 主动失去 ${lost} 点耐久（最大耐久的 ${pct}%）`);
            this.tryYamatoLowHpBonds(who, before);
          }
          break;
        }
          break;
        case 'fuel': {
          const before = this.fuel;
          this.fuel = Math.max(0, Math.min(this.fuelMax, this.fuel + e.amount));
          if (this.phase === 'vehicle' && before > 0 && this.fuel === 0) this.onFuelExhausted();
          this.fx.push({ kind: 'fuel', amount: this.fuel - before });
          break;
        }
        case 'fuel_full': {
          const before = this.fuel;
          this.fuel = this.fuelMax;
          this.fx.push({ kind: 'fuel', amount: this.fuel - before });
          this.logMsg(`燃料回满（${before} → ${this.fuel}）`);
          break;
        }
        case 'status_self':
          this.addStatus(this.actor, e.status, e.amount);
          break;
        case 'status_self_chance': {
          // 吊装：打出后 35% 几率给自己上 1 层力量
          if (e.chance != null && this.rng.next() * 100 >= e.chance) {
            this.fx.push({ kind: 'resist', target: this.actor.uid, status: e.status });
            break;
          }
          this.addStatus(this.actor, e.status, e.amount || 1);
          break;
        }
        case 'status_self_if_hp_below': {
          const who = this.actor;
          if (!who) break;
          const pct = e.pct ?? 50;
          if (who.maxHp > 0 && who.hp * 100 < who.maxHp * pct) {
            this.addStatus(who, e.status, e.amount || 1);
            this.logMsg(
              `「${view.name}」：耐久低于 ${pct}%，${this.cfg.statuses?.[e.status]?.name || e.status} +${e.amount || 1}`
            );
          }
          break;
        }
        case 'status_enemy': {
          const self = this.actor;
          if (e.ifSelfNoDebuff && this.isDebuffed(self)) break;
          if (e.ifSelfStatus && !((self?.statuses?.[e.ifSelfStatus] || 0) > 0)) break;
          let t;
          if (e.onlyOriginalTarget || e.requireAllHits) {
            t = target && target.alive ? target : null;
          } else {
            t = e.ifTargetStatus ? (target && target.alive ? target : null) : this.resolveTarget(target);
          }
          if (!t) break;
          if (e.requireAllHits) {
            const hitsOnTarget = this.cardHitsByTargetThisCard?.get(t.uid) || 0;
            if (
              this.cardMissesThisCard > 0 ||
              this.cardAttackSegments <= 0 ||
              hitsOnTarget !== this.cardAttackSegments
            ) {
              break;
            }
          }
          if (e.ifTargetStatus && !(t.statuses?.[e.ifTargetStatus] > 0)) break;
          // 机械：中麻痹的几率翻倍
          let chance = e.chance;
          if (chance != null && e.status === 'paralyze') {
            chance = Math.min(100, chance * (1 + this.tagValue(t, 'paralyzeChance') / 100));
          }
          // 情报透明：受到的减益效果几率翻倍
          if (chance != null && t.statuses.intel) {
            chance = Math.min(100, chance * 2);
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
            this.logMsg(`炙蚀层数翻倍：${stacks} → ${stacks * 2}`);
          } else {
            this.logMsg(`${t.name}身上没有炙蚀，翻倍落空`);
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
        case 'strip_defense': {
          // 赛文·奥特十字攻击：护盾 / 自动护盾 / 护盾强化一起清掉
          const t = this.resolveTarget(target);
          if (!t) break;
          const hadBlock = (t.block || 0) > 0;
          const prevBlock = t.block || 0;
          const hadPower = !!t.statuses.power_block;
          const hadDex = !!t.statuses.dexterity;
          t.block = 0;
          this.noteEnemyShieldCleared(t, prevBlock);
          delete t.statuses.power_block;
          delete t.statuses.dexterity;
          this.fx.push({ kind: 'purge', target: t.uid });
          if (hadBlock || hadPower || hadDex) {
            this.logMsg(
              `奥特十字攻击：清除 ${t.name} 的护盾${hadPower ? '、自动护盾' : ''}${hadDex ? '、护盾强化' : ''}`
            );
          }
          break;
        }
        case 'strip_block': {
          const t = this.resolveTarget(target);
          if (!t) break;
          const prevBlock = t.block || 0;
          const cut = Math.min(prevBlock, e.amount || 0);
          if (cut > 0) {
            t.block -= cut;
            this.noteEnemyShieldCleared(t, prevBlock);
            this.fx.push({ kind: 'purge', target: t.uid });
            this.logMsg(`「${view.name}」：额外削减 ${t.name} ${cut} 点护盾`);
          }
          break;
        }
        case 'remove_hand_card': {
          const ids = e.cards || (e.card ? [e.card] : []);
          let left = e.amount || 1;
          while (left > 0) {
            const index = this.piles.hand.findIndex((c) => ids.includes(c.id));
            if (index < 0) break;
            const [removed] = this.piles.hand.splice(index, 1);
            left -= 1;
            this.logMsg(`「${view.name}」：移除手牌中的「${this.db.cards.get(removed.id)?.name || removed.id}」`);
          }
          if (left < (e.amount || 1)) {
            this.fx.push({ kind: 'assist', name: view.name, text: '手牌污染 -1' });
          }
          break;
        }
        case 'silver_eagle_switch':
          this.switchSilverEagleForm(e.form);
          break;
        case 'dash_bird1_switch':
          this.switchDashBird1Form(e.form || 'melee');
          break;
        case 'dash_mothership_switch': {
          // 同一张卡按当前模式 toggle：普通 → 攻击，攻击 → 普通（数据上的 form 始终是 attack）。
          const next = this.dashMothershipForm === 'attack' ? 'default' : 'attack';
          this.switchDashMothershipForm(next);
          break;
        }
        case 'silver_eagle_mark': {
          const t = this.resolveTarget(target);
          if (!t) break;
          this.silverEagleMark = t.uid;
          this.fx.push({ kind: 'assist', name: '诱敌标记', text: `${t.name} 被标记` });
          this.logMsg(`「诱敌标记」：${t.name} 成为诱敌目标`);
          break;
        }
        case 'silver_eagle_dash': {
          const t = this.resolveTarget(target);
          if (!t) break;
          const marked = this.silverEagleMark === t.uid;
          const base = marked ? e.markedAmount ?? e.amount ?? 24 : e.amount ?? 18;
          const dmg = this.vehicleDamage(base, t, 'firepower', { pierce: marked });
          const crit = Array.isArray(this._sources) && this._sources.includes('暴击');
          this.dealDamage(t, dmg, { attack: true, type: 'firepower', crit, pierce: marked });
          this.tryStega(t);
          if (marked) {
            this.clearSilverEagleMark();
            this.logMsg(`「${view.name}」：命中诱敌目标，伤害提高至 ${base} 并无视护盾，诱敌标记移除`);
          }
          if (this.checkEnd()) return;
          break;
        }
        case 'switch_form':
          this.switchForm(e.form);
          break;
        case 'execute_low_hp': {
          // 直接击败当前耐久严格低于阈值的敌人；不经过 dealDamage，护盾 / 防御 / 暴击等都不参与。
          const profile = this.executionProfile(e);
          const candidates =
            profile.scope === 'all' ? this.aliveEnemies() : target && target.alive ? [target] : [];
          const doomed = candidates.filter((t) => this.executionEligible(t, profile));
          for (const t of [...doomed]) this.defeatEnemyDirectly(t, view.name);
          this.checkEnd();
          if (this.phase === 'won') return;
          break;
        }
        case 'duo_switch':
          this.duoSwitch(e.to);
          break;
        case 'duo_v2':
          this.duoV2(e.side);
          break;
        case 'final_meteor': {
          // 迫水真吾·回应奥特曼的期盼：第三 / 四幕关底战强化
          const bossFight = this.encounter.kind === 'boss' || this.encounter.kind === 'final';
          const strong = bossFight && (this.run.actIndex ?? 0) >= 2;
          const turns = strong ? 3 : 2;
          const poison = strong ? 110 : 10;
          const who = this.actor;
          if (!who) break;
          this.addStatus(who, 'burst', turns);
          this.addStatus(who, 'ammo', turns);
          this.addStatus(who, 'poison', poison);
          this.fx.push({ kind: 'assist', name: '最终流星技术', text: `爆发 ${turns} · 弹药 ${turns} · 炙蚀 ${poison}` });
          this.logMsg(`「最终流星技术」：爆发 / 弹药充足 ${turns} 回合，自身炙蚀 ${poison} 层`);
          break;
        }
        case 'meteor_unlock': {
          // 流星技术解禁：下回合开始进入窗口（由 beginPlayerTurn 的窗口调度实际启动）。
          if (!this.mech?.meteor) {
            this.logMsg(`「${view.name}」：当前机体没有流星技术`);
            break;
          }
          if (!this.meteorActive && !this.meteorPending) {
            this.meteorPending = true;
            this.fx.push({ kind: 'assist', id: 'meteor_technology', name: view.name, text: '下回合开始 · 流星技术 1 回合' });
            this.logMsg(`「${view.name}」：下回合开始进入流星技术状态（持续 1 回合）`);
          }
          break;
        }
        case 'meteor_rearm': {
          // 凤凰号流星技术二次解禁：本场流星技术解禁次数上限 +1（1 → 2，封顶 2，不会循环生成）。
          if (!this.mech?.meteor) break;
          if (this.meteorUnlockLimit >= 2) {
            this.logMsg(`「${view.name}」：流星技术解禁次数已达本场上限`);
            break;
          }
          this.meteorUnlockLimit = 2;
          this.fx.push({ kind: 'assist', id: 'meteor_technology', name: view.name, text: '流星技术解禁次数 +1' });
          this.logMsg(`「${view.name}」：流星技术解禁次数 +1（本场最多 2 次）`);
          // 窗口待机 / 生效中不立刻抓回（避免同一回合叠第二次），窗口结束时统一发回。
          if (!this.meteorActive && !this.meteorPending) this.restoreMeteorUnlockForExtraUse();
          break;
        }
        case 'add_cards_to_tiga_deck': {
          const added = this.addCardsToTigaDraw(e.cards || []);
          if (added.length) {
            const names = added
              .map((inst) => this.db.cards.get(inst.id)?.name || inst.id)
              .join('、');
            this.logMsg(`「${view.name}」：将${names}加入牌库`);
            this.fx.push({ kind: 'assist', name: view.name, text: `牌库 +${added.length}` });
          }
          break;
        }
        case 'status_self_if_firepower_used': {
          if (!this.usedFirepowerAttackThisTurn) break;
          const who = this.actor;
          if (!who) break;
          this.addStatus(who, e.status, e.amount || 1);
          this.logMsg(`「${view.name}」：本回合使用过火力攻击卡，${this.cfg.statuses?.[e.status]?.name || e.status} +${e.amount || 1}`);
          break;
        }
        case 'next_attack_dodge': {
          const chance = e.chance ?? 40;
          this.nextEnemyDodgeChances.push(chance);
          this.logMsg(`「${view.name}」：下一次受到敌方攻击时，${chance}% 概率闪避`);
          break;
        }
        case 'poison_grow': {
          const t = target && target.alive ? target : null;
          if (!t) break;
          const stacks = t.statuses.poison || 0;
          if (stacks <= 0) {
            this.logMsg(`${t.name} 没有炙蚀，${view.name} 无法增加炙蚀`);
            break;
          }
          const extra = Math.min(e.max ?? 5, Math.max(e.min ?? 1, Math.floor((stacks * (e.pct ?? 50)) / 100)));
          this.addStatus(t, 'poison', extra);
          this.logMsg(`${t.name} 已有 ${stacks} 层炙蚀，增加 ${extra} 层`);
          break;
        }
        case 'delayed_strike': {
          this.pendingTurnStart.push({
            kind: e.kind || 'r1_missile',
            name: view.name,
            amount: e.amount || 0,
            damageType: e.damageType || 'firepower',
          });
          this.fx.push({ kind: 'assist', id: 'ugm_r1_missile', name: view.name, text: '在途 · 下回合开始' });
          this.logMsg(`「${view.name}」：已在途，下一回合开始时对敌方全体造成 ${e.amount || 0} 点火力伤害`);
          break;
        }
        case 'mac2_switch':
          this.switchMac2Form(e.form);
          break;
        case 'uranium_load': {
          const already = this.macUraniumLoaded;
          this.macUraniumLoaded = true;
          this.logMsg(
            already
              ? '「MAC铀燃料装填」：装填效果不可叠加，保持已装填'
              : '「MAC铀燃料装填」：本次战斗的下一次 UN-105X 炸弹已强化'
          );
          break;
        }
        case 'un105x_poison': {
          const loaded = this.macUraniumLoaded;
          const amount = loaded ? 6 : 3;
          for (const t of this.aliveEnemies()) this.addStatus(t, 'poison', amount);
          this.macUraniumLoaded = false;
          this.logMsg(`UN-105X炸弹：${loaded ? '铀燃料装填生效，' : ''}炙蚀 +${amount}`);
          break;
        }
        case 'speed_temp':
          this.speedTemp += e.amount;
          this.fx.push({ kind: 'speed', amount: e.amount });
          break;
        case 'next_multi_hit_no_decay':
          this.supersonicNoDecayPending = true;
          this.logMsg('「超音速飞行」：下一张多段攻击卡不受连射命中衰减影响');
          break;
        case 'warhead_effect': {
          const t = target && target.alive ? target : null;
          if (!t || !this.warheadMode) break;
          const recon = this.phase === 'vehicle' && this.assistId() === 'mat_sub_recon';
          const mode = this.warheadMode;
          if (mode === 'burn') {
            const extra = recon && !(t.statuses.poison > 0) ? 2 : 0;
            const n = 3 + extra;
            this.addStatus(t, 'poison', n);
            this.logMsg(`加装弹头：燃烧弹，${t.name} 炙蚀 +${n}${extra ? '（MAT潜艇侦察 +2）' : ''}`);
          } else if (mode === 'freeze' || mode === 'electric') {
            const status = mode === 'freeze' ? 'freeze' : 'paralyze';
            let chance = mode === 'freeze' ? 10 : 20;
            if (recon && !(t.statuses[status] > 0)) chance *= 2;
            if (chance != null && status === 'paralyze') {
              chance = Math.min(100, chance * (1 + this.tagValue(t, 'paralyzeChance') / 100));
            }
            if (chance != null && t.statuses.intel) chance = Math.min(100, chance * 2);
            if (chance != null && this.rng.next() * 100 >= chance) {
              this.fx.push({ kind: 'resist', target: t.uid, status });
            } else {
              this.addStatus(t, status, 1);
            }
            this.logMsg(`加装弹头：${this.cfg.statuses?.[status]?.name || status}，${chance}% 判定`);
          }
          break;
        }
        default:
          break;
      }
    }
  }

  resolveTarget(target) {
    if (target && target.alive) return target;
    return this.aliveEnemies()[0] || null;
  }

  // 耐久最低的存活敌人（联排火箭弹转火用）
  lowestHpEnemy(exclude = null) {
    const alive = this.aliveEnemies().filter((e) => e !== exclude);
    if (!alive.length) return null;
    return alive.reduce((a, x) => (x.hp < a.hp ? x : a));
  }

  // 速度评级 -5~7：允许负数（负数还决定多段攻击的 miss 率，见 enemyMultiHitMiss）
  speedOf(e) {
    if (!e) return 0;
    const st = e.statuses || {};
    return (e.spd || 0) + (st.haste || 0) - (st.stall || 0) - (st.imbalance ? 1 : 0);
  }

  // 负速度评级的多段攻击 miss 率：基础 30% + 每级 5%（-5 = 55%，-1 = 35%）
  enemyMultiHitMiss(e) {
    const rating = Number(e?.spd) || 0;
    if (rating >= 0) return 0;
    const cfg = this.cfg.enemySpeed || {};
    const base = cfg.multiHitMissBase ?? 30;
    const per = cfg.multiHitMissPerLevel ?? 5;
    return Math.min(95, base + per * Math.abs(rating)) / 100;
  }

  bondSpeed() {
    let s = 0;
    if (this.run.hasBond('nakajima')) s += 1;
    if (this.run.hasBond('iwamoto')) s += 1;
    return s;
  }

  enemyCritChance(e) {
    return Math.max(0, (e.atk || 0) * (2 - 0.2 * (this.run.vehicleUp.armor || 0)));
  }

  hitChance(hitIndex, opts = {}) {
    let decay = Math.max(
      0,
      this.cfg.vehicle.accuracyDecay - this.playerSpeed() * this.cfg.vehicle.speedReduce
    );
    if (this.airo1MultiDecayActive || (opts.multiHit && this.airo1MultiDecayPending)) {
      decay = Math.max(0, decay - 15);
    }
    if (this.ignoreAccuracyDecayActive || (opts.multiHit && this.supersonicNoDecayPending)) decay = 0;
    if (this.xigPalDecayActive || (opts.multiHit && this.xigPalDecayPending)) decay = Math.max(0, decay - 10);
    return Math.max(0.05, 1 - (decay / 100) * hitIndex);
  }

  // ---------- 机体协战 ----------

  get assist() {
    if (this.mech?.id === 'ugm_silver_eagle' && this.silverEagleForm === 'separated' && this.mech.assistSeparated) {
      return this.mech.assistSeparated;
    }
    if (this.mech?.id === 'mac_2' && this.mac2Form === 'separated' && this.mech.assistSeparated) {
      return this.mech.assistSeparated;
    }
    if (this.mech?.id === 'dash_bird1' && this.dashBird1Form === 'melee' && this.mech.assistAlt) {
      return this.mech.assistAlt;
    }
    if (this.mech?.id === 'dash_mothership' && this.dashMothershipForm === 'attack' && this.mech.assistAlt) {
      return this.mech.assistAlt;
    }
    return this.mech.assist || null;
  }

  assistId() {
    return this.assist?.id || null;
  }

  // 宇宙爱罗号：独立于手牌的弹头加装操作。
  warheadModes() {
    return Array.isArray(this.assist?.warheadModes) ? this.assist.warheadModes : [];
  }

  warheadModeInfo(mode = this.warheadMode) {
    return this.warheadModes().find((m) => m.id === mode) || null;
  }

  canSetWarhead(modeId) {
    if (this.phase !== 'vehicle') return { ok: false, reason: '只能机体阶段加装弹头' };
    if (this.refueling) return { ok: false, reason: '补给中，无法行动' };
    if (this.assistId() !== 'mat_sub_recon') return { ok: false, reason: '该机体没有加装弹头操作' };
    const mode = this.warheadModeInfo(modeId);
    if (!mode) return { ok: false, reason: '未知弹头类型' };
    if (this.warheadMode === modeId) return { ok: false, reason: `已经处于「${mode.short || mode.name}」` };
    const cost = this.assist?.warheadCost ?? 2;
    if (!this.v || this.v.energy < cost) return { ok: false, reason: '能量不足', cost };
    return { ok: true, cost, mode };
  }

  setWarhead(modeId) {
    const check = this.canSetWarhead(modeId);
    if (!check.ok) return check;
    this.v.energy -= check.cost;
    this.warheadMode = modeId;
    this.fx.push({ kind: 'assist', id: 'mat_sub_recon', name: this.assist.name, text: `弹头切换 · ${check.mode.short || check.mode.name}` });
    this.logMsg(`加装弹头：切换为「${check.mode.short || check.mode.name}」（能量 -${check.cost}）`);
    return { ok: true, mode: check.mode, cost: check.cost };
  }

  warheadCardText() {
    const base = '造成 5 点火力伤害。';
    const mode = this.warheadModeInfo();
    if (!mode) return `${base}当前未加装弹头。`;
    const effect = {
      burn: '施加 3 层炙蚀。',
      freeze: '有 10% 几率赋予「冻结」1 回合。',
      electric: '有 20% 几率赋予「麻痹」1 回合。',
    }[mode.id] || '';
    return `${base}当前弹头「${mode.short || mode.name}」：${effect}`;
  }

  // 战斗中的卡牌视图：加装弹头按当前模式刷新描述。
  viewCard(inst) {
    const view = cardView(this.db, inst);
    // 「卡欧斯②」等进阶替代：仅当同时拥有普通羁绊与进阶能力时，用 advancedOverride 整体替换范围 / Boss 门 / 同战要求。
    let overrideText = null;
    if ((view.effects || []).some((e) => e.type === 'execute_low_hp' && e.advancedOverride)) {
      const effects = view.effects.map((e) => {
        if (e.type !== 'execute_low_hp' || !e.advancedOverride) return e;
        const ov = e.advancedOverride;
        if (!(this.run?.hasBond(ov.bond) && this.hasAbility(ov.bond))) return e;
        if (ov.text) overrideText = ov.text;
        return { ...e, ...ov };
      });
      view.effects = effects;
      view.target = needsTarget(effects);
    }
    if (overrideText) view.text = overrideText;
    if (view.id === 'warhead') view.text = this.warheadCardText();
    if (view.id === 'dash_melee_switch' && this.dashBird1Form === 'melee') {
      view.text = '已处于近战模式。再次使用不会改变模式，不恢复耐久、能量、燃油，不重置协战触发次数。';
    }
    if (view.id === 'dash_attack_switch' && this.dashMothershipForm === 'attack') {
      view.name = '恢复普通模式';
      view.text = '恢复普通模式：将手牌、抽牌堆、弃牌堆中的「最终极限激光炮」替换回「空对空诸神黄昏导弹」，协战切回海陆支援效果；不恢复耐久、能量、燃油，不重置协战触发次数，模式跨战斗保留。';
    }
    return view;
  }

  // 装甲车协战：奇数回合夏洛克车屏障 +2 护盾；偶数回合德拉姆车光束炮使炮火伤害 +1；羁绊 > 3 时两者同时生效。
  // 分离战术：胜利神鹰号 / 奥特飞鹰都用这里，把「未分离」的协战切成「分离后」的形态。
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
    this.logMsg(`${this.mech.name}：分离形态展开`);
    // 奥特飞鹰一号 / 一号改：分离成 α / β / γ 三机，收起高能激光、追加三机特有卡
    if (HAWK_SPLIT_MECHS.has(this.mech.id)) this.separateHawkCards();
    // 只想守护你：战机的形态切换同样算一次切换
    if (this.passives.onlyProtectYou) {
      this.gainBlock(this.v, 10);
      this.logMsg('「只想守护你」：分离形态展开，获得 10 点护盾');
    }
  }

  // 空中合体：从分离形态恢复成一体形态（奥特飞鹰一号 / 一号改）
  leaveSeparated() {
    if (!this.separated) return;
    this.separated = false;
    this.fx.push({ kind: 'form', form: 'combined' });
    this.logMsg(`${this.mech.name}：空中合体，恢复一体形态`);
    if (HAWK_SPLIT_MECHS.has(this.mech.id)) this.combineHawkCards();
    // 只想守护你：合体同样算一次形态切换
    if (this.passives.onlyProtectYou) {
      this.gainBlock(this.v, 10);
      this.logMsg('「只想守护你」：空中合体，获得 10 点护盾');
    }
  }

  // 分离：失去「高能激光」，抽牌堆追加 α / β / γ 三机的特有卡与 0 费「空中合体」。
  // 抽牌从牌堆末尾取，所以倒序压入，让 α光束 → β激光炮 → γ火箭炮 → 空中合体依次摸到。
  separateHawkCards() {
    this.dropCards([HAWK_HIGH_LASER]);
    this.addCardsToDraw([HAWK_COMBINE_CARD, 'hawk_gamma_rocket', 'hawk_beta_cannon', 'hawk_alpha_beam']);
    this.logMsg('分离形态：失去「高能激光」，追加 α光束 / β激光炮 / γ火箭炮 与「空中合体」');
  }

  // 合体：收回三机特有卡与「空中合体」，重新获得「高能激光」
  combineHawkCards() {
    this.dropCards([HAWK_COMBINE_CARD, ...HAWK_SPLIT_CARDS]);
    this.addCardsToDraw([HAWK_HIGH_LASER]);
    this.logMsg('空中合体：α / β / γ 归位，重新获得「高能激光」');
  }

  // 从所有牌堆里移除指定卡（分离 / 合体的形态替换）
  dropCards(ids) {
    const set = new Set(ids);
    for (const key of ['hand', 'draw', 'discard', 'exhaust']) {
      this.piles[key] = this.piles[key].filter((c) => !set.has(c.id));
    }
  }

  // 动态追加卡牌到抽牌堆
  addCardsToDraw(ids) {
    for (const id of ids) {
      this.piles.draw.push({ uid: `x${++this.cardUid}`, id, mode: 'vehicle' });
    }
  }

  // 杰克·奥特手镯：本场战斗把武器卡加入奥特曼抽牌堆（不进入局外牌组）
  addCardsToTigaDraw(ids = []) {
    if (!this.tiga || !ids.length) return [];
    if (!this.piles.tigaDraw) this.resetTigaPiles(this.tiga.form);
    if (!this.tigaUid) this.tigaUid = 0;
    const added = [];
    for (const id of ids) {
      if (!this.db.cards.has(id)) continue;
      const inst = { uid: `tg${++this.tigaUid}`, id, mode: 'tiga' };
      this.piles.tigaDraw.push(inst);
      added.push(inst);
    }
    return added;
  }

  applyStartAssist() {
    // 康纳利07 现在是火力增伤，不再开局给护盾
    // 麻醉弹掩护：战斗开始时对敌方全体造成 3 点伤害，15% 眩晕 1 回合
    if (this.assistId() === 'anesthesia') {
      const foes = this.aliveEnemies();
      if (foes.length) {
        this.fx.push({ kind: 'assist', id: 'anesthesia', name: this.assist.name, text: '麻醉弹掩护' });
        this.logMsg('麻醉弹掩护：开场对敌方全体投掷麻醉弹');
        for (const en of foes) {
          this.dealDamage(en, 3, { attack: true, type: 'firepower', sources: ['麻醉弹掩护'] });
          if (en.alive && en.hp > 0 && this.rng.next() * 100 < 15) {
            this.addStatus(en, 'stun', 1);
            this.logMsg(`麻醉弹命中：${en.name}眩晕 1 回合`);
          }
        }
        this.checkEnd();
      }
    }
  }

  applyTurnAssist() {
    if (this.phase !== 'vehicle') return;
    // 只有胜利神鹰号分离后会换成「每回合 +3 护盾 + 净化」
    if (this.separated && this.assistId() === 'dig') {
      this.gainBlock(this.v, 3);
      const clean = (key) => {
        if (!this.v.statuses[key]) return;
        this.v.statuses[key] -= 1;
        const removed = this.v.statuses[key] <= 0;
        if (removed) {
          delete this.v.statuses[key];
          if (this.v.freshStatuses) this.v.freshStatuses.delete(key);
        }
        this.fx.push({ kind: 'cleanse', target: this.v.uid, status: key });
        if (removed) this.notifyDebuffCleared(this.v, key, 'dig_clean');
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
      this.gainBlock(this.v, 2);
      this.fx.push({ kind: 'assist', id: 'convoy', name: this.assist.name, text: '夏洛克车屏障' });
    }
    if (!odd || both) {
      this.turnDamageBonus += 1;
      this.fx.push({ kind: 'assist', id: 'convoy', name: this.assist.name, text: '德拉姆车光束炮' });
    }
  }

  // ---------- 夜袭队切斯特：四阶机体协战 ----------

  // T1 突入美塔领域：每回合首次攻击卡命中异生兽，追加 5 点火伤（协战追加，不再触发协战/命中计数）。
  tryChesterMetaField(target, opts = {}) {
    if (
      !(this.phase === 'vehicle' || (this.phase === 'won' && !this.tiga)) ||
      this.assistId() !== 'chester_meta_field'
    ) {
      return false;
    }
    if (!opts.attack || opts.assistBonus || opts.bond || opts.counter || opts.extraDamage || opts.stillGoExtra || opts.tacEagleShot) {
      return false;
    }
    if (!this.attackCardDamageContext) return false;
    if (!target || target === this.v || target === this.tiga) return false;
    if (!(target.tags || []).includes('异生兽')) return false;
    if (this.chesterMetaFieldTurn === this.playerTurns) return false;
    this.chesterMetaFieldTurn = this.playerTurns;
    // 首次命中即使直接击杀目标也视为已触发；无存活目标时不产生追加伤害，同回合后续命中不再触发。
    if (target.alive === false || target.hp <= 0) return true;
    const name = this.assist?.name || '突入美塔领域';
    this.fx.push({ kind: 'assist', id: 'chester_meta_field', name, text: '追加火力 5' });
    this.logMsg(`「${name}」：每回合首次攻击命中异生兽，追加 5 点火伤`);
    this.dealDamage(target, 5, {
      attack: true,
      type: 'firepower',
      sources: [name],
      assistBonus: true,
    });
    return true;
  }

  // T2 记忆警察影响消除：机体回合开始随机清除自身一种不良状态（整类删除），在硬控判定前结算。
  applyChesterMemoryClear() {
    if (this.phase !== 'vehicle' || this.assistId() !== 'chester_memory_clear') return null;
    const keys = Object.keys(this.cfg.statuses || {}).filter(
      (k) => this.cfg.statuses[k]?.type === 'debuff' && (this.v.statuses[k] || 0) > 0
    );
    if (!keys.length) return null;
    const key = this.rng.pick(keys);
    const name = this.cfg.statuses[key]?.name || key;
    this.fx.push({
      kind: 'assist',
      id: 'chester_memory_clear',
      name: this.assist?.name || '记忆警察影响消除',
      text: `清除 ${name}`,
    });
    this.logMsg(`「${this.assist?.name || '记忆警察影响消除'}」：随机清除了自身的「${name}」`);
    this.clearDebuffByKey(this.v, key, 'chester_memory_clear');
    return key;
  }

  // T3 预知者战术指导：机体阶段抽牌 + 补牌结束后，随机使一张当前费用≥2的攻击卡本回合费用 -1。
  applyChesterPrecog() {
    if (this.phase !== 'vehicle' || this.assistId() !== 'chester_precog') return null;
    const candidates = this.piles.hand.filter((inst) => {
      const view = cardView(this.db, inst);
      return view.type === 'attack' && this.costOf(inst) >= 2;
    });
    if (!candidates.length) return null;
    const inst = this.rng.pick(candidates);
    inst.discount = (inst.discount || 0) + 1;
    inst.discountTurn = this.turn;
    const name = this.db.cards.get(inst.id)?.name || inst.id;
    this.fx.push({
      kind: 'assist',
      id: 'chester_precog',
      name: this.assist?.name || '预知者战术指导',
      text: `费用 -1 · ${name}`,
    });
    this.logMsg(`「${this.assist?.name || '预知者战术指导'}」：本回合「${name}」费用 -1`);
    return inst;
  }

  // 千树怜·吉良泽优（进阶）：自身有光明且攻击卡命中拥有至少 2 种不良状态的敌人，
  // 每张攻击卡首次满足条件时追加 3 点羁绊伤害（bond 追加，类型继承命中类型，不递归/不算命中）。
  tryChigusaKirazawaBonus(target, opts = {}, attacker = null) {
    if (!this.run.hasBond('chigusa_kirazawa') || !this.hasAbility('chigusa_kirazawa')) return false;
    if (!opts.attack || opts.assistBonus || opts.bond || opts.counter || opts.extraDamage || opts.stillGoExtra || opts.tacEagleShot) {
      return false;
    }
    if (!this.attackCardDamageContext || !attacker || (attacker !== this.v && attacker !== this.tiga)) return false;
    if (!target || target === this.v || target === this.tiga) return false;
    if (!((attacker.statuses?.light || 0) > 0)) return false;
    const kinds = Object.entries(target.statuses || {}).filter(
      ([key, value]) => value > 0 && this.cfg.statuses?.[key]?.type === 'debuff'
    ).length;
    if (kinds < 2) return false;
    if (this.bondTriggeredThisCard.has('chigusa_kirazawa')) return false;
    this.bondTriggeredThisCard.add('chigusa_kirazawa');
    if (target.alive === false || target.hp <= 0) return true;
    this.fx.push({ kind: 'bond', name: '怜，相信光！', text: '追加伤害 3' });
    this.logMsg('「怜，相信光！」：攻击命中至少拥有 2 种不良状态的敌人，追加 3 点伤害');
    this.dealDamage(target, 3, {
      bond: true,
      type: opts.type || 'physical',
      sources: ['怜，相信光！'],
      extraDamage: true,
    });
    return true;
  }

  // 姬矢准·根来甚藏（进阶）：攻击卡命中拥有力量 / 能源 / 炮火的敌人时，每卡首次满足条件追加 5 点羁绊伤害。
  tryHimeyaNegoroBonus(target, opts = {}, attacker = null) {
    if (!this.run.hasBond('himeya_negoro') || !this.hasAbility('himeya_negoro')) return false;
    if (!opts.attack || opts.assistBonus || opts.bond || opts.counter || opts.extraDamage || opts.stillGoExtra || opts.tacEagleShot) {
      return false;
    }
    if (!this.attackCardDamageContext || !attacker || (attacker !== this.v && attacker !== this.tiga)) return false;
    if (!target || target === this.v || target === this.tiga) return false;
    const st = target.statuses || {};
    if (!((st.strength || 0) > 0 || (st.energy || 0) > 0 || (st.firepower || 0) > 0)) return false;
    if (this.bondTriggeredThisCard.has('himeya_negoro')) return false;
    this.bondTriggeredThisCard.add('himeya_negoro');
    if (target.alive === false || target.hp <= 0) return true;
    this.fx.push({ kind: 'bond', name: '你在和什么东西战斗', text: '追加伤害 5' });
    this.logMsg('「你在和什么东西战斗」：攻击命中拥有力量 / 能源 / 炮火的敌人，追加 5 点伤害');
    this.dealDamage(target, 5, {
      bond: true,
      type: opts.type || 'physical',
      sources: ['你在和什么东西战斗'],
      extraDamage: true,
    });
    return true;
  }

  // 记录当前 actor 本回合（含敌方阶段）是否发生过 HP 损失；治疗回满不抵消。
  markPlayerHpLoss(target, lost = 1) {
    if (!(lost > 0)) return;
    if (!target || (target !== this.v && target !== this.tiga)) return;
    if (this.actor === target) this.playerHpLostThisTurn = true;
    // 竹中最高议长·同龄的故人（普通）：每场战斗首次耐久低于 50% 时，获得 1 层护盾强化。
    this.checkMiraiShingoLowHp(target);
    this.checkOhtoriLowHp(target);
    this.checkXioSayuriLowHp(target);
  }

  // 姬矢准·佐久田惠（进阶）：完整回合（含敌方阶段）结束后，本回合未损失过 HP 时恢复当前 actor 1% 最大耐久。
  applyHimeyaSakutaEndTurnHeal() {
    if (this.phase !== 'vehicle' && this.phase !== 'tiga') return 0;
    if (!this.run.hasBond('himeya_sakuta') || !this.hasAbility('himeya_sakuta')) return 0;
    if (this.playerHpLostThisTurn) return 0;
    const actor = this.actor;
    if (!actor || actor.hp <= 0 || actor.maxHp <= 0) return 0;
    const amount = Math.max(1, Math.floor((actor.maxHp * 1) / 100));
    const before = actor.hp;
    this.heal(actor, amount);
    const gained = actor.hp - before;
    if (gained > 0) {
      this.fx.push({ kind: 'bond', name: '不要一直责怪自己', text: `耐久 +${gained}` });
      this.logMsg(`「不要一直责怪自己」：本回合未损失耐久，恢复 ${gained} 点耐久`);
    }
    return gained;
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

  // 火星133辅助射击：多段攻击卡的每一段，5% 几率追击 4 点物理伤害。
  tryMars133(target) {
    if (this.assistId() !== 'mars133') return;
    if (!target || target.alive === false) return;
    if (this.rng.next() * 100 >= 5) return;
    this.fx.push({ kind: 'assist', id: 'mars133', name: this.assist.name, text: '火星133追击' });
    this.logMsg(`火星133辅助射击：追击${target.name}，造成 4 点物理伤害`);
    this.dealDamage(target, 4, { attack: true, type: 'physical', sources: ['火星133'] });
  }

  // 飞鹰解体攻击：使用多段攻击卡时，追加一次等于机体速度的物理伤害（每张卡一次）
  tryHawkBreak(view, target) {
    if (this.phase !== 'vehicle' || this.assistId() !== 'hawk_break') return;
    // 「多段」按这张卡实际打出的伤害段数算：times 叠乘，多段效果（如飓风旋扇 全体+单体）也计入
    const segments = (view.effects || [])
      .filter((e) => ['damage', 'damage_all', 'damage_random', 'damage_pierce'].includes(e.type))
      .reduce((n, e) => n + (e.times || 1), 0);
    if (segments < 2) return;
    const t = this.resolveTarget(target);
    if (!t) return;
    const speed = this.playerSpeed();
    if (speed <= 0) return;
    this.fx.push({ kind: 'assist', id: 'hawk_break', name: this.assist.name, text: `解体攻击 ${speed}` });
    this.logMsg(`飞鹰解体攻击：${this.labels.mech}速度 ${speed}，对${t.name}追加 ${speed} 点物理伤害`);
    this.dealDamage(t, speed, { attack: true, type: 'physical', sources: ['飞鹰解体攻击'] });
  }

  // 杰罗号·火箭炮支援：回合结束时对炙蚀层数最高的敌人造成 4 点火力伤害。
  tryMatRocket() {
    if (this.phase !== 'vehicle' || this.assistId() !== 'mat_rocket') return;
    const poisoned = this.aliveEnemies().filter((e) => (e.statuses?.poison || 0) > 0);
    if (!poisoned.length) return;
    const target = poisoned.reduce((a, x) => ((x.statuses.poison || 0) > (a.statuses.poison || 0) ? x : a));
    this.fx.push({ kind: 'assist', id: 'mat_rocket', name: this.assist.name, text: `火箭炮支援 · ${target.name}` });
    this.logMsg(`「火箭炮支援」：回合结束，对 ${target.name} 造成 4 点火力伤害`);
    this.dealDamage(target, 4, { attack: true, type: 'firepower', sources: ['火箭炮支援'] });
  }

  // 爱罗二号·MAT吉普陆战援护：同一回合光线与火力都命中同一目标时，赋予装甲破损并锐视。
  tryMatJeepSupport(target, type) {
    if (this.phase !== 'vehicle' || this.assistId() !== 'mat_jeep') return;
    if (!target || target.alive === false) return;
    if (type !== 'light' && type !== 'firepower') return;
    const entry =
      this.airo2HitTypesThisTurn[target.uid] ||
      (this.airo2HitTypesThisTurn[target.uid] = { light: false, firepower: false, triggered: false });
    if (entry.triggered) return;
    entry[type] = true;
    if (!entry.light || !entry.firepower) return;
    entry.triggered = true;
    const actor = this.actor;
    if (!actor) return;
    if (target.hp > 0) this.addStatus(target, 'vulnerable', 2);
    this.addStatus(actor, 'keen_sight', 1);
    this.fx.push({ kind: 'assist', id: 'mat_jeep', name: this.assist.name, text: '光线 + 火力命中' });
    this.logMsg(`「MAT吉普陆战援护」：光线与火力命中 ${target.name}，装甲破损 +2、锐视 +1`);
  }

  // 防卫军战机·面包师傅驾驶的油罐车：每场战斗首次被敌方攻击打到 50% 以下时反击全体。
  tryTacOilTruck(target, beforeHp) {
    if (this.tacOilTruckUsed || this.phase !== 'vehicle' || this.assistId() !== 'tac_oil_truck') return false;
    if (!target || target !== this.v || target.hp <= 0 || target.maxHp <= 0 || beforeHp == null) return false;
    if (!(beforeHp * 2 > target.maxHp && target.hp * 2 <= target.maxHp)) return false;
    this.tacOilTruckUsed = true;
    this.fx.push({ kind: 'assist', id: 'tac_oil_truck', name: this.assist.name, text: '油罐车反击' });
    this.logMsg('「面包师傅驾驶的油罐车」：机体耐久降至 50% 以下，对敌方全体反击');
    for (const en of this.aliveEnemies()) {
      this.dealDamage(en, 10, { attack: true, type: 'firepower', sources: ['面包师傅驾驶的油罐车'] });
    }
    for (const en of this.aliveEnemies()) this.addStatus(en, 'poison', 2);
    return true;
  }

  // TAC爱罗号·黑豹号支援：每回合首次攻击有至少 2 层装甲破损的敌人时追加 6 点物理伤害。
  tryTacPanther(target) {
    if (this.tacPantherUsedThisTurn || this.phase !== 'vehicle' || this.assistId() !== 'tac_panther') return false;
    if (!target || target.alive === false || target.hp <= 0) return false;
    if ((target.statuses?.vulnerable || 0) < 2) return false;
    this.tacPantherUsedThisTurn = true;
    this.fx.push({ kind: 'assist', id: 'tac_panther', name: this.assist.name, text: '黑豹号支援' });
    this.logMsg(`「黑豹号支援」：首次攻击装甲破损 ${target.name}，追加 6 点物理伤害`);
    this.dealDamage(target, 6, { attack: true, type: 'physical', sources: ['黑豹号支援'] });
    return true;
  }

  // 鹰号·银鲨炮架设：累计命中 6 次追加 12 点光线伤害，每回合最多发射一次。
  tryTacEagleShot(target) {
    if (this.phase !== 'vehicle' || this.assistId() !== 'tac_silver_shark') return;
    this.tacEagleCharge += 1;
    if (this.tacEagleCharge < 6 || this.tacEagleFiredThisTurn) return;
    const shotTarget = target && target.alive ? target : this.lowestHpEnemy();
    if (!shotTarget) return;
    this.tacEagleFiredThisTurn = true;
    this.tacEagleCharge -= 6;
    this.fx.push({ kind: 'assist', id: 'tac_silver_shark', name: this.assist.name, text: `银鲨炮 · 余 ${this.tacEagleCharge}` });
    this.logMsg(`「银鲨炮架设」：累计命中 6 次，对 ${shotTarget.name} 追加 12 点光线伤害（余 ${this.tacEagleCharge}）`);
    this.dealDamage(shotTarget, 12, { attack: true, type: 'light', sources: ['银鲨炮'], tacEagleShot: true });
  }

  // 判断卡牌是否包含火力攻击伤害（含双类型卡）。
  cardHasFirepowerDamage(view) {
    if (!view || view.type !== 'attack') return false;
    if (view.damageType === 'firepower') return true;
    return (view.effects || []).some(
      (e) =>
        ['damage', 'damage_all', 'damage_random', 'damage_pierce', 'damage_salvo'].includes(e.type) &&
        e.damageType === 'firepower'
    );
  }

  isAoeAttackCard(view) {
    return view?.type === 'attack' && (view.effects || []).some((e) => e.type === 'damage_all' || e.type === 'status_all');
  }

  takeRandomCardFromPile(pileKey, predicate) {
    const pile = this.piles[pileKey];
    if (!pile?.length) return null;
    const candidates = pile.filter(predicate);
    if (!candidates.length) return null;
    const card = this.rng.pick(candidates);
    const index = pile.indexOf(card);
    if (index >= 0) pile.splice(index, 1);
    return card;
  }

  recoverFromDiscard(predicate, opts = {}) {
    if (this.piles.hand.length >= this.handLimit()) return null;
    const card = this.takeRandomCardFromPile('discard', predicate);
    if (!card) return null;
    if (opts.keepThroughRefuel) card.keepThroughRefuelTurn = this.turn + 1;
    this.piles.hand.push(card);
    this.fx.push({ kind: 'draw', card: card.id });
    return card;
  }

  drawRandomSkillFromDraw() {
    if (this.piles.hand.length >= this.handLimit()) return null;
    const card = this.takeRandomCardFromPile('draw', (c) => this.db.cards.get(c.id)?.type === 'skill');
    if (!card) return null;
    card.discount = (card.discount || 0) + 1;
    card.discountTurn = this.turn;
    this.piles.hand.push(card);
    this.fx.push({ kind: 'draw', card: card.id });
    return card;
  }

  // 安德罗米达·飞龙直升机武器运输：燃油耗尽时回收弃牌堆的火力攻击卡。
  tryZatDragonFuelRecover() {
    if (this.phase !== 'vehicle' || this.assistId() !== 'zat_dragon') return;
    const card = this.recoverFromDiscard(
      (c) => this.cardHasFirepowerDamage(this.db.cards.get(c.id)),
      { keepThroughRefuel: true }
    );
    if (!card) return;
    const name = this.db.cards.get(card.id)?.name || card.id;
    this.fx.push({ kind: 'assist', id: 'zat_dragon', name: this.assist.name, text: `回收 · ${name}` });
    this.logMsg(`「飞龙直升机武器运输」：燃油耗尽，回收「${name}」至手牌`);
  }

  // 燕子号·兔熊巡逻车突击：每回合首次攻击未命中时追伤。
  tryZatPatrolMiss(target) {
    if (this.phase !== 'vehicle' || this.assistId() !== 'zat_patrol') return;
    if (this.zatTsubameMissUsedThisTurn) return;
    if (!target || target.alive === false) return;
    this.zatTsubameMissUsedThisTurn = true;
    this.fx.push({ kind: 'assist', id: 'zat_patrol', name: this.assist.name, text: `未命中反击 · ${target.name}` });
    this.logMsg(`「兔熊巡逻车突击」：攻击未命中，对 ${target.name} 追加 8 点物理伤害`);
    this.dealDamage(target, 8, { attack: true, type: 'physical', sources: ['兔熊巡逻车突击'] });
  }

  // 神鹰号·野狼777放电牵制：每回合首次对敌施加炙蚀时追加。
  tryZatCondorPoison(target) {
    if (this.phase !== 'vehicle' || this.assistId() !== 'zat_wolf777') return;
    if (this.condorPoisonUsedThisTurn) return;
    if (!target || target === this.v || target === this.tiga) return;
    this.condorPoisonUsedThisTurn = true;
    this.addStatus(target, 'poison', 1);
    const proc = this.rng.next() * 100 < 25;
    if (proc) this.addStatus(target, 'paralyze', 1);
    this.fx.push({ kind: 'assist', id: 'zat_wolf777', name: this.assist.name, text: proc ? '额外炙蚀 + 麻痹' : '额外炙蚀' });
    this.logMsg(`「野狼777放电牵制」：首次施加炙蚀，额外 +1${proc ? '，并使目标麻痹 1 回合' : ''}`);
  }

  // 天鲸号·内置化学分析室：每回合首次攻击多减益敌人后抽技能卡并减费。
  tryZatChemLab(target) {
    if (this.phase !== 'vehicle' || this.assistId() !== 'zat_chem_lab') return;
    if (this.zatChemUsedThisTurn) return;
    if (!target || target.alive === false || target.hp <= 0) return;
    const debuffs = Object.entries(target.statuses || {}).filter(
      ([key, value]) => value > 0 && this.cfg.statuses?.[key]?.type === 'debuff'
    ).length;
    if (debuffs < 2) return;
    this.zatChemUsedThisTurn = true;
    const card = this.drawRandomSkillFromDraw();
    const name = card ? this.db.cards.get(card.id)?.name || card.id : '';
    this.fx.push({
      kind: 'assist',
      id: 'zat_chem_lab',
      name: this.assist.name,
      text: card ? `抽取 · ${name}` : '抽牌堆无技能卡',
    });
    this.logMsg(
      card
        ? `「内置化学分析室」：分析 ${target.name} 的 ${debuffs} 种减益，抽取「${name}」（本回合费用 -1）`
        : `「内置化学分析室」：${target.name} 拥有 ${debuffs} 种减益，但抽牌堆没有技能卡`
    );
  }

  // F-106战斗机·多机出动：第 2 回合开始全体羁绊伤害。
  tryMacSortie() {
    if (this.phase !== 'vehicle' || this.assistId() !== 'mac_sortie' || this.turn !== 2 || this.macSortieUsed) return false;
    this.macSortieUsed = true;
    const bonds = this.run.bonds?.length || 0;
    const extra = Math.min(3, Math.floor(bonds / 2));
    const amount = 4 + extra;
    const alive = this.aliveEnemies();
    if (!alive.length) return false;
    this.fx.push({ kind: 'assist', id: 'mac_sortie', name: this.assist.name, text: `全体 ${amount}` });
    this.logMsg(`「多机出动」：第 2 回合开始，对敌方全体造成 ${amount} 点羁绊伤害（${bonds} 位羁绊，额外 +${extra}）`);
    for (const e of alive) this.dealDamage(e, amount, { bond: true, sources: ['多机出动'] });
    return this.checkEnd();
  }

  // 麦基三号·MAC鼹鼠号奔赴地下：单次受击损失 10+ 后，下回合发一张临时防御机动。
  tryMacMoleQueue(target, loss) {
    if (this.phase !== 'vehicle' || this.assistId() !== 'mac_mole') return;
    if (this.macMoleUsedThisTurn || loss < 10) return;
    if (!target || target !== this.v) return;
    this.macMoleUsedThisTurn = true;
    this.addCardToHand('evade');
    this.fx.push({ kind: 'assist', id: 'mac_mole', name: this.assist.name, text: '下回合临时防御机动' });
    this.logMsg(`「MAC鼹鼠号奔赴地下」：单次损失 ${loss} 点耐久，下回合开始获得临时「防御机动」`);
  }

  // 麦基二号合体形态·MAC直升机道具运输。
  tryMac2HeliAssist(view) {
    if (this.phase !== 'vehicle' || this.mac2Form !== 'combined' || this.assistId() !== 'mac_heli') return;
    if (this.mac2HeliUsedThisTurn || view?.type !== 'attack' || (view.cost || 0) < 2) return;
    this.mac2HeliUsedThisTurn = true;
    const card = this.recoverFromDiscard((c) => this.db.cards.get(c.id)?.type === 'skill');
    const name = card ? this.db.cards.get(card.id)?.name || card.id : '';
    this.fx.push({ kind: 'assist', id: 'mac_heli', name: this.assist.name, text: card ? `回收 · ${name}` : '弃牌堆无技能卡' });
    this.logMsg(
      card
        ? `「MAC直升机道具运输」：回收「${name}」至手牌`
        : '「MAC直升机道具运输」：弃牌堆没有技能卡'
    );
  }

  // 麦基二号分离形态·α号与β号交叉掩护。
  tryMac2CrossAssist(view) {
    if (this.phase !== 'vehicle' || this.mac2Form !== 'separated' || this.assistId() !== 'mac_cross') return;
    if (this.mac2CrossUsedThisTurn || !this.isAoeAttackCard(view)) return;
    this.mac2CrossUsedThisTurn = true;
    const count = this.cardHitTargetsThisCard?.size || 0;
    const amount = Math.min(12, count * 4);
    if (amount <= 0) return;
    this.gainBlock(this.v, amount);
    this.fx.push({ kind: 'assist', id: 'mac_cross', name: this.assist.name, text: `命中 ${count} 名 · 护盾 +${amount}` });
    this.logMsg(`「α号与β号交叉掩护」：群体攻击命中 ${count} 名敌人，获得 ${amount} 点护盾`);
  }

  // 麦基二号：合体 ⇄ 分离，保留资源、触发次数与跨战斗形态。
  switchMac2Form(form) {
    if (this.mech?.id !== 'mac_2' || !['combined', 'separated'].includes(form)) return false;
    if (this.mac2Form === form) return false;
    this.run.setMac2Form?.(form);
    this.mac2Form = form;
    const swapId = (c) => {
      if (c && MAC2_CARD_SWAP[c.id]) c.id = MAC2_CARD_SWAP[c.id];
    };
    // 当前正在打出的牌还未进入弃牌堆，单独替换。
    if (this.playingCard) swapId(this.playingCard);
    for (const key of ['hand', 'draw', 'discard']) {
      for (const c of this.piles[key] || []) swapId(c);
    }
    this.fx.push({ kind: 'form', form });
    this.logMsg(`${this.mech.name}：${form === 'separated' ? '分离为α号与β号' : 'α号与β号重新合体'}`);
    this.logMsg(`协战切换为「${this.assist?.name || ''}」`);
    return true;
  }

  // 麦基一号·MAC鲨鱼号潜入海底：回合结束前记录敌方护盾总量并转为自身护盾。
  tryMacSharkShield() {
    if (this.phase !== 'vehicle' || this.assistId() !== 'mac_shark') return;
    const total = this.aliveEnemies().reduce((sum, e) => sum + Math.max(0, e.block || 0), 0);
    const amount = Math.min(15, Math.floor(total * 0.3));
    if (amount <= 0) return;
    this.gainBlock(this.v, amount);
    this.fx.push({ kind: 'assist', id: 'mac_shark', name: this.assist.name, text: `护盾 +${amount}` });
    this.logMsg(`「MAC鲨鱼号潜入海底」：敌方护盾合计 ${total}，获得 ${amount} 点护盾`);
  }

  // 皮帕坦克：仅对当前带护盾的目标增伤。
  pipaBonus(enemy) {
    return this.assistId() === 'pipa' && enemy?.block > 0 ? 7 : 0;
  }

  // 海豚号：受到伤害时 55% 降低 5 点并获得 1 回合弹药充足；每回合最多触发一次。
  tryDolphinSave(target, loss) {
    if (this.assistId() !== 'dolphin') return 0;
    if (!target || !target.isVehicle || target.hp <= 0) return 0;
    if (this.assistUsed.dolphin) return 0;
    if (this.rng.next() >= 0.55) return 0;
    this.assistUsed.dolphin = true;
    this.addStatus(target, 'ammo', 1);
    this.fx.push({ kind: 'assist', id: 'dolphin', name: this.assist.name });
    this.logMsg('海豚号协战：伤害被压低 5 点，获得弹药充足');
    return 5;
  }

  vehicleStrike(target, base, view, opts = {}) {
    const damageType = opts.damageType || view.damageType;
    const dmg = this.vehicleDamage(base, target, damageType, opts);
    const crit = Array.isArray(this._sources) && this._sources.includes('暴击');
    this.dealDamage(target, dmg, {
      attack: true,
      type: damageType,
      crit,
      pierce: !!opts.pierce,
      shieldIgnorePct: opts.shieldIgnorePct,
    });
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
      // 反向状态：虚弱 / 空能 / 弹尽
      const rev = this.v.statuses[REVERSE_STATUS[typeKey]] || 0;
      if (rev) {
        d -= rev;
        src.push({ strength: '虚弱', energy: '空能', firepower: '弹尽' }[typeKey]);
      }
    }
    if (this.turnDamageBonus && damageType === 'firepower') { d += this.turnDamageBonus; src.push('德拉姆车'); }
    const pipa = this.pipaBonus(enemy);
    if (pipa) { d += pipa; src.push('皮帕坦克'); }
    if (this.assistId() === 'connery' && damageType === 'firepower') { d += 2; src.push('康纳利07'); }
    // 猎犬号巡逻：火力伤害 +2
    if (this.assistId() === 'hound_patrol' && damageType === 'firepower') { d += 2; src.push('猎犬号巡逻'); }
    // 海浪号侦查：未分离时全体伤害 +2
    if (this.assistId() === 'wave_scout' && !this.separated) { d += 2; src.push('海浪号侦查'); }
    if (enemy.tags.includes('超古代') && this.passives.ancientGene) { d += 2; src.push('超古代基因'); }
    if (damageType === 'light' && this.passives.light) { d += 3; src.push('既是光'); }
    // 拳击手：物理伤害 +2
    if (damageType === 'physical' && this.passives.boxer) { d += 2; src.push('拳击手'); }
    // 岚大助·不要射击，岚（进阶）：单段攻击卡伤害 +1
    if (this.cardSingleHit && this.hasAbility('arashi')) { d += 1; src.push('不要射击，岚'); }
    if (this.passives.neverGiveUp && this.outmatched()) { d += this.run.bondCount(); src.push('根本赢不了'); }
    if (this.hasAbility('rena')) {
      const extra = Math.floor(this.playerSpeed() * 0.4);
      if (extra > 0) { d += extra; src.push('飞的更高'); }
    }
    if (this.hasAbility('nakajima')) {
      const sp = this.playerSpeed();
      if (sp > 5) { d += (sp - 5) * 3; src.push('出色的矛盾'); }
    }
    if (this.hasAbility('yazumi') && this.fuel <= 1) { d *= 2; src.push('我怎么可能不怕死呢'); }
    const pb = this.playerDamageBonus(this.v, damageType, enemy);
    if (pb.flat) {
      d += pb.flat;
      src.push(...pb.sources);
    }
    // 恒星观测员：对宇宙词条的敌人 +2
    if (this.passives.planetObserver && enemy.tags?.includes('宇宙')) { d += 2; src.push('恒星观测员'); }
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
    // 海洋之光：对「水生」词条的敌人 +2
    if (this.passives.oceanLight && enemy.tags?.includes('水生')) { d += 2; src.push('海洋之光'); }
    // 回忆中的老师：对「负能量」词条的怪兽 +2
    if (this.passives.memoryTeacher && enemy.tags?.includes('负能量')) { d += 2; src.push('回忆中的老师'); }
    // 文明的监视员：对「机械」词条的敌人 +2
    if (this.passives.civilizationObserver && enemy.tags?.includes('机械')) { d += 2; src.push('文明监视员'); }
    // 火星救援：对「融合兽」词条的敌人 +2
    if (this.passives.marsRescue && enemy.tags?.includes('融合兽')) { d += 2; src.push('火星救援'); }
    // 比太阳还强的光：物理伤害 +3
    if (this.passives.brighterThanSun && damageType === 'physical') { d += 3; src.push('比太阳还强的光'); }
    // 朝夕相处的哥莫拉：物理伤害 +2
    if (this.passives.gomoraCompanion && damageType === 'physical') { d += 2; src.push('朝夕相处的哥莫拉'); }
    // 地球并不只属于人类：对带有异常状态的敌人每次伤害 +3
    if (this.passives.earthNotOnlyHumans && this.isDebuffed(enemy)) { d += 3; src.push('地球并不只属于人类'); }
    // 光剑：物理伤害 +25%
    if (damageType === 'physical' && this.v.statuses.light_sword) { d = Math.round(d * 1.25); src.push('光剑'); }
    // 生命的倒计时：不在燃油只剩 1 格 / 最后一回合时，物理伤害 +5
    if (this.passives.lifeCountdown && damageType === 'physical' && !this.countdownActive()) {
      d += 5;
      src.push('生命的倒计时');
    }
    // 爆发：造成的伤害翻倍
    if (this.burstActive(this.v)) { d *= 2; src.push('爆发'); }
    // 奇迹之人：第七回合伤害翻倍
    if (this.passives.miracleMan && this.turn === 7) { d *= 2; src.push('奇迹之人'); }
    // 吉井玲子·人类不是为了等待死亡而存在的：耐久低于 30% 时，攻击卡伤害 +20%
    if (
      this.run.hasBond('yoshii') &&
      this.attackCardDamageContext &&
      this.v.maxHp > 0 &&
      this.v.hp * 10 < this.v.maxHp * 3
    ) {
      d = Math.round(d * 1.2);
      src.push('人类不是为了等待死亡而存在的');
    }
    // 夜袭队 T4·加油！：机体剩余燃油为 1 时，机体阶段攻击卡伤害 +20%。
    if (
      this.phase === 'vehicle' &&
      this.assistId() === 'chester_cheer' &&
      this.fuel === 1 &&
      this.attackCardDamageContext &&
      !opts.assistBonus &&
      !opts.bond
    ) {
      d = Math.round(d * 1.2);
      src.push(this.assist?.name || '加油！');
    }
    if (this.v.statuses.weak) d = Math.floor(d * 0.75);
    if (opts.ignoreDef) src.push('无视防御');
    else if (this.lightPiercesDefense(this.actor)) src.push('光明');
    else d = Math.max(1, Math.round(d * (1 - Math.min(0.6, (enemy.def || 0) * 0.06))));
    if (enemy.statuses.vulnerable) d = Math.floor(d * 1.5);
    // 机体阶段同样吃暴击率：人间体被动（比如飞鸟的锐利）与「锐视」在这里都生效
    const crit = this.rng.next() * 100 < this.critChanceOf(this.v);
    if (crit) {
      d *= this.critMultiplier();
      src.push('暴击');
      this.cardCrit = true;
      this.triggerFirstCritBurst(this.v);
      this.triggerNeedleOnCrit(this.v);
      this.onPlayerCrit(this.v);
    }
    this._sources = src;
    return d;
  }

  tigaAttack(enemy, base, damageType, opts = {}) {
    const src = [];
    let d = base;
    if (damageType === 'light' && this.passives.light) { d += 3; src.push('既是光'); }
    // 拳击手：物理伤害 +2
    if (damageType === 'physical' && this.passives.boxer) { d += 2; src.push('拳击手'); }
    // 岚大助·不要射击，岚（进阶）：单段攻击卡伤害 +1
    if (this.cardSingleHit && this.hasAbility('arashi')) { d += 1; src.push('不要射击，岚'); }
    if (this.tiga.form === 'multi' && damageType === 'light') { d += 1; src.push('复合型'); }
    if (this.tiga.form === 'power' && damageType === 'physical') { d += 1; src.push('力量型'); }
    if (enemy.tags.includes('超古代') && this.passives.ancientGene) { d += 2; src.push('超古代基因'); }
    if (this.passives.neverGiveUp && this.outmatched()) { d += this.run.bondCount(); src.push('根本赢不了'); }
    // 羁绊能力对光之巨人一样生效，速度按当前形态算
    const tgSpeed = this.actorSpeed();
    if (this.hasAbility('rena')) {
      const extra = Math.floor(tgSpeed * 0.4);
      if (extra > 0) { d += extra; src.push('飞的更高'); }
    }
    if (this.hasAbility('nakajima') && tgSpeed > 5) { d += (tgSpeed - 5) * 3; src.push('出色的矛盾'); }
    const typeKey = damageType === 'physical' ? 'strength' : damageType === 'light' ? 'energy' : damageType === 'firepower' ? 'firepower' : null;
    if (typeKey && !opts.skipStatus) {
      const st = this.tiga.statuses[typeKey] || 0;
      d += st;
      if (st) src.push({ strength: '力量', energy: '能源', firepower: '炮火' }[typeKey]);
      const rev = this.tiga.statuses[REVERSE_STATUS[typeKey]] || 0;
      if (rev) {
        d -= rev;
        src.push({ strength: '虚弱', energy: '空能', firepower: '弹尽' }[typeKey]);
      }
    }
    if (this.hasAbility('yazumi') && this.isLastTigaRound()) { d *= 2; src.push('我怎么可能不怕死呢'); }
    const pb = this.playerDamageBonus(this.tiga, damageType, enemy);
    if (pb.flat) {
      d += pb.flat;
      src.push(...pb.sources);
    }
    // 恒星观测员 / 奇迹之人
    if (this.passives.planetObserver && enemy.tags?.includes('宇宙')) { d += 2; src.push('恒星观测员'); }
    if (this.passives.friendship && this.run.vehicleUp.firepower > 0) {
      d += this.run.vehicleUp.firepower;
      src.push('友谊的背后');
    }
    if (this.passives.evolutionTree && enemy.tags?.includes('植物')) { d += 2; src.push('神秘进化树'); }
    if (this.passives.flowers && this.aliveEnemies().length > 1) { d += 2; src.push('花·太阳·雨'); }
    if (this.passives.noPain && enemy.tags?.includes('超兽')) { d += 2; src.push('超兽没有痛觉'); }
    if (this.passives.memoryTeacher && enemy.tags?.includes('负能量')) { d += 2; src.push('回忆中的老师'); }
    // 文明的监视员：对「机械」词条的敌人 +2
    if (this.passives.civilizationObserver && enemy.tags?.includes('机械')) { d += 2; src.push('文明监视员'); }
    // 火星救援：对「融合兽」词条的敌人 +2
    if (this.passives.marsRescue && enemy.tags?.includes('融合兽')) { d += 2; src.push('火星救援'); }
    // 比太阳还强的光：物理伤害 +3
    if (this.passives.brighterThanSun && damageType === 'physical') { d += 3; src.push('比太阳还强的光'); }
    // 朝夕相处的哥莫拉：物理伤害 +2
    if (this.passives.gomoraCompanion && damageType === 'physical') { d += 2; src.push('朝夕相处的哥莫拉'); }
    // 地球并不只属于人类：对带有异常状态的敌人每次伤害 +3
    if (this.passives.earthNotOnlyHumans && this.isDebuffed(enemy)) { d += 3; src.push('地球并不只属于人类'); }
    // 生命的倒计时：不在燃油只剩 1 格 / 最后一回合时，物理伤害 +5
    if (this.passives.lifeCountdown && damageType === 'physical' && !this.countdownActive()) {
      d += 5;
      src.push('生命的倒计时');
    }
    if (this.burstActive(this.tiga)) { d *= 2; src.push('爆发'); }
    if (this.passives.miracleMan && this.turn === 7) { d *= 2; src.push('奇迹之人'); }
    // 海洋之光 / 盖亚 V2 / 光剑
    if (this.passives.oceanLight && enemy.tags?.includes('水生')) { d += 2; src.push('海洋之光'); }
    if (this.ultraCfg.duo && (this.tiga.form === 'gaia2' || this.tiga.form === 'sv')) { d += 1; src.push('盖亚 V2'); }
    if (damageType === 'physical' && this.tiga.statuses.light_sword) { d = Math.round(d * 1.25); src.push('光剑'); }
    if (
      this.run.hasBond('yoshii') &&
      this.attackCardDamageContext &&
      this.tiga.maxHp > 0 &&
      this.tiga.hp * 10 < this.tiga.maxHp * 3
    ) {
      d = Math.round(d * 1.2);
      src.push('人类不是为了等待死亡而存在的');
    }
    if (this.tiga.statuses.weak) d = Math.floor(d * 0.75);
    if (opts.ignoreDef) {
      src.push('无视防御');
    } else if (this.lightPiercesDefense(this.actor)) {
      src.push('光明');
    } else {
      d = Math.max(1, Math.round(d * (1 - Math.min(0.6, (enemy.def || 0) * 0.06))));
    }
    if (enemy.statuses.vulnerable) d = Math.floor(d * 1.5);
    const crit = this.rng.next() * 100 < this.critChanceOf(this.tiga);
    if (crit) {
      d *= this.critMultiplier();
      src.push('暴击');
      this.cardCrit = true;
      this.triggerFirstCritBurst(this.tiga);
      this.triggerNeedleOnCrit(this.tiga);
      this.onPlayerCrit(this.tiga);
    }
    this._sources = src;
    this.dealDamage(enemy, d, {
      attack: true,
      type: damageType,
      crit,
      sources: src,
      pierce: !!opts.pierce,
      shieldIgnorePct: opts.shieldIgnorePct,
    });
  }

  // 大空大地：异常状态按 statuses 表里的 type=debuff 判定，避免把增益 / 护盾误算进来。
  isDebuffed(target) {
    if (!target?.statuses) return false;
    return Object.keys(target.statuses).some(
      (key) => (target.statuses[key] || 0) > 0 && this.cfg.statuses?.[key]?.type === 'debuff'
    );
  }

  // 是否有增益状态（含 type=power 的自动护盾、战术分析、能量吸收）。
  isBuffed(target) {
    if (!target?.statuses) return false;
    return Object.keys(target.statuses).some((key) => {
      if ((target.statuses[key] || 0) <= 0) return false;
      const type = this.cfg.statuses?.[key]?.type;
      return type === 'buff' || type === 'power';
    });
  }

  // 真中剑悟·带来笑容的花：解除一种减益（整层清除）。
  cleanseOneDebuff(target) {
    if (!target?.statuses) return null;
    const key = Object.keys(this.cfg.statuses || {}).find(
      (k) => this.cfg.statuses[k]?.type === 'debuff' && (target.statuses[k] || 0) > 0
    );
    if (!key) return null;
    return this.clearDebuffByKey(target, key, 'cleanse') ? key : null;
  }

  // 玩家攻击的统一加伤入口：旧角色被动与三名新人间体的条件加伤都在这里。
  playerDamageBonus(actor = this.actor, damageType = null, enemy = null) {
    const out = { flat: 0, sources: [] };
    // 岸田文夫·他是宇宙人（进阶）：对「宇宙」词条敌人伤害 +2
    if (
      enemy?.tags?.includes('宇宙') &&
      this.run.hasBond('kishida') &&
      this.hasAbility('kishida')
    ) {
      out.flat += 2;
      out.sources.push('他是宇宙人');
    }
    // 吉村公三·生物字典：战斗第一回合造成的伤害 +2
    if (this.run.hasBond('yoshimura') && this.phase === 'vehicle' && this.turn === 1) {
      out.flat += 2;
      out.sources.push('生物字典');
    }
    if (this.passives.lightWarrior) {
      out.flat += 2;
      out.sources.push('光之战士');
    }
    // 比留间弦人·快往这边逃！：自身没有护盾时，攻击卡每段伤害 +1
    if (
      this.passives.quickEscape &&
      this.attackCardDamageContext &&
      actor &&
      (actor === this.v || actor === this.tiga) &&
      (actor.block || 0) <= 0
    ) {
      out.flat += 1;
      out.sources.push('快往这边逃！');
    }
    // 朝日胜人·我也是有勇气的：自身没有减益状态时，攻击卡每段伤害 +2
    if (
      this.passives.iHaveCourageToo &&
      this.attackCardDamageContext &&
      actor &&
      (actor === this.v || actor === this.tiga) &&
      !this.isDebuffed(actor)
    ) {
      out.flat += 2;
      out.sources.push('我也是有勇气的');
    }
    // 现在正是拯救地球之时：早田 / 诸星 / 乡 / 北斗每解锁一位，伤害 +1
    const allies = this.run.unlockedAllies || 0;
    if (this.passives.saveEarthNow && allies > 0) {
      out.flat += allies;
      out.sources.push('现在正是拯救地球之时');
    }
    if (this.passives.heroNeeded && actor && actor.maxHp) {
      const missing = 1 - Math.max(0, actor.hp) / actor.maxHp;
      const steps = Math.floor(missing * 10 + 1e-9);
      if (steps > 0) {
        out.flat += steps;
        out.sources.push('英雄是必要的');
      }
    }
    // 优秀新人：造成的伤害 +1
    if (this.passives.excellentRookie) {
      out.flat += 1;
      out.sources.push('优秀新人');
    }
    // 凑家兄弟·染上我的本色吧：物理伤害与光线伤害各 +2
    if (this.passives.dyeMeMyColors && (damageType === 'physical' || damageType === 'light')) {
      out.flat += 2;
      out.sources.push('染上我的本色吧');
    }
    // 夏川遥辉·秘传的空手道：物理伤害 +3
    if (this.passives.secretKarate && damageType === 'physical') {
      out.flat += 3;
      out.sources.push('秘传的空手道');
    }
    // 真中剑悟·剑悟，你是光：光线伤害 +3
    if (this.passives.youAreLight && damageType === 'light') {
      out.flat += 3;
      out.sources.push('剑悟，你是光');
    }
    // 红凯·二流的正义：敌人当前耐久百分比高于自身时，每次伤害 +3
    if (
      this.passives.secondRateJustice &&
      actor?.maxHp > 0 &&
      enemy?.maxHp > 0 &&
      enemy.hp * actor.maxHp > actor.hp * enemy.maxHp
    ) {
      out.flat += 3;
      out.sources.push('二流的正义');
    }
    // 朝仓陆·命运由我自己决定：耐久低于 25% 时物理伤害 +3
    if (this.passives.fateIsMine && damageType === 'physical' && actor?.maxHp > 0 && actor.hp * 4 < actor.maxHp) {
      out.flat += 3;
      out.sources.push('命运由我自己决定');
    }
    // 令人·还早两万年呢：攻击速度低于自身的敌人时，每次伤害 +2
    if (this.passives.twoTenThousandYears && enemy) {
      const mySpeed = this.playerSpeed();
      if (mySpeed > this.speedOf(enemy)) {
        out.flat += 2;
        out.sources.push('还早两万年呢');
      }
    }
    // 当前这张攻击卡的临时加伤（第三张攻击卡 / 切换后的下一张攻击卡）
    if (this.cardDamageBonus) {
      out.flat += this.cardDamageBonus;
      out.sources.push(...(this.cardDamageBonusSources || []));
    }
    return out;
  }

  // 工藤优幸·力之贤者 / 风之霸者 / 光之勇者：使用攻击卡后按伤害类型获得对应状态。
  applyElementCardPassive(view) {
    if (!view || view.type !== 'attack') return;
    const actor = this.actor;
    if (!actor) return;
    if (this.passives.sageOfStrength && view.damageType === 'physical') {
      this.addStatus(actor, 'strength', 1);
      this.fx.push({ kind: 'passive', name: '力之贤者' });
      this.logMsg('「力之贤者」：力量 +1');
    }
    if (this.passives.overlordOfWind && view.damageType === 'firepower') {
      this.addStatus(actor, 'firepower', 1);
      this.fx.push({ kind: 'passive', name: '风之霸者' });
      this.logMsg('「风之霸者」：炮火 +1');
    }
    if (this.passives.overlordOfWind && !this.hasteGrantedThisTurn && this.attackSegments(view) >= 2) {
      this.hasteGrantedThisTurn = true;
      this.addStatus(actor, 'haste', 1);
      this.fx.push({ kind: 'passive', name: '风之霸者' });
      this.logMsg('「风之霸者」：首次多段攻击卡，加速 +1');
    }
    if (this.passives.heroOfLight && view.damageType === 'light') {
      this.addStatus(actor, 'energy', 1);
      this.fx.push({ kind: 'passive', name: '光之勇者' });
      this.logMsg('「光之勇者」：能源 +1');
    }
  }

  // 工藤优幸·我们是四人小队：回合开始时三种状态都在，获得光明与 1 点额外能量。
  applyFourPersonSquad() {
    if (!this.passives.fourPersonSquad) return;
    const actor = this.actor;
    if (!actor) return;
    const st = actor.statuses || {};
    if ((st.strength || 0) < 1 || (st.energy || 0) < 1 || (st.firepower || 0) < 1) return;
    actor.energy += 1;
    this.addStatus(actor, 'light', 1);
    this.fx.push({ kind: 'passive', name: '我们是四人小队' });
    this.logMsg('「我们是四人小队」：力量、能源、炮火均不低于 1 层，光明 1 回合、额外能量 +1');
  }

  // 夏川遥辉·最后的勇者：变身时，人间体三项强化等级总和每满 3 级获得一份奖励。
  applyLastHeroTransformBonus() {
    if (!this.passives.lastHero || !this.tiga) return;
    const h = this.run.humanUp || {};
    const total = (h.physique || 0) + (h.control || 0) + (h.aim || 0);
    const tiers = Math.floor(total / 3);
    if (tiers <= 0) return;
    this.addStatus(this.tiga, 'strength', tiers);
    this.addStatus(this.tiga, 'energy', tiers);
    this.gainBlock(this.tiga, tiers * 5);
    this.fx.push({ kind: 'passive', name: '最后的勇者' });
    this.logMsg(`「最后的勇者」：人间体强化合计 ${total} 级，力量 / 能源 +${tiers}、护盾 +${tiers * 5}`);
  }

  // 真中剑悟·也是人类：具有不良状态时，回合开始额外获得 1 点能量。
  applyStillHumanEnergy() {
    if (!this.passives.stillHuman) return;
    const actor = this.actor;
    if (!actor || !this.isDebuffed(actor)) return;
    actor.energy += 1;
    this.fx.push({ kind: 'passive', name: '也是人类' });
    this.logMsg('「也是人类」：具有不良状态，额外能量 +1');
  }

  // 真中剑悟·带来笑容的花：同时有增益与减益时，解除一种减益并给 1 回合爆发，每战最多 2 次。
  applySmilingFlower(actor = this.actor) {
    if (!this.passives.smilingFlower || !actor || this.smilingFlowerCount >= 2) return;
    if (!this.isBuffed(actor) || !this.isDebuffed(actor)) return;
    const removed = this.cleanseOneDebuff(actor);
    if (!removed) return;
    this.smilingFlowerCount++;
    this.addStatus(actor, 'burst', 1);
    this.fx.push({ kind: 'passive', name: '带来笑容的花' });
    this.logMsg(
      `「带来笑容的花」：解除 ${this.cfg.statuses[removed]?.name || removed}，爆发 1 回合（${this.smilingFlowerCount}/2）`
    );
  }

  // 明日见奏大·被委托的救赎：燃料耗尽时为机体恢复最大耐久的 2%。
  onFuelExhausted() {
    if (this.phase !== 'vehicle' || !this.v) return;
    this.tryZatDragonFuelRecover();
    // 森本绫乃·Ager MAX的守望（普通）：燃油耗尽时 40% 给机体 3 层炮火。
    if (this.run.hasBond('musashi_morimoto') && this.rng.next() * 100 < 40) {
      this.addStatus(this.v, 'firepower', 3);
      this.fx.push({ kind: 'bond', name: 'Ager MAX的守望', text: '炮火 +3' });
      this.logMsg('「Ager MAX的守望」：燃油耗尽，炮火 +3');
    }
    if (!this.passives.entrustedRedemption) return;
    const heal = Math.max(1, Math.floor((this.v.maxHp || 0) * 0.02));
    const before = this.v.hp;
    this.heal(this.v, heal);
    const gained = this.v.hp - before;
    this.fx.push({ kind: 'passive', name: '被委托的救赎' });
    this.logMsg(`「被委托的救赎」：${this.labels.fuel}耗尽，恢复 ${gained} 点耐久`);
  }

  // 明日见奏大·从悲剧身上跨越：每次完成燃油补给后获得 3 层力量 / 能源 / 炮火。
  onFuelRefilled() {
    if (!this.passives.crossTragedy || !this.v) return;
    this.addStatus(this.v, 'strength', 3);
    this.addStatus(this.v, 'energy', 3);
    this.addStatus(this.v, 'firepower', 3);
    this.fx.push({ kind: 'passive', name: '从悲剧身上跨越' });
    this.logMsg('「从悲剧身上跨越」：燃油补给完成，力量 / 能源 / 炮火各 +3');
  }

  // 千树怜「生命的倒计时」生效时点：机体燃油只剩 1 格，
  // 或奥特曼只剩最后一个持续回合。
  countdownActive() {
    if (!this.passives.lifeCountdown) return false;
    if (this.phase === 'vehicle' && this.fuel === 1) return true;
    return this.isLastTigaRound();
  }

  // 回合开始的被动：姬矢准 / 千树怜 / 东马快斗 / 日比野未来。
  applyTurnStartPassives(first = false) {
    const actor = this.actor;
    if (!actor) return;
    // 竭尽全力的呐喊：战斗或变身的第一回合，3 回合光明
    if (this.passives.desperateCry && first) {
      this.addStatus(actor, 'light', 3);
      this.fx.push({ kind: 'passive', name: '竭尽全力的呐喊' });
      this.logMsg('「竭尽全力的呐喊」：光明 3 回合');
    }
    // 与宿命战斗：机体战第一回合 15 护盾 + 3 力量
    if (this.passives.fightFate && first && this.phase === 'vehicle') {
      this.gainBlock(this.v, 15);
      this.addStatus(this.v, 'strength', 3);
      this.fx.push({ kind: 'passive', name: '与宿命战斗' });
      this.logMsg('「与宿命战斗」：护盾 +15、力量 +3');
    }
    // 亲手抓住未来：开战时耐久高于 80%，或变身时，1 回合爆发
    if (this.passives.grabFuture && first) {
      const highHp = this.phase === 'vehicle' && this.v.hp > this.v.maxHp * 0.8;
      if (highHp || this.phase === 'tiga') {
        this.addStatus(actor, 'burst', 1);
        this.fx.push({ kind: 'passive', name: '亲手抓住未来' });
        this.logMsg('「亲手抓住未来」：爆发 1 回合');
      }
    }
    // 我也是麦克斯：最终战第 1 回合 2 层弹药充足
    if (this.passives.iAmMax && this.isFinal && this.turn === 1 && this.phase === 'vehicle') {
      this.addStatus(this.v, 'ammo', 2);
      this.logMsg('「我也是麦克斯」：弹药充足 +2');
    }
    // 火与混沌归于石中：战斗 / 变身第一回合 2 回合光剑
    if (this.passives.fireChaosStone && first) {
      this.addStatus(actor, 'light_sword', 2);
      this.fx.push({ kind: 'passive', name: '火与混沌归于石中' });
      this.logMsg('「火与混沌归于石中」：光剑 2 回合');
    }
    // 睁开眼睛就能看见我：战斗 / 变身第一回合 3 层锐视
    if (this.passives.openEyes && first) {
      this.addStatus(actor, 'keen_sight', 3);
      this.fx.push({ kind: 'passive', name: '睁开眼睛就能看见我' });
      this.logMsg('「睁开眼睛就能看见我」：锐视 +3');
    }
    // 战地摄像：每回合 25% 获得 1 层战术分析
    if (this.passives.warCamera && this.rng.next() * 100 < 25) {
      this.addStatus(actor, 'power_draw', 1);
      this.fx.push({ kind: 'passive', name: '战地摄像' });
      this.logMsg('「战地摄像」：战术分析 +1');
    }
    // 未来的每一天：每回合 40% 获得 2 回合加速
    if (this.passives.futureDays && this.rng.next() * 100 < 40) {
      this.addStatus(actor, 'haste', 2);
      this.logMsg('「未来的每一天」：加速 +2');
    }
    // 连接天地的光：自身有 3 层战术分析时，每回合开始获得 1 回合光明与 1 层能源
    if (this.passives.lightConnectingSkyAndEarth && (actor.statuses?.power_draw || 0) >= 3) {
      this.addStatus(actor, 'light', 1);
      this.addStatus(actor, 'energy', 1);
      this.fx.push({ kind: 'passive', name: '连接天地的光' });
      this.logMsg('「连接天地的光」：光明 1 回合、能源 +1');
    }
    // 飞世优马·皓月与灼日：回合开始时，随机获得 1 层力量、能源或炮火
    if (this.passives.lunaSolis) {
      const key = this.rng.pick(['strength', 'energy', 'firepower']);
      this.addStatus(actor, key, 1);
      this.fx.push({ kind: 'passive', name: '皓月与灼日' });
      this.logMsg(`「皓月与灼日」：${this.cfg.statuses?.[key]?.name || key} +1`);
    }
    // 朝日胜人·爱好干净：回合开始时若自身没有减益状态，获得 4 点护盾
    if (this.passives.loveClean && !this.isDebuffed(actor)) {
      this.gainBlock(actor, 4);
      this.fx.push({ kind: 'passive', name: '爱好干净' });
      this.logMsg('「爱好干净」：自身没有减益状态，护盾 +4');
    }
    // 神乐元气·新世纪的英雄：进入战斗或变身时获得 2 层加速
    if (this.passives.newCenturyHero && first) {
      this.addStatus(actor, 'haste', 2);
      this.fx.push({ kind: 'passive', name: '新世纪的英雄' });
      this.logMsg('「新世纪的英雄」：加速 +2');
    }
    // 光石息吹·失去故乡流浪：只在战斗开始时获得 2 层加速，变身后不重复触发
    if (this.passives.wanderLostHome && first && this.phase === 'vehicle') {
      this.addStatus(actor, 'haste', 2);
      this.fx.push({ kind: 'passive', name: '失去故乡流浪' });
      this.logMsg('「失去故乡流浪」：加速 +2');
    }
    // 姬矢准·孤门一辉（进阶）：当前 actor 耐久低于 30% 时，每回合开始获得力量 / 能源各 1 层。
    if (
      this.run.hasBond('himeya_komon') &&
      this.hasAbility('himeya_komon') &&
      actor.maxHp > 0 &&
      actor.hp * 100 < actor.maxHp * 30
    ) {
      this.addStatus(actor, 'strength', 1);
      this.addStatus(actor, 'energy', 1);
      this.fx.push({ kind: 'bond', name: '不要放弃' });
      this.logMsg('「不要放弃」：耐久低于 30%，回合开始获得力量 +1、能源 +1');
    }
    // 梅田香·真正的妈妈不会不疼爱哥哥（进阶）：耐久低于 50% 时，每回合开始获得 3 点护盾。
    if (
      this.run.hasBond('ohtori_kaoru') &&
      this.hasAbility('ohtori_kaoru') &&
      actor.maxHp > 0 &&
      actor.hp * 100 < actor.maxHp * 50
    ) {
      this.gainBlock(actor, 3);
      this.fx.push({ kind: 'bond', name: '真正的妈妈不会不疼爱哥哥', text: '护盾 +3' });
      this.logMsg('「真正的妈妈不会不疼爱哥哥」：耐久低于 50%，回合开始获得 3 点护盾');
    }
    this.applyMiraiShingoBattleTurnStartBonds(actor);
  }

  // 飞世优马·亚刻，释放你的想象力吧：回合结束时，每有 1 点未使用能量，
  // 随机获得 1 回合弹药充足 / 爆发 / 光剑。
  applyReleaseImaginationEndTurn(actor = this.actor) {
    if (!this.passives.releaseImagination || !actor) return;
    const unused = Math.max(0, Math.floor(actor.energy || 0));
    if (unused <= 0) return;
    const pool = ['ammo', 'burst', 'light_sword'];
    const gained = [];
    for (let i = 0; i < unused; i++) {
      const key = this.rng.pick(pool);
      this.addStatus(actor, key, 1);
      gained.push(this.cfg.statuses?.[key]?.name || key);
    }
    this.fx.push({ kind: 'passive', name: '亚刻，释放你的想象力吧' });
    this.logMsg(`「亚刻，释放你的想象力吧」：${unused} 点未使用能量 → ${gained.join('、')}`);
  }

  // 疗伤的石之翼：本回合没有获得护盾时，回合结束恢复 0.5% 最大耐久（至少 1 点）
  stoneWingHeal(actor = this.actor) {
    if (!this.passives.stoneWing) return 0;
    if (!actor || actor.alive === false || (actor.hp || 0) <= 0) return 0;
    if (this.blockGainedThisTurn > 0) return 0;
    const heal = Math.max(1, Math.floor((actor.maxHp || 0) * 0.005));
    this.heal(actor, heal);
    this.fx.push({ kind: 'passive', name: '疗伤的石之翼' });
    this.logMsg(`「疗伤的石之翼」：本回合没有使用护盾，恢复 ${heal} 点耐久`);
    return heal;
  }

  // 光是纽带 / 珍藏的图拉依伽枪：奥特曼耐久耗尽时，消耗持续回合换取续命。
  tryUltraRevive(target) {
    if (!target || target !== this.tiga) return false;
    if (!this.passives.lightBond && !this.passives.turaygaGun) return false;
    if (target.hp > 0) return false;
    let revived = false;
    if (this.passives.lightBond) {
      while (target.hp <= 0 && target.turnsLeft > 1) {
        target.turnsLeft -= 1;
        const heal = Math.max(1, Math.floor(target.maxHp * 0.35));
        target.hp = 0;
        this.heal(target, heal);
        this.fx.push({ kind: 'turn', amount: -1 });
        this.logMsg(`「光是纽带」：消耗 1 个持续回合，恢复 ${heal} 点耐久（剩余 ${target.turnsLeft}）`);
        revived = true;
      }
    }
    if (this.passives.turaygaGun && target.hp <= 0 && target.turnsLeft > 1) {
      target.turnsLeft -= 1;
      const heal = Math.max(1, Math.floor(target.maxHp * 0.1));
      target.hp = 0;
      this.heal(target, heal);
      this.addCardToHand('companion_thoughts');
      this.fx.push({ kind: 'turn', amount: -1 });
      this.logMsg(`「珍藏的图拉依伽枪」：失去 1 个持续回合，恢复 ${heal} 点耐久，手牌加入「伙伴的思念」`);
      revived = true;
    }
    return revived;
  }

  // 它自由了：击败敌人时，25% 让剩下的敌人眩晕 1 回合
  itsFreeStun() {
    if (!this.passives.itsFree) return;
    if (this.rng.next() * 100 >= 25) return;
    const rest = this.aliveEnemies();
    if (!rest.length) return;
    for (const e of rest) this.addStatus(e, 'stun', 1);
    this.fx.push({ kind: 'passive', name: '它自由了' });
    this.logMsg(`「它自由了」：剩下的 ${rest.length} 名敌人眩晕 1 回合`);
  }

  // 击败敌人的统一钩子：坂田次郎 / 岸田文夫 / 光石息吹
  onEnemyDefeated(target = null) {
    if (target && this.silverEagleMark === target.uid) this.clearSilverEagleMark();
    // 芹泽和也·赢回人们的信赖（进阶）：每场战斗首次击杀敌人后，获得 5 点护盾。
    if (this.run.hasBond('sakomizu_serizawa') && this.hasAbility('sakomizu_serizawa')) {
      const actor = this.actor;
      if (actor && actor.hp > 0 && this.oncePerBattle('sakomizu_serizawa_kill')) {
        this.gainBlock(actor, 5);
        this.fx.push({ kind: 'bond', name: '赢回人们的信赖', text: '护盾 +5' });
        this.logMsg('「赢回人们的信赖」：本场首次击杀敌人，获得 5 点护盾');
      }
    }
    // 异生兽：整局累计，留给下一只异生兽登场时兑现。
    if (target) {
      const layers = this.tagEffects(target)
        .filter((f) => f.type === 'space_beast')
        .reduce((n, f) => n + (f.amount || 1), 0);
      if (layers > 0) {
        this.run.spaceBeastPending = (this.run.spaceBeastPending || 0) + layers;
        this.logMsg(
          `「异生兽」：${target.name} 死亡，已积蓄 ${this.run.spaceBeastPending} 层，下一只异生兽登场时随机获得`
        );
      }
    }
    // 姬矢准·根来甚藏（普通）：按敌人基础 ID 记录新种类，每累计 2 种获得 15 经费；记录跨战斗保留。
    if (target && this.run.hasBond('himeya_negoro')) {
      const run = this.run;
      if (!run.bondProgress || typeof run.bondProgress !== 'object' || Array.isArray(run.bondProgress)) {
        run.bondProgress = {};
      }
      const rec =
        run.bondProgress.himeya_negoro && typeof run.bondProgress.himeya_negoro === 'object'
          ? run.bondProgress.himeya_negoro
          : (run.bondProgress.himeya_negoro = { species: [] });
      if (!Array.isArray(rec.species)) rec.species = [];
      const tid = target.tid;
      if (typeof tid === 'string' && tid && !rec.species.includes(tid)) {
        rec.species.push(tid);
        const n = rec.species.length;
        if (n % 2 === 0) {
          run.addBudget(15);
          this.fx.push({ kind: 'bond', name: '传递真相', text: '经费 +15' });
          this.logMsg(`「传递真相」：累计击杀 ${n} 种新敌人，获得 15 经费`);
        } else {
          this.fx.push({ kind: 'bond', name: '传递真相', text: `记录 ${n} 种` });
          this.logMsg(`「传递真相」：记录新种类「${target.name}」（${n} 种）`);
        }
      }
    }
    // 城野惠美·怪兽安魂曲：每个阶段首次击败敌人时恢复 3% 最大耐久
    if (this.run.hasBond('jono_megumi') && this.phaseFirst('jono_megumi_kill_first')) {
      const actor = this.actor;
      if (actor && actor.hp > 0) {
        const amount = Math.max(1, Math.floor((actor.maxHp || 0) * 0.03));
        const before = actor.hp;
        this.heal(actor, amount);
        const gained = actor.hp - before;
        this.fx.push({ kind: 'bond', name: '怪兽安魂曲' });
        this.logMsg(`「怪兽安魂曲」：本阶段首次击败敌人，恢复 ${gained} 点耐久`);
      }
    }
    if (this.run.hasBond('sakata_jiro')) {
      const actor = this.actor;
      if (actor) {
        actor.energy += 1;
        this.fx.push({ kind: 'bond', name: '击败怪兽的承诺' });
        this.logMsg('「击败怪兽的承诺」：击败敌人，能量 +1');
      }
    }
    if (
      target?.tags?.includes('宇宙') &&
      this.run.hasBond('kishida') &&
      this.hasAbility('kishida') &&
      !this.kishidaAlienDrawUsed
    ) {
      this.kishidaAlienDrawUsed = true;
      this.drawCards(1);
      this.fx.push({ kind: 'bond', name: '他是宇宙人' });
      this.logMsg('「他是宇宙人」：首次击败宇宙人，抽 1 张牌');
    }
    if (this.passives.battleAwakening) {
      this.fx.push({ kind: 'passive', name: '战斗的觉悟' });
      this.logMsg('「战斗的觉悟」：击败敌人，抽 2 张牌');
      this.drawCards(2);
    }
  }

  // 动态把一张卡加进手牌（不进牌堆，回合结束自动消失）。
  // 续命类被动通常在敌方阶段触发，此时手牌已经弃掉，先排队、等下一回合抽完牌再补进来。
  addCardToHand(id) {
    if (!this.db.cards.has(id)) return null;
    if (!this.bonusHand) this.bonusHand = [];
    this.bonusHand.push(id);
    return id;
  }

  flushBonusHand() {
    if (!this.bonusHand || !this.bonusHand.length) return;
    const ids = this.bonusHand;
    this.bonusHand = [];
    for (const id of ids) {
      const inst = { uid: `h${++this.cardUid}`, id, mode: this.phase === 'tiga' ? 'tiga' : 'vehicle', temp: true };
      this.piles.hand.push(inst);
      this.fx.push({ kind: 'draw', card: id });
      this.logMsg(`手牌加入「${this.db.cards.get(id)?.name || id}」`);
    }
  }

  // 暴击率：基础值 + 每层「锐视」5%（机体阶段拿到的锐视会带进迪迦形态）+ 蓄力 + 形态加成
  critChanceOf(actor = this.actor) {
    // 比留间弦人·我去解决：本场第一张攻击卡必定暴击
    if (this.blazarGuaranteedCrit && actor && (actor === this.v || actor === this.tiga)) return 100;
    let sight = actor?.statuses?.keen_sight || 0;
    if (actor && actor !== this.v) sight += this.v?.statuses?.keen_sight || 0;
    // 蓄力对机体与奥特曼都生效（机体侧的来源见鹰号「高能激光」）；形态暴击只属于奥特曼形态
    let extra = actor?.statuses?.crit_up || 0;
    if (actor === this.tiga) extra += this.ultraCfg.forms?.[actor.form]?.crit || 0;
    // 朝仓陆·命运由我自己决定：自身耐久低于 50% 时暴击率 +15%
    if (
      this.passives.fateIsMine &&
      actor &&
      (actor === this.v || actor === this.tiga) &&
      actor.maxHp > 0 &&
      actor.hp * 2 < actor.maxHp
    ) {
      extra += 15;
    }
    // 基础暴击两边不同：机体 5%，变身后 20%；瞄准等共享加成在 run 里已经并进来
    const base = actor === this.v ? this.run.vehicleCritChance : this.run.critChance;
    return base + sight * 5 + extra;
  }

  // 朝仓陆·咚shine：每场战斗首次暴击时，为当前形态添加 1 回合爆发
  triggerFirstCritBurst(actor = this.actor) {
    if (!this.passives.dongShine || this.geedFirstCritUsed || !actor) return;
    this.geedFirstCritUsed = true;
    this.addStatus(actor, 'burst', 1);
    this.fx.push({ kind: 'passive', name: '咚shine' });
    this.logMsg('「咚shine」：首次暴击，爆发 1 回合');
  }

  // 夏川遥辉·宇宙的针：暴击获得 1 层力量，每回合最多 3 次
  triggerNeedleOnCrit(actor = this.actor) {
    if (!this.passives.needleOfUniverse || !actor || this.needleCritStrengthCount >= 3) return;
    this.needleCritStrengthCount++;
    this.addStatus(actor, 'strength', 1);
    this.fx.push({ kind: 'passive', name: '宇宙的针' });
    this.logMsg(`「宇宙的针」：暴击获得力量 +1（本回合 ${this.needleCritStrengthCount}/3）`);
  }

  // 玩家攻击暴击后的羁绊事件：塞拉普通（每 3 次暴击）+ 姬矢准西条凪进阶（每回合首次暴击护盾）。
  // 多段攻击每段独立进入这里；跨变身保留累计，新战斗由字段初始化清零。
  onPlayerCrit(actor = this.actor) {
    if (!actor || (actor !== this.v && actor !== this.tiga)) return;
    if (this.run.hasBond('himeya_sera')) {
      this.himeyaSeraCritCount += 1;
      if (this.himeyaSeraCritCount % 3 === 0) {
        this.addStatus(actor, 'power_draw', 1);
        this.fx.push({ kind: 'bond', name: '拍到好看的照片了吗' });
        this.logMsg('「拍到好看的照片了吗」：累计 3 次暴击，战术分析 +1');
      }
    }
    if (
      this.run.hasBond('himeya_nagi') &&
      this.hasAbility('himeya_nagi') &&
      this.himeyaNagiCritShieldTurn !== this.playerTurns
    ) {
      this.himeyaNagiCritShieldTurn = this.playerTurns;
      this.fx.push({ kind: 'bond', name: '或许姬矢真的值得信任', text: '护盾 +8' });
      this.logMsg('「或许姬矢真的值得信任」：本回合首次暴击，获得 8 点护盾');
      this.gainBlock(actor, 8);
    }
  }

  // 姬矢准·西条凪（普通）：攻击卡未命中时 +1 锐视，每回合最多 2 次（按 playerTurns 记）。
  onHimeyaNagiMiss() {
    if (!this.attackCardDamageContext) return;
    if (!this.run.hasBond('himeya_nagi')) return;
    if (this.himeyaNagiMissTurn !== this.playerTurns) {
      this.himeyaNagiMissTurn = this.playerTurns;
      this.himeyaNagiMissCount = 0;
    }
    if (this.himeyaNagiMissCount >= 2) return;
    const actor = this.actor;
    if (!actor) return;
    this.himeyaNagiMissCount += 1;
    this.addStatus(actor, 'keen_sight', 1);
    this.fx.push({ kind: 'bond', name: '眼前所见未必就是真相' });
    this.logMsg(`「眼前所见未必就是真相」：攻击未命中，锐视 +1（本回合 ${this.himeyaNagiMissCount}/2）`);
  }

  // 你那眼泪是什么：暴击伤害 ×3（默认 ×2）
  critMultiplier() {
    return this.passives.yourTears ? 3 : 2;
  }

  // 一生悬命：耐久每下降 35%，每回合能量 +1（最多 +2）
  desperateEnergy(actor = this.actor) {
    if (!this.passives.wholehearted) return 0;
    if (!actor || !actor.maxHp) return 0;
    const missing = Math.max(0, 1 - Math.max(0, actor.hp) / actor.maxHp);
    return Math.min(2, Math.floor((missing * 100) / 35 + 1e-9));
  }

  // 爆发：层数只表示剩余回合，只要还有层数，造成的伤害就翻倍
  burstActive(actor = this.actor) {
    return !!(actor && (actor.statuses?.burst || 0) > 0);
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
    this.applyXigTurnStartBonds();
    // 春野武藏羁绊的回合开始效果：日浦①（仅机体）/ 森本②（仅奥特曼）/ 卡欧斯①（两阶段）。
    // 调用点在能量初始化与炙蚀 tick 之后，所以额外的行动能量不会被重设，森本②看的是当前耐久。
    this.applyMusashiTurnBonds();
  }

  // 春野武藏：回合开始羁绊（日浦① / 森本② / 卡欧斯①）。
  applyMusashiTurnBonds() {
    // 日浦晴光·托举勇者的天空（普通）：仅机体阶段，30% 获得 1 点行动能量。
    if (
      this.phase === 'vehicle' &&
      this.v &&
      this.run.hasBond('musashi_hiura') &&
      this.rng.next() * 100 < 30
    ) {
      this.v.energy += 1;
      this.fx.push({ kind: 'bond', name: '托举勇者的天空', text: '行动能量 +1' });
      this.logMsg('「托举勇者的天空」：机体回合开始，获得 1 点行动能量');
    }
    // 森本绫乃·这只青蛙承载着我的信念（进阶）：仅奥特曼阶段，当前耐久严格低于 35% 时
    // 30% 获得 1 回合爆发。applyTurnBonds 在炙蚀 tick 之后，所以读的是当前耐久。
    if (
      this.phase === 'tiga' &&
      this.tiga &&
      this.tiga.maxHp > 0 &&
      this.tiga.hp * 100 < this.tiga.maxHp * 35 &&
      this.run.hasBond('musashi_morimoto') &&
      this.hasAbility('musashi_morimoto') &&
      this.rng.next() * 100 < 30
    ) {
      this.addStatus(this.tiga, 'burst', 1);
      this.fx.push({ kind: 'bond', name: '这只青蛙承载着我的信念', text: '爆发 1 回合' });
      this.logMsg('「这只青蛙承载着我的信念」：耐久低于 35%，爆发 1 回合');
    }
    // 卡欧斯·没有心的混沌（普通）：两阶段均生效；无存活敌人时不掷骰。先掷 20% 再选目标。
    if (this.run.hasBond('musashi_chaos')) {
      const alive = this.aliveEnemies();
      if (alive.length && this.rng.next() * 100 < 20) {
        const target = this.rng.pick(alive);
        this.addStatus(target, 'ally', 1);
        this.fx.push({ kind: 'bond', name: '没有心的混沌', text: `${target.name} · 同战 1 回合` });
        this.logMsg(`「没有心的混沌」：${target.name} 获得同战 1 回合`);
      }
    }
  }

  // ---------- 矢的猛：羁绊 / 机体专属机制 ----------

  // 每个阶段（人类机体 / 奥特曼）分别一次的触发机会；形态切换不重置。
  phaseFirst(key) {
    const k = `${this.phase}:${key}`;
    if (this.phaseFirstUsed.has(k)) return false;
    this.phaseFirstUsed.add(k);
    return true;
  }

  handLimit() {
    const base = this.cfg.vehicle.handLimit || 8;
    if (this.phase !== 'vehicle') return base;
    return base + (this.assist?.handLimitBonus || 0);
  }

  // 下一回合开始时结算的在途武器（如 R-1 导弹）。返回是否已经分出胜负。
  resolvePendingTurnStart() {
    if (!this.pendingTurnStart?.length) return false;
    const list = this.pendingTurnStart.splice(0);
    for (const item of list) {
      if (item.kind !== 'r1_missile') continue;
      const foes = this.aliveEnemies();
      if (!foes.length) continue;
      const name = item.name || '在途R-1导弹';
      this.fx.push({ kind: 'assist', id: 'ugm_r1_missile', name, text: `抵达 · 全体 ${item.amount} 火力` });
      this.logMsg(`「${name}」抵达：对敌方全体造成 ${item.amount} 点火力伤害`);
      for (const enemy of [...foes]) {
        if (!enemy.alive) continue;
        const dmg = this.vehicleDamage(item.amount, enemy, item.damageType || 'firepower');
        const crit = Array.isArray(this._sources) && this._sources.includes('暴击');
        this.dealDamage(enemy, dmg, {
          attack: true,
          type: item.damageType || 'firepower',
          crit,
          sources: [name, ...(this._sources || [])],
        });
        if (this.checkEnd()) return true;
      }
    }
    return false;
  }

  // 太空七号的阿米巴侵蚀：手牌中的阿米巴在回合结束时先扣耐久；
  // 仅当数据仍配置 hpPct > 0 时才按百分比失去耐久（删除/0/undefined 则跳过，不再兜底扣 1），再加 1 张污染卡进弃牌堆。
  applyAmoebaEndTurn() {
    if (this.phase !== 'vehicle') return;
    const erosion = this.mech?.erosion;
    if (!erosion) return;
    const cardId = erosion.card || 'amoeba_overflow';
    const handCount = this.piles.hand.filter((c) => c.id === cardId).length;
    if (handCount > 0) {
      const penalty = erosion.handPenalty ?? 3;
      this.logMsg(`外溢阿米巴：回合结束时手牌中仍有 ${handCount} 张，失去 ${penalty * handCount} 点耐久`);
      for (let i = 0; i < handCount; i++) {
        this.applyDirectLoss(this.v, penalty, '外溢阿米巴');
        if (this.v.hp <= 0) break;
      }
    }
    const hpPct = Number(erosion.hpPct) || 0;
    if (this.v.hp > 0 && hpPct > 0) {
      const loss = Math.max(1, Math.floor((this.v.maxHp * hpPct) / 100));
      this.applyDirectLoss(this.v, loss, erosion.name || '阿米巴侵蚀');
    }
    this.piles.discard.push({ uid: `a${++this.cardUid}`, id: cardId, mode: 'vehicle' });
    this.fx.push({ kind: 'assist', id: 'amoeba_erosion', name: erosion.name || '阿米巴侵蚀', text: '弃牌堆 +1 外溢阿米巴' });
    this.logMsg(`「${erosion.name || '阿米巴侵蚀'}」：将 1 张${this.db.cards.get(cardId)?.name || '外溢阿米巴'}加入弃牌堆`);
  }

  // 不视为敌方攻击的耐久损失：无视护盾，但照常触发低耐久被动与羁绊。
  applyDirectLoss(target, amount, sourceName = '') {
    if (!target || target.alive === false || !(amount > 0)) return 0;
    const beforeHp = target.hp;
    target.hp = Math.max(0, target.hp - amount);
    const lost = beforeHp - target.hp;
    if (lost <= 0) return 0;
    this.markPlayerHpLoss(target, lost);
    this.fx.push({ kind: 'damage', target: target.uid, amount: lost, blocked: 0, sources: sourceName ? [sourceName] : [] });
    this.logMsg(`${target.name} 失去 ${lost} 点耐久${sourceName ? `（${sourceName}）` : ''}`);
    if (target === this.v || target === this.tiga) {
      this.tryHoldingHand(target, beforeHp);
      this.tryBlazarRage(target, beforeHp);
      this.tryNeosCourage(target);
      this.tryNeosFuture(target, beforeHp);
      this.tryKenTurmoil(target, beforeHp);
      this.tryJiroCourage(target, lost);
      this.tryNambaraBomb(target, beforeHp);
      this.tryUenoSupport(target, beforeHp);
      this.tryNambaraMother(target, lost);
      this.tryYamatoLowHpBonds(target, beforeHp);
    }
    if (target.hp <= 0) {
      if (this.tryUltraRevive(target)) return lost;
      if (this.tryMotherPhoto(target)) return lost;
      if (this.tryLastStand(target)) return lost;
      if (this.tryShiroganeSave(target)) return lost;
      if (this.tryGeedSave(target)) return lost;
      target.hp = 0;
      if (target.isVehicle) {
        if (this.phase === 'vehicle') this.vehicleDown();
        else {
          this.phase = 'lost';
          this.fx.push({ kind: 'defeat', reason: 'crash' });
        }
      } else if (target === this.tiga) {
        this.iwamotoBomb();
        if (this.checkEnd()) return lost;
        this.phase = 'lost';
        this.fx.push({ kind: 'defeat', reason: 'tiga' });
      } else {
        target.alive = false;
        this.fx.push({ kind: 'death', target: target.uid });
        this.itsFreeStun();
        this.onEnemyDefeated(target);
        this.checkEnd();
      }
    }
    return lost;
  }

  // 城野惠美 / 阿露玛的「每个阶段首次耐久降至 X% 以下」与太空七号协战阈值。
  tryYamatoLowHpBonds(target, beforeHp) {
    if (!target || beforeHp == null) return;
    if (target !== this.v && target !== this.tiga) return;
    const maxHp = target.maxHp || 0;
    if (!(maxHp > 0) || target.hp <= 0) return;
    // 城野惠美·猛，再见了：30% 以下获得 10 护盾与 1 层爆发
    if (
      this.run.hasBond('jono_megumi') &&
      this.hasAbility('jono_megumi') &&
      beforeHp * 10 > maxHp * 3 &&
      target.hp * 10 <= maxHp * 3 &&
      this.phaseFirst('jono_megumi_low30')
    ) {
      this.gainBlock(target, 10);
      this.addStatus(target, 'burst', 1);
      this.fx.push({ kind: 'bond', name: '猛，再见了' });
      this.logMsg(`「猛，再见了」：${target.name} 耐久降至 30% 以下，护盾 +10、爆发 +1`);
    }
    // 阿露玛·有你在地球就不会有问题：50% 以下获得 1 力量与 1 能源，并令所有敌人虚弱 +2
    if (
      this.run.hasBond('aruma') &&
      this.hasAbility('aruma') &&
      beforeHp * 2 > maxHp &&
      target.hp * 2 <= maxHp &&
      this.phaseFirst('aruma_low50')
    ) {
      this.addStatus(target, 'strength', 1);
      this.addStatus(target, 'energy', 1);
      for (const enemy of this.aliveEnemies()) this.addStatus(enemy, 'weakness', 2);
      this.fx.push({ kind: 'bond', name: '有你在地球就不会有问题' });
      this.logMsg(`「有你在地球就不会有问题」：${target.name} 耐久降至 50% 以下，力量 +1、能源 +1，所有敌人虚弱 +2`);
    }
    // 太空七号·UGM 的声援：每场战斗首次 65% / 30% 各给 1 力量并移除 1 张阿米巴
    if (this.phase === 'vehicle' && target === this.v && this.assistId() === 'ugm_space_support') {
      if (!this.ugmSpaceSupport65Used && beforeHp * 100 > maxHp * 65 && target.hp * 100 <= maxHp * 65) {
        this.ugmSpaceSupport65Used = true;
        this.triggerUgmSpaceSupport('65%');
      }
      if (!this.ugmSpaceSupport30Used && beforeHp * 10 > maxHp * 3 && target.hp * 10 <= maxHp * 3) {
        this.ugmSpaceSupport30Used = true;
        this.triggerUgmSpaceSupport('30%');
      }
    }
  }

  triggerUgmSpaceSupport(label) {
    for (const key of ['strength', 'energy', 'firepower', 'haste']) this.addStatus(this.v, key, 3);
    const removed = this.removeRandomAmoeba();
    const name = this.assist?.name || 'UGM的声援';
    this.fx.push({
      kind: 'assist',
      id: 'ugm_space_support',
      name,
      text: `声援 · 力量 +3 · 能源 +3 · 炮火 +3 · 加速 +3${removed ? ' · 移除 1 张阿米巴' : ''}`,
    });
    this.logMsg(
      `「${name}」：耐久首次降至 ${label} 以下，获得 3 层力量、3 层能源、3 层炮火、3 层加速${removed ? '，移除 1 张外溢阿米巴' : ''}`
    );
  }

  // 从指定牌堆里随机移除 1 张外溢阿米巴（直接移出本场战斗，不进入弃牌堆/消耗堆）。
  removeRandomAmoeba(piles = ['hand', 'draw', 'discard']) {
    const cardId = this.mech?.erosion?.card || 'amoeba_overflow';
    const candidates = [];
    for (const key of piles) {
      for (const card of this.piles[key] || []) {
        if (card.id === cardId) candidates.push({ key, card });
      }
    }
    if (!candidates.length) return null;
    const picked = this.rng.pick(candidates);
    const pile = this.piles[picked.key];
    const index = pile.indexOf(picked.card);
    if (index >= 0) pile.splice(index, 1);
    return picked.card;
  }

  // 星凉子：每个阶段首次使用光线攻击卡获得 1 能源；人类机体阶段每 4 张光线攻击卡获得 1 力量。
  applyYamatoCardBonds(view) {
    if (!view || view.type !== 'attack' || view.damageType !== 'light') return;
    const actor = this.actor;
    if (!actor) return;
    if (this.run.hasBond('hoshi_ryoko') && this.phaseFirst('ryoko_light_first')) {
      this.addStatus(actor, 'energy', 1);
      this.fx.push({ kind: 'bond', name: '光之国的公主' });
      this.logMsg('「光之国的公主」：本阶段首次使用光线攻击卡，能源 +1');
    }
    if (this.phase === 'vehicle' && this.run.hasBond('hoshi_ryoko') && this.hasAbility('hoshi_ryoko')) {
      this.ryokoLightCardCount += 1;
      if (this.ryokoLightCardCount % 4 === 0) {
        this.addStatus(actor, 'strength', 1);
        this.fx.push({ kind: 'bond', name: '我好希望我是个地球人' });
        this.logMsg(`「我好希望我是个地球人」：人类机体阶段已使用 ${this.ryokoLightCardCount} 张光线攻击卡，力量 +1`);
      }
    }
  }

  clearSilverEagleMark() {
    this.silverEagleMark = null;
  }

  // 银色雄鹰：分离 / 合体，成对替换手牌、抽牌堆、弃牌堆与正在打出的牌；不额外生成卡牌。
  switchSilverEagleForm(form) {
    const next = form === 'separated' ? 'separated' : 'combined';
    if (this.phase !== 'vehicle' || this.mech?.id !== 'ugm_silver_eagle' || this.silverEagleForm === next) return false;
    this.run.setSilverEagleForm?.(next);
    this.silverEagleForm = next;
    const swapId = (card) => {
      if (card && SILVER_EAGLE_CARD_SWAP[card.id]) card.id = SILVER_EAGLE_CARD_SWAP[card.id];
    };
    if (this.playingCard) swapId(this.playingCard);
    for (const key of ['hand', 'draw', 'discard']) {
      for (const card of this.piles[key] || []) swapId(card);
    }
    if (next === 'combined') this.clearSilverEagleMark();
    this.fx.push({ kind: 'form', form: next });
    this.logMsg(`${this.mech.name}：${next === 'separated' ? '分离为α号与β号' : 'α号与β号重新合体'}`);
    this.logMsg(`协战切换为「${this.assist?.name || ''}」`);
    return true;
  }

  // 银色雄鹰（合体）·大和阵型编排：每回合首次攻击卡命中 ≥2 层装甲破损的敌人，追加 3 点伤害。
  // 两种形态共享每回合一次的触发次数；额外伤害带 assistBonus，避免递归触发。
  trySilverEagleFormationAssist(target, opts = {}) {
    if (this.phase !== 'vehicle' || this.assistId() !== 'silver_eagle_formation') return false;
    if (!opts.attack || opts.assistBonus || opts.silverFormationExtra) return false;
    if (!this.attackCardDamageContext || this.silverFormationUsedThisTurn) return false;
    if (!target || target === this.v || target === this.tiga || target.alive === false || target.hp <= 0) return false;
    const stacks = target.statuses?.vulnerable || 0;
    if (stacks < 2) return false;
    this.silverFormationUsedThisTurn = true;
    this.fx.push({
      kind: 'assist',
      id: 'silver_eagle_formation',
      name: this.assist?.name || '大和阵型编排',
      text: '额外伤害 +3',
    });
    this.logMsg(`「${this.assist?.name || '大和阵型编排'}」：本回合首次攻击命中装甲破损 ${stacks} 层的${target.name}，追加 3 点伤害`);
    this.dealDamage(target, 3, {
      attack: true,
      type: 'firepower',
      sources: ['大和阵型编排'],
      assistBonus: true,
      silverFormationExtra: true,
    });
    return true;
  }

  // ---------- 东马快斗 / DASH：模式切换、协战与羁绊 ----------

  // 机体阶段（含本次攻击直接结束战斗的瞬间）：击杀后 checkEnd 会把 phase 置为 won。
  get kaitoVehicleLike() {
    return this.phase === 'vehicle' || (this.phase === 'won' && !this.tiga);
  }

  isKaitoMechSpecialCard(view) {
    return !!(view && (this.mech?.special || []).includes(view.id));
  }

  // “特殊攻击卡”指当前机体 special 列表中 type=attack 的卡；追击 / 羁绊追加伤害不算。
  isKaitoSpecialAttack(view = this.playingView) {
    return !!(view && view.type === 'attack' && this.isKaitoMechSpecialCard(view));
  }

  // 飞鸟1号：默认模式 → 近战模式（单向）。同步替换手牌 / 抽牌堆 / 弃牌堆，不碰资源与触发次数。
  switchDashBird1Form(form = 'melee') {
    if (this.mech?.id !== 'dash_bird1' || form !== 'melee' || this.phase !== 'vehicle') return false;
    if (this.dashBird1Form === 'melee') {
      this.logMsg(`${this.mech.name}：已处于近战模式`);
      return false;
    }
    this.run.setDashBird1Form?.('melee');
    this.dashBird1Form = 'melee';
    const swapId = (card) => {
      if (card && DASH_BIRD1_CARD_SWAP[card.id]) card.id = DASH_BIRD1_CARD_SWAP[card.id];
    };
    if (this.playingCard) swapId(this.playingCard);
    for (const key of ['hand', 'draw', 'discard']) {
      for (const card of this.piles[key] || []) swapId(card);
    }
    this.fx.push({ kind: 'form', form: 'melee' });
    this.logMsg(`${this.mech.name}：切换至近战模式`);
    this.logMsg('「能量波爆击」已同步替换为「切割光线翼片」；不恢复耐久、能量、燃油，不重置协战触发次数');
    this.logMsg(`协战切换为「${this.assist?.name || ''}」`);
    return true;
  }

  // 母舰：普通模式 ⇄ 攻击模式（可逆）。只替换手牌/抽牌堆/弃牌堆/正在打出的专属攻击卡；
  // 不碰 exhaust、资源、每场一次记录或协战触发次数（模式跨战斗保留）。
  switchDashMothershipForm(form = 'attack') {
    if (this.mech?.id !== 'dash_mothership' || (form !== 'attack' && form !== 'default') || this.phase !== 'vehicle') {
      return false;
    }
    if (this.dashMothershipForm === form) {
      this.logMsg(`${this.mech.name}：已处于${form === 'attack' ? '攻击模式' : '普通模式'}`);
      return false;
    }
    this.run.setDashMothershipForm?.(form);
    this.dashMothershipForm = form;
    const swap = form === 'attack' ? DASH_MOTHERSHIP_CARD_SWAP : DASH_MOTHERSHIP_CARD_SWAP_REVERSE;
    const swapId = (card) => {
      if (card && swap[card.id]) card.id = swap[card.id];
    };
    if (this.playingCard) swapId(this.playingCard);
    for (const key of ['hand', 'draw', 'discard']) {
      for (const card of this.piles[key] || []) swapId(card);
    }
    this.fx.push({ kind: 'form', form });
    if (form === 'attack') {
      this.logMsg(`${this.mech.name}：切换至攻击模式`);
      this.logMsg('「空对空诸神黄昏导弹」已同步替换为「最终极限激光炮」；不恢复耐久、能量、燃油，不重置协战触发次数');
    } else {
      this.logMsg(`${this.mech.name}：恢复普通模式`);
      this.logMsg('「最终极限激光炮」已同步替换回「空对空诸神黄昏导弹」；不恢复耐久、能量、燃油，不重置协战触发次数');
    }
    this.logMsg(`协战切换为「${this.assist?.name || ''}」`);
    return true;
  }

  // 母舰·海陆支援“战术卡”口径：卡牌效果中无 block 且无任何直接伤害效果（不按 type==='skill'）。
  isTacticalCard(view) {
    return !(view?.effects || []).some(dashEffectDealsDamageOrShield);
  }

  // 东马快斗羁绊的“使用卡牌后”触发（护盾 / 下一张攻击卡加伤）。
  // 均使用跨变身单调的 playerTurns 作为每回合键；同回合切换形态或模式不会重置。
  applyKaitoCardUseBonds(view, category) {
    if (!view) return;
    const actor = this.actor;
    if (!actor) return;
    const has = (id) => this.run.hasBond(id);
    const adv = (id) => this.hasAbility(id);

    // 母舰默认协战（海陆支援）：每回合首次使用战术卡（无护盾且无伤害效果的卡）后，获得 3 点护盾。
    // 在卡牌效果结算后读取当前协战：使用「切换攻击模式」后已属攻击模式，不触发默认海陆支援；
    // 攻击模式使用「恢复普通模式」后回到普通模式，因该卡本身无伤害/护盾，按此口径可触发海陆支援。
    // 两种模式仍共用 kaitoCarrierAssistTurn（先触发默认再用光线命中，不会再触发一次）。
    if (
      this.kaitoVehicleLike &&
      this.assistId() === 'dash_mothership_assist' &&
      this.isTacticalCard(view) &&
      this.kaitoCarrierAssistTurn !== this.playerTurns
    ) {
      this.kaitoCarrierAssistTurn = this.playerTurns;
      const name = this.assist?.name || 'DASH阿尔法海陆支援';
      this.gainBlock(this.v, 3);
      this.fx.push({ kind: 'assist', id: 'dash_mothership_assist', name, text: '战术卡 · 护盾 +3' });
      this.logMsg(`「${name}」：本回合首次使用战术卡后，获得 3 点护盾`);
    }

    // 艾莉·你一定可以（进阶）：每回合首次使用技能卡后，获得 3 点护盾。
    if (
      has('kaito_elly') &&
      adv('kaito_elly') &&
      view.type === 'skill' &&
      this.kaitoEllySkillTurn !== this.playerTurns
    ) {
      this.kaitoEllySkillTurn = this.playerTurns;
      this.gainBlock(actor, 3);
      this.fx.push({ kind: 'bond', name: '你一定可以', text: '护盾 +3' });
      this.logMsg('「你一定可以」：本回合首次使用技能卡后，获得 3 点护盾');
    }

    // 土方茂·令人感动的心意（普通）：每回合首次使用防御卡后，获得 3 点护盾。
    if (
      has('kaito_hijikata') &&
      category === 'defense' &&
      this.kaitoHijikataDefenseTurn !== this.playerTurns
    ) {
      this.kaitoHijikataDefenseTurn = this.playerTurns;
      this.gainBlock(actor, 3);
      this.fx.push({ kind: 'bond', name: '令人感动的心意', text: '护盾 +3' });
      this.logMsg('「令人感动的心意」：本回合首次使用防御卡后，获得 3 点护盾');
    }

    // 土方茂·我们自己也要战斗（进阶）：每回合首次使用机体特殊卡后，下一张攻击卡额外造成 3 点伤害。
    if (
      has('kaito_hijikata') &&
      adv('kaito_hijikata') &&
      this.isKaitoMechSpecialCard(view) &&
      this.kaitoHijikataSpecialTurn !== this.playerTurns
    ) {
      this.kaitoHijikataSpecialTurn = this.playerTurns;
      this.kaitoNextAttackBonuses.push({ amount: 3, name: '我们自己也要战斗' });
      this.fx.push({ kind: 'bond', name: '我们自己也要战斗', text: '下一张攻击卡 +3' });
      this.logMsg('「我们自己也要战斗」：本回合首次使用机体特殊卡，下一张攻击卡额外造成 3 点伤害');
    }

    // 希恩·天才的灵感（普通）：每回合首次使用攻击卡后，下一张攻击卡额外造成 3 点伤害。
    // 本卡触发时其自身已在结算后，故只作用于之后再使用的攻击卡（由 playCard 开头读取 pending 加伤）。
    if (
      has('kaito_sean') &&
      view.type === 'attack' &&
      this.kaitoSeanSkillTurn !== this.playerTurns
    ) {
      this.kaitoSeanSkillTurn = this.playerTurns;
      this.kaitoNextAttackBonuses.push({ amount: 3, name: '天才的灵感' });
      this.fx.push({ kind: 'bond', name: '天才的灵感', text: '下一张攻击卡 +3' });
      this.logMsg('「天才的灵感」：本回合首次使用攻击卡，下一张攻击卡额外造成 3 点伤害');
    }

    // 木庭健次郎·即便人类并不完美（进阶）：每场战斗首次使用防御卡时，额外获得 5 点护盾。
    if (
      has('kaito_kiba') &&
      adv('kaito_kiba') &&
      category === 'defense' &&
      !this.kaitoKibaDefenseUsed
    ) {
      this.kaitoKibaDefenseUsed = true;
      this.gainBlock(actor, 5);
      this.fx.push({ kind: 'bond', name: '即便人类并不完美', text: '护盾 +5' });
      this.logMsg('「即便人类并不完美」：每场战斗首次使用防御卡时，额外获得 5 点护盾');
    }

    // 富冈贤三·亲自出击（普通）：机体阶段每回合首次使用机体特殊卡后，获得 3 点护盾。
    if (
      this.kaitoVehicleLike &&
      has('kaito_tomioka') &&
      this.isKaitoMechSpecialCard(view) &&
      this.kaitoTomiokaSpecialTurn !== this.playerTurns
    ) {
      this.kaitoTomiokaSpecialTurn = this.playerTurns;
      this.gainBlock(this.v, 3);
      this.fx.push({ kind: 'bond', name: '亲自出击', text: '护盾 +3' });
      this.logMsg('「亲自出击」：机体阶段本回合首次使用机体特殊卡后，获得 3 点护盾');
    }
  }

  // 兑现“下一张攻击卡额外造成 N 点伤害”：每张攻击卡只兑现一次，不按段数重复；
  // 追加伤害带 bond / extraDamage 标记，不递归触发攻击命中类效果。
  applyKaitoPendingAttackBonuses(bonuses, view, target) {
    if (!bonuses?.length) return;
    for (const bonus of bonuses) {
      const t = this.resolveTarget(target);
      if (!t) break;
      this.fx.push({ kind: 'bond', name: bonus.name, text: `追加伤害 ${bonus.amount}` });
      this.logMsg(`「${bonus.name}」：下一张攻击卡「${view.name}」额外造成 ${bonus.amount} 点伤害`);
      this.dealDamage(t, bonus.amount, {
        attack: true,
        type: view.damageType || 'physical',
        bond: true,
        extraDamage: true,
        sources: [bonus.name],
      });
    }
  }

  // 攻击卡本体命中敌方后触发的 DASH 协战 / 快斗羁绊。
  // 只统计攻击卡本体伤害段：协战 / 羁绊追加伤害带标记，不会再次进入这里。
  applyKaitoHitBonds(target, opts = {}, attacker = null) {
    if (!target || target === this.v || target === this.tiga) return;
    if (!(attacker === this.v || attacker === this.tiga)) return;
    if (!opts.attack || !this.attackCardDamageContext) return;
    if (opts.assistBonus || opts.bond || opts.counter || opts.extraDamage || opts.stillGoExtra || opts.tacEagleShot) {
      return;
    }
    const targetAlive = () => target.alive !== false && target.hp > 0;

    // 飞鸟3号·莱萨枪电击：每场战斗首次攻击卡命中，20% 概率麻痹目标 1 回合（只判定一次）。
    if (this.kaitoVehicleLike && this.assistId() === 'dash_bird3_assist' && !this.kaitoDashBird3AssistUsed) {
      this.kaitoDashBird3AssistUsed = true;
      const proc = targetAlive() && this.rng.next() * 100 < 20;
      if (proc) {
        this.addStatus(target, 'paralyze', 1);
        this.logMsg(`「莱萨枪电击」：本场首次攻击命中，${target.name} 麻痹 1 回合`);
      } else {
        this.logMsg('「莱萨枪电击」：本场首次攻击命中，麻痹判定未触发');
      }
      this.fx.push({
        kind: 'assist',
        id: 'dash_bird3_assist',
        name: this.assist?.name || '莱萨枪电击',
        text: proc ? '20% 判定成功 · 麻痹 1 回合' : '20% 判定失败',
      });
    }

    // 飞鸟2号·德林杰枪援护射击：每回合首次攻击卡命中，追加 3 点火力伤害。
    if (
      this.kaitoVehicleLike &&
      this.assistId() === 'dash_bird2_assist' &&
      this.kaitoDashBird2AssistTurn !== this.playerTurns
    ) {
      this.kaitoDashBird2AssistTurn = this.playerTurns;
      const name = this.assist?.name || '德林杰枪援护射击';
      this.fx.push({ kind: 'assist', id: 'dash_bird2_assist', name, text: '追加火力 3' });
      this.logMsg(`「${name}」：本回合首次攻击命中，追加 3 点火力伤害`);
      if (targetAlive()) {
        this.dealDamage(target, 3, {
          attack: true,
          type: 'firepower',
          sources: [name],
          assistBonus: true,
        });
      }
    }

    // 飞鸟1号·DASH杜卡迪机车援护突进：默认给盾 / 近战追加 3 点物理；两种模式共用每回合一次。
    if (
      this.kaitoVehicleLike &&
      (this.assistId() === 'dash_bird1_assist' || this.assistId() === 'dash_bird1_assist_melee') &&
      opts.type === 'physical' &&
      this.kaitoDash1AssistTurn !== this.playerTurns
    ) {
      this.kaitoDash1AssistTurn = this.playerTurns;
      const name = this.assist?.name || 'DASH杜卡迪机车援护突进';
      if (this.assistId() === 'dash_bird1_assist') {
        this.gainBlock(this.v, 3);
        this.fx.push({ kind: 'assist', id: 'dash_bird1_assist', name, text: '默认模式 · 护盾 +3' });
        this.logMsg(`「${name}」：默认模式本回合首次物理攻击命中，获得 3 点护盾`);
      } else {
        this.fx.push({ kind: 'assist', id: 'dash_bird1_assist_melee', name, text: '近战模式 · 额外物理 3' });
        this.logMsg(`「${name}」：近战模式本回合首次物理攻击命中，额外造成 3 点物理伤害`);
        if (targetAlive()) {
          this.dealDamage(target, 3, {
            attack: true,
            type: 'physical',
            sources: [name],
            assistBonus: true,
          });
        }
      }
    }

    // 母舰·DASH阿尔法空中支援（攻击模式）：每回合首次光线攻击命中，对被命中目标追加 3 点光线伤害。
    if (
      this.kaitoVehicleLike &&
      this.assistId() === 'dash_mothership_assist_attack' &&
      opts.type === 'light' &&
      this.kaitoCarrierAssistTurn !== this.playerTurns
    ) {
      this.kaitoCarrierAssistTurn = this.playerTurns;
      const name = this.assist?.name || 'DASH阿尔法空中支援';
      this.fx.push({ kind: 'assist', id: 'dash_mothership_assist_attack', name, text: '光线命中 · 追加伤害 3' });
      this.logMsg(`「${name}」：攻击模式本回合首次光线攻击命中，对${target.name}追加 3 点光线伤害`);
      if (targetAlive()) {
        this.dealDamage(target, 3, { attack: true, type: 'light', sources: [name], assistBonus: true });
      }
    }

    // 小石川瑞希·你就是麦克斯（进阶）：麦克斯阶段每回合首次攻击命中拥有强化状态的敌人，额外 3 点伤害。
    if (
      this.phase === 'tiga' &&
      this.run.hasBond('kaito_mizuki') &&
      this.hasAbility('kaito_mizuki') &&
      this.isBuffed(target) &&
      this.kaitoMizukiBuffedHitTurn !== this.playerTurns
    ) {
      this.kaitoMizukiBuffedHitTurn = this.playerTurns;
      this.fx.push({ kind: 'bond', name: '你就是麦克斯', text: '额外伤害 3' });
      this.logMsg(`「你就是麦克斯」：麦克斯阶段本回合首次攻击命中拥有强化状态的 ${target.name}，额外造成 3 点伤害`);
      if (targetAlive()) {
        this.dealDamage(target, 3, {
          attack: true,
          bond: true,
          extraDamage: true,
          type: opts.type || 'physical',
          sources: ['你就是麦克斯'],
        });
      }
    }

    // 希恩·A.G. MASER（进阶）：机体阶段每回合首次使用火力攻击卡命中，额外造成 5 点伤害。
    if (
      this.kaitoVehicleLike &&
      this.run.hasBond('kaito_sean') &&
      this.hasAbility('kaito_sean') &&
      this.playingView?.type === 'attack' &&
      this.playingView?.damageType === 'firepower' &&
      this.kaitoSeanMaserTurn !== this.playerTurns
    ) {
      this.kaitoSeanMaserTurn = this.playerTurns;
      this.fx.push({ kind: 'bond', name: 'A.G. MASER', text: '额外伤害 5' });
      this.logMsg(`「A.G. MASER」：机体阶段火力攻击卡 ${this.playingView?.name || ''} 命中，额外造成 5 点伤害`);
      if (targetAlive()) {
        this.dealDamage(target, 5, {
          attack: true,
          bond: true,
          extraDamage: true,
          type: opts.type || 'physical',
          sources: ['A.G. MASER'],
        });
      }
    }
  }

  // 木庭健次郎·即便人类并不完美（普通）：每回合首次受到攻击后，若自身仍有耐久，获得 1 层力量。
  // 只对敌方攻击结算；护盾完全吸收也算受到攻击，闪避 / 未命中不会进入 dealDamage。
  tryKaitoFirstAttacked(target, opts = {}, attacker = null) {
    if (!this.run.hasBond('kaito_kiba')) return false;
    if (!target || target !== this.actor || (target.hp || 0) <= 0) return false;
    if (!opts.attack || opts.assistBonus || opts.bond || opts.counter || opts.extraDamage || opts.stillGoExtra) return false;
    if (!attacker || attacker.isPlayer !== false) return false;
    if (this.kaitoKibaAttackTurn === this.playerTurns) return false;
    this.kaitoKibaAttackTurn = this.playerTurns;
    this.addStatus(target, 'strength', 1);
    this.fx.push({ kind: 'bond', name: '即便人类并不完美', text: '力量 +1' });
    this.logMsg('「即便人类并不完美」：本回合首次受到攻击后仍有耐久，获得 1 层力量');
    return true;
  }

  // 富冈贤三·做出痛苦抉择的责任（进阶）：耐久低于 50% 时，每回合首次受到攻击的伤害降低 10%。
  // 多段攻击只有第一段享受减伤并消耗本回合机会；按整数四舍五入，最低 1 点。
  applyKaitoLowHpMitigation(target, opts = {}, attacker = null, dmg = 0) {
    if (!this.run.hasBond('kaito_tomioka') || !this.hasAbility('kaito_tomioka')) return dmg;
    if (!target || target !== this.actor || !(target.maxHp > 0) || target.hp <= 0) return dmg;
    if (target.hp * 2 >= target.maxHp) return dmg;
    if (!opts.attack || opts.assistBonus || opts.bond || opts.counter || opts.extraDamage || opts.stillGoExtra) return dmg;
    if (!attacker || attacker.isPlayer !== false) return dmg;
    if (this.kaitoTomiokaMitigationTurn === this.playerTurns) return dmg;
    this.kaitoTomiokaMitigationTurn = this.playerTurns;
    const before = dmg;
    dmg = Math.max(1, Math.round(dmg * 0.9));
    if (dmg < before) {
      this.fx.push({ kind: 'bond', name: '做出痛苦抉择的责任', text: `减伤 ${before - dmg}` });
      this.logMsg(`「做出痛苦抉择的责任」：耐久低于 50%，本回合首次受到攻击的伤害降低 10%（${before} → ${dmg}）`);
    }
    return dmg;
  }

  // 艾莉·AI分析（普通）：每回合首次抽牌后，若手牌中不存在带护盾的卡（卡牌效果含 type==='block'），获得 1 层锐视。
  // 只在真正抽到牌后调用；第一次没满足也消耗本回合机会，本回合不再检查第二次抽牌。
  tryKaitoAfterDraw() {
    if (!this.run.hasBond('kaito_elly')) return false;
    if (this.kaitoEllyDrawTurn === this.playerTurns) return false;
    const actor = this.actor;
    if (!actor) return false;
    this.kaitoEllyDrawTurn = this.playerTurns;
    const hand = this.piles.hand || [];
    const hasBlockCard = hand.some((c) => (cardView(this.db, c).effects || []).some((e) => e.type === 'block'));
    if (hasBlockCard) return false;
    this.addStatus(actor, 'keen_sight', 1);
    this.fx.push({ kind: 'bond', name: 'AI分析', text: '锐视 +1' });
    this.logMsg('「AI分析」：本回合首次抽牌后，手牌中不存在带护盾的卡，获得 1 层锐视');
    return true;
  }

  // ---------- 高山我梦：XIG 机体 / 羁绊 ----------

  tryXigGeoHack(target, isPlayerTarget, attacker, opts = {}) {
    if (!opts.attack || isPlayerTarget || !target) return;
    if (this.phase !== 'vehicle' || this.assistId() !== 'xig_geo_hack' || this.xigGeoHackUsed) return;
    if (attacker !== this.v || !this.attackCardDamageContext || opts.bond || opts.assistBonus) return;
    if ((target.block || 0) <= 0) return;
    this.xigGeoHackUsed = true;
    const prevBlock = target.block || 0;
    const cut = Math.min(8, prevBlock);
    target.block -= cut;
    this.noteEnemyShieldCleared(target, prevBlock);
    this.fx.push({ kind: 'assist', id: 'xig_geo_hack', name: this.assist?.name || '吉欧基地数据侵入', text: `护盾 -${cut}` });
    this.logMsg(`「${this.assist?.name || '吉欧基地数据侵入'}」：攻击前削减 ${target.name} ${cut} 点护盾`);
  }

  tryXigSwordfishSupport(target, opts = {}) {
    if (this.phase !== 'vehicle' || this.assistId() !== 'xig_swordfish_support' || this.xigSwordfishSupportUsed) return;
    if (!target || target === this.v || target === this.tiga) return;
    if (!opts.attack || opts.bond || opts.assistBonus || !this.attackCardDamageContext) return;
    if (!this.playingView || this.playingView.type !== 'attack' || !this.cardHasFirepowerDamage(this.playingView)) return;
    this.xigSwordfishSupportUsed = true;
    this.fx.push({ kind: 'assist', id: 'xig_swordfish_support', name: this.assist?.name || '箭鱼队支援', text: '炙蚀 +2' });
    this.logMsg(`「${this.assist?.name || '箭鱼队支援'}」：首次火力攻击卡命中，${target.name} 炙蚀 +2`);
    if (target.alive !== false && (target.hp || 0) > 0) this.addStatus(target, 'poison', 2);
  }

  tryXigIshimuroObservation(target, opts = {}) {
    if (!this.run.hasBond('ishimuro')) return;
    if (!opts.attack || opts.bond || opts.assistBonus || !this.attackCardDamageContext) return;
    if (!target || target === this.v || target === this.tiga) return;
    const kinds = Object.entries(target.statuses || {}).filter(
      ([key, value]) => value > 0 && this.cfg.statuses?.[key]?.type === 'debuff'
    ).length;
    if (kinds < 2) return;
    if (!this.phaseFirst('ishimuro_two_debuffs')) return;
    const me = this.actor;
    if (!me) return;
    this.addStatus(me, 'power_draw', 1);
    this.fx.push({ kind: 'bond', name: '敏锐的观察' });
    this.logMsg(`「敏锐的观察」：攻击命中拥有 ${kinds} 种减益状态的${target.name}，战术分析 +1`);
  }

  applyXigKajioLowHpBond(view, target) {
    if (!this.run.hasBond('kajio') || !this.hasAbility('kajio')) return;
    const actor = this.actor;
    if (!actor || !(actor.maxHp > 0)) return;
    if (!(actor.hp * 10 < actor.maxHp * 4)) return;
    if (this.xigKajioAttackCount < 3) this.xigKajioAttackCount += 1;
    if (this.xigKajioAttackCount < 3) return;
    const multi = (view.effects || []).some((e) => e.type === 'damage_all' || e.type === 'damage_random');
    let chosen = null;
    if (multi) {
      const hit = this.aliveEnemies().filter((en) => this.cardHitTargetsThisCard?.has(en.uid));
      if (hit.length) chosen = this.rng.pick(hit);
    } else if (target && target.alive !== false && (target.hp || 0) > 0) {
      chosen = target;
    }
    if (!chosen) return;
    this.xigKajioAttackCount = 0;
    this.fx.push({ kind: 'bond', name: '等着我，我梦' });
    this.logMsg(`「等着我，我梦」：${chosen.name} 额外受到 6 点火力伤害`);
    this.dealDamage(chosen, 6, { bond: true, type: 'firepower', sources: ['等着我，我梦'] });
  }

  applyXigCardUse(view, target) {
    if (!view) return;
    if (view.type === 'skill') {
      if (this.run.hasBond('sasaki_atsuko')) {
        this.xigSasakiSkillCount += 1;
        if (this.xigSasakiSkillCount > 0 && this.xigSasakiSkillCount % 4 === 0) {
          this.drawCards(1);
          this.fx.push({ kind: 'bond', name: '数据支援' });
          this.logMsg(`「数据支援」：累计使用 ${this.xigSasakiSkillCount} 张技能卡，抽 1 张牌`);
        }
      }
      if (
        this.run.hasBond('ishimuro') &&
        this.hasAbility('ishimuro') &&
        view.exhaust &&
        !this.xigIshiExhaustSkillUsedThisTurn
      ) {
        this.xigIshiExhaustSkillUsedThisTurn = true;
        this.drawCards(1);
        this.fx.push({ kind: 'bond', name: '需要什么理由吗' });
        this.logMsg('「需要什么理由吗」：使用消耗技能卡，抽 1 张牌');
      }
      if (this.phase === 'vehicle' && this.assistId() === 'xig_pal_ai' && !this.xigPalDecayUsedThisTurn) {
        this.xigPalDecayUsedThisTurn = true;
        this.xigPalDecayPending = true;
        this.fx.push({
          kind: 'assist',
          id: 'xig_pal_ai',
          name: this.assist?.name || '人工智能帕尔',
          text: '下一张攻击卡 · 衰减 -10%',
        });
        this.logMsg('「人工智能帕尔」：下一张攻击卡的多段攻击命中率衰减降低 10 个百分点');
      }
    }
    if (view.type === 'attack') this.applyXigKajioLowHpBond(view, target);
  }

  applyXigTurnStartBonds() {
    const actor = this.actor;
    if (!actor) return;
    if (
      this.run.hasBond('sasaki_atsuko') &&
      this.hasAbility('sasaki_atsuko') &&
      actor.maxHp > 0 &&
      actor.hp * 10 < actor.maxHp * 4
    ) {
      this.addStatus(actor, 'burst', 1);
      this.fx.push({ kind: 'bond', name: '我除了说加油，什么都做不到' });
      this.logMsg('「我除了说加油，什么都做不到」：耐久低于 40%，本回合开始爆发 +1');
    }
  }

  applyXigEndTurnBonds() {
    const actor = this.actor;
    if (!actor) return;
    // 壬龙·地脉之气：每经过 3 个自身回合，恢复 3% 最大耐久
    if (
      this.run.hasBond('nunaki') &&
      this.playerTurns > 0 &&
      this.playerTurns % 3 === 0 &&
      actor.hp > 0 &&
      actor.maxHp > 0
    ) {
      const amount = Math.max(1, Math.floor((actor.maxHp * 3) / 100));
      const before = actor.hp;
      this.heal(actor, amount);
      const gained = actor.hp - before;
      this.fx.push({ kind: 'bond', name: '地脉之气' });
      this.logMsg(`「地脉之气」：每经过 3 个自身回合，恢复 ${gained} 点耐久`);
    }
    // 壬龙·为了保护自己所栖身的星球：有护盾且存在「宇宙」敌人时，随机攻击其中一个
    if (
      this.run.hasBond('nunaki') &&
      this.hasAbility('nunaki') &&
      !this.xigNunakiSupportUsedThisTurn &&
      actor.hp > 0 &&
      (actor.block || 0) > 0
    ) {
      const space = this.aliveEnemies().filter((en) => en.tags?.includes('宇宙'));
      if (space.length) {
        this.xigNunakiSupportUsedThisTurn = true;
        const target = this.rng.pick(space);
        this.fx.push({ kind: 'bond', name: '为了保护自己所栖身的星球' });
        this.logMsg(`「为了保护自己所栖身的星球」：${target.name} 受到 4 点物理伤害`);
        this.dealDamage(target, 4, { bond: true, type: 'physical', sources: ['为了保护自己所栖身的星球'] });
      }
    }
    // 吉井玲子·只要我们永远不放弃努力：连续 3 个自身回合用过攻击卡，获得 2 层力量
    if (this.run.hasBond('yoshii') && this.hasAbility('yoshii')) {
      if (this.usedAttackCardThisTurn) {
        this.xigYoshiiAttackTurnStreak += 1;
        if (this.xigYoshiiAttackTurnStreak >= 3) {
          this.xigYoshiiAttackTurnStreak = 0;
          this.addStatus(actor, 'strength', 2);
          this.fx.push({ kind: 'bond', name: '只要我们永远不放弃努力' });
          this.logMsg('「只要我们永远不放弃努力」：连续 3 个自身回合使用攻击卡，力量 +2');
        }
      } else {
        this.xigYoshiiAttackTurnStreak = 0;
      }
    }
    // 山濑明日奈·和你一起追逐这个梦想（进阶）：回合结束时，若存活敌人 >1，25% 几率随机给其中一只施加同战 1 回合。
    // 每个回合结束都独立判定一次（不是每场一次）；未命中 / 存活敌人 <=1 时不触发、也不消耗随机。
    if (
      this.run.hasBond('xio_asuna') &&
      this.hasAbility('xio_asuna') &&
      this.aliveEnemies().length > 1 &&
      this.rng.next() * 100 < 25
    ) {
      const target = this.rng.pick(this.aliveEnemies());
      if (target) {
        this.addStatus(target, 'ally', 1);
        this.fx.push({ kind: 'bond', name: '和你一起追逐这个梦想', text: `${target.name} · 同战 1 回合` });
        this.logMsg(`「和你一起追逐这个梦想」：${target.name} 获得同战 1 回合`);
      }
    }
  }

  applyXigAdventureAssist() {
    if (this.phase !== 'tiga' || this.mech?.id !== 'xig_adventure' || this.xigAdventureCopyUsed) return;
    const id = this.xigAdventureLastAttack;
    if (!id || !this.db.cards.has(id)) return;
    this.xigAdventureCopyUsed = true;
    const card = this.db.cards.get(id);
    this.piles.hand.push({
      uid: `xc${++this.cardUid}`,
      id,
      mode: 'tiga',
      copy: true,
      copyExhaust: true,
    });
    this.fx.push({
      kind: 'assist',
      id: 'xig_adventure',
      name: this.assist?.name || '穿越时空的思念',
      text: `复制  ${card.name}（消耗）`,
    });
    this.logMsg(`「穿越时空的思念」：将「${card.name}」的复制加入奥特曼手牌（消耗，仅本场战斗）`);
  }

  tryXigDanielPowerDrawOverflow() {
    const actor = this.actor;
    if (!actor || !this.run.hasBond('daniel') || !this.hasAbility('daniel')) return;
    if ((actor.statuses?.power_draw || 0) < 4) return;
    actor.statuses.power_draw = (actor.statuses.power_draw || 0) - 3;
    if (actor.statuses.power_draw <= 0) delete actor.statuses.power_draw;
    this.fx.push({ kind: 'bond', name: '剩下的交给我们' });
    this.logMsg('「剩下的交给我们」：战术分析到达 4 层，消耗 3 层，获得 1 回合光明');
    this.addStatus(actor, 'light', 1);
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
    // 鸟山重吉&丸辅佐官秘书·英明指挥的报告书（普通）：回合结束时若本回合没有使用攻击卡，获得 3 点护盾。
    if (actor && this.run.hasBond('sakomizu_toriyama') && !this.usedAttackCardThisTurn) {
      this.gainBlock(actor, 3);
      this.fx.push({ kind: 'bond', name: '英明指挥的报告书', text: '护盾 +3' });
      this.logMsg('「英明指挥的报告书」：本回合没有使用攻击卡，获得 3 点护盾');
    }
    this.applyXigEndTurnBonds();
    // 春野武藏：日浦②（本回合没有使用攻击卡时 50% 获得 2 层护盾强化）。
    this.applyMusashiEndTurnBonds(actor);
  }

  // 春野武藏：回合结束羁绊（日浦②）。actor 可为机体或奥特曼。
  applyMusashiEndTurnBonds(actor) {
    if (
      actor &&
      this.run.hasBond('musashi_hiura') &&
      this.hasAbility('musashi_hiura') &&
      !this.usedAttackCardThisTurn &&
      this.rng.next() * 100 < 50
    ) {
      this.addStatus(actor, 'dexterity', 2);
      this.fx.push({ kind: 'bond', name: '不依赖力量，也可以使自己变得更强', text: '护盾强化 +2' });
      this.logMsg('「不依赖力量，也可以使自己变得更强」：本回合未使用攻击卡，护盾强化 +2');
    }
  }

  // 岩本博士·无重力弹（进阶）：奥特曼的持续回合结束或耐久清空时，对随机一名敌人造成 30 点火力伤害
  iwamotoBomb() {
    if (this.iwamotoUsed) return;
    if (!this.run.hasBond('iwamoto') || !this.hasAbility('iwamoto')) return;
    const alive = this.aliveEnemies();
    if (!alive.length) return;
    this.iwamotoUsed = true;
    const target = this.rng.pick(alive);
    this.fx.push({ kind: 'assist', name: '无重力弹', text: `30 → ${target.name}` });
    this.logMsg(`「无重力弹」：${target.name} 受到 30 点火力伤害`);
    this.dealDamage(target, 30, { attack: true, type: 'firepower', sources: ['无重力弹'] });
  }

  // 只要肯去相信：回合结束时，耐久低于 20% 的非关底 Boss 敌人退场
  retreatWeak() {
    if (!this.passives.believe) return;
    if (this.encounter.kind === 'boss' || this.encounter.kind === 'final') return;
    const fleeing = this.aliveEnemies().filter((e) => {
      const t = this.db.enemies.get(e.tid);
      if (t?.boss) return false;
      return e.hp < e.maxHp * 0.2;
    });
    if (!fleeing.length) return;
    this.fx.push({ kind: 'passive', name: '只要肯去相信' });
    for (const e of fleeing) {
      e.hp = 0;
      e.alive = false;
      this.fx.push({ kind: 'death', target: e.uid });
      this.logMsg(`「只要肯去相信」：${e.name} 退场，视为击败`);
      this.onEnemyDefeated(e);
    }
    this.checkEnd();
  }

  // ---------- 直接击败（execute_low_hp） ----------

  // 进阶替代：仅当普通羁绊与进阶能力同时拥有时，用 advancedOverride 的字段整体替换基础档。
  executionProfile(e) {
    const ov = e.advancedOverride;
    if (ov && this.run.hasBond(ov.bond) && this.hasAbility(ov.bond)) return { ...e, ...ov };
    return e;
  }

  // 既有「非关底Boss」口径（与 believe / retreatWeak 一致）：
  // boss / final 遭遇战里所有敌人都受保护，另外按敌人模板的 boss:true 保护。
  isExecutionBossProtected(enemy) {
    const def = this.db.enemies.get(enemy?.tid);
    return this.encounter.kind === 'boss' || this.encounter.kind === 'final' || !!def?.boss;
  }

  executionEligible(enemy, profile) {
    if (!enemy?.alive || enemy.hp <= 0) return false;
    const max = enemy.maxHp || 0;
    if (!(max > 0) || !(enemy.hp * 100 < max * (profile.thresholdPct ?? 40))) return false;
    if (profile.requireStatus && !((enemy.statuses?.[profile.requireStatus] || 0) > 0)) return false;
    if (profile.excludeBoss && this.isExecutionBossProtected(enemy)) return false;
    return true;
  }

  // 直接击败：不经过 dealDamage（不扣护盾、不吃防御 / 暴击 / 减伤），
  // 但要和普通死亡一样调用 itsFreeStun / onEnemyDefeated，由调用方统一 checkEnd。
  defeatEnemyDirectly(enemy, sourceName = '') {
    if (!enemy?.alive || enemy.hp <= 0) return false;
    enemy.hp = 0;
    enemy.alive = false;
    this.fx.push({ kind: 'execute', target: enemy.uid, source: sourceName });
    this.fx.push({ kind: 'death', target: enemy.uid });
    this.logMsg(`「${sourceName}」：${enemy.name} 被直接击败（视为击败）`);
    this.itsFreeStun();
    this.onEnemyDefeated(enemy);
    return true;
  }

  // 东边升起的朝阳：自己回合结束时 50% 恢复当前耐久的 1%（至少 1 点）
  risingSunHeal(actor = this.actor) {
    if (!this.passives.risingSun) return 0;
    if (!actor || actor.alive === false || (actor.hp || 0) <= 0) return 0;
    if (this.rng.next() * 100 >= 50) return 0;
    const heal = Math.max(1, Math.floor((actor.hp || 0) * 0.01));
    this.heal(actor, heal);
    return heal;
  }

  // 奥特之王的奇迹（凤源）：每位敌人每场战斗仅一次。
  // 敌人的护盾在本次战斗中首次从 >0 被清零时，记录清零前的护盾值；该回合结束时对同一敌人造成等量光线伤害
  // （沿用原实现：pierce:true、type:'light'、sources:['奥特之王的奇迹']，不是攻击卡）。
  // 不清理当前仍存在的护盾：只按清零瞬间记录的护盾值结算。
  noteEnemyShieldCleared(target, prevBlock) {
    if (!this.passives.kingMiracle) return false;
    if (!target || target === this.v || target === this.tiga) return false;
    if (target.alive === false) return false;
    if (!(prevBlock > 0) || (target.block || 0) > 0) return false;
    if (target.kingMiracleUsed) return false;
    target.kingMiracleUsed = true;
    target.kingMiraclePending = prevBlock;
    return true;
  }

  kingMiracle() {
    if (!this.passives.kingMiracle) return;
    const targets = this.enemies.filter((e) => (e.kingMiraclePending || 0) > 0);
    if (!targets.length) return;
    this.fx.push({ kind: 'passive', name: '奥特之王的奇迹' });
    for (const e of targets) {
      const shield = e.kingMiraclePending;
      e.kingMiraclePending = 0; // 已结算；本场每敌一次的资格在记录清零时已永久消耗。
      if (e.alive === false || (e.hp || 0) <= 0) {
        this.logMsg(`「奥特之王的奇迹」：${e.name}已倒下，记录的 ${shield} 点护盾不结算`);
        continue;
      }
      this.logMsg(`「奥特之王的奇迹」：${e.name}的 ${shield} 点护盾本回合首次被清零，回合结束化为等量光线伤害`);
      this.dealDamage(e, shield, { pierce: true, type: 'light', sources: ['奥特之王的奇迹'] });
      if (this.checkEnd()) return;
    }
  }

  // endTurn 的统一回合末结算入口：覆盖整段回合流程中所有合法记录的首次护盾清零
  //（含 tryMatRocket、敌方阶段内的反击 / 得盾后触发、mg5Strike、iwamotoBomb 等）。
  // 若此前战斗已有胜负（phase 非 vehicle / tiga）不做无意义结算；结算后击杀则返回 true 让 endTurn 直接收尾。
  kingMiracleAtTurnEnd() {
    if (this.phase !== 'vehicle' && this.phase !== 'tiga') return true;
    this.kingMiracle();
    return this.checkEnd();
  }

  triggerAttackedTags(target, attacker) {
    for (const f of this.tagEffects(target)) {
      if (f.type !== 'on_attacked') continue;
      if (this.rng.next() * 100 >= (f.chance || 0)) continue;
      if (f.selfStatus) this.addStatus(target, f.selfStatus, f.selfAmount || 1);
      if (f.attackerStatus) this.addStatus(attacker, f.attackerStatus, f.attackerAmount || 1);
      this.fx.push({ kind: 'tag', target: target.uid, tag: '黑暗的支配者' });
      this.logMsg(`${target.name} 发动「黑暗的支配者」：能量吸收，${attacker.name} 获得 ${f.attackerAmount || 0} 点炙蚀`);
    }
  }

  // 母亲的相片：每局只能触发一次，受到致命伤时以 35% 耐久撑住
  tryMotherPhoto(target) {
    if (!this.passives.motherPhoto) return false;
    if (target !== this.v && target !== this.tiga) return false;
    if (this.run.motherPhotoUsed) return false;
    this.run.motherPhotoUsed = true;
    const heal = Math.max(1, Math.floor((target.maxHp || 0) * 0.35));
    target.hp = 0;
    this.fx.push({ kind: 'passive', name: '母亲的相片' });
    this.logMsg(`「母亲的相片」：${target.name}没有倒下，恢复到 ${heal} 点耐久`);
    this.heal(target, heal);
    return true;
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

  // 白勇三四郎·真相不会永远被埋没：每回合 25% 消除敌方全体的护盾
  shiroganeBreak() {
    if (!this.run.hasBond('shirogane')) return;
    if (this.rng.next() * 100 >= 25) return;
    const shielded = this.aliveEnemies().filter((e) => (e.block || 0) > 0);
    if (!shielded.length) return;
    for (const e of shielded) {
      const prevBlock = e.block || 0;
      e.block = 0;
      this.noteEnemyShieldCleared(e, prevBlock);
    }
    this.fx.push({ kind: 'bond', name: '真相不会永远被埋没' });
    this.logMsg(`「真相不会永远被埋没」：消除 ${shielded.length} 名敌人的护盾`);
  }

  // 白勇三四郎·用双手改写人类的未来（进阶）：每场战斗一次，以 1 点耐久存活
  tryShiroganeSave(target) {
    if (this.shiroganeUsed) return false;
    if (target !== this.v && target !== this.tiga) return false;
    if (!this.run.hasBond('shirogane') || !this.hasAbility('shirogane')) return false;
    this.shiroganeUsed = true;
    target.hp = 1;
    this.addStatus(target, 'power_draw', 1);
    this.fx.push({ kind: 'assist', name: '用双手改写人类的未来' });
    this.logMsg('「用双手改写人类的未来」：以 1 点耐久撑住，并获得 1 层战术分析');
    return true;
  }

  // 红凯·我在握着你的手：每场战斗首次因伤害跌破 30% 时，获得 15 护盾。
  tryHoldingHand(target, beforeHp) {
    if (!this.passives.holdingYourHand || this.holdingHandUsed) return false;
    if (target !== this.v && target !== this.tiga) return false;
    if (target.hp <= 0 || target.maxHp <= 0 || beforeHp == null) return false;
    if (!(beforeHp * 100 >= target.maxHp * 30 && target.hp * 100 < target.maxHp * 30)) return false;
    this.holdingHandUsed = true;
    this.gainBlock(target, 15);
    this.fx.push({ kind: 'passive', name: '我在握着你的手' });
    this.logMsg('「我在握着你的手」：耐久降至 30% 以下，获得 15 点护盾');
    return true;
  }

  // 比留间弦人·我也一起去：每场战斗首次耐久降至 50% 以下时，获得 1 回合反击与 2 层力量。
  tryBlazarRage(target, beforeHp) {
    if (!this.passives.iGoToo || this.blazarLowHpUsed) return false;
    if (!target || (target !== this.v && target !== this.tiga)) return false;
    if (target.hp <= 0 || target.maxHp <= 0 || beforeHp == null) return false;
    if (!(beforeHp * 2 > target.maxHp && target.hp * 2 <= target.maxHp)) return false;
    this.blazarLowHpUsed = true;
    this.addStatus(target, 'thorns', 1);
    this.addStatus(target, 'strength', 2);
    this.fx.push({ kind: 'passive', name: '我也一起去' });
    this.logMsg(`「我也一起去」：${target.name} 耐久降至 50% 以下，获得 1 回合反击与 2 层力量`);
    return true;
  }

  // 神乐元气·朋友的力量：每回合第一张攻击卡造成伤害后，额外追加速度差 ×2 的伤害。
  applyFriendsPower(view, target, landed) {
    if (!this.passives.friendsPower || view.type !== 'attack' || this.attackCardsThisTurn !== 1 || !landed) return;
    const t = this.resolveTarget(target);
    if (!t) return;
    const gap = Math.max(0, this.playerSpeed() - this.speedOf(t));
    if (gap <= 0) return;
    const amount = gap * 2;
    this.fx.push({ kind: 'passive', name: '朋友的力量' });
    this.logMsg(`「朋友的力量」：速度差 ${gap}，追加 ${amount} 点伤害`);
    this.dealDamage(t, amount, {
      attack: true,
      type: view.damageType || 'physical',
      sources: ['朋友的力量'],
    });
  }

  // 森山泉·燕子号炮火打击：本回合第一张炮火攻击卡追加 2 点火伤。
  applyIzumiSwallow(target) {
    const t = this.resolveTarget(target);
    if (!t) return;
    this.fx.push({ kind: 'bond', name: '燕子号炮火打击' });
    this.logMsg(`「燕子号炮火打击」：对 ${t.name} 追加 2 点火力伤害`);
    this.dealDamage(t, 2, {
      attack: true,
      type: 'firepower',
      sources: ['燕子号炮火打击'],
    });
  }

  // 神乐元气·体谅同伴的心与勇气：战斗开始 / 变身后首次受到伤害后，力量与能源各 +3。
  tryNeosCourage(target) {
    if (!this.passives.neosCourage || this.neosCourageUsed) return false;
    if (!target || (target !== this.v && target !== this.tiga)) return false;
    if ((target.hp || 0) <= 0) return false;
    this.neosCourageUsed = true;
    this.addStatus(target, 'strength', 3);
    this.addStatus(target, 'energy', 3);
    this.fx.push({ kind: 'passive', name: '体谅同伴的心与勇气' });
    this.logMsg('「体谅同伴的心与勇气」：受到伤害后，力量 +3、能源 +3');
    return true;
  }

  // 神乐元气·为了宇宙的未来：每场战斗首次降至 25% 以下时，获得 1 回合爆发与 1 层力量。
  tryNeosFuture(target, beforeHp) {
    if (!this.passives.forUniverseFuture || this.neosFutureUsed) return false;
    if (!target || (target !== this.v && target !== this.tiga)) return false;
    if (target.hp <= 0 || target.maxHp <= 0 || beforeHp == null) return false;
    if (!(beforeHp * 4 > target.maxHp && target.hp * 4 <= target.maxHp)) return false;
    this.neosFutureUsed = true;
    this.addStatus(target, 'burst', 1);
    this.addStatus(target, 'strength', 1);
    this.fx.push({ kind: 'passive', name: '为了宇宙的未来' });
    this.logMsg(`「为了宇宙的未来」：${target.name} 耐久降至 25% 以下，获得 1 回合爆发与 1 层力量`);
    return true;
  }

  // 坂田健·乡的内心像海浪般狂乱了：每场战斗首次降至 50% 以下时，获得 2 层锐视与 1 层力量。
  tryKenTurmoil(target, beforeHp) {
    if (this.kenTurmoilUsed) return false;
    if (!this.run.hasBond('sakata_ken') || !this.hasAbility('sakata_ken')) return false;
    if (!target || (target !== this.v && target !== this.tiga)) return false;
    if (target.hp <= 0 || target.maxHp <= 0 || beforeHp == null) return false;
    if (!(beforeHp * 2 > target.maxHp && target.hp * 2 <= target.maxHp)) return false;
    this.kenTurmoilUsed = true;
    this.addStatus(target, 'keen_sight', 2);
    this.addStatus(target, 'strength', 1);
    this.fx.push({ kind: 'bond', name: '乡的内心像海浪般狂乱了' });
    this.logMsg(`「乡的内心像海浪般狂乱了」：${target.name} 耐久降至 50% 以下，获得 2 层锐视与 1 层力量`);
    return true;
  }

  // 坂田次郎·拥有勇气的男子汉：每场战斗首次受到伤害后，获得 2 层力量与 1 层加速。
  tryJiroCourage(target, loss) {
    if (this.jiroCourageUsed || loss <= 0) return false;
    if (!this.run.hasBond('sakata_jiro') || !this.hasAbility('sakata_jiro')) return false;
    if (!target || (target !== this.v && target !== this.tiga) || (target.hp || 0) <= 0) return false;
    this.jiroCourageUsed = true;
    this.addStatus(target, 'strength', 2);
    this.addStatus(target, 'haste', 1);
    this.fx.push({ kind: 'bond', name: '拥有勇气的男子汉' });
    this.logMsg('「拥有勇气的男子汉」：受到伤害后，力量 +2、加速 +1');
    return true;
  }

  // 南原忠男·母亲的关照：每场战斗首次受到伤害后，恢复 3 点耐久。
  tryNambaraMother(target, loss) {
    if (this.nambaraMotherUsed || loss <= 0) return false;
    if (!this.run.hasBond('nambara')) return false;
    if (!target || (target !== this.v && target !== this.tiga) || (target.hp || 0) <= 0) return false;
    this.nambaraMotherUsed = true;
    this.heal(target, 3);
    this.fx.push({ kind: 'bond', name: '母亲的关照' });
    this.logMsg('「母亲的关照」：受到伤害后，恢复 3 点耐久');
    return true;
  }

  // 南原忠男·九州的男子汉宁死不屈，引爆吧：首次降至 30% 以下时，全体 8 点火伤并眩晕 1 回合。
  tryNambaraBomb(target, beforeHp) {
    if (this.nambaraBombUsed) return false;
    if (!this.run.hasBond('nambara') || !this.hasAbility('nambara')) return false;
    if (!target || (target !== this.v && target !== this.tiga)) return false;
    if (target.hp <= 0 || target.maxHp <= 0 || beforeHp == null) return false;
    if (!(beforeHp * 10 > target.maxHp * 3 && target.hp * 10 <= target.maxHp * 3)) return false;
    this.nambaraBombUsed = true;
    this.fx.push({ kind: 'bond', name: '九州的男子汉宁死不屈，引爆吧' });
    this.logMsg('「九州的男子汉宁死不屈，引爆吧」：耐久降至 30% 以下，引爆！');
    for (const en of this.aliveEnemies()) {
      this.dealDamage(en, 8, {
        attack: true,
        type: 'firepower',
        sources: ['九州的男子汉宁死不屈，引爆吧'],
      });
    }
    for (const en of this.aliveEnemies()) this.addStatus(en, 'stun', 1);
    return true;
  }

  // 上野一平·在我心中，你依旧是 MAT 的一员：首次降至 65% 以下时，恢复 8 点耐久并抽 1 张牌。
  tryUenoSupport(target, beforeHp) {
    if (this.uenoSupportUsed) return false;
    if (!this.run.hasBond('ueno') || !this.hasAbility('ueno')) return false;
    if (!target || (target !== this.v && target !== this.tiga)) return false;
    if (target.hp <= 0 || target.maxHp <= 0 || beforeHp == null) return false;
    if (!(beforeHp * 100 > target.maxHp * 65 && target.hp * 100 <= target.maxHp * 65)) return false;
    this.uenoSupportUsed = true;
    this.heal(target, 8);
    this.drawCards(1);
    this.fx.push({ kind: 'bond', name: '在我心中，你依旧是 MAT 的一员' });
    this.logMsg('「在我心中，你依旧是 MAT 的一员」：耐久降至 65% 以下，恢复 8 点耐久并抽 1 张牌');
    return true;
  }

  // 上野一平·爆破预备：第 2 回合开始对全体敌人造成 5 点火力伤害。
  applyUenoBomb() {
    if (this.uenoBombUsed || this.turn !== 2) return false;
    if (!this.run.hasBond('ueno')) return false;
    this.uenoBombUsed = true;
    this.fx.push({ kind: 'bond', name: '爆破预备' });
    this.logMsg('「爆破预备」：第 2 回合开始，对所有敌人造成 5 点火力伤害');
    for (const en of this.aliveEnemies()) {
      this.dealDamage(en, 5, { attack: true, type: 'firepower', sources: ['爆破预备'] });
    }
    return this.checkEnd();
  }

  // 朝仓陆·我不许任何人再利用我的父亲：机体与奥特曼阶段各自首次归零时保命。
  tryGeedSave(target) {
    if (!this.passives.dontUseMyFather) return false;
    if (target === this.v && !this.geedVehicleSaveUsed) {
      this.geedVehicleSaveUsed = true;
    } else if (target === this.tiga && !this.geedTigaSaveUsed) {
      this.geedTigaSaveUsed = true;
    } else {
      return false;
    }
    target.hp = 1;
    this.gainBlock(target, 30);
    this.addStatus(target, 'strength', 2);
    if (target === this.tiga) this.addStatus(target, 'crit_up', 30);
    this.fx.push({ kind: 'passive', name: '我不许任何人再利用我的父亲' });
    this.logMsg(
      target === this.tiga
        ? '「我不许任何人再利用我的父亲」：奥特曼首次耐久归零，保留 1 点耐久，护盾 +30、力量 +2、蓄力 +30'
        : '「我不许任何人再利用我的父亲」：机体首次耐久归零，保留 1 点耐久，护盾 +30、力量 +2'
    );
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
      if (!this.transformPrompt) {
        this.logMsg(`${this.mech.name}被击落！${this.run.name}举起了${this.run.deviceName}——`);
      }
    } else if (!this.transformPrompt) {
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
    // 姬矢准·吉良泽优（普通）：仅奥特曼阶段计敌方攻击命中奈克瑟斯的次数。
    // 必须在拉斐尔免疫等提前 return 0、以及护盾吸收之前记录：未闪避并进入伤害结算即命中。
    if (
      opts.attack &&
      target === this.tiga &&
      opts.attacker &&
      opts.attacker.isPlayer === false &&
      !opts.assistBonus &&
      !opts.bond &&
      !opts.counter &&
      !opts.extraDamage &&
      this.run.hasBond('himeya_kirazawa')
    ) {
      this.himeyaKirazawaEnemyHitCount += 1;
      if (this.himeyaKirazawaEnemyHitCount % 3 === 0) {
        this.addStatus(this.tiga, 'power_draw', 1);
        this.fx.push({ kind: 'bond', name: '攻击奥特曼' });
        this.logMsg('「攻击奥特曼」：奈克瑟斯累计受到 3 次敌方攻击命中，战术分析 +1');
      }
    }
    // 屏障制造器：每场战斗抵挡受到的第一次伤害
    if (
      target === this.v &&
      this.assistId() === 'barrier' &&
      !this.barrierUsed &&
      !opts.bypassBarrier
    ) {
      this.barrierUsed = true;
      this.fx.push({ kind: 'assist', id: 'barrier', name: this.assist.name, text: '屏障展开' });
      this.logMsg('屏障制造器：挡下了这架机的第一次受击');
      return 0;
    }
    let dmg = amount;
    if (opts.crit && this.run.hasBond('hibiki')) dmg += 5;
    const isPlayerTarget = target === this.v || target === this.tiga;
    const attacker = opts.attacker || (isPlayerTarget ? null : this.actor);
    if (opts.attack && attacker && (attacker === this.v || attacker === this.tiga)) this.attackedThisTurn = true;
    const sources = opts.sources || (isPlayerTarget ? [] : this._sources || []);
    // 凤凰喷气机·吉欧基地数据侵入：首次攻击带护盾的敌人时，在伤害与护盾吸收前先削 8 点护盾。
    this.tryXigGeoHack(target, isPlayerTarget, attacker, opts);
    // 引爆器：本回合玩家每次攻击，额外造成目标身上「炙蚀」层数的伤害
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
      if (Array.isArray(sources)) sources.push('超古代基因');
    }
    // 机械：受到的所有攻击伤害 -2
    if (opts.attack && !isPlayerTarget) {
      const dr = this.tagValue(target, 'dr');
      if (dr > 0) dmg = Math.max(1, dmg - dr);
    }
    // 负能量：受到的光线伤害 -1（每段独立结算）
    if (opts.attack && !isPlayerTarget && opts.type === 'light') {
      const lightDr = this.tagValue(target, 'lightDr');
      if (lightDr > 0) {
        dmg = Math.max(1, dmg - lightDr);
        if (Array.isArray(sources)) sources.push('负能量');
      }
    }
    // 恒星观测员：来自「宇宙」词条敌人的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.planetObserver && opts.attacker?.tags?.includes('宇宙')) {
      dmg = Math.max(1, dmg - 2);
      if (Array.isArray(sources)) sources.push('恒星观测员');
    }
    // 岸田文夫·他是宇宙人（进阶）：受到「宇宙」词条敌人的伤害 -2
    if (
      opts.attack &&
      isPlayerTarget &&
      this.run.hasBond('kishida') &&
      this.hasAbility('kishida') &&
      opts.attacker?.tags?.includes('宇宙')
    ) {
      dmg = Math.max(1, dmg - 2);
      if (Array.isArray(sources)) sources.push('他是宇宙人');
    }
    // 神秘进化树：受到「植物」词条敌人的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.evolutionTree && opts.attacker?.tags?.includes('植物')) {
      dmg = Math.max(1, dmg - 2);
      if (Array.isArray(sources)) sources.push('神秘进化树');
    }
    // 花·太阳·雨：场上敌人多于一个时受到的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.flowers && this.aliveEnemies().length > 1) {
      dmg = Math.max(1, dmg - 2);
      if (Array.isArray(sources)) sources.push('花·太阳·雨');
    }
    // 超兽没有痛觉：受到超兽词条敌人的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.noPain && opts.attacker?.tags?.includes('超兽')) {
      dmg = Math.max(1, dmg - 2);
      if (Array.isArray(sources)) sources.push('超兽没有痛觉');
    }
    // 回忆中的老师：受到「负能量」词条怪兽的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.memoryTeacher && opts.attacker?.tags?.includes('负能量')) {
      dmg = Math.max(1, dmg - 2);
      if (Array.isArray(sources)) sources.push('回忆中的老师');
    }
    // 海洋之光：受到「水生」词条怪兽的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.oceanLight && opts.attacker?.tags?.includes('水生')) {
      dmg = Math.max(1, dmg - 2);
      if (Array.isArray(sources)) sources.push('海洋之光');
    }
    // 优秀新人：受到的伤害 -1
    if (opts.attack && isPlayerTarget && this.passives.excellentRookie) {
      dmg = Math.max(1, dmg - 1);
      if (Array.isArray(sources)) sources.push('优秀新人');
    }
    // 令人·家人并不是弱点：每位羁绊使受到的火力伤害 -1
    if (opts.attack && isPlayerTarget && opts.type === 'firepower' && this.passives.familyNotWeakness) {
      const count = this.run.bonds?.length || 0;
      if (count > 0) {
        dmg = Math.max(1, dmg - count);
        if (Array.isArray(sources)) sources.push('家人并不是弱点');
      }
    }
    // 文明的监视员：受到「机械」词条敌人的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.civilizationObserver && opts.attacker?.tags?.includes('机械')) {
      dmg = Math.max(1, dmg - 2);
      if (Array.isArray(sources)) sources.push('文明监视员');
    }
    // 火星救援：受到「融合兽」词条敌人的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.marsRescue && opts.attacker?.tags?.includes('融合兽')) {
      dmg = Math.max(1, dmg - 2);
      if (Array.isArray(sources)) sources.push('火星救援');
    }
    // 阿古茹 V2：受到的伤害 -1
    if (
      opts.attack &&
      target === this.tiga &&
      this.ultraCfg.duo &&
      (this.tiga.form === 'agul2' || this.tiga.form === 'sv')
    ) {
      dmg = Math.max(1, dmg - 1);
      if (Array.isArray(sources)) sources.push('阿古茹 V2');
    }
    // 梶尾克美·我可不会轻易被打下来：速度高于敌方攻击者时，受到的攻击伤害 -2。
    if (
      opts.attack &&
      isPlayerTarget &&
      this.run.hasBond('kajio') &&
      attacker &&
      attacker.isPlayer === false &&
      this.playerSpeed() > this.speedOf(attacker)
    ) {
      dmg = Math.max(1, dmg - 2);
      if (Array.isArray(sources)) sources.push('我可不会轻易被打下来');
    }
    // 岚大助·超人之躯：受到的单段攻击伤害 -3
    if (opts.attack && isPlayerTarget && opts.singleHit && this.run.hasBond('arashi')) {
      dmg = Math.max(1, dmg - 3);
      if (Array.isArray(sources)) sources.push('超人之躯');
    }
    // 古桥茂·北海道男儿的使命：燃料耗尽修整时，受到的伤害 -35%
    if (opts.attack && isPlayerTarget && this.refueling && this.run.hasBond('furuhashi')) {
      dmg = Math.max(1, Math.round(dmg * 0.65));
      if (Array.isArray(sources)) sources.push('北海道男儿的使命');
    }
    // 即使经过了几亿年漫长时光：受到的伤害 -2
    if (opts.attack && isPlayerTarget && this.passives.afterEons) {
      dmg = Math.max(1, dmg - 2);
      if (Array.isArray(sources)) sources.push('即使经过了几亿年漫长时光');
    }
    if (opts.attack && (target === this.tiga || target === this.v) && this.passives.neverGiveUp) {
      // 根本赢不了：自身受到伤害降低 floor(有效羁绊数 / 2)，机体与奥特曼都吃
      const cut = Math.floor(this.effectiveBonds() / 2);
      if (cut > 0) {
        dmg = Math.max(1, dmg - cut);
        if (Array.isArray(sources)) sources.push('根本赢不了');
      }
    }
    // 海浪号侦查（分离后）：受到的伤害 -2
    if (opts.attack && target === this.v && this.assistId() === 'wave_scout' && this.separated) {
      dmg = Math.max(1, dmg - 2);
      if (Array.isArray(sources)) sources.push('海浪号侦查');
    }
    if (opts.attack && this.hasAbility('horii') && attacker && attacker.isPlayer === false) {
      if (target === this.v) dmg = Math.max(1, dmg - 2);
      else if (target === this.tiga) dmg = Math.max(1, dmg - 5);
      if (Array.isArray(sources)) sources.push('人心中除了黑暗还有光明');
    }
    // 第七位奥特兄弟：每场战斗的第七回合，受到的伤害减半
    if (opts.attack && isPlayerTarget && this.passives.seventhBrother && this.turn === 7) {
      dmg = Math.max(1, Math.round(dmg * 0.5));
      if (Array.isArray(sources)) sources.push('第七位奥特兄弟');
    }
    // 拉斐尔：免疫光线伤害
    if (isPlayerTarget && this.passives.raphael && opts.type === 'light') {
      this.logMsg(`「拉斐尔」：${target.name} 免疫光线伤害`);
      this.fx.push({ kind: 'assist', name: '拉斐尔', text: '光线伤害无效' });
      return 0;
    }
    // 生命的倒计时：机体燃油只剩 1 格或奥特曼最后一回合时，伤害翻倍
    if (isPlayerTarget && this.countdownActive()) {
      if (this.passives.lifeCountdown) {
        dmg *= 2;
        if (Array.isArray(sources)) sources.push('生命的倒计时');
        this.logMsg(`「生命的倒计时」：受到的伤害翻倍（${dmg}）`);
      }
    }
    // 拉斐尔：受到的物理 / 火力伤害下降 50%
    if (
      isPlayerTarget &&
      this.passives.raphael &&
      (opts.type === 'physical' || opts.type === 'firepower')
    ) {
      dmg = Math.max(1, Math.round(dmg * 0.5));
      if (Array.isArray(sources)) sources.push('拉斐尔');
    }
    // 冻结：受到的伤害 +25%，不随层数叠加。
    if (target.statuses.freeze) {
      dmg = Math.max(1, Math.floor(dmg * 1.25));
      if (Array.isArray(sources)) sources.push('冻结');
    }
    // 东马快斗·富冈贤三（进阶）：耐久低于 50% 时，每回合首次受到攻击的伤害降低 10%。
    dmg = this.applyKaitoLowHpMitigation(target, opts, attacker, dmg);
    const hadBlock = (target.block || 0) > 0;
    const canBlock = !opts.pierce && !opts.bond;
    // 部分护盾无视：被无视部分不参与本次吸收也不消耗；有效吸收上限 = block - floor(block * pct / 100)。
    let shieldIgnorePct = Math.max(0, Math.min(100, Number(opts.shieldIgnorePct) || 0));
    const blockBefore = target.block || 0;
    // 姬矢准·吉良泽优（进阶）：每回合首次攻击命中拥有护盾的敌人，该次命中额外无视 25% 护盾。
    // 与卡牌 shieldIgnorePct 相加并封顶 100%；未命中 / 无盾目标不消耗机会。
    if (
      !opts.bond &&
      !opts.assistBonus &&
      opts.attack &&
      !opts.counter &&
      !opts.extraDamage &&
      !opts.stillGoExtra &&
      !opts.tacEagleShot &&
      this.attackCardDamageContext &&
      !isPlayerTarget &&
      target &&
      blockBefore > 0 &&
      attacker &&
      (attacker === this.v || attacker === this.tiga) &&
      this.run.hasBond('himeya_kirazawa') &&
      this.hasAbility('himeya_kirazawa') &&
      this.himeyaKirazawaShieldIgnoreTurn !== this.playerTurns
    ) {
      shieldIgnorePct = Math.min(100, shieldIgnorePct + 25);
      this.himeyaKirazawaShieldIgnoreTurn = this.playerTurns;
      this.fx.push({ kind: 'bond', name: '给你一个忠告', text: '无视护盾 25%' });
      this.logMsg('「给你一个忠告」：本回合首次攻击命中拥有护盾的敌人，该次命中无视其 25% 护盾');
    }
    const availableBlock = canBlock
      ? Math.max(0, blockBefore - Math.floor((blockBefore * shieldIgnorePct) / 100))
      : 0;
    let blocked = canBlock ? Math.min(availableBlock, dmg) : 0;
    // 海豚号协战：致命一击被压低的 5 点
    const saved = opts.attack ? this.tryDolphinSave(target, dmg - blocked) : 0;
    if (saved > 0) {
      dmg = Math.max(1, dmg - saved);
      blocked = canBlock ? Math.min(availableBlock, dmg) : 0;
    }
    const blockBeforeAbsorb = target.block || 0;
    if (canBlock) target.block -= blocked;
    if (canBlock) this.noteEnemyShieldCleared(target, blockBeforeAbsorb);
    const brokeShield = canBlock && hadBlock && blocked > 0 && target.block <= 0;
    const loss = dmg - blocked;
    const beforeHp = target.hp;
    target.hp -= loss;
    if (loss > 0) this.markPlayerHpLoss(target, loss);
    // 红凯·我在握着你的手：首次因伤害跌破 30% 时获得 15 护盾
    this.tryHoldingHand(target, beforeHp);
    // 比留间弦人·我也一起去：首次降至 50% 以下时获得反击与力量
    this.tryBlazarRage(target, beforeHp);
    // 神乐元气·体谅同伴的心与勇气：首次受到伤害后获得力量与能源
    if (loss > 0) this.tryNeosCourage(target);
    // 神乐元气·为了宇宙的未来：首次降至 25% 以下时获得爆发与力量
    this.tryNeosFuture(target, beforeHp);
    // 乡秀树 / 东光太郎羁绊：50% / 首次受伤 / 65% / 30% 等触发
    this.tryKenTurmoil(target, beforeHp);
    this.tryJiroCourage(target, loss);
    if (opts.attack && !isPlayerTarget && attacker && (attacker === this.v || attacker === this.tiga)) {
      this.tryMatJeepSupport(target, opts.type);
      this.tryTacPanther(target);
      this.tryZatChemLab(target);
    }
    if (opts.attack && isPlayerTarget && target === this.v && attacker && attacker.isPlayer === false) {
      this.tryTacOilTruck(target, beforeHp);
      this.tryMacMoleQueue(target, loss);
    }
    this.tryNambaraBomb(target, beforeHp);
    this.tryUenoSupport(target, beforeHp);
    this.tryNambaraMother(target, loss);
    this.tryYamatoLowHpBonds(target, beforeHp);
    this.tryXigIshimuroObservation(target, opts);
    // 比留间弦人·法多兰：首次有敌方伤害被护盾完全吸收时，判定 10 次，每次 50% 给攻击者 1 层炙蚀
    if (
      this.passives.firdran &&
      !this.blazarFullyBlockedUsed &&
      opts.attack &&
      isPlayerTarget &&
      blocked > 0 &&
      loss === 0 &&
      attacker &&
      attacker.isPlayer === false
    ) {
      this.blazarFullyBlockedUsed = true;
      this.fx.push({ kind: 'passive', name: '法多兰' });
      let stacks = 0;
      for (let i = 0; i < 10; i++) if (this.rng.next() < 0.5) stacks += 1;
      if (stacks > 0) {
        this.addStatus(attacker, 'poison', stacks);
        this.logMsg(`「法多兰」：攻击被护盾完全吸收，判定 10 次命中 ${stacks} 次，${attacker.name} 炙蚀 +${stacks}`);
      } else {
        this.logMsg('「法多兰」：攻击被护盾完全吸收，判定 10 次没有命中炙蚀');
      }
    }
    // 真中剑悟·真的特利迦奥特曼：被敌人击破护盾时获得 1 回合光明
    if (
      this.passives.trueUltraman &&
      brokeShield &&
      opts.attack &&
      isPlayerTarget &&
      attacker &&
      attacker.isPlayer === false
    ) {
      this.addStatus(target, 'light', 1);
      this.fx.push({ kind: 'passive', name: '真的特利迦奥特曼' });
      this.logMsg(`「真的特利迦奥特曼」：${target.name} 的护盾被击破，光明 1 回合`);
    }
    // 夏川遥辉·战士的战斗方法：每场战斗首次光线攻击命中存活目标后，给目标 2 层装甲破损。
    if (
      this.passives.warriorsFightingStyle &&
      !this.warriorFirstLightHitUsed &&
      !isPlayerTarget &&
      opts.attack &&
      opts.type === 'light' &&
      attacker &&
      (attacker === this.v || attacker === this.tiga) &&
      target.hp > 0
    ) {
      this.warriorFirstLightHitUsed = true;
      this.addStatus(target, 'vulnerable', 2);
      this.fx.push({ kind: 'passive', name: '战士的战斗方法' });
      this.logMsg(`「战士的战斗方法」：光线攻击命中，${target.name} 装甲破损 +2`);
    }
    // 宇宙威托·鱼雷支援：累计当前这张卡打出的伤害
    if (loss > 0 && !isPlayerTarget && (attacker === this.v || attacker === this.tiga)) {
      this.cardDamage = (this.cardDamage || 0) + loss;
    }
    // 统计玩家本回合受到的伤害，供「立波留姆光波·反转」下一回合结算
    if (isPlayerTarget && loss > 0) this.damageTakenThisTurn += loss;
    // 一百头怪兽们，听听我的心声：敌方多于 1 个时，受到伤害 15% 给敌方附加「同战」
    if (opts.attack && isPlayerTarget && loss > 0 && this.passives.hundredMonsters && this.aliveEnemies().length > 1) {
      if (this.rng.next() * 100 < 15) {
        const e = this.rng.pick(this.aliveEnemies());
        if (e) {
          this.addStatus(e, 'ally', 1);
          this.fx.push({ kind: 'passive', name: '一百头怪兽们，听听我的心声' });
          this.logMsg(`「一百头怪兽们，听听我的心声」：${e.name} 倒戈 1 回合`);
        }
      }
    }
    // 觉悟的象征：造成伤害时 25% 给目标施加 1 回合干扰
    if (
      opts.attack &&
      !isPlayerTarget &&
      attacker &&
      (attacker === this.v || attacker === this.tiga) &&
      loss > 0 &&
      target.hp > 0 &&
      this.passives.awakening &&
      this.rng.next() * 100 < 25
    ) {
      this.addStatus(target, 'weak', 1);
      this.fx.push({ kind: 'passive', name: '觉悟的象征' });
      this.logMsg(`「觉悟的象征」：${target.name} 干扰 1 回合`);
    }
    // 闪光的雄狮之瞳：受伤时 15% 获得 3 层锐视（每层暴击率 +5%）
    if (opts.attack && isPlayerTarget && loss > 0 && target.hp > 0 && this.passives.lionEye) {
      if (this.rng.next() * 100 < 15) {
        this.addStatus(target, 'keen_sight', 3);
        this.fx.push({ kind: 'passive', name: '闪光的雄狮之瞳' });
        this.logMsg('「闪光的雄狮之瞳」：狮子之瞳亮起，锐视 +3');
      }
    }
    // 大地之光：受到「宇宙」词条敌人的伤害时，30% 获得 2 层力量
    if (opts.attack && isPlayerTarget && loss > 0 && target.hp > 0 && this.passives.earthLight && opts.attacker?.tags?.includes('宇宙')) {
      if (this.rng.next() * 100 < 30) {
        this.addStatus(target, 'strength', 2);
        this.fx.push({ kind: 'passive', name: '大地之光' });
        this.logMsg('「大地之光」：力量 +2');
      }
    }
    // 何志参谋·友谊计划：被「宇宙」词条敌人攻击时，对其造成 3 点伤害
    if (
      opts.attack &&
      isPlayerTarget &&
      loss > 0 &&
      opts.attacker?.tags?.includes('宇宙') &&
      this.run.hasBond('kashiwa')
    ) {
      this.fx.push({ kind: 'assist', name: '友谊计划' });
      this.logMsg(`「友谊计划」：对 ${opts.attacker.name} 造成 3 点伤害`);
      this.dealDamage(opts.attacker, 3, { bond: true, type: 'physical', sources: ['友谊计划'] });
    }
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
    // 地底战车突进：每次攻击削掉对方 1 层「自动护盾」
    if (
      opts.attack &&
      !opts.assistBonus &&
      target.hp > 0 &&
      this.assistId() === 'tunnel_ram' &&
      (target.statuses.power_block || 0) > 0 &&
      (attacker === this.v || attacker === this.tiga)
    ) {
      target.statuses.power_block -= 1;
      if (target.statuses.power_block <= 0) delete target.statuses.power_block;
      this.fx.push({ kind: 'assist', id: 'tunnel_ram', name: this.assist.name, text: '解除自动护盾' });
      this.logMsg(`地底战车突进：解除${target.name} 1 层自动护盾`);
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
    if (opts.attack && loss > 0 && attacker && attacker.statuses?.lifesteal) {
      const drain = Math.max(1, Math.ceil(loss * 0.3));
      this.heal(attacker, drain);
      this.fx.push({ kind: 'heal', target: attacker.uid, amount: drain });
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
      // 光是纽带 / 图拉依伽枪：奥特曼耐久耗尽时先烧持续回合续命
      if (this.tryUltraRevive(target)) return loss;
      // 母亲的相片：致命伤先撑住，再看「绝不会逃避」
      if (this.tryMotherPhoto(target)) return loss;
      if (this.tryLastStand(target)) return loss;
      if (this.tryShiroganeSave(target)) return loss;
      if (this.tryGeedSave(target)) return loss;
      if (target.isVehicle) {
        if (this.phase === 'vehicle') {
          this.vehicleDown();
        } else {
          this.phase = 'lost';
          this.fx.push({ kind: 'defeat', reason: 'crash' });
        }
      } else if (target === this.tiga) {
        this.iwamotoBomb();
        if (this.checkEnd()) return loss;
        this.phase = 'lost';
        this.fx.push({ kind: 'defeat', reason: 'tiga' });
      } else {
        target.alive = false;
        this.fx.push({ kind: 'death', target: target.uid });
        this.itsFreeStun();
        this.onEnemyDefeated(target);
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
    } else if (opts.attack && !opts.counter && target.statuses && target.statuses.thorns) {
      // 玩家的反击（立波留姆光波·反转）反弹 50%；敌人的反击（杰顿吸收）仍是等量
      const a = attacker;
      if (a && a.alive) {
        const isPlayer = target === this.tiga || target === this.v;
        const back = Math.max(1, isPlayer ? Math.floor(loss * 0.5) : loss);
        this.fx.push({ kind: 'assist', id: 'counter', name: '反击', text: `反弹 ${back}` });
        this.logMsg(`反击：${a.name} 受到 ${back} 点反击伤害`);
        this.dealDamage(a, back, { counter: true, pierce: true, sources: ['反击'] });
      }
    }
    // 东马快斗·木庭健次郎（普通）：每回合首次受到攻击后，若自身仍有耐久，获得 1 层力量。
    this.tryKaitoFirstAttacked(target, opts, attacker);
    // 日比野未来 / 迫水真吾：受到敌方攻击后的羁绊与凤凰号 / 超光速喷气威托的协战。
    this.applyMiraiShingoAttackedHooks(target, opts, attacker);
    // 恰如你我：被暴击时，按该次伤害的 25% 获得护盾（护盾留到后面的攻击）
    if (opts.attack && isPlayerTarget && opts.crit && this.passives.justLikeYou && target.hp > 0) {
      const shield = Math.floor(dmg * 0.25);
      if (shield > 0) {
        this.gainBlock(target, shield);
        this.fx.push({ kind: 'assist', name: '恰如你我', text: `护盾 +${shield}` });
        this.logMsg(`「恰如你我」：硬吃这一记暴击，获得 ${shield} 点护盾`);
      }
    }
    // 令人·但我还是要去：本回合对敌人造成第 6 次实际耐久伤害后，对全体存活敌人额外造成 5 点伤害。
    if (
      this.passives.butIStillGo &&
      !isPlayerTarget &&
      loss > 0 &&
      attacker &&
      (attacker === this.v || attacker === this.tiga) &&
      !opts.stillGoExtra &&
      this.playerTurns > 0
    ) {
      this.damageHitsThisTurn++;
      if (this.damageHitsThisTurn > 5 && !this.stillGoUsedThisTurn) {
        this.stillGoUsedThisTurn = true;
        const foes = this.aliveEnemies();
        if (foes.length) {
          this.fx.push({ kind: 'passive', name: '但我还是要去' });
          this.logMsg('「但我还是要去」：本回合已造成超过 5 次伤害，对全体敌人额外造成 5 点伤害');
          for (const e of foes) {
            this.dealDamage(e, 5, {
              attack: true,
              type: 'physical',
              sources: ['但我还是要去'],
              stillGoExtra: true,
            });
          }
        }
      }
    }
    if (
      opts.attack &&
      !isPlayerTarget &&
      attacker &&
      (attacker === this.v || attacker === this.tiga) &&
      !opts.counter &&
      !opts.tacEagleShot
    ) {
      this.cardHitTargetsThisCard?.add(target.uid);
      this.cardHitsThisCard = (this.cardHitsThisCard || 0) + 1;
      this.tryTacEagleShot(target);
    }
    // 精确的“攻击卡命中”计数：只统计玩家攻击卡本体伤害段，协战/羁绊额外伤害不计。
    if (
      opts.attack &&
      !isPlayerTarget &&
      attacker &&
      (attacker === this.v || attacker === this.tiga) &&
      this.attackCardDamageContext &&
      !opts.assistBonus &&
      !opts.bond &&
      !opts.counter &&
      !opts.extraDamage &&
      !opts.stillGoExtra &&
      !opts.tacEagleShot
    ) {
      const map = this.cardHitsByTargetThisCard || (this.cardHitsByTargetThisCard = new Map());
      map.set(target.uid, (map.get(target.uid) || 0) + 1);
      // 千树怜·西条凪（进阶）：最后一个燃油回合 / 最后持续回合，每次攻击卡命中恢复当前 actor 1 点耐久。
      if (
        this.run.hasBond('chigusa_nagi') &&
        this.hasAbility('chigusa_nagi') &&
        (attacker === this.tiga
          ? this.isLastTigaRound()
          : attacker === this.v && this.fuel === 1)
      ) {
        const before = attacker.hp;
        this.heal(attacker, 1);
        if (attacker.hp > before) {
          this.fx.push({ kind: 'bond', name: '为了活下去而战斗吧，就算没有明天', text: '耐久 +1' });
          this.logMsg('「为了活下去而战斗吧，就算没有明天」：攻击卡命中，恢复 1 点耐久');
        }
      }
    }
    this.tryChesterMetaField(target, opts);
    this.trySilverEagleFormationAssist(target, opts);
    this.tryXigSwordfishSupport(target, opts);
    this.tryChigusaKirazawaBonus(target, opts, attacker);
    this.tryHimeyaNegoroBonus(target, opts, attacker);
    this.applyKaitoHitBonds(target, opts, attacker);
    this.applyMiraiShingoHitBonds(target, opts, attacker);
    return loss;
  }

  // 尤里安奴·安奴，安奴！（进阶）：耐久不足 30% 时，回合开始解除所有不良状态
  yuriannuCleanse() {
    if (!this.run.hasBond('yuriannu') || !this.hasAbility('yuriannu')) return;
    const actor = this.actor;
    if (!actor?.maxHp) return;
    if (actor.hp * 100 >= actor.maxHp * 30) return;
    const keys = ['poison', 'weak', 'vulnerable', 'imbalance', 'freeze', 'paralyze', 'petrify', 'stun', 'weathering'];
    const had = keys.filter((k) => actor.statuses[k]);
    if (!had.length) return;
    for (const k of had) this.clearDebuffByKey(actor, k, 'yuriannu');
    this.fx.push({ kind: 'assist', name: '安奴，安奴！' });
    this.logMsg(`「安奴，安奴！」：耐久不足 30%，解除 ${had.length} 个不良状态`);
  }

  // 索加·必杀的0.1秒：回合结束 35% 对速度最快的敌人 2 伤并施加失衡
  sogaStrike() {
    if (!this.run.hasBond('soga')) return;
    if (this.rng.next() * 100 >= 35) return;
    const alive = this.aliveEnemies();
    if (!alive.length) return;
    const target = alive.reduce((a, x) => (this.speedOf(x) > this.speedOf(a) ? x : a));
    this.fx.push({ kind: 'assist', name: '必杀的0.1秒', text: `2 → ${target.name}` });
    this.logMsg(`「必杀的0.1秒」：${target.name} 受到 2 点伤害并陷入失衡`);
    this.dealDamage(target, 2, { bond: true, type: 'physical', sources: ['必杀的0.1秒'] });
    if (target.alive) this.addStatus(target, 'imbalance', 1);
  }

  // 第七号队员：六位羁绊集齐时，每回合 35% 得 7 护盾
  seventhMemberShield() {
    if (!this.passives.seventhMember || (this.run.bonds?.length || 0) < 6) return;
    if (this.rng.next() * 100 >= 35) return;
    this.gainBlock(this.actor, 7);
    this.fx.push({ kind: 'passive', name: '第七号队员' });
    this.logMsg('「第七号队员」：护盾 +7');
  }

  // 爱是什么：使用卡牌恢复耐久时翻倍
  cardHeal(n) {
    let out = this.passives.loveIs ? n * 2 : n;
    // 尤里安奴·医务包扎：治疗卡额外恢复 2% 最大耐久
    if (this.run.hasBond('yuriannu')) {
      const actor = this.actor;
      if (actor?.maxHp) out += Math.max(1, Math.round(actor.maxHp * 0.02));
    }
    return out;
  }

  heal(target, amount) {
    if (!target || amount <= 0) return 0;
    const before = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + amount);
    const gained = target.hp - before;
    if (gained > 0) {
      this.fx.push({ kind: 'heal', target: target.uid, amount: gained });
      // 姬矢准·塞拉（进阶）：奈克瑟斯每次在战斗中实际恢复耐久，额外获得实际恢复量 50% 的护盾（向下取整）。
      if (target === this.tiga && this.run.hasBond('himeya_sera') && this.hasAbility('himeya_sera')) {
        const shield = Math.floor(gained * 0.5);
        if (shield > 0) {
          this.fx.push({ kind: 'bond', name: '这份力量并不是惩罚', text: `护盾 +${shield}` });
          this.gainBlock(target, shield);
          this.logMsg(`「这份力量并不是惩罚」：恢复 ${gained} 点耐久，额外获得 ${shield} 点护盾`);
        }
      }
    }
    return gained;
  }

  // 光石息吹：使用恢复耐久的卡牌时触发「地球常识便利贴 / 与你相连 / 即便数万光年」。
  healFromCard(n) {
    const actor = this.actor;
    if (!actor || !(n > 0)) return;
    const amount = this.cardHeal(n);
    if (amount <= 0) return;
    const before = actor.hp;
    this.heal(actor, amount);
    const gained = actor.hp - before;

    // 白鸟纱织·有营养的食物（进阶）：每场战斗首次使用恢复牌时，额外恢复 3 点耐久并获得 1 点能量
    if (
      this.run.hasBond('shirahata_saori') &&
      this.hasAbility('shirahata_saori') &&
      !this.saoriFoodUsed
    ) {
      this.saoriFoodUsed = true;
      this.heal(actor, 3);
      actor.energy += 1;
      this.fx.push({ kind: 'bond', name: '有营养的食物' });
      this.logMsg('「有营养的食物」：额外恢复 3 点耐久，能量 +1');
    }

    // 地球常识便利贴：每回合首次使用恢复牌时，解除 1 种减益
    if (this.passives.earthCommonSense && !this.earthCommonSenseUsedThisTurn) {
      this.earthCommonSenseUsedThisTurn = true;
      const removed = this.cleanseOne(actor, true);
      this.fx.push({ kind: 'passive', name: '地球常识便利贴' });
      this.logMsg(
        removed
          ? `「地球常识便利贴」：使用恢复牌，解除${this.cfg.statuses?.[removed]?.name || removed}`
          : '「地球常识便利贴」：使用恢复牌，但没有可解除的减益状态'
      );
    }

    // 与你相连：使用卡牌恢复耐久时，35% 获得 1 回合链接
    if (this.passives.connectedToYou && gained > 0 && this.rng.next() * 100 < 35) {
      this.addStatus(actor, 'link', 1);
      this.fx.push({ kind: 'passive', name: '与你相连' });
      this.logMsg('「与你相连」：恢复耐久，获得 1 回合链接');
    }

    // 即便数万光年：卡牌恢复的溢出部分改为等量护盾
    if (this.passives.evenLightYears && amount > gained) {
      const overflow = amount - gained;
      this.gainBlock(actor, overflow);
      this.fx.push({ kind: 'passive', name: '即便数万光年', text: `溢出 ${overflow} → 护盾` });
      this.logMsg(`「即便数万光年」：溢出 ${overflow} 点恢复量转为护盾`);
    }
  }

  // 链接：每次使用卡牌时恢复最大耐久 0.5%（至少 1 点）。
  applyLinkHeal() {
    const actor = this.actor;
    if (!actor || !(actor.statuses?.link > 0)) return;
    const before = actor.hp;
    this.heal(actor, Math.max(1, Math.round(actor.maxHp * 0.005)));
    const gained = actor.hp - before;
    if (gained > 0) {
      this.fx.push({ kind: 'passive', name: '链接' });
      this.logMsg(`「链接」：恢复 ${gained} 点耐久`);
    }
  }

  gainBlock(target, amount, opts = {}) {
    if (!target || amount <= 0) return;
    let add = amount + (target.statuses.dexterity || 0);
    if (target.isVehicle) add = Math.floor(amount * (1 + (this.cfg.vehicle.armorScale / 100) * this.run.armorLevel)) + (target.statuses.dexterity || 0);
    // 居间惠·我也不再相信命运（进阶）：使用卡牌获得的护盾 +30%
    if ((target === this.v || target === this.tiga) && opts.fromCard && this.hasAbility('iruma')) {
      add = Math.round(add * 1.3);
    }
    // 我就是我：每有 1 位羁绊，获得护盾时 +1；完成进阶的羁绊额外 +1
    if ((target === this.v || target === this.tiga) && this.passives.iAmMe) {
      add += (this.run.bonds?.length || 0) + (this.run.bondAbilities?.length || 0);
    }
    // 千树怜·野野宫瑞生（进阶）：当前 actor 耐久低于 40% 时，本次获得的护盾 +25%。
    if (
      (target === this.v || target === this.tiga) &&
      target === this.actor &&
      target.maxHp > 0 &&
      target.hp * 100 < target.maxHp * 40 &&
      this.run.hasBond('chigusa_nonomiya') &&
      this.hasAbility('chigusa_nonomiya')
    ) {
      add = Math.round(add * 1.25);
    }
    if (target !== this.v && target !== this.tiga && target.tags?.includes('超古代')) add += 1;
    target.block += add;
    if (target === this.v || target === this.tiga) {
      this.defendedThisTurn = true;
      this.blockGainedThisTurn += add;
    }
    this.fx.push({ kind: 'block', target: target.uid, amount: add });
    // 天谷木之美·勇气的咒语（普通）：每回合首次获得护盾时，额外获得 2 点护盾。
    // 先占用 oncePerTurn 键再追加护盾，避免追加的护盾再次触发自己（不递归）。
    if (
      (target === this.v || target === this.tiga) &&
      target === this.actor &&
      this.playerTurns > 0 &&
      this.run.hasBond('mirai_midori') &&
      this.oncePerTurn('mirai_midori_shield')
    ) {
      this.fx.push({ kind: 'bond', name: '勇气的咒语', text: '护盾 +2' });
      this.logMsg('「勇气的咒语」：本回合首次获得护盾，额外获得 2 点护盾');
      this.gainBlock(target, 2);
    }
  }

  // 统一清除一种不良状态（整类删除）；只有显式清除路径调用，自然衰减 / 变身硬控移除 / 主动消耗不走这里。
  clearDebuffByKey(target, key, cause = 'cleanse') {
    if (!target?.statuses || !((target.statuses[key] || 0) > 0)) return false;
    if (this.cfg.statuses?.[key]?.type !== 'debuff') return false;
    delete target.statuses[key];
    if (target.freshStatuses) target.freshStatuses.delete(key);
    this.fx.push({ kind: 'cleanse', target: target.uid, status: key });
    this.logMsg(`解除 ${this.cfg.statuses?.[key]?.name || key}`);
    this.notifyDebuffCleared(target, key, cause);
    return true;
  }

  // “成功清除自身一种不良状态”统一回调（目前用于千树怜·野野宫瑞生普通）。
  notifyDebuffCleared(target, key, cause = 'cleanse') {
    if (!target || (target !== this.v && target !== this.tiga)) return false;
    if (this.cfg.statuses?.[key]?.type !== 'debuff') return false;
    if (!this.run.hasBond('chigusa_nonomiya')) return false;
    this.fx.push({ kind: 'bond', name: '我想保护你们', text: '护盾 +6' });
    this.logMsg('「我想保护你们」：成功清除不良状态，获得 6 点护盾');
    this.gainBlock(target, 6);
    return true;
  }

  cleanseOne(target, anyDebuff = false) {
    const keys = anyDebuff
      ? Object.keys(this.cfg.statuses || {}).filter((k) => this.cfg.statuses[k]?.type === 'debuff')
      : ['poison', 'weak', 'vulnerable', 'imbalance', 'freeze', 'paralyze', 'petrify'];
    const key = keys.find((k) => target.statuses[k]);
    if (!key) return null;
    return this.clearDebuffByKey(target, key, 'cleanse') ? key : null;
  }

  addStatus(target, key, amount, opts = {}) {
    if (!target || !key || !amount) return;
    const isPlayerTarget = target === this.v || target === this.tiga;
    // 千树怜·水原沙罗（进阶）：当前 actor 有光明时，新受到的不良状态层数 / 持续回合 -1，最低 0。
    // 必须在任何“受到状态”类反应（含吉良普通、星空之鸟等）之前处理；减到 0 视为未成功施加。
    if (
      amount > 0 &&
      isPlayerTarget &&
      target === this.actor &&
      this.cfg.statuses?.[key]?.type === 'debuff' &&
      (target.statuses?.light || 0) > 0 &&
      this.run.hasBond('chigusa_mizuhara') &&
      this.hasAbility('chigusa_mizuhara')
    ) {
      amount -= 1;
      if (amount <= 0) {
        this.fx.push({ kind: 'status_block', target: target.uid, status: key });
        this.logMsg(
          `「想要跨越恐惧所需要的情感，并不是憎恨」：${this.cfg.statuses?.[key]?.name || key} 减少至 0，未生效`
        );
        return;
      }
    }
    // 迫水真吾·一起去吧：获得能源时，额外获得 1 层
    if (key === 'energy' && amount > 0 && isPlayerTarget && this.passives.together) amount += 1;
    // 千树怜·普罗米修斯之子：不会受到情报透明的影响
    if (key === 'intel' && this.passives.prometheusSon && isPlayerTarget) {
      this.fx.push({ kind: 'status_block', target: target.uid, status: key });
      this.logMsg('「普罗米修斯之子」：情报透明无效');
      return;
    }
    // 杰克辛多·即便你赢了也是输：敌人获得能量吸收时取消，自身获得 5 层能源
    if (key === 'lifesteal' && !isPlayerTarget && amount > 0 && this.passives.evenIfYouWin) {
      this.fx.push({ kind: 'status_block', target: target.uid, status: key });
      this.logMsg('「即便你赢了也是输」：能量吸收无效，自身获得 5 层能源');
      this.addStatus(this.actor, 'energy', 5);
      return;
    }
    // 建一凯恩·接化发：免疫凝滞
    if (key === 'stall' && isPlayerTarget && amount > 0 && this.passives.jujutsu) {
      this.fx.push({ kind: 'status_block', target: target.uid, status: key });
      this.logMsg('「接化发」：凝滞无效');
      return;
    }
    // 天成·克服火药：玩家获得炮火时，额外 +1 层
    if (key === 'firepower' && amount > 0 && (target === this.v || target === this.tiga) && this.run.hasBond('amagi')) {
      amount += 1;
    }
    // 神秘进化树：不会受到炙蚀影响
    if (
      key === 'poison' &&
      this.passives.evolutionTree &&
      (target === this.v || target === this.tiga) &&
      (amount || 0) > 0
    ) {
      this.fx.push({ kind: 'status_block', target: target.uid, status: key });
      this.logMsg(`${target.name} 不惧炙蚀`);
      return;
    }
    if (key === 'strength' && target.statuses?.radiance) {
      this.fx.push({ kind: 'status_block', target: target.uid, status: key });
      this.logMsg(`${target.name} 被光芒笼罩，无法获得力量`);
      return;
    }
    // 美川典子·现在应该解除你的禁闭（进阶）：免疫眩晕，被施加眩晕时恢复 3% 最大耐久
    if (key === 'stun' && (target === this.v || target === this.tiga) && this.hasAbility('mikawa')) {
      const heal = Math.max(1, Math.floor((target.maxHp || 0) * 0.03));
      const before = target.hp;
      this.heal(target, heal);
      const gained = target.hp - before;
      this.fx.push({ kind: 'status_block', target: target.uid, status: key });
      this.logMsg(`「现在应该解除你的禁闭」：眩晕无效，恢复 ${gained} 点耐久`);
      return;
    }
    // 星野勇·潜入解救（进阶）：免疫眩晕 / 石化 / 冻结 / 麻痹
    if (
      (target === this.v || target === this.tiga) &&
      ['stun', 'petrify', 'freeze', 'paralyze'].includes(key) &&
      this.run.hasBond('hoshino') &&
      this.hasAbility('hoshino')
    ) {
      this.fx.push({ kind: 'status_block', target: target.uid, status: key });
      this.logMsg('「潜入解救」：无法行动类状态无效');
      return;
    }
    // 水野琢磨·我的心绝无虚假（进阶）：免疫干扰
    if (
      (target === this.v || target === this.tiga) &&
      key === 'weak' &&
      this.run.hasBond('mizuno') &&
      this.hasAbility('mizuno')
    ) {
      this.fx.push({ kind: 'status_block', target: target.uid, status: key });
      this.logMsg('「我的心绝无虚假」：干扰无效');
      return;
    }
    // 朝日胜人·怎么会认输：每场战斗开始或变身后，首次被施加减益状态时无效
    if (
      isPlayerTarget &&
      amount > 0 &&
      this.passives.howCouldILose &&
      !this.zearthDebuffWardUsed &&
      this.cfg.statuses?.[key]?.type === 'debuff'
    ) {
      this.zearthDebuffWardUsed = true;
      this.fx.push({ kind: 'status_block', target: target.uid, status: key });
      this.logMsg(`「怎么会认输」：${this.cfg.statuses?.[key]?.name || key}无效`);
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
      // 决死的挑战：被炙蚀 / 石化时恢复 10% 耐久
      if ((key === 'poison' || key === 'petrify') && this.hasAbility('ryu')) {
        const heal = Math.max(1, Math.floor((target.maxHp || 0) * 0.1));
        this.heal(target, heal);
        this.fx.push({ kind: 'heal', target: target.uid, amount: heal });
        this.logMsg(`「决死的挑战」：恢复 ${heal} 点耐久`);
      }
      // 看见奥特之星：受到不良状态影响时附加 1 回合光明
      const debuffs = ['poison', 'weak', 'vulnerable', 'imbalance', 'freeze', 'paralyze', 'petrify', 'weathering'];
      if (debuffs.includes(key) && this.run.hasBond('umezu')) {
        this.addStatus(target, 'light', 1);
        this.logMsg('「看见奥特之星」：不良状态反而点起了光明');
      }
      // 候鸟护雏歌：被眩晕时获得 2 回合爆发
      if (key === 'stun' && this.passives.migrantSong) {
        this.addStatus(target, 'burst', 2);
        this.logMsg('「候鸟护雏歌」：眩晕中爆发，伤害翻倍 2 回合');
      }
      // 像人类一样生活：获得力量 / 能源时，等量获得火力
      if ((key === 'strength' || key === 'energy') && this.passives.liveLikeHuman) {
        this.addStatus(target, 'firepower', amount);
        this.logMsg(`「像人类一样生活」：火力 +${amount}`);
      }
      // 礼堂光·光芒共鸣：获得光明时，获得 2 层能源
      if (key === 'light' && this.passives.lightResonance) {
        this.addStatus(target, 'energy', 2);
        this.logMsg('「光芒共鸣」：光明引动能源 +2');
      }
      // 礼堂光·生命流动的意义：受到石化时恢复 5% 最大耐久
      if (key === 'petrify' && this.passives.meaningOfLife) {
        const heal = Math.max(1, Math.floor((target.maxHp || 0) * 0.05));
        const before = target.hp;
        this.heal(target, heal);
        const gained = target.hp - before;
        this.fx.push({ kind: 'heal', target: target.uid, amount: gained });
        this.logMsg(`「生命流动的意义」：石化中恢复 ${gained} 点耐久`);
      }
    }
    // 星空之鸟欲渡大洋：每次被施加不良状态时，获得 10 点蓄力
    if (isPlayerTarget && amount > 0 && DEBUFF_STATUS.includes(key) && this.passives.starBird) {
      this.addStatus(target, 'crit_up', 10);
      this.logMsg('「星空之鸟欲渡大洋」：蓄力 +10');
    }
    // 矢的猛：大山一树（每个阶段首次对敌人施加装甲破损 +1）与银色雄鹰分离协战
    // （每回合首次通过技能卡施加装甲破损 +1）。直接并入本次层数，避免递归触发其他协战。
    if (
      key === 'vulnerable' &&
      amount > 0 &&
      target !== this.v &&
      target !== this.tiga &&
      target.alive !== false &&
      !this.enemyPhaseRunning
    ) {
      if (this.run.hasBond('oyama_kazuki') && this.phaseFirst('kazuki_vulnerable_first')) {
        amount += 1;
        this.fx.push({ kind: 'bond', name: '身经百战' });
        this.logMsg('「身经百战」：首次对敌人施加装甲破损，额外 1 层');
      }
      if (
        this.phase === 'vehicle' &&
        this.assistId() === 'silver_eagle_formation_split' &&
        this.playingView?.type === 'skill' &&
        !this.silverFormationUsedThisTurn
      ) {
        this.silverFormationUsedThisTurn = true;
        amount += 1;
        this.fx.push({
          kind: 'assist',
          id: 'silver_eagle_formation_split',
          name: this.assist?.name || '大和阵型编排',
          text: '额外装甲破损 +1',
        });
        this.logMsg('「大和阵型编排（分离）」：首次以技能卡施加装甲破损，额外 1 层');
      }
    }
    // 正反状态互相抵消：先扣掉对方已有的层数，剩下的才记到自己身上
    if (OPPOSITE_STATUS[key] && amount > 0) {
      const opp = OPPOSITE_STATUS[key];
      const oppN = target.statuses[opp] || 0;
      if (oppN > 0) {
        const cancel = Math.min(oppN, amount);
        if (oppN - cancel > 0) target.statuses[opp] = oppN - cancel;
        else delete target.statuses[opp];
        amount -= cancel;
        this.fx.push({ kind: 'status', target: target.uid, status: opp, amount: -cancel });
        const nameOf = (k) => this.cfg.statuses?.[k]?.name || k;
        this.logMsg(`${nameOf(key)}与${nameOf(opp)}抵消 ${cancel} 层`);
        if (amount <= 0) return;
      }
    }
    // 层数上限（如终极射线充能 maxStacks:1）：已达上限时不再叠加，也不重复触发本次获得相关后续效果。
    const maxStacks = Number(this.cfg.statuses?.[key]?.maxStacks) || 0;
    if (maxStacks > 0 && amount > 0) {
      const cur = target.statuses[key] || 0;
      amount = Math.max(0, Math.min(amount, maxStacks - cur));
      if (amount <= 0) return;
    }
    target.statuses[key] = (target.statuses[key] || 0) + amount;
    if (target.statuses[key] <= 0) delete target.statuses[key];
    // 明日见奏大·勇敢的战士啊：攻击卡成功施加不良状态时获得 1 点能量（每张攻击卡最多一次）。
    if (
      this.passives.braveWarrior &&
      this.attackCardDebuffContext &&
      !this.attackCardDebuffRewarded &&
      target !== this.v &&
      target !== this.tiga &&
      amount > 0 &&
      this.cfg.statuses?.[key]?.type === 'debuff'
    ) {
      this.attackCardDebuffRewarded = true;
      const me = this.actor;
      if (me) {
        me.energy += 1;
        this.fx.push({ kind: 'passive', name: '勇敢的战士啊' });
        this.logMsg(
          `「勇敢的战士啊」：攻击卡施加${this.cfg.statuses[key]?.name || key}，能量 +1`
        );
      }
    }
    // 大空大地·你与我的名字：每个玩家回合首次成功对敌人施加异常时，获得 1 层战术分析。
    if (
      this.passives.yourNameAndMine &&
      target !== this.v &&
      target !== this.tiga &&
      amount > 0 &&
      this.cfg.statuses?.[key]?.type === 'debuff' &&
      this.playerTurns > 0 &&
      this.daichiDebuffPlayerTurn !== this.playerTurns
    ) {
      const me = this.actor;
      if (me) {
        this.daichiDebuffPlayerTurn = this.playerTurns;
        this.addStatus(me, 'power_draw', 1);
        this.fx.push({ kind: 'passive', name: '你与我的名字' });
        this.logMsg(`「你与我的名字」：${target.name || '敌人'} 获得${this.cfg.statuses?.[key]?.name || key}，战术分析 +1`);
      }
    }
    // 丹尼尔·炼金之星的分析：每累计成功对敌人施加 3 次减益状态（按事件次数，不按层数），获得 1 层战术分析。
    if (
      this.run.hasBond('daniel') &&
      target !== this.v &&
      target !== this.tiga &&
      target.alive !== false &&
      amount > 0 &&
      this.cfg.statuses?.[key]?.type === 'debuff'
    ) {
      this.xigDanielDebuffCount += 1;
      if (this.xigDanielDebuffCount % 3 === 0) {
        const me = this.actor;
        if (me) {
          this.addStatus(me, 'power_draw', 1);
          this.fx.push({ kind: 'bond', name: '炼金之星的分析' });
          this.logMsg(`「炼金之星的分析」：累计成功施加 ${this.xigDanielDebuffCount} 次减益状态，战术分析 +1`);
        }
      }
    }
    // 红凯·驱邪的口琴：每回合首次获得异常状态时，令所有存活敌人获得 1 回合「干扰」。
    if (
      this.passives.exorcismHarmonica &&
      isPlayerTarget &&
      amount > 0 &&
      this.cfg.statuses?.[key]?.type === 'debuff' &&
      this.playerTurns > 0 &&
      !this.harmonicaTriggeredThisTurn
    ) {
      this.harmonicaTriggeredThisTurn = true;
      this.fx.push({ kind: 'passive', name: '驱邪的口琴' });
      this.logMsg('「驱邪的口琴」：获得异常状态，令敌方获得 1 回合干扰');
      for (const e of this.aliveEnemies()) this.addStatus(e, 'weak', 1);
    }
    // 出牌期间（playingCard 上下文，含卡牌效果 / 追击 / 出牌触发的羁绊、协战、伤害回调）给自己获得的状态
    // 当回合不衰减，留到下一次轮到它再正常衰减；无论 buff / debuff 一视同仁。
    // 回合开始被动不在此上下文（playingCard 为空），仍按原规则在当回合结束正常衰减。
    const playerCardStatus = !!this.playingCard && isPlayerTarget && target === this.actor && amount > 0;
    if (opts.fresh || playerCardStatus) {
      if (!target.freshStatuses) target.freshStatuses = new Set();
      target.freshStatuses.add(key);
    }
    this.fx.push({ kind: 'status', target: target.uid, status: key, amount });
    // 矢的猛羁绊 / 空中战车协战：玩家身上实际生效的状态触发
    if (isPlayerTarget && amount > 0) {
      // 阿露玛·冒充的妻子：每个阶段首次受到减益状态时抽 1 张牌
      if (
        this.cfg.statuses?.[key]?.type === 'debuff' &&
        this.run.hasBond('aruma') &&
        this.phaseFirst('aruma_debuff_first')
      ) {
        this.fx.push({ kind: 'bond', name: '冒充的妻子' });
        this.logMsg('「冒充的妻子」：本阶段首次受到减益状态，抽 1 张牌');
        this.drawCards(1);
      }
      // 伊藤顺吉·泽子永远活在我的心里：每个阶段首次受到眩晕，下一回合额外抽 1 张牌
      if (
        key === 'stun' &&
        this.run.hasBond('ito_junkichi') &&
        this.hasAbility('ito_junkichi') &&
        this.phaseFirst('junkichi_stun_first')
      ) {
        this.nextTurnDrawBonus += 1;
        this.fx.push({ kind: 'bond', name: '泽子永远活在我的心里' });
        this.logMsg('「泽子永远活在我的心里」：本阶段首次受到眩晕，下一回合额外抽 1 张牌');
      }
      // 空中战车·响彻太空的奥特之父之声：每场战斗首次受到眩晕 / 冰冻 / 麻痹
      if (
        this.phase === 'vehicle' &&
        target === this.v &&
        this.assistId() === 'ugm_father_voice' &&
        ['stun', 'freeze', 'paralyze'].includes(key) &&
        !this.ugmFatherVoiceUsed
      ) {
        this.ugmFatherVoiceUsed = true;
        this.fx.push({
          kind: 'assist',
          id: 'ugm_father_voice',
          name: this.assist?.name || '响彻太空的奥特之父之声',
          text: '力量 +1 · 能源 +1',
        });
        this.logMsg(`「响彻太空的奥特之父之声」：首次受到${this.cfg.statuses?.[key]?.name || key}，力量 +1、能源 +1`);
        this.addStatus(this.v, 'strength', 1);
        this.addStatus(this.v, 'energy', 1);
      }
      // 丹尼尔·剩下的交给我们：战术分析到达 4 层时消耗 3 层，获得 1 回合光明。
      if (key === 'power_draw') this.tryXigDanielPowerDrawOverflow();
    }
    // 村松敏夫·冷静的决策：玩家被施加炙蚀 / 失衡时，随机拿到 3~8 经费
    if (
      (target === this.v || target === this.tiga) &&
      (key === 'poison' || key === 'imbalance') &&
      amount > 0 &&
      this.run.hasBond('muramatsu')
    ) {
      const gain = this.rng.int(3, 8);
      this.run.addBudget(gain);
      this.fx.push({ kind: 'assist', name: '冷静的决策', text: `经费 +${gain}` });
      this.logMsg(`「冷静的决策」：经费 +${gain}`);
    }
    // 决胜的青石（进阶）：敌人被施加装甲破损时，立刻受到 5 点伤害
    if (
      target !== this.v &&
      target !== this.tiga &&
      key === 'vulnerable' &&
      amount > 0 &&
      this.run.hasBond('muramatsu') &&
      this.hasAbility('muramatsu')
    ) {
      this.fx.push({ kind: 'assist', name: '决胜的青石' });
      this.logMsg(`「决胜的青石」：${target.name} 受到 5 点伤害`);
      this.dealDamage(target, 5, { attack: true, type: 'physical', sources: ['决胜的青石'] });
    }
    // 索加·我去救他出来（进阶）：为自身赋予增益时，50% 解除 1 个不良状态
    if (
      (target === this.v || target === this.tiga) &&
      amount > 0 &&
      ['strength', 'energy', 'firepower', 'dexterity', 'light', 'radiance', 'crit_up', 'keen_sight', 'haste', 'burst', 'light_sword'].includes(key) &&
      this.run.hasBond('soga') &&
      this.hasAbility('soga') &&
      this.rng.next() * 100 < 50
    ) {
      this.cleanseOne(target);
      this.fx.push({ kind: 'assist', name: '我去救他出来' });
      this.logMsg('「我去救他出来」：解除 1 个不良状态');
    }
    // 神鹰号·野狼777放电牵制：每回合首次由玩家对敌人施加炙蚀时追加。
    if (
      key === 'poison' &&
      amount > 0 &&
      target !== this.v &&
      target !== this.tiga &&
      target.alive !== false &&
      this.phase === 'vehicle' &&
      !this.enemyPhaseRunning
    ) {
      this.tryZatCondorPoison(target);
    }
    // 千树怜·孤门一辉（普通）：按实际新增的 light 持续回合累计（变身继承的不算），每满 4 回合 +1 层能源。
    if (key === 'light' && amount > 0 && isPlayerTarget && this.run.hasBond('chigusa_komon')) {
      this.chigusaKomonLightTurnCount += amount;
      while (this.chigusaKomonLightTurnCount >= 4) {
        this.chigusaKomonLightTurnCount -= 4;
        this.addStatus(target, 'energy', 1);
        this.fx.push({ kind: 'bond', name: '光或许是人们托付的希望' });
        this.logMsg('「光或许是人们托付的希望」：累计获得 4 回合光明，能源 +1');
      }
    }
    // 千树怜·吉良泽优（普通）：每次成功受到不良状态后 +1 层战术分析，每回合最多 1 次。
    // 位于所有免疫 / 抵抗 / 水原减到 0 等提前返回之后，只有实际施加成功才会到达这里。
    if (
      isPlayerTarget &&
      amount > 0 &&
      this.cfg.statuses?.[key]?.type === 'debuff' &&
      this.run.hasBond('chigusa_kirazawa') &&
      this.chigusaKirazawaAnalysisTurn !== this.playerTurns
    ) {
      this.chigusaKirazawaAnalysisTurn = this.playerTurns;
      this.addStatus(target, 'power_draw', 1);
      this.fx.push({ kind: 'bond', name: '不自由的鸟' });
      this.logMsg('「不自由的鸟」：成功受到不良状态，战术分析 +1');
    }
    // 东马快斗·小石川瑞希（普通）：每回合首次成功受到不良状态影响后，获得 1 层锐视。
    // 位于所有免疫 / 抵抗 / 减到 0 等提前返回之后；两层同类效果按各自触发限制正常结算。
    if (
      isPlayerTarget &&
      target === this.actor &&
      amount > 0 &&
      this.cfg.statuses?.[key]?.type === 'debuff' &&
      this.run.hasBond('kaito_mizuki') &&
      this.kaitoMizukiDebuffTurn !== this.playerTurns
    ) {
      this.kaitoMizukiDebuffTurn = this.playerTurns;
      this.addStatus(target, 'keen_sight', 1);
      this.fx.push({ kind: 'bond', name: '人类有纠正自己错误的决心', text: '锐视 +1' });
      this.logMsg('「人类有纠正自己错误的决心」：本回合首次受到不良状态影响，获得 1 层锐视');
    }
    // 美崎雪·总监代理（普通）：每回合首次受到不良状态影响时，获得 3 点护盾。
    // 与上一条同口径：位于所有免疫 / 抵抗 / 减到 0 等提前返回之后，只有实际施加成功才会到这里。
    if (
      isPlayerTarget &&
      target === this.actor &&
      amount > 0 &&
      this.cfg.statuses?.[key]?.type === 'debuff' &&
      this.run.hasBond('sakomizu_misaki') &&
      this.oncePerTurn('sakomizu_misaki_debuff')
    ) {
      this.gainBlock(target, 3);
      this.fx.push({ kind: 'bond', name: '总监代理', text: '护盾 +3' });
      this.logMsg('「总监代理」：本回合首次受到不良状态影响，获得 3 点护盾');
    }
    // 梅田香·娇惯不是真的同情（普通）：每场战斗首次受到不良状态影响后，获得 1 层力量。
    // 与上一条同口径：位于所有免疫 / 抵抗 / 减到 0 等提前返回之后，只有实际施加成功才会到这里。
    if (
      isPlayerTarget &&
      target === this.actor &&
      amount > 0 &&
      this.cfg.statuses?.[key]?.type === 'debuff' &&
      this.run.hasBond('ohtori_kaoru') &&
      this.oncePerBattle('ohtori_kaoru_debuff')
    ) {
      this.addStatus(target, 'strength', 1);
      this.fx.push({ kind: 'bond', name: '娇惯不是真的同情', text: '力量 +1' });
      this.logMsg('「娇惯不是真的同情」：本场战斗首次受到不良状态影响，获得 1 层力量');
    }
    // 春野武藏·藤原树理（普通 / 进阶）：只有实际写入成功的“玩家对敌方施加同战”才进入尾部回调。
    // 放在所有提前 return 之后：被免疫 / 抵消到 0 / 上限挡下都不会触发，也不会消耗「每回合首次」。
    if (
      key === 'ally' &&
      amount > 0 &&
      target !== this.v &&
      target !== this.tiga &&
      target.alive !== false &&
      !this.enemyPhaseRunning
    ) {
      this.onMusashiAllyApplied(target);
    }
  }

  // 反击持续到敌方攻击结束：敌方阶段之后再减 1 层。
  decayCounter() {
    const t = this.actor;
    if (!t || !t.statuses.thorns) return;
    t.statuses.thorns -= 1;
    if (t.statuses.thorns <= 0) delete t.statuses.thorns;
  }

  decayStatuses(target) {
    const isPlayerTarget = target === this.v || target === this.tiga;
    // 迫水真吾·衷心的话语：能源大于 4 时，力量与炮火每回合不再衰减
    const holdPower = this.passives.heartfeltWords && isPlayerTarget && (target.statuses.energy || 0) > 4;
    for (const key of ['strength', 'energy', 'firepower', 'weakness', 'out_of_ammo', 'power_drain', 'stall', 'vulnerable', 'weak', 'intel', 'imbalance', 'light', 'radiance', 'ammo', 'lifesteal', 'weathering', 'keen_sight', 'haste', 'link', 'crit_up', 'thorns', 'burst', 'light_sword', 'ally']) {
      // 玩家这边的反击要撑过敌方阶段，交给 endTurn 里的 decayCounter 结算
      if (key === 'thorns' && (target === this.v || target === this.tiga)) continue;
      if (target.freshStatuses && target.freshStatuses.has(key)) continue;
      if (holdPower && (key === 'strength' || key === 'firepower')) continue;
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
      // 蓄力：每回合降低 10%（不足 10 点就清空）
      if (key === 'crit_up') {
        if (target.statuses[key]) {
          target.statuses[key] -= 10;
          if (target.statuses[key] <= 0) delete target.statuses[key];
        }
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
    // 神秘进化树：炙蚀不生效
    if (this.passives.evolutionTree && (target === this.v || target === this.tiga)) return;
    const p = target.statuses.poison;
    if (!p) return;
    // 风化：炙蚀造成的伤害翻倍
    const weathered = !!target.statuses.weathering;
    let dmg = weathered ? p * 2 : p;
    const isPlayerTarget = target === this.v || target === this.tiga;
    // 生命的倒计时：机体燃油只剩 1 格或奥特曼最后一回合
    if (isPlayerTarget && this.countdownActive()) {
      dmg *= 2;
      this.logMsg('「生命的倒计时」：炙蚀伤害翻倍');
    }
    if (dmg > 0) {
      this.logMsg(`${target.name} 受到 ${dmg} 点炙蚀${weathered ? '（风化翻倍）' : ''}`);
      const beforeHp = target.hp;
      target.hp -= dmg;
      this.markPlayerHpLoss(target, dmg);
      this.tryHoldingHand(target, beforeHp);
      this.tryBlazarRage(target, beforeHp);
      this.tryNeosCourage(target);
      this.tryNeosFuture(target, beforeHp);
      this.tryKenTurmoil(target, beforeHp);
      this.tryJiroCourage(target, dmg);
      this.tryNambaraBomb(target, beforeHp);
      this.tryUenoSupport(target, beforeHp);
      this.tryNambaraMother(target, dmg);
      this.tryYamatoLowHpBonds(target, beforeHp);
      this.fx.push({ kind: 'damage', target: target.uid, amount: dmg, blocked: 0 });
    }
    target.statuses.poison = p - 1 - this.tagValue(target, 'poison_extra');
    if (this.tagValue(target, 'poison_extra') > 0) {
      this.logMsg(`水生：${target.name} 的炙蚀额外下降 ${this.tagValue(target, 'poison_extra')} 层`);
    }
    if (target.statuses.poison <= 0) delete target.statuses.poison;
    if (target.hp <= 0) {
      target.hp = 0;
      if (this.tryUltraRevive(target)) return;
      if (this.tryMotherPhoto(target)) return;
      if (this.tryLastStand(target)) return;
      if (this.tryShiroganeSave(target)) return;
      if (this.tryGeedSave(target)) return;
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
        this.itsFreeStun();
        this.onEnemyDefeated(target);
        this.checkEnd();
      }
    }
  }

  drawCards(n) {
    let drew = 0;
    for (let i = 0; i < n; i++) {
      if (this.piles.hand.length >= this.handLimit()) break;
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
      drew += 1;
    }
    // 东马快斗·艾莉「AI分析」：每回合首次抽牌后，若手牌中没有带护盾（effect type=block）的卡则获得锐视。
    if (drew > 0) this.tryKaitoAfterDraw();
  }

  // ---------- 迪迦 ----------

  transform() {
    this.phase = 'tiga';
    this.refueling = false;
    this.pendingTransform = false;
    // 机体形态已不存在：银色雄鹰的诱敌标记随变身移除
    this.clearSilverEagleMark();
    const maxHp = this.run.tigaMaxHp;
    // 夜袭队机体的奥特曼耐久跨战斗继承；最终 boss 战（第三 / 四幕）才恢复全满。
    const startHp =
      this.mech?.fuelTransform && !this.isFinal && Number.isFinite(this.run.ultraHp) && this.run.ultraHp > 0
        ? Math.min(maxHp, this.run.ultraHp)
        : maxHp;
    this.tiga = {
      uid: 'tiga',
      name: this.run.tigaName,
      isTiga: true,
      hp: startHp,
      maxHp,
      block: 0,
      energy: 0,
      energyMaxBase: this.ultraCfg.energy,
      statuses: {},
      turnsLeft: this.run.tigaTurns,
      roundNo: 1,
      form: this.ultraCfg.startForm || 'multi',
      speed: 3 + (this.passives.twoTenThousandYears ? 1 : 0),
      alive: true,
    };
    Object.setPrototypeOf(this.tiga, PLAYER_ACTOR_ENERGY_MAX);
    // 设定：机体上的状态整体继承给光之巨人——buff 与 debuff 都跟着走（力量/能源/炮火、虚弱/凝滞、炙蚀……）
    // 例外：硬控（眩晕 / 冻结 / 石化 / 麻痹）不继承，变身即解除。
    const carried = { ...(this.v?.statuses || {}) };
    // 早川里美·不要忘了你就是你（进阶）：变身时把身上的不良状态甩给敌方（先于硬控过滤，硬控也能甩出去）
    if (this.run.hasBond('hayakawa') && this.hasAbility('hayakawa')) {
      const keys = ['poison', 'weak', 'vulnerable', 'imbalance', 'freeze', 'paralyze', 'petrify', 'stun', 'weathering'];
      const moved = keys.filter((k) => (carried[k] || 0) > 0);
      if (moved.length) {
        for (const k of moved) {
          const n = carried[k];
          delete carried[k];
          for (const e of this.aliveEnemies()) this.addStatus(e, k, n);
        }
        this.fx.push({ kind: 'assist', name: '不要忘了你就是你' });
        this.logMsg(`「不要忘了你就是你」：把 ${moved.length} 个不良状态甩给了敌方`);
      }
    }
    // 朝日胜人·你已经可以相信自己的力量了：变身时解除所有减益，每种换 1 回合光明
    let believeCleansed = 0;
    if (this.passives.believeOwnStrength) {
      for (const k of Object.keys(carried)) {
        if ((carried[k] || 0) > 0 && this.cfg.statuses?.[k]?.type === 'debuff') {
          delete carried[k];
          believeCleansed += 1;
        }
      }
    }
    for (const k of ['stun', 'freeze', 'petrify', 'paralyze']) {
      if (carried[k]) {
        delete carried[k];
        this.logMsg(`「${this.cfg.statuses?.[k]?.name || k}」在变身时解除，不会带进光之巨人`);
      }
    }
    // 光能（ultimate_ray_charge）：每有一层，奥特曼登场时存在的回合 +1。
    // 必须在 clearOnTransform 清除之前读取机体当前层数（状态本身仍按原规则变身清除、不继承）。
    const ultimateRayCharge = Math.max(0, carried.ultimate_ray_charge || 0);
    // 机体专属状态（如终极射线充能）：变身时清除，不继承给光之巨人。
    for (const k of Object.keys(carried)) {
      if (this.cfg.statuses?.[k]?.clearOnTransform) {
        delete carried[k];
        this.logMsg(`「${this.cfg.statuses?.[k]?.name || k}」在变身时清除，不会带进光之巨人`);
      }
    }
    if (Object.keys(carried).length) {
      this.tiga.statuses = carried;
      const names = Object.keys(carried)
        .map((k) => `${this.cfg.statuses?.[k]?.name || k}${carried[k] > 1 ? `×${carried[k]}` : ''}`)
        .join('、');
      this.logMsg(`${this.labels.mech}状态继承：${names}`);
    }
    if (this.v?.freshStatuses?.size) {
      const fresh = new Set(this.v.freshStatuses);
      for (const k of Object.keys(this.cfg.statuses || {})) {
        if (this.cfg.statuses[k]?.clearOnTransform) fresh.delete(k);
      }
      if (fresh.size) this.tiga.freshStatuses = fresh;
    }
    if (this.v) {
      this.v.statuses = {};
      this.v.freshStatuses = null;
    }
    if (believeCleansed > 0) {
      this.addStatus(this.tiga, 'light', believeCleansed);
      this.fx.push({ kind: 'passive', name: '你已经可以相信自己的力量了' });
      this.logMsg(`「你已经可以相信自己的力量了」：解除 ${believeCleansed} 种减益状态，光明 ${believeCleansed} 回合`);
    }
    // 变身后重新获得一次「怎么会认输」的首次减益免疫
    this.zearthDebuffWardUsed = false;
    // 变身后重新获得一次「体谅同伴的心与勇气」的首次受伤奖励
    this.neosCourageUsed = false;
    this.turn = 0;
    this.switchCount = 0;
    this.formBranch = null;
    // 双形态：登场时的强化状态与合体槽归零
    if (this.duoCfg) {
      this.sv = 0;
      this.duoMerged = false;
      this.duoSwitchGiven = false;
      this.duoUp = {};
      // 盖亚 / 阿古茹：海洋之光、这个世界绝不会灭亡，登场即为 V2
      if (this.passives.oceanLight) this.duoUp.gaia = true;
      if (this.passives.undyingWorld) this.duoUp.agul = true;
      // 礼堂光：银河 / 维克特利登场即为对应强化形态
      if (this.passives.towardOurDream) this.duoUp.ginga = true;
      if (this.passives.beyondYesterday) this.duoUp.victory = true;
      const startSide = this.duoSideOf(this.tiga.form) || this.duoCfg.defaultSide || Object.keys(this.duoSides())[0];
      this.tiga.form = this.duoForm(startSide);
      if (this.tiga.form === 'gaia2') this.logMsg('「海洋之光」：盖亚登场即为 V2');
      if (this.tiga.form === 'agul2') this.logMsg('「这个世界绝不会灭亡」：阿古茹登场即为 V2');
      if (this.tiga.form === 'ginga_strium') this.logMsg('「向着我们的梦想」：银河登场即为银河斯特利姆');
      if (this.tiga.form === 'victory_knight') this.logMsg('「不断超越昨天的自己」：维克特利登场即为骑士维克特利');
    }
    // 形态自带的能量上限加成（银河斯特利姆 / 银河维克特利）
    this.refreshTigaEnergyMax();
    this.fx.push({
      kind: 'transform',
      hp: maxHp,
      turns: this.run.tigaTurns,
      crit: this.critChanceOf(this.tiga),
      forced: this.forcedTransform,
      prompt: this.transformPrompt,
    });
    if (this.mech?.fuelTransform && !this.isFinal && startHp < maxHp) {
      this.logMsg(`${this.run.tigaName}继承剩余耐久 ${startHp} / ${maxHp}`);
    }
    if (
      this.mech?.fuelTransform &&
      this.isFinal &&
      Number.isFinite(this.run.ultraHp) &&
      this.run.ultraHp > 0 &&
      this.run.ultraHp < maxHp
    ) {
      this.logMsg(`最终决战：${this.run.tigaName}耐久恢复至 ${maxHp}`);
    }
    if (this.transformPrompt) {
      this.logMsg(this.transformPrompt);
      this.logMsg(`${this.run.tigaName}，登场！`);
    } else {
      this.logMsg(
        this.forcedTransform
          ? `${this.mech.name}的残骸坠向海面。${this.run.name}举起${this.run.deviceName}——${this.run.tigaName}，登场！`
          : `${this.run.name}举起了${this.run.deviceName}——${this.run.tigaName}，登场！`
      );
    }
    // 天成·那就变成奥特曼（进阶）：登场时获得 3 能源 3 力量
    if (this.run.hasBond('amagi') && this.hasAbility('amagi')) {
      this.addStatus(this.tiga, 'energy', 3);
      this.addStatus(this.tiga, 'strength', 3);
      this.logMsg('「那就变成奥特曼」：能源 / 力量各 +3');
    }
    // 相原京子·恋人是爱迪奥特曼（进阶）：变身时获得 1 力量与 1 能源
    if (this.run.hasBond('aihara_kyoko') && this.hasAbility('aihara_kyoko')) {
      this.addStatus(this.tiga, 'strength', 1);
      this.addStatus(this.tiga, 'energy', 1);
      this.fx.push({ kind: 'bond', name: '恋人是爱迪奥特曼' });
      this.logMsg('「恋人是爱迪奥特曼」：变身时力量 +1、能源 +1');
    }
    // 赛文上司·这次真的会死的（进阶）：奥特曼持续回合 +1
    if (this.run.hasBond('seven_boss') && this.hasAbility('seven_boss')) {
      this.tiga.turnsLeft += 1;
      this.logMsg('「这次真的会死的」：持续回合 +1');
    }
    if (ultimateRayCharge > 0) {
      this.tiga.turnsLeft += ultimateRayCharge;
      this.logMsg(`「${this.cfg.statuses?.ultimate_ray_charge?.name || '光能'}」×${ultimateRayCharge}：${this.run.tigaName}存在的回合 +${ultimateRayCharge}`);
    }
    // 本场的回合上限：赛文「头镖撞击战法」要判定「持续回合恢复最大值」
    this.tiga.turnsMax = this.tiga.turnsLeft;
    // 大空大地·朝夕相处的哥莫拉：变身开始时 1 层护盾强化
    if (this.passives.gomoraCompanion) {
      this.addStatus(this.tiga, 'dexterity', 1);
      this.logMsg('「朝夕相处的哥莫拉」：护盾强化 +1');
    }
    // 早川里美·不要忘了你就是你：已在状态继承时处理（见上），这里不再重复结算
    this.beginPlayerTurn(true);
    this.applyLastHeroTransformBonus();
    // 冒险号·穿越时空的思念：变身时把人类阶段最后一张非消耗攻击卡复制进奥特曼手牌
    this.applyXigAdventureAssist();
    // 日比野未来 / 迫水真吾：进入奥特曼阶段的羁绊（如每场首次进入给 5 护盾）。
    this.applyMiraiShingoTransformBonds();
    // 大空大地 / XIO：进入奥特曼阶段的羁绊（艾克斯奥特曼检测、形态切换不算）。
    this.applyXioTransformBonds();
  }

  // ---------- 双形态：盖亚 & 阿古茹 / 银河 & 维克特利 ----------

  // 配置在 config.<ultra>.duo：label / max / sides / fusion / fusionRequire / switchCards
  get duoCfg() {
    return this.ultraCfg?.duo || null;
  }

  get duoLabel() {
    return this.duoCfg?.label || 'SV';
  }

  get duoMax() {
    return this.duoCfg?.max || 5;
  }

  duoSides() {
    return this.duoCfg?.sides || {};
  }

  // 形态自带的能量上限加成（银河斯特利姆 / 银河维克特利 +1），切换形态时重算
  refreshTigaEnergyMax() {
    if (!this.tiga) return;
    const bonus = this.ultraCfg.forms?.[this.tiga.form]?.energyBonus || 0;
    this.tiga.energyMax = (this.ultraCfg.energy || 3) + bonus;
  }

  // 这个形态属于哪一侧（基础形态或强化形态都认）
  duoSideOf(form) {
    for (const [side, s] of Object.entries(this.duoSides())) {
      if (s.base === form || s.up === form) return side;
    }
    return null;
  }

  // 当前该走哪一边：强化过就用强化形态，本场不再回落
  duoForm(side) {
    const s = this.duoSides()[side];
    if (!s) return this.tiga?.form;
    return this.duoUp[side] ? s.up : s.base;
  }

  // 切换卡：切换形态并 +1 合体槽，槽满且满足合体条件时合体
  duoSwitch(side) {
    if (!this.tiga || !this.duoCfg) return;
    if (this.duoMerged) {
      this.logMsg(`${this.duoLabel} 已合体，不再切换`);
      return;
    }
    // 槽满了还允许切换：合体可能要指定形态（如银河斯特利姆），切过去才满足条件
    if (this.sv < this.duoMax) this.sv = Math.min(this.duoMax, this.sv + 1);
    this.switchForm(this.duoForm(side));
    this.logMsg(`${this.duoLabel} 进度 ${this.sv} / ${this.duoMax}`);
    this.fx.push({ kind: 'sv', value: this.sv });
    this.checkDuoFusion(true);
  }

  // 强化卡：永久强化这一边
  duoV2(side) {
    if (!this.tiga || !this.duoCfg || this.duoMerged) return;
    if (this.duoUp[side]) return;
    this.duoUp[side] = true;
    const upForm = this.duoSides()[side]?.up;
    if (upForm && this.duoSideOf(this.tiga.form) === side) this.switchForm(upForm);
    this.logMsg(`${this.ultraCfg.forms?.[upForm]?.name || upForm}：本场战斗不再回落`);
    this.checkDuoFusion(true);
  }

  // 合体条件：槽满 +（可选）当前形态必须是某个形态
  checkDuoFusion(draw = true) {
    if (!this.duoCfg || this.duoMerged) return false;
    if (this.sv < this.duoMax) return false;
    const need = this.duoCfg.fusionRequire;
    if (need && this.tiga?.form !== need) {
      this.logMsg(`合体还需「${this.ultraCfg.forms?.[need]?.name || need}」`);
      return false;
    }
    this.mergeDuo(draw);
    return true;
  }

  // 合体：固定为融合形态，不再持有切换卡
  mergeDuo(draw = true) {
    if (this.duoMerged || !this.duoCfg) return;
    this.preserveMeteorSwappedInHand();
    const fusion = this.duoCfg.fusion;
    this.duoMerged = true;
    for (const side of Object.keys(this.duoSides())) this.duoUp[side] = true;
    this.sv = this.duoMax;
    this.tiga.form = fusion;
    this.refreshTigaEnergyMax();
    this.fx.push({ kind: 'form', form: fusion });
    this.fx.push({ kind: 'sv', value: this.duoMax });
    this.logMsg(`${this.ultraCfg.forms?.[fusion]?.name || '合体形态'}：两道光合而为一，本场不再切换`);
    if (draw) {
      this.piles.hand = [];
      this.resetTigaPiles(fusion);
      this.drawTigaHand();
    } else {
      this.resetTigaPiles(fusion);
    }
  }

  // 戴拿：闪亮型只能进入强壮 / 奇迹其中一条分支，进入后只能切回闪亮；
  // 第一次切换后另一分支的切换卡作废（由 canSwitchTo 拦住）。
  canSwitchTo(form) {
    if (!this.tiga || !this.ultraCfg.decks?.[form]) return false;
    const graph = this.ultraCfg.switchGraph;
    if (!graph) return true;
    if (!(graph[this.tiga.form] || []).includes(form)) return false;
    const start = this.ultraCfg.startForm;
    if (this.formBranch && this.tiga.form === start && form !== this.formBranch) return false;
    return true;
  }

  // 每回合自然消耗的持续回合：缺省 1；只有显式配置 turnCost 的形态（日蚀型 = 2）才提高。
  formTurnCost(form = this.tiga?.form) {
    return Math.max(1, this.ultraCfg.forms?.[form]?.turnCost ?? 1);
  }

  // 当前奥特曼回合是不是最后一个持续回合：
  // 普通形态看 turnsLeft <= 1；日蚀型 turnCost=2 时 turnsLeft=2 那一轮结束就会归零，
  // 所以统一用「剩余回合 <= 本形态每回合自然消耗」判断（月神 / 日冕 / 未来仍等价于 <=1）。
  isLastTigaRound() {
    return this.phase === 'tiga' && !!this.tiga && this.tiga.turnsLeft <= this.formTurnCost();
  }

  switchForm(form) {
    if (!this.canSwitchTo(form)) return false;
    this.preserveMeteorSwappedInHand();
    const start = this.ultraCfg.startForm;
    if (start && form !== start) this.formBranch = form;
    this.switchCount++;
    this.tiga.form = form;
    this.refreshTigaEnergyMax();
    this.fx.push({ kind: 'form', form });
    this.logMsg(`${this.run.tigaName}切换为${this.ultraCfg.forms?.[form]?.name || FORM_NAME[form] || form}`);
    // 大空大地·最棒的融合：每次有效切换形态获得 8 护盾与 1 层能源。
    if (this.passives.bestFusion) {
      this.gainBlock(this.tiga, 8);
      this.addStatus(this.tiga, 'energy', 1);
      this.fx.push({ kind: 'passive', name: '最棒的融合' });
      this.logMsg('「最棒的融合」：护盾 +8、能源 +1');
    }
    // 红凯·羁绊之力，借我一用：切换形态后，下一张攻击卡获得羁绊加成
    if (this.phase === 'tiga' && this.passives.lendMeYourPower) {
      this.lendMePowerPending = true;
      this.fx.push({ kind: 'passive', name: '羁绊之力，借我一用' });
      this.logMsg('「羁绊之力，借我一用」：下一张攻击卡将获得羁绊加成');
    }
    // 只想守护你：切换形态时获得 10 护盾
    if (this.passives.onlyProtectYou) this.gainBlock(this.tiga, 10);
    for (const c of this.piles.hand) {
      if (c.temp) continue;
      if (c.mode === 'tiga') this.piles.tigaDiscard.push(c);
      else this.piles.discard.push(c);
    }
    this.piles.hand = [];
    this.resetTigaPiles(form);
    this.drawTigaHand();
    this.grantFormSwitchBenefit();
    return true;
  }

  // 凑家兄弟·因为我们是奥特曼：每回合首次切换奥特曼 / 属性形态时，5 护盾 + 抽 1 张牌。
  grantFormSwitchBenefit() {
    if (!this.passives.becauseWeAreUltraman || this.formSwitchBenefitUsedThisTurn) return;
    if (!this.tiga || this.phase !== 'tiga') return;
    this.formSwitchBenefitUsedThisTurn = true;
    this.gainBlock(this.tiga, 5);
    this.drawOneTigaCard();
    this.fx.push({ kind: 'passive', name: '因为我们是奥特曼' });
    this.logMsg('「因为我们是奥特曼」：切换形态，获得 5 点护盾并抽 1 张牌');
  }

  // 奥特曼卡池只补抽 1 张，不重置当前手牌。
  drawOneTigaCard() {
    if (!this.tiga) return false;
    if (!this.piles.tigaDraw) this.resetTigaPiles(this.tiga.form);
    if (!this.piles.tigaDraw.length) {
      if (!this.piles.tigaDiscard.length) return false;
      this.piles.tigaDraw = this.rng.shuffle(this.piles.tigaDiscard);
      this.piles.tigaDiscard = [];
      this.fx.push({ kind: 'reshuffle' });
      this.logMsg('弃牌堆洗回抽牌堆');
    }
    const c = this.piles.tigaDraw.pop();
    if (!c) return false;
    this.piles.hand.push(c);
    this.fx.push({ kind: 'draw', card: c.id });
    this.tryKaitoAfterDraw();
    return true;
  }

  resetTigaPiles(form) {
    this.tigaUid = this.tigaUid || 0;
    const ids = this.ultraCfg.decks?.[form] || [];
    this.piles.tigaDraw = this.rng.shuffle(ids.map((id) => ({ uid: `tg${++this.tigaUid}`, id, mode: 'tiga' })));
    this.piles.tigaDiscard = [];
  }

  drawTigaHand(extra = 0) {
    if (!this.piles.tigaDraw) this.resetTigaPiles(this.tiga.form);
    this.preserveMeteorSwappedInHand();
    for (const c of this.piles.hand) if (c.mode === 'tiga' && !c.temp) this.piles.tigaDiscard.push(c);
    this.piles.hand = [];
    const handBonus = this.ultraCfg.forms?.[this.tiga.form]?.handBonus || 0;
    const size =
      (this.ultraCfg.handSize || 4) +
      handBonus +
      (this.tiga.statuses.power_draw || 0) +
      (this.passives.proudOfLife && this.tiga.hp / this.tiga.maxHp > 0.75 ? 1 : 0) +
      (this.passives.morningStar && this.tiga.hp / this.tiga.maxHp < 0.5 ? 2 : 0) +
      (this.passives.beyondYesterday ? 1 : 0) +
      extra;
    let drew = 0;
    for (let i = 0; i < size; i++) {
      if (!this.piles.tigaDraw.length) {
        this.piles.tigaDraw = this.rng.shuffle(this.piles.tigaDiscard);
        this.piles.tigaDiscard = [];
      }
      const c = this.piles.tigaDraw.pop();
      if (!c) break;
      this.piles.hand.push(c);
      drew += 1;
    }
    // 双形态：每回合额外手持一张「切换到另一侧」的卡，不占抽牌数
    if (this.duoCfg && !this.duoMerged && !this.duoSwitchGiven) {
      const curSide = this.duoSideOf(this.tiga.form);
      const other = Object.keys(this.duoSides()).find((s) => s !== curSide);
      const cardId = this.duoCfg.switchCards?.[other];
      if (cardId) {
        this.piles.hand.push({ uid: `sw${++this.duoUid}`, id: cardId, mode: 'tiga', temp: true });
        this.duoSwitchGiven = true;
      }
    }
    this.fx.push({ kind: 'redraw' });
    if (drew > 0) this.tryKaitoAfterDraw();
    // 流星技术窗口内（含 transform / 换形态重建手牌）：把同一张幻影飞行实例放回手牌，不重复生成。
    this.ensureMeteorPhantom();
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
    this.enemyPhaseRunning = true;
    for (const e of this.aliveEnemies()) {
      if (this.phase !== 'vehicle' && this.phase !== 'tiga') break;
      if (this.pendingTransform) break;
      // 回合开始：敌人身上的炙蚀也结算一次（每次敌方回合每敌仅一次，多动敌人不重复）。
      this.tickPoison(e);
      if (this.checkEnd()) break;
      if (e.alive === false) continue;
      const frozen = (e.statuses.freeze || 0) > 0;
      if (frozen) {
        e.statuses.freeze -= 1;
        if (e.statuses.freeze <= 0) delete e.statuses.freeze;
        this.logMsg(`${e.name} 被冻结：本回合行动次数 -1`);
      }
      if (e.statuses.petrify) {
        e.statuses.petrify -= 1;
        if (e.statuses.petrify <= 0) delete e.statuses.petrify;
        this.fx.push({ kind: 'skip', target: e.uid, status: 'petrify' });
        this.logMsg(`${e.name} 被石化，无法行动`);
        continue;
      }
      if (e.statuses.paralyze) {
        e.statuses.paralyze -= 1;
        if (e.statuses.paralyze <= 0) delete e.statuses.paralyze;
        this.fx.push({ kind: 'skip', target: e.uid, status: 'paralyze' });
        this.logMsg(`${e.name} 被麻痹，无法行动`);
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
      }
      const plans = e.plans && e.plans.length ? e.plans : [e.move];
      const planned = plans.filter(Boolean).length;
      let actionLimit = planned;
      // 冻结：每回合行动次数 -1，最低保留 1 次行动
      if (frozen) actionLimit = Math.max(1, actionLimit - 1);
      // 眩晕：只有一次行动机会的敌人直接跳过整个回合；多动敌人仍保留 1 次行动
      const stunnedSingle = stunned && planned <= 1;
      if (stunnedSingle) actionLimit = 0;
      else if (stunned) actionLimit = Math.min(actionLimit, 1);
      if (stunnedSingle) {
        this.logMsg(`${e.name} 处于眩晕：本回合只有一次行动机会，整个回合跳过`);
      } else if (stunned) {
        this.logMsg(`${e.name} 处于眩晕：本回合只行动 1 次`);
      }
      let acted = 0;
      for (const m of plans) {
        if (!m || this.checkEnd()) break;
        if (acted >= actionLimit) break;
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
    this.enemyPhaseRunning = false;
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
      let target = this.actor;
      // 同战：倒戈的敌人把攻击打向同伴
      if (e.statuses.ally) {
        const others = this.aliveEnemies().filter((x) => x !== e);
        if (others.length) target = this.rng.pick(others);
      }
      // 燕子号·空中翻筋斗：下一次敌方攻击整次判定闪避（多段攻击也只判定一次）。
      let dodgedAttack = false;
      // 流星技术：窗口期间对敌方攻击（m.damage 的整次动作）100% 成功闪避，不掷随机数。
      // 口径：只回避攻击伤害部分；同一招式附带的 debuff / 削减 / 自增益等非攻击效果仍按原逻辑结算。
      if (this.meteorActive && target === this.actor) {
        dodgedAttack = true;
        this.fx.push({ kind: 'assist', id: 'meteor_technology', name: '流星技术', text: '回避' });
        this.logMsg(`「流星技术」：${target.name} 完全回避了「${m.name}」`);
        this.onDodgeSuccess(target, m, 'meteor_technology');
      }
      // 伊藤顺吉·瞬间移动达人：每个阶段首次受到攻击时 50% 闪避
      if (
        !dodgedAttack &&
        target === this.actor &&
        this.run.hasBond('ito_junkichi') &&
        this.phaseFirst('junkichi_attack_dodge')
      ) {
        if (this.rng.next() < 0.5) {
          dodgedAttack = true;
          this.fx.push({ kind: 'assist', id: 'ito_junkichi', name: '瞬间移动达人', text: '闪避' });
          this.logMsg(`「瞬间移动达人」：${target.name} 闪避了「${m.name}」`);
          this.onDodgeSuccess(target, m, 'ito_junkichi');
        } else {
          this.logMsg(`「瞬间移动达人」：${target.name} 未能闪避「${m.name}」`);
        }
      }
      if (!dodgedAttack && target === this.v && this.nextEnemyDodgeChances.length) {
        const chance = this.nextEnemyDodgeChances.shift();
        if (this.rng.next() * 100 < chance) {
          dodgedAttack = true;
          this.fx.push({ kind: 'assist', id: 'zat_patrol', name: '空中翻筋斗', text: '闪避' });
          this.logMsg(`${this.v.name} 闪避了「${m.name}」`);
          this.onDodgeSuccess(target, m, 'zat_patrol');
        } else {
          this.logMsg(`${this.v.name} 未能闪避「${m.name}」`);
        }
      }
      // 千树怜·西条凪（普通）：当前 actor 耐久低于 50% 时，整次敌方攻击额外 10% 闪避（既有一次性闪避先结算）。
      if (
        !dodgedAttack &&
        target === this.actor &&
        target.maxHp > 0 &&
        target.hp * 100 < target.maxHp * 50 &&
        this.run.hasBond('chigusa_nagi') &&
        this.rng.next() < 0.1
      ) {
        dodgedAttack = true;
        this.fx.push({ kind: 'assist', id: 'chigusa_nagi', name: '强迫回避', text: '闪避' });
        this.logMsg(`「强迫回避」：${target.name} 闪避了「${m.name}」`);
        this.onDodgeSuccess(target, m, 'chigusa_nagi');
      }
      if (!dodgedAttack) {
      // 伊初光弘·只会说些冠冕堂皇的话（进阶）：整次多段攻击判定一次，40% 得 5 护盾
      if (
        (m.times || 1) > 1 &&
        target === this.actor &&
        this.run.hasBond('ide') &&
        this.hasAbility('ide') &&
        this.rng.next() * 100 < 40
      ) {
        this.gainBlock(target, 5);
        this.fx.push({ kind: 'assist', name: '只会说些冠冕堂皇的话', text: '护盾 +5' });
        this.logMsg('「只会说些冠冕堂皇的话」：护盾 +5');
      }
      const multiMiss = (m.times || 1) > 1 ? this.enemyMultiHitMiss(e) : 0;
      const missMode = this.cfg.enemySpeed?.multiHitMissMode || 'all';
      for (let i = 0; i < (m.times || 1); i++) {
        if (!target.alive) break;
        // 负速度评级的怪兽：连击每段可能落空（-5 = 每段 55% miss）
        if (multiMiss > 0 && (missMode === 'all' || i > 0) && this.rng.next() < multiMiss) {
          this.fx.push({ kind: 'miss', target: target.uid, source: e.uid, hit: i + 1, chance: 1 - multiMiss });
          this.logMsg(`${e.name}的连击落空（第 ${i + 1} 段，命中率 ${Math.round((1 - multiMiss) * 100)}%）`);
          continue;
        }
        const dtype = this.enemyMoveType(m);
        const typeBonus = dtype === 'light' ? (e.statuses.energy || 0) : dtype === 'firepower' ? (e.statuses.firepower || 0) : 0;
        const typePenalty = dtype === 'light' ? (e.statuses.power_drain || 0) : dtype === 'firepower' ? (e.statuses.out_of_ammo || 0) : 0;
        let d = m.damage + (e.statuses.strength || 0) - (e.statuses.weakness || 0) + typeBonus - typePenalty + (e.tagAtk || 0);
        // 奥特兄弟必杀光线：对手是奥特六兄弟之一时追加伤害
        if (m.bonusVsUltraBrothers && this.isUltraBrotherSide(target)) d += m.bonusVsUltraBrothers;
        if (e.statuses.weak) d = Math.floor(d * 0.75);
        if (target.statuses.vulnerable) d = Math.floor(d * 1.5);
        const crit = this.rng.next() * 100 < this.enemyCritChance(e);
        if (crit) d *= 2;
        this.dealDamage(target, Math.max(1, d), {
          attack: true,
          attacker: e,
          type: dtype,
          crit,
          singleHit: (m.times || 1) === 1,
          multiHit: (m.times || 1) > 1,
        });
      }
      }
    }
    if (m.block) this.gainBlock(e, m.block);
    if (m.heal) this.heal(e, m.heal);
    const buffs = [];
    if (m.status) buffs.push({ status: m.status, amount: m.amount });
    if (Array.isArray(m.statuses)) buffs.push(...m.statuses);
    if (buffs.length) {
      const moveSelf = m.intent === 'buff' || m.target === 'self';
      for (const s of buffs) {
        if (!s || !s.status) continue;
        // 单个 status 条目可声明 target: 'opponent' | 'self'；未声明时沿用 move 级 self 判定（旧数据兼容）。
        // 例如自身带 firepower 的火焰招式可同时含一条给对手的炙蚀：各自按 target 归类，不再被 move 级 target:self 一刀切。
        const entrySelf = s.target === 'self' ? true : s.target === 'opponent' ? false : moveSelf;
        // 招式带 chance 时按几率生效（例如石化的 35%）；只对实际施加给对手的条目掷骰。
        if (!entrySelf && m.chance != null && this.rng.next() * 100 >= m.chance) {
          this.fx.push({ kind: 'resist', target: this.actor.uid, status: s.status });
          continue;
        }
        this.addStatus(entrySelf ? e : this.actor, s.status, s.amount, entrySelf ? { fresh: true } : {});
      }
    }
    // 资源削减：机体阶段扣燃油，奥特曼阶段扣持续回合（例如女王触手的 50%）
    if (m.drain) {
      const chance = m.drain.chance != null ? m.drain.chance : 100;
      if (this.rng.next() * 100 < chance) {
        if (this.phase === 'tiga' && this.tiga) {
          const n = m.drain.turn || 1;
          this.tiga.turnsLeft = Math.max(0, this.tiga.turnsLeft - n);
          this.fx.push({ kind: 'drain', target: this.tiga.uid, text: `持续回合 -${n}` });
          this.logMsg(`「${m.name}」：${this.run.tigaName}的持续回合 -${n}（剩余 ${this.tiga.turnsLeft}）`);
        } else if (this.phase === 'vehicle') {
          const n = m.drain.fuel || 1;
          const beforeFuel = this.fuel;
          this.fuel = Math.max(0, this.fuel - n);
          if (beforeFuel > 0 && this.fuel === 0) this.onFuelExhausted();
          this.fx.push({ kind: 'drain', target: this.v.uid, text: `燃料 -${n}` });
          this.logMsg(`「${m.name}」：燃料 -${n}（剩余 ${this.fuel}）`);
        }
      }
    }
  }

  // 「奥特兄弟必杀光线」：对手是奥特六兄弟之一时追加伤害。
  // 机体和奥特曼阶段都按人间体的奥特曼身份判定（诸星团 / 乡秀树 / 北斗 / 东光太郎 / 迫水 / 早田）。
  isUltraBrotherSide(target) {
    if (target !== this.v && target !== this.tiga) return false;
    return ULTRA_BROTHERS.has(this.run.tigaName);
  }

  // 敌方招式的伤害形式：物理 / 光线 / 火力（可用 damageType 显式指定，否则按招式名判断）
  enemyMoveType(m) {    if (!m) return 'physical';
    if (m.damageType) return m.damageType;
    const n = m.name || '';
    if (/火|熔岩|导弹|炮|爆|榴弹|火焰|燃烧|飞弹|炸弹/.test(n)) return 'firepower';
    if (/光线|光束|射线|光弹|激光|电磁|电击|冷冻|冰冻|声波|冲击波|能量弹/.test(n)) return 'light';
    return 'physical';
  }

  enemyAttackPreview(e, m = e.move) {
    if (!m || !m.damage) return 0;
    const dtype = this.enemyMoveType(m);
    const typeBonus = dtype === 'light' ? (e.statuses.energy || 0) : dtype === 'firepower' ? (e.statuses.firepower || 0) : 0;
    const typePenalty = dtype === 'light' ? (e.statuses.power_drain || 0) : dtype === 'firepower' ? (e.statuses.out_of_ammo || 0) : 0;
    let d = m.damage + (e.statuses.strength || 0) - (e.statuses.weakness || 0) + typeBonus - typePenalty + (e.tagAtk || 0);
    if (e.statuses.weak) d = Math.floor(d * 0.75);
    if (this.actor.statuses.vulnerable) d = Math.floor(d * 1.5);
    if (this.actor.statuses.freeze) d = Math.floor(d * 1.25);
    return Math.max(1, d);
  }

  moveText(e, m) {
    if (!m) return '';
    const parts = [];
    if (m.damage) {
      const dmg = this.enemyAttackPreview(e, m);
      const dtype = this.enemyMoveType(m);
      const typeName = dtype === 'light' ? '光线' : dtype === 'firepower' ? '火力' : '物理';
      parts.push((m.times > 1 ? `攻击 ${dmg}×${m.times}` : `攻击 ${dmg}`) + ` · ${typeName}`);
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
    if (m.bonusVsUltraBrothers) parts.push(`对奥特六兄弟 +${m.bonusVsUltraBrothers}`);
    if (m.drain) parts.push(`${m.drain.chance != null ? m.drain.chance + '% ' : ''}燃料/持续回合 -${m.drain.fuel || 1}`);
    return parts.join(' · ') || INTENT_LABEL[m.intent] || m.name;
  }

  // 默认只预告「这一次」行动：多动敌人（加坦杰厄 / 迪莫杰厄等）的后续行动不显示，
  // 要靠「富士明子·通讯中枢」的 fullIntentText 才看得到。
  intentText(e) {
    const plans = e.plans && e.plans.length ? e.plans : [e.move];
    const first = plans.filter(Boolean)[0];
    return first ? this.moveText(e, first) : '……';
  }

  // 明子羁绊：本回合全部行动
  fullIntentText(e) {
    const plans = e.plans && e.plans.length ? e.plans : [e.move];
    return plans.filter(Boolean).map((m) => this.moveText(e, m)).join(' + ') || '……';
  }

  // ---------- 流星技术（日比野未来 / 迫水真吾） ----------

  // 通用“每回合首次”标记：同 key 每回合只返回一次 true。beginPlayerTurn 会清空（与既有每回合标记同口径）。
  oncePerTurn(key) {
    if (!this.oncePerTurnKeys) this.oncePerTurnKeys = new Set();
    if (this.oncePerTurnKeys.has(key)) return false;
    this.oncePerTurnKeys.add(key);
    return true;
  }

  // 通用“成功闪避”事件钩子：后续每回合首次成功闪避后抽牌等羁绊可在这里统一接入。
  onDodgeSuccess(target, move, source = '') {
    this.dodgeSuccessThisTurn = (this.dodgeSuccessThisTurn || 0) + 1;
    this.dodgeSuccessTotal = (this.dodgeSuccessTotal || 0) + 1;
    this.lastDodgeSource = source;
    // 风间真理奈·相信风（进阶）：每回合首次成功闪避敌人攻击后，抽 1 张牌。
    if (
      (target === this.v || target === this.tiga) &&
      this.run.hasBond('mirai_marina') &&
      this.hasAbility('mirai_marina') &&
      this.oncePerTurn('mirai_marina_dodge')
    ) {
      this.fx.push({ kind: 'bond', name: '相信风', text: '抽 1 张牌' });
      this.logMsg('「相信风」：本回合首次成功闪避敌人攻击，抽 1 张牌');
      this.drawCards(1);
    }
    // 风吹圭介·这片光，我也想守住（进阶）：每次成功回避敌方攻击都可掷 30%，成功才占用
    // 本回合名额（首次失败不封死后续）。成功后本回合其余回避不再掷骰。
    if (
      target === this.actor &&
      this.run.hasBond('musashi_kazeki') &&
      this.hasAbility('musashi_kazeki') &&
      !(this.oncePerTurnKeys && this.oncePerTurnKeys.has('musashi_kazeki_light')) &&
      this.rng.next() * 100 < 30
    ) {
      if (!this.oncePerTurnKeys) this.oncePerTurnKeys = new Set();
      this.oncePerTurnKeys.add('musashi_kazeki_light');
      this.addStatus(target, 'light', 1);
      this.fx.push({ kind: 'bond', name: '这片光，我也想守住', text: '光明 1 回合' });
      this.logMsg('「这片光，我也想守住」：成功回避敌方攻击，获得 1 回合光明');
    }
  }

  meteorUnlockCardIds() {
    const out = new Set();
    for (const c of this.db.cards.values()) {
      if ((c.effects || []).some((e) => e.type === 'meteor_unlock')) out.add(c.id);
    }
    return out;
  }

  // 二次解禁已把上限加到 2 且解禁已用过一次时，把消耗 / 弃牌堆里的解禁牌取回手牌。
  // 二次解禁先打（还没用过解禁）时不从牌堆抓牌；等第一次窗口结束后由 endMeteorWindow 取回。
  restoreMeteorUnlockForExtraUse() {
    if (!this.mech?.meteor) return false;
    if (this.meteorUnlockUsed <= 0 || this.meteorUnlockUsed >= this.meteorUnlockLimit) return false;
    const ids = this.meteorUnlockCardIds();
    if (!ids.size) return false;
    const inHand = this.piles.hand.find((c) => ids.has(c.id));
    if (inHand) {
      this.cardsUsedOncePerBattle?.delete(inHand.id);
      return true;
    }
    for (const zone of ['exhaust', 'discard']) {
      const pile = this.piles[zone] || [];
      const idx = pile.findIndex((c) => ids.has(c.id));
      if (idx < 0) continue;
      const [inst] = pile.splice(idx, 1);
      this.piles.hand.push(inst);
      this.cardsUsedOncePerBattle?.delete(inst.id);
      this.logMsg('「流星技术二次解禁」：流星技术解禁返回手牌');
      return true;
    }
    return false;
  }

  // 下回合开始：进入流星技术窗口。把 meteor.replace 的普通特殊卡原地换成 meteor.cards，
  // 并记录每个被换的实例以便到期恢复；replace 为空 / 没有可替换的原卡时不凭空生成专属卡。
  // 多张原卡按“手牌 → 抽牌堆 → 弃牌堆 → 消耗堆”的顺序轮流对应 cards；
  // cards 比原卡实例多出的条目作为临时卡追加到抽牌堆。
  startMeteorWindow() {
    this.meteorPending = false;
    if (!this.mech?.meteor) return false;
    this.meteorActive = true;
    this.meteorSwapped = [];
    const cfg = this.mech.meteor;
    const replaceIds = new Set((cfg.replace || []).filter((id) => typeof id === 'string' && id));
    const cardIds = (cfg.cards || []).filter((id) => this.db.cards.has(id));
    if (replaceIds.size && cardIds.length) {
      const originals = [];
      for (const inst of this.piles.hand || []) if (replaceIds.has(inst.id)) originals.push(inst);
      for (const zone of ['draw', 'discard', 'exhaust']) {
        for (const inst of this.piles[zone] || []) if (replaceIds.has(inst.id)) originals.push(inst);
      }
      if (originals.length) {
        originals.forEach((inst, i) => {
          this.meteorSwapped.push({ inst, originalId: inst.id });
          inst.id = cardIds[i % cardIds.length];
        });
        for (let i = originals.length; i < cardIds.length; i++) {
          this.piles.draw.push({
            uid: `mt${++this.cardUid}`,
            id: cardIds[i],
            mode: 'vehicle',
            temp: true,
            meteorTemp: true,
          });
        }
      }
    }
    // 同一窗口固定生成一张「幻影飞行」：只建一个实例（temp，不进牌组 / 存档），
    // 手牌被重建（transform / 换形态）时由 ensureMeteorPhantom 把同一实例放回。
    this.meteorPhantom = null;
    this.meteorPhantomSpent = false;
    if (this.db.cards.has('phantom_flight')) {
      const def = this.db.cards.get('phantom_flight');
      const inst = {
        uid: `mf${++this.cardUid}`,
        id: 'phantom_flight',
        mode: def.mode || 'vehicle',
        temp: true,
        meteorTemp: true,
        meteorPhantom: true,
      };
      this.meteorPhantom = inst;
      this.piles.hand.push(inst);
    }
    this.fx.push({ kind: 'assist', id: 'meteor_technology', name: '流星技术', text: '启动 · 持续 1 回合' });
    this.logMsg('「流星技术」：进入流星技术状态（持续 1 回合）');
    return true;
  }

  // 只把本窗口同一个幻影飞行实例放回手牌；已打出（spent）或窗口未生效时不再生成。
  ensureMeteorPhantom() {
    if (!this.meteorActive || !this.meteorPhantom || this.meteorPhantomSpent) return false;
    if (this.piles.hand.includes(this.meteorPhantom)) return false;
    this.piles.hand.push(this.meteorPhantom);
    return true;
  }

  // 奥特曼形态重建手牌会清空机体手牌：先把窗口内被换 id 的原卡实例挪到机体弃牌堆，确保不丢失。
  preserveMeteorSwappedInHand() {
    if (!this.meteorActive || !(this.meteorSwapped || []).length) return false;
    const hand = this.piles.hand || [];
    let moved = false;
    for (const rec of this.meteorSwapped) {
      const inst = rec?.inst;
      if (!inst) continue;
      const i = hand.indexOf(inst);
      if (i < 0) continue;
      hand.splice(i, 1);
      this.piles.discard.push(inst);
      moved = true;
    }
    return moved;
  }

  // 结束流星技术窗口：移除全部临时幻影飞行 / 追加的流星卡，原地恢复被换 id 的原卡实例。
  endMeteorWindow({ battleOver = false } = {}) {
    const hadWindow = this.meteorActive || (this.meteorSwapped || []).length > 0 || !!this.meteorPhantom;
    this.meteorActive = false;
    if (!hadWindow) {
      if (battleOver) this.meteorPending = false;
      return false;
    }
    // 1) 移除临时卡（幻影飞行 + cards 超出原卡数量的追加卡）；被换 id 的原卡实例不标 meteorTemp，保留。
    for (const zone of ['hand', 'draw', 'discard', 'exhaust']) {
      const pile = this.piles[zone];
      if (!Array.isArray(pile)) continue;
      for (let i = pile.length - 1; i >= 0; i--) if (pile[i].meteorTemp) pile.splice(i, 1);
    }
    // 2) 恢复原 id（同一个对象，不复制）。
    const swapped = this.meteorSwapped || [];
    for (const rec of swapped) {
      if (rec?.inst) rec.inst.id = rec.originalId;
    }
    // 3) 临时流星卡若带 exhaust / power，原卡会被带进消耗堆；原卡本不该在那里时放回弃牌堆，避免原卡丢失。
    for (const rec of swapped) {
      const inst = rec?.inst;
      if (!inst) continue;
      const ex = this.piles.exhaust || [];
      const idx = ex.indexOf(inst);
      if (idx < 0) continue;
      const def = this.db.cards.get(rec.originalId);
      if (!(def?.exhaust || def?.type === 'power')) {
        ex.splice(idx, 1);
        this.piles.discard.push(inst);
      }
    }
    this.meteorSwapped = [];
    this.meteorPhantom = null;
    this.meteorPhantomSpent = false;
    this.logMsg('「流星技术」：状态结束，流星技术专属卡已恢复为原特殊卡');
    if (battleOver) this.meteorPending = false;
    else this.restoreMeteorUnlockForExtraUse();
    return true;
  }

  // ---------- 日比野未来 / 迫水真吾羁绊与 GUYS 协战 ----------

  // 通用“每场战斗首次”标记（start() 时清空）。只在该场战斗内生效。
  oncePerBattle(key) {
    if (!this.oncePerBattleKeys) this.oncePerBattleKeys = new Set();
    if (this.oncePerBattleKeys.has(key)) return false;
    this.oncePerBattleKeys.add(key);
    return true;
  }

  // 特殊卡口径：当前机体的 mech.special 列表（含流星技术专属卡、解禁 / 二次解禁；不含 phantom_flight / final_meteor）。
  isSpecialCard(view = this.playingView) {
    return !!(view && (this.mech?.special || []).includes(view.id));
  }

  // 藤泽麻美·新流星技术（普通）：本场首次使用特殊卡时 -1 费；不可减费牌（unreducible）永远不参与、也不消耗这次机会。
  fujisawaDiscountEligible(view) {
    if (!view || view.unreducible || !this.isSpecialCard(view)) return false;
    if (!this.run.hasBond('sakomizu_fujisawa')) return false;
    if (!this.oncePerBattleKeys) this.oncePerBattleKeys = new Set();
    return !this.oncePerBattleKeys.has('sakomizu_fujisawa_discount');
  }

  // 战斗开始时的羁绊（必须在 beginPlayerTurn 之后授予，避免被回合开始的护盾清零）。
  applyMiraiShingoStartBonds() {
    const v = this.v;
    const has = (id) => this.run.hasBond(id);
    // 凤源·诸星团·赛文已经不在了（普通）：战斗开始时，获得 2 层锐视。
    if (has('ohtori_moroboshi')) {
      this.addStatus(v, 'keen_sight', 2);
      this.fx.push({ kind: 'bond', name: '赛文已经不在了', text: '锐视 +2' });
      this.logMsg('「赛文已经不在了」：战斗开始，获得 2 层锐视');
    }
    // 凤源·阿斯特拉·幸免于难的弟弟（普通）：战斗开始时，获得 1 层护盾强化。
    // 先于开局护盾结算，让后续 gainBlock 正确享受已有的护盾强化。
    if (has('ohtori_astra')) {
      this.addStatus(v, 'dexterity', 1);
      this.fx.push({ kind: 'bond', name: '幸免于难的弟弟', text: '护盾强化 +1' });
      this.logMsg('「幸免于难的弟弟」：战斗开始，获得 1 层护盾强化');
    }
    // 迫水真吾·日比野未来·GUYS Sally Go（进阶）：每场战斗开始时，获得 3 点护盾。
    if (
      has('sakomizu_mirai') &&
      this.hasAbility('sakomizu_mirai') &&
      this.oncePerBattle('sakomizu_mirai_start')
    ) {
      this.gainBlock(v, 3);
      this.fx.push({ kind: 'bond', name: 'GUYS Sally Go', text: '护盾 +3' });
      this.logMsg('「GUYS Sally Go」：战斗开始，获得 3 点护盾');
    }
    // 凤源·梅田通·保护妹妹的男子汉（普通）：战斗开始时，获得 3 点护盾。
    if (has('ohtori_tooru')) {
      this.gainBlock(v, 3);
      this.fx.push({ kind: 'bond', name: '保护妹妹的男子汉', text: '护盾 +3' });
      this.logMsg('「保护妹妹的男子汉」：战斗开始，获得 3 点护盾');
    }
  }

  // 每回合开始的羁绊（在 applyTurnStartPassives 末尾调用）。
  applyMiraiShingoBattleTurnStartBonds(actor) {
    if (!actor) return;
    // 天谷木之美·四分钟的战斗（进阶）：第 4 个玩家回合开始获得 1 层能源，每场最多一次。
    // 采用跨变身单调的 playerTurns（与“每回合首次”键、战斗前 N 回合类词条同口径）。
    if (
      this.playerTurns === 4 &&
      this.run.hasBond('mirai_midori') &&
      this.hasAbility('mirai_midori') &&
      this.oncePerBattle('mirai_midori_round4')
    ) {
      this.addStatus(actor, 'energy', 1);
      this.fx.push({ kind: 'bond', name: '四分钟的战斗', text: '能源 +1' });
      this.logMsg('「四分钟的战斗」：战斗第 4 个玩家回合开始，获得 1 层能源');
    }
  }

  // 进入奥特曼阶段时的羁绊（transform() 末尾、beginPlayerTurn(true) 之后调用）。
  applyMiraiShingoTransformBonds() {
    // 相原龙·不要让梦比优斯离开地球（进阶）：每场战斗首次进入奥特曼阶段时，获得 5 点护盾。
    if (
      this.run.hasBond('mirai_ryu') &&
      this.hasAbility('mirai_ryu') &&
      this.actor &&
      this.actor.hp > 0 &&
      this.oncePerBattle('mirai_ryu_transform')
    ) {
      this.gainBlock(this.actor, 5);
      this.fx.push({ kind: 'bond', name: '不要让梦比优斯离开地球', text: '护盾 +5' });
      this.logMsg('「不要让梦比优斯离开地球」：本场首次进入奥特曼阶段，获得 5 点护盾');
    }
  }

  // 大空大地 / XIO 羁绊的“进入奥特曼阶段”钩子（仅在 transform() 末尾调用；switchForm / 装甲切换不走这里）。
  applyXioTransformBonds() {
    if (this.phase !== 'tiga' || !this.tiga) return;
    const x = this.db.config.x;
    const isXUltra = !!(x && this.run.ultra && (this.run.ultra === x || this.run.ultra.name === x.name));
    // 格尔曼博士·来了我们的奥特曼（进阶）：每场战斗首次进入艾克斯奥特曼阶段时，获得 2 层炮火。
    if (
      isXUltra &&
      this.run.hasBond('xio_guruman') &&
      this.hasAbility('xio_guruman') &&
      this.oncePerBattle('xio_guruman_x_transform')
    ) {
      this.addStatus(this.tiga, 'firepower', 2);
      this.fx.push({ kind: 'bond', name: '来了我们的奥特曼', text: '炮火 +2' });
      this.logMsg('「来了我们的奥特曼」：本场首次进入艾克斯奥特曼阶段，获得 2 层炮火');
    }
    // 高田琉依·装有与大家合照的相框（进阶）：进入奥特曼阶段时，获得 1 层护盾强化和 5 层锐视（没有首次限定）。
    if (this.run.hasBond('xio_rui') && this.hasAbility('xio_rui')) {
      this.addStatus(this.tiga, 'dexterity', 1);
      this.addStatus(this.tiga, 'keen_sight', 5);
      this.fx.push({ kind: 'bond', name: '装有与大家合照的相框', text: '护盾强化 +1 · 锐视 +5' });
      this.logMsg('「装有与大家合照的相框」：进入奥特曼阶段，获得 1 层护盾强化和 5 层锐视');
    }
  }

  // 使用卡牌、效果结算后的羁绊触发（playCard 内 applyEffects 之后调用）。
  applyMiraiShingoCardUseBonds(view, category) {
    if (!view) return;
    const actor = this.actor;
    if (!actor) return;
    const has = (id) => this.run.hasBond(id);
    const adv = (id) => this.hasAbility(id);

    // 斑鸠乔治·AMIGO（进阶）：每回合首次使用防御卡后，获得 1 层锐视。
    if (has('mirai_george') && adv('mirai_george') && category === 'defense' && this.oncePerTurn('mirai_george_defense')) {
      this.addStatus(actor, 'keen_sight', 1);
      this.fx.push({ kind: 'bond', name: 'AMIGO', text: '锐视 +1' });
      this.logMsg('「AMIGO」：本回合首次使用防御卡后，获得 1 层锐视');
    }
    // 久赖哲平·这个火焰标志，是我们的约定（进阶）：每回合首次使用技能卡后，获得 3 点护盾。
    if (has('mirai_teppei') && adv('mirai_teppei') && view.type === 'skill' && this.oncePerTurn('mirai_teppei_skill')) {
      this.gainBlock(actor, 3);
      this.fx.push({ kind: 'bond', name: '这个火焰标志，是我们的约定', text: '护盾 +3' });
      this.logMsg('「这个火焰标志，是我们的约定」：本回合首次使用技能卡后，获得 3 点护盾');
    }
    // 迫水真吾·好好看看人类（普通）：每回合首次使用防御卡后，获得 1 层力量。
    if (has('mirai_sakomizu') && category === 'defense' && this.oncePerTurn('mirai_sakomizu_defense')) {
      this.addStatus(actor, 'strength', 1);
      this.fx.push({ kind: 'bond', name: '好好看看人类', text: '力量 +1' });
      this.logMsg('「好好看看人类」：本回合首次使用防御卡后，获得 1 层力量');
    }
    // 日比野未来·坚信我们的力量与未来（普通）：每回合首次使用防御卡后，获得 1 层锐视。
    if (has('sakomizu_mirai') && category === 'defense' && this.oncePerTurn('sakomizu_mirai_defense')) {
      this.addStatus(actor, 'keen_sight', 1);
      this.fx.push({ kind: 'bond', name: '坚信我们的力量与未来', text: '锐视 +1' });
      this.logMsg('「坚信我们的力量与未来」：本回合首次使用防御卡后，获得 1 层锐视');
    }
    // 鸟山重吉&丸辅佐官秘书·代述的总监之意（进阶）：每场战斗首次使用技能卡后，获得 1 层锐视。
    if (
      has('sakomizu_toriyama') &&
      adv('sakomizu_toriyama') &&
      view.type === 'skill' &&
      this.oncePerBattle('sakomizu_toriyama_skill')
    ) {
      this.addStatus(actor, 'keen_sight', 1);
      this.fx.push({ kind: 'bond', name: '代述的总监之意', text: '锐视 +1' });
      this.logMsg('「代述的总监之意」：本场首次使用技能卡后，获得 1 层锐视');
    }
    // 美崎雪·我感到非常自豪（进阶）：每回合首次使用特殊卡后，获得 1 层能源。
    if (
      has('sakomizu_misaki') &&
      adv('sakomizu_misaki') &&
      this.isSpecialCard(view) &&
      this.oncePerTurn('sakomizu_misaki_special')
    ) {
      this.addStatus(actor, 'energy', 1);
      this.fx.push({ kind: 'bond', name: '我感到非常自豪', text: '能源 +1' });
      this.logMsg('「我感到非常自豪」：本回合首次使用特殊卡后，获得 1 层能源');
    }
    // 竹中最高议长·被托付的解禁卡（进阶）：每场战斗首次使用 3 费及以上特殊卡后，返还 1 点能量。
    if (
      has('sakomizu_takenaka') &&
      adv('sakomizu_takenaka') &&
      this.isSpecialCard(view) &&
      (view.cost || 0) >= 3 &&
      this.oncePerBattle('sakomizu_takenaka_special')
    ) {
      // 用户原文是「返还 1 点能量」= 可直接出牌的 energy 资源；不是 +1 层「能源」状态。
      // 走既有「击败怪兽的承诺 / 有营养的食物」同款 actor.energy += 1 写法，不经过 addStatus，
      // 因此不会被「一起去吧」（只响应获得能源状态）额外 +1。energy 资源无上限，天然 +1。
      actor.energy += 1;
      this.fx.push({ kind: 'bond', name: '被托付的解禁卡', text: '能量 +1' });
      this.logMsg('「被托付的解禁卡」：本场首次使用 3 费及以上特殊卡后，返还 1 点能量');
    }
    // 山口百子·梦见你来救我（普通）：每回合首次使用防御卡后，获得 1 层锐视。
    if (has('ohtori_momoko') && category === 'defense' && this.oncePerTurn('ohtori_momoko_defense')) {
      this.addStatus(actor, 'keen_sight', 1);
      this.fx.push({ kind: 'bond', name: '梦见你来救我', text: '锐视 +1' });
      this.logMsg('「梦见你来救我」：本回合首次使用防御卡后，获得 1 层锐视');
    }
    // 格尔曼博士·卡片研制（普通）：每回合首次使用技能卡后，获得 1 层能源。
    if (has('xio_guruman') && view.type === 'skill' && this.oncePerTurn('xio_guruman_skill')) {
      this.addStatus(actor, 'energy', 1);
      this.fx.push({ kind: 'bond', name: '卡片研制', text: '能源 +1' });
      this.logMsg('「卡片研制」：本回合首次使用技能卡后，获得 1 层能源');
    }
  }

  // 春野武藏：使用卡牌、效果结算后的羁绊（风吹① / 土井原① / 土井原②）。
  // 由 playCard 在 applyEffects / resolveFollowup 之后调用，此时 check.cost 仍是本张牌实际支付的费用。
  applyMusashiCardUseBonds(view, category, check) {
    const actor = this.actor;
    if (!actor) return;
    // 风吹圭介·冷风吹向春光（普通）：每回合首次使用攻击卡后（不论是否命中），
    // 等概率获得 2 层力量 / 能源 / 炮火之一。首次机会先占位，必定发一种增益；效果在本卡结算后生效。
    if (
      this.run.hasBond('musashi_kazeki') &&
      category === 'attack' &&
      this.oncePerTurn('musashi_kazeki_first_attack')
    ) {
      const key = this.rng.pick(['strength', 'energy', 'firepower']);
      this.addStatus(actor, key, 2);
      const label = this.cfg.statuses?.[key]?.name || key;
      this.fx.push({ kind: 'bond', name: '冷风吹向春光', text: `${label} +2` });
      this.logMsg(`「冷风吹向春光」：本回合首次使用攻击卡后，${label} +2`);
    }
    // 土井原勉·我不是饭桶（普通）：每回合首次使用任意卡牌后，40% 概率抽 1 张牌。
    // 首次机会先占位再掷骰：首次失败后本回合后续卡牌不再试。
    if (
      this.run.hasBond('musashi_doihara') &&
      this.oncePerTurn('musashi_doihara_first_card') &&
      this.rng.next() * 100 < 40
    ) {
      this.drawCards(1);
      this.fx.push({ kind: 'bond', name: '我不是饭桶', text: '抽 1 张牌' });
      this.logMsg('「我不是饭桶」：本回合首次使用卡牌，抽 1 张牌');
    }
    // 土井原勉·只要肯去相信，梦想就会实现（进阶）：每回合首次使用实际支付恰好 3 能量
    // 的卡牌后，25% 概率返还 1 点行动能量（不是 status 'energy'）。
    // 先用 check.cost 过滤，再占首次：2 / 4 费不消耗机会；第一张 3 费牌失败后本回合不再试。
    if (
      this.run.hasBond('musashi_doihara') &&
      this.hasAbility('musashi_doihara') &&
      check?.cost === 3 &&
      this.oncePerTurn('musashi_doihara_cost3') &&
      this.rng.next() * 100 < 25
    ) {
      actor.energy += 1;
      this.fx.push({ kind: 'bond', name: '只要肯去相信，梦想就会实现', text: '行动能量 +1' });
      this.logMsg('「只要肯去相信，梦想就会实现」：消耗 3 能量的卡后，返还 1 点行动能量');
    }
  }

  // 春野武藏·藤原树理：`addStatus(enemy,'ally',n)` 真正写入成功后的尾部钩子。
  // ① 每回合首次成功施加同战后，对全体存活敌人（含目标）每名独立随机 2 层四选一不良。
  // ② 进阶：每次成功施加同战后，对除目标外的所有存活敌人每名独立随机 1 层四选一不良。
  // 调用前已由 addStatus 尾部确认 key==='ally'、amount>0、目标为敌方存活单位且非敌方阶段。
  onMusashiAllyApplied(target) {
    if (this.musashiAllyProcDepth) return;
    if (!this.run.hasBond('musashi_fujiwara')) return;
    this.musashiAllyProcDepth = true;
    try {
      // ① 被希望动摇的裁决者（普通）：每回合首次成功施加同战；成功点才占一次机会。
      if (this.oncePerTurn('musashi_fujiwara_ally_first')) {
        for (const e of [...this.aliveEnemies()]) {
          if (!e.alive) continue;
          const key = this.rng.pick(MUSASHI_DEBUFF_POOL);
          this.addStatus(e, key, 2);
        }
        this.fx.push({ kind: 'bond', name: '被希望动摇的裁决者', text: '全体敌人随机不良 +2' });
        this.logMsg('「被希望动摇的裁决者」：本回合首次成功施加同战，全体敌人各随机获得 2 层不良状态');
      }
      // ② 怎么样？很甜哦（进阶）：每次成功施加同战都触发，除目标外每名存活敌人独立随机 1 层。
      if (this.hasAbility('musashi_fujiwara')) {
        const others = this.aliveEnemies().filter((e) => e !== target);
        for (const e of others) {
          const key = this.rng.pick(MUSASHI_DEBUFF_POOL);
          this.addStatus(e, key, 1);
        }
        if (others.length) {
          this.fx.push({ kind: 'bond', name: '怎么样？很甜哦', text: '其余敌人随机不良 +1' });
          this.logMsg('「怎么样？很甜哦」：除目标外，其余敌人各随机获得 1 层不良状态');
        }
      }
    } finally {
      this.musashiAllyProcDepth = false;
    }
  }

  // 玩家攻击卡本体命中后的羁绊 / 协战（在 dealDamage 末尾调用）。
  // 只统计攻击卡本体段：协战 / 羁绊额外伤害带 assistBonus / bond / extraDamage，不会再次进入。
  applyMiraiShingoHitBonds(target, opts = {}, attacker = null) {
    if (!target || target === this.v || target === this.tiga) return;
    if (!(attacker === this.v || attacker === this.tiga)) return;
    if (!opts.attack || !this.attackCardDamageContext || !this.playingView) return;
    if (opts.assistBonus || opts.bond || opts.counter || opts.extraDamage || opts.stillGoExtra || opts.tacEagleShot || opts.grudgeChain) return;
    const has = (id) => this.run.hasBond(id);
    const adv = (id) => this.hasAbility(id);
    const view = this.playingView;
    const type = opts.type || view.damageType || 'physical';
    const targetAlive = () => target.alive !== false && target.hp > 0;

    // 相原龙·击穿我心中的火焰（普通）：每回合首次攻击命中敌人后，获得 1 层力量。
    if (has('mirai_ryu') && this.oncePerTurn('mirai_ryu_hit')) {
      this.addStatus(attacker, 'strength', 1);
      this.fx.push({ kind: 'bond', name: '击穿我心中的火焰', text: '力量 +1' });
      this.logMsg('「击穿我心中的火焰」：本回合首次攻击命中敌人，获得 1 层力量');
    }
    // 斑鸠乔治·流星射门（普通）：每回合首次使用远程攻击卡命中敌人时，额外造成 3 点伤害。
    // “远程”口径：攻击卡且 damageType 为 light / firepower（物理 = 近战）。
    if (
      has('mirai_george') &&
      (view.damageType === 'light' || view.damageType === 'firepower') &&
      this.oncePerTurn('mirai_george_ranged_hit')
    ) {
      this.fx.push({ kind: 'bond', name: '流星射门', text: '额外伤害 3' });
      this.logMsg(`「流星射门」：本回合首次远程攻击卡「${view.name}」命中，额外造成 3 点伤害`);
      if (targetAlive()) {
        this.dealDamage(target, 3, { attack: true, type, bond: true, extraDamage: true, sources: ['流星射门'] });
      }
    }
    // 久赖哲平·奥特怪兽百科（普通）：每回合首次攻击拥有强化状态的敌人时，额外造成 3 点伤害。
    if (has('mirai_teppei') && this.isBuffed(target) && this.oncePerTurn('mirai_teppei_buffed_hit')) {
      this.fx.push({ kind: 'bond', name: '奥特怪兽百科', text: '额外伤害 3' });
      this.logMsg(`「奥特怪兽百科」：本回合首次攻击拥有强化状态的 ${target.name}，额外造成 3 点伤害`);
      if (targetAlive()) {
        this.dealDamage(target, 3, { attack: true, type, bond: true, extraDamage: true, sources: ['奥特怪兽百科'] });
      }
    }
    // 迫水真吾·梦比优斯是GUYS的一员（进阶）：每回合首次攻击卡命中后，若本回合已用过技能卡，获得 1 层护盾强化。
    if (
      has('mirai_sakomizu') &&
      adv('mirai_sakomizu') &&
      this.usedSkillCardThisTurn &&
      this.oncePerTurn('mirai_sakomizu_ally_hit')
    ) {
      this.addStatus(attacker, 'dexterity', 1);
      this.fx.push({ kind: 'bond', name: '梦比优斯是GUYS的一员', text: '护盾强化 +1' });
      this.logMsg('「梦比优斯是GUYS的一员」：本回合已使用技能卡，攻击卡首次命中后获得 1 层护盾强化');
    }
    // 藤泽麻美·别小看流星技术（进阶）：每回合首次使用特殊卡命中敌人后，额外造成 3 点伤害。
    if (
      has('sakomizu_fujisawa') &&
      adv('sakomizu_fujisawa') &&
      this.isSpecialCard(view) &&
      this.oncePerTurn('sakomizu_fujisawa_special_hit')
    ) {
      this.fx.push({ kind: 'bond', name: '别小看流星技术', text: '额外伤害 3' });
      this.logMsg(`「别小看流星技术」：本回合首次特殊卡「${view.name}」命中，额外造成 3 点伤害`);
      if (targetAlive()) {
        this.dealDamage(target, 3, { attack: true, type, bond: true, extraDamage: true, sources: ['别小看流星技术'] });
      }
    }
    // 十字号·防卫军战斗机群：每回合首次使用攻击卡命中敌人时，追加 3 点火力伤害。
    if (this.assistId() === 'defense_fighter_group' && this.oncePerTurn('defense_fighter_group_hit')) {
      const name = this.assist?.name || '防卫军战斗机群';
      this.fx.push({ kind: 'assist', id: 'defense_fighter_group', name, text: '追加火力 3' });
      this.logMsg(`「${name}」：本回合首次使用攻击卡命中，追加 3 点火力伤害`);
      if (targetAlive()) {
        this.dealDamage(target, 3, { attack: true, type: 'firepower', sources: [name], assistBonus: true });
      }
    }
    // 凤凰巢·新流星技术·次元溶解器：每场战斗首次使用光线攻击命中敌人时，额外造成 8 点光线伤害。
    if (
      this.assistId() === 'meteor_dimension_dissolver' &&
      type === 'light' &&
      this.oncePerBattle('meteor_dimension_dissolver_light_hit')
    ) {
      const name = this.assist?.name || '新流星技术·次元溶解器';
      this.fx.push({ kind: 'assist', id: 'meteor_dimension_dissolver', name, text: '追加光线 8' });
      this.logMsg(`「${name}」：本场首次光线攻击命中，额外造成 8 点光线伤害`);
      if (targetAlive()) {
        this.dealDamage(target, 8, { attack: true, type: 'light', sources: [name], assistBonus: true });
      }
    }
    // 野村猛·俱乐部的同好（普通）：每回合首次使用攻击卡命中敌人后，获得 1 层锐视。
    if (has('ohtori_takeshi') && this.oncePerTurn('ohtori_takeshi_hit')) {
      this.addStatus(attacker, 'keen_sight', 1);
      this.fx.push({ kind: 'bond', name: '俱乐部的同好', text: '锐视 +1' });
      this.logMsg('「俱乐部的同好」：本回合首次使用攻击卡命中敌人，获得 1 层锐视');
    }
    // 野村猛·这已经不是正常的练习了（进阶）：每场战斗首次使用特殊卡命中敌人时，额外造成 5 点羁绊伤害并获得 2 层炮火。
    if (
      has('ohtori_takeshi') &&
      adv('ohtori_takeshi') &&
      this.isSpecialCard(view) &&
      this.oncePerBattle('ohtori_takeshi_special_hit')
    ) {
      this.fx.push({ kind: 'bond', name: '这已经不是正常的练习了', text: '额外伤害 5 · 炮火 +2' });
      this.logMsg(`「这已经不是正常的练习了」：本场首次特殊卡「${view.name}」命中，额外造成 5 点羁绊伤害并获得 2 层炮火`);
      if (targetAlive()) {
        this.dealDamage(target, 5, { attack: true, type, bond: true, extraDamage: true, sources: ['这已经不是正常的练习了'] });
      }
      this.addStatus(attacker, 'firepower', 2);
    }
    // 阿斯特拉·昭和最强外援（进阶）：进入奥特曼阶段后，每回合首次使用攻击卡命中敌人时，追加 8 点羁绊伤害。
    // 只在 phase==='tiga' 时消耗本回合机会：机体阶段的攻击不计数、不误触；每个奥特曼回合重新计数。
    if (
      this.phase === 'tiga' &&
      has('ohtori_astra') &&
      adv('ohtori_astra') &&
      view.type === 'attack' &&
      this.oncePerTurn('ohtori_astra_tiga_hit')
    ) {
      this.fx.push({ kind: 'bond', name: '昭和最强外援', text: '额外伤害 8' });
      this.logMsg(`「昭和最强外援」：本回合首次攻击卡「${view.name}」命中，追加 8 点羁绊伤害`);
      if (targetAlive()) {
        this.dealDamage(target, 8, { attack: true, type, bond: true, extraDamage: true, sources: ['昭和最强外援'] });
      }
      // 雷欧兄弟光线：解锁阿斯特拉进阶羁绊后，每次阿斯特拉触发时 20% 几率追击（可多次触发）。
      if (this.phase !== 'won' && this.phase !== 'lost' && this.rng.next() * 100 < 20) {
        this.logMsg('「雷欧兄弟光线」：阿斯特拉进阶羁绊触发，触发 20% 追击');
        this.triggerFollowupCard('leo_brother_ray', target);
      }
    }
    // 橘小百合·XIO 协同作战（普通）：每回合首次攻击带有异常状态的敌人命中后，获得 1 层炮火。
    // 未命中不会进入此钩子；目标没有 debuff 时在 oncePerTurn 之前短路，不消耗本回合机会；多段只一次。
    if (has('xio_sayuri') && this.isDebuffed(target) && this.oncePerTurn('xio_sayuri_debuff_hit')) {
      this.addStatus(attacker, 'firepower', 1);
      this.fx.push({ kind: 'bond', name: 'XIO 协同作战', text: '炮火 +1' });
      this.logMsg('「XIO 协同作战」：本回合首次攻击异常状态敌人命中，获得 1 层炮火');
    }
  }

  // 玩家受到敌方攻击命中后的羁绊 / 协战（dealDamage 末尾调用；完全格挡也算受到攻击，闪避 / 未命中不会到这里）。
  applyMiraiShingoAttackedHooks(target, opts = {}, attacker = null) {
    if (!target || target !== this.actor || (target.hp || 0) <= 0) return;
    if (!opts.attack || opts.bond || opts.assistBonus || opts.counter || opts.extraDamage || opts.stillGoExtra) return;
    if (!attacker || attacker.isPlayer !== false) return;
    const has = (id) => this.run.hasBond(id);
    // 风间真理奈·超人的听觉（普通）：每回合首次受到敌方攻击后，获得 1 层锐视。
    if (has('mirai_marina') && this.oncePerTurn('mirai_marina_attacked')) {
      this.addStatus(target, 'keen_sight', 1);
      this.fx.push({ kind: 'bond', name: '超人的听觉', text: '锐视 +1' });
      this.logMsg('「超人的听觉」：本回合首次受到敌方攻击后，获得 1 层锐视');
    }
    // 芹泽和也·并肩的战友（普通）：每回合首次受到攻击后，获得 1 层力量。
    if (has('sakomizu_serizawa') && this.oncePerTurn('sakomizu_serizawa_attacked')) {
      this.addStatus(target, 'strength', 1);
      this.fx.push({ kind: 'bond', name: '并肩的战友', text: '力量 +1' });
      this.logMsg('「并肩的战友」：本回合首次受到攻击后，获得 1 层力量');
    }
    // 凤凰号·凤凰的涂装：每回合首次受到攻击时，获得 3 点护盾。
    if (this.assistId() === 'phoenix_paint' && this.oncePerTurn('phoenix_paint_attacked')) {
      const name = this.assist?.name || '凤凰的涂装';
      this.gainBlock(target, 3);
      this.fx.push({ kind: 'assist', id: 'phoenix_paint', name, text: '护盾 +3' });
      this.logMsg(`「${name}」：本回合首次受到攻击，获得 3 点护盾`);
    }
    // 超光速喷气威托·超光速移动装置：每回合首次受到攻击时，获得 1 层加速。
    if (this.assistId() === 'superluminal_device' && this.oncePerTurn('superluminal_device_attacked')) {
      const name = this.assist?.name || '超光速移动装置';
      this.addStatus(target, 'haste', 1);
      this.fx.push({ kind: 'assist', id: 'superluminal_device', name, text: '加速 +1' });
      this.logMsg(`「${name}」：本回合首次受到攻击，获得 1 层加速`);
    }
    // 山口百子·我只想待在凤源君身边（进阶）：每回合首次受到攻击后，获得 3 点护盾。
    if (has('ohtori_momoko') && this.hasAbility('ohtori_momoko') && this.oncePerTurn('ohtori_momoko_attacked')) {
      this.gainBlock(target, 3);
      this.fx.push({ kind: 'bond', name: '我只想待在凤源君身边', text: '护盾 +3' });
      this.logMsg('「我只想待在凤源君身边」：本回合首次受到攻击后，获得 3 点护盾');
    }
  }

  // 竹中最高议长·同龄的故人（普通）：每场战斗首次耐久低于 50% 时，获得 1 层护盾强化。
  // 由 markPlayerHpLoss 统一调用（攻击 / 直接损失 / 炙蚀都会经过）。
  checkMiraiShingoLowHp(target) {
    if (!target || target !== this.actor) return false;
    if (!(target.maxHp > 0) || target.hp <= 0) return false;
    if (!(target.hp * 2 < target.maxHp)) return false;
    if (!this.run.hasBond('sakomizu_takenaka')) return false;
    if (!this.oncePerBattle('sakomizu_takenaka_low_hp')) return false;
    this.addStatus(target, 'dexterity', 1);
    this.fx.push({ kind: 'bond', name: '同龄的故人', text: '护盾强化 +1' });
    this.logMsg('「同龄的故人」：本场首次耐久低于 50%，获得 1 层护盾强化');
    return true;
  }

  // 凤源六组羁绊的低耐久阈值效果（每场战斗每项一次；由 markPlayerHpLoss 统一调用）：
  // 攻击 / 直接损失 / 炙蚀等都会经过；以当前 actor 为对象，严格低于阈值才算。
  checkOhtoriLowHp(target) {
    if (!target || target !== this.actor) return false;
    if (!(target.maxHp > 0) || target.hp <= 0) return false;
    const has = (id) => this.run.hasBond(id);
    const adv = (id) => this.hasAbility(id);
    let fired = false;
    // 诸星团·你的生命不是你一个人的（进阶）：每场首次耐久低于 30%，获得 10 点护盾。
    if (
      has('ohtori_moroboshi') &&
      adv('ohtori_moroboshi') &&
      target.hp * 100 < target.maxHp * 30 &&
      this.oncePerBattle('ohtori_moroboshi_low30')
    ) {
      this.gainBlock(target, 10);
      this.fx.push({ kind: 'bond', name: '你的生命不是你一个人的', text: '护盾 +10' });
      this.logMsg('「你的生命不是你一个人的」：本场首次耐久低于 30%，获得 10 点护盾');
      fired = true;
    }
    // 梅田通·反败为胜的水晶球（进阶）：每场首次耐久低于 50%，获得 3 层力量。
    if (
      has('ohtori_tooru') &&
      adv('ohtori_tooru') &&
      target.hp * 100 < target.maxHp * 50 &&
      this.oncePerBattle('ohtori_tooru_low50')
    ) {
      this.addStatus(target, 'strength', 3);
      this.fx.push({ kind: 'bond', name: '反败为胜的水晶球', text: '力量 +3' });
      this.logMsg('「反败为胜的水晶球」：本场首次耐久低于 50%，获得 3 层力量');
      fired = true;
    }
    return fired;
  }

  // 橘小百合·不要放弃（进阶）：每场战斗首次耐久低于 50% 时，当前 actor 获得 3 层力量与 3 层能源。
  // 由 markPlayerHpLoss 统一调用；攻击 / 直接损失 / 炙蚀等损失都经过；变身后 target 为 tiga 同样判定。
  checkXioSayuriLowHp(target) {
    if (!target || target !== this.actor) return false;
    if (!(target.maxHp > 0) || target.hp <= 0) return false;
    if (!this.run.hasBond('xio_sayuri') || !this.hasAbility('xio_sayuri')) return false;
    if (!(target.hp * 100 < target.maxHp * 50)) return false;
    if (!this.oncePerBattle('xio_sayuri_low50')) return false;
    this.addStatus(target, 'strength', 3);
    this.addStatus(target, 'energy', 3);
    this.fx.push({ kind: 'bond', name: '不要放弃', text: '力量 +3 · 能源 +3' });
    this.logMsg('「不要放弃」：本场首次耐久低于 50%，获得 3 层力量和 3 层能源');
    return true;
  }

  // ---------- 结算 ----------

  checkEnd() {
    if (this.phase === 'won' || this.phase === 'lost') {
      this.meteorPending = false;
      if (this.meteorActive) this.endMeteorWindow({ battleOver: true });
      return true;
    }
    if (this.enemies.every((e) => !e.alive)) {
      this.phase = 'won';
      this.meteorPending = false;
      if (this.meteorActive) this.endMeteorWindow({ battleOver: true });
      this.clearSilverEagleMark();
      this.logMsg('敌人被击倒了');
      this.fx.push({ kind: 'victory' });
      return true;
    }
    return false;
  }

  finish() {
    if (this.finishSettled) return this.phase;
    // 战斗结束（胜 / 负 / 撤退均由调用方 finish）：清掉仍生效的流星技术窗口与待机标记。
    this.endMeteorWindow({ battleOver: true });
    this.meteorPending = false;
    this.clearSilverEagleMark();
    this.run.vehicleHp = Math.max(0, this.v.hp);
    // 夜袭队机体：奥特曼耐久跨战斗继承（只有第三 / 四幕最终 boss 战会在变身前回满）。
    if (this.tiga && this.mech?.fuelTransform) {
      this.run.ultraHp = Math.max(0, Math.min(this.tiga.maxHp, this.tiga.hp));
    }
    if (this.phase === 'won') this.applyVictoryUltraHeals();
    if (this.phase === 'won' || this.phase === 'lost') this.finishSettled = true;
    return this.phase;
  }

  // 胜利后的奈克瑟斯治疗：各触发条件以治疗前的胜利快照判定，按固定顺序结算。
  // 顺序：T4 机体阶段 3% → 千树孤门进阶奥特曼阶段 4% → 千树海本普通快照 <50% 的 2%。
  applyVictoryUltraHeals() {
    // 治疗前胜利快照：海本普通的 <50% 阈值必须用这个值，不能被前面的治疗抬高。
    const victoryUltraHp = this.run.ultraHp;
    const ultraMaxHp = this.run.tigaMaxHp;
    // T4 加油！：仅机体阶段获胜（未进入奥特曼形态）恢复 3% 最大耐久。
    if (!this.tiga && this.assistId() === 'chester_cheer') {
      this.run.healUltraPct(3);
    }
    // 千树怜·孤门一辉（进阶）：仅奥特曼阶段获胜后恢复 4% 最大耐久。
    if (this.tiga && this.run.hasBond('chigusa_komon') && this.hasAbility('chigusa_komon')) {
      this.run.healUltraPct(4);
    }
    // 千树怜·海本隼人（普通）：同步后的胜利快照已初始化且低于 50% 时恢复 2% 最大耐久。
    if (
      this.run.hasBond('chigusa_umimoto') &&
      victoryUltraHp != null &&
      ultraMaxHp > 0 &&
      victoryUltraHp * 100 < ultraMaxHp * 50
    ) {
      this.run.healUltraPct(2);
    }
  }

  logMsg(text) {
    this.log.push(text);
    if (this.log.length > 80) this.log.shift();
  }

  // 取走并清空待播特效。调用引擎动作（start / playCard / endTurn …）之后都要取一次，
  // 否则残留的 fx 会跟着下一次取用一起重播（表现为敌方攻击动画出现在我方伤害之前）。
  takeFx() {
    const out = this.fx;
    this.fx = [];
    return out;
  }
}

export function intentLabel(intent) {
  return INTENT_LABEL[intent] || intent;
}
