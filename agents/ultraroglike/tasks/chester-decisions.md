# 切斯特机体与羁绊 · 实施契约与口径（lead 冻结）

> 依据：`chester-himeya-chigusa.md` 原始需求 + 用户 2026-12-17 确认：
> 本轮只做四阶切斯特机体、六张专属卡、12 条羁绊与六张卡图；**不新增奈克瑟斯战斗模板/卡池**；两位角色**保持锁定**（`locked:true`、`enabled:false`、`lockNote:"内容制作中"`），不新增招募事件；不开放、不改解锁流程。变身、耐久继承、最终 Boss 回满与平衡验证均用**内存测试替身**，不得把替身写进正式 `data/config.json`。本轮不做机体立绘、不发布。

## 1. 冻结 ID

### 机体 / 协战
- T1 `chester_assault`（突击型切斯特）→ 协战 `chester_meta_field`
- T2 `chester_combine`（突击型切斯特·合体）→ 协战 `chester_memory_clear`
- T3 `chester_mega_cannon`（百万加农炮切斯特）→ 协战 `chester_precog`
- T4 `chester_hyper_strike`（超高音速强击型切斯特）→ 协战 `chester_cheer`

两位主角的 `mechs` 均为 `["chester_assault","chester_combine","chester_mega_cannon","chester_hyper_strike"]`。四台均 `fuelTransform: true`、`draw:5`、`glyph` 分别用 切 / 合 / 百 / 强；**不写 `art`（本轮无机身立绘，按 glyph 占位）**。属性与初始卡组严格按需求表。

### 卡牌 / 状态
- `abylock_missile` 阿比洛克导弹
- `strike_vanisher` 突击射线
- `mega_cannon_vanisher` 百万加农突击射线
- `ultimate_vanisher_charge` 终极射线充能
- `ultimate_vanisher_shot` 终极射线射击
- `hyper_strike_vanisher` 超级突入射击
- 新状态 `ultimate_ray_charge`（终极射线充能）

六张卡均 `mode:"vehicle"`、非消耗（不写 `exhaust`）。卡图路径统一 `assets/art/cards/<卡牌ID>.png`（美术生成后接线；最终必须存在）。

### 羁绊（全部 `trigger:"passive"`、`effects:[]`、`abilityEffects:[]`、`protagonist` 精确归属；同名人物使用独立 ID）
- 千树怜：`chigusa_nonomiya`（野野宫瑞生）、`chigusa_komon`（孤门一辉）、`chigusa_nagi`（西条凪）、`chigusa_kirazawa`（吉良泽优）、`chigusa_umimoto`（海本隼人）、`chigusa_mizuhara`（水原沙罗）
- 姬矢准：`himeya_sera`（塞拉）、`himeya_komon`（孤门一辉）、`himeya_nagi`（西条凪）、`himeya_kirazawa`（吉良泽优）、`himeya_sakuta`（佐久田惠）、`himeya_negoro`（根来甚藏）

名称建议沿用现有格式「人物·普通能力名」，`abilityName` 为进阶标题，`desc`/`abilityDesc` 忠实使用需求文字；角色/职位的 flavor 可微调。不要写 `trigger`/`effects` 里的数据钩子来假装生效；本轮全部由 `battle.js` / `run.js` 钩子实现。

## 2. T4 共用建模

唯一 T4 机体 `chester_hyper_strike` 上加：

```json
"loadouts": {
  "himeya_jun": { "deck": ["vulcan","vulcan","evade","evade","laser","laser","missile","missile","ultimate_vanisher_charge","ultimate_vanisher_shot"], "special": ["ultimate_vanisher_charge","ultimate_vanisher_shot"] },
  "chigusa_ren": { "deck": ["vulcan","vulcan","evade","evade","laser","laser","missile","missile","hyper_strike_vanisher","hyper_strike_vanisher"], "special": ["hyper_strike_vanisher"] }
}
```

顶层 `deck`/`special` 必须保留一套完整可用的 fallback，**统一取千树怜版**；`Run.mech` 按当前 protagonist 合并 loadout。引擎新增 `mechFor(db, mechId, protagonistId)`（`js/core/data.js`）供 `Run` 与 UI 共用；`supplyOptions` 的封禁列表须包含所有 loadout 的 special；`data.js` 校验各 loadout 的 deck/special 卡 id。T1–T3 共享同一 `deck`/`special`。

## 3. 卡牌效果字段（不新增 effect type）

- `damage`：
  - `shieldIgnorePct`（0–100）：本次命中无视目标该百分比的当前护盾；被无视部分不参与吸收也不消耗。有效吸收上限 = `block - floor(block * shieldIgnorePct / 100)`。多来源百分比**相加**（如 50% + 25% = 75%），上限 100%。
  - `boostIfSelfStatus` + `boostAmount` + `consumeSelfStatus`：自身拥有该状态时，以 `boostAmount` **替换**原 `amount`；`consumeSelfStatus:true` 时在伤害结算前消耗该状态（无状态时用 `amount`，不消耗）。`ultimate_vanisher_shot` 用 `amount:30, boostIfSelfStatus:"ultimate_ray_charge", boostAmount:55, consumeSelfStatus:true`。
- `status_enemy`：
  - `ifSelfNoDebuff:true`：自身无 `type:"debuff"` 状态时才执行。
  - `ifSelfStatus:"light"`：自身拥有该状态时才执行（不消耗）。
  - `requireAllHits:true`：本张卡的全部攻击伤害段都命中**原始目标**（原始目标仍存活且该目标累计命中数 = 本卡总攻击段数）后才执行；转火/提前死亡不补发。
  - `onlyOriginalTarget:true`：原始目标已死亡时不转火施加；本轮五张带状态牌均使用。 
- 数据形态：
  - 阿比洛克导弹：`[{"type":"damage","amount":8,"times":3},{"type":"status_enemy","status":"poison","amount":2,"requireAllHits":true,"onlyOriginalTarget":true}]`
  - 突击射线：`[{"type":"damage","amount":24},{"type":"status_enemy","status":"vulnerable","amount":2,"ifSelfNoDebuff":true,"onlyOriginalTarget":true}]`
  - 百万加农突击射线：`[{"type":"damage","amount":36,"shieldIgnorePct":50}]`
  - 终极射线充能：`[{"type":"status_self","status":"ultimate_ray_charge","amount":1},{"type":"draw","amount":2}]`
  - 终极射线射击：`[{"type":"damage","amount":30,"boostIfSelfStatus":"ultimate_ray_charge","boostAmount":55,"consumeSelfStatus":true}]`
  - 超级突入射击：`[{"type":"damage","amount":20},{"type":"status_enemy","status":"vulnerable","amount":2,"onlyOriginalTarget":true},{"type":"status_enemy","status":"imbalance","amount":1,"onlyOriginalTarget":true},{"type":"status_enemy","status":"poison","amount":2,"ifSelfStatus":"light","onlyOriginalTarget":true}]`
- 卡面 `text` 必须写明需求中的全部限制（多段逐次命中/三段落点全中才上炙蚀、充能不可叠加/跨回合/不跨战斗/变身清除、非消耗等）。不要新增 `KNOWN_EFFECTS` 条目；如实现者认为必须新增 type，先回报 lead，不得单方面添加。

### `ultimate_ray_charge`
```
{ "name":"终极射线充能", "glyph":"充", "color":"#e8d48a", "type":"buff", "decay":false,
  "maxStacks":1, "clearOnTransform":true,
  "desc":"终极射线射击的基础伤害提高至 55，使用后消耗；不可叠加、跨回合保留、不跨战斗、变身时清除。" }
```
引擎支持 `maxStacks:1`（重复获得不叠层，但充能卡仍抽 2 张）；不加入 `decayStatuses`；`transform()` 的 `carried` 过滤按 `clearOnTransform` 排除；不属于 debuff，T2/普通净化不清；仅存 `Battle`，不进 run 存档。

## 4. 战斗、伤害与触发口径

### 通用
- 机体协战（T1–T4）仅机体阶段生效，沿用现有 `applyTurnAssist` / 机体阶段惯例；`fuelTransform` 触发时先变身，不发生该回合机体协战/抽牌。
- “攻击命中”= 玩家攻击卡伤害段未被闪避并进入伤害结算；**即使被护盾完全吸收或被免疫降为 0**也算命中；“受到伤害/损失耐久”仍只按实际 HP 损失判定，不能用命中代替。被闪避、自伤、持续伤害不算攻击命中；协战/羁绊的额外伤害不算新的攻击命中，不再触发任何追加伤害/命中计数。
- 额外伤害不得递归触发 T1、任何羁绊额外伤害或命中计数。T1 追加伤害沿用银色雄鹰式协战：`attack:true, assistBonus:true, type:"firepower"`，吃护盾/通常减伤；吉良（千树）与根来（姬矢）的额外伤害沿用既有羁绊追加伤害惯例（`bond:true`，不吃护盾；类型继承本次命中伤害类型），只结算伤害、不记为新的攻击命中。
- “每回合首次/最多 N 次”按 `playerTurns`（跨变身单调递增的回合标识）记录；不因变身丢失，也不把同一回合的机体/奥特曼当成两个回合。每战累计计数存 Battle 实例，跨变身保留、新战斗清零。
- 取整：T4 +20% 用 `Math.round`（与吉井玲子增伤先例一致；吉井原 +10%，2026-12-17 已按用户要求上调为 +20%）；野野宫 +25% 护盾用 `Math.round`（与现有护盾 +30% 先例一致）；塞拉 50% 转盾用 `Math.floor`（需求明定）；百分比治疗分别为 `max(1, floor(基数*百分比/100))` 再封顶；部分护盾无视的取整按第 3 节。
- 额外伤害不递归：所有新回调必须排除 `assistBonus`、`bond`、反击/反伤、自伤和 `extraDamage` 等追加伤害来源。

### 四阶协战与专属卡
- T1 `chester_meta_field`：每回合首次攻击卡命中带 `异生兽` 词条的敌人时，对其追加 5 点火伤（同样的 `assistBonus` 伤害）；每回合一次；命中非异生兽/未命中不消耗机会；追加伤害不再次触发。
- T2 `chester_memory_clear`：机体回合开始，**燃油耗尽分支之后、能量初始化/冻结能量惩罚/眩晕/石化/麻痹判定之前**，按 `cfg.statuses[k].type==="debuff"` 且值>0 的 key 用 `rng.pick` 随机选一个，整 key 删除（全部层数/持续回合），走统一清除回调；无候选不触发；只清一个；T2 的清除属于“成功清除”。
- T3 `chester_precog`：机体阶段 `drawCards` + `flushBonusHand` 之后，对当前手牌中 `view.type==="attack"` 且 `costOf(inst) >= 2` 的卡用 `rng.pick` 选一张，写 `inst.discount += 1; inst.discountTurn = this.turn`；仅本回合有效；无合格卡不触发/不报错。
- T4 `chester_cheer`：机体阶段 `fuel === 1` 时，攻击卡伤害在 `vehicleDamage` 加伤阶段 `Math.round(d*1.2)`（不作用于协战/羁绊额外伤害、持续伤害及奥特曼阶段）。机体阶段获胜（`finish()` 时 `phase==="won"` 且未进入奥特曼形态）且成功同步 `run.ultraHp` 后，按奈克瑟斯最大耐久恢复 3%（`Run.healUltraPct(3)`，`ultraHp===null` 时无收益）。
- 终极射线充能：重复使用不叠层但仍抽 2；跨回合保留；新战斗清空；变身时必须从 `carried` 排除；使用射击时有充能则消耗并改为 55，无充能打 30。射击非消耗。
- 阿比洛克导弹：三段均按现有连射命中衰减；全部命中才施加 2 层炙蚀；若目标提前死亡/被替换，不补发；多段只算一次攻击卡，不触发多张卡上限的多次计数。
- 突击射线：自身无任何 debuff 才额外施加 2 层装甲破损；仅有充能/光明等增益仍算“无不良状态”。
- 超级突入射击：20 光线 + 2 层装甲破损 + 1 回合失衡；自身拥有光明时额外 2 层炙蚀；伤害低于终极射线射击（20 < 30/55）。
- 百万加农突击射线：36 光线；无视目标 50% 当前护盾；按第 3 节公式。

### 12 条羁绊
- 阶段：明确以“奈克瑟斯/奥特曼形态”为主语的条目只在该形态生效：`himeya_sera` 进阶（仅 `heal` 目标为 `this.tiga` 且实际恢复>0）、`himeya_kirazawa` 普通（仅敌方攻击命中 `this.tiga`）、`chigusa_komon` 进阶（仅奥特曼阶段获胜，即 `finish()` 时 `this.tiga` 存在且获胜）。`chigusa_nagi` 进阶按“机体最后一燃油回合（`fuel===1`）或奈克瑟斯最后持续回合（`turnsLeft<=1`）”。其余未限定阶段者机体/奥特曼两阶段均生效；不要求任何人间体被动已解锁。
- `chigusa_nonomiya` 普通：每次成功清除自身一种 debuff，获得 6 护盾（每种被清状态算一次；T2 清除也算；卡牌/效果清除算；自然到期、变身硬控解除、主动消耗/抵消不算）。进阶：当前 `actor.hp*100 < actor.maxHp*40` 时，本次获得的护盾 +25%（作用于所有 `gainBlock` 来源，按现有护盾加成顺序）。
- `chigusa_komon` 普通：按实际新增的 `light` 持续回合累计，每满 4 回合获得 1 层 `energy` 状态（并非行动能量），余数保留；变身继承的光不算“获得”；跨变身保留、每战清零。进阶：奥特曼阶段获胜后，`finish()` 同步 `ultraHp` 后恢复 4%（`healUltraPct(4)`）。普通与进阶同时生效。
- `chigusa_nagi` 普通：当前 actor 耐久 <50% 时，每次敌方攻击整次行动闪避率 +10 个百分点；整次攻击只判一次；既有一次性闪避先结算，未被闪避时再进行该 10% 判定（不改变既有闪避源本身）。进阶：机体最后一个燃油回合或奈克瑟斯最后一个持续回合中，每张攻击卡每次成功命中敌人，恢复当前 actor 1 点耐久（按段/按目标命中计；协战/羁绊额外伤害不算；封顶最大耐久）。
- `chigusa_kirazawa` 普通：每次成功受到一种/一次 debuff 后获得 1 层 `power_draw`，每回合最多 1 次；被免疫、抵抗、水原减到 0 或未实际施加不触发。进阶：自身拥有 `light` 且攻击卡命中拥有至少两种不同 debuff 的敌人时，每张攻击卡首次满足条件造成额外 3 伤害（`bond` 追加，类型继承命中类型；多段/群体只触发一次）。
- `chigusa_umimoto` 普通：任何战斗胜利后，以 `finish()` 同步后的胜利快照检查 `run.ultraHp`，若已初始化且 <50% 则 `healUltraPct(2)`；`null` 视为满，不治疗。进阶：从**解锁进阶能力后**开始累计胜利场次，每 3 场 `healUltraPct(6)`；计数写 `run.bondProgress.chigusa_umimoto.victories`，跨战斗保留；每场结算一次。
- `chigusa_mizuhara` 普通：`applySpaceBeastSpawn` 兑现 `spaceBeastPending>0` 时，给当前 actor +1 `power_draw`；每个敌人实例只触发一次（多层/多只分别按实例一次；pending=0 不触发）。进阶：当前 actor 有 `light` 时，新施加到自身的 debuff 数值 -1（最低 0）；每种状态应用独立处理；减至 0 视为未成功施加，不触发任何“受到状态”类效果（含吉良普通、星空之鸟等）；对增益无效。
- `himeya_sera` 普通：每次攻击暴击（含多段每段独立）计数，每累计 3 次获得 1 层 `power_draw`，余数保留；跨变身保留、每战清零；两阶段。进阶：战斗中 `heal()` 目标为 `this.tiga` 且实际恢复>0 时，额外获得 `floor(实际恢复量*50%)` 点护盾（走 `gainBlock`）；场外治疗/治疗量为 0 不触发。
- `himeya_komon` 普通：每使用 5 张光线攻击卡，使当前 actor 获得 1 回合 `light`（按出牌次数，不按段数/是否命中；追击不算新卡；跨变身、每战清零）。进阶：当前 actor 耐久 <30% 时，每回合开始获得 1 层 `strength` 与 1 层 `energy` 状态；两阶段均生效。
- `himeya_nagi` 普通：攻击卡未命中时，每漏一段/目标 +1 层 `keen_sight`，每回合最多 2 次；下回合重置；两阶段。进阶：每回合首次成功暴击获得 8 护盾（每回合一次；两阶段）。
- `himeya_kirazawa` 普通：仅奥特曼阶段；敌方攻击命中 `this.tiga` 每累计 3 次获得 1 层 `power_draw`，余数保留、跨变身保留、每战清零；自伤/持续伤害不计。进阶：每回合首次攻击命中拥有护盾的敌人时，仅该次命中无视其 25% 护盾；未命中/无盾目标不消耗机会；与卡牌 `shieldIgnorePct` 百分比相加、上限 100%；两阶段。
- `himeya_sakuta` 普通：进入休整节点时 `Run.healUltraPct(5)`（`travel` 到 `rest` 节点时一次；`ultraHp===null` 无收益）。进阶：**整个回合（含敌方行动阶段）结束时**若自身本回合没有损失过任何 HP（伤害、灼烧/炙蚀、自损等均计入；治疗回满不抵消损失），恢复当前 actor 1%（按当前 actor 最大耐久，`max(1,floor(...))`，封顶；不依赖石之翼，两者可同回合触发）。引擎可按此语义在回合末、下一回合开始前结算；若此时战斗已结束则不结算。
- `himeya_negoro` 普通：每次敌人死亡，若 `tid` 未在 `run.bondProgress.himeya_negoro.species` 中则记录；每新增 2 个种类获得 15 经费；已记录种类不重复；记录与计数跨战斗保留；旧档缺省为空并安全。进阶：攻击卡命中拥有 `strength`/`energy`/`firepower` 任一状态的敌人时，每张攻击卡首次满足条件额外造成 5 伤害（`bond` 追加，类型继承命中类型；不递归；两阶段）。

### 恢复与胜利结算
- 新增 `Run.healUltraPct(percent)`：`run.ultraHp == null` 返回 0 且保持 null；否则 `amount = max(1, floor(run.tigaMaxHp * percent/100))`，按 `run.ultraHp` 当前值封顶，写回并返回实际治疗量；只改 `run.ultraHp`，不触发战斗内 `heal` / 塞拉护盾等联动。
- `finish()`：胜利时先同步 `vehicleHp` / `ultraHp`，然后以**治疗前的胜利快照**判定所有胜利触发条件（避免先后治疗影响 `<50%` 阈值），按固定顺序执行：T4 机体胜利 3%（仅机甲阶段胜利）→ 千树孤门进阶 4%（仅奥特曼阶段胜利）→ 千树海本普通 2%（同步后 ultraHp<50%）。每次各自 floor/min1/封顶。`finish()` 若被重复调用，不应重复发胜利治疗（可加幂等保护，但不得破坏现有 `finish()` 行为）。
- `Run.recordVictory()`：保留现有统计与其他被动；追加千树海本进阶胜场计数（仅进阶已解锁时计数），每满 3 场治疗 6%（`healUltraPct(6)`）；计数入 `bondProgress`。`main.afterBattle` 与 `tests/balance.mjs` 都会在 `finish()` 后调用它，不能依赖 UI 单独实现。
- `Run.travel(id)`：设置 current 后若是 `rest` 节点且 `himeya_sakuta` 羁绊存在，调用 `healUltraPct(5)`（不加到 `restHealAmount`，不触发战斗联动）。平衡模拟若手动模拟休整节点，需走同一入口/等价调用。
- 不改变 `ultraHp` 其他既有行为、最终 Boss 变身回满、`spaceBeastPending`、`withRaidMech` 等现有测试；现有未提交的千树怜 `countdownActive`/`raphael` 改动必须保留。
- 跨变身保留的 Battle 累计（塞拉暴击、孤门光线卡、吉良敌方命中、孤门光明回合）不可依赖会随变身重置的 `this.turn`；不得写入 Run 存档。跨战斗持久只有 `bondProgress`（海本胜场、根来种类），`toJSON` 写出、`fromJSON` 安全归一化；不升级 `SAVE_VERSION`。

## 5. 测试替身与平衡
- 正式配置不加 nexus 模板、不改 `ultraList`、不加 `protagonists[].ultra`、不改锁定、不加 `freeHosts`/事件。
- 引擎测试可用内存临时替身（如给临时测试主机挂一个单形态模板）验证真实切斯特的 `fuelTransform`、耐久继承、最终 Boss 回满、充能变身清除、胜利治疗；测试结束恢复；断言正式配置仍无 nexus 模板且两人仍锁定。不得用默认回退的迪迦行为当作需求通过。
- 不采用默认回退模板做验收结论。平衡工具用测试专用 `--allow-locked` + `--standin-ultra`（如初代 `ultraman`）开关，仅内存生效，输出须明确标注替身；默认行为保持原样，不改正式数据/锁定/星级/starNote。AI 对充能/条件字段的评分可做轻量支持；结果仅为同替身条件下的相对纵向/横向比较，不能宣称奈克瑟斯正式平衡完成。
- 本机正式敌人无任何 `异生兽` 标签；T1 协战与水原普通用现有测试异生兽 fixture 验证，**本轮不改 `enemies.json`、不新增敌人/标签**；作为已知内容依赖上报。
- 前端不改自定义主角羁绊池（保持现有“自定义可取所有羁绊”行为），不改选人/解锁流程，不加战斗 UI；只做锁定角色图鉴/机体/卡组展示修正（避免“1/4 已拥有”误显、T4 两套 loadout 正确展示），并保证无图用 glyph。

## 6. 工作包与写范围
- **CHESTER-C1（content）**：仅 `data/config.json`、`data/cards.json`、`data/bonds.json`；写入全部 4 机体、6 卡、12 羁绊、状态、两位 `mechs` 与 T4 `loadouts`；保留 WIP 的 `life_countdown`/`raphael` 文案与其他数据；不碰事件/敌人/剧本/测试/UI/文档。先完成数据并回报，供 engine/QA 使用。
- **CHESTER-E1（engine）**：`js/core/**` + `tests/engine.test.mjs`（及必要时 `tests/backup.test.mjs` 相关新增，或交 QA）；实现基础设施、T4 loadout、四协战、六卡、T4 治疗与上述测试；不写 `data/**`、UI、文档。
- **CHESTER-E2（engine）**：12 条羁绊、全部事件/计数/存档/恢复钩子及逐条测试；在 E1 后下发。
- **CHESTER-B0（qa）**：扩展 `tests/balance.mjs`（`--allow-locked`、`--standin-ultra` 等，仅内存）及必要指标；不改产品代码/正式数据；完成工具后回报，供 content/QA 跑平衡。
- **CHESTER-F1（frontend）**：图鉴/锁定展示/T4 loadout 展示，具体在数据与 `mechFor` 落地后下发。
- **CHESTER-B1（art，进行中）**：六张卡图；只交 `assets/art/cards/**` 与自检图，不改数据。
- **CHESTER-Q1（qa）**：全部实现后独立验收（含旧档、卡图、冒烟、平衡），另由 lead 指派文档更新。

## 7. 本轮已知欠账（须在最终汇总如实说明）
1. 两位角色仍锁定，不能选人/试用/正式游玩；图鉴可见内容。
2. 没有奈克瑟斯战斗模板/卡池/`ultraList` 注册；未来解锁需补红/蓝青年模板、卡池与故事/招募内容。
3. 正式敌人无 `异生兽` 词条；T1 协战与水原普通需待后续敌人内容才能在正式对局触发。
4. 四台切斯特机体无机身立绘（仅六张卡图）；图鉴按 glyph。
5. 平衡仅测试替身下的相对结论，不等同奈克瑟斯最终平衡。
