# 高斯奥特曼（春野武藏）独立 QA / 红队审查

审查日期：2026-12-21  
范围：当前工作树（未提交）中的高斯四形态、3 张专属卡、六组羁绊、数据契约与跨机制互动。  
角色：独立 QA，不信任实现者 / scout 的结论；以下结论均来自自己读代码、读原始数据并运行独立探针。

## 结论

**PASS（黄）— 原始需求的核心功能全部通过，无红项。**

- **绿**：单向形态图、未来追击门槛、日蚀自然 -2、`cosmos_truth` 适配、满月光波 / 克兹缪姆 / 未来重击的阈值与目标范围、卡欧斯②的效果、六组羁绊的触发时机 / 概率 / 每回合重置 / 真实写入同战后的钩子、数据契约（108 羁绊 / 6 事件 / 13 模板）。
- **黄**：仅发现一类跨角色兼容性问题（Y-1，低严重度）：日蚀把 `turnsLeft` 消耗改成 2 后，只有 `cosmos_truth` 被改成「本轮结束会熄灯」；其他旧的「最后一回合 / 最后持续回合」判定仍是 `turnsLeft <= 1`，在日蚀 `turnsLeft === 2` 的真实最后一回合不会生效。自定义主角 + 高斯 + 这些跨线羁绊可以到达，见下文复现。**不阻断本次原始需求的武藏常规六羁绊验收，但应修。**
- 未发现任何需要判为 NOT READY 的红项 / 核心需求缺失项。

### 缺陷清单（按严重度）

| ID | 严重度 | 位置 | 摘要 |
|---|---|---|---|
| Y-1 | 黄 / 低 | `js/core/battle.js:4049`、`:6855`、`:1680`、`:4373` | 日蚀最后一回合（`turnsLeft=2`）时，旧的「最后一回合」类羁绊 / 被动仍按 `<=1` 判断，无法生效。仅 `cosmos_truth`（`:1292`）做了 `<= formTurnCost()` 适配。 |

Y-1 的详情、复现与建议修复见「黄项」。其他仅仅是口径确认 / 加固建议，不列为缺陷（见文末）。

## 测试结果（自己实际跑过）

- 新独立 QA：`node tests/cosmos-qa-review.test.mjs` → **16 tests / 14 pass / 0 fail / 2 todo**，退出码 0。两条 `todo` 是下面 Y-1 的复现探针（刻意标成 todo，所以整体仍 exit 0；单看它们会失败）。
- 全部默认 + 回归（逐文件 `node`，因为本沙箱 `node --test` 子进程 `spawn EPERM`）：
  - engine 462、mirai-shingo 27、kaito 17、codex-art 3、update 10、scenario 20、redeem 9、cosmos-forms 19、cosmos-bonds 12、backup 15、daily 8。
  - **合计 602 / 602 pass，0 fail**（与 lead 给出的 602 一致；npm test 脚本文本列的是前 9 个文件 = 579，另外 23 来自 backup 15 + daily 8）。
- 额外回归：`xio-daichi-bonds-acceptance.mjs` 20/20、`xio-asuna-acceptance.mjs` 15/15、`mirai-shingo-acceptance.mjs` 38/38、`chester-acceptance.mjs` 87/87 全过。
- 已知且与本轮无关：`ohtori-bonds-acceptance.mjs` 仍有 2 条旧失败（D7 阿斯特拉 / 凤源锁定），和 `knowledge.md` 里记录的旧状态一致；`chester-data-check.mjs` 因沙箱 `spawnSync git EPERM` 无法读基线，不是产品失败。
- 额外做了一次 180 场真实 `Run`/`Battle` 自动出牌 fuzz（武藏六羁绊全开 + 两被动，普通遭遇），**0 未捕获异常**（147 胜 / 33 负）。
- 未做浏览器像素级 / 真实点击验证；UI 接线为静态读代码确认（见「未验证 / 口径」）。

## 逐项需求核对

以下行号均为当前工作树。

### A. 日浦晴光

| 需求 | 实际代码路径 | 结论 |
|---|---|---|
| ① 机体每回合开始，30% 得 1 行动能量 | `js/core/battle.js:4838-4849`（`applyMusashiTurnBonds`）；只 `phase==='vehicle'`；`rng.next()*100 < 30`；`v.energy += 1`（不是 `energy` 状态）。调用点 `applyTurnBonds()` 在能量初始化（`:1181`）之后、`beginPlayerTurn` 的车辆分支（`:1276`）。首个 `start()` 回合同样经过。 | PASS。奥特曼阶段、补给回合不掷骰（现有「每回合开始」钩子口径）；`rng.next()==0.3` 不中。 |
| ② 每回合结束、本回合未用攻击卡时 50% 得 2 层护盾强化 | `:5787-5799`，由 `endTurn` 的 `applyEndTurnBonds()`（`:1443`）调用，位于 `decayStatuses` 之后、敌方阶段之前；同时检查 `hasBond(hiura)` 与 `hasAbility(hiura)`；`!usedAttackCardThisTurn`；`<50`；`addStatus(actor,'dexterity',2)`。 | PASS。对机体与奥特曼都生效；技能 / 防御牌不算用了攻击卡；用了攻击卡时连骰都不掷；新回合经 `beginPlayerTurn` 重置。 |

### B. 风吹圭介

| 需求 | 实际代码路径 | 结论 |
|---|---|---|
| ① 每回合首次使用攻击卡，等概率 2 层力量 / 能源 / 炮火 | `:8847-8857`。`category==='attack'`，`oncePerTurn('musashi_kazeki_first_attack')` 先占位；`rng.pick(['strength','energy','firepower'])`；`addStatus(actor,key,2)`。在 `applyMusashiCardUseBonds`（`playCard` 的 `:2143`）里，位于出牌效果与追击之后。 | PASS。`pick` 均匀（`rng.js:24-26`）；多段 / 自动追击不重复；未命中也会发（独立测试 12 用 `hitChance=0` 验证）；只对 `type:'attack'` 消耗首次。**口径**：效果在本卡伤害之后结算，不增强本卡（现有自测也这样约定）。 |
| ② 成功回避敌方攻击时 30% 得 1 回合光明，每回合最多成功一次 | `:8469-8483`（`onDodgeSuccess`）。`target===this.actor`；有普通 bond + 进阶；只有尚未成功过才掷 `<30`；成功后才写入 once 键并 `addStatus(target,'light',1)`。所有整次回避来源（流星技术 / 伊藤 / 燕子号 / 西条凪）都走这个统一钩子。 | PASS。首次失败不占名额、之后仍可试；成功后同回合不再掷；逐段 miss 不走该钩子（原有约定）。 |

### C. 土井原勉

| 需求 | 实际代码路径 | 结论 |
|---|---|---|
| ① 每回合首次使用卡牌后 40% 抽 1 张 | `:8860-8868`。先 `oncePerTurn('musashi_doihara_first_card')` 再掷 `<40`；任何类别都算；`drawCards(1)`；被 `canPlay` 拒绝的牌不进入 `playCard`，不消耗首次。 | PASS。首次失败已占位；再次使用不会补判；手牌满仍消耗首次。**口径确认**：奥特曼阶段 `drawCards` 仍从普通 `piles.draw` 抽（不是 `tigaDraw`），见文末 U-3。 |
| ② 每回合首次「实际消耗 3 能量」的卡后 25% 返还 1 点行动能量 | `:8872-8882`。`hasBond+hasAbility`、`check.cost === 3`（`check` 是 `canPlay` 的实际费用），先过滤费用再占 `oncePerTurn('musashi_doihara_cost3')`，再掷 `<25`；`actor.energy += 1`。 | PASS。与 `playCard` 实际扣费 `actor.energy -= check.cost`（`:1786`）同源；折扣 3→2 不触发、4→3 触发；失败占首次；返还的是行动能量；可超过 `energyMax`。 |

### D. 森本绫乃

| 需求 | 实际代码路径 | 结论 |
|---|---|---|
| ① 机体燃油耗尽时 40% 得 3 层炮火 | `:4340-4349`，统一入口 `onFuelExhausted()`；它被自然回合末（`:1487`）、`fuel` 效果（`:2751`）、敌方 drain（`:8370`）这三个把 1→0 的点调用，且调用点都有 `before > 0 && after === 0`。`hasBond(morimoto)`、`<40`、`addStatus(v,'firepower',3)`。 | PASS。0→0 不重复、不掷骰；补给后再次耗尽可再触发；只给机体。 |
| ② 奥特曼每回合开始，当前耐久严格 <35% 时 30% 得 1 回合爆发 | `:4852-4864`，位于 `applyTurnBonds()`（`beginPlayerTurn` 的 `:1386`）——在 `tickPoison(this.tiga)`（`:1379`）之后，所以读的是炙蚀后的当前耐久；`tiga.hp*100 < tiga.maxHp*35`；`<30`；`addStatus(tiga,'burst',1)`；只 `phase==='tiga'`，且有普通 bond + 进阶。 | PASS。35% 整不触发；35.0% 以下 30.1% 不触发；每回合独立（可叠）。 |

### E. 藤原树理

| 需求 | 实际代码路径 | 结论 |
|---|---|---|
| ① 每回合首次「成功」对敌施加同战后，100% 让全体敌人各独立随机获得 2 层四选一不良 | `addStatus` 真实写入成功之后才走到尾部钩子（`:7544-7552`，在各类免疫 / 反抵消 / maxStacks 提前 return 之后；`key==='ally'`、`amount>0`、目标非玩家、目标存活、`!enemyPhaseRunning`）。`onMusashiAllyApplied` `:8889-8917` 中 `oncePerTurn('musashi_fujiwara_ally_first')` → 遍历 `[...aliveEnemies()]`，每名 `rng.pick(MUSASHI_DEBUFF_POOL)` → `addStatus(e,key,2)`。池常量 `:82` = `weakness / stall / power_drain / out_of_ammo`。 | PASS。未成功的 `addStatus` 不占首次、不触发；100% 触发无额外概率门；每名独立 pick；有 `musashiAllyProcDepth` 重入 guard。 |
| ② 进阶：每次成功对敌施加同战时，除该目标外每名存活敌人各独立随机 1 层同池 | 同一钩子内 `hasAbility(musashi_fujiwara)` → `aliveEnemies().filter(e !== target)`，每名一次 `pick` → `addStatus(e,key,1)`；与①可同时在一次成功上触发。 | PASS。同回合第二次成功仍触发②；单敌不 pick；目标不吃②；`weak`（干扰）不在池里。 |

额外验证（独立测试 13）：卡欧斯①的回合开始同战也会进入此钩子（真实 `addStatus`），触发①的全体 2 层，并消耗掉本回合藤原的「首次成功」；随后同回合再成功施加同战不会重复①。这是字面规则的合理结果，也与现有 `gentle_power` / `xio_asuna` 走同一钩子的行为一致。

### F. 卡欧斯

| 需求 | 实际代码路径 | 结论 |
|---|---|---|
| ① 每回合开始随机选一名敌人，20% 给 1 层同战 | `:4866-4874`（`applyMusashiTurnBonds`）。机体 / 奥特曼都走 `applyTurnBonds`；先 `aliveEnemies()` 判空（无存活不掷骰），再 `<20`，命中后 `rng.pick(aliveEnemies())`，`addStatus(target,'ally',1)`。首个 `start()` 回合也生效。 | PASS。只从存活里选；无敌人不耗 rng；每回合独立、可叠；失败不 pick。**（实现顺序是先骰 20% 再 pick；概率上等价且安全，不是缺陷。）** |
| ② a 满月光波：改为直接击败场上所有 <40% 的敌人（包含关底 Boss、不要求同战） | `data/cards.json` 的 `cosmos_moonlight_wave.effects[0].advancedOverride`；`battle.js:3227-3241` 的 `viewCard` 在同时 `hasBond + hasAbility` 时用 override 整体替换该 effect 并重算 `view.target` / `view.text`；`executionProfile`（`:5838`）执行时再确认同一条件。 | PASS。只有 bond 或只有能力都不替换；overridden 后 `target=false`、文本为 override.text、范围 `all`、`excludeBoss=false`、`requireStatus=null`；真实打最终 Boss 能直接击败。 |
| ② b 克兹缪姆光线：保留单体光线伤害，同时直接击败场上 <40% 且「非关底 Boss」的敌人，不要求同战 | `cosmos_kuzumiu_ray.effects[0]` 仍是 `damage 30`；`effects[1]` 的 override 只把 `requireStatus` 变为 `null`，范围 `all`、`excludeBoss:true` 不变；`view.target` 仍为 true（因为还有单体伤害） | PASS。最终 Boss 即使低血也不被斩杀（30 伤害照常）；没有同战的低血敌人也能被斩杀；40% 整不杀。 |
| ② c 未来重击不受卡欧斯②强化 | `cosmos_future_smash` 完全没有 `advancedOverride`；`viewCard` 只处理带 `advancedOverride` 的 `execute_low_hp`，所以它保持原样。 | PASS。即使同时有 chaos bond+能力，`view.effects` 与静态数据 `deepEqual`，文本 / id / name 全是未来重击。 |

### G. 形态、持续回合、直接击败卡

| 项目 | 核对结果 |
|---|---|
| 四形态 / 单向图 | `config.cosmos.switchGraph = luna→corona→eclipse→future`、`future:[]`。`canSwitchTo`（`:7979-7987`）在 `switchGraph` 存在时只认图；`switchForm` 先过 `canSwitchTo`。旧形态切换牌强行塞手牌会被 `canPlay` 的 `switchEffect && !canSwitchTo` 拒绝（`:1720-1723`）。`cosmos_form_future` 是 `hidden+unplayable`，不在任何 deck / extraCards。**没有其他卡带 `switch_form→future`，没有其他卡 followup 到它。** |
| 未来只能由日蚀切换卡 + 藤原普通 + 进阶到达 | `cosmos_form_eclipse.followup = {card:'cosmos_form_future', require:{advancedBond:'musashi_fujiwara', form:'eclipse'}}`；`resolveFollowup`（`:2227-2229`）同时检查 `run.hasBond(id)` 与 `this.hasAbility(id)`；`need.form` 在 `applyEffects` 切换之后判定。仅普通 bond 或仅能力都不追、不占 `followupUsedThisBattle`。有 `followupUsedThisBattle` 每场一次；正常牌组也只有这一条自然路径。 |
| 日蚀每回合 -2 的时机 | 只在 `endTurn` 的 `phase==='tiga'` 自然递减点（`:1491-1507`）：`Math.max(0, turnsLeft - formTurnCost())`。`lose_turn`（`:2592-2622`）、敌方 `drain.turn`（`:8361-8365`）、`add_turns`（`:2584`）都仍按原始数值 1 点 / 1 点，不翻倍。`turnsMax` 不变。日蚀当回合切入后当回合末就扣 2（已测）；同日冕→日蚀→未来只在回合末扣 1（已测）。 |
| `turnsLeft` 到 0 / 胜利边界 | 自然扣到 0 → `iwamotoBomb`、`kingMiracleAtTurnEnd`、失败 `defeat reason:'time'`；若同一回合已因克兹缪姆 / 满月光波清场而 `phase==='won'`，`endTurn` 首行直接 return，不会倒计时判负也不扣 turnsLeft。 |
| `cosmos_truth` 旧被动适配 | `:1292` 条件从 `turnsLeft === 1` 改为 `turnsLeft <= formTurnCost()`。日蚀 2 回合适配为最后一回合（2→5、扣 35% 最大HP）；月神 / 日冕 / 未来等价于原来的 1；HP 仍严格 `> 35%`；不会在同一 `beginPlayerTurn` 内二次触发。**2→5→3→1→4 的反复触发是「每个真正最后一回合花 35%HP 换 3回合」的自洽结果，已核对，不是 bug。** |
| 日志回合号 | `tiga.roundNo`（transform 设 1、自然 `endTurn` 后 +1、切形态不变）只用于日志；日蚀 4→2 仍显示第 2 回合而不是跳号。`turnsMax` 没被改写成 2。 |
| 未来形态持续消耗 | `forms.future.turnCost` 缺省 => `formTurnCost()=1`；独立测试确认 4→3。 |
| 满月光波基础 | 3 费，唯一 effect 是 `execute_low_hp`：`thresholdPct:40 / scope:'single' / excludeBoss:true / requireStatus:null`。严格整数比较 `hp*100 < maxHp*40`（非四舍五入百分比），999 max 时 399 杀 / 400 不杀。只处理传入的那个 `target`；不造成 `damage`、不扣护盾、不走防御 / 暴击 / 易伤；`defeatEnemyDirectly`（`:5862-5871`）设 hp=0 / alive=false、发 execute + death fx、调 `itsFreeStun` 与 `onEnemyDefeated` 一次，调用方最后 `checkEnd`。 |
| 「非关底 Boss」过滤 | `isExecutionBossProtected`（`:5846-5849`）与既有 `believe` / `retreatWeak` 同口径：`encounter.kind==='boss'||'final'` 整场保护，或敌人模板 `def.boss===true`。`e1_boss` / `e3_final` / `f1_elite` / 普通遭遇里的 `boss_gorzan` / `kind:'boss'` 里的普通怪都受保护。满月光波在卡欧斯②后 `excludeBoss:false`，所以包含关底 Boss。 |
| 克兹缪姆光线 | 3 费、30 光线；effects 顺序为 `damage 30` → `execute_low_hp {40, all, excludeBoss:true, requireStatus:'ally'}`，真实先走伤害再按当前 hp 判 40% 严格门槛（430→400 不杀；429→399 杀；都是同战场景）；`requireStatus` 使用的 key 确为 `ally`（`config.statuses.ally.name='同战'`）；非主目标同战低血也会被杀，非主目标无同战就算 <40% 也只被主目标 30 伤害之外的处决不碰。 |
| 未来重击 | 独立卡 `cosmos_future_smash`：3 费 36 光线、`execute_low_hp {45, all, excludeBoss:true, requireStatus:'ally'}`，无 advancedOverride / 无 followup / 无 kuz 标签。门槛严格：486→450 不死、485→449 死。未来牌组只放它，不含克兹缪姆；未来切换会整副重建牌堆（`switchForm` → `resetTigaPiles('future')`）。`battle.js` 源码中没有 `cosmos_kuzumiu_ray` 字样，当前也不存在任何「克兹缪姆专属」伤害 / 处决钩子会被未来重击误吃；通用光线加成（如「光」+3）照常生效。 |
| 直接击败只一次 | 多敌全体斩杀时 `onEnemyDefeated` 恰好每敌一次（独立测试 8 用 3 敌计数=3），`execute` / `death` 各 3，`victory` 仅 1（`checkEnd` 二次调用早返回，不会重复发）。已死的敌再调 `defeatEnemyDirectly` 返回 false。 |

## 黄项：旧「最后一回合」判定未适配日蚀（Y-1）

### 现象

日蚀把每回合自然消耗改成 2 后，**`turnsLeft === 2` 这一轮结束时就会到 0 判负**，所以 `turnsLeft === 2` 就是日蚀语境下的「最后一回合」。实现只为 `cosmos_truth` 改成了 `turnsLeft <= formTurnCost()`（`:1292`），以下旧判断仍是 `turnsLeft <= 1`：

| 位置 | 旧能力 | 在日蚀 `turnsLeft=2` 时 |
|---|---|---|
| `js/core/battle.js:4049` | 野瑞八隅·我怎么可能不怕死呢（进阶）：奥特曼最后一回合伤害翻倍 | 不翻倍（该轮结束会输，实际就是最后一回合） |
| `js/core/battle.js:6855` | 千树怜·西条凪（进阶）：最后一个持续回合，攻击卡命中恢复 1 点耐久 | 不恢复 |
| `js/core/battle.js:1680` | 乡秀树·向勇敢的 MAT 战士致敬：奥特曼最后一个回合所有卡只花 1 点 | 不触发 |
| `js/core/battle.js:4373` | 千树怜·生命的倒计时 `countdownActive()`：最后一回合的增伤 / 承受伤害翻倍 / 炙蚀翻倍 | 不触发 |

后两处是**被动**，普通武藏 / 本次六条羁绊拿不到；前两处是**羁绊**，`protagonist:'custom'`（`Run.bondPool` 对 custom 返回全量 `db.bondList`，`run.js:248-252`）并用 `ultraman:'高斯奥特曼'` 时可以拿到。它们是在本次日蚀机制之前写的，故这是新机制带来的跨线兼容问题，不是原需求条文的直接违例。

### 复现（也写成独立测试 `tests/cosmos-qa-review.test.mjs` 的末尾两条 todo）

```js
// Y-1: 日蚀 turnsLeft=2 应为最后一回合
const { b } = makeBattle({
  seed: 3301, protagonist: 'custom', ultraman: '高斯奥特曼',
  bonds: ['yazumi'], abilities: ['yazumi'],
});
toTiga(b);
b.tiga.form = 'eclipse';
const e = ...; e.maxHp = 1000; e.hp = 1000;
b.tiga.turnsLeft = 2;
b.tigaAttack(e, 10, 'light');
// 实际：maxHp-hp = 10；期望（最后一回合翻倍）：20
// 对照：turnsLeft=3 →10，turnsLeft=1 →20
```

第二个复现：custom + 高斯 + `chigusa_nagi`（普通 + 进阶），`toTiga` → `tiga.form='eclipse'` → `turnsLeft=2`、`tiga.hp=200` → 打 `cosmos_eclipse_blade` 命中 → `tiga.hp` 仍是 **200**（期望 201，因为最后一个持续回合命中回 1）。

测试文件里这两条用 `{ todo: ... }` 标记，因此 `node tests/cosmos-qa-review.test.mjs` 汇总为 `pass 14 / fail 0 / todo 2`、exit 0；要看失败输出可把 `todo` 选项去掉或直接看 `tests/cosmos-qa-review.test.mjs` 末尾的断言。

### 建议修复

1. 加一个统一谓词（例如 `isLastTigaRound()` = `phase==='tiga' && turnsLeft <= formTurnCost()`）；`cosmos_truth` 也用同一谓词，避免再散落比较。
2. 把 `4049`、`6855`、`1680`、`4373` 的 `<= 1` 改成该谓词。
3. 增加回归：日蚀 `turnsLeft=2` 时 yazumi 进阶伤害翻倍、chigusa_nagi 进阶命中回血、`matSalute` 的末回合 1 费与 `lifeCountdown` 的末回合增伤也应生效；`turnsLeft=3` 不应生效。

## 非缺陷观察 / 待产品确认口径

这些不按 bug 计入结论，但都实地核过：

- **U-1 `switchForm('future')` 的公共 API 不检查藤原进阶。** `canSwitchTo('future')` 在日蚀下返回 true（`switchGraph.eclipse=['future']`），`switchForm` 不额外看羁绊。当前**玩家不可达**：全库只有 `cosmos_form_future` 带 `switch_form→future`，它 `hidden+unplayable`，不在任何 deck，`canPlay` 会先被 `unplayable` 挡住；唯一自然路线是 `resolveFollowup` 的 `advancedBond` 检查。属于防御性加固点：若以后加通用的「切换形态 / 随机获得卡牌」效果，需要重新审视。未据此判失败。
- **U-2 `canPlay` 不校验 `view.form` 与当前形态。** 这是引擎的既有约定（各形态靠手牌通过 `switchForm` 重建来隔离）；正常牌组 / 切换流程不可能在日蚀手里拿到 `cosmos_future_smash` 或未来手里拿到克兹缪姆。不是本轮可达缺陷，但也是上述加固点的同类风险。
- **U-3 土井原①在奥特曼阶段「抽 1 张牌」走 `drawCards(1)`，抽的是普通 `piles.draw`（机体抽牌堆），不是形态牌组 `tigaDraw`。** 我用独立探针验证：高斯 `transform()` 后 `piles.draw` 还 6 张车体卡，打出 1 张抽卡触发 40% 后手牌多的是 `evade`（mode='vehicle'），`tigaDraw` 长度没变。`drawOneTigaCard` 另有一套。该 `drawCards` 是既有通用抽牌，包括 mirai_marina 等既有羁绊在奥特曼阶段也这么用；`cardEl` / `handLimit` / 切换时非 tiga 手牌归普通弃牌堆的代码说明混合手牌可能是既有设计。**原文只说「抽 1 张牌」，故不判缺陷；若产品本意是抽当前形态牌组，则这是另一个待修点（应改用 `drawOneTigaCard()`）。** 我的 QA 测试没有把这一点写成失败断言。
- **U-4 藤原钩子显式排除了敌方阶段**（`:7550` 的 `!enemyPhaseRunning`）。敌方阶段唯一会「对敌施加同战」的旧途径是雷蒙被动「一百头怪兽们，听听我的心声」（`:6577-6586`，需 custom + 该被动；不在武藏常规池）。按实现建议口径（避免敌方阶段再触发玩家每回合首次）接受。未判缺陷。
- **U-5 补给回合 / 燃油耗尽直接变身那一下跳过 `applyTurnBonds`。** `beginPlayerTurn` 在 `:1138/:1157/:1172` 等提前 return，日浦① / 卡欧斯①在补给回合不掷骰。这符合本项目既有「补给回合不能行动」及所有既有回合开始羁绊的口径（实现自测也这样断言）；如果产品要把「每回合开始」按字面覆盖补给回合，需要统一改所有回合开始效果，不能只改这两条。
- **U-6 风味文字与状态名**：羁绊文案沿用需求原文「迟缓」，引擎状态 key 与 UI 名是 `stall` / 「凝滞」。效果正确、池也正确；只是文案名与状态 chip 名不同，可能让玩家找不到「迟缓」；需求原文如此，不判错。
- **U-7 附注**：`cosmos_truth` 在日蚀 `turnsLeft=2` 和之后的 `turnsLeft=1` 都可能触发（每次 35% 最大 HP 换 +3）。这是「真正最后一回合」逐次判定的自洽结果，不是双触发。

## 已读但未逐像素验证

- 浏览器真实 UI 没有跑：读了 `js/main.js`（`execute` fx 分支、`form` 横幅用 `ultraCfg.forms`）、`js/ui/screens/codex.js`（`advancedBond` 文案、隐藏的 `cosmos_form_future` 追击区展示，`followupSection` 按 `cfg.forms` 过滤）、`js/ui/components.js:174-175`（`cardEl` 在战斗中走 `app.battle.viewCard`，所以卡欧斯②后的文本 / 目标提示会跟着变）、`js/ui/screens/battle.js` / `main.js:819-832`（`canPlay().view.target` 决定是否选目标）。代码接线一致，但没有做浏览器点击 / 像素验证。`node --test` 的 spawn 在本沙箱被拒，已改逐文件 `node`。
- `chester-data-check.mjs` 的基线比对因为 `spawnSync git` 在本沙箱 `EPERM` 没跑成；与代码无关。
