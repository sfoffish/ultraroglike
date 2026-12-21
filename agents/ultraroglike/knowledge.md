# 项目知识库（归档版）

最后更新：2026-12-21（基础手牌调整：迪迦保持 4 张，其余奥特曼模板 `handSize` 改为 3 张，额外加抽不变；哉佩利敖光线基础 19、每经过 1 回合再 +2；流线·爆炸追加获得 4 层能源）。此前 2026-12-19（ENEMY-FIRE-POISON-01 / HIPPORIT-01：24 个火焰攻击附炙蚀、希波利特胶囊、多拉格里新描述；STATUS-AUDIT-01 状态审计（33 状态逐一核对）；UGM-BALANCE-02；HAWK3 改为地底战车能源支援；当前六文件 530/530、合并回归 609/609。此前 2026-12-18：DASH母舰双向切换与协战改名、BALANCE-BATCH-01、UI-POLISH-01、敌人多段平衡、64/64 机体图）。

## 1. 战斗流程

1. `new Battle({run, encounter, db, rng})` → `battle.start()`。
2. 战斗开始：羁绊 `combat_start` 效果、词条护盾/属性、敌人意图、`beginPlayerTurn(true)`、开局协战。
3. 玩家回合：抽牌/能量 → 出牌 → 结束回合。
4. `endTurn()`：弃手牌 → 玩家状态衰减 → 玩家回合结束羁绊 → 敌人行动 → 燃油/补给 → MG5 → 迪迦回合递减 → 下一回合。
5. 胜利后 `afterBattle()`：奖励、3% 维修、回地图；最终 boss 胜利则结算光粒子并结束。
6. 失败：机体在道中归零会 `pendingTransform` 强制变身；最终战归零/回合耗尽/石化等判负。
7. 变身继承：`transform()` 会把机体身上的**全部状态**（buff 与 debuff，含层数）搬到奥特曼身上，并把机体侧清空、`freshStatuses` 一起带过去（避免当回合立刻衰减）。**控制类例外**：眩晕 / 冻结 / 石化 / 麻痹在变身时解除，不继承。早川里美进阶「不要忘了你就是你」在继承前处理（控制类状态也能甩给敌方），之后再过滤控制类状态。
- `freshStatuses`（2026-12-19 状态审计）：玩家在出牌（`playingCard` 期间）由 `addStatus` 获得的状态（玩家 actor 且 amount>0，含出牌期间 bond / assist 触发）会记为 fresh，当回合结束不衰减，下一次再正常衰减；回合开始被动、敌方阶段获得的状态不套用。

核心文件：`js/core/battle.js`。

### 战斗动画的排队规则
- 引擎只负责把结算按顺序 `push` 进 `battle.fx`，UI 由 `App.playFx` 逐条播放。**每次调用引擎后都必须 `b.takeFx()` 取走并清空**（`playCard` / `endTurn` / `start` 都是这样）：`endTurn()` 曾经只取返回值、不清队列，残留的敌方攻击会在下一张牌打出时重播一遍，看起来就是「敌方动画抢在我方伤害前面」。
- `playFx` 的完成回调（里面才 `render()` 出手牌）必须排在**最后一条**特效之后：`total = 最后一条的时间 + 收招/抽牌尾巴`，不能再用固定上限截断，否则下一回合的手牌会提前出现在敌方行动动画播完之前。
- 敌方动作在 `enemy_move` 特效里表现：敌人卡加 `.acting`（红光 + 提亮，用 `filter`/`box-shadow`，不改盒子尺寸以免被滚动容器裁字），同时飘出招式名（`.popup.enemy`）。

## 2. 伤害与状态

### 伤害类型
- `physical` 物理、`light` 光线、`firepower` 火力。

### 玩家增伤状态
- 力量：物理伤害 +1/层。
- 能源：光线伤害 +1/层。
- 炮火：火力伤害 +1/层。
- 每回合结束三种都自然 -1；绿川麻衣进阶「我最喜欢的戴拿」让自己这三种不衰减。

### 暴击
- 统一入口 `Battle.critChanceOf(actor)`：机体取 `run.vehicleCritChance`、奥特曼取 `run.critChance`，再加上锐视（keen_sight）×5 与蓄力（crit_up）。
- 基础暴击两边不同：机体 `config.vehicle.baseCrit` = 5，变身后模板 `baseCrit` = 20。
- 共享加成 `run.critBonusShared` = 瞄准等级×`human.aimCrit`(10) + 羁绊 crit + 「不死身的飞鸟」10；机体与奥特曼同吃，这就是「瞄准提升的暴击两边都给」。
- 机体阶段也判定暴击（`vehicleDamage` 末尾）；变身时所有状态整体继承（见第 1 节第 7 条），锐视与蓄力自然跟着走。
- 奥特曼额外项：`forms[form].crit`（戴拿闪亮 +10）。
- 暴击乘数 `critMultiplier()`：默认 ×2，「你那眼泪是什么」×3。
- 怪物攻击：暴击率 = `ATK × (2 - 0.2×机体防护等级)%`（`enemyCritChance`），每段独立判定，暴击 ×2。
- 暴击在防御/易伤之后、护盾之前结算。

### 战斗界面数值提示
- 敌人卡片的「攻 / 防 / 速」都带 `data-tip`：`js/ui/screens/battle.js` 的 `enemyStatTips(b, e)` 按当前 Battle 现算——攻→暴击率与算式、防→减伤百分比与基础+词条拆分（光明无视、装甲破损 +50%、机械 dr）、速→速度评级 / 有效速度（含失衡/减速/迅捷）、负评级的连击 miss 率与「最快目标」用途。
- 玩家面板新增「暴击」一行，同一套算式拆成 基础 + 瞄准 + 羁绊 + 被动 + 锐视 + 蓄力。
- 提示气泡走 `js/ui/tooltip.js`：`data-tip` 第一行是标题，`\n` 换行其余是正文（CSS `white-space: pre-line`）。
- **卡牌拖动与选敌伤害预览**：手牌靠拖动打出——无需目标的牌丢到中间敌人区域（`.enemy-area`）松手，需要目标的牌丢到目标怪兽卡上松手；`App.beginCardDrag / moveCardDrag / endCardDrag` 用 Pointer Events 实现，拖动中在 `window` 上继续监听（渲染替换原手牌后仍能收尾），触屏横向滑动仍留给手牌滚动。拖动一张需要目标的牌时，`Battle.previewCard(index, targetUid)` 在深拷贝的影子战斗（`_previewClone`，只读共享 db / 模板）里按当前状态试打这张牌：每段必中、不触发概率事件，普通与全暴击各试算一次。返回 `normal / crit`（`total / hpLoss / blocked / lethal / hits`）、`critChance`、`hitChances`、`targetDef / targetDefPct`。`battleScreen` 把 `.dmg-preview` 绝对定位在敌人立绘上（桌面 `top:44px` 避开顶栏，手机 `top:6px`）：显示预计伤害、暴击线、护盾吸收 / 耐久 / 击杀；`.dp-src` 一行列出已计入的加成来源（如「含 超古代基因」）与目标防御减伤（如「防御 −24%」），悬停说明含完整来源、逐段命中率与「随机追加 / 持续伤害不计入」说明。普通加伤先计入再按目标防御的百分比减伤，所以小加成可能被防御/取整吃掉（例如大古的超古代基因 +2 打哥尔赞：6+2=8 → ×0.76=6.08 → 6），这不是没生效；减伤被动命中时也会写入伤害来源并在飘字中显示。必定触发的追击、协战追加、破盾追伤、引爆器等由真实 `playCard` 自然计入，随机追加不计。选敌提示已移到结束回合按钮下方（`.hint.targeting-hint`），不再盖住预览。相关用例在 `tests/browser-smoke.mjs` 的 2b 段（拖动预览）与 3 段（真实拖动出牌）。

### 敌方行动意图
- `rollIntent(e)` 按 `actions` 把这一回合的行动排成 `e.plans`（多动敌人 2 条，如加坦杰厄 / 迪莫杰厄 / 强博王 / 古兰特王）。
- 默认只显示**第一动**：`Battle.intentText(e)`（UI 里 `意图 · …`）。
- 「富士明子·通讯中枢」羁绊（`fuji`）显示**全部行动**：UI 走 `e.plans` 编号列表 + `Battle.fullIntentText(e)`，悬停 `data-tip` 列出招式库全部招式。
- 改这块时注意：别在别处直接用 `intentText` 把 `plans` join 起来，会泄露第二动。

### 防御与护盾
- 敌人 DEF：玩家伤害 × `(1 - min(0.6, DEF×0.06))`；装甲破损（vulnerable）再 ×1.5。
- 护盾 block 最后吸收伤害；`pierce` 无视护盾，`bond` 伤害通常无视护盾。
- 玩家没有 DEF 属性，靠护盾、被动、羁绊减伤。
- 词条减伤走 `config.tags[].effects` + `tagValue`，在 `dealDamage` 里按每段结算：`机械` 的 `dr` = 所有攻击伤害 −2；`负能量` 新增 `lightDr` = **只减光线伤害 1**（物理 / 火力不减）。
- **异生兽**（2026-12-16 加，暂未有怪兽携带）：`config.tags['异生兽'].effects = [{ type:'space_beast', amount:1, stats:['strength','energy','firepower'] }]`。整局中每死亡 1 只带该效果的敌人，`Run.spaceBeastPending` 按 `amount` 累积；下一只带该效果的敌人登场时，`Battle.applySpaceBeastSpawn` 一次性清空 pending，并为每 1 层随机给该敌人 1 层对应状态。登场入口是 `Battle.start()`（初始敌人）与 `summonMinion()`（召唤物）；非异生兽登场不消耗 pending。`spaceBeastPending` 已随 `Run.toJSON / fromJSON` 存档。测试在 `tests/engine.test.mjs` 的 `异生兽` 四条。

### 速度评级（2026-12-13 重评两次，最终版）
- 怪兽 `spd` 是 **-5 ~ 7** 的评级，全部 87 只按「体型 / 是否飞行 / 敏捷描写 / 是否固定」重新排过，逐只理由见 `agents/ultraroglike/enemy-speed-ratings.md`。
- 分档：7 光速级（希特拉）｜6 高速群（佐加·群）｜5 高速空战 / 瞬移（佐加·王、希玛拉、古雷格尔人）｜4 飞行（美尔巴、佐加、巴顿）｜3 敏捷飞行 / 猎手｜1~2 灵活 / 突进｜0 标准｜-1~-2 重装｜-3 笨重巨体｜-4~-5 植物 / 要塞 / 星球级。
- 评级直接用于 `speedOf`（允许负数）：「最快目标」与速度差伤害都按它算。
- 负评级的怪兽，多段招式每一段 miss = `30% + 5% × |评级|`（-1 = 35%，-3 = 45%，-5 = 55%），在 `enemyAct` 里逐段判定，`config.enemySpeed` 可调（`multiHitMissMode: all` 每段都判定，改成 `afterFirst` 就是第一段必中）。
- 评级 0 及以上不会因速度落空。

### 关键状态
| key | 名称 | 效果 |
| --- | --- | --- |
| strength | 力量 | 物理 +1/层，回合 -1 |
| energy | 能源 | 光线 +1/层，回合 -1 |
| firepower | 炮火 | 火力 +1/层，回合 -1 |
| weakness | 虚弱 | 物理 -1/层（力量的反向），回合 -1 |
| out_of_ammo | 弹尽 | 火力 -1/层（炮火的反向），回合 -1 |
| power_drain | 空能 | 光线 -1/层（能源的反向），回合 -1 |
| stall | 凝滞 | 速度 -1/层（加速的反向），`speedOf` 里扣层数，回合 -1 |

**正反抵消**：力量↔虚弱、火力↔弹尽、光线↔空能 在 `addStatus` 里先互相抵扣层数（3 炮火 + 2 弹尽 = 1 炮火），所以同一角色身上不会同时存在一对正反状态；伤害计算里的加减只是兜底（老存档 / 直接改 `statuses` 的情况）。

**冻结（2026-12-16 调整）**：玩家在 `beginPlayerTurn` 两条能量初始化分支中扣 1 点基础能量（最低 1），敌人则在 `enemyPhase` 按原计划行动数扣 1（最低 1）；`dealDamage` 统一对冻结目标伤害 ×1.25（向下取整）。重复施加只增加层数/持续时间，不再叠加行动减少或易伤倍率；施加状态的当前攻击段在状态生效前结算，不吃这次 +25%。`enemyAttackPreview` 也同步显示冻结易伤。
| vulnerable | 装甲破损 | 受伤 +50%，回合 -1 |
| weak | 干扰 | 伤害 -25%，回合 -1 |
| poison | 炙蚀 | 回合开始失去等量耐久，然后 -1 层；玩家侧不变，敌人每个敌人回合开始结算一次（多动只一次；可毒死并结束战斗） |
| light | 光明 | 光系角色（或带「光」词条的敌人）攻击无视防御，1 回合 |
| radiance | 光芒 | 非光系无法获得力量，1 回合 |
| lifesteal | 能量吸收 | 攻击命中回复造成伤害 30%，1 回合 |
| paralyze/petrify | 麻痹/石化 | 跳过行动 |
| freeze | 冻结 | 玩家基础能量 -1（最低 1）；敌人行动次数 -1（最低 1）；受到伤害 +25%；重复叠加只延长持续时间 |
| stun | 眩晕 | 玩家只回 1 能量；敌人只行动 1 次 |
| ammo | 弹药充足 | 本回合行动次数 +1（多 1 点能量），对机体与奥特曼均生效，持续 1 回合 |
| burst | 爆发 | 造成的伤害翻倍；持续期间能量上限 -1（多层只减 1）；每回合结束 -1 层（层数＝持续回合） |
| crit_up | 蓄力 | 暴击率 +X%，每回合降低 10 点（不足 10 清空） |
| imbalance | 失衡 | 速度 -1；每回合结束减少 1 层（层数＝持续回合） |

新增卡用到的判定型 effect（都在 `applyEffects` 里，已进 `KNOWN_EFFECTS` / `needsTarget` / `describeEffects`）：
- `damage_speed_gap`：9 + 速度差×5，速度差 = 我方 `speedTotal + speedTemp + bondSpeed` − `speedOf(目标)`（高速打击）。
- `damage_bonus_if`：目标带指定状态时伤害 ×multiplier（铁球作战对冰冻 ×2）。
- `status_enemy_if_extra`：先施加状态，目标若已带 `ifStatuses` 中任一状态就再多 1 层（粘黏弹对凝滞/失衡追加）。

## 3. 当前人间体

### 真角大古（daigo）
- 变身器神光棒 → 迪迦；不再默认解锁：走「奥特之光」抽到，或 600 光粒子解锁（`unlockCost` 已改成 600）。
- 机体：飞燕一号 → 飞燕二号 → 飞燕EX-J号 → 雅格迪斯号。
- 飞燕一号特有卡：武装化改造（2 费，获得 6 层炮火），牌组 11 张。
- 五被动：超古代基因、既是光、也是人、根本赢不了、变成光。
- 六羁绊：丽娜、新城、居间、宗方、崛井、野瑞。
- 宗方冷热光束：开局 5 伤，30% 破甲、15% 冻结；进阶给攻击者光明。
- 飞燕EX-J 皮帕：仅对有盾目标伤害 +7；破盾追加 10。
- 雅格迪斯 海豚：受伤 55% 减 5 并给弹药，每回合一次。
- 根本赢不了：自身耐久 < 所有敌人当前耐久之和时，攻击 +已招募羁绊数；迪迦受伤减 floor(有效羁绊/2)，进阶羁绊算 2 人。
- 变成光：概率给敌我所有角色光明/光芒。

### 飞鸟信（shin）
- 600 光粒子解锁；机体：胜利神鹰α号 → 斯佩里奥号 → 胜利神鹰号 → 库拉克呼号。
- 五被动：不死的飞鸟、比赛还没有结束、绝不会逃避、只想守护你、我就是我。
- 六羁绊（基础 + 进阶）：
  - 喜比：暴击 +5 / 龙卷雷鸣 +羁绊人数。
  - 由美村：未攻击护盾 +30% / 未攻击净化一个异常。
  - 中岛：速度 +1 / 速度 >5 每点 +3 伤害。
  - 幸田：未防御随机 +1 力量/能源/炮火 / 再 +2 护盾。
  - 狩矢：精英/关底开场 20 伤 / 扣回合时再 20。
  - 绿川：每回合随机削敌一种三类层数 / 自身三类不衰减，且每回合 +1 力量。
- 三机特有卡：
  - 斯佩里奥：火花轰炮 14 火力 +1 破甲；协战火力 +2。
  - 胜利神鹰：龙卷雷鸣 18 光线 35% 麻痹；三体战术 1 费分离。分离后协战每回合 +3 盾并净化 1 破甲/炙蚀，龙卷雷鸣替换为三机齐射（3 费，10+6×火力等级，给弹药）。未分离协战：攻击后目标仍有盾则追加 5（穿透，每次出牌一次）。
  - 库拉克呼：新麦克斯炮 35 光线 25% 眩晕并清空自身护盾；居韦恩炮 15 伤害，对眩晕目标 +25%。

### 飞鸟的奥特曼：戴拿（dyna）
- 生命 = 机体耐久 ×1.8，3 回合，3 能量，3 手牌（奇迹型 `handBonus:1` 另计 → 4）；模板在 `data/config.json` → `dyna`，人间体用 `protagonists[].ultra` 指向它。
- 闪亮型（起手）：暴击 +10%；蓄力索尔捷特 / 索尔捷特光线 / 奥特投球 / 闪亮爆破 / 闪亮光弹。
- 强壮型：每回合获得 1 层护盾强化（dexterity），交叉拳击 / 强壮拳击额外给自己套盾；加尔奈特轰炸 / 交叉拳击 / 强壮拳击 / 火神甩动 / 强壮指节击。
- 奇迹型：每回合手牌 +1；立波留姆光波·射线（16 光线 +3 能源）/ 立波留姆光波·反转（2 费，上回合受伤 +5 的光线伤害）/ 奇迹充能（1 回合反击，反弹受击 50%）/ 奇迹高速移动（3 护盾 + 2 层自动护盾）/ 奥特魔术（1 费全体 4×3）/ 雷霆充能（1 费，存续 +1 回合）。
- 分支锁：`switchGraph` 规定闪亮 → 强壮 / 奇迹，之后只能回闪亮；另一分支切换卡由 `canSwitchTo` 拦下。
- 切换不占行动，费用按本回合第几次切换递增（`dyna.switchRamp`，0/1/2…）；`beginPlayerTurn` 重置 `switchCount`。
- 敌人的反击（杰顿吸收）仍是等量反弹；玩家的反击按 50%，并在敌方阶段后由 `decayCounter` 清掉。

### 早田进（hayata）
- 600 光粒子解锁（`locked=false`、`ultra="ultraman"`），开局机体科特队专用车。
- 机体分线（T1→T4）：科特队专用车 → 小型威托 → 喷气威托 → 宇宙威托；美术 `assets/art/sssp_car.png` 等，全部由原著商品图换背景得到。
- 协战：`barrier` 每场挡第一下（`battle.barrierUsed`）/ `anesthesia` 开场全体 3 伤 +15% 眩晕 / `mars133` 多段卡每段 5% 追击 4 物理 / `torpedo` 单卡 >25 伤给 3 炮火。
- 特有卡：私车公用（1 费，光明 2 回合）/ 强效麻醉弹（2 费，眩晕 2）/ 吊装（1 费，2×4 物理，35% 得力量）/ 火花8号掩护（2 费，11+炮火×2 火力，走 `damage_salvo`）。
- 注意：把 `mechId` 固定成 `falcon1` 的旧测试是因为这些测试原本在无机体回退下写的，改早田机体后要显式指定。

### 早田的奥特曼：初代（ultraman）
- 单形态模板，`startForm: "ultra"`，没有 `switchGraph` / 切换卡；生命 = 机体耐久 ×2，4 回合，3 能量，3 手牌，暴击 20%。
- 卡池 9 张（`decks.ultra`）：三面英雄 0 费 ×1（力量/能源/炮火各 +1）、断雾斩 1 费 ×2（9 物理 + 15% 破甲）、岩石抛落 1 费 ×2（6×2 物理）、奥特甩动 1 费 ×1（11 物理）、斯派修姆光线 2 费 ×1（25 光线）、八分光轮 2 费 ×1（12 物理 + 8 护盾）、奥特攻击光线 2 费 ×1（13 光线 + 35% 眩晕）。
- 斯派修姆的追击：自身「能源」层数 > 3 时自动追击隐藏卡「千兆斯派修姆光线」（`u_giga_specium`，`hidden/unplayable`）。追击条件走 `resolveFollowup` 的新字段 `energyAbove`；伤害用 effect `damage_energy_ray`（25 + 能源×3，带 `skipStatus` 避免 `tigaAttack` 再把能源算一遍），随后 `consume_status` 清空能源。每张追击卡每场战斗最多触发 1 次（`followupUsedThisBattle` 共用记录）。
- 隐藏的追击卡不需要写进牌组：图鉴「追击卡」区会自动从各卡的 `followup` 反查出触发条件（`requireText` 也支持 `energyAbove`）。
- `ultraList` 是硬编码数组（tiga / dyna / gaia / ultraman / seven），新增奥特曼要同时改它，图鉴「已实装」与 `ultraByName` 都靠它。
- 立绘直接用 `assets/art/ultra_ultraman.png`（开局立绘库里的那张），没有单独做 4 张形态图。

### 奥特飞鹰线（诸星团 / 风森正辉，机体与赛文模板已入库）
- 诸星团 `dan_moroboshi`：奥特飞鹰一号α → 二号 → 三号 → 一号；风森正辉 `kazamori_masaki`：一号β → 一号γ → 三号改 → 一号改。两人都用 `ultra: "seven"`（奥特赛文），`locked=false`、600 光粒子解锁。
- 协战钩子：`hawk_break`（飞鹰解体攻击，多段卡追加一次「机体速度」= `speedTotal + speedTemp + bondSpeed` 的物理伤害，每张卡一次，在 `playCard` 里调 `tryHawkBreak`）/ `tunnel_ram`（每次攻击削 1 层 `power_block` 自动护盾；现暂无机体使用，钩子保留）/ `wave_scout`（未分离伤害 +2，分离后受伤 -2）/ `hound_patrol`（火力 +2）。`hawk_supply` / `ground_tank_energy_support` / `windom`（仅三号改仍在用） / `miclas` 只是「卡组获得卡牌」，没有战斗钩子。
- 三号 `hawk3` 的协战是「地底战车能源支援」（`ground_tank_energy_support`）：卡组获得一张「艾梅利姆能量供给」（1 费：为自身赋予 6 层能源）；卡组 9 张（`vulcan`×2 / `evade`×2 / `laser`×2 / `missile` / `hawk_alpha_beam` / `hawk_emerium`），只保留 1 张 `hawk_emerium`。三号改 `hawk3_kai` 仍是乌英达姆（`windom`），带两张「乌英达姆电击」；一号 `hawk1` 卡组 10 张，防御机动 ×3。
- 分离战术：`hawk_separate` 走通用 `separate` → `enterSeparated()`（已去掉「胜利神鹰」硬编码文本）；只有 `dig` 会在分离后换成每回合 +3 护盾，其余机体的分离只改变协战判定。
- 奥特飞鹰一号 / 一号改的分离：`hawk_separate` 各 1 张。`HAWK_SPLIT_MECHS`（battle.js）里的机体打出分离战术后，`separateHawkCards()` 会从所有牌堆收起「高能激光」，往抽牌堆追加 α光束 / β激光炮 / γ火箭炮 与 0 费「空中合体」；`hawk_air_combine` 的 `recombine` 效果走 `leaveSeparated()` → `combineHawkCards()`，收回四张追加卡、拿回「高能激光」并恢复一体形态（一号改的米克拉斯一直保留）。图鉴用 `mechs[].variants` 展示这些「分离后追加」的卡。
- 8 台机体均已补机体图（`assets/art/<id>.png`，对应 `mechs[].art`）。

### 奥特赛文（seven）
- 单形态模板 `config.seven`：生命 = 机体耐久 ×1.8（`hpMultiplier:1.8`），4 回合，3 能量，3 手牌，暴击 20%，`startForm: "seven"`；诸星团 / 风森正辉用 `ultra: "seven"`，自定义主角解锁任一人后也可选。
- 卡池 12 张：艾梅利姆光线 1 费 ×3（12 光线）/ 手里剑光线 2 费 ×2（5×4 光线）/ 冰斧劈砍 1 费 ×2（8 物理 + 17% 破甲）/ 冰斧念力切割 1 费 ×2（8 火力 + 17% 破甲）/ 集束光线 0 费 ×1（消耗全部能量，每点 8 光线，走 `damage_energy_spend`）/ 太阳能蓄力 2 费 ×1（蓄力 +30）/ 装甲板吸能 2 费 ×1（`add_turns` +2，会把回合数抬到 `turnsMax` 以上，回合编号用 `turnsMax` 反推）。
- 追击（`resolveFollowup` 判定字段：`protagonist` / `crit` / `turnsFull` / `sameIceAx` / `advancedBondsAbove`；`cardCrit` 在 `tigaAttack` / `vehicleDamage` 暴击时置位，`lastCardId` 每回合重置）：**每张追击卡每场战斗最多触发 1 次**（`followupUsedThisBattle` 按追击卡 id 记录；多次满足条件不重复触发，两张冰斧共享同一张幻影冰斧的一次机会）。
  - 奥特十字攻击 `s_cross_attack`：风森正辉的集束光线暴击后追击；15 光线 + `strip_defense`（清空护盾 / 自动护盾 / 护盾强化）。
  - 头镖撞击战法 `s_slugger_ram`：诸星团的太阳能蓄力后，若 `turnsLeft >= turnsMax` 追击；17 火力 `damage_pierce` 无视护盾。
  - 幻影冰斧 `s_phantom_axe`：自定义主角本回合连续两张冰斧卡时追击；6 点物理伤害 ×3 段，20% 几率赋予「装甲破损」。
  - 四百文飞踢 `e_kick`：玩家已解锁的进阶羁绊严格大于 3 个时（`require.advancedBondsAbove: 3`，`run.bondAbilities.length > 3`）追击「蒙萨尔特飞踢」`e_monsalt_kick`（0 费物理 15 + 60% 破甲）；每张追击卡每场一次。
- 蓄力（`crit_up`）现在每回合降低 10 点（`decayStatuses` 单独处理，不再是 -1 层），30% 蓄力约持续 3 回合。
- 8 台机体均已补机体图（`assets/art/<id>.png`，对应 `mechs[].art`）。

### 制作中的六位人间体（姬矢准 / 千树怜 / 东马快斗已补机体与羁绊但仍锁定；杰克辛多 / 建一凯恩 / 雷蒙仅被动）
原「制作中的八位」中，日比野未来 / 迫水真吾已于 2026-12-17 实装并解除锁定（见「日比野未来 / 迫水真吾」节）；本节剩六位仍是 `locked: true`（界面「内容制作中」），`protagonists[].passives` 与 `passiveInfo` 已经补齐，图鉴能看到五条被动。其中姬矢准 / 千树怜已补四阶切斯特机体、6 张专属卡、12 条羁绊与卡图，东马快斗已补四阶 DASH 机体、8 张专属/替换卡、6 组普通+进阶羁绊与卡图；三人仍保持 `locked:true / enabled:false / lockNote:"内容制作中"`，分别没有奈克瑟斯 / 麦克斯模板与卡池，也没有招募事件；其余三位（杰克辛多 / 建一凯恩 / 雷蒙）的机体 / 羁绊仍未做。

- 姬矢准 `himeya_jun`：战地摄像 `war_camera` / 疗伤的石之翼 `stone_wing` / 与宿命战斗 `fight_fate` / 绝不放弃希望 `hope_power` / 光是纽带 `light_bond`。
- 千树怜 `chigusa_ren`：普罗米修斯之子 `prometheus_son` / 生命的倒计时 `life_countdown` / 竭尽全力的呐喊 `desperate_cry` / 星空之鸟欲渡大洋 `star_bird` / 拉斐尔 `raphael`。
- 东马快斗 `toma_kaito`：共同作战的青年 `young_ally` / 文明监视员 `civilization_observer` / 麦克斯银河充能 `max_galaxy_charge` / 亲手抓住未来 `grab_future` / 我也是麦克斯 `i_am_max`。
- 杰克辛多 `jack_shindo`：火星救援 `mars_rescue` / 它自由了 `its_free` / 为自己的生命而骄傲 `proud_of_life` / 即便你赢了也是输 `even_if_you_win` / 火与混沌归于石中 `fire_chaos_stone`。
- 建一凯恩 `kenichi_cain`：时间所剩无几 `time_running_out` / 比太阳还强的光 `brighter_than_sun` / 接化发 `jujutsu` / 同伴的救助 `companion_rescue` / 睁开眼睛就能看见我 `open_eyes`。
- 雷蒙 `reimon`：雷奥尼克斯格斗 `reionics_fight` / Neo格斗仪 `neo_battle_nizer` / 并非为了支配的战斗 `not_for_domination` / 心口的伤痕 `scar_on_heart` / 一百头怪兽们，听听我的心声 `hundred_monsters`。

实现钩子（都在 `battle.js` / `run.js`）：
- `applyTurnStartPassives(first)`：战地摄像、与宿命战斗、亲手抓住未来、我也是麦克斯、竭尽全力的呐喊、未来的每一天；机体阶段与奥特曼阶段各调一次。
- `stoneWingHeal` 在 `endTurn` 结算（`blockGainedThisTurn === 0` 才回血）；`countdownActive()` 只服务 `life_countdown`：机体 `fuel === 1` 或奥特曼 `turnsLeft <= 1`，在 `dealDamage` / `tickPoison` 里翻倍。`raphael` 现在是无条件防御被动：光线伤害直接免疫，受到的物理 / 火力伤害按 50% 结算（`dealDamage`）。敌方招式在 `enemyAct` 中把 `enemyMoveType(m)` 的 `dtype` 传给 `dealDamage`，否则敌人的光线 / 火力招式会被当成物理伤害而绕过这类类型被动（同时修正「家人并不是弱点」对敌方火力招式的判定）。
- `tryUltraRevive`：耐久归零时先于「母亲的相片 / 绝不会逃避」结算；`light_bond` 每消耗 1 回合回 35%，`turayga_gun` 消耗 1 回合回 10% 并把 `companion_thoughts` 排进 `bonusHand`，在下一回合抽完牌后由 `flushBonusHand` 塞进手牌（`temp: true`，不进牌堆）。
- `Run.critBonusShared` 吃 `hope_power`；`Run.addBond` / `unlockBondAbility` 接 `young_ally`（回 5% 耐久）与 `director_duty`（33% 免费进阶，`lastBondNote` 给事件结算文案用）；`Run.rewardFor` 接 `someday`（经费 ×1.2）。
- 新卡：`max_galaxy_charge`、`final_meteor`（效果类型 `final_meteor`，关底 + 第三 / 四幕判定在 `applyEffects`）、`companion_thoughts`。
- 杰克辛多：`its_free` 在敌人死亡的 `dealDamage` / `tickPoison` 分支调 `itsFreeStun`；`even_if_you_win` / `jujutsu` 在 `addStatus` 拦下 `lifesteal` / `stall`；`proud_of_life` 直接加进机体 `drawCount` 与奥特曼 `drawTigaHand` 的手牌数；`light_sword` 现在在 `vehicleDamage` 里也吃（物理 ×1.25），所以「战斗开始」那段不是空 buff。
- 建一凯恩：`time_running_out` 加在 `Run.tigaTurns`（`floor(vehicleUp.fuel / 2)`）；`companion_rescue` 在 `Run` 构造时把 2 张 `rescue_red_ball` 塞进 `deck`；`open_eyes` 与 `fire_chaos_stone` 都走 `applyTurnStartPassives(first)`。
- 雷蒙：`Run.recordVictory()` 维护 `stats.wins`，每胜 +5 耐久上限，6 / 10 / 15 胜分别给人类三维 +1、车辆三维 +1、400 经费；`main.afterBattle` 在胜利分支调用（含道中强制变身胜利）。
- 雷蒙的显示层：`protagonists[].mechAlias` 让 `Run.mech` 返回 name 被替换的浅拷贝（机体名显示「怪兽」），`Run.labels` 提供 `mech / fuel / firepower`（怪兽 / 饵食 / 膂力），顶栏、战斗面板、整备、地图、结算、休息、人间体 / 羁绊选择与战斗记录都读它。
- 改名：`poison` 显示名「侵蚀」→「炙蚀」（id 不变）；诸星团被动「行星观测员」→「恒星观测员」（id `planet_observer` 不变，`battle.js` 的伤害来源文字同步）。

### 夜袭队机体：燃料耗尽变身与奥特曼耐久继承（2026-12-16）

这套机制绑定**机体**，不绑定人间体：`mechs[].fuelTransform = true` 的机体在燃油耗尽时直接变身为当前奥特曼，不进入补给回合；只要机体耐久未归零，变身次数不限，也不会被当作道中坠机强制结束本局（`forcedTransform` 保持 `false`）。现已有四阶切斯特机体均配置 `fuelTransform: true`（见下节）；测试里仍保留 `withRaidMech` 临时挂通用测试机体验证引擎绑定规则。

- 触发点在 `Battle.beginPlayerTurn` 的 `fuel <= 0` 分支最前面：`this.fuelTransform` 为真时直接 `transform()` 并 `return`，优先于最终战的「两个生命 / 大山一树」判断和普通补给回合。即使是非最终关卡，也直接变身。
- `Run.fuelTransform` 读当前机体的标记；`Run.ultraHp` 保存奥特曼耐久，写入 `Run.toJSON / fromJSON`（旧存档没有该字段时为 `null`）。
- `Battle.transform()`：非最终战时，若 `run.ultraHp > 0`，奥特曼以 `min(当前最大耐久, run.ultraHp)` 登场；最终 boss 战（第三 / 四幕，`encounter.kind === 'final'`）以 100% 最大耐久登场。`Battle.finish()` 把当前奥特曼耐久写回 `run.ultraHp`。因此非夜袭队机体仍保持原来的「每次变身满耐久」。
- 提示文案优先级：`protagonists[].transformPrompt`（姬矢准 / 千树怜：`夜袭队的支援达到极限，你拔出了进化信赖者。`）→ `mechs[].fuelTransformPrompt` → 默认 `夜袭队的支援到达极限，你果断变身。`（自定义主角驾驶夜袭队机体走这条）。`Battle.transform()` 把它写进日志与 `fx.transform.prompt`，`main.js` 的变身横幅字幕直接用 `e.prompt`，不再显示「坠机」文案；`vehicleDown()` 在有提示文案时也不再写坠机日志。
- 提示文本按用户原话区分：「达到」用于姬矢准 / 千树怜，「到达」用于自定义主角。
- 测试：`tests/engine.test.mjs` 新增四条（`withRaidMech` 临时注册测试机体，测完移除）。

### 姬矢准 / 千树怜：四阶切斯特与 12 条羁绊（2026-12-17；角色仍锁定）

姬矢准 `himeya_jun` / 千树怜 `chigusa_ren` 已补四阶切斯特机体、6 张专属卡、12 条羁绊与六张卡图，但 `locked:true / enabled:false / lockNote:"内容制作中"` 均未改：没有奈克瑟斯红 / 蓝青年模板与卡池、`ultraList` 仍未注册、不新增招募事件；变身 / 耐久继承 / 最终 Boss 回满 / 胜利治疗在测试中用内存替身模板验证，不能当作正式可玩。

- 机体（`data/config.json` 的 `mechs`，两人 `protagonists[].mechs` 都列这四台；均 `fuelTransform:true`、`draw:5`；机体图已补齐为 `assets/art/<id>.png`，并写入 `mechs[].art`）：
  - T1 `chester_assault`（耐久 155 / 能量 3 / 抽 5 / 燃油 3，协战 `chester_meta_field`：每回合首次攻击卡命中异生兽追加 5 火伤）
  - T2 `chester_combine`（180 / 3 / 5 / 3，协战 `chester_memory_clear`：回合开始随机清除自身一种不良状态全部层数 / 持续回合，先于冻结惩罚与硬控判定）
  - T3 `chester_mega_cannon`（205 / 4 / 5 / 4，协战 `chester_precog`：抽牌 + 补牌结束后随机使一张当前费用≥2的攻击卡本回合费用 -1）
  - T4 `chester_hyper_strike`（230 / 4 / 5 / 4，协战 `chester_cheer`：剩余燃油=1 时攻击卡伤害 Math.round(+20%)；机体阶段胜利恢复奈克瑟斯 3% 最大耐久，两人共用）
- T4 用 `chester_hyper_strike.loadouts[protagonistId]` 区分 `deck` / `special`：`himeya_jun` 版专属 `ultimate_vanisher_charge`、`ultimate_vanisher_shot`（初始卡组含各 1 张）；`chigusa_ren` 版专属 `hyper_strike_vanisher`（初始卡组 2 张）；顶层 `deck` / `special` 保留千树怜版完整 fallback。`data.js` 的 `mechFor(db, mechId, protagonistId)` 合并 loadout（不修改原配置），`Run.mech` / `deck` / `fromJSON` 缺省回退 / `supplyOptions` 封禁列表均按当前主角解析；`validate` 校验各 loadout 的 deck / special 卡 id。
- 六张专属卡（均 `mode:"vehicle"`；`ultimate_vanisher_charge` 为 `exhaust` + `oncePerBattle`，其余非消耗；`assets/art/cards/<id>.png`）：
  - `abylock_missile` 阿比洛克导弹：2 费、8×3 火力；仅当本卡全部攻击段命中原始目标（目标仍存活）时施加 2 层炙蚀（`requireAllHits` / `onlyOriginalTarget`）。
  - `strike_vanisher` 突击射线：2 费、24 光线；自身无 debuff 时施加 2 层装甲破损（`ifSelfNoDebuff`）。
  - `mega_cannon_vanisher` 百万加农突击射线：3 费、36 光线；无视目标当前护盾的 50%（`shieldIgnorePct:50`，有效吸收上限 `block - floor(block*pct/100)`）。
  - `ultimate_vanisher_charge` 终极射线充能（卡名保留；内部 id 未变）：1 费技能，**消耗、每场战斗限用一次**（`exhaust:true`、`oncePerBattle:true`）；获得 1 层 `ultimate_ray_charge`（显示名「光能」）、抽 2 张。
  - `ultimate_vanisher_shot` 终极射线射击：3 费、基础 30 光线；自身有「光能」时消耗全部光能并把基础伤害提高到 55（`boostIfSelfStatus` / `boostAmount` / `consumeSelfStatus`，按层数仍固定 55），使用后脱离光能状态；非消耗。
  - `hyper_strike_vanisher` 超级突入射击：2 费、20 光线；施加 2 层装甲破损 + 1 回合失衡，自身有光明时额外 2 层炙蚀（`ifSelfStatus:"light"`）。
- 状态 `ultimate_ray_charge`（显示名「光能」，卡名仍是「终极射线充能」）：`config.statuses` 中 `type:"buff"`、`glyph:"光"`、`decay:false`、`clearOnTransform:true`；已删除 `maxStacks`，**可叠层**；不进 `decayStatuses`，只存 `Battle` 机体侧，不写 Run 存档；跨回合保留、不跨战斗、变身时不继承；`transform()` 在清除前按层数给奥特曼持续回合 +1（`this.tiga.turnsLeft += 层数`）；不属于 debuff，T2 / 普通净化不清。
- 12 条羁绊（均 `trigger:"passive"`、`effects:[]`；普通 + 进阶同时生效，不要求人间体被动解锁；未限定阶段者两阶段生效）：
  - 千树怜：`chigusa_nonomiya`（成功清除自身 debuff 给 6 护盾，每种一次，T2 / 卡牌 / 效果清除走统一 `clearDebuffByKey` → `notifyDebuffCleared`；HP<40% 本次护盾 +25%）、`chigusa_komon`（按实际新增光明的持续回合累计，每 4 回合给 1 层能源；奥特曼阶段胜利后回 4% 奈克瑟斯耐久）、`chigusa_nagi`（HP<50% 整次敌方攻击 +10% 闪避；最后燃油回合或奈克瑟斯最后持续回合每次攻击卡命中回 1）、`chigusa_kirazawa`（成功受 debuff 每回合首次 +1 战术分析；有光且命中 ≥2 种 debuff 敌人每卡首次 +3）、`chigusa_umimoto`（胜利快照 <50% 回 2%；解锁进阶后每 3 胜回 6%，记入 `bondProgress.chigusa_umimoto.victories`）、`chigusa_mizuhara`（异生兽兑现 pending 强化时给 1 战术分析、每敌实例一次；有光时新受 debuff 数值 -1，减到 0 不算成功施加）。
  - 姬矢准：`himeya_sera`（每 3 次暴击 +1 战术分析；奈克瑟斯战斗实际治疗 >0 时额外获得 `floor(实际恢复量×50%)` 护盾）、`himeya_komon`（每 5 张光线攻击卡给当前 actor 1 回合光明；HP<30% 每回合开始 +1 力量 / +1 能源）、`himeya_nagi`（攻击卡未命中每漏一段 / 目标 +1 锐视，每回合最多 2 次；每回合首次暴击 +8 护盾）、`himeya_kirazawa`（仅奥特曼阶段敌方攻击命中奈克瑟斯，每 3 次 +1 战术分析；每回合首次命中带盾敌人该 hit 无视 25% 护盾，可与卡牌 `shieldIgnorePct` 相加封顶 100%）、`himeya_sakuta`（进入休整节点回 5% 奈克瑟斯耐久；完整回合末未损失 HP 回当前 actor 1% 最大耐久，与石之翼可同回合触发）、`himeya_negoro`（击杀新种类敌人记 `bondProgress.himeya_negoro.species`，每 2 种 +15 经费；命中带力量 / 能源 / 炮火的敌人每卡首次 +5）。
- 命中 / 结算口径：攻击卡伤害段未被闪避并进入 `dealDamage` 即算命中（护盾全吸收、拉斐尔免疫等降为 0 也算；自伤 / 持续伤害 / 被闪避不算）；协战 / 羁绊的额外伤害（如 T1 的 `assistBonus` 追伤、千树吉良与根来的 `bond:true` 追伤）不算新命中且不递归；每回合上限用跨变身单调的 `playerTurns`，每卡标记（`bondTriggeredThisCard`）在 `playCard` 开始重置；塞拉暴击、孤门光线卡 / 光明累计、姬矢吉良敌方命中为 Battle 内计数（跨变身保留、每战清零、不存档）。
- 恢复与存档：`Run.healUltraPct(percent)` 只改 `run.ultraHp`（null 返回 0 且保持 null；按 `run.tigaMaxHp` 取 `max(1,floor(...))` 并封顶；不触发战斗内 `heal` / 塞拉护盾）；`finish()` 同步 `vehicleHp` / `ultraHp` 后按治疗前快照依序：T4 机体阶段胜利 3% → 千树孤门进阶奥特曼阶段胜利 4% → 千树海本普通 <50% 2%，并用 `finishSettled` 防重复结算；`Run.recordVictory()` 接海本进阶胜场；`Run.travel()` 到 `rest` 节点接佐久田普通 5%；佐久田进阶在完整回合（含敌方阶段）末尾、下一回合 `beginPlayerTurn` 前结算，追踪 `dealDamage` / `tickPoison` / `applyDirectLoss` / `lose_hp` 等 HP 损失，治疗回满不抵消。`Run.bondProgress` 随 `toJSON` / `fromJSON` 存档并归一化（旧档缺省 `{}`、不升级 `SAVE_VERSION`）。
- 当前欠账：两位角色仍锁定、不能选人 / 试用；无奈克瑟斯红 / 蓝青年模板与卡池，`ultraList` 未改；正式敌人仍无 `异生兽` 标签（T1 协战与水原普通只用测试 fixture 验证）；四阶切斯特机体图已补齐；平衡仅来自 `--allow-locked --standin-ultra ultraman` 的替身相对结论（Q1 显示 `himeya_jun` T4 低于 T3、两人同阶有明显差距，主因保留被动差异与替身 / AI 限制；未改数据或阈值），正式平衡待模板与后续决策。
- 测试 / 验收入口：`tests/chester-data-check.mjs`、`tests/chester-art-check.py`、`tests/chester-acceptance.mjs`、`tests/chester-smoke.mjs`；平衡 `tests/balance.mjs --allow-locked --standin-ultra ultraman`；证据在 `shots/chester/`（含 Q0 / Q1 截图与日志）。独立验收结论：功能全过、平衡部分通过。
- 美术 / 工具：六张卡图 `assets/art/cards/<六ID>.png`（375×200 / 40 色，来源为 2024 官方商品图 + 合成光效）、取样 `card_art_samples/chester/`、工具 `tools/chester-card-*.{py,mjs}`；参考图已清理。

### 东马快斗 / DASH：四阶机体、模式切换与六组羁绊（2026-12-17；角色仍锁定）

东马快斗 `toma_kaito` 已补四阶 DASH 机体、8 张专属/替换卡、6 组普通+进阶羁绊与 8 张卡图，但延续项目当前阶段保持 `locked:true / enabled:false / lockNote:"内容制作中"`：不设置 `ultra`、无麦克斯奥特曼模板/卡池、不新增招募事件，`ultraList` 仍为 8 个模板。引擎测试直接 `newBattle` / `transform()` 进入 `phase:'tiga'` 验证“麦克斯阶段”羁绊。

- 四机（`data/config.json` 的 `mechs`；Kaito `mechs` 按 T1→T4；不 `fuelTransform`，机体图已补齐为 `assets/art/<id>.png`）：
  - T1 `dash_bird3` DASH飞鸟3号（135 / 3 / 5 / 3；10 张：火神炮×3、防御机动×3、激光炮×2、导弹齐射、两舷导弹；协战 `dash_bird3_assist` 莱萨枪电击：每场首次攻击卡命中 20% 麻痹 1 回合）
  - T2 `dash_bird2` DASH飞鸟2号（155 / 3 / 5 / 3；10 张：火神炮×2、防御机动×3、激光炮×2、导弹齐射、切割射线翼刃×2；协战 `dash_bird2_assist` 德林杰枪援护射击：每回合首次攻击卡命中追加 3 点火伤）
  - T3 `dash_bird1` DASH飞鸟1号（175 / 3 / 5 / 4；10 张：火神炮×2、防御机动×2、激光炮、实心弹打击、导弹齐射、能量波爆击×2、切换近战模式；协战 `dash_bird1_assist` 默认每回合首次物理攻击命中 +3 护盾 / `dash_bird1_assist_melee` 近战每回合首次物理攻击命中追加 3 物理，共享 `kaitoDash1AssistTurn`）
  - T4 `dash_mothership` DASH母舰（205 / 4 / 5 / 4；10 张：火神炮×2、防御机动×2、激光炮×2、导弹齐射×2、空对空诸神黄昏导弹、切换攻击模式；普通模式 `dash_mothership_assist`「DASH阿尔法海陆支援」：每回合首次使用战术卡（不造成伤害也不施加护盾的卡）时 +3 护盾 / 攻击模式 `dash_mothership_assist_attack`「DASH阿尔法空中支援」：每回合首次用光线攻击命中敌人时，对其造成 3 点伤害；共享 `kaitoCarrierAssistTurn`）
- 8 张专属/替换卡（均 `mode:"vehicle"`；`assets/art/cards/<id>.png`）：
  - `dash_broadside_missiles` 两舷导弹：2 费 10×2 火力，单目标，不附加状态，非消耗。
  - `dash_ray_wingblade` 切割射线翼刃：2 费 19 物理，单目标，无额外增伤 / 状态，非消耗。
  - `dash_energy_burst` 能量波爆击：2 费 22 光线、非消耗；`dash_cutting_blade` 切割光线翼片：2 费 22 物理、非消耗。
  - `dash_ragnarok_missile` 空对空诸神黄昏导弹：2 费 16 火力、非消耗；`dash_final_laser` 最终极限激光炮：3 费 32 光线、`exhaust:true`、`oncePerBattle:true`（`cardView.oncePerBattle` + `Battle.cardsUsedOncePerBattle`；每场首次进入出牌即记已用，多副本/回收也不能再用，新战斗清零）。
  - `dash_melee_switch` 切换近战模式 / `dash_attack_switch` 切换攻击模式（攻击模式下动态显示「恢复普通模式」并可切回普通模式）：1 费技能，effect `dash_bird1_switch` / `dash_mothership_switch`（均新增进 `KNOWN_EFFECTS`）。
- 模式切换（跨战斗保留；DASH飞鸟1号单向，DASH母舰普通 ↔ 攻击双向）：
  - `Run.dashBird1Form`（`default`/`melee`）与 `Run.dashMothershipForm`（`default`/`attack`）随 `toJSON/fromJSON` 保存；`Run.setDashBird1Form` / `setDashMothershipForm` 同步替换 `run.deck`；`DASH_BIRD1_CARD_SWAP` / `DASH_MOTHERSHIP_CARD_SWAP` 在 `data.js`，`battle` / `run` / `supplyOptions` / `codex` 共用。旧档缺字段按默认；牌堆已含替换卡时自动推断对应模式并归一化牌堆。
  - 切换只替换 `hand` / `draw` / `discard`（正在打出的 `playingCard` 也按表替换，当前切换牌自身不在表内），不改 `exhaust`；不恢复 hp / energy / fuel，不重置协战触发回合标记。DASH飞鸟1号已处于近战模式时再次使用切换牌不改变模式 / 不重置 / 仍支付 1 费；DASH母舰攻击模式下 `dash_attack_switch` 动态改名为「恢复普通模式」并切回普通模式（还原卡牌与协战）。
  - 母舰协战：普通模式 `dash_mothership_assist`（DASH阿尔法海陆支援）每回合首次使用战术卡（卡牌效果不含 `block` 且无伤害效果）后 +3 护盾；攻击模式 `dash_mothership_assist_attack`（DASH阿尔法空中支援）每回合首次光线攻击命中时，对其造成 3 点伤害；两种模式共用 `kaitoCarrierAssistTurn`（每回合一次）。`supplyOptions` 按当前模式映射基础牌组，切换后只提供当前模式替换卡。
- 六组羁绊（均 `trigger:"passive"`、`effects:[]`、`abilityEffects:[]`；普通①与进阶②分别硬编码、叠加生效；per-turn 用跨变身单调的 `playerTurns`）：
  - `kaito_mizuki`：① `addStatus` 末尾——当前 actor 实际受到 debuff 后每回合首次 +1 锐视（免疫/抵抗/减到 0 不触发）；② 仅 `phase==='tiga'`，每回合首次攻击卡命中 `isBuffed` 敌人额外 3（bond 额外伤害，不递归）。
  - `kaito_elly`：① `drawCards` / `drawTigaHand` / `drawOneTigaCard` 实际抽到牌后调用 `tryKaitoAfterDraw`；每回合只检查第一次抽牌（首次没满足也消耗本回合机会，后续抽牌不再补判），手牌中不存在任何效果含 `block` 的卡（带护盾的卡）时 +1 锐视；② 进阶每回合首次使用技能卡后 +3 护盾。
  - `kaito_hijikata`：① 每回合首次使用防御卡（`category==='defense'`）后 +3 护盾；② 进阶每回合首次使用 `mech.special` 中的卡后，push `kaitoNextAttackBonuses {amount:3}`；`playCard` 对下一张攻击卡取出，主体效果后由 `applyKaitoPendingAttackBonuses` 对 `resolveTarget(target)` 追加一次 raw 3（多段只追加一次、`bond+extraDamage` 不递归、未消耗则 `endTurn`/`beginPlayerTurn` 清空）。
  - `kaito_sean`：① 每回合首次使用攻击卡后，给下一张攻击卡 +3（在 `playCard` 结算后入队，由后续攻击卡读取；当回合未用则清空）；② A.G. MASER（进阶）：仅机体阶段（`kaitoVehicleLike`）、`playingView` 为攻击卡且 `damageType === 'firepower'`，每回合首次命中额外 +5（多段只一次、bond 额外伤害、不递归）。
  - `kaito_kiba`：① 每回合首次受到敌方攻击后若自身仍 hp>0 → +1 力量（`tryKaitoFirstAttacked`；护盾全吸收也算，闪避/未命中不进入 `dealDamage`）；② 进阶每场首次使用防御卡额外 +5 护盾（`start()` 清零、变身不重置）。
  - `kaito_tomioka`：① 仅 `kaitoVehicleLike` + `mech.special` 卡，每回合首次 +3 护盾；② 进阶：在 `dealDamage` 护盾吸收前，若自身当前 hp 严格 <50%，每回合首次受到敌方攻击 `Math.round(dmg*0.9)` 最低 1。**边界口径（已确认保留）**：按每段伤害结算时的当前 hp 判定，每回合只触发一次；多段攻击若首段时 hp≥50% 则首段不减且不消耗机会，若后续段时已 <50%，该段触发减伤并消耗（同一多段后续段不再减）；若首段时已 <50%，仅首段减、后续段不减。高耐久时先不消耗，同回合随后跌到 50% 以下的下一次受击可触发。
- 平衡与验收：`tests/kaito.test.mjs`（17 项，覆盖数据契约、四机协战、两套模式切换与三堆替换、资源/次数/跨战斗/变身、每场限一次、六组羁绊及叠加、阶段限制、多段、预览、补给池、存档；新增 DASH母舰双向切换与恢复普通模式 / 新协战名与效果 / kaito 新羁绊口径）；`tests/kaito-acceptance.mjs`（旧稿历史存疑：ENGINE 194/194、GATE 0/4 仅锁定/无麦克斯模板/无专属事件、默认 exit 0 与 `--strict-gate` exit 1 均为旧稿记录；**现 QA 入口 26/26 通过**，以现状为准）；`tests/dash-balance.mjs 24`（真实 Battle 同阶对比，`base` 仅机体 / `passives` 五项被动 / `full` 本线现有羁绊普通进阶全开；原始 JSON/TXT 在 `shots/kaito-balance/`；`--same-suite=3` 做纵向同遭遇对比；`--no-switch` 复检 Kaito 默认模式；完整口径与表格见 `agents/ultraroglike/tasks/kaito-balance-report.md`）。要点：**未发现 DASH 超过最强同阶（飞燕/MAT）的硬证据，但不能写成同阶均衡已通过**——base/passives 下 T1–T3 中上/并列第一、T4 偏低；full 下 T1 100%/80.5% HP、T2 100%/82.6%、T3 99.3%/68.3%、T4 69.0%/48.9%，飞燕为 100%/99.2%、100%/98.3%、100%/93.9%、100%/94.2%；独立 QA 64 seeds 方向一致（full T3 98.7%、T4 70.1%；passives T3 80.5% 对最强 80.2% 基本打平）。**MAC(`ohtori_gen`) 当时 0 条羁绊**（该报告时；2026-12-17 已实装六组羁绊，见「凤源六组羁绊」节），其 full 只有五项被动，不能与六羁绊满配混比（报告另列除 MAC 四线均值）。T4 弱项集中在跨剧本关底 `s3_boss`（布莱克王与纳克尔星人）与 `f3_boss`（泰拉诺伊德与奈奥盖加雷德）0/24；full 下飞燕/MAT 对两者均 24/24，并非所有线都被同样克制；换 6 种初始牌组也只到 71.4%；未改用户指定数值，后续有正式麦克斯模板/整局模拟再评估。提示：`full` 把六羁绊开局全开（T1–T3 实际开局上限 1/2/2），且切换牌评分（Kaito 12/14、UGM/MAC 8）是手调敏感性口径；`--no-switch`（24 seeds）下 T4 full 71.4% vs 69.0%，T3 97.2% vs 99.3%，结论不变。
- 当前欠账：角色仍锁定（不能选人 / 试用）；无麦克斯模板与卡池、无专属招募事件；四机机体图与 8 张专属卡图均已补齐；DASH飞鸟1号的模式仅提供“切去”牌（单向不可逆），DASH母舰可在普通 ↔ 攻击模式间双向切回；卡图来源见 `card_art_samples/kaito/SOURCES.md`。

### 日比野未来 / 迫水真吾：8 台机体、24 条羁绊与流星技术（2026-12-17，已开放）

`hibi_mirai`（日比野未来）/ `sakomizu_shingo`（迫水真吾）已解除锁定：`locked:false`、移除 `lockNote`，保留 `enabled:false`、`unlockCost:600`、原 `passives` / `passiveCosts` 不变；`mechs` 各挂 T1→T4 四台机体，`bonds.json` 各 6 个记录（普通 `desc` + 进阶 `abilityDesc`，共 24 条效果）。两人均**没有 `ultra` 字段**，`ultraList` 仍为 8 个模板；用户确认梦比优斯 / 佐菲模板后补，目前变身后走现有默认回退（迪迦模板）；也不在 `scenarios.json` 的 `freeHosts` 试用名单。既有 10 条被动（5+5）的文案/数值与既有实现口径偏差本轮未改（如 `turayga_gun` 的「当回合」文案与引擎实际「下回合抽牌后加入」）。

- **机体（`data/config.json`；未来四机各 11 张 deck（各多 1 张 `laser`；强袭凤凰号 `missile`×2），迫水四机各 10 张；机体图已补齐为 `assets/art/<id>.png`，写入 `mechs[].art`；`mechs` 56→64）**：
  - 未来：`gan_wing` 雁-飞翼号 T1（135/3/5/3，协战 `gan_miclas` 米克拉斯→`miclas_brute`）、`gan_loader` 雁-装载号 T2（155/3/5/3，`gan_elekimiclas` 艾雷米克拉斯→`miclas_brute_shock`）、`gan_booster` 雁-推进号 T3（180/3/5/4，`gan_windom` 乌英达姆→`windom_beam`）、`gan_strike_phoenix` 雁-强袭凤凰号 T4（205/4/5/4，`gan_fire_windom` 火焰乌英达姆→`windom_flame`）。四张协战卡已直接进 deck；协战只是“机组卡组额外添加一张对应卡”，**不要在引擎里再补一次**。
  - 迫水：`sakomizu_cross` 十字号 T1（120/3/5/3，`defense_fighter_group` 防卫军战斗机群）、`sakomizu_phoenix` 凤凰号 T2（140/3/5/3，`phoenix_paint` 凤凰的涂装）、`sakomizu_hyper_vtol` 超光速喷气威托 T3（160/3/5/4，`superluminal_device` 超光速移动装置）、`sakomizu_phoenix_nest` 凤凰巢 T4（180/4/5/4，`meteor_dimension_dissolver` 新流星技术·次元溶解器）。四机无追加卡，协战为每回合/每场触发钩子：十字号每回合首次攻击卡命中追加 3 火力；凤凰号每回合首次受击 +3 护盾；超光速喷气威托每回合首次受击 +1 加速；凤凰巢每场首次光线攻击命中追加 8 光线。超光速喷气威托的 `spark8_cover` 复用已有卡。
- **流星技术配置（`mechs[].meteor`，`unlock` / 可选 `rearm` / `replace` / `cards`）**：`gan_wing` `rapid_fire_cannon`→`meteor_spacium_missile`；`gan_loader` `pulse_ray`→`meteor_blinger_fan`；`gan_booster` `gatling_detonator`→`meteor_spiral_wall`；`gan_strike_phoenix` `replace:["brave_crusher_ray"]`、`cards:["phoenix_strike"]`（「流星技术·凤凰强袭」，已移出初始 deck，流星窗口替换「英勇粉碎射线」）；`sakomizu_phoenix` `twin_rapid_cannon`→`meteor_blinger_fan` + `meteor_spacium_missile`，`rearm:"meteor_rearm"`；`sakomizu_phoenix_nest` `phoenix_cannon`→`meteor_phoenix_miracle`。6 台初始 deck 各 1 张 `meteor_unlock`，仅凤凰号另有 1 张 `meteor_rearm`；十字号、超光速喷气威托无 `meteor`、无解禁卡。初始 deck 不含流星专属替换卡与 `phantom_flight`；流星专属替换卡只在状态中出现，但仍列入 `special`（用于图鉴 / 特殊卡判定）；`phantom_flight` 只在状态中临时生成，不进 deck，也不在任何 `special` 列表。
- **新卡（`data/cards.json`，255→274）**：19 张新卡 id：`rapid_fire_cannon` / `pulse_ray` / `gatling_detonator` / `brave_crusher_ray` / `phoenix_strike` / `miclas_brute` / `miclas_brute_shock` / `windom_beam` / `windom_flame` / `meteor_spacium_missile` / `meteor_blinger_fan` / `meteor_spiral_wall` / `meteor_phoenix_miracle` / `spacium_warhead_volley` / `twin_rapid_cannon` / `phoenix_cannon` / `meteor_unlock` / `meteor_rearm` / `phantom_flight`。`final_meteor` 原有卡只加 `unreducible:true`；`spark8_cover` 复用。新效果类型仅 `meteor_unlock`、`meteor_rearm`（已加入 `KNOWN_EFFECTS` 并实现）；`phantom_flight` 用现有 `status_self` + `haste` 3 层。19 张新卡图已 **19/19 补齐**（375×200 / 40 色；来源 / 自检见 `card_art_samples/mirai-shingo/`）。
- **羁绊（`data/bonds.json`，81→93 个记录 = 12 组 × 普通/进阶共 24 条效果）**：`mirai_ryu` / `mirai_george` / `mirai_marina` / `mirai_midori` / `mirai_teppei` / `mirai_sakomizu` / `sakomizu_mirai` / `sakomizu_toriyama` / `sakomizu_misaki` / `sakomizu_serizawa` / `sakomizu_fujisawa` / `sakomizu_takenaka`。全部 `trigger:"passive"`、`effects:[]`、`abilityEffects:[]`，普通与进阶在 `battle.js` 按 id 硬编码并各自检查 `run.hasBond` / `hasAbility`；`sakomizu_misaki` / `sakomizu_fujisawa` / `sakomizu_takenaka` 的部分条件依赖 `isSpecialCard`（`mech.special` 口径：含解禁/二次解禁/流星专属卡，不含 `phantom_flight` / `final_meteor`）。`sakomizu_fujisawa` 普通减费不可用于 `unreducible` 卡、也不消耗机会；“远程攻击卡”口径为 `damageType` 是 `light` / `firepower` 的攻击卡。命中类钩子只统计玩家攻击卡本体段（带 `assistBonus` / `bond` / `extraDamage` 的追加伤害不会再触发）。
- **引擎实现**：
  - `Battle` 新状态 `meteorPending` / `meteorActive` / `meteorUnlockUsed` / `meteorUnlockLimit`（初始 1）/ `meteorSwapped` / `meteorPhantom` / `meteorPhantomSpent`；`meteor_unlock` 只置 pending，**下回合 `beginPlayerTurn` 才调用 `startMeteorWindow()`**；窗口覆盖该玩家回合与随后 `enemyPhase`，`endTurn` 在敌方阶段后调用 `endMeteorWindow()`（战斗胜/负、`finish` 也清理）；窗口内 `transform()` 不提前断，奥特曼阶段仍回避，敌方阶段后到期。
  - 回避：`dealDamage` 中 `meteorActive && target === this.actor` 时整次敌方攻击按闪避处理（整次只触发一次 `onDodgeSuccess(..., "meteor_technology")`）；非攻击类附带效果不取消。
  - 换卡：`startMeteorWindow()` 按“手牌 → 抽牌堆 → 弃牌堆 → 消耗堆”收集 `replace` 原实例，按 `cards` 顺序**原地改 id 轮流替换**；`cards` 多于原卡的部分只在抽牌堆补临时实例（`meteorTemp`）；`replace` 为空不生成专属卡。`endMeteorWindow()` 移除全部 `meteorTemp`、把原实例 id 恢复（含窗口内打出/变身后移堆的牌），不写回 `run.deck`；临时卡若被打进消耗堆而原卡本非消耗/能力，移回弃牌堆。
  - 幻影飞行：`startMeteorWindow()` 只建 1 个 `meteorPhantom` 实例（`temp:true`）；`ensureMeteorPhantom()` 只在同一实例不在手牌且未打出时放回，打出后 `meteorPhantomSpent` 不再补；不进入正式牌组，窗口结束清除；变身重建手牌时保留同一实例。
  - 二次解禁：`meteor_rearm` 将 `meteorUnlockLimit` 1→2（已为 2 时不再增加）；不结束当前窗口、不复制解禁牌；首次窗口结束 `endMeteorWindow()` → `restoreMeteorUnlockForExtraUse()` 把消耗/弃牌堆里的解禁牌返还手牌；第二次窗口后不返还；`canPlay` 拒绝第三次（“解禁次数已用尽”），且待机/生效期间不能再打第二张解禁；`meteor_rearm` 自身只消耗不返还。
  - `unreducible`：`cardView` 新增透传；`costOf` 对 `unreducible` 早返回基础费用，跳过空仓、单卡折扣、下一张折扣、`sakomizu_fujisawa`、优马、MAT 等全部普通减费；`meteor_unlock` / `meteor_rearm` / `final_meteor` 已标；`oncePerBattle` / `exhaust` 继续用现有字段，解禁另由 `meteorUnlockUsed/Limit` 门控。
  - 每回合首次 helper：`oncePerTurn(key)` 用 `oncePerTurnKeys` Set 去重，`beginPlayerTurn` 清空；每场首次用 `oncePerBattle(key)`；`onDodgeSuccess` 新增统一成功闪避钩子；`mirai_midori` 进阶按 `playerTurns === 4`。4 个迫水协战钩子按 `assist.id` 在命中/受击回调。
- **测试**：新增 `tests/mirai-shingo.test.mjs`（27 项：10 项流星机制 + 12 条羁绊 + 4 个协战 + 1 个真实数据全流程 smoke），`package.json` 的 `npm test` 已加入；2026-12-17 全量 **481 项全过**（engine 407 + mirai-shingo 27 + kaito 14 + codex-art 3 + update 10 + scenario 20）；`engine.test.mjs` 中羁绊/机体计数断言同步为 93 / 64。
- **已知遗留**：梦比优斯 / 佐菲的奥特曼模板与卡池未做（无 `ultra` 绑定，现状按默认迪迦回退），用户确认后补；既有 10 条被动文案/数值与既有实现口径偏差未改。

### 礼堂光 & 翔（银河 / 维克特利：机制已接，机体与羁绊未做）
`locked: true`，但 `config.ginga`、卡组与五条被动都已入库，`protagonists[].ultra = ginga`。

- 双形态是**配置驱动**的：`config.<ultra>.duo = { label, max, sides: { side: { base, up } }, fusion, fusionRequire?, switchCards }`。
  - 盖亚 / 阿古茹：label `SV`、sides `gaia`/`agul`、fusion `sv`、无 `fusionRequire`。
  - 银河 / 维克特利：label `银维`、sides `ginga`/`victory`、fusion `ginga_victory`、`fusionRequire: "ginga_strium"`。
- 入口全在 `battle.js`：`duoCfg / duoLabel / duoMax / duoSides / duoSideOf / duoForm` 取配置，`duoSwitch`（切换 + 涨槽）、`duoV2`（强化本侧）、`checkDuoFusion`（槽满 + 形态条件）、`mergeDuo`（合体换卡组）。强化状态存在 `this.duoUp[side]`，旧的 `gaiaV2 / agulV2` 已并入。
- 切换卡每回合由 `drawTigaHand` 注入（`temp: true`，不占抽牌数），卡 id 来自 `duo.switchCards`；合体后不再注入。
- 槽满时**仍允许切换但不涨槽**：合体可能要求特定形态（银河要斯特利姆），切过去才满足条件。
- 登场形态：`toward_our_dream` → `duoUp.ginga`（登场即斯特利姆，`tiga.energyMax +1`）；`beyond_yesterday` → `duoUp.victory`（维克特利登场即骑士，`drawTigaHand` +1 张）；`ocean_light` / `undying_world` 同理给盖亚 / 阿古茹 V2。
- 形态自带的加成写在 `config.<ultra>.forms[form]`：`energyBonus`（斯特利姆 / 银河维克特利 +1 能量上限，由 `refreshTigaEnergyMax()` 在登场 / 切换 / 合体时重算；回合开始回能读 `tiga.energyMax`，不再直接读 `ultraCfg.energy`）、`lightSwordPerTurn`（骑士维克特利 / 银河维克特利每回合 1 回合光剑，和 `blockPerTurn` / `dexterityPerTurn` 一起在 `beginPlayerTurn` 结算）。银河维克特利两条都继承。
- 状态类被动挂在 `addStatus` 的玩家侧分支：`light_resonance`（获得光明 → +2 能源）、`meaning_of_life`（受到石化 → 回 5% 最大耐久）；`shepardon_doll` 在 `beginPlayerTurn` 里按 `turn % 3 === 0` 给自己 1 回合光明。
- 斯特利姆借用奥特兄弟的光线：`g_specium`（银河版斯派修姆，2 费 25，**不带**千兆追击）、`s_emerium`（赛文）、`a_metallium`（艾斯，2 费 18 + 破甲，新卡）。初代自己的 `u_specium` 仍保留「能源 >3 追 `u_giga_specium`」，两张同名卡是刻意分开的。卡的 `form` 字段只是归类，不限制谁能用——盖亚的屏障卡也跨形态共用。

### 大空大地（艾克斯 / XIO）
`daichi` 已开放（`locked: false`，600 光粒子解锁），`ultra = "x"`，四机 `xio_alpha → xio_beta → xio_gamma → xio_ultimate`（XIO火枪手 → 空战马斯凯迪 → 宇宙玛斯凯迪号 → 陆上玛斯凯迪号），XIO 线 6 位羁绊（既有 3 个招募事件只覆盖山濑明日奈 / 风间渡 / 神木正太郎，新增三条暂无专属事件）。

- 形态不走 `duo`，而是 `config.x.switchGraph` 单向循环：`x → x_beta → x_zero → x`，分别由 `x_switch_beta / x_switch_zero / x_switch_base` 触发 `switch_form`；每个形态独立 `decks`。
- `battle.js` 的五个被动钩子：`gomoraCompanion`（开局与变身各 +1 护盾强化，物理 +2）、`earthNotOnlyHumans`（`isDebuffed` 判断 `statuses` 表 `type=debuff`，每次攻击伤害 +3）、`yourNameAndMine`（`addStatus` 成功施加敌方 debuff 时，用 `daichiDebuffPlayerTurn` 对 `playerTurns` 去重，每玩家回合获得 1 层 `power_draw`）、`bestFusion`（`switchForm` 成功时 +8 护盾 +1 层能源）、`lightConnectingSkyAndEarth`（`applyTurnStartPassives` 检查 3 层 `power_draw`）。
- 机体协战用通用 `assist.startStatuses` 字段，在 `start()` 首次抽牌前生效；XIO 四机逐级叠加 `power_draw / dexterity / energy`。
- 机体专属卡：`xio_scan / xio_particle_shot / xio_tactical_strike / xio_ultimate_particle`；奥特曼卡池见 `data/cards.json` 的 `x_*`。四机机体图已补齐为 `assets/art/xio_musketty.png` / `sky_musketty.png` / `space_musketty.png` / `land_musketty.png`（官方机体图抠图 + 深色场景背景），三形态共用 `ultra_x.png`。
- 2026-12-17 明日奈羁绊改写（`xio_asuna`）：普通改名「地狱训练」，`desc`「人间体体格 +1。」，`trigger:"passive"`，`effects` 直接为 `upgrade human physique +1`（由原 `abilityEffects` 移入，获得羁绊即生效）；进阶改名「和你一起追逐这个梦想」，`abilityDesc`「回合结束时，若场上怪兽大于 1，有 25% 几率给其中一只施加同战 1 回合。」，`abilityEffects:[]`，进阶效果由 engine 按 `xio_asuna` id 硬编码。`glyph「奈」` / `role「XIO 实战队员」` / `protagonist「daichi」` 不变；风间渡、神木正太郎两条羁绊未改。2026-12-17 QA 最终全量回归 **509 项全过**（engine 435 + mirai-shingo 27 + kaito 14 + codex-art 3 + update 10 + scenario 20；本轮 engine 新增 6 条明日奈测试）。
- 2026-12-17 追加 XIO 三条羁绊（`data/bonds.json` 99→102，`daichi` 羁绊 3→6）：均 `protagonist:"daichi"`、`trigger:"passive"`、`effects:[]`、`abilityEffects:[]`，由 engine 按 id 硬编码。`xio_guruman` 格尔曼博士·卡片研制（glyph「格」/ XIO 研究员）：①每回合首次使用技能卡后，获得 1 层能源；②「来了我们的奥特曼」每场战斗首次进入艾克斯奥特曼阶段时，获得 2 层炮火。`xio_sayuri` 橘小百合·XIO 协同作战（glyph「橘」/ XIO 队长）：①每回合首次攻击异常状态敌人后，获得 1 层炮火；②「不要放弃」每场战斗首次耐久低于 50% 时，获得 3 层力量和 3 层能源。`xio_rui` 高田琉依·与奥特曼的合照（glyph「琉」/ XIO 队员）：①战斗开始或变身第一回合时，抽 1 张牌；②「装有与大家合照的相框」进入奥特曼阶段时，获得 1 层护盾强化和 5 层锐视。既有 XIO 招募事件仅旧三位，新三条暂无专属招募事件。2026-12-17 QA 最终全量回归 **515 项全过**（engine 441 + mirai-shingo 27 + kaito 14 + codex-art 3 + update 10 + scenario 20；本轮 engine 新增 6 条大地新羁绊测试）；QA 独立探针 **20/20 通过**。

### 乡秀树 / 东光太郎（五条被动 + 六条羁绊已入库；杰克模板已入库并解除锁定，东光太郎奥特曼模板 / 招募事件未做）
东光太郎仍 `locked: true`，乡秀树已于 2026-12-21 解除锁定；两人的 `data/bonds.json` 12 条羁绊与战斗引擎均已接入。基础效果用 `trigger/effects` 或 `battle.js` 的羁绊钩子：

- 乡秀树（`go_hideki`）：`sakata_akiko` 秋子（开场 3 层 `power_block`；进阶第 5 回合 +1 能量并抽 1 张）、`sakata_ken` 健（`speed +1`；进阶首次跌破 50% 加 2 锐视 1 力量）、`sakata_jiro` 次郎（击败敌人回 1 能量；进阶首次受伤加 2 力量 1 加速）、`kishida` 岸田（开场 2 炮火；进阶对宇宙人 +2 / 受 -2，首次击败宇宙人抽 1 张）、`ibuki` 伊吹（开场 1 锐视；进阶多敌时每回合首次攻击卡回 1 能量）、`ueno` 上野（第 2 回合全体 5 点火伤；进阶首次跌破 65% 回 8 并抽 1 张）。
- 东光太郎（`higashi_kotaro`）：`shirahata_saori` 纱织（开场 2 力量；进阶首次使用恢复牌额外回 3 并 +1 能量）、`shirahata_kenichi` 健一（开场全体 4 伤害并自愈 3；进阶关底战第 1 回合 +1 能量）、`nambara` 南原（首次受伤回 3；进阶首次跌破 30% 全体 8 火伤 + 眩晕 1 回合）、`izumi` 森山（每回合首张炮火卡额外 2 火伤；进阶每场首张炮火卡给 1 回合光明）、`arakaki` 荒垣（开场随机一名敌人干扰 1 回合；进阶每回合首张炮火卡抽 1 张）、`kitajima` 北岛（开场 2 力量；进阶每回合首张炮火卡 +1 炮火，触发北岛在旁边额外抽 1 张）。

实现落点：`start()` 处理健一开场伤害与荒垣开场干扰；`beginPlayerTurn` 处理秋子第 5 回合、健一关底战第 1 回合、上野第 2 回合爆破；`dealDamage` / `tickPoison` 处理健、次郎、南原、上野的受伤触发与岸田的宇宙人增伤；`onEnemyDefeated(target)` 统一处理次郎回能、岸田首次宇宙人击杀抽牌和光石息吹抽 2；`healFromCard` 处理纱织；`playCard` 处理伊吹、森山、荒垣、北岛；`drawTigaHand(extra)` 给秋子手表在奥特曼阶段多抽的牌。状态仍全部使用现有状态（`power_block / strength / keen_sight / haste / weak / light` 等），没有新增状态。

### 杰克奥特曼：12 张标准牌组与奥特手镯（2026-12-21）
- `data/config.json` 新增 `jack` 模板：`hpMultiplier:2 / baseTurns:4 / baseCrit:20 / energy:3 / handSize:3 / startForm:"jack"`，`art: assets/art/ultra_jack.png`；`ultraList` 由 8 个增至 9 个（插在赛文之后），`FORM_NAME / FORM_COLOR` 补 `jack`。乡秀树补 `ultra:"jack"`，并于 2026-12-21 解除锁定（`locked:false`，移除 `lockNote`；`enabled:false` 与 600 光粒子解锁价保留，与其他已开放宿主一致）。六条羁绊事件已补入 `data/events.json`：`akiko_watch_event`（秋子）、`ken_meteor_event`（健）、`jiro_promise_event`（次郎）、`kishida_support_event`（岸田）、`ibuki_dagger_event`（伊吹）、`ueno_demolition_event`（上野），条件均为 `act:0` 且提供 `add_bond` 选项；`engine.test.mjs` 断言六条事件全部进入乡秀树的事件池。
- 2026-12-21 全羁绊事件补齐：为 8 位人间体共 45 条此前缺失的羁绊补了专属事件（东光太郎 / 千树怜 / 姬矢准 / 东马快斗 / 日比野未来 / 迫水真吾 / 凤源各 6，大空大地 3），`events.json` 由 59 条增至 104 条；现在 102 条羁绊全部有对应事件，`engine.test.mjs` 新增全量覆盖断言。
- 标准牌组（12 张）：2×`j_specium` 斯派修姆光线（1 费，13 光线）、1×`j_shinerama_ray` 希奈拉玛光线（2 费，30 光线；15 伤害/费，高于斯派修姆的 13 伤害/费）、2×`j_psycho` 奥特念力（1 费，失衡 2 回合、眩晕 1 回合并抽 1）、2×`j_meteor_kick` 流星飞踢（1 费，11 物理）、2×`j_chop` 奥特手刀（1 费，7×2 物理）、2×`j_ultra_eye` 奥特之眼（1 费，获得 2 层锐视）、1×`j_bracelet` 奥特手镯（0 费，`exhaust:true`）。
- 奥特手镯：获得 6 力量 / 6 能源 / 6 炮火；本场战斗向 `piles.tigaDraw` 加入 `j_spark_flash`（火花一闪：1 费，13 光线 + 抽 1）、`j_spear`（奥特长矛：1 费，17 物理 + 1 装甲破损）、`j_shield`（奥特盾牌：1 费，17 护盾）；最后 `lose_turn` 2（消耗 2 持续回合，可能因此熄灭）。为了先完成强化/加牌再判负，`lose_turn` 放在效果数组最后。
- 新效果 `add_cards_to_tiga_deck`（`battle.js` 的 `applyEffects` + `addCardsToTigaDraw`），已登记到 `data.js` 的 `KNOWN_EFFECTS`；只写战斗内抽牌堆，不进局外牌组。用户原话「卡斯卑修姆光线」按项目既有译名写作「斯派修姆光线」。

### 艾斯奥特曼：5 回合 / 1.6 倍耐久、三系技能与两条追击（2026-12-21）
- `data/config.json` 新增 `ace` 模板：`hpMultiplier:1.6 / baseTurns:5 / baseCrit:20 / energy:3 / handSize:3 / startForm:"ace"`，`art: assets/art/ultra_ace.png`；`ultraList` 加入艾斯，`FORM_NAME / FORM_COLOR` 补 `ace`。北斗星司补 `ultra:"ace"` 并解除锁定（`locked:false`，移除 `lockNote`；`enabled:false` 与 600 光粒子解锁价保留）。
- 13 张标准牌组：2×`ace_chop` 奥特手刀（1 费，12 物理）、1×`ace_spin_kick` 旋转飞踢（2 费，9×2 物理 + 失衡 1）、1×`ace_blade` 艾斯之刃（3 费，26 物理）、2×`ace_vertical_guillotine` 垂直断头刀（1 费，10 火力 + 破甲 1）、1×`ace_horizontal_guillotine` 水平断头刀（2 费，全体 12 火力）、1×`ace_ultra_guillotine` 奥特断头刀（3 费，28 火力）、2×`ace_punch_laser` 冲击镭射（1 费，11 光线）、1×`ace_metallium` 梅塔利姆光线（2 费，22 光线 + 破甲 1）、1×`ace_timer_shot` 计时器射击（3 费，32 光线）、1×`ace_ultra_hole` 奥特之孔充能（3 费，`exhaust:true`）。
- 奥特之孔充能：`max_hp_pct` 20（最大耐久 +20%，当前耐久同量提高）、获得 1 层现有「光能」状态 `ultimate_ray_charge`、最后 `lose_turn` 1（消耗 1 持续回合）。`ultimate_ray_charge` 说明同步补充艾斯用途；它仍是原有不衰减状态，不是新增状态。
- 追击：`ace_metallium` → `ace_fivefold_light`（宇宙五重光，物理，5×6，`require:{form:"ace",status:"ultimate_ray_charge"}`；追击卡自身 `consume_status` 失去光能）；`ace_ultra_guillotine` → `ace_supreme_guillotine`（究极断头刀，炮火，2×14，`require:{form:"ace",enemyStatus:"vulnerable"}`）。`resolveFollowup` 新增 `enemyStatus` 判定：在出牌前快照目标是否拥有对应状态；即使目标被本卡击倒，只要出牌前有装甲破损仍会追击并转火存活敌人（原「目标击杀后不追击」的问题已修）。
- 新效果 `max_hp_pct` 已登记 `KNOWN_EFFECTS`；两张追击卡均 `hidden:true / unplayable:true`，由 `followupSection` 在图鉴展示。`engine.test.mjs` 新增 1 条艾斯测试（初始 5 回合 / 1.6 倍耐久、奥特之孔、两条追击及无光能/无破甲边界）。

### 泰罗奥特曼：4 回合 / 2.1 倍耐久、奥特炸弹与宇宙奇迹光线（2026-12-21）
- `data/config.json` 新增 `taro` 模板：`hpMultiplier:2.1 / baseTurns:4 / baseCrit:20 / energy:3 / handSize:3 / startForm:"taro"`，`art: assets/art/ultra_taro.png`；`ultraList` 加入泰罗，`FORM_NAME / FORM_COLOR` 补 `taro`。东光太郎补 `ultra:"taro"` 并解除锁定（`locked:false`，移除 `lockNote`）。
- 11 张标准牌组：2×`taro_swallow_kick` 燕式飞踢（2 费，7×3 物理）、1×`taro_strium_beam` 斯特利姆光线（3 费，22 光线 + 1 回合爆发）、1×`taro_ultra_bomb` 奥特炸弹（3 费，全体 35 物理 + `lose_hp_pct` 15）、1×`taro_atomic_punch` 原子拳击（2 费，20 物理）、1×`taro_tornado` 奥特龙卷风（1 费，全体 8 物理）、3×`taro_punch` 奥特拳击（1 费，5×3 物理）、2×`taro_chop` 奥特手刀（1 费，12 物理）。
- 新效果 `lose_hp_pct`（主动失去最大耐久百分比，最小 1 点，走 `markPlayerHpLoss` / `tryYamatoLowHpBonds`，不会触发受击类被动）已登记 `KNOWN_EFFECTS`；`taro_ultra_bomb` 使用 `damage_all` + `lose_hp_pct:15`。
- 追击 `taro_cosmic_miracle` 宇宙奇迹光线（隐藏追击卡，0 费，全体 25 光线）：由 `taro_strium_beam` 触发，`require:{form:"taro",fourBrothersPassive3:true}`。`Run` 新增 `fourBrothersPassive3`（随存档往返）；`main.chooseBonds` 用 `meta.js` 的 `fourBrothersPassive3Ready(meta, db)` 计算：早田 / 诸星 / 乡 / 北斗全部解锁且各自至少 3 条被动。`resolveFollowup` 新增 `fourBrothersPassive3` 条件。`engine.test.mjs` 新增 1 条泰罗测试（4 回合 / 2.1 倍耐久、奥特炸弹、无/有四兄弟条件的斯特利姆光线、存档往返与 meta 条件）。

### 雷欧奥特曼：2 回合 / 1.8 倍耐久、无视防御手刀与雷欧兄弟光线（2026-12-21）
- `data/config.json` 新增 `leo` 模板：`hpMultiplier:1.8 / baseTurns:2 / baseCrit:20 / energy:3 / handSize:3 / startForm:"leo"`，`art: assets/art/ultra_leo.png`；`ultraList` 加入雷欧，`FORM_NAME / FORM_COLOR` 补 `leo`。凤源补 `ultra:"leo"` 并解除锁定（`locked:false`，移除 `lockNote`；`enabled:false` 与 600 光粒子解锁价保留）。
- 12 张标准牌组：2×`leo_flying_kick` 雷欧飞踢（2 费，22 物理，无视护盾）、2×`leo_spin_kick` 回旋飞踢（1 费，6×2 物理）、2×`leo_nunchaku` 双截棍打击（2 费，5×4 物理）、2×`leo_chop` 手刀切割（1 费，11 物理，无视防御）、1×`leo_windmill` 风车回旋（3 费，28 物理）、1×`leo_flash` 雷欧闪光（2 费，24 光线）、2×`leo_energy_ball` 能量光球（1 费，12 光线）。
- 手刀切割的 `damage` 效果新增 `ignoreDef:true`：`tigaAttack` 与 `vehicleDamage` 均支持 `opts.ignoreDef`，只无视防御、不强破护盾；`vehicleStrike` / `damage` case 已透传 `ignoreDef`。`damage` 效果同时支持静态 `pierce:true`；雷欧飞踢用其无视护盾（不消耗被无视的护盾），`hit` 时 `canBlock=false`。
- 雷欧兄弟光线 `leo_brother_ray`：隐藏追击卡，0 费，30 光线，`repeatable:true`，`bondTrigger` 文案；不进入 `followupUsedThisBattle`。在 `applyMiraiShingoHitBonds` 的 `ohtori_astra` 进阶分支每次触发并追加 8 羁绊伤害后，`rng.next()*100 < 20` 即调用 `triggerFollowupCard('leo_brother_ray', target)`；可每回合重复触发。`resolveFollowup` 尾部抽成 `triggerFollowupCard(cardId, target)` 供普通一次性追击与雷欧这条可重复追击复用。图鉴 `followupSection` 支持 `bondTrigger` 文案与 `repeatable` 说明。
- `engine.test.mjs` 新增雷欧测试（2 回合 / 1.8 倍耐久、手刀在 10 防御下仍打满 11、20% 强制命中追击、下一回合再次触发、未命中 20% 不追击）。

### 春野武藏（高斯奥特曼）：单向四形态、日蚀 -2 与 execute_low_hp（2026-12-21）
- 数据：`config.cosmos`（hpMultiplier 2 / baseTurns 4 / baseCrit 20 / energy 3 / handSize 3 / startForm luna / art ultra_cosmos.png / switchGraph luna→corona→eclipse→future，future:[]；无 switchRamp）。`ultraList` 尾部追加 cosmos（共 13 个），`FORM_NAME/COLOR` 补 luna/corona/eclipse/future；春野武藏加 `ultra:"cosmos"`、`locked:false`、移除 lockNote，保留 enabled:false / unlockCost 600 / 五条被动。**`mechs: []` 仍未变**：选人后 Run 回退全局首机，不能试用（canTrialHost 因 mechs 空为 false）；没补机体线是遗留。
- 四套各 9 张牌组；新卡 = 9 张填充 + 3 张形态切换 + 3 张专属。`cosmos_form_corona`（2 费，exhaust，switch→corona）、`cosmos_form_eclipse`（2 费，exhaust，switch→eclipse，followup `cosmos_form_future`，require `{advancedBond:'musashi_fujiwara', form:'eclipse'}`）、`cosmos_form_future`（0 费，hidden+unplayable，不进任何 deck/extraCards）。未来牌组只放 `cosmos_future_smash`，不放克兹缪姆和任何切换卡。
- `resolveFollowup` 新增 `advancedBond`：`run.hasBond(id) && hasAbility(id)` 同时满足；仍走 `followupUsedThisBattle`（start 清空、transform/switchForm 不清）；主效果 switchForm→eclipse 之后才检查 `require.form:'eclipse'`，再触发未来切换。
- `formTurnCost(form)` = `Math.max(1, ultraCfg.forms?.[form]?.turnCost ?? 1)`；`endTurn` 自然递减改为 `Math.max(0, turnsLeft - formTurnCost())`，只有日蚀 `forms.eclipse.turnCost:2`；不动 lose_turn / enemy drain。统一谓词 `isLastTigaRound()`（`phase==='tiga' && turnsLeft <= formTurnCost()`）替换全部旧的「最后一回合」硬编码：cosmos_truth、yazumi 进阶增伤、chigusa_nagi 进阶命中回血、mat_salute 末回合 1 费、`countdownActive()`（life_countdown 的 +5 / 受伤翻倍 / 炙蚀翻倍）。日蚀 turnsLeft=2 触发、turnsLeft=3 不触发、月神等普通形态仍等价于 `<=1`（QA Y-1 修复）。`tiga.roundNo`（transform 设 1，每次自然 endTurn 后 +1）只用于日志，无规则依赖；turnsMax 不变。
- `execute_low_hp`（KNOWN_EFFECTS 已注册；needsTarget 对 `scope !== 'all'` 为 true；describeEffects 有兜底）：字段 thresholdPct / scope('single'|'all') / requireStatus('ally'|null) / excludeBoss / advancedOverride。`Battle.executionProfile` 仅当 `run.hasBond(ov.bond) && hasAbility(ov.bond)` 时返回 `{...e, ...ov}`；`isExecutionBossProtected` = encounter.kind boss/final 或 `db.enemies.get(tid).boss`（同 believe/retreatWeak）；`executionEligible` 用 `hp*100 < maxHp*thresholdPct` 严格比较、检查 requireStatus 层数 >0；`defeatEnemyDirectly` 置 hp=0/alive=false → fx execute+death → itsFreeStun → onEnemyDefeated，applyEffects 循环后 checkEnd。不走 dealDamage，护盾 / 防御 / 暴击不参与，不产生 damage fx。
- 卡：`cosmos_moonlight_wave` 3 费 skill（base single / excludeBoss:true / 无 requireStatus；advancedOverride scope all / excludeBoss:false / requireStatus:null，包含关底 Boss）；`cosmos_kuzumiu_ray` 3 费 30 光线，effects 顺序 damage→execute（base all / excludeBoss:true / requireStatus ally；adv override all / 无 ally / 仍 excludeBoss:true）；`cosmos_future_smash` 3 费 36 光线、45% 严格、scope all / ally / excludeBoss:true，无 advancedOverride / followup / 专属标签，绝不享受卡欧斯②或克兹缪姆专属加成（通用光线加成仍生效）。`Battle.viewCard` 在同时有 bond+ability 时用 override 字段改 effects/target/text；`cardView` 保持静态基档。目前不存在「克兹缪姆专属伤害加成」钩子，以后有也只能显式按 `view.id==='cosmos_kuzumiu_ray'`，不要按名称 includes / 共享标签。
- 数据：bonds 追加 6 条（musashi_hiura / kazeki / doihara / morimoto / fujiwara / chaos；全部 protagonist haruno_musashi、trigger passive、effects/abilityEffects []，desc / abilityName / abilityDesc 齐全）；events 追加 6 条（hiura_bond_event 等，act:0，有 add_bond 选项）；bondList 102→108、events 104→110。六条羁绊的运行时钩子中**本轮只实装 `musashi_chaos` ② 与 `musashi_fujiwara` 进阶（followup）**；其余 ①②、卡欧斯① 下一轮 worker 做（文案已在数据里）。
- 已更新 engine.test 的 bondList 108 + playable 白名单加 haruno_musashi；独立验收 xio-daichi 的旧三条切片（99..102）/ xio-asuna / mirai-shingo / ohtori 的 102→108；chester 的 ultraList 12→13 及期望名单加高斯。`tests/cosmos-forms.test.mjs` 19 项并入 npm test，覆盖 P0 数据契约 / 切换图 / 追击 / turnCost / cosmos_truth / execute_low_hp / 卡欧斯② / 未来重击隔离。
- 测试（2026-12-21）：逐文件直跑 engine 462 + mirai-shingo 27 + kaito 17 + codex-art 3 + update 10 + scenario 20 + redeem 9 + cosmos-forms 19 = **567 全过**；`node --test` 在本机沙箱 spawn EPERM。独立验收 xio-daichi 20、xio-asuna 15、mirai-shingo-acceptance 38 通过；`ohtori-bonds-acceptance` 仍有 2 项与本次无关的旧断言失败（A2 凤源仍锁定、D7 阿斯特拉数值，前序 worker 解锁/改数值后未更新该脚本）。
- **羁绊运行时（2026-12-21 第二批，10 个钩子）**：`battle.js` 顶层 `MUSASHI_DEBUFF_POOL = ['weakness','stall','power_drain','out_of_ammo']`（不含 `weak`）。新方法：`applyMusashiTurnBonds()`（在 `applyTurnBonds` 末尾，已有能量初始化与炙蚀 tick 之后）、`applyMusashiEndTurnBonds(actor)`（`applyEndTurnBonds` 末尾）、`applyMusashiCardUseBonds(view, category, check)`（`playCard` 的 Kaito / Mirai-Shingo 卡牌使用后钩子之后，check 是本张 `canPlay` 的 `{cost}`）、`onMusashiAllyApplied(target)`（`addStatus` 真正写入成功后的尾部：`key==='ally' && amount>0 && target 非 v/tiga && alive!==false && !enemyPhaseRunning` 时才调用）。另在 `onDodgeSuccess` 尾部（fields.oncePerTurnKeys 有 key 才 short-circuit）与 `onFuelExhausted` 的 `tryZatDragonFuelRecover` 后、`entrustedRedemption` 早退前接钩子。
- 口径：① 日浦：`phase==='vehicle' && rng.next()*100<30 → v.energy += 1`（不是 status energy；不改 energyMax；补给回合早退不触发）；进阶 `applyEndTurnBonds` 里 `!usedAttackCardThisTurn && rng.next()*100<50 → addStatus(actor,'dexterity',2)`（机体 / 奥特曼均可）。② 风吹：`category==='attack' && oncePerTurn('musashi_kazeki_first_attack')` 后 `rng.pick(['strength','energy','firepower'])` +2（`oncePerTurn` 先占位、必给；在本卡 `applyEffects` / 追击之后，不影响触发它的本卡伤害；多段 / 追击只一次）。进阶在 `onDodgeSuccess`：`target===this.actor && hasBond && hasAbility && !oncePerTurnKeys.has('musashi_kazeki_light') && rng.next()*100<30 → addStatus(target,'light',1)`，成功才 add key（`oncePerTurnKeys` 由 `beginPlayerTurn` / `transform` 清空，跨变身自动重置；首次失败可继续掷；负速度逐段 miss 不经过该钩子）。
- ③ 土井原：① `hasBond && oncePerTurn('musashi_doihara_first_card') && rng.next()*100<40 → drawCards(1)`（先占位后掷，失败也消耗；对任意类别、canPlay 拒绝不算、手牌满仍消耗机会）；② `hasBond && hasAbility && check.cost===3 && oncePerTurn('musashi_doihara_cost3') && rng.next()*100<25 → actor.energy += 1`（先筛 3 费再占首次；2/4 费不消耗；折扣后 check.cost 2→不触发、4→3 触发；不封顶；不写 status energy）。④ 森本：① `onFuelExhausted` 内 `hasBond('musashi_morimoto') && rng.next()*100<40 → addStatus(this.v,'firepower',3)`（全来源统一，0→0 不调钩子；endTurn 的 decay 在它之前所以当回合不衰减；变身继承）；② `applyMusashiTurnBonds` 的 tiga 分支 `maxHp>0 && hp*100 < maxHp*35 && hasBond && hasAbility && rng.next()*100<30 → addStatus(tiga,'burst',1)`（严格 <；在炙蚀 tick 后用当前耐久；energyMax 是 getter，已获得的本回合能量不回溯）。
- ⑤ 藤原：① 在 `onMusashiAllyApplied` 先 `oncePerTurn('musashi_fujiwara_ally_first')`（只有成功到达 addStatus 尾部才调，故失败 / 免疫 / 减到 0 / 死亡 / 玩家自身 / 敌方阶段均不消耗），成功后对 `[...aliveEnemies()]` 每名独立 `rng.pick(POOL)` 并 `addStatus(e,key,2)`（含刚施加同战的目标）。② `hasAbility` 时每次成功对 `aliveEnemies().filter(e=>e!==target)` 每名独立 `rng.pick(POOL)` 并 `addStatus(e,key,1)`；① 已触发过不阻止②；①②同次先①后②（3 敌首触发 = 3+2=5 次 pick）；`musashiAllyProcDepth` try/finally 防重入。⑥ 卡欧斯：`hasBond('musashi_chaos')` 时（两阶段、在 `applyMusashiTurnBonds`）先看 `aliveEnemies().length`，有敌才 `rng.next()*100<20`，再 `rng.pick(alive)`、`addStatus(target,'ally',1)`（失败不 pick；每回合独立；无敌人不掷）；② 仍走 `executionProfile` 的 `advancedOverride`，不要另写重复钩子。
- 测试：新增 `tests/cosmos-bonds.test.mjs` 12 项（并入 `package.json` 的 test）：覆盖六条 passive 数据契约、卡欧斯② hasBond+hasAbility 回归、10 个钩子的阈值边界（0.2999/0.3 等）、首次占位失败不补判、风吹② 成功才占、多敌独立 pick（3 敌 5 次）、状态池映射不含 weak、被力量抵消 / 被 maxStacks 挡下不消耗首次、敌阶段/玩家/死亡目标排除、0→0 燃油、炙蚀 tick 后再判 35%、行动能量不封顶、变身 / 新回合重置。实跑：`node tests/cosmos-bonds.test.mjs` **12/12 全过**；默认测试逐文件直跑 engine 462 + mirai-shingo 27 + kaito 17 + codex-art 3 + update 10 + scenario 20 + redeem 9 + cosmos-forms 19 + cosmos-bonds 12 = **579 全过**（`node --test` 在本机沙箱仍 spawn EPERM；`ohtori-bonds-acceptance` 此前的 2 项旧失败不属本轮）。

### 乡秀树 / 北斗星司＆南夕子：四阶机体路线（2026-12-16）

两条路线各有 4 台机体；本条记录时没有新增奥特曼模板和招募事件（2026-12-21 补上杰克、艾斯、泰罗模板；乡秀树与北斗星司已解除锁定）。机体配置在 `data/config.json` 的 `mechs`，原有人间体五条被动未改；新专属卡在 `data/cards.json`，均登记进对应机体的 `special`，初始卡组按设计表写入。

- 乡秀树：`mat_jiro` 杰罗号 → `mat_airo1` 爱罗一号 → `mat_airo_space` 宇宙爱罗号 → `mat_airo2` 爱罗二号。专属卡 `napalm` / `water_jet` / `warhead` / `laser_rocket`；字段 `warheadModes` 放在宇宙爱罗号 assist 上。
- 北斗星司＆南夕子：`tac_fighter` 防卫军战机 → `tac_airo` TAC爱罗号 → `tac_space` 宇宙号 → `tac_eagle` 鹰号。专属卡 `red_flash` / `special_laser` / `supersonic` / `rocket_barrage`。
- 协战钩子：`tryMatRocket` 在 `endTurn`；`tryMatJeepSupport` / `tryTacOilTruck` / `tryTacPanther` 在 `dealDamage`；`tryTacEagleShot` 在 `dealDamage` 末尾累计命中并在 6 层时追加 12 光线；`applyTurnAssist` 之外的 `airo1` 精度减免、`tac_platypus` 全中炮火在 `playCard`；`warhead_effect` / `next_multi_hit_no_decay` 在 `applyEffects`。
- 宇宙爱罗号的弹头切换是独立操作：`Battle.canSetWarhead / setWarhead`，`main.setWarhead` 接 UI，按钮在战斗左栏；`Battle.viewCard` 让「加装弹头」实时显示当前模式。鹰号的 `tacEagleCharge` / `tacEagleFiredThisTurn` 在战斗左栏显示充能进度。
- 联排火箭弹用 `damage.retargetLowest` 与原 `hitChance(i)` 连续计数，确保转火不重置命中衰减，也只让实际击杀段的溢出伤害进入北斗的 `grudge`。
- 本批 8 台机体与新卡图均已补齐（机体图见 `data/config.json` 的 `mechs[].art`，卡图见 `cards.json.art`）；全 64 台机体 64/64 均有 `art`。

### 东光太郎 / 凤源：四阶机体路线（2026-12-16）

两条路线各有 4 台机体，均保留 `locked: true`，没有新增奥特曼模板和招募事件。机体配置在 `data/config.json` 的 `mechs`，新专属卡在 `data/cards.json`，初始卡组按设计表写入；两名角色原有五条被动未改。

- 东光太郎：`zat_andromeda` 安德罗米达 → `zat_tsubame` 燕子号 → `zat_condor` 神鹰号 → `zat_whale` 天鲸号。新卡 `photon_beam` / `aerial_flip` / `heat_ray` / `box_missile` / `grapple`；神鹰号与天鲸号初始卡组复用了已有的 `napalm`。
- 凤源：`mac_f106` F-106战斗机 → `mac_3` 麦基三号 → `mac_2` 麦基二号 → `mac_1` 麦基一号。新卡 `missile_cluster` / `self_destruct` / `mac2_separate` / `mac2_combine` / `mac2_laser_missile` / `mac2_wide_strike` / `photon_engine` / `uranium_load` / `un105x_bomb`。
- 东光太郎钩子：`tryZatDragonFuelRecover` 由 `onFuelExhausted` 调用，回收牌带 `keepThroughRefuelTurn`，在补给回合的弃牌阶段保留；`tryZatPatrolMiss` 插在 `damage` / `damage_all` / `damage_random` 的未命中分支；`tryZatCondorPoison` 在 `addStatus` 成功施加炙蚀后触发并用 `enemyPhaseRunning` 排除敌方阶段；`tryZatChemLab` 在 `dealDamage` 玩家攻击命中后检查敌人减益种类，随机抽 `type === 'skill'` 的牌并写入该实例的 `discount / discountTurn`，由 `costOf` 消费。`next_attack_dodge` 把闪避次数压入 `nextEnemyDodgeChances`，`enemyAct` 对整次敌方攻击判定一次；`aerial_flip` 的回合结束失效由 `beginPlayerTurn` 清空。
- 凤源钩子：`tryMacSortie` 在 `beginPlayerTurn` 第 2 回合开始时按 `run.bonds.length` 计算羁绊伤害；`tryMacMoleQueue` 在 `dealDamage` 玩家被敌方攻击单次损失 ≥10 时排队一张临时 `evade`；`tryMacSharkShield` 位于 `endTurn` 的 `kingMiracle` 之前；`photon_engine` 与 `self_destruct` 通过卡片字段 `minFuel` / `minHp` 在 `canPlay` 判定（`self_destruct` 的 `lose_hp` 直接扣耐久，避免触发受伤被动）。
- 麦基二号：`mac2_switch` 走 `Battle.switchMac2Form`，同时给 `run.deck`、手牌、抽牌堆、弃牌堆与当前正在打出的牌做双向替换（当前牌由 `playingCard` 单列）；`Run.mac2Form` 进入存档，`Battle` 构造时读取，`Run.supplyOptions` 按形态调整本机牌池。`mac2_heli` / `mac2_cross` 映射在 `mac2HeliUsedThisTurn` / `mac2CrossUsedThisTurn` 中每回合各限一次；分离协战按 `cardHitTargetsThisCard` 统计本张卡实际命中的不同敌人。`assistSeparated` 只在运行时由 `get assist` 返回，图鉴与选人页展示两种协战。
- 麦基一号：`macUraniumLoaded` 在战斗内保存，战斗左栏 `assistExtraPanel` 显示已装填 / 未装填；`un105x_poison` 在 3 层与 6 层之间切换并消耗装填。`photon_engine` 的 `fuel -1` 仍走现有 `fuel` 效果，不会补回能量或跳过补给规则。
- 本批 8 台机体与新卡图均已补齐（机体图见 `data/config.json` 的 `mechs[].art`，卡图见 `cards.json.art`）；全 64 台机体 64/64 均有 `art`。

### 凤源六组羁绊（2026-12-17；2026-12-21 已实装雷欧并解锁）

`data/bonds.json` 追加 6 条（93→99，`protagonist:"ohtori_gen"`），每条含普通 `desc` 与进阶 `abilityDesc`，共 12 条效果（`trigger:"passive"`、`effects:[]`、`abilityEffects:[]`）。当时凤源仍 `locked:true`、`enabled:false`、无 `ultra` 字段 / 模板、无招募事件；五条被动与四阶机体未改。用户只要求实装六组羁绊，未要求解锁。2026-12-21 已补 `ultra:"leo"`、雷欧模板与卡组并解除锁定，详见上方雷欧奥特曼节。

- `ohtori_moroboshi` 诸星团·赛文已经不在了：①战斗开始 2 层锐视；②每场首次耐久 <30% 时 10 护盾。
- `ohtori_momoko` 山口百子·梦见你来救我：①每回合首次防御卡后 +1 锐视；②每回合首次受击后 +3 护盾。
- `ohtori_tooru` 梅田通·保护妹妹的男子汉：①战斗开始 3 护盾；②每场首次耐久 <50% 时 +3 力量。
- `ohtori_kaoru` 梅田香·娇惯不是真的同情：①每场首次实际受到不良状态后 +1 力量；②自身耐久 <50% 时，每回合开始 +3 护盾（不再是受击瞬间的一次性 +5）。
- `ohtori_takeshi` 野村猛·俱乐部的同好：①每回合首次攻击卡命中后 +1 锐视；②每场首次特殊卡命中时 +5 羁绊伤害并获得 2 层炮火。
- `ohtori_astra` 阿斯特拉·幸免于难的弟弟：①战斗开始 1 层护盾强化；②进入奥特曼阶段后每回合首次攻击卡命中 +8 羁绊伤害（每回合一次，非每场一次）。
- 实现（`battle.js`；沿用并扩展既有“未来 / 迫水”钩子函数）：
  - `applyMiraiShingoStartBonds()`（`start()` 中 `beginPlayerTurn(true)` 之后）：`ohtori_moroboshi`① 开局 `keen_sight+2`；`ohtori_astra`① 先加 `dexterity+1`，`ohtori_tooru`① 再 `gainBlock(3)`，所以两普通同时持有开局盾为 4（护盾强化对开局护盾生效，且不会被回合开始清零）。
  - `applyMiraiShingoCardUseBonds()`：`ohtori_momoko`① 防御卡后 `keen_sight+1`（`oncePerTurn("ohtori_momoko_defense")`）。`applyMiraiShingoAttackedHooks()`：`ohtori_momoko`② 每回合首次受击后 `gainBlock(3)`（`oncePerTurn("ohtori_momoko_attacked")`；完全格挡算受击，闪避不算）。
  - `addStatus` 玩家侧末尾：`ohtori_kaoru`① 实际施加 debuff 后 `strength+1`（`oncePerBattle("ohtori_kaoru_debuff")`；免疫 / 抵抗 / 减到 0 提前返回不触发）。
  - `applyMiraiShingoHitBonds()`：`ohtori_takeshi`① 每回合首次攻击卡命中 `keen_sight+1`（`ohtori_takeshi_hit`）；`ohtori_takeshi`② 每场首次 `isSpecialCard(view)` 命中追加 5 羁绊伤害并获得 2 层炮火（`ohtori_takeshi_special_hit`；非 special 命中不消耗机会；多段只一次、`bond:true` 不递归）；`ohtori_astra`② 仅 `phase==='tiga'` 且 `view.type==='attack'`，每回合首次命中追加 8 羁绊伤害（`ohtori_astra_tiga_hit`；机体阶段命中不消耗机会）。
  - `checkOhtoriLowHp(target)`：由 `markPlayerHpLoss`（攻击 / 直接损失 / 炙蚀等统一入口）调用，以当前 `actor`（机体或奥特曼）的 HP 判定，严格 `<30%` / `<50%`；每个效果每场一次（`oncePerBattle` key），同一击跨过多个阈值可分别触发；`ohtori_moroboshi`② 10 盾、`ohtori_tooru`② +3 力量。`ohtori_kaoru`② 已改为 `applyTurnStartPassives` 中判定：自身耐久低于 50% 时每回合开始获得 3 点护盾（不再在受击瞬间触发）。进阶效果均需 `hasAbility(id)`，仅持普通 bond 不触发（测试覆盖）。
- **测试（2026-12-17）**：`tests/engine.test.mjs` 新增 9 条（开局 / 低耐久阈值 / 每回合首次 / 实际 debuff / 特殊卡命中 / 奥特曼阶段 / 进阶未解锁），`node --test tests/engine.test.mjs tests/mirai-shingo.test.mjs` → **456 项全过**（engine 429 + mirai-shingo 27）；`engine.test.mjs` 的 `bondList.length` 断言同步为 99。 含前序凤源「奥特之王的奇迹」修复后全量 `npm test` **503 项全过**（engine 429 + mirai-shingo 27 + kaito 14 + codex-art 3 + update 10 + scenario 20；该时点快照，最新全量 509 项见上文明日奈条）。

### 仅实装被动的十三位（角色仍锁定）
红凯 `hong_kai` / 朝仓陆 `asakura_riku` / 伊栗贺令人 `izuka_reito` / 凑活海 & 凑勇海 `minato_katsumi_ishami` / 工藤优幸 `kudo_yuki` / 夏川遥辉 `natsukawa_haruki` / 真中剑悟 `manaka_kengo` / 明日见奏大 `asumi_kanata` / 飞世优马 `hiyoshi_yuma` / 比留间弦人 `biruma_gento` / 朝日胜人 `asahi_katsuto` / 神乐元气 `kagura_genki` / 光石息吹 `mitsuishi_ibuki`：六十五个被动已写入 `passiveInfo` 并接上引擎，但十三人仍是 `locked: true`、`mechs: []`，没有机体、奥特曼模板、卡组、羁绊或事件。

- 红凯：`secondRateJustice / holdingYourHand / exorcismHarmonica / lendMeYourPower` 在 `battle.js`；`only_eternal_is_love` 在 `Run.syncBondMaxHp()`（招募、进阶、装甲升级、事件改最大耐久时同步）。`lend_me_your_power` 按已解锁进阶能力的羁绊人数计，切换形态后缓存到下一张攻击卡。
- 朝仓陆：`test_tube_hero` 在 `Run` 构造器（最大耐久 ×1.1）和 `critBonusShared`（+5%）；`cantJustStandBy`、`dongShine`、`fateIsMine`、`dontUseMyFather` 在 `battle.js`。首次暴击、每战首次归零（机体 / 奥特曼分开）均记录在战斗实例上。
- 令人：`busy_worker` 在 `Run.afterBattleRepair()`；`two_ten_thousand_years` 在 `Run.speedTotal`、变身时的 `tiga.speed` 与统一加伤入口；`family_not_weakness` 在 `dealDamage`；`no_limits` 在 `playCard`（复制卡牌视图给首个伤害效果 +1 段）；`but_i_still_go` 在 `dealDamage` 统计实际耐久伤害次数，第 6 次触发一次全体 5 伤。
- 凑家兄弟：`dye_me_my_colors` 在 `playerDamageBonus`（物理 / 光线每段 +2）；`ultraman_scorecard` 在 `playCard`（每回合首次防御卡后缓存，下一张攻击卡额外 5 点追击）；`sister_and_witch` 在 `endTurn`（攻击卡 / 防御卡使用标记在 `playCard`，结算放在 `decayStatuses` 之后）；`because_we_are_ultraman` 挂在 `switchForm` 末尾（首次切换后 5 护盾 + 补抽 1 张，补抽用 `drawOneTigaCard`）；`three_siblings_together` 用 `lastCardCategory` 识别相邻的攻防卡，在出牌后恢复 1 点能量并给 2 力量 2 能源。
- 工藤优幸：`three_person_squad` 在 `start()` 给机体 2 层力量 / 能源 / 炮火（变身继承）；`sage_of_strength`、`overlord_of_wind`、`hero_of_light` 在 `applyElementCardPassive`（出牌结算后按攻击卡伤害类型加状态，首次多段攻击给 1 层加速）；`four_person_squad` 在 `applyFourPersonSquad`，机体与奥特曼回合都在能量初始化后触发，三状态齐备时 +1 点额外能量与 1 回合光明。
- 速度：新增 `playerSpeed()`，把玩家的「加速 / 凝滞」纳入机体与奥特曼的有效速度；`actorSpeed()` 也计入这两种状态，因此「风之霸者」的加速会影响后续速度判定。
- 夏川遥辉：`secret_karate` 在 `playerDamageBonus`（物理每段 +3）；`captain_training` 在 `Run.upgradeCost`（人间体费用 ×0.8，机体不受影响）；`warriors_fighting_style` 在 `dealDamage`（每场首次光线攻击命中存活敌人后给 2 层装甲破损）；`needle_of_universe` 在 `start()` 给 4 层锐视、`triggerNeedleOnCrit` 在每回合最多 3 次暴击时给力量；`last_hero` 在 `applyLastHeroTransformBonus`（`transform()` 的回合初始化之后，按三项人间体强化总和每满 3 级给 1 力量 1 能源 5 护盾）。
- 真中剑悟：`smile_smile` 在 `Run.afterBattleRepair()`（战末机体耐久 <40% 时额外 +3% 最大耐久）；`you_are_light` 在 `playerDamageBonus`（光线每段 +3）；`still_human` 在 `applyStillHumanEnergy`（回合开始有 debuff 时 +1 点额外能量，在花解减益之前判定）；`true_ultraman` 在 `dealDamage`（被敌方攻击击破护盾时给 1 回合光明）；`smiling_flower` 在 `applySmilingFlower`（增益 + 减益同存时解一种减益并给 1 回合爆发，`smilingFlowerCount` 每战最多 2 次，回合初始化后调用）。
- 明日见奏大：`pancake_hard` 在 `Run.rewardFor(node, repaired)`（`main.js` 传入 `!rescued`，只有实际发生战地维修时 +50 经费）；`brave_warrior` 在 `playCard` 设置攻击卡上下文、`addStatus` 统计成功施加的 debuff，每张攻击卡返还 1 点能量；`entrusted_redemption` 在 `onFuelExhausted`，由回合燃料扣减与敌方 `drain` 把燃料降到 0 时调用；`cross_tragedy` 在 `onFuelRefilled`，在补给回合完成与 `race_not_over` 免费补给时调用；`shine_shine` 在 `Run.rescueLimit`（`rescueCount` 默认上限 1，额外 +1，存档已持久化）。
- 飞世优马：`believe_first` 在 `playCard`（每回合首次 0 费牌抽 1）；`luna_solis` 在 `applyTurnStartPassives`（回合开始随机力量 / 能源 / 炮火 +1）；`release_imagination` 在 `endTurn` 的 `applyReleaseImaginationEndTurn`（未用能量每点随机换 1 回合弹药充足 / 爆发 / 光剑）；`my_givas` 在 `playCard`（每回合首次打出带 `block` 效果的牌后，下一张牌费用 -1，`costOf` 读取 `nextCardDiscount`）；`run_yuma` 在 `costOf`（本回合第 4 张牌 -1 费）；`believeFirstUsedThisTurn` / `myGivasUsedThisTurn` / `nextCardDiscount` / `cardsPlayedThisTurn` 在 `beginPlayerTurn` 重置。
- 比留间弦人：`quick_escape`（快往这边逃！）在 `playerDamageBonus`（`attackCardDamageContext` 且无护盾时每段 +1）；`ore_ga_iku` 在 `playCard` / `critChanceOf`（每场第一张攻击卡必定暴击，`blazarGuaranteedCrit` 只在本张卡本体生效）；`firdran` 在 `dealDamage`（每场首次被护盾完全吸收时判定 10 次，每次 50% 给攻击者 1 层炙蚀）；`together_with_blazar` 在 `start()` 的 `beginPlayerTurn(true)` 之后（开场每羁绊 3 护盾，不能放在 `beginPlayerTurn` 前，否则会被 `v.block = 0` 清掉）；`i_go_too` 在 `tryBlazarRage`（首次跌破 50% 获得 1 回合反击 + 2 力量，由 `dealDamage` / `tickPoison` 调用）。
- 朝日胜人：`love_clean` 在 `applyTurnStartPassives`（回合开始无减益时 +4 护盾）；`how_could_i_lose` 在 `addStatus`（每场开始与每次 `transform()` 后复位 `zearthDebuffWardUsed`，首次玩家减益无效）；`power_of_heart` 在 `beginPlayerTurn` 的机体 / 奥特曼两条能量初始化分支（`turn === 7` 时 +2 能量）；`i_have_courage_too` 在 `playerDamageBonus`（攻击卡且自身无减益时每段 +2）；`believe_own_strength` 在 `transform()` 的状态继承阶段（清除所有 debuff 类型，每清除一种给 1 层 `light`，硬控也算解除种类）。
- 神乐元气：`friends_power` 在 `playCard` 的 `applyFriendsPower`（每回合第一张攻击卡实际造成伤害后，按 `playerSpeed() - speedOf(target)` 的正差值 ×2 追打一次，目标按卡牌主目标 / 存活首敌解析）；`new_century_hero` 在 `applyTurnStartPassives(first)`（进入战斗 / 变身时 2 层 `haste`）；`neos_courage` 在 `dealDamage` / `tickPoison` 调 `tryNeosCourage`（每阶段首次受伤，`neosCourageUsed` 在 `transform()` 复位）；`transcend_miracle` 在 `playCard` 用 `lastCardCategory` 识别连续两张攻击卡（每回合一次，`transcendMiracleUsedThisTurn` 在 `beginPlayerTurn` 复位）；`for_universe_future` 在 `dealDamage` / `tickPoison` 调 `tryNeosFuture`（每场首次破 25% 血线给 1 层爆发 + 1 力量）。
- 光石息吹：`wander_lost_home` 在 `applyTurnStartPassives(first && phase === 'vehicle')`（只在战斗开始给 2 层 `haste`）；`earth_common_sense` 在 `healFromCard`（每回合首次卡牌恢复时调 `cleanseOne(actor, true)`）；`battle_awakening` 在 `onEnemyDefeated`（`dealDamage` / `tickPoison` / `retreatWeak` 的敌人死亡路径都会调用，抽 2 张）；`connected_to_you` 在 `healFromCard`（仅卡牌恢复且实际回血时 35% 加 `link`；链接自身的 0.5% 回血不反触发）；`even_light_years` 在 `healFromCard`（卡牌治疗量超过缺失耐久的部分用 `gainBlock` 转成等量护盾）。新增状态 `link`：在 `playCard` 开头由 `applyLinkHeal` 触发每次出牌回最大耐久 0.5%，并已加入 `decayStatuses` 的衰减列表。
- 防御卡定义：`type === 'attack'` 优先算攻击卡（即使带护盾）；其余 `type === 'defense'` 或带 `block` 效果的卡算防御卡。
- 「驱邪的口琴」「但我还是要去」中的“敌方”按**所有存活敌人**处理；伤害类条件（二流的正义、命运、还早两万年）按每段独立结算。

### 2026-12-14 被动 / 羁绊数值调整
- 美川典子进阶「现在应该解除你的禁闭」：免疫眩晕之外，被施加眩晕时恢复 3% 最大耐久（`addStatus` 的 `stun` 拦截分支）。
- 何志参谋进阶「保护我热爱的人类」：驾驶机体时每回合抽卡 +2（`drawCount` 的 `kashiwa` 项，仅机体阶段）。
- 岚大助「超人之躯」：单段攻击伤害 -2 → -3。
- 居间惠进阶「我也不再相信命运」：从“获得护盾 +30%”收紧为“使用卡牌获得的护盾 +30%”（`gainBlock(..., { fromCard: true })`，只有卡牌 `block` 效果带这个标记）。
- 风森正辉「觉悟的象征」：不再 +1 持续回合，改为造成伤害时 25% 给目标 1 回合干扰（`dealDamage` 的 `awakening` 钩子）；`Run.tigaTurns` 已移除旧的 `awakening` +1。
- 伊初光弘·火力改造：开场 3 层炮火 → 3 层能源（和龙五郎的 3 炮火不再重复）。
- 赛文上司·只有一个忠告：开场 1 层战术分析 → 开场能量 -1、获得 1 回合爆发（羁绊效果 `first_turn_energy` 记录 `firstTurnEnergyPenalty`，在第一回合能量结算后扣除）。

## 4. 光粒子与元进度

- 战斗中只累计 `run.lightEarned`，整局结束 `settleLight()` 才写入 meta；中途退出不结算。
- 存储 key：`ultraman_tiga.meta.v1`；单局存档 `ultraman_tiga.run.v2`。
- 机体升级费：tier 2/3/4 = 120/260/480（`mechCosts`）。
- 被动解锁费：大古 [0,120,200,320,480]；飞鸟同理。
- 人间体解锁：大古 / 飞鸟 / 早田 / 诸星团 / 风森正辉各 600 光粒子（`unlockCost`），在「选择人间体」卡片上直接点解锁（`app.buyProtagonist`）。
- **奥特之光**（2026-12-14 加）：新存档不再默认解锁大古，改由主菜单上独立的「奥特之光」入口换一位。规则在 `js/core/meta.js` 的 `claimUltraLight`：每个存档一次，玩家写下名字 → 名字做 FNV-1a 取模到「已开放人间体」池（`ultraLightCandidates`：非 custom、`locked !== true`）→ 解锁首机 + 第一条被动，记录写进 `meta.ultraLight = { used, name, host, at }`。同一个名字永远对应同一位人间体；池子全解锁时不给、也不消耗这次机会。UI 在 `js/ui/screens/ultra-light.js`（主菜单徽记 + 取名弹窗 + 结果）；新存档若一位能用的都没有，选人页顶部会给「去奥特之光」的入口。
  - **本篇免费试用**（2026-12-14 加）：`data/scenarios.json` 每个剧本用 `freeHosts` 声明本篇可以免费借用的人间体；`meta.js` 的 `canTrialHost` 判定（名单内 + `locked !== true` + 有机体与 `ultra` 模板 + 玩家还没解锁），`trialLoadout` 给出「只有第一条被动 + 初始（T1）机体」。链路：选人页 `pendingTrial`（绿色角标「本篇试用 · 仅初始机体」+「试用出击」）→ 羁绊页提示 → `Run.trial`，羁绊上限按 T1 算，顶栏挂「试用」，本局结束不写回 meta。注意：乡秀树、北斗星司、东光太郎、凤源均已补模板并解除锁定，现在可以试用。矢的猛已补四阶机体、六条羁绊与爱迪模板（`ultra: "eighty"`、`locked: false`），试用与解锁可正常使用。
- 羁绊进阶：200 经费，`bondAbilityCost`。
- 开局携带羁绊数：由当前机体 tier 决定，`startingBondLimit` → T1=1 / T2=2 / T3=2 / T4=3；自定义主角按玩家选的那台机体算。选择界面 `js/ui/screens/bond.js` 会同时展示每条羁绊的进阶能力。
- **每日登录**（2026-12-15 加）：`js/core/daily.js`，`meta.daily = { last: 'YYYY-MM-DD', count, mech, passive, host }`。按设备本地日历日，同一天不重复领；`count` 是累计签到次数，`count % 7` 决定第几天，漏登不重置，跨轮保留三张券。七天光粒子为 30/40/50/60/70/80/100，第 3/5/7 天分别给 `mech/passive/host` 券。`redeem` 调 `upgradeMech` / `unlockPassive` / `unlockProtagonist` 的 `{ free: true }` 不扣光粒子；未解锁的开放人间体也可选第 3/5 天券，记录先写入 meta 并在正式解锁时合并保留（`grantedHostRecord`）。第 7 天只列尚未解锁的非 custom 开放人间体。UI 在 `js/ui/screens/daily.js`，启动与菜单页回到前台时由 `checkLogin` 自动领取。
- **兑换码**（2026-12-21 加）：`js/core/redeem.js` 的 `REDEEM_CODES` 是唯一奖励表，目前只有 `fategrandorder → light +1000000`。`normalizeRedeemCode` = `trim().toLowerCase()`；`redeemCode(meta, raw)` 纯逻辑，成功后 `awardLight` 并把归一化码 push 进 `meta.redeemedCodes`（`normalizeMeta` 去重、保旧档缺字段为空数组；备份严格校验/摘要同步支持）。加款前校验 `Number.isSafeInteger(meta.light + reward.light)`，失败不改余额、不记兑换。UI `js/ui/screens/redeem.js` 的 `openRedeem(app)`：主菜单 `menu-tools` 第一行整行「兑换码」按钮 → 输入弹窗（回车/确认兑换、取消）→ 成功弹窗（`+1000000 光粒子` + 当前余额）或 `redeem-error` 行内提示（空码/无效码/已兑换过）；保存沿用 daily 的 commit 思路（先与磁盘比对，`saveMeta(draft)` 成功后才替换 `app.meta`）。测试 `tests/redeem.test.mjs`（9 项，已并入 npm test）与浏览器脚本 `tests/redeem-browser.mjs`（需 17321 服务 + Chrome）。
- **存档导出 / 导入**（2026-12-15 加）：核心 `js/core/backup.js`（`SAVE_KEY` 由这里导出，`main.js` 不再重复定义），UI 在 `js/ui/screens/backup.js`，主菜单「存档管理」。格式 `ultraroglike-backup` v1，包含归一化 meta + 当前 `save`（run + pending）；导出前用 `parseBackup` 校验，坏本局会降级为只导出 meta。导入必须严格校验 meta/daily、run 引用与地图、pending，确认界面并排显示当前 / 导入摘要；`applyBackup` 先快照，再写两份 key，失败回滚。安卓不可用文件下载时提供文本复制 / 粘贴。

## 5. 数据与扩展

- `data/config.json`：statuses、tags、mechs、protagonists、tiga、dyna、gaia、ultraman、seven、ginga、x、eighty、vehicle、budget、lightParticle、bondAbilityCost、menuHeroes。
- 开局立绘：候选 = `menuHeroes.order` + `ultraArts`（迪迦 / 戴拿额外写在 `menuHeroes.arts`），英文标题在 `menuHeroes.english`，列表短名在 `labels`，两位奥特曼同框的立绘列在 `duo`（列表里带 ×2 角标）；玩家选择存在 `meta.menuHero`（预设存 id，自定义图存 data URL + 两行英文），UI 在 `js/ui/screens/menu-hero.js`。
- **角色图鉴立绘解析（2026-12-17）**：`js/ui/screens/codex.js` 导出 `ultraCodexArt(db, id)`——带 `/` 的双人条目优先取 `ultraArts[完整双人名]`（盖亚&阿古茹、罗索&布鲁、**银河&维克特利→`ultra_ginga_victory_duo.png` 二人并立图，用户确认此图即该条目图鉴图**），再取已实装模板 `art`，无模板时回退到同名怪兽 `art`（奥特曼页的「哥莫拉」）；`ultraDetail` 对带 `/` 条目显示完整双人名标题。用户提供三张图适配为：`ultra_gaia_agul.png`（200×200 / 60 色）、`ultra_rosso_blu.png`（200×200 / 60 色）、`gomora.png`（154×200 / 40 色，同时供怪兽页与奥特曼页哥莫拉条目）；裁切/调色见 `tools/codex-character-art.py`，来源/裁切框/哈希/前后截图在 `shots/codex-characters/SOURCES.md`。只替换这两个双人同框图与哥莫拉，单人/形态立绘（盖亚 V1/V2、阿古茹 V1/V2、盖亚 SV、罗索/布鲁单人、罗布）未动；测试 `tests/codex-art.test.mjs` + `tests/browser-smoke.mjs` 角色图鉴断言（盖亚&阿古茹、罗索&布鲁、银河&维克特利、奥特曼页/怪兽页哥莫拉）。
- 奥特曼模板：`config.tiga` / `config.dyna` / `config.gaia` / `config.ultraman` / `config.seven` / `config.ginga` / `config.x` / `config.eighty`；`protagonists[].ultra` 指向它，`run.ultra` 解析（自定义主角按选中的奥特曼名字认）。`forms[form]` 可带 `crit` / `blockPerTurn` / `handBonus` / `note` / `color`。爱迪（`eighty`）是单形态模板，`hpMultiplier: 1.5`，未强化时宇宙妈咪号最大耐久 260 → 爱迪 390；所有机体共用这套倍率，不再对妈咪号特判。
- 机体专属字段：`mechs[].erosion`（太空七号阿米巴侵蚀：`handPenalty` / `card`；现在无 `hpPct`，不再每回合按最大耐久百分比扣耐久）、`mechs[].splitNote`（图鉴的分离/合体说明）、`assist.handLimitBonus`（妈咪号手牌上限 +2）、`assistSeparated`（麦基二号 / 银色雄鹰分离协战）。分离/合体成对换牌表统一放在 `js/core/data.js` 的 `SILVER_EAGLE_CARD_SWAP`，`run.js` / `battle.js` / 图鉴共用。
- 矢的猛（2026-12-16）引擎钩子：`phaseFirst`（人类机体 / 奥特曼阶段各自的「每阶段首次」，形态切换不重置）、`tryYamatoLowHpBonds`、`applyDirectLoss`（侵蚀 / 阿米巴手牌损失：无视护盾、不视为敌方攻击，但触发低耐久被动与羁绊，并走复活 / 击毁结算）、`applyAmoebaEndTurn`、`resolvePendingTurnStart`（在途 R-1 导弹）、`switchSilverEagleForm`、`trySilverEagleFormationAssist`、`handLimit()`。新增效果类型：`status_self_if_hp_below`、`delayed_strike`、`strip_block`、`remove_hand_card`、`silver_eagle_switch`、`silver_eagle_mark`、`silver_eagle_dash`。
- 高山我梦（2026-12-16；2026-12-17 调整吉井玲子）：四阶 XIG 机体 `xig_swordfish / xig_phoenix / xig_adventure / xig_fighter_ex`，六位羁绊 `sasaki_atsuko / ishimuro / kajio / nunaki / daniel / yoshii`。核心钩子：`applyXigCardUse`（技能卡计数、消耗技能抽牌、帕尔待用、梶尾攻击计数）、`tryXigGeoHack`（攻击前削 8 护盾）、`tryXigSwordfishSupport`（首次火力攻击命中炙蚀 +2）、`applyXigAdventureAssist`（变身时复制最后一张非消耗攻击卡）、`applyXigTurnStartBonds`（佐佐木低耐久爆发）、`applyXigEndTurnBonds`（壬龙回复 / 宇宙词条援护、吉井连续回合力量）、`tryXigDanielPowerDrawOverflow`（战术分析到 4 层消耗 3 层换光明）。丹尼尔进阶已按用户修改为「4 层阈值主动消耗」，不再依赖原先缺失的通用消耗事件；壬龙进阶按用户修改为仅判定 `tags` 中的「宇宙」词条。**吉井玲子当前数值：普通「自身耐久低于 30% 时，攻击卡造成的伤害提高 20%」；进阶「每连续 3 个自身回合使用过攻击卡，获得 2 层力量，随后重新计数」**（原 +10% / +1 层，2026-12-17 按用户要求上调；`vehicleDamage` 与 `tigaAttack` 两处均用 `Math.round(d * 1.2)`，覆盖机体与奥特曼阶段）。新增通用支持：`cardView` 读取实例字段 `copyExhaust`（冒险号复制卡的消耗属性）、伤害效果字段 `ignoreDodge`（跳过命中 / 闪避判定，对空间激光系统使用）、`hitChance` 的 `xigPalDecayActive` 衰减 -10 叠加。
- `mechs[].variants`：开战不在牌组、满足条件后才替换进来的形态卡（胜利神鹰号三体战术 → 三机齐射）；图鉴「形态卡」与强化页「特有卡」都会读取。
- `data/cards.json`：卡牌；`effects[].type` 必须加入 `js/core/data.js` 的 `KNOWN_EFFECTS`，否则测试报警。
- `data/bonds.json`：`protagonist` 决定归属；`effects` 为基础效果；`abilityName/abilityDesc` 为进阶。
- `data/enemies.json`：`atk`（暴击率）、`def`、`spd`（-5~7 速度评级）、`tags`、`moves`、`actions`、`art`。
- `data/encounters.json`：敌人组合与 display name。
- `data/events.json` + `acts.json`：事件与幕配置。
- `data/scenarios.json`：剧本与难度。每个难度可带 `stars`（1-5，难度评级）与 `starNote`（一句话主要卡点）；剧本选择页把星级挂在难度 chip 上（悬停看卡点），难度选择页显示「难度评级 x / 5」+ 主要卡点。**`starNote` 只描述玩家会遇到什么难处（哪一幕、什么类型的压力），不要写策划侧的调整记录或数值改动**。评分来自模拟（新手 / 满配两套档案，各 200 局 × 8 组）；改数值后用 `SCENARIO=xxx DIFFICULTY=yyy node tests/balance.mjs 200` 重跑再更新星级。

新增效果类型时：
1. 在 `data.js` 的 `KNOWN_EFFECTS` 加名字。
2. 在 `battle.js` 的 `applyEffects`（卡）或 `start`（羁绊）实现。
3. 补测试。

## 6. 美术管线

- 参考图：`assets/ref/`（gitignore），来自百度百科/360 等官方剧照或设定稿。
- 生成：`tools/comfy-run2.mjs`（Qwen-Image-2.1 Turbo Edit）或直接裁官方图。
- **机体 / 载具必须用原著图换背景，不许文生图重画造型**：`node tools/comfy-edit.mjs "<提示词>" <名> <seed> "assets/ref/xxx.jpg"`，提示词要点见 `agents/ultraroglike/agent.md` 的「美术流程（硬性）」。输出在 `assets/raw/`，裁 16:9 后进 `art_hd`，再像素化进 `art`。
- 像素化：`tools/pixelize.py`，输出 200px 高、40 色。
- **注意**：pixelize 会优先使用 `assets/art_hd/<name>.png` 作为源图；替换立绘时必须同时更新 `art_hd` 和 `art`，否则会拿旧备份重新像素化。
- 当前正式图：迪迦三形态、飞燕四机、大古/飞鸟/早田、怪兽约 20 种、飞鸟四机（带机库/战场/宇宙背景）、早田四机（SSSP 车 / 小型威托 / 喷气威托 / 宇宙威托，统一机库背景）。
- 2026-12-13 补齐最后两只缺图怪兽：希玛拉 `assets/art/himala.png`、弗加斯 `assets/art/forgas.png`。参考图为百度百科官方皮套照（`assets/ref/mon_himala_1/3.jpg`、`mon_forgas_1.jpg`），提示词沿用「保持设计、只换背景和光」的胸像模板（希玛拉绯红边缘光、弗加斯琥珀边缘光），高清源在 `assets/art_hd/`，像素化后 265×200 / 224×200；`enemies.json` 已挂 `art`，87 只怪兽全部有图。
- 2026-12-13 重绘背景过于单调的六只：`astromons`（燃烧街区）、`alien_magma`（红月异星废城）、`alien_babarue`（雷雨楼顶）、`black_giras`（积水夜街，参考图从 `black_giras_1.jpg` 杂志页裁出皮套大图）、`nova`（红雾楼顶）、`ho`（月夜校园，参考图用 `assets/ref/mon_hoe_1.png`）。提示词里必须写清具体环境（城市/森林/校园/废城），不要用「纯色背景」；生成后先裁成 4:3 胸像（`assets/raw/*_bg.png` → `.tmp/crops/` → `art_hd`），再 `pixelize.py`，否则竖构图在敌方卡面会被 `object-fit: cover` 裁掉头。
- 奥特飞鹰三机（2026-12-13 补）：参考图为万代 メカコレ `No.08 ウルトラホーク2号`（JAN 4549660121985）与 `No.10 ウルトラホーク3号`（JAN 4549660144991）商品图、1/48 ウルトラホーク1号 模型图；机库背景用同一套提示词换出，成品 `assets/art/hawk1.png`（一号 / 一号改）、`hawk2.png`（二号）、`hawk3.png`（三号 / 三号改）。
- 三机分离立绘（同日晚补）：α / β / γ 由用户提供的三机俯视截图分别裁出、提亮、做 16:9 画布（背景用原图强模糊铺满，避免出现边框），再走同一套机库提示词；成品 `hawk1_alpha.png`（中心机体）、`hawk1_beta.png`（双三角前翼）、`hawk1_gamma.png`（主翼部）。注意俯视图很暗、分辨率只有 655×631，细节是模型按剪影补的。
- 2026-12-14 风森正辉立绘重做：旧图（`assets/art/kazamori_masaki.png`）是从百度百科缩略图上裁的，左下角压着「Baidu 百科」水印，`assets/art_hd/` 的高清源上同样有，所以重跑 pixelize 也去不掉。改用同剧照的 640×480 干净原图 `assets/ref/host_kazamori_masaki_2.jpg`：`tools/finalize-kazamori.py` 把水印那块空墙面按行插值补平（外套左侧，纯墙）、补回颗粒并羽化，裁 640×451 → `art_hd`，再按 200px / 40 色出 `art`（284×200）。**别再用带水印的百科缩略图当源图**；高清源沿用多数人间体立绘的 640×451。
- 2026-12-15 XIO 四机：`xio_musketty.png`（XIO 火枪手，雷云）、`sky_musketty.png`（空战马斯凯迪，高空云海）、`space_musketty.png`（宇宙玛斯凯迪号，星云）、`land_musketty.png`（陆上玛斯凯迪号，黄昏废土）。主体使用 Fandom 的官方透明背景机体图（`XiO_Musketeee.png` / `SkyMuskety.png` / `SpaceMuskety.png` / `LandMuskety.png`），背景由 `fx_zimage_api.json` 生成，再以 Pillow 合成到 375×200；未重绘机体造型。
- 卡牌图像（2026-12-15）：`cards.json` 可选 `art`，图片在 `assets/art/cards/<id>.png`（375×200 / 40 色）；`cardView` 透传，`cardEl` 在 `.card .cart` 显示，缺图/加载失败回退 `glyph`。3 张特有卡（飞燕二号 / 雅格迪斯号 / 胜利神鹰号）用对应机体/武装官方参考；55 张非特有、非奥特曼的机体常规卡按用户要求只画武器/装备/效果，不画机体/角色。对照：`card_art_samples/regular_contact_1.png`、`regular_contact_2.png`。
- 官方图优先，禁止自由设计造型；亚种按官方形态取图。

### 全机体特有卡卡图（2026-12-17）

- 范围与结果（ART-QF5 基线）：`mechs[].special`、`loadouts[*].special`、`variants[].id` 去重共 75 张。**75/75 完成**（64 张新图 + 11 张既有；**0 blocked**；QA 最终验收通过）：已有 11 张保留（3 张按官方参考重做：`hawk_air_combine`、`tornado`、`tornado_three`；6 张切斯特既有卡保留；旧 GUTS 的 `delac_cannon`、`full_salvo` 保留旧图并补来源）；新增 64 张（GUTS 8、Hawk 8、XIO+SSSP 8、UGM 13、MAC+XIG 14、MAT+TAC+ZAT 13；UGM 13/13、MAC+XIG 14/14）。全仓 `cards.json.art` 128 张卡图（`assets/art/cards/` 128 个 PNG）。后续东马快斗/DASH 追加 8 张，特有卡门禁当时为 **83/83**（见下条）；全仓卡图最新计数见本节末条。
- UGM 线 13/13 完成，含 5 张补漏：`ugm_spark_ray`（官方 Space 7 剧照 + 程序电光）、`amoeba_overflow`（官方阿米巴剧照 + 程序污染表现）、`ugm_r1_missile`（UGM 页面官方 R-1 导弹剧照）、`ugm_laser_gun`/`ugm_flame_gun`（UGM 页面官方低清 Riser Gun 道具照 `File:Laser-Gun.jpg`，250×188 + 程序演出；lead 接受“官方低清道具照”口径，compare 已明示）。
- 此前解 block 3 张（遗留口径保留）：`mac2_separate`/`mac2_wide_strike` 取自 Fandom 收录官方旧刊 MAC 页书页扫描 `File:MAC_III.jpg`/`File:MAC_IV.jpg` 的 α/β 分离形态（**原刊名/年份/版权未能确认**；已排除 2023《ウルトラメカ大全》、2024 写真集、同人 GK 与合体拆解；扫描分辨率有限）；`xig_space_laser` 取 Fandom `File:GUARD 7.png` 官方 G.U.A.R.D. 对空间激光卫星剧照（**画面主体为官方卫星系统、非 Phoenix 机体**；卡名对应系统，持有者仍 `xig_phoenix`，口径已披露）。
- `missile_cluster`（最后一张）：使用用户 2026-12-17 提供并确认“这个就是f106”的官方参考图（378×284、三架红色 F-106 编队，sha256 `16c67509…`；证据副本 `card_art_samples/mac-xig/user_f106_reference.png`，SOURCES §13）；整幅原图裁切/保守放大，未重绘、未补造机体；导弹轨迹/尾焰/着弹爆点/锁定环为程序演出（**非官方导弹造型**，未画弹体结构）；原图低清口径已披露（单机偏软、身份依据为用户确认）。
- 来源口径：造型全部来自官方本体（官方商品/设定/剧照；XIO 透明官方 CG 渲染经 Fandom；SSSP/MAC/Hawk 等为官方商品图/模型；MAT/TAC/ZAT 为官方剧照/商品；UGM 为官方剧照/HMA/Fujimi），不做 AI 重绘/自由设计；光效/背景为程序合成。各批 `SOURCES.md`、`compare_<id>.png` 在 `card_art_samples/<batch>/`（`chester`、`guts`、`hawk`、`legacy-guts`、`xio-sssp`、`ugm`、`mac-xig`、`mat-tac-zat`）。
- 验收：QA ART-QF5 最终全量验收通过“美术通过、**75/75 完成**（64 新 + 11 既有）、0 blocked”；门禁 `mech-special-art-check.py --final` **exit 0 / complete=true / existing=75 / pending=0**；回归 engine 407/407、engine+update+scenario 437/437、backup 15/15、daily 8/8、chester-data-check 299/299、`tests/browser-smoke.mjs` 通过；128/128 卡图 HTTP 200。证据：`shots/art-specials/final/ART-QF5-final-report.md`、`full-inventory.md`、`mech-special-art-final.txt`、`ART-QF5-*.txt`。
- 已知旧问题（只记录，未修改）：`delac_cannon` 卡名“德拉克炮”与官方归属/GUTS Wing 2 的德克萨斯光束不符；`assets/art_hd/sperio.png` 旧立绘与官方 SGM-09 不符（新卡 `spark_cannon` 用官方商品照）；`yagdrasil` 与官方 Artdessei 命名差异；Hawk 一号改/三号改无独立官方造型；`dist/` 已于 2026-12-19 重建。
- 2026-12-17 东马快斗 / DASH 追加 8 张卡图（`dash_broadside_missiles`、`dash_ray_wingblade`、`dash_melee_switch`、`dash_energy_burst`、`dash_cutting_blade`、`dash_attack_switch`、`dash_ragnarok_missile`、`dash_final_laser`）：机体像素取自 Bandai 2005「ダッシュマシンシリーズ」官方可变形玩具商品图（飞鸟 1/2/3 号、母舰；只抠图 / 等比缩放 / 统一色调与轮廓光，**未重绘、未改造型**），武器光效 / 导弹弹体 / 翼刃 / 背景为程序合成或 Z-Image 纯背景；证据 `card_art_samples/kaito/SOURCES.md`、8 张 `compare_dash_*.png`、`batch_contact_sheet.png`，工具 `tools/kaito-card-{art,sheets}.py`、`tools/kaito-card-bg.mjs`。未核实点（如实披露）：参考基准是官方商品图而非剧中道具 / 设定画扫描；翼刃形状/配色、能量波、导弹枚数/弹体、激光炮发射口/颜色等为卡面演出假设；`dash_energy_burst` 对应官方「ブレイクショット」为推断。门禁 `mech-special-art-check.py --final --baseline-manifest shots/art-specials/baseline-manifest.json` 当时为 **83/83、existing=83、pending=0、0 blocked、RESULT PASS**；既有 11 张基线哈希未变。后来未来 / 迫水追加 19 张，最新计数见本节末条。
- 2026-12-17 `laser_rocket`（激光炮火箭）按用户“太难看了，重新做”重做：旧版官方透明渲染直接贴程序背景 + 宽白激光，改为 **官方 MAT-ARROW-2.png 透明渲染 → Z-Image 纯风暴海夜背景 → img2img denoise 0.55 统一云层/光影/机体质感 → 程序合成两束青白激光 + 三枚火箭（白灰弹体/红鼻锥/尾焰）+ 三处橙黄白爆炸 → 1536×832 母版 → 375×200 / 40 色**。新图 sha256 `a87517978afc8588…`、61273 bytes；旧图 `c9d25079…` 备份 `card_art_samples/laser-rocket-redo/legacy_laser_rocket.png`。**如实披露**：新版对官方机体用了 img2img（表面细节/红条边缘被重绘，不是逐像素官方原图），纯文生图草稿（普通双垂尾战机，非 MAT Arrow 2）被弃用；背景为 Z-Image 生成，武器/爆炸为程序合成。证据 `card_art_samples/laser-rocket-redo/SOURCES.md`、`compare_laser_rocket.png`、旧版对比表、`shots/laser-rocket-redo/`（含 battle 手牌截图 `ui-battle-hand.png`）；工具 `tools/cardart-laser-rocket-redo/{make-base.py,img2img.mjs,effects.py,make-sheet.py}`。门禁仍 **83/83、existing=83、pending=0、BASELINE mismatch 空、RESULT PASS**；核心 454/454、浏览器冒烟通过。

- 2026-12-17 日比野未来 / 迫水真吾实装后：新增 19 张卡图已 **19/19 补齐**（QA Pillow 确认均为真实非空 PNG、375×200、RGB、40 色；来源 / 自检见 `card_art_samples/mirai-shingo/`）；全仓 `cards.json.art` 155 条、`assets/art/cards` 155 PNG（原 136 + 新 19）。当时新增的 8 台机体其后已补机体图（见下条）。上面「83/83」为上一批特有卡基线，不含本轮新增的 special / 流星专属卡。
- 2026-12-18 机体图接线（ART-MECH-WIRE-01）：art-mech 交付 39 张机体图到 `assets/art/<mech id>.png`（375×200 / RGB / 40 色），`data/config.json` 的 39 个 `mechs[].art` 已接入；随后最后一张 `xig_phoenix`（凤凰喷气机）补齐并接入，**全 64 台机体 64/64 有图，0 blocked**。`xig_phoenix` 取《盖亚奥特曼》第36话「再会の空」正片 15:54.05 帧的藤宫博也专用机「フェニックス」（非 XIG 制式机；保留官方虫洞背景，未 AI 重绘；披露见 `card_art_samples/mech-images/SOURCES.md` §2.22）；`VERIFICATION` 为 done 40 / blocked 0。来源 / 自检见 `card_art_samples/mech-images/SOURCES.md`、`card_art_samples/mech-images/VERIFICATION.md`；高分辨率母版在 `assets/art_hd/<id>.png`（不入库规则照旧）。
- 2026-12-18 炮火射击方向审计：复查 97/97 张特有卡，唯一严重反向 `rocket_barrage`（联排火箭弹）已重绘（机首左向、火箭朝机首前方）；其余 96 张未改。报告 `card_art_samples/direction-audit/REPORT.md`，前后对比 `card_art_samples/direction-audit/compare_rocket_barrage_before_after.png`。
- `brave_crusher_ray` 卡图已由梦比优斯光线重画为雁-强袭凤凰号机体光束（text 同步改为机体光束描述，旧卡面说明作废）。

## 7. UI 与移动端

- 移动端断点 900px；手牌横向滚动，卡牌费用徽章在手机端移入卡面内。
- 手牌滚动位置存 `app.handScroll`，重建后恢复。
- 羁绊圆点点击 `app.showBondInfo(id)` 打开详情：总体效果 + 当前实现效果。
- 图鉴人间体页显示该人间体羁绊；羁绊详情/整备也按主角过滤。
- 最终 boss 前 `finalPrep` 界面：进行强化 / 出击；`run.finalPrepped` 防止重复。
- 2026-12-18 UI-POLISH-01（QA 通过）：`css/style.css` 追加交互质感层——所有按钮 / 选项 hover 背景变深，选中 / active / picked / current 统一暖金高亮，补齐 focus-visible / active / disabled 状态与点击区，菜单标题响应式（新标题「光之羁绊：同行」完整显示）；frontend 在 `js/ui/components.js` / `js/ui/screens/battle.js` / `js/ui/screens/bond.js` / `js/ui/screens/menu-hero.js` 4 个 UI 小文件同步状态类与 `aria-pressed`（clickable / active / picked / on 等），不改规则。

## 8. 测试与发布

```powershell
node --test tests/engine.test.mjs
node --test tests/kaito.test.mjs
node tests/kaito-acceptance.mjs
node tests/dash-balance.mjs 24
python serve.py 17321
node tests/browser-smoke.mjs
node tests/balance.mjs 120
python serve.py 8000
```

- 冒烟测试必须使用 17321；8000 是日常游戏端口。
- 平衡模拟默认会跑完整三幕并统计通关率。
- 终战专项：`node tests/final-boss-yagdrasil.mjs`（全被动大古 + 雅格迪斯，200 局）。
- push 到 main 且改动 `js/css/data/assets/index.html/android` 会触发 APK 构建；`shots/**`、`tests/**`、`agents/**` 不触发。
- APK 产物在 Actions artifact `ultraroge-debug-apk`；本地归档路径 `release/ultraroglike-mobile-fix.apk`。
- GitHub 443 不稳定时用 `node tools/gh-api-push.mjs`，token 从 `git credential fill` 临时取，不要写入文件。

## 9. 已知坑

- PowerShell here-string 容易把 `${...}` 和反引号展开，改 JS 优先用 `edit` 工具或独立脚本文件。
- `git fetch` 后本地/远端可能因 API 推送出现同树不同 SHA；确认 `git show -s --format=%T` 相同后可 `git reset --hard origin/main`。
- 新增 `KNOWN_EFFECTS` 前，数据校验测试会一直失败。
- 状态衰减列表在 `battle.js` 的 `decayStatuses`，新增需要衰减的状态记得加。
- 敌方 `atk` 不再是伤害，而是暴击率；不要把它加进伤害公式。

## 10. 更名记录（2026-12-18）

- 显示名由《光之羁绊》改为《光之羁绊：同行》（全角冒号「：」）。
- 内部标识 / 存档 key（`ultraman_tiga.meta.v1`、`ultraman_tiga.run.v2`）/ 备份格式 `ultraroglike-backup` / 仓库 slug `ultraroglike` / 目录与路径 `ultraroglike`（`D:\ultraroglike`）均保持不变；`agent.json` 的 `name:"ultraroglike-maintainer"`、`project.slug`、`project.workingDirectory`、`project.repository` 未改。
- 游戏内「光之羁绊」光粒子面板名（README.md 的「光之羁绊」面板）保留不改，不是项目更名对象。
- 本次 content 侧改动文件：`data/config.json`（`title`）、`README.md`（H1）、`agents/ultraroglike/agent.md`（标题 / 首句）、`agents/ultraroglike/agent.json`（displayName / description / project.name）、`agents/ultraroglike/README.md`（H1）、`agents/ultraroglike/knowledge.md`（本条）。团队预设 `team/**` 由 lead 处理，前端 / js / assets / tests / android / DEPLOY.md / package.json 由对应负责人处理；`ARCHIVE.md` 与 shots/card_art_samples 历史记录不追溯改。

## 11. 2026-12-18 BALANCE-BATCH-01（卡牌 / 数值批次）

- 数据：`data/cards.json` 274→275（新增隐藏追击 `e_monsalt_kick` 蒙萨尔特飞踢）；`data/config.json` 的 `seven.hpMultiplier` 2→1.8；`data/bonds.json` 102 条（只改 `kaito_elly` / `kaito_sean` 文案）。现有卡图 155 张；无卡图的 120 张均为 `mode:"tiga"`（含新增隐藏卡）。
- 初代 / 赛文 / 爱迪：`u_mist_slash` 断雾斩 9 物理 + 15% 破甲；`e_crescent` 改名「八分光轮」并改为 2 费 12 物理 + 8 护盾（同 `u_slice`）；`e_kick` 改名「四百文飞踢」11 物理，进阶羁绊严格 >3 时追击 0 费隐藏「蒙萨尔特飞踢」（15 物理 + 60% 破甲）；`e_guard` →「奥特V字屏障」、`e_courage` →「学生的声援」（效果不变）；`s_phantom_axe` 改为 6 物理 ×3、20% 破甲。爱迪初始卡组仍 12 张（八分光轮 ×2、四百文飞踢 ×2 等）。
- 未来四机初始 deck 各 +1 张 `laser` → 11 张（迫水四机仍 10 张）；`gan_strike_phoenix` 的 deck 为 `vulcan`×2 / `evade`×2 / `laser`×2 / `missile`×2 / `brave_crusher_ray` / `windom_flame` / `meteor_unlock`，`meteor.replace:["brave_crusher_ray"]`、`cards:["phoenix_strike"]`；`phoenix_strike` 改名「流星技术·凤凰强袭」；`brave_crusher_ray` 文本改为雁-强袭凤凰号机体光束（30 光线 + 2 层破甲）。
- 终极射线：卡名仍是 `ultimate_vanisher_charge`「终极射线充能」（1 费技能，`exhaust:true` + `oncePerBattle:true`，获得 1 层「光能」并抽 2 张）；状态 `ultimate_ray_charge` 显示名「光能」、可叠层（删除 `maxStacks`）、每层在奥特曼出现时持续回合 +1、不跨战斗保留且变身时清除；「终极射线射击」有光能时仍固定 55、消耗全部光能并脱离光能状态。
- `kaito_elly` 普通改「每回合首次抽牌后，若手牌中不存在带护盾的卡，获得 1 层锐视」（每回合只判首次抽牌，护盾卡按卡牌效果含 `block`）；`kaito_sean` 普通改「每回合首次使用攻击卡后，下一张攻击卡额外造成 3 点伤害」，进阶 A.G. MASER 改「机体阶段每回合首次使用火力攻击卡命中敌人时，额外造成 5 点伤害」。
- engine：`resolveFollowup` 增加 `advancedBondsAbove`（`run.bondAbilities.length > 3` 严格大于），并用 `followupUsedThisBattle` 让每张追击卡每场战斗最多触发 1 次（新战斗重置、变身不清）；光能层数结算、`exhaust` / `oncePerBattle` 与 `kaito_elly` / `kaito_sean` 新判定已接入。frontend codex 同步追击「每场一次」说明与 `advancedBondsAbove` 触发条件。
- 测试：2026-12-19 QA 最终六文件 `node --test tests/engine.test.mjs tests/kaito.test.mjs tests/mirai-shingo.test.mjs tests/codex-art.test.mjs tests/update.test.mjs tests/scenario.test.mjs` = **530/530 全过**（engine 453 + kaito 17 + mirai-shingo 27 + codex-art 3 + update 10 + scenario 20；旧 528 为上一轮快照，521/518/515 为更早快照）；`backup+daily` = **23/23**；QA 新独立验收 **13/13 + 30/30** 全过；QA 新 DASH 独立探针 **11/11** 全过；QA 新 status-audit **37/37** 全过；QA 新 ugm-hawk **9/9** 全过；QA 新 enemy-fire-poison-acceptance **10/10** 全过；合并回归 **609/609** 全过（官方六文件 530 + backup+daily 23 + status 37 + ugm-hawk 9 + enemy-fire 10）。

## 12. 2026-12-18 敌人多段攻击平衡（ENEMY-MULTIHIT-BALANCE-01）

- 口径：以该怪兽所有单段招式（`damage>0` 且 `times<2`）的平均伤害为基准；2 段目标总伤 ≈ 平均 + 5 − `spd`，3 段及以上 ≈ 平均 + 8 − `spd`（4 段也按 8 算），每段伤害取 `Math.round(targetTotal / times)`。无单段招式的宿那鬼 / 齐杰拉 / 弗加斯各段 +1；`boss_gatanothor` 整只不动。
- 结果（只改 `data/enemies.json` 的 `damage`）：87 只中 73 只共 75 个多段招式；排除加坦杰厄后 74 个中 **54 改 / 20 不变**。最大误差为奇玛伊拉触手 `gymaira.tentacle` **+1.5**（7×3，目标 19.5，整数舍入），其余有单段基准的招式误差 ≤1；无单段基准的三只：宿那鬼 7×2 / 齐杰拉 8×2 / 弗加斯 6×2。QA 独立 **37/37 通过**；当时六文件 **521/521**（上一轮快照）。

## 13. 2026-12-19 UGM 平衡调整（UGM-BALANCE-02）

- `ugm_space7.erosion`：删除 `hpPct`（现在无 `hpPct`，不再每回合按最大耐久百分比扣耐久）；保留 `card:"amoeba_overflow"`、`handPenalty:3`。`desc`：「每回合结束时将 1 张外溢阿米巴加入弃牌堆；回合结束时每张仍在手牌中的外溢阿米巴使自身失去 3 点耐久，随后正常进入弃牌堆。」
- `ugm_space7.assist`（id `ugm_space_support`，名称「UGM的声援」）：65% / 30% 两档阈值不变；每档改为获得 3 层力量、3 层能源、3 层炮火、3 层加速，并随机移除手牌、抽牌堆或弃牌堆中的 1 张外溢阿米巴。
- `ugm_r1_missile`：`delayed_strike.amount` 16→20，`text` 同步「下一回合开始时，对敌方全体造成 20 点火力伤害。」；cost 1、exhaust、art 等未动。

## 14. 2026-12-19 状态审计（STATUS-AUDIT-01）

- 33 个状态逐一真行为核对；修复项如下，其余 26 个状态原实现通过。QA 新独立 status-audit **37/37 通过**；ugm-hawk **9/9 通过**。
- ① 敌方 `poison`（炙蚀）此前不 tick；现每个敌人回合开始 tick 一次（多动只一次），毒死会死亡并结束战斗；玩家侧不变。
- ② `intel`（情报透明）此前未入 decay 表；现回合结束 -1 层。
- ③ 玩家出牌（`playingCard`）期间 `addStatus` 获得状态此前无 fresh，1 层力量 / 炮火 / 能源 / 加速会当回合消失；现玩家 actor 且 amount>0 会记入 `freshStatuses`，当回合不衰减、下一次正常衰减，出牌期间 bond / assist 触发也覆盖；回合开始被动、敌方阶段不变。
- ④ `imbalance`（失衡）现进入 `playerSpeed` / `actorSpeed`；`desc` 改为「速度 -1，每回合结束减少 1 层（层数＝持续回合）。」
- ⑤ `ammo`（弹药充足）现对奥特曼也 +1 能量（不再只作用于机体）；本回合行动次数 +1，持续 1 回合。
- ⑥ `lifesteal`（能量吸收）现使用解析后的 attacker，且仅 `attack` 命中回复造成伤害的 30%。
- ⑦ `thorns`（反击）现使用解析后的 attacker，且 `decayCounter` 对机体 / 奥特曼（v / tiga）都到期清除；玩家反弹本次伤害的 50%，敌人造成等量伤害。
- ⑧ 敌人 `petrify`（石化）现在会跳过行动。
- `light.desc` 补适用范围：「光系角色（或带「光」词条的敌人）攻击无视防御，持续 1 回合。」；状态表 `poison` / `ammo` / `light` / `imbalance` 行已同步真实描述。

## 15. 2026-12-19 火焰攻击附加炙蚀 / 希波利特胶囊（ENEMY-FIRE-POISON-01 + HIPPORIT-01）

- 口径：`damage>0` 且招式名含「火 / 焰 / 炎 / 熔岩」的伤害招式（不含「火箭炮」；无伤害招式不算）共 **24 个**。其余 23 个（22 个原有火焰攻击 + 希波利特星人改名后的 `hipporit.flame`）均通过 `statuses` 追加 `{"status":"poison","amount":2,"target":"opponent"}`；原有自机 firepower / energy 等 statuses 原样保留，原本没有 statuses 的则新建数组。
- `zetton.fireball` 一兆度火球仅将现有 `status:"poison"` 的 `amount` 3→5，不新增重复 statuses 项。
- 希波利特星人 `hipporit`：新增 `capsule` 希波利特胶囊（name「希波利特胶囊」、intent `attack_debuff`、damage 10、status `petrify`、amount 1、weight 25、无 chance＝必中）；原 `tentacle` 触手 → id `flame`、name「火焰放射」，保留 damage 12、times 2、weight 40，并加 `statuses:[{"status":"poison","amount":2,"target":"opponent"}]`。
- 多拉格里 `doragori.desc` 精确改为「宇宙射线与飞蛾结合生成的超兽，被打穿了胸膛也不会死。」。
- engine（QA 验证）：`enemyAct` 的 `statuses` 条目支持逐条 `target:"opponent"` / `"self"`；不写 target 沿用 move 级 target；`m.chance` 只对实际施加给对手的条目掷骰。火焰攻击的自身火力 / 能源增益仍留在敌机，炙蚀 2 层施加给玩家。新增 `actionSkipped`：玩家被石化 / 麻痹后真正无法出牌（含 0 费牌，`canPlay` 拒绝；下回合重置），结束回合不被锁。

## 16. 2026-12-21 爆发持续期间能量上限 -1（BURST-ENERGY-CAP-01）

- 需求：爆发追加「持续时能量上限 -1」。实现为玩家侧战斗单位（机体 `v` / 奥特曼 `tiga`）的 `energyMax` 派生属性：基础上限改存 `energyMaxBase`，读取 `energyMax` 时若 `statuses.burst > 0` 就实时 -1（`Math.max(0, base - 1)`，多层只减一次），状态衰减或被清除后自动恢复。`refreshTigaEnergyMax()` 等写到 `energyMax` 的既有逻辑照常更新基础上限（形态 `energyBonus` 仍先加后减）。
- 影响路径：两处回合开始回能（`beginPlayerTurn` 的机体 / 奥特曼分支）、眩晕 `Math.min(1, energyMax)` 与 UI 的 `energyMax` 显示都直接读该派生属性；战斗状态不入存档（`Run` 中无 `energyMax`），无需迁移。当回合流程已获得的能量不回溯扣除（与「弹药充足」可超过上限、切换形态降低上限不回扣的既有口径一致）；新获得爆发后，下一次回合开始按降低后的上限回能。
- 文案：`config.statuses.burst.desc`、README「最终战」规则与上方状态表同步；`tests/engine.test.mjs` 新增整组回归（机体 / 奥特曼、回合开始回能、多层只 -1、衰减 / 直接清除恢复、斯特利姆形态 +1 后仍正确 -1），并更新「带来笑容的花」中依赖旧上限的断言。验证：`node tests/engine.test.mjs` = **462/462**（`node --test tests/engine.test.mjs` 在本机沙箱因 `spawn EPERM` 无法起子进程，改用同一 Node 直接执行）。

## 17. 2026-12-21 非迪迦奥特曼基础手牌降为 3（HANDDRAW-NERF-01）

- `data/config.json` 的 13 个顶层奥特曼模板中，`ultraman / seven / jack / ace / taro / leo / eighty / gaia / dyna / ginga / x / cosmos` 的 `handSize` 由 4 改为 3；`tiga.handSize` 保持 4。未改机体、怪兽或其他数值。
- 口径：只降每回合基础抽牌数。`Battle.drawTigaHand()` 的公式未改，`forms.*.handBonus`、`statuses.power_draw`、`passives` 的加抽、`extra` 入参仍按原逻辑叠加；戴拿奇迹型 `dyna.forms.miracle.handBonus:1` 保留，因此基础为 3 + 1 = 4。机体路线 `mech.draw` 的每回合 5 张不变。其他基础抽牌入口查过：奥特曼回合只走 `drawTigaHand`（`ultraCfg.handSize || 4`）；`codex.js` 的图鉴展示也读同一 `handSize`。
- 测试：`tests/engine.test.mjs` 新增「奥特曼基础抽牌契约」：13 个模板逐一断言非迪迦 `handSize===3`、迪迦 `===4`，并实际调用 `drawTigaHand` 验证 cosmos 空手无加抽抽 3、带 `power_draw` 抽 4、tiga 抽 4、dyna 奇迹型 3+1 抽 4；同步更新盖亚切换手牌、初代 / 戴拿变身和奇迹型旧断言。`tests/cosmos-forms.test.mjs` 的高斯契约与 luna / corona / future 手牌断言由 4 改 3。README 的赛文 / 爱迪手牌与全局基础抽牌说明同步。

## 18. 2026-12-21 哉佩利敖光线基础 +4、每回合成长 +2（ZEPELLION-SCALE-01）

- 只改主牌 `t_zepellion`：`effects[0].base` 15→19，新增 `perTurn:2`；`text` 同步「造成 19 点光线伤害，本场迪迦每经过 1 回合再 +2。」。隐藏的 `t_power_zepellion`（强力哉佩利敖光线）不改：仍 base 40 / offset 1 / 无 perTurn，公式为 40 + 已过回合 + 1。
- `battle.js` 的 `damage_turns`：先按原口径算 `used = Math.max(0, run.tigaTurns - tiga.turnsLeft)`，再算 `e.base + used * perTurn + (e.offset || 0)`，`perTurn` 缺省 1。继续沿用现有 `run.tigaTurns - tiga.turnsLeft`，没有新增回合计数；切换形态不重置已过回合，读档后新战斗重新从 `run.tigaTurns` 起算。`data.js` 的 `describeEffects` 兜底文案也读取 `perTurn`；README 的复合型哉佩利敖数值行同步。
- 测试：engine 新增「哉佩利敖光线」回归，断言数据（base 19 / perTurn 2 / 文案）与实测（刚变身 19、已过 1 回合 21、2 回合 23、3 回合 25；强力哉佩利敖已过 2 回合仍 43；切换形态保留 turnsLeft；`Run` 存读档后新战斗重新起算为 19）。验证：`node tests/engine.test.mjs` = **464/464**；默认测试套件逐文件 **581/581**，另 `cosmos-qa-review` **18/18**（合计 **599/599**）。

## 19. 2026-12-21 流线·爆炸追加获得 4 层能源（STREAM-BURST-ENERGY-01）

- 只改 `data/cards.json` 的 `stream_burst`（流线·爆炸）：原有 `{type:'damage_pierce',amount:24,ignoreDef:true}` 保留；`effects` 追加 `{type:'status_self',status:'energy',amount:4}`，走既有 `status_self` → `addStatus(this.actor,'energy',4)`，不涉及行动能量。`text` 改为「无视防御与护盾，造成 24 点光线伤害，并获得 4 层能源。」。
- 口径：伤害先按原效果结算，随后获得 `statuses.energy` 4 层（无该状态时由 `addStatus` 新建）；不修改 `tiga.energy`，只正常扣除 3 点卡费。原有 24 点 pierce、无视 6 防御与 30 护盾的旧断言（含盖亚 V2 +1 → 实际 25）不变。README 与 knowledge 旧文没有记录该卡数值，无需改数值说明。
- 测试：engine 流线·爆炸段新增断言：无 `statuses.energy` 时打出后为 4、行动能量从 3 只扣到 0、卡面文案包含「获得 4 层能源」，原伤害/穿防穿盾断言保留。验证：默认测试套件逐文件 **581/581**，另 `cosmos-qa-review` **18/18**（合计 **599/599**）。
