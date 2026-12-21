# 春野武藏（高斯奥特曼）六组羁绊实装设计

> 只读侦察报告；未修改任何源码 / 数据。以下行号是 2026-12-21 工作树的快照：`battle.js` 8972 行（SHA256 前缀 `72B206A9E6A2`）、`run.js` 937 行、`data.js` 471 行、`config.json` 5757 行、`bonds.json` 1444 行。另一 worker 改动后请以方法名重新定位。
>
> 本批全部是**运行时条件触发**，不是 `combat_start` 静态效果：每条羁绊一条记录，普通能力进 `desc`/`effects`，进阶能力进 `abilityName`/`abilityDesc`/`abilityEffects`。全部建议 `trigger:"passive"`、`effects:[]`、`abilityEffects:[]`，由 `battle.js` 按 id 硬编码。

## 0. 先看结论

1. **共追加 6 条羁绊记录（102 → 108）**。每条记录同时代表“普通 + 进阶”；进阶没有独立记录，解锁后把**同一个 bond id** 放进 `run.bondAbilities: string[]`。`Ability` 判定统一用 `this.run.hasBond(id)`（普通）与 `this.hasAbility(id)`（进阶）；后者的定义是 `(this.run.bondAbilities || []).includes(id)`（`battle.js:4728-4730`）。
2. **必须补 6 条招募事件**。现有通用测试 `tests/engine.test.mjs:13798-13809` 会检查“`db.bondList` 每条羁绊都有事件、事件 protagonist 一致、有 `add_bond` 选项”。当前 `events.json` 104 条事件中没有任何 `haruno_musashi` 事件，所以只加 6 条 bond 不只会让玩家无法在局内招募，还会直接挂测试。
3. **当前武藏仍不可玩**：`data/config.json:426-454` 是 `locked:true`、`enabled:false`、`mechs:[]`，且没有 `ultra` 字段；`data/config.json` 没有 `cosmos` 奥特曼配置，`ultraList()`（`data.js:165-168`）也没有高斯。若不另做解锁/模板，bonds 只能被测试用 `new Run(..., {protagonist:'haruno_musashi'})` 直接构造，玩家选不到。详见 A.5。
4. **最关键的状态映射坑**：文本“虚弱 / 迟缓 / 空能 / 弹尽”必须使用 `weakness` / `stall` / `power_drain` / `out_of_ammo`。**不能用 `weak`**——`weak` 是“干扰”（伤害 ×0.75），`weakness` 才是“虚弱”（物理伤害 -1/层）。现有状态下 `stall` 的显示名是“凝滞”，不是“迟缓”；建议只改新版本文案表述，不新建第五个状态，也不要全局重命名（会改到旧卡牌/图鉴）。
5. **行动能量 ≠ 能源**：`actor.energy` 是每回合可出牌的行动点；`addStatus(actor,'energy',n)` 是状态“能源”（光线伤害 +1/层）。本批的“获得 1 点行动能量 / 返还 1 点行动能量”一律直接改 `energy`，绝不能调用 `addStatus(...,'energy',1)`；“护盾强化”是 `dexterity`，不是 `block`。
6. **卡欧斯②必须按精确卡牌身份识别**：只作用于**日蚀形态的克兹缪姆光线**。未来形态的“未来重击”绝对不能获得该斩杀；不要按卡名（`view.name`）做 includes 匹配。内容侧最好提供显式卡牌标记/精确 id 白名单，详见 B.6.②。
7. **不能用现成的 `retreatWeak()` 当斩杀 helper**：它被旧被动 `passives.believe`（`battle.js:5702-5721`）与 20% 线绑定，且是回合结束触发。应另写可复用 helper：`hp*100 < maxHp*40`、直接置 `hp=0 / alive=false`、`fx death`、`onEnemyDefeated(e)`，最后 `checkEnd()`。

---

## A. 羁绊数据契约与接入

### A.1 bond 记录字段（`data/bonds.json` 的 `bonds[]`，`data.js:68-72`）

| 字段 | 含义 | 本批怎么填 |
| --- | --- | --- |
| `id` | bond 唯一 id，也是 `run.bonds` / `run.bondAbilities` / `hasBond` / `hasAbility` 的键 | 下面建议 6 个 `musashi_*`；不得与旧 bond/被动 id 复用 |
| `name` | 图鉴与 UI 展示名。现有惯例是“角色名·普通能力名” | 见 A.2 表 |
| `glyph` | 图鉴 / 列表的单字徽记，仅展示 | 见 A.2（已确认未与现有 glyph 冲突） |
| `role` | 角色身份副标题，仅展示 | 用户给的“EYES 队长”等 |
| `desc` | **普通能力**的玩家文案；也是招募 / 图鉴主描述 | 每组 ① 写这里 |
| `trigger` | `combat_start` 或 `passive`；`start()` 只处理 `combat_start`（`battle.js:786-827`） | 全部 `"passive"`（运行时钩子，无开场静态行为） |
| `effects` | 获羁绊 / 开局时由 `Run.applyBondEffects()` 结算的**结构化静态效果** | 全部 `[]`。本批无“获得即生效的数值” |
| `abilityName` | 进阶能力名 | 每组 ② 的能力名 |
| `abilityDesc` | 进阶能力的玩家文案 | 每组 ② 的描述 |
| `abilityEffects` | 进阶解锁时交给 `Run.applyBondEffects(id,'abilityEffects')` 的静态效果（`run.js:413-417`） | 全部 `[]` |
| `protagonist` | 所属主角；`Run.bondPool` / `addBond` / codex 都按它过滤（`run.js:249-252, 371-376`） | 六条均 `"haruno_musashi"` |

补充：

- **没有 `advanced` 字段**。`bonds.json` 中 search 不到 `advanced`；`run.bondAbilities` 才是进阶列表（`run.js:67`；存档 `run.js:792`；读档 `run.js:862`）。解锁：`canUnlockBondAbility` / `unlockBondAbility`（`run.js:408-423`），花费 `bondAbilityCost`（`config.json:5422` 为 200；被动 `not_god` 时半价，`run.js:402-406`）。解锁只花经费；**同一局的进阶状态随 Run 存档，不写入 meta，新开一局会重置**。
- 自动解锁路径 `director_duty`（`run.js:389-398`，33% 给本回合刚获得的 bond 进阶）会自动覆盖新 bond，无需额外代码。
- `Run.addBond(id)` 先校验 `protagonist` 一致（custom 主角例外），再追加到 `run.bonds`（`run.js:371-400`）。`eventPool()` 也按 protagonist 和已拥有去重（`run.js:352-369`）。
- `bondView` 对未知 id 的安全回退在 `data.js:462-465`；codex 直接按 `bondList.filter(b => (b.protagonist||'daigo')===id)`（`codex.js:233`），**没有另一份手工图鉴索引**。
- `effects` / `abilityEffects` 的结构化效果目前只有 `upgrade`、`add_card`、`budget` 会被 `applyBondEffects()` 消费（`run.js:334-348`）；`start()` 另只消费 `bond_damage_all / bond_damage_fastest / bond_damage_highest / status_self / block / draw / first_turn_energy`（`battle.js:786-827`）。这 12 个能力都不是这些类型，放结构化对象既不会被执行，也可能误入 `bondBonus()`；应保持空数组，由引擎硬编码。12 个都**没有**可用结构化 `effects` 的部分。
- `effects` 与卡牌 `effects` 的 effect type 不是一套东西（卡牌的 `KNOWN_EFFECTS` 在 `data.js:9-23`）。不要往 bond 记录里塞 `status_self`、`energy` 等卡牌效果来“示意”。

### A.2 6 个 bond id，以及 12 个能力如何落位

建议统一使用 `musashi_` 前缀（与 `hibi_mirai` 的 `mirai_*`、`toma_kaito` 的 `kaito_*` 同风格），并加姓氏拼音：

| 角色 | 建议 bond id | 建议 `name` | glyph | role | 普通①（`desc`） | 进阶②（`abilityName`） |
| --- | --- | --- | --- | --- | --- | --- |
| 日浦晴光 | `musashi_hiura` | 日浦晴光·托举勇者的天空 | 晴 | EYES 队长 | 托举勇者的天空 | 不依赖力量，也可以使自己变得更强 |
| 风吹圭介 | `musashi_kazeki` | 风吹圭介·冷风吹向春光 | 介 | EYES 王牌飞行员 | 冷风吹向春光 | 这片光，我也想守住 |
| 土井原勉 | `musashi_doihara` | 土井原勉·我不是饭桶 | 勉 | EYES 发明家 | 我不是饭桶 | 只要肯去相信，梦想就会实现 |
| 森本绫乃 | `musashi_morimoto` | 森本绫乃·Ager MAX的守望 | 绫 | EYES 通讯员 | Ager MAX的守望 | 这只青蛙承载着我的信念 |
| 藤原树理 | `musashi_fujiwara` | 藤原树理·被希望动摇的裁决者 | 树 | 德拉西翁的使者 | 被希望动摇的裁决者 | 怎么样？很甜哦 |
| 卡欧斯 | `musashi_chaos` | 卡欧斯·没有心的混沌 | 混 | 混沌病毒 | 没有心的混沌 | 我不想再战斗了 |

> 这些 id 已确认当前 `bonds.json` 中没有。glyph 避开了已占用的“风”（风间真理奈）、“吹”（伊吹龙）、“圭”（圭介志摩）。`name` 是建议的展示写法；若内容侧已有既定命名，保持 id → 引擎引用同步即可。12 条效果分别使用 `(id, hasBond)` 的普通分支和 `(id, hasAbility)` 的进阶分支，**不要为进阶另建 bond 记录**。
>
> 文案里的“迟缓”建议统一成游戏现有状态名“凝滞”，或写“迟缓（凝滞）”；引擎 key 始终是 `stall`。数字/中文之间的空格可沿用项目现有排版（如“有 30% 概率”）。

### A.3 接入清单

**数据（必须）**

1. `data/bonds.json` 末尾（`xio_rui` 之后，约 1435-1443 行处）追加 6 条记录，字段集合与 `xio_rui` 完全一致；不要改旧 102 条。
2. `data/events.json` 补 6 条事件：每条 `protagonist:"haruno_musashi"`、`bond:"<六 id>"`、至少一个选项的 `effects` 含 `{type:"add_bond", bond:"<id>"}`。可仿 `rena_comm` / `shinjoh_train`（事件对象结构、`act:0`）。建议事件 id：`hiura_bond_event`、`kazeki_bond_event`、`doihara_bond_event`、`morimoto_bond_event`、`fujiwara_bond_event`、`chaos_bond_event`。事件 id 必须唯一。若不做这一步，`tests/engine.test.mjs:13798-13809` 会失败，玩家在局内也无法获得这些羁绊（只能靠开局 `chooseBonds` / 自定义主角）。
3. 确认 `data/bonds.json` 的 `protagonist` 用 `haruno_musashi`（不是显示名“春野武藏”）。否则 `bondPool`、`eventPool`、图鉴、`addBond` 都过滤不到。

**要让武藏真正可选 / 可玩（不是 bond 数据本身能解决的）**

4. `data/config.json:426-454`：要开放则把 `locked:true` 去掉/改 `false`、`enabled` 改 `true`，并实际提供 `mechs`（当前 `[]`；`meta.js:337-342` 的 `mechList` 为空，`main.js:395-403` 的选羁绊上限会走 `startingBondLimit(null)=1`，`Run` 构造会回退到 `config.mechs[0]`，并不是一条完整机体路线）。不加机体时 `canTrialHost()`（`meta.js:318-324`）也会因 `mechs.length===0 || !def.ultra` 永远 false。
5. **高斯模板**：补 `data/config.json` 的 `cosmos`（参照 `ultraman` 模板：`name/hpMultiplier/baseTurns/baseCrit/energy/handSize/startForm/decks/art/forms`），给武藏加 `ultra:"cosmos"`，并把 `cosmos` 加入 `data.js:165-168` 的 `ultraList()`。若只加 `config.cosmos` 而不加 `ultraList`：`Run.ultra` 的 `ultraByName('高斯奥特曼')`（`run.js:213-215`）找不到，只有 `ultraFor()` 在 `p.ultra==='cosmos'` 时才可能回退成功；`codex.js:335-337` 的 `ultraByNameLoose` 会认为未实装；`data.js:108-117` 的模板校验也不会检查它。当前没有 `p.ultra`，所以 `Run.ultra` 实际会落到 `ultraFor()` 的 `'tiga'` 回退（`data.js:199-202`），**变身后会错用迪迦的数值/牌组**。这是比 bond 数据更高优先级的阻塞项。
6. `FORM_NAME` / `FORM_COLOR`（`data.js:389-390`）：若高斯形态会有切换卡并在 UI 显示中文名，需要补 `luna/corona/eclipse/future` 等实际 form key；否则 UI 会回退显示 key。具体 key 由内容 worker 的 cosmos 模板定，bond 代码只依赖“日蚀 / 未来”的稳定判定标记（见 B.6.②）。
7. `scenarios.json` 的 `freeHosts` 目前没有任何含 `haruno_musashi` 的条目；若希望非解锁玩家试用，需要另加，`canTrialHost` 还要求 `def.ultra` 与 `mechs.length>0`（`meta.js:318-324`）。不属于本批 bond 硬性要求。

**不需要新建手工索引 / meta**

- meta.js 没有 bond 专属解锁表；bond 只在单局里。无需改 `META_KEY` / `META_VERSION`。
- 图鉴的羁绊列表自动来自 `db.bondList`（`codex.js:233-323`）；伙伴图鉴同理。羁绊 UI 列表来自 `bondList` / `bondPool`（`ui/screens/bond.js:24-25`、`components.js:451`）。`main.js:395-436` 的选羁绊池也自动按 protagonist 过滤。**没有需要手工追加的图鉴索引数组**。
- 需要更新已有测试里写死的 102 / “最后 3 条是 XIO”等断言：`tests/engine.test.mjs:147`、`:12721`、`tests/xio-daichi-bonds-acceptance.mjs:137-146`、`tests/mirai-shingo-acceptance.mjs:313`。新增后总数应为 **108**；同时检查 `tests/engine.test.mjs:13798-13809` 的全量事件覆盖测试。
- 实现后更新 `agents/ultraroglike/knowledge.md`（当前没有武藏章节；且 102→108 的计数、事件数、解锁/模板欠账要写清）。README 中若有 102 条羁绊计数，也一并搜索更新。

---

## B. 12 个能力逐条设计

### B.0 共用实现约定（所有 12 条都适用）

**回合 / 首次标记**

- `battle.beginPlayerTurn()` 在每回合开始清空 `oncePerTurnKeys`（`battle.js:969`）；`oncePerTurn(key)` 在 `battle.js:8277-8282`：第一次调用返回 true 并占位，之后同一 key 同回合返回 false。`start()` 也清空（`:763`）。`transform()` 重置 `this.turn=0` 后调用 `beginPlayerTurn(true)`（`:7617`，`:7701`），所以**变身会作为新的玩家回合**：`oncePerTurnKeys`、`usedAttackCardThisTurn` 等都会重置（`:969-1006`）。这符合“每回合首次”在机体 / 奥特曼阶段各给一次机会的既有口径。
- 不要用 `phaseFirst(key)`（`battle.js:4785-4790`）：它是“每个阶段一次”，不是每回合。不要用 `oncePerBattle`（`:8460` 附近）表示每回合。不要用 `this.turn` 做跨变身键（变身会归零）；既有 Kaito 代码用 `this.playerTurns`（`:968` 增加，`:5128-5129` 注释明确“跨变身单调”）。
- **“首次”的机会什么时候消耗**：如果文案是“每回合首次 X 后，有 P% 概率 Y”，正确语义是“首次 X 必定掷一次，失败也消耗本回合机会”，在首次 X 时先调 `oncePerTurn`，再掷概率。如果文案是“每回合最多成功触发一次”（风吹②），则是“每次 X 都可掷，成功后才占成功名额”，不要用一进入就占位的 `oncePerTurn` 把第一次失败后的机会也封死。
- `usedAttackCardThisTurn` 在 `beginPlayerTurn` 处清零（`:1006`），在 `playCard` 里 `category === 'attack'` 时置 true（`:1803`）；即时变化，`applyEndTurnBonds()` 可直接读，不需要另一个标志。`attackCardsThisTurn` 在 `:1826` 增加；不要在攻击牌效果里另外计数。

**RNG 与百分比**

- 全部使用 `this.rng`（`Rng.next()` 返回 `[0,1)`，`rng.pick(arr)` 等概率取一个）。统一写法 `this.rng.next() * 100 < P`（`<`，不是 `<=`）；恰好等于 P 的浮点值不触发（`rng.next()` 不含 1）。现有代码惯例：`battle.js:4764`、`:4374`、`:5611` 等。
- 对 `rng.pick(list)`：`list` 的顺序就是等概率映射顺序（`rng.js:24-26`）。风吹① / 藤原状态池 / 卡欧斯目标都用它；不要用 `rng.int(1,3)` 以外的随机路径搞乱映射。
- 确定性测试里只改 `b.rng.next` / `b.rng.pick`，不要 `Math.random`。需要看“阈值边界”时用 `0.2999` / `0.3`（30% ⇒ 0.2999 成功、0.3 失败），25% 用 `0.2499/0.25`，40% 用 `0.3999/0.4`，50% 用 `0.4999/0.5`，20% 用 `0.1999/0.2`。注意同一段代码里若有多次 `next()`（例如先掷概率再选目标 / 抽状态），测试要按真实 RNG 消费顺序提供序列。

**状态 / 能量**

- 唯一正确的状态施加接口是 `Battle.addStatus(target, key, amount, opts = {})`（`battle.js:6933`）。没有 `applyStatus`。它会处理正反抵消、上限、`fx`、`freshStatuses`、各种“受到状态”钩子；直接写 `target.statuses.x = n` 会绕过这些。
- 行动能量：`this.actor.energy += n` 或 `this.v.energy += n`；不要用 `addStatus(...,'energy',n)`。本文的“获得 1 点行动能量 / 返还 1 点行动能量”都以 `energy` 为准。现有额外回能一般直接 `+=1`，不封顶（如 `battle.js:1231-1234`、`:2098-2102`）；`energyMax` 的派生 getter 在 `battle.js:35-42`。
- 状态 key：`力量=strength`、`能源=energy`、`炮火=firepower`、`护盾强化=dexterity`、`光明=light`、`爆发=burst`、`同战=ally`、`虚弱=weakness`、`迟缓/凝滞=stall`、`空能=power_drain`、`弹尽=out_of_ammo`。`weak` 是“干扰”，不要混用。
- 对玩家的 `addStatus` 会自动把出牌期间获得的状态记为 fresh（`:7220-7227`），所以“回合结束时获得 2 层护盾强化”等按现有规则在该回合结束不会当回合衰减；不要手动清 `freshStatuses`。
- 日志 / fx 风格：成功时 `this.fx.push({ kind:'bond', name:'<能力名>', text:'...' })`，并 `this.logMsg('「<能力名>」：<结果>')`；概率未触发通常不 push 成功 fx（可只写 log，也可不写，保持一致）。`fx.kind` 目前有 `bond`、`assist`、`passive` 等；本批统一用 `kind:'bond'`。所有改状态 / 改能量后让 `playCard` / `endTurn` 的 UI 正常取 fx，**不要在引擎内调用 `takeFx()`**。

**建议的插入点（总览）**

| 时机 | 已有函数 / 调用点 | 本批挂什么 |
| --- | --- | --- |
| 玩家回合开始 | `applyTurnBonds()` `battle.js:4760-4780`；机体调用 `:1271`，奥特曼调用 `:1379` | 日浦①（仅机体）、森本②（仅奥特曼）、卡欧斯①（两阶段） |
| 玩家回合结束（敌方行动前） | `applyEndTurnBonds()` `:5655-5687`，调用 `:1436` | 日浦② |
| 使用卡牌后（卡牌效果结算后） | `playCard()` 卡牌使用钩子区 `:2122-2128`（现调用 `applyKaitoCardUseBonds`/`applyMiraiShingoCardUseBonds`） | 风吹①、土井原①、土井原② |
| 成功回避整次敌方攻击 | `onDodgeSuccess(target, move, source)` `:8285-8300`；调用者 `:8081, :8094, :8105, :8122` | 风吹② |
| 燃油从正数降到 0 | `onFuelExhausted()` `:4294-4304`；调用者 `:1480, :2730, :8201` | 森本① |
| 对敌施加同战成功 | `addStatus()` 的成功尾部 `:7147` 之后、函数末尾（`:7391`）之前 | 藤原①、藤原② |
| 卡牌结算后的卡欧斯净化 | `playCard()` 中 `applyEffects` / `resolveFollowup` 之后（` :1937`, `:2049` 附近），由精确卡牌标记触发 | 卡欧斯② |

> 建议把这些钩子集中在 `battle.js` 的少量新方法里：`applyMusashiTurnBonds()`（在 `applyTurnBonds` 末尾调用）、`applyMusashiEndTurnBonds(actor)`（在 `applyEndTurnBonds` 末尾）、`applyMusashiCardUseBonds(view, category, check)`（在 `:2122-2128` 卡牌钩子区调用）、`onMusashiAllyApplied(target)`（`addStatus` 尾部）、`onMusashiDodgeSuccess`（`onDodgeSuccess` 内）、`onMusashiFuelExhausted`（`onFuelExhausted` 内）、`tryMusashiChaosPurify(view)`（`playCard` 内）。这样不需改已有功能的无条件顺序，也方便 grep 与测试。

### 1. 日浦晴光｜EYES队长

**① 托举勇者的天空** — 普通，`hasBond('musashi_hiura')`

- 时机：**仅 `phase === 'vehicle'`** 的玩家回合开始。说“机体”就只限机体，奥特曼阶段不触发。
- 落点：`applyTurnBonds()` 新增分支（或 `beginPlayerTurn` 机体分支在能量初始化 / 眩晕处理之后；推荐统一挂 `applyTurnBonds`，因为它在机体 `:1271`、奥特曼 `:1379` 都会被调用，可统一 guard）。**必须在 `this.v.energy = this.v.energyMax + ...`（`:1176`）之后**，否则会被重设掉。`applyTurnBonds` 的调用点在 stun / freeze / petrify / paralyze 的处理和 `powerOfHeart` 等额外能量之后（`:1194-1249`），所以眩晕下这 1 点不会被 `Math.min(1, energyMax)` 清掉——这与现有 `powerOfHeart` / 秋子等“额外回能”叠加口径一致（`battle.js:1231-1249`）。
- 逻辑：`if (this.phase === 'vehicle' && this.run.hasBond('musashi_hiura') && this.rng.next()*100 < 30) { this.v.energy += 1; fx/log }`。
- 不是 `addStatus`；不改 `energyMax`；不要求“首次”。每回合一次独立 roll。补给回合（fuel=0 → `refueling` 在 `:1163` 提前返回，`applyTurnBonds` 未执行）不触发；需要特别说明也可，但建议沿用现有“补给回合不结算回合开始羁绊”的口径。
- 现有同类：白鸟健一关底战 +1 能量 `:1236-1241`、秋子 `:1243-1249`；概率 roll 参照 `warCamera` `:4367-4372`。
- 文案：`fx {kind:'bond', name:'托举勇者的天空', text:'行动能量 +1'}`；log `「托举勇者的天空」：机体回合开始，获得 1 点行动能量`。

**② 不依赖力量，也可以使自己变得更强** — 进阶，`hasAbility('musashi_hiura')`

- 时机：每回合结束，**在本回合没有使用攻击卡**时，50% 获得 2 层“护盾强化”。写在 `applyEndTurnBonds(actor)`（`:5655-5687`）内；调用在 `:1436`，在 `decayStatuses`（`:1426`）之后、敌方阶段之前。
- 条件：`!this.usedAttackCardThisTurn`。`usedAttackCardThisTurn` 在 `:1803` 置 true、`beginPlayerTurn` `:1006` 清零；**任何 `view.type==='attack'` 的卡都算已使用**，不管是否命中、是否造成伤害、是否被闪避；自动触发的追击卡不算“使用攻击卡”（不经过 `playCard`）。用技能 / 防御 / 其他牌不影响条件。
- 逻辑：`if (actor && !this.usedAttackCardThisTurn && this.rng.next()*100 < 50) this.addStatus(actor,'dexterity',2)`。
- `actor` 可为机体或奥特曼（`this.actor`）；都生效。若本回合结束前进入 `pendingTransform`：本钩子在 `:1436` 先结算，`dexterity` 会按 `transform()` 的规则带到奥特曼（`:7547-7596`）。
- 现有同类：鸟山重吉“英明指挥的报告书” `:5680-5685` 直接用 `!this.usedAttackCardThisTurn`；`sakomizu_toriyama` 的结构可直接照搬。
- 文案：`fx {kind:'bond', name:'不依赖力量，也可以使自己变得更强', text:'护盾强化 +2'}`；log 同理。

### 2. 风吹圭介｜EYES王牌飞行员

**① 冷风吹向春光** — 普通，`hasBond('musashi_kazeki')`

- 时机：每回合**首次使用攻击卡**（成功进入 `playCard` 的该张牌），**不是首次命中**。建议在 `playCard` 的卡牌效果结算后调用：在 `:2122-2128` 一带与其他卡牌使用钩子一起（卡牌效果与追击已结束，见 `:1937`、`:2049`）。
- 条件：`category === 'attack'`（`cardCategory()` `:2157-2163`）或等价 `view.type === 'attack'`；用 `this.oncePerTurn('musashi_kazeki_first_attack')` 在**第一次攻击卡**消耗机会（失败没有不失败的问题——此效果必定发一个随机 buff）。非攻击卡不要消耗机会。自动追击 / 协战追加伤害 / 多段不重复触发。
- 逻辑（顺序固定，方便测试）：
  ```js
  if (this.run.hasBond('musashi_kazeki') && category === 'attack'
      && this.oncePerTurn('musashi_kazeki_first_attack')) {
    const key = this.rng.pick(['strength','energy','firepower']); // 各 1/3
    const actor = this.actor;
    this.addStatus(actor, key, 2);
    // fx.text 用 status name +2
  }
  ```
  若第一张攻击卡被 `canPlay` 拒绝（未真正使用），不算；只有成功进入结算才算。若第一张攻击卡是“无伤害攻击卡”，只要 `type==='attack'` 也算（用 `playCard` 的 category 而不是伤害回调）。
- 时机取舍：推荐放在 `applyEffects` 后，因此这张攻击卡**不吃**刚随机到的力量 / 能源 / 炮火增伤（属性结果在卡牌伤害结算后生效）；本批其他“使用攻击卡后”的 Kaito 钩子也是这种口径（`:5191-5202`、`:2125-2128`）。若产品想要“使用时立刻加成，连带这张牌伤害”，需要把调用移到 `:1937` 的 `applyEffects` 之前，并单独测试，但推荐前者，因为伤害 / 命中 / 暴击 / 连段判定已经按旧值算完了。
- 现有同类：`kouda` 的随机三选一 `:5665-5669`、飞世优马 `lunaSolis` `:4385-4391`；`kaito_sean` 每回合首次攻击卡 `:5191-5202` 是“首次攻击卡”的现成钩子位置。
- 文案：fx 用 `kind:'bond'`、`name:'冷风吹向春光'`、`text:'力量 / 能源 / 炮火 +2'`（可写实际获得的状态名）。

**② 这片光，我也想守住** — 进阶，`hasAbility('musashi_kazeki')`

- 接入点是**已有统一成功回避钩子** `onDodgeSuccess(target, move, source)`（`:8285-8300`），不要另找敌人命中回调。当前所有“整次回避敌方攻击”来源都经过它：流星技术 `:8081`、伊藤顺吉 `:8094`、燕子号空中翻筋斗 `:8105`、西条凪 `:8122`。
- “成功回避敌方攻击”的建议口径：**整次攻击被上述闪避效果回避**时才调用（`onDodgeSuccess` 的调用位置就是这些）；`enemyAct` 中负速度多段攻击的逐段 miss（`:8141-8145`）不会调用 `onDodgeSuccess`，建议**不算**“成功回避敌方攻击”（它是“连击落空”，不是整次回避）。如果产品要把逐段 miss 也算，必须另在 miss 分支接入，并明确每段是否算一次；本报告建议不算。
- 条件：`target === this.actor`（排除不是玩家当前战斗单位的事件）；`this.run.hasBond('musashi_kazeki') && this.hasAbility('musashi_kazeki')`。
- **每回合最多“成功触发”一次**：推荐每次符合条件的回避都掷 30%，成功才占用名额，失败后续回避继续可掷；成功后的剩余回避不再掷。用字段 `this.musashiKazekiLightTurn`（与 `this.playerTurns` 比较，成功时写）或在 `oncePerTurnKeys` 上先 `has` 检查再 `next()`。不要直接 `if (rng<30 && oncePerTurn(key))` 后不再考虑失败——那会把“成功一次”变成“首次尝试一次”，与“最多成功触发一次”不完全一致。
  ```js
  if (target === this.actor && this.run.hasBond('musashi_kazeki') && this.hasAbility('musashi_kazeki')
      && this.musashiKazekiLightTurn !== this.playerTurns
      && this.rng.next()*100 < 30) {
    this.musashiKazekiLightTurn = this.playerTurns;
    this.addStatus(target, 'light', 1); // 不是 applyLight(): 明确要「光明」而非非光系的「光芒」
    // fx / log
  }
  ```
- “1 回合光明”：`addStatus(...,'light',1)`；1 层就是 1 回合；在敌方阶段获得、下个玩家回合结束自然 -1（`decayStatuses` 表 `:7405`），正好覆盖下一次的玩家回合。不要用 `applyLight()`，它会把非光系目标改成 `radiance`（`:4737-4740`）；虽然 v/tiga 都是光系，但这里文案是“光明”，直接用 `light` 最稳。
- 现有同样“每回合首次成功闪避抽牌”的进阶是 `mirai_marina`（`:8289-8299`）；本条的“成功后才占名额”是新增的细微口径，不能照搬它放在 `onDodgeSuccess` 里的 `oncePerTurn` 写法。
- 跨变身：`playerTurns` 单调，变身是新的 `playerTurns`，因此新阶段每回合重新有成功机会；`oncePerTurn` / 字段口径与此一致。

### 3. 土井原勉｜EYES发明家

**① 我不是饭桶** — 普通，`hasBond('musashi_doihara')`

- 时机：每回合首次“使用卡牌”后（任意类别，包括攻击 / 技能 / 防御 / 其他；成功 `playCard` 的牌）。放在 `:2122-2128` 的卡牌使用后钩子区；不要用卡牌命中 / 伤害回调。
- 顺序：`if (this.run.hasBond('musashi_doihara') && this.oncePerTurn('musashi_doihara_first_card') && this.rng.next()*100 < 40) this.drawCards(1)`。关键是 `oncePerTurn` 必须在掷骰前调用：**首次卡牌不管 40% 成失败都消耗本回合机会**，第二张不能再试。非首次卡牌不掷骰（不要白白消耗 RNG）。
- `drawCards(1)`（`:7497-7515`）自动处理手牌上限、弃牌洗回、`draw` fx、以及抽到牌后的 `tryKaitoAfterDraw`。手牌满时它不会多抽，但概率机会仍已消耗。不要自己 splice 牌堆。
- 跨变身：每回合重置（`beginPlayerTurn(true)`）；每个阶段都有每回合首次机会。第一张牌若导致 `checkEnd()`（战斗结束）时，`playCard` 仍会走完清理并结束；此钩子按 `:2122-2128` 的普通顺序执行即可。
- 同类：卡牌使用后触发的 Kaito 钩子 `applyKaitoCardUseBonds`（`:5129-5229`）、未来/迫水 `applyMiraiShingoCardUseBonds`（`:8574`），以及 `kaito_elly` 的“每回合首次抽牌后”等。

**② 只要肯去相信，梦想就会实现** — 进阶，`hasAbility('musashi_doihara')`

- 时机：每回合首次使用**消耗 3 能量**的卡后。必须在 `playCard` 的 `check.cost` 还可用时判断；`check.cost` 是实际费用（`costOf()` 结果，`:1647-1673`；`canPlay()` 返回在 `:1711`；实际扣除 `:1772`）。**建议以 `check.cost === 3` 为口径**：`3` 费卡被减到 `2` 不触发，`4` 费卡被减到 `3` 触发（“消耗”就是实际支付 3）。不要用 `view.cost`，也不要看 `actor.energy` 前后差（同卡可能有回能 / 其他效果）。现有使用 `check.cost` 的精确费用先例确实是 `believeFirst` 的 `check.cost === 0`（`:2090`）。
- “首次”是**首次满足费用条件的卡**：先判断 `check.cost === 3`，再 `oncePerTurn('musashi_doihara_cost3')`；前面打出的 2 费 / 4 费卡不消耗机会。若首次 3 费卡 25% 没触发，本回合第二张 3 费卡也不能再试（“首次...有 25% 概率”）。
- 顺序：建议在卡牌效果结算后、`:2122-2128` 的卡牌使用钩子里；`check.cost` 可放在 `playCard` 闭包传给这个钩子（或钩子从 `check` 读取）。`actor.energy += 1`；不要 `addStatus('energy')`；不设上限（与现有回能一致）。若要“严格返还且不超上限”是另一口径，但游戏现有额外能量都允许超上限。
- 若“消耗 3 能量”实际被产品解释为“卡面原价 3”或“≥3”：只需把 `check.cost === 3` 换成 `view.cost === 3`（原价）或 `check.cost >= 3`（至少 3）；**本报告推荐实际支付恰好 3**。这一裁定必须在验收测试前定稿（详见 C）。
- 现有同类：无直接先例；`believeFirst` 的 `check.cost === 0` 是最接近的静态费用写法；`check.cost` 的赋值在 `:1772`。

### 4. 森本绫乃｜EYES通讯员

**① Ager MAX的守望** — 普通，`hasBond('musashi_morimoto')`

- 接入点是**已有燃油耗尽事件** `onFuelExhausted()`（`battle.js:4294-4304`）。所有当前正数→0 路径都会调用它：
  - 回合结束扣 1 燃油：`:1478-1481`（`beforeFuel>0 && fuel===0`）；
  - 卡牌 `fuel` 效果扣到 0：`:2727-2730`；
  - 敌方招式 `drain.fuel` 扣到 0：`:8199-8201`。
- 在方法里（`if (this.phase !== 'vehicle' || !this.v) return` 之后）加：
  ```js
  if (this.run.hasBond('musashi_morimoto') && this.rng.next()*100 < 40) {
    this.addStatus(this.v, 'firepower', 3);
    // fx kind:'bond', name:'Ager MAX的守望', text:'炮火 +3'
  }
  ```
  只给机体 `this.v`；不改 `turn`。不要在 `endTurn` / `enemyAct` / `applyEffects` 三个调用点各写一次，否则重复触发。`onFuelExhausted` 只在 `before>0` 且之后为 0 时调用，**从 0 到 0**（再次 drain/补给前）不会重复触发；补给后再次耗尽会再次触发（文案没有“每场一次”，按每次事件）。
- 时序：`endTurn` 的 `decayStatuses`（`:1426`）早于燃油扣减（`:1478`），所以在回合结束耗尽时获得的 3 层炮火当回合不会立刻衰减，能保留到下一回合。若耗尽发生在敌方 `drain` 中（`:8201`，在敌方阶段），同样如此；若随后 `pendingTransform`，按 `transform()` 规则（`:7547-7596`）这类状态会继承给奥特曼（力量 / 能源 / 炮火都属于可继承状态）。如果耗尽后 `beginPlayerTurn` 的 `fuelTransform` 直接变身（`:1131-1133`），也会继承。
- 不要以 `this.fuel === 0` 的“每回合开始检查”代替：那样会错过耗尽瞬间，也与 `onFuelExhausted` 的既有语义重复。现有同类：明日见奏大“被委托的救赎”与飞龙直升机回收就在这个钩子里（`:4294-4304`）。
- 若产品希望**只在回合结束自然耗尽**触发、而非卡牌 / 敌方 drain：需额外传 source flags；用户只说“燃油耗尽时”，建议全部来源触发。

**② 这只青蛙承载着我的信念** — 进阶，`hasAbility('musashi_morimoto')`

- 时机：**奥特曼阶段每回合开始**（`phase === 'tiga'`），若当前耐久低于 35%，30% 获得 1 回合“爆发”。放在 `applyTurnBonds()` 的 `phase === 'tiga'` 分支（或 `applyTurnStartPassives`，两者在能量初始化之后：`:1303-1305` / `:1379`）。
- 判定：`this.tiga.maxHp > 0 && this.tiga.hp * 100 < this.tiga.maxHp * 35`（严格小于，交叉相乘，避免 `hp/maxHp` 浮点；35% 整不触发）。用 **奥特曼当前耐久**，不是机体 `v.hp`，也不是 `run.ultraHp`；只看 `phase==='tiga'`，机体阶段即使低于 35% 也不触发。
- 逻辑：先 guard 阶段 + 耐久，再 `rng.next()*100 < 30`，`this.addStatus(this.tiga,'burst',1)`。每回合独立可触发，没有每场一次；下一回合若仍低于 35% 还能再触发（会叠层 / 延续爆发）。
- 时点：若放 `applyTurnBonds`，它发生在 `tickPoison` 与 `checkEnd`（`:1251-1252`, `:1373-1374`）之后——也就是“当前耐久”是吃了本回合炙蚀之后的耐久。若产品要在炙蚀 tick 前判定，放 `applyTurnStartPassives`（`:1305`，tickPoison 在 `:1373` 之前）；本报告推荐 `applyTurnBonds` 的“实际开始回合时”口径，且须在测试中固定。
- 爆发 buff 在 `beginPlayerTurn` 里是在能量已经赋值后由钩子加上（和 `grabFuture` `:4342-4348` 等既有回合开始上爆发一致）；因为 `energyMax` 是 getter（`:35-42`），**本回合已经拿到的能量不回溯扣**，下一次回合开始才会按 -1 的上限回能。这是知识库 16 节确认的既有口径。
- 现有同类：姬矢准·孤门一辉 `:4411-4421`、梅田香 `:4422-4432` 的 `<35%` / `<50%` 交叉相乘；`warCamera` 的 30% roll `:4367-4372`。

### 5. 藤原树理｜德拉西翁的使者

两条都挂在**同战成功施加**上；应在 `addStatus()` 的实际写入 / `fx.push` 之后、函数末尾之前（`:7147-7391`），加一个统一回调（例如 `this.onMusashiEnemyAllyApplied(target)`）。原因是 `addStatus` 没有可用的返回值：失败时它已在前面的多处 `return`（`:6934` 的 amount 0、`:6948` 减到 0、`:6962` 免疫、`:6975` 等）提前退出；只有走到 `statuses[key] = ...`（`:7147`）之后的路径才是“成功”。不要仅凭 key 出现或外部调用次数判定。

- 触发过滤：`key === 'ally' && amount > 0 && target !== this.v && target !== this.tiga && target.alive !== false`。原文是“对**敌人**施加”，玩家自己获得 `ally` 不算；直接写 `enemy.statuses.ally` 的路径会绕过钩子，内容侧应只用 `addStatus`。还建议加 `!this.enemyPhaseRunning`（现无敌人给别的敌人加同战的技能；敌方阶段来源不算玩家“施加”）。当前 `gentle_power`（`:2012-2024`）与 `xio_asuna` 进阶（`:5605-5619`）的 `addStatus(e,'ally',1)` 都会正常命中钩子——这是想要的行为（尤其自定义主角可同时拥有）。若想更精确地区分来源，可给 `addStatus` 加 `opts.source` 由调用点标玩家；为兼容性，最低限度按上面的字段过滤即可。
- 递归防护：进入回调先设 `this.musashiAllyProcDepth = true`，回调里的 `addStatus(...)` 若再次碰到 `key==='ally'` 直接跳过；结束 `finally` 复位。当前随机池**不含 `ally`**，理论上不会重入，但未来池扩展或别人再加钩子时需要这个 guard。`addStatus` 可能因 `this.fx.push` 或玩家状态钩子递归，别在 `addStatus` 中间作修改——用尾部回调。
- 一次 `addStatus(e,'ally',n)` 调用（不管 n 层）只算一次“施加同战”；“每次成功”按事件调用次数，不按层数。若一次给 2 层 ally 也只触发一次两条效果。

**① 被希望动摇的裁决者** — 普通，`hasBond('musashi_fujiwara')`

- “每回合首次成功”：在尾部回调里先 `this.oncePerTurn('musashi_fujiwara_ally_first')`（它只在成功点被调用，所以**施加减到 0 / 免疫 / 不成功时不会消耗首次**；第一次成功才占位）。或者用 `this.musashiAllyFirstTurn === this.playerTurns` 的字段；二者等价。不要用 `oncePerBattle` / `phaseFirst` / `this.turn`。
- 100% 触发（无概率）；对 `this.aliveEnemies()` 的**全体**（包含刚刚获得同战的原目标）每名独立选状态，层数 2：
  ```js
  const POOL = ['weakness','stall','power_drain','out_of_ammo'];
  for (const e of [...this.aliveEnemies()]) {
    const key = this.rng.pick(POOL); // 每名独立
    this.addStatus(e, key, 2);
  }
  ```
  不要只抽一次 status 给全体；原文明确规定“每名敌人独立随机判定，四种等概率”。用 `addStatus` 后，若敌人有力量 / 能源 / 炮火会按正反抵消规则抵扣（`battle.js:7125-7139`），不是 bug；这也是为何不能手写 `statuses`。
- 若同一次成功施加同时触发①和②（见下），建议先结算①（原文顺序），再结算②；这会改变 RNG 序列与正反抵消的细节，测试必须按此顺序。
- 文案：“被希望动摇的裁决者”，fx/text 可写 `全体随机不良 +2`；log 逐敌列出实际状态名。

**② 怎么样？很甜哦** — 进阶，`hasAbility('musashi_fujiwara')`

- **每次**成功施加同战都触发（无每回合限制），不因①已经触发过而跳过。目标排除：`this.aliveEnemies().filter(e => e !== target)`，捕获当时的存活列表；只有 `target` 一个敌人时为空，不报错。每次对每名其他敌人给 1 层。
- **裁定（推荐）**：原文没写“随机”也没写“每种”，最合理是与①使用同一随机池、**每名其他敌人独立** `rng.pick(['weakness','stall','power_drain','out_of_ammo'])`，给 1 层。理由：句子的括号枚举与①的随机池完全一致，且“获得 1 层（A/B/C/D）”在既有卡牌文案里也是“随机一种”；如果四种全给，文案应写“各 1 层”。**备选**：若产品坚持“每种都给”，则循环每人四种各 `addStatus(e,key,1)`（每名 4 层）；这明显强很多，且需要把文案改成“各 1 层”。必须由产品定稿；测试按选定口径断言每人只新增 1 种或新增 4 种。
- 顺序：如果这次成功也满足①的“首次”，建议先①（全体 2 层）再②（除目标外 1 层）；非首次时只结算②。非目标在首次时合计会新增 3 层（来自两种效果；随机种类可能不同），目标只新增①的 2 层。实现时不要为了“合并层数”少调用一次 `addStatus`。
- 文案 `怎么样？很甜哦`；fx text 可写 `其余敌人随机不良 +1`，log 逐敌。

### 6. 卡欧斯｜混沌病毒

**① 没有心的混沌** — 普通，`hasBond('musashi_chaos')`

- 时机：每回合开始，**机体与奥特曼两个阶段都生效**（原文没有“机体”限定）。统一挂 `applyTurnBonds()`，或 `beginPlayerTurn` 公共段；不要在 `:1271` 与 `:1379` 两处复制。
- 逻辑（建议 RNG 顺序）：`const alive = this.aliveEnemies(); if (!alive.length) return; if (this.rng.next()*100 >= 20) return; const t = this.rng.pick(alive); this.addStatus(t,'ally',1);`。先掷 20% 再选目标：失败时不消耗 `pick` 的 RNG（与 `xio_asuna` 进阶 `:5607-5619` 的“先概率再 pick”一致）；无敌人时连概率也不掷。若严格按文字“先随机选择一名敌人，再 20%”，需先 `pick` 再 roll；概率分布相同，只影响 RNG 序列，**建议采用先 roll 后选**。
- 只从 `aliveEnemies()`（`:7942-7944`）选；1 名敌人时仍可施加（同战可能无效，但文本没有多敌 precondition）；每回合只 roll 一次，每回合独立，不设每场一次；同一敌人可重复被选中（同战叠加或刷新，按 `addStatus`）。
- 每回合开始调用点若在 `applyTurnBonds`，与其它回合开始效果共用顺序：在 `tickPoison` / `checkEnd` 之后；补给回合（`:1167` 提前 return）不执行。若产品要补给回合也触发，需额外放公共段，但建议沿用现有口径。

**② 我不想再战斗了** — 进阶，`hasAbility('musashi_chaos')`

**现状：`data/cards.json` 中尚无高斯卡（search 高斯 / 满月光波 / 克兹缪姆 / 未来重击 均为 0），所以没有可引用的具体卡 id / form key / 既有“净化”效果实现。** 下面是内容 worker 的接入契约，不依赖猜测来的 id。

1. **识别（最高优先级）**：让内容侧提供显式、可枚举的卡牌标记，不要用 `view.name` / 中文关键字匹配。二选一：
   - 在卡牌数据加可选字段，如满月光波 `"cosmosPurify":"all"`、日蚀形态克兹缪姆光线 `"cosmosPurify":"nonboss"`；未来重击不带该字段。引擎读取 `db.cards.get(view.id)?.cosmosPurify`（`cardView` 不透传该字段也不影响，直接用原始 def）。
   - 若不想扩字段，就在 `battle.js` 顶部放**精确 id 白名单**常量，按两个卡牌 id 判断；未来重击 id 永不在白名单。**不要**用 `name.includes('克兹缪姆')`，否则一旦未来形态以同名显示或换名改造就会误伤。
   - 如克兹缪姆光线会按 form 换名：额外用 `this.tiga?.form === '<eclipse-form-key>'` 或卡牌 `form` 字段做双重确认。**未来重击（未来形态专属卡）必须被排除**；这条由 lead 2026-12-21 补充口径明确。
2. **触发位置**：在 `playCard` 中该牌的原始效果全部结算完之后（`applyEffects(view,target)` `:1937`，以及追击 `resolveFollowup` `:2049` 之后），调用 `this.tryMusashiChaosPurify(view)`；只在 `this.run.hasBond('musashi_chaos') && this.hasAbility('musashi_chaos')` 且卡牌带上述标记时执行。**不要改 `applyEffects` 的既有伤害公式，也不要碰 `bondBonus` / 羁绊加成**：克兹缪姆“原有单体光线伤害”必须逐点保留；未来重击的更高伤害 / 45% 斩杀 / 不享羁绊加成属于它自己的卡牌效果，不由本 bond 逻辑修改。
3. **两个标记的语义**（在原始卡牌效果结束后，以当时 HP 结算；门槛严格 `<40%`）：
   - `all`（满月光波）：对 `this.aliveEnemies()` 中所有 `e.hp * 100 < e.maxHp * 40` 的敌人直接击败，**不排除任何 boss**。如果这张卡原本还有治疗 / 抽牌 / 净化效果，保留原效果，斩杀作为附加（见 C 的裁定：若产品认为满月只保留斩杀，需删原效果，这是另一个决定；本报告建议附加，不删原有）。
   - `nonboss`（日蚀克兹缪姆光线）：在保留原单体光线伤害和其全部原有效果后，对当前存活、`hp*100 < maxHp*40`、且属于“非关底 Boss”的敌人直接击败。**不再检查 `statuses.ally`**。如果原卡本来有“有同战才净化”的条件，加这条进阶后改为不要求同战、范围扩大；不要给**没有** `hasAbility('musashi_chaos')` 的玩家改变该条件。
4. **“非关底 Boss”推荐口径**：复用 `retreatWeak()` 已有的 `非关底 Boss` 判定（`battle.js:5702-5709`）：`['boss','final'].includes(this.encounter.kind)` 时不执行；另排除 `this.db.enemies.get(e.tid)?.boss === true`。也就是“普通 / 精英遭遇中，不是 boss 模板的敌人”。**这是需要产品确认的歧义点**：若“非关底 Boss”只指“最终 Boss 以外（包括幕 Boss）”，则去掉 `encounter.kind` 限制，只保留 `!eDef.boss` 或仅 `!this.isFinal`；若指“只在非 boss 战生效”，按推荐口径。选哪个都要在测试中写死并回填 knowledge。
5. **直接击败 helper**：不要调用 `dealDamage`（会吃护盾 / 防御 / 增伤 / 暴击 / 吸血，语义不同），也不要直接复用 `retreatWeak()`（被 `passives.believe`、20%、回合结束门控）。建议抽：
   ```js
   defeatEnemyNow(e, sourceName) {
     if (!e?.alive) return false;
     e.hp = 0; e.alive = false;
     this.fx.push({ kind: 'death', target: e.uid });
     this.logMsg(`「${sourceName}」：${e.name} 被直接击败`);
     this.onEnemyDefeated(e);        // 击杀计数 / 奖励 / 异生兽 pending 等，见 :4507
     return true;
   }
   ```
   遍历用 `[...this.aliveEnemies()]`（击杀中会被 `onEnemyDefeated` 的抽牌 / 盾 / 其他回调影响，别直接迭代可变的 alive 列表）；每次击杀后不必立刻 checkEnd，循环后 `this.checkEnd()`。`onEnemyDefeated` 只能调用一次；不要同时再 `dealDamage` 一次造成双重击杀。`checkEnd()`（`:8897-8913`）会置 `phase='won'` 并给 victory fx。
6. **早退边界**：`applyEffects` 在某个 damage 段 `checkEnd()` 为真时会 `return`（`:2343`），但 `playCard` 的清理（`:2128-2144`）仍要做；新 helper 应在 `applyEffects` / `resolveFollowup` 返回后调用，并检查 `this.phase`（won/lost 就跳过）；不要 `return` 出 `playCard` 导致 `playingCard` 没清理。若原卡伤害已杀完所有敌人，斩杀自然无事发生。
7. **“满月光波”是否保留原有效果**：文本只对克兹缪姆说“保留原有单体光线伤害”；满月没有说。**建议同样作为附加效果，保留满月原有的任何效果**；若产品说满月是“替换掉原来净化效果”，则需要在内容侧把原效果删掉 / 标记替代，但斩杀逻辑仍走同一 helper。这是需要裁定的一项（见 C）。
8. **兼容**：未来重击不触发斩杀；未来重击不因该 bond 获得任何额外效果。`日蚀` 判定不要误用 `ultraCfg.name`（全局名都叫“高斯奥特曼”，分不出形态），必须用卡牌 id / `form` / 明确标记。若内容侧同 id 用 `form` 切换显示名，则要使用 `this.tiga.form` + 数据标记共同判断。

---

## C. 歧义与必须裁定的事项（建议口径）

| # | 问题 | 建议裁定 / 备选 |
| --- | --- | --- |
| 1 | 普通与进阶怎么分？ | 每组 **① = 普通 `desc`**，**② = 进阶 `abilityName` / `abilityDesc`**；没有 `advanced` 字段，进阶是 `run.bondAbilities` 包含该 bond id。 |
| 2 | `effects` 要不要写结构化 JSON？ | 12 条都 `trigger:"passive"`、`effects:[]`、`abilityEffects:[]`，全部硬编码。现有 `effects` 只支持少数静态类型，不能表达条件触发。 |
| 3 | 武藏要不要现在解锁？ | 要“可玩”就同时解除 `locked`、`enabled:true`、给 `mechs`、在 config 加 `cosmos`、给 protagonist 加 `ultra:"cosmos"`、把 `cosmos` 加 `ultraList()`；否则只交“数据+引擎能力”，玩家仍选不到。`canTrialHost` 还需 `mechs.length && def.ultra`。 |
| 4 | 是否要补事件？ | 要。6 条，`protagonist:"haruno_musashi"`、`bond:id`、选项 `add_bond`；否则 `engine.test.mjs:13798` 失败、局内不能招募。 |
| 5 | “虚弱 / 迟缓 / 空能 / 弹尽”具体 key？ | `weakness / stall / power_drain / out_of_ammo`。**`weak` 不是虚弱，是干扰**。`stall` 的显示名是“凝滞”；要保留用户原文“迟缓”则文案写“迟缓（凝滞）”或统一改文案，不要新增状态，不建议全局改名。 |
| 6 | “行动能量”与“能源” | 行动能量是 `actor.energy`，直接 `+=1`；能源是 `addStatus(actor,'energy',n)` 的状态。`护盾强化` 是 `dexterity` 不是 `block`。 |
| 7 | `rng` 边界？ | 一律 `rng.next()*100 < 百分比`（`<`；等于阈值不中）。`pick` 用当前数组顺序，等概率；不要用 `<=`。 |
| 8 | 每回合“首次”何时消耗？ | 有概率的“首次 X 后 P%”：首次 X 到达就消耗机会（失败也消耗）。例外：风吹②是“最多成功触发一次”→每次回避可试，成功才占成功名额。 |
| 9 | “每回合首次”跨变身怎么算？ | 变身 `beginPlayerTurn(true)` 是新回合：`oncePerTurnKeys` / `usedAttackCardThisTurn` 都会清空，机体阶段用掉的“首次”不会带到奥特曼阶段；用 `playerTurns` / `oncePerTurnKeys`，**不要用会归零的 `this.turn` 或每阶段一次的 `phaseFirst`**。 |
| 10 | 风吹①触发时点在伤害前还是后？ | 推荐卡牌效果结算后（`:2122-2128` 一带）：随机 buff 不反过来增强触发它的这张牌；与现有“使用攻击卡后”的 Kaito 钩子一致。若产品要立即可用于本卡伤害，移到 `applyEffects` 前，是备选口径。 |
| 11 | “首次使用攻击卡”是否看命中？ | 不看。看 `category==='attack'` / `view.type==='attack'` 的成功 `playCard`；未命中、0 伤害、多段、被闪避都算；自动追击 / 协战追加不算。 |
| 12 | 风吹②算不算多段攻击逐段 miss？ | 不算。只有 `onDodgeSuccess` 的整次回避（流星技术、伊藤、燕子号翻筋斗、西条凪）算。若要算逐段 miss，要另写并定义每段次数上限；本报告不建议。 |
| 13 | 风吹②“每回合最多成功触发一次”是只试首次还是每次可试？ | 每次成功回避都掷 30%，成功后本回合不再掷；首次失败不封死后续。用成功时间戳 / 只有成功才写入的标记，别用先占位的 `oncePerTurn` 把失败也封死。 |
| 14 | 土井原②“消耗 3 能量”的 3 是原价还是实际支付？ | 推荐**实际支付恰好 3**：`check.cost === 3`。因此 `3→2` 折扣不算，`4→3` 折扣算；`≥3` / `view.cost===3` 是备选，选后冻结测试。不是“累计消耗≥3”。 |
| 15 | 土井原②前面用了非 3 费牌，会消耗“首次”吗？ | 不会。先过滤 `check.cost === 3` 再 `oncePerTurn`；首次符合条件的 3 费牌才占位。首张 3 费牌失败后第二张 3 费不能再试。 |
| 16 | 森本①“燃油耗尽”哪些来源、是否每场一次？ | 所有 `onFuelExhausted` 来源（回合结束耗尽、卡牌 `fuel` 扣到 0、敌方 drain 扣到 0）；只在正的燃油刚降到 0 时；不是每场一次，补给后再次耗尽可再触发。不要 `fuel===0` 回合开始每回合重掷。 |
| 17 | 森本②的 35% 用谁、何时、严格否？ | `phase==='tiga'` 的 `this.tiga`；`hp*100 < maxHp*35` 严格小于；推荐在 `tickPoison` 之后的 `applyTurnBonds` 判断（“当前耐久”含本回合炙蚀）；不是每场一次，每回合可独立触发。若产品要炙蚀前判定，改 `applyTurnStartPassives`。 |
| 18 | 藤原①/②什么算“成功施加同战”？ | `addStatus(enemy,'ally',amount>0)` 通过所有早退、实际写入时才到尾部钩子；被减到 0 / 免疫 / 上限挡下不触发。不按尝试次数、不按层数（一次调用多个层数算一次）。玩家自己获得同战不算；敌方给敌方加不算（建议 `!enemyPhaseRunning`）。 |
| 19 | 藤原②是随机一种还是四种各 1 层？ | **推荐随机一种**（与①同池、每名其他敌人独立、等概率）。备选“每种各 1 层”。必须二选一并反映到 `abilityDesc` 与测试；本报告按“随机 1 种”写伪代码。 |
| 20 | 藤原①随机给全体时，目标本身也吃吗？ | 吃，“敌方全体”含当前同战目标；②才排除该目标。①②同一次触发时建议先①后②，非目标合计会拿到 2+1 层（首次）。 |
| 21 | 藤原效果的递归/重入？ | 在 `addStatus` 尾部回调；设 `musashiAllyProcDepth` / `finally` guard；随机池不含 ally，但 guard 防未来扩展。①的 `oncePerTurn` 只在成功点消耗；②每次成功都触发。 |
| 22 | 卡欧斯①选目标在概率前还是后？ | 推荐先 20% roll，再 `rng.pick(aliveEnemies())`；无敌人时不掷骰。失败不消耗 pick 的 RNG（与 xio_asuna 一致）。概率分布不受顺序影响；测试按实现顺序 stub。 |
| 23 | 卡欧斯②哪种 Boss 排除、何时斩杀？ | 推荐复用 `retreatWeak` 的“非关底 Boss”口径：`encounter.kind` 为 `boss`/`final` 时整个不斩，另外排除 `enemyDef.boss===true`；满月光波不排除任何 Boss。斩杀在该卡原有效果（含伤害、追击）都结算后，按当时 HP 严格 `<40%` 判定。产品若要“仅排除最终 Boss”需改谓词。 |
| 24 | 满月光波的原有其他效果保不保留？ | 原文只对克兹缪姆明确“保留原有单体光线伤害”。推荐两张卡都“原有效果 + 斩杀附加”；若满月要替换旧效果，由内容侧删原效果，引擎只提供斩杀。此项须产品确认。 |
| 25 | “未来重击”怎么排除？ | 按精确 id / 卡牌标记 / `form` 判断，只让日蚀克兹缪姆命中；`未来重击` 无标记、不触发挥杀，也不享受其“羁绊加成”。不要按卡名 includes 匹配。 |
| 26 | 30% / 40% 等概率会不会因“首次失败”重新掷？ | 见 8 / 13 / 15 / 17。独立的“每回合概率”效果只有本回合的那一次自然 roll（如日浦①、森本②每回合）；“首次”类机会失败即消耗；风吹②是成功次数上限的特殊例。 |
| 27 | 补给回合（燃油耗尽、`refueling` 提前返回）要不要触发回合开始效果？ | 建议沿用现有：`applyTurnBonds` 不执行（`beginPlayerTurn` 在 `:1167` return）；若要补给回合也触发，必须单独放公共段并明确，不能顺手挪进 `applyTurnBonds` 之前。 |
| 28 | 这些状态跨变身吗？ | 按现有 `transform()`：`dexterity / firepower / burst / light` 都在可继承状态中（`battle.js:7547-7596`）；硬控除外。没特意要清除的不要加 `clearOnTransform`。 |

---

## D. 测试矩阵

### D.1 测试入口与 fixture

- 新建 `tests/cosmos-bonds-acceptance.mjs`（或 `tests/cosmos-bonds.test.mjs`），模式照抄 `tests/xio-daichi-bonds-acceptance.mjs` 顶部：读真实 data → `buildDatabase(raw)` → `new Run(db, seed, { protagonist:'haruno_musashi', bonds:[ID], passives:[] })` → `new Battle({ run, encounter, db, rng:new Rng(seed*13+5) })` → `b.start(); b.takeFx()`。
- 可用 `newFight` 里的真实解锁：`run.budget=10000; run.unlockBondAbility(id)`，不要直接往 `bondAbilities` push（要验证真实解锁流程与成本）。也可另断言不进阶时 `hasAbility(id)===false` 的普通分支不触发。
- 开局用 `bonds:[id]` 直接给普通；进阶要断言 `run.bondAbilities` 对应 & `hasAbility`；`run.toJSON/fromJSON` 往返后进阶仍有效（`run.js:792/862`，无需新增字段）。
- 测试完 `b.takeFx()`；`b.critChanceOf = () => 0; b.enemyCritChance = () => 0;` 让伤害断言可控。只在 `start()` 与 `takeFx()` 清空后 stub `rng.next` / `rng.pick`，否则抽牌、意图、命中、暴击都会先消耗随机。
- 选一个真实可用的 3 费卡（`db.cardList.find(c => c.cost === 3 && ...mode:'vehicle'...)`），用 `realCard(id)` 放 `b.piles.hand=[...]`（参考 xio 验收的 `realCard/playFromHand`）。要测折扣：`b.costDown=1`、`b.nextCardDiscount=1` 等；用 `b.costOf(inst)` 确认真实费用。
- 多敌场景：`b.enemies` 取哥尔赞等真实敌，复制 patch 多个；保持 uid 唯一；`plainFoe` 把 hp/maxHp 拉高。对藤原状态用 `statuses:{}`，`rng.pick = list => ...` 可以指定返回（注意如果期望验证 `pick` 的入参是 3/4 池，用 spy 记录）。

### D.2 数据契约 + 接入

- 新 6 条计入后 `db.bondList.length === 108`；6 条 `protagonist:'haruno_musashi'`，id 唯一，旧 102 条内容未变；每条恰好包含 A.1 的 11 个字段；`trigger:'passive'`、`effects` / `abilityEffects` 都 deepEqual `[]`。
- 逐条文案断言（normalize 空格）`name / role / glyph / desc / abilityName / abilityDesc` 与定稿一致；`abilityName` 非空。
- `run.bondPool` 含 6 条且 `maxBonds===6`；`new Run(..., {bonds:[id]})` 后 `run.hasBond(id)`、`hasAbility(id)===false`；`budget` 够时 `unlockBondAbility(id)` 成功、扣 200、`hasAbility(id)===true`；`director_duty` 33% 自动解锁可回归（现有逻辑自动覆盖）；`not_god` 半价 100。 
- 6 条事件存在，`protagonist==='haruno_musashi'`、`bond` 对得上、选项有 `add_bond`；`run.eventPool()` 能返回它们；全部 108 条的通用覆盖测试通过。
- 回归更新：`tests/engine.test.mjs:147`、`:12721` 的 102→108；`xio-daichi-bonds-acceptance.mjs:137-146` 的“最后 3 条 / 102”断言；`mirai-shingo-acceptance.mjs:313`；搜索整个 tests 的 `bondList.length` / `102` 计数。

### D.3 逐能力行为用例（核心）

| 能力 | 必测正向 | 必测边界 / 负向 |
| --- | --- | --- |
| 日浦① | 机体 `beginPlayerTurn`，`next=0.2999` → `v.energy` 比基准 +1，`statuses.energy` 不变；`start()` 的第一回合也应触发一次。 | `next=0.3` / `0.999` 不触发；`phase==='tiga'` 不触发（即使 `hasBond`）；补给 / fuel=0 早退回合不触发；每回合只掷一次；`v.energy` 可超过 `energyMax`；不把 `energyMax`/状态改了。 |
| 日浦② | `usedAttackCardThisTurn=false`，`endTurn` 前 stub `next=0.499` → `dexterity +=2`；仅用了技能 / 防御牌也算没有攻击卡；tiga 与 vehicle 都生效。 | 本回合用了任意 `type='attack'`（即使未命中）→ 不应触发且不掷骰；`next=0.5` 不触发；下回合重置；`dexterity` 为 0 时新建；`applyEndTurnBonds` 发包 `bond` fx 一次。 |
| 风吹① | 第一张攻击卡后 `oncePerTurnKeys` 有 key；`rng.pick` 三次强制分别 `strength/energy/firepower` → 各 +2 给当前 actor；tiga 给 tiga。 | 先技能再攻击：技能不消耗首次；第一张攻击后第二张攻击不再触发；跨回合重置；`view.type='attack'` 0 伤害 / 未命中仍触发；追击不额外触发；不把 `energy` 状态和 `actor.energy` 混。 |
| 风吹② | 无 `hasAbility` 时 `onDodgeSuccess` 不触发；进阶后 `next=0.2999` → actor `light+1`；同回合第一次 `next=0.3` 失败、第二次 `next=0.1` 成功；成功后第三次不再触发。 | 非 actor 的 target 不触发；流星 / 伊藤 / 燕子 / 西条来源都经过 `onDodgeSuccess`（至少直接调用一个 source）；负速度多段 miss 不走该钩子（断言不触发）；`light` 不是 `radiance`；下回合重置；成功后同回合不再有成功。 |
| 土井原① | 任意第一张卡后 `next=0.3999` → `drawCards` fx / 手牌 +1；非首次不抽；第一张 0 费 / 技能 / 防御都算；下回合重置；tiga 同样。 | 第一张 `next=0.4` → 不抽且第二次卡也不补判（once 已消耗）；`b.piles.hand` 已满时仍消耗机会但不超手牌；failed `canPlay` 不算；追击不触发；不触发其他“首次”key。 |
| 土井原② | 真实 3 费卡，`next=0.2499` → `actor.energy` 净变化 = `-3+1`，不加 `statuses.energy`；先出 2 费卡不影响；第一张 3 费失败后本回合下一张 3 费不触发；tiga 生效。 | `next=0.25` 不触发；费用 2 / 4 不消耗首次；`costDown=1` 把 3→2 不触发（按推荐实际支付口径）；`nextCardDiscount=1` 把 4→3 触发；用 `view.cost` 反例确保不是原价判断；能量可超过 energyMax 的当前口径确认。 |
| 森本① | `v.fuel=1` 后 `endTurn` 或在测试里只触发 `onFuelExhausted`，`next=0.3999` → `v.statuses.firepower+3`；卡牌 fuel 效果 `2→0` / 敌方 drain `1→0` 也走；耗尽后 `v` 的 3 层不被当回合 decay 清掉；变身继承。 | `fuel 2→1` 不触发；`next=0.4` 不触发；`3→0`（drain 仍 before>0）只触发一次且不重复；0→0 不再触发；补给后再耗尽可再次触发；phase tiga 的 `onFuelExhausted()` 直接 return 不触发。 |
| 森本② | tiga 中 `tiga.hp*100 < maxHp*35`（例如 max 1000 hp 349），`next=0.2999` → `burst+1`；下一回合仍低于可再次触发（无每场限制）；`energy` 当前回合不回扣，下一回合 `energyMax` 读为 -1（现有 burst getter）。 | hp 恰好 35% → 不触发；`next=0.3` 不触发；vehicle 低于 35% 不触发；tiga 满血不触发；`hp*100 < maxHp*35` 交叉相乘严格；若选 `applyTurnBonds` 位置，加毒使回合初从 36%→34% 的行为要按定向用例锁定；不误加 `strength`。 |
| 藤原① | 一敌 / 三敌 `addStatus(e,'ally',1)` 后，全体每名各获得 2 层同一池状态（用 `rng.pick` 序列验证每名独立；不是一次 pick 全员）；目标也吃；首次同回合第二次 ally 不再 +2；下回合重置；仅普通（未进阶）也生效。 | 非 ally 的 status 不触发；ally amount 0 / 已死敌人 / 玩家获得 ally 不触发；首次不成功事件不消耗首次（例如先被减到 0 / 免疫的 ally）；`gentle_power` 与 `xio_asuna` 的 ally 路径会触发；状态池 key 精确为四者（`weak` 不能出现）；有力量敌人遇 weakness 会先抵消，抵消到 0 时不算新增成功层数。 |
| 藤原② | 每次成功，除 target 外所有存活敌各随机 +1；两名敌人只给另一名；目标不加；同一回合第二次 ally 仍给；若本次也是首次，另加①的全体 +2（合计非目标 3 层，目标 2 层）。 | 仅 1 个敌人时无目标、不报错；无进阶不触发；target 自身绝不被②加；如果备选“每种都给”则改为每名新增四种各 1（测试按最终裁定）；重复 trigger 不递归；随机顺序 / RNG 消费次数固定；所有其他敌人独立而非同一种状态。 |
| 卡欧斯① | `beginPlayerTurn` 两阶段（start 首回合也）`next=0.1999` + `rng.pick` 选中的敌人 `ally+1`；每回合继续可中；选目标在 `aliveEnemies()` 中且只选存活；单敌人也可。 | `next=0.2` 不中；无存活敌人不报错 / 不 pick；失败不消耗目标 pick（按推荐先 roll 后 pick）；死亡敌人不在数组；不是每场一次；补给回合的行为按既定口径；同一个敌人可连续两回合中。 |
| 卡欧斯② | 用 **临时测试卡** 加到 `db.cards`（不写正式 data）测：满月标记 `all` → HP 39% / 40% / 41% 的三敌中只杀 39%（含 boss=true 也杀）；克兹标记 `nonboss` → 先承担原单体光伤，原 44% 经过伤害变 35% 后被杀，40% 整不杀；无 `ally` 也能杀；`onEnemyDefeated` / `death` fx / `checkEnd` 恰一次；单卡原伤害仍按原数值。 | 未来重击：**即使低血也不进入斩杀**（按精确 id / 标记 / form 排除，且不改变其伤害与 45% 斩杀）；nonboss 遇 encounter boss/final 或 enemyDef.boss 按最终谓词不杀（普通敌 vs Boss 两种都断言）；未解锁进阶 / 未持 bond 原行为完全不变；目标刚好 40% 不杀；`phase` 已 won 时 helper 直接跳过；目标没有 `ally` 时也照常斩杀；角色不是 `hasAbility` 时不要触发。 |

### D.4 RNG / 用例实现提示

- 单次阈值：
  ```js
  b.rng.next = () => 0.2999; // 30% 成功
  b.beginPlayerTurn();      // 或 b.endTurn() / playCard()
  ```
  不要同时让 `start()` 的抽牌、敌人意图等消耗同一 stub；先在 `start()` 后 `b.takeFx()`，再设置 stub。
- 多次阈值：按消费顺序准备队列：
  ```js
  const seq = [0.1, 0.1, 0.9, ...];
  b.rng.next = () => seq.shift() ?? 0.99;
  ```
- 固定 `pick`：`b.rng.pick = (list) => list[1]`；要验证等概率映射，别只 stub pick，另外用 `next` 序列 `[0, 0.34, 0.667]` 对 3 元素数组验证是 `strength/energy/firepower`，四状态池用 `[0, .26, .51, .76]` → index 0/1/2/3。
- 对“每回合最多成功一次”的风吹②，必须写两条对比：**第一次失败 + 第二次成功仍触发**，以及**第一次成功后第三次失败/成功都不再触发**。只写“oncePerTurn 被设置”不能区分两种语义。
- 对卡欧斯①，记录 `rng.pick` 收到的列表是否 `aliveEnemies()`，且在 `next=0.2` 失败时验证不调用 pick（如果采用推荐顺序）。
- 对藤原①②，使用 `rng.pick` spy 记录调用次数：3 敌首次成功 = (① 3 次 + ② 2 次) = 5 次 pick；单敌 = ① 1 次 + ② 0 次。随机池入参应 deepEqual 四个 key 的同一数组。
- 对卡欧斯②，测试 fixture 必须放在 `try/finally` 中恢复 `db.cards`（临时 id 不留下）；用 `cardView` 需要 `mode/type/cost/effects` 最小字段；`b.transform()` 后给 `b.piles.hand` 注入 `mode:'tiga'` 卡（如需要模拟日蚀 / 未来）。测试本身不要修改生产 `data/cards.json`。

---

## E. 高风险陷阱 / 与既有代码的耦合

1. **武藏不可玩 / 错用迪迦**：`config.protagonists` 当前 `locked:true, enabled:false, mechs:[]`，没有 `ultra`；`Run.ultra`（`run.js:213-215`）现在会回退到 `ultraFor('haruno_musashi')` 的 `tiga`（`data.js:199-202`）。只加 bond 不动这些，玩家既选不到，测试 `transform()` 时也是迪迦模板。必须当成“卡欧斯②等需要奥特曼阶段的测试”的 fixture 前提；正式开放还需补 `config.cosmos`、`ultraList`、`ultra:"cosmos"`、`mechs`。
2. **`ultraList()` 硬编码**（`data.js:166-168`）：只加 `config.cosmos` 不够，`ultraByName` / codex 的 `ultraByNameLoose`（`codex.js:335-337`）不会识别；`validate` 的 `p.ultra` 检查（`data.js:106`）也不覆盖未列出的模板。请与模板 worker 对齐。
3. **没有高斯卡**：`data/cards.json` 当前无任何高斯 / 满月 / 克兹缪姆 / 未来重击；卡欧斯②不能现在直接实现成卡 id 分支，必须等卡牌 worker 给最终 id / form / 标记。不要按卡名或模糊关键字猜；`未来重击` 必须明确排除。
4. **状态 key 的语言陷阱**：`weak` = 干扰（伤害 ×0.75），`weakness` = 虚弱（物理 -1/层）；`stall` 显示“凝滞”不是“迟缓”；`haste` 是加速。`ally` 是 `type:'debuff'`（`config.statuses.ally`）但没有被纳入 `DEBUFF_STATUS` 常量（`battle.js:62-77`），所以不要用通用 `DEBUFF_STATUS.includes(key)` 来识别“同战”触发；直接用 `key==='ally'`。另外 `addStatus` 对玩家 `ally` 触发的通用 debuff 钩子存在，但藤原必须筛 `!isPlayerTarget`。
5. **状态 API 的“成功”**：`addStatus` 返回 `undefined`，有大量提前 `return`（`:6934-7017`、`:7030-7040`、`:7125-7146` 等）。不能在调用后判断 truthy；要在 `statuses[key] = ...` 后的尾部挂钩子。若需显式返回值，可让成功路径 `return true`（调用方原本不看返回值，风险可控），但推荐尾部钩子，避免动所有 caller。
6. **递归 / 重入**：`addStatus` 尾部钩子内又 `addStatus`（藤原①②）会造成重入；加 `musashiAllyProcDepth` guard。随机池不含 `ally` 是当前隐式防护，但不足以作为长期契约。①用 `oncePerTurn` 也防重复；②必须允许重复，只靠 guard 防递归。不要在 `addStatus` 内改 `statuses` 对象本身（会绕过 `fx` / 正反抵消），一律 `addStatus`。
7. **`oncePerTurn` 的“副作用占位”**：该 helper 第一次调用就占位；若放在概率判断前会变成“首次尝试一次”而非“最多成功一次”。风吹②尤其需要独立成功标记。其它“首次 X 后 P%”反而需要在 roll 前占位。两种写法不能混。
8. **`turn` vs `playerTurns`**：`transform()` 会把 `this.turn=0`，而 `playerTurns` 只在 `beginPlayerTurn` 自增（`battle.js:968`）；想“跨变身单调的每回合键”参考 Kaito 用 `playerTurns`（`battle.js:5128-5129`）。`phaseFirst` 是每阶段一次，不能当每回合；`oncePerBattle` 更不对。`start()` 会 clear `oncePerTurnKeys` 但不清 `oncePerBattleKeys`（`:763-764`）。
9. **`usedAttackCardThisTurn` 定义**：它在 `playCard` 里 `category === 'attack'` 时置 true（`:1803`）；自动追击不经过 `playCard`，不算；卡牌被 `canPlay` 拒绝也不会置 true。不要用 `attackCardsThisTurn`（只在 `view.type==='attack'` 的 `:1825-1826` 增加，口径略不同）或命中计数替代“没有使用攻击卡”。
10. **`applyEffects` 的早退**：damage 段 `if (this.checkEnd()) return;`（`:2343`）会直接退出整个 `applyEffects`，而 `playCard` 还会跑后面的钩子；卡欧斯②的 helper 必须在 `applyEffects` 外层调用并 guard `phase`，不要在 `applyEffects` 内部“顺带”执行导致最后敌人已死也继续改状态 / 触发奖励两次。原卡单体重击的目标被击杀时，`resolveTarget` 的转火语义等不要被斩杀 helper 干扰。
11. **直接击败 vs 伤害**：斩杀必须绕过护盾 / 防御 / 减伤（文本是“直接击败”）。不要用 `dealDamage(target, 999999)` 取巧，它会走暴击 / 增伤 / 命中 / 反伤 / 吸血等无数钩子；用 `hp=0; alive=false; fx death; onEnemyDefeated(e); checkEnd()`。参考 `retreatWeak()` `:5713-5720`，但不要复用其被动 / 20% / 回合结束门控。`onEnemyDefeated`（`:4507-4591`）会发奖励、计数、抽牌，务必恰好调用一次。
12. **Boss 谓词**：`e.boss` 是敌人模板的布尔字段，不是 encounter 的全部；`retreatWeak` 同时看 `encounter.kind` 和 `this.db.enemies.get(e.tid)?.boss`。卡欧斯②“非关底 Boss敌人”是文字歧义，必须先定；否则实现和测试会差一整类遭遇（幕 Boss / 最终 Boss）。
13. **未来重击**：未来形态专属卡不能吃到“克兹缪姆光线”的范围斩杀 / 免同战加成；也不应该改其 45% 斩杀线或去掉它的独立伤害。用精确标记，不要 `cardView.name.includes` / `includes('克兹')`；它的 form 判定与内容 worker 的 `form` key 对齐。
14. **回合开始早退**：`beginPlayerTurn` 在燃料耗尽补给（`:1128-1167`）和 `fuelTransform`（`:1131-1133`）时提前返回或 transform；`applyTurnBonds` 只在正常机体 / 奥特曼分支执行（`:1271` / `:1379`）。别把日浦①等塞到 `tickPoison` 前或初始化前，否则可能被清零或补给回合误触发。日浦①必须在能量赋值后；森本②的“当前耐久”若选 `applyTurnBonds` 则是炙蚀后。
15. **`addStatus` 里的 `enemyPhaseRunning`**：现有 `oyama_kazuki` / `tryZatCondorPoison` 都用它来避免敌方阶段触发（`:7095-7124`、`:7313-7323`）。藤原的同战钩子建议同样 `!this.enemyPhaseRunning`；不要用 `phase==='vehicle'` 来判（同战跨阶段都可用）。
16. **联动不是 bug**：旧被动 `gentle_power`（“因温柔而生的力量”，`battle.js:2011-2024`）会在攻击卡里给敌人同战；`xio_asuna` 进阶在结束时会 `addStatus(...,'ally',1)`（`:5605-5619`）。有藤原 bond 时应触发她的①②（尤其 custom 主角可同时拥有）；测试可加一条“旧 passive 的同战也触发”。如果不想算，必须明确不是“成功施加同战”，但这违背原文；建议算。
17. **测试计数 / 文档**：`tests/engine.test.mjs:147` 和 `:12721` 的 102 断言必须改 108；`xio-daichi-bonds-acceptance` 与 `mirai-shingo-acceptance` 的旧总数也挂着；`engine.test.mjs:13798-13809` 的“所有羁绊有事件”会要求 6 个新事件。`knowledge.md` 当前没有武藏条目，需要补；若只写代码不补知识库，下一轮 worker 会再次踩“没有高斯模板 / 角色锁定”的坑。
18. **不要动 `README.md` 的旧 102 统计而漏了 tests**；反之亦然。搜索 `102` / `bondList.length` 全局确认是否有别处写死。
19. **`Run.bondAbilities` 与 `Run.bonds` 都必须判**：普通能力只判 `this.run.hasBond(id)`；进阶要 `this.run.hasBond(id) && this.hasAbility(id)`。若只判 `hasAbility`，旧存档 / 手动设置 `bondAbilities` 会让未拥有羁绊的玩家触发；若只判 `hasBond`，进阶永远也开启。现有 `mirai_marina` 的 `hasBond && hasAbility` 是正确样例（`:8291-8293`）。
20. **`update.mjs` / 存档兼容**：本次不加新的 Run 字段（全部用现有 `oncePerTurnKeys` / `playerTurns` / `run.bondAbilities`），`SAVE_VERSION` 不需要升。若实现时新增了 battle 字段（例如 `musashiKazekiLightTurn`），它是 Battle 实例状态，不进 Run 存档；新读旧档时 constructor 初始化即可。不要往 `Run` 增加未在 `fromJSON` 归一化的字段。
21. **不要在测试 / 代码里写死行号**（本报告行号已快照；后续 worker 改动会漂移）。用方法名 + 注释定位，最好加新 helper 让 grep 可见。

---

## 附：建议的最小伪代码落点（供实现 worker 参考）

```js
// battle.js 顶部（仅用于藤原 / 卡欧斯）
const MUSASHI_BAD_STATUSES = ['weakness', 'stall', 'power_drain', 'out_of_ammo'];

// applyTurnBonds() 末尾：
this.applyMusashiTurnBonds();

applyMusashiTurnBonds() {
  // 日浦①：仅机体；在 beginPlayerTurn 已设 v.energy 后
  if (this.phase === 'vehicle' && this.run.hasBond('musashi_hiura')
      && this.rng.next() * 100 < 30) {
    this.v.energy += 1;
    this.fx.push({ kind: 'bond', name: '托举勇者的天空', text: '行动能量 +1' });
    this.logMsg('「托举勇者的天空」：机体回合开始，获得 1 点行动能量');
  }
  // 森本②：仅奥特曼；在 applyTurnBonds 里意味着炙蚀 tick 之后
  if (this.phase === 'tiga' && this.tiga && this.tiga.maxHp > 0
      && this.tiga.hp * 100 < this.tiga.maxHp * 35
      && this.run.hasBond('musashi_morimoto') && this.hasAbility('musashi_morimoto')
      && this.rng.next() * 100 < 30) {
    this.addStatus(this.tiga, 'burst', 1);
    this.fx.push({ kind: 'bond', name: '这只青蛙承载着我的信念', text: '爆发 1 回合' });
    this.logMsg('「这只青蛙承载着我的信念」：耐久低于 35%，爆发 1 回合');
  }
  // 卡欧斯①：两阶段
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

// applyEndTurnBonds() 末尾：
if (this.actor && this.run.hasBond('musashi_hiura') && this.hasAbility('musashi_hiura')
    && !this.usedAttackCardThisTurn && this.rng.next() * 100 < 50) {
  this.addStatus(this.actor, 'dexterity', 2);
  this.fx.push({ kind: 'bond', name: '不依赖力量，也可以使自己变得更强', text: '护盾强化 +2' });
  this.logMsg('「不依赖力量，也可以使自己变得更强」：本回合未使用攻击卡，护盾强化 +2');
}

// 卡牌使用后钩子（playCard :2122-2128 一带，check 传入当前费用）：
applyMusashiCardUseBonds(view, category, check) {
  // 风吹①
  if (this.run.hasBond('musashi_kazeki') && category === 'attack'
      && this.oncePerTurn('musashi_kazeki_first_attack')) {
    const key = this.rng.pick(['strength', 'energy', 'firepower']);
    this.addStatus(this.actor, key, 2);
    this.fx.push({ kind: 'bond', name: '冷风吹向春光', text: `${this.cfg.statuses[key].name} +2` });
    this.logMsg(`「冷风吹向春光」：${this.cfg.statuses[key].name} +2`);
  }
  // 土井原①
  if (this.run.hasBond('musashi_doihara')
      && this.oncePerTurn('musashi_doihara_first_card')
      && this.rng.next() * 100 < 40) {
    this.drawCards(1);
    this.fx.push({ kind: 'bond', name: '我不是饭桶', text: '抽 1 张牌' });
    this.logMsg('「我不是饭桶」：本回合首次使用卡牌，抽 1 张牌');
  }
  // 土井原②
  if (this.run.hasBond('musashi_doihara') && this.hasAbility('musashi_doihara')
      && check?.cost === 3 && this.oncePerTurn('musashi_doihara_cost3')
      && this.rng.next() * 100 < 25) {
    this.actor.energy += 1;
    this.fx.push({ kind: 'bond', name: '只要肯去相信，梦想就会实现', text: '行动能量 +1' });
    this.logMsg('「只要肯去相信，梦想就会实现」：消耗 3 能量的卡后，返还 1 点行动能量');
  }
}

// onDodgeSuccess() 中（成功受理后）：
// if target === this.actor 且 hasBond+hasAbility，且 this.musashiKazekiLightTurn !== this.playerTurns
// 且 rng.next()*100 < 30：写 turn key、addStatus(target,'light',1)

// onFuelExhausted() 中：
// if run.hasBond('musashi_morimoto') && rng.next()*100 < 40: addStatus(this.v,'firepower',3)

// addStatus() 成功写入后（:7147 之后、末尾之前；不要再有提前 return）：
// if (key === 'ally' && amount > 0 && target !== this.v && target !== this.tiga
//     && target.alive !== false && !this.enemyPhaseRunning) this.onMusashiAllyApplied(target);

onMusashiAllyApplied(target) {
  if (this.musashiAllyProcDepth) return;
  this.musashiAllyProcDepth = true;
  try {
    // ① 每回合首次成功；② 每次成功；两者均用 MUSASHI_BAD_STATUSES + rng.pick
    // ① 全体（含 target）每敌 pick -> addStatus(e,key,2)
    // ② aliveEnemies().filter(e => e !== target) 每敌 pick -> addStatus(e,key,1)
  } finally {
    this.musashiAllyProcDepth = false;
  }
}

// playCard() 内、applyEffects + resolveFollowup 之后：
// if (this.run.hasBond('musashi_chaos') && this.hasAbility('musashi_chaos'))
//   this.tryMusashiChaosPurify(view); // 内部按精确 cosmosPurify 标记 / id/form 判断，并调用 defeatEnemyNow + checkEnd
```

> 注意：上面的代码只是落点示意，不是可直接粘贴的成品；尤其 `onMusashiAllyApplied` 的①②顺序、`oncePerTurn` 的成功占位与 `hasAbility` 的 guard、`tryMusashiChaosPurify` 的精确卡牌识别需按最终裁定实现。`applyMusashiCardUseBonds` 若想保证 `check.cost` 的正确性，把 `check` 对象（`:1711` canPlay 返回）传入即可；或在 `playCard` 内保存 `this._paidCost = check.cost` 至本张卡结算结束。
