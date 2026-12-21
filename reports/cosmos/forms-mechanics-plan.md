# 高斯奥特曼形态、未来重击与「净化」机制实施设计

> 范围：只读侦察 `E:\ultraroge` 当前工作树并给出设计；本报告没有修改任何源码、数据或测试。  
> 下文行号对应当前工作树（`data/config.json` 5757 行、`js/core/battle.js` 8972 行）。  
> 标注「建议」的数值、键名和牌组是实施建议；标注「现状」的是已经存在的代码事实。

## 0. 最关键结论

1. **只加 `config.cosmos` 不够。** `Run.ultra` 先按 `run.ultraman` 的中文名查 `ultraList`，`ultraFor()` 再按 `protagonist.ultra` 查模板，最后回退迪迦。`data.js:166-168` 的 `ultraList()` 是硬编码白名单，`data.js:199-206` 的 `ultraFor()` 也依赖它之外的 `p.ultra`。应同时加 `config.cosmos`、给春野武藏加 `"ultra": "cosmos"`、把 `cosmos` 加入 `ultraList()`。当前春野武藏没有 `ultra`，即使普通变身也会回退到迪迦（`js/core/run.js:213-215`）。
2. **用真正的单向 `switchGraph`，不要只靠「不写回程牌」。** 建议 `luna → corona → eclipse → future`，`future: []`。引擎已有 `canSwitchTo()` 的图守卫（`battle.js:7815-7823`）和 `switchForm()` 守卫（`7825-7826`）；逆向、跳级、从未来回退都必须由它返回 `false`。两张普通切换卡要设 `exhaust:true`：`playCard` 在本张牌效果结算完后才把牌放入**新形态的弃牌堆**（`playCard` 末尾 `2128-2136`），不消耗的旧切换卡会被洗回新牌堆，成为死牌甚至将来误开倒车。
3. **未来形态只能由日蚀切换卡的 `followup` 自动进入。** 用现有 `followup` 体系：`cosmos_form_eclipse.followup = { card: "cosmos_form_future", require: { advancedBond: "fujiwara_juri", form: "eclipse" } }`。`resolveFollowup()` 已经兼容“主卡效果改变当前形态后再检查 `require.form`”（`battle.js:2175-2222`，调用点在 `2049`），只需给它增加一个 `advancedBond` 条件：同时满足 `run.hasBond(id)` 和 `hasAbility(id)`。
4. **日蚀的「每回合持续回合减2」放在 `endTurn()` 的现有自然递减点**（`battle.js:1484-1495`）：本回合结束时按当前形态的 `turnCost` 扣，日蚀为 2，其他形态默认 1。不要改 `switchForm()` 即时扣 2，也不要改 `lose_turn` / 敌人 `drain` 的固定数额。未来形态不配 `turnCost`，自然只扣 1。
5. **新增通用效果 `execute_low_hp`，不要复用 `purge` / `cleanse` / `dealDamage`。** `purge` 是清敌人增益（`battle.js:2818-2825`），`cleanse` 是清玩家减益（`2655-2665`），都不能承载“直接击败”。用新 helper 走 `hp=0 → alive=false → fx → onEnemyDefeated → checkEnd`；不要走伤害公式，因此护盾/防御/脆弱/暴击均不参与。
6. **月神到日冕、日冕到日蚀各 2 费；日蚀的克兹缪姆光线建议 3 费、30 点光线伤害。未来重击是独立卡（建议 ID `cosmos_future_smash`，3 费、36 点光线伤害、45% 阈值），不是给克兹缪姆光线改一个名字。** 未来牌组只放未来重击，不放克兹缪姆；未来重击不挂 `followup`、不写入 `advancedOverride`，仍走基础「同战」条件。这样程序中的卡 ID、显示名、标签检查都不会把它误当克兹缪姆。

---

## A. 新奥特曼配置节、查找路径与启用接线

### A.1 现状查找链（必须一起改的三处）

| 步骤 | 代码 | 现状与后果 |
|---|---|---|
| 1 | `js/core/data.js:199-202` `ultraFor(db, protagonistId)` | `return db.config[p?.ultra || 'tiga'] || db.config.tiga`。它**不读** `protagonist.ultraman`。春野武藏目前没有 `ultra`，所以返回 `config.tiga`。必须给主角加 `"ultra": "cosmos"`。 |
| 2 | `js/core/run.js:213-215` `get ultra()` | `(this.ultraman && ultraByName(db, this.ultraman)) || ultraFor(db, this.protagonist)`。先按 `"高斯奥特曼"` 的名字查。 |
| 3 | `js/core/data.js:204-206` `ultraByName`；`:166-168` `ultraList` | 只在硬编码数组里找名字。当前数组没有 `config.cosmos`，所以名字查不到。把 `db.config.cosmos` 加入 `ultraList()` 的数组（建议追加在最后，保持旧 12 项顺序不变）。 |
| 4 | `js/core/data.js:102-107` `validate()` | 只检查 `p.ultra && !db.config[p.ultra]`，**不会检查漏掉 `ultra` 的占位主角**。现有春野武藏不报 warning，是一个静默回退陷阱。 |

`Run` 构造器另存 `this.ultraman = opts.ultraman || protagonistDef?.ultraman`（`run.js:35-39`），所以普通武藏的 `run.ultraman` 已经是 `"高斯奥特曼"`；未来不要改成 `cosmos`，否则名称/图鉴查找会变。`custom` 主角仍可按 `ultraByName` 选「高斯奥特曼」。

### A.2 建议的 `config.cosmos` 基本节

```json
{
  "cosmos": {
    "name": "高斯奥特曼",
    "hpMultiplier": 2,
    "baseTurns": 4,
    "baseCrit": 20,
    "energy": 3,
    "handSize": 4,
    "startForm": "luna",
    "art": "assets/art/ultra_cosmos.png",
    "switchGraph": {
      "luna": ["corona"],
      "corona": ["eclipse"],
      "eclipse": ["future"],
      "future": []
    },
    "decks": {
      "luna": ["cosmos_moonlight_wave", "cosmos_form_corona", "cosmos_luna_palm", "cosmos_luna_palm", "cosmos_luna_palm", "cosmos_luna_ray", "cosmos_luna_ray", "cosmos_luna_guard", "cosmos_luna_guard"],
      "corona": ["cosmos_form_eclipse", "cosmos_corona_fist", "cosmos_corona_fist", "cosmos_corona_fist", "cosmos_corona_flare", "cosmos_corona_flare", "cosmos_corona_guard", "cosmos_corona_guard", "cosmos_luna_ray"],
      "eclipse": ["cosmos_kuzumiu_ray", "cosmos_eclipse_blade", "cosmos_eclipse_blade", "cosmos_eclipse_blade", "cosmos_corona_flare", "cosmos_corona_flare", "cosmos_corona_guard", "cosmos_corona_guard", "cosmos_luna_guard"],
      "future": ["cosmos_future_smash", "cosmos_future_kick", "cosmos_future_kick", "cosmos_future_kick", "cosmos_future_guard", "cosmos_future_guard", "cosmos_eclipse_blade", "cosmos_eclipse_blade", "cosmos_luna_ray"]
    },
    "forms": {
      "luna": { "name": "月神型", "art": "assets/art/ultra_cosmos.png", "color": "#6fa8d6", "note": "以守护和削减敌方战意为主；可 2 费切换为日冕型。" },
      "corona": { "name": "日冕型", "art": "assets/art/ultra_cosmos.png", "color": "#db6d4b", "note": "攻势形态；可 2 费切换为日蚀型。" },
      "eclipse": { "name": "日蚀型", "art": "assets/art/ultra_cosmos.png", "color": "#c7a84a", "turnCost": 2, "note": "每回合结束额外消耗 1 个持续回合（每回合共 -2）。" },
      "future": { "name": "未来型", "art": "assets/art/ultra_cosmos.png", "color": "#e8e1c2", "note": "每回合只消耗 1 个持续回合；克兹缪姆光线的牌槽换为「未来重击」。" }
    }
  }
}
```

说明：

- `hpMultiplier:2 / baseTurns:4 / baseCrit:20 / energy:3 / handSize:4` 与迪迦、盖亚、艾克斯等 2×/4 回合模板同档；未来形态已经是昂贵的终极形态，不应再送 `energyBonus` 或 `handBonus`。
- **`switchRamp` 必须不写或写 0。** 现有 `switchRamp` 只让「同一回合第几次用切换牌」递增费用（`costOf`，`battle.js:1669-1672`），戴拿写的是 1。高斯要求每张切换牌都是清楚的 2 费（基础费）；加 ramp 会变成第二张 3 费，违背原口径。
- `turnCost` 是本报告新建议的字段，见 C 节。只有 `forms.eclipse.turnCost` 为 2；`future` 省略（或写 1），不要继承。
- `switchGraph.future: []` 要显式保留。仅不在未来牌组里放切换牌不是硬保证；真正拒绝来自 `canSwitchTo()` 的图。
- 现有 `validate()` 只核对 `decks` 中卡 ID、`forms` 每项有牌组、`extraCards` 存在（`data.js:108-117`）。它**不核对** `startForm`、`switchGraph` 的目标、`require.form` 的形态、牌组是否含对方切换牌。把这张图与「每形态只有下一形态切换牌、未来没有切换牌」写进数据测试或补 validator。
- 立绘：现有 `assets/art/ultra_cosmos.png` 是 24139 字节且可读。`forms[form].art` 可全部指向同一张，也可省略形态级 `art`（战斗界面 `js/ui/screens/battle.js:525` 会回退 `ultraCfg.art`）；**建议显式写上同一路径**，但不要写不存在的 `ultra_cosmos_luna.png` 之类。`ultraArts["高斯奥特曼"]`（`data/config.json:5465`）、`menuHeroes.order`（5525）、`menuHeroes.english["高斯奥特曼"]`（5623-5626）已经存在，不必再加。
- `FORM_NAME` / `FORM_COLOR` 在 `data.js:389-390` 是硬编码的图鉴、卡牌底部文字和 css 色。要补 `luna/corona/eclipse/future`，否则未来重击的卡面底部只能显示「光之技」或原形态名。`js/ui/screens/battle.js:615-616` 会优先读 `ultraCfg.forms[form].name/color`，但卡牌组件（`components.js:190-219`）只读 `FORM_NAME/FORM_COLOR`，因此两处都需要。
- 切换时 `main.js:1172-1174` 的 `case 'form'` 只在硬编码 `{multi,sky,power,...}` 里找名字，高斯的形态会显示泛化的「形态切换」。**建议**改成 `this.battle?.ultraCfg?.forms?.[e.form]?.name || ...`，这样能显示「日冕型 / 日蚀型 / 未来型」。不改也没有机制错误。

### A.3 普通填充卡与基础牌组（非机制必需，供直接落地）

以下 9 张是建议的普通填充卡，均 `"mode":"tiga"`、`"rarity":"tiga"`，建议 `glyph` 依次为 月/柔/盾/拳/焰/护/刃/踢/盾，`art` 可缺省（`cardView` `data.js:428-429` 返回 `null`，`components.js:199-213` 自动显示 glyph）。`form` 只用于图鉴/卡牌色标，不限制实际可打（`battle.js:7924-7934` 和 `resetTigaPiles` 都按牌组数组，不看 `card.form`）；跨形态复用的牌仍可保留其首次归属。

| 建议 ID | 名称 | 费 | 类型/伤害 | 效果（`effects`） | 文本/备注 |
|---|---|---:|---|---|---|
| `cosmos_luna_palm` | 月神掌 | 1 | attack / physical | `damage:9`、`block:4` | 造成 9 点物理伤害，获得 4 点护盾。 |
| `cosmos_luna_ray` | 柔光射线 | 1 | attack / light | `damage:9` | 造成 9 点光线伤害。 |
| `cosmos_luna_guard` | 月神屏障 | 1 | skill / — | `block:9` | 获得 9 点护盾。 |
| `cosmos_corona_fist` | 日冕冲拳 | 1 | attack / physical | `damage:13` | 造成 13 点物理伤害。 |
| `cosmos_corona_flare` | 日冕炽焰 | 2 | attack / firepower | `damage:18` | 造成 18 点火力伤害。 |
| `cosmos_corona_guard` | 日冕护体 | 1 | skill / — | `block:6`、`status_self:"strength":1` | 获得 6 点护盾与 1 层力量。 |
| `cosmos_eclipse_blade` | 日蚀光刃 | 1 | attack / light | `damage:11` | 造成 11 点光线伤害。 |
| `cosmos_future_kick` | 未来飞踢 | 1 | attack / physical | `damage:15` | 造成 15 点物理伤害。 |
| `cosmos_future_guard` | 未来屏障 | 1 | skill / — | `block:11` | 获得 11 点护盾。 |

上面 `decks` 的每套 9 张、无 `switchRamp`、形态牌只在「切换目标前一形态」出现：月神有 1 张进日冕的牌，日冕有 1 张进日蚀的牌，日蚀和未来没有形态切换牌。日蚀牌组已经放入 `cosmos_kuzumiu_ray`；**未来牌组只放 `cosmos_future_smash`，绝不放克兹缪姆**。实际数值可以在平衡时改，但保持这个拓扑和槽位约束。

### A.4 主角「可解锁」接线

`meta.js:208-214` 的 `protagonistUnlocked()` 先看 `def.locked`，再 `def.unlocked`，再 `meta.protagonists[id].unlocked`。因此：

- **必要**：`haruno_musashi.locked: false`；删除 `lockNote: "内容制作中"`（或改为非锁定文案）；增加 `"ultra": "cosmos"`。
- **不要**把 `enabled` 当「可解锁」开关：`enabled` 只决定选人界面默认停在哪位（`main.js:315-322`），目前只有大古是 `true`，测试也断言只有 1 位（`engine.test.mjs:796`）。建议保持 `enabled:false`，和其他已开放人间体一致。若要让他成为默认首位，另行确认，不随这次机制顺带改。
- `unlockCost` 600、`passives` 五项、`passiveCosts`、`glyph`、`name` 都保持现状。`unlockProtagonist()`（`meta.js:244-252`）会把首机与首被动凭发放；不需要 `unlocked:true`（那是永久免费，不是「可解锁」）。
- **`mechs: []` 是另一个未完成项。** `locked:false` 后虽然能解锁和选到，但 `currentMech()` 返回 null（`meta.js:353-359`），选人卡显示「机体尚未配置」，`chooseBonds()` 把 `mechId: undefined` 传给 `Run`，后者会落到全局首机（`falcon1`，`run.js:40-44`），不是一套高斯专属机体线。若要求「可正常出击」，至少给他一套真实可用的机体 / loadout；仅要求解锁并复用默认机，保留 `mechs: []` 也能跑，但应在验收里如实记录这个降级。`canTrialHost()` 还要求 `def.mechs.length && def.ultra`（`meta.js:318-323`），空 `mechs` 会永久不能试用，不能加进 `freeHosts` 指望试用。
- `unlockedPassives()` 不读 `locked`，所以五项被动仍能正常在档案中显示 / 解锁；五项都没有改写的必要。旧 `cosmos_truth` 的「剩余 1 回合」触发要特别处理，见 C.3。
- `ultraLightCandidates()`（`meta.js:259-261`）在 `locked:false` 后会自动把武藏纳入「奥特之光」池；新增候选会改变按名字哈希选人的结果，这是预期副作用。不需要新解锁列表。
- `data/config.json:426-453` 当前仍是 `enabled:false, locked:true, lockNote:"内容制作中", mechs:[]` 且无 `ultra`。新内容进入已开放池后，`engine.test.mjs:784` 的 `playable` 白名单要加 `haruno_musashi`，否则「其余都是 locked」断言失败。

### A.5 图鉴/文案/存档

- `ultraList()` 增加 `cosmos` 后，`codex.js:350-363` 的 `ultraCodexArt` 会通过 `ultraByNameLoose` 找到 `cfg`，用 `cfg.art` 显示 `ultra_cosmos.png`；`ultraDetail` 的 `forms = Object.keys(cfg.decks)`（`388-410`）会自动列出四个形态，无需改图鉴页骨架。
- `followupSection()`（`codex.js:168-220`）只看 `hidden && mode==='tiga' && forms[c.form]` 的隐藏卡；把未来切换卡设为隐藏、`form:"future"`，并把 `future` 写进 `decks/forms`，它才会展示在「追击卡」区。
- `requireText()` 目前认 `form`、`status`、`physique`、`hpBelowPct`、`speedAbove`、`energyAbove`、`chainHitsAbove`、`advancedBondsAbove`、`protagonist`、`crit`、`turnsFull`、`sameIceAx`（`codex.js:133-153`），没有 `advancedBond`。必须补上新条件的中文说明，否则追击卡区会显示空条件。
- `FORM_NAME` 还用于 `requireText` 的 `当前为${FORM_NAME[req.form] || req.form}`。补四个形态名后，未来追击条件能显示「当前为日蚀型」。
- 初始牌组没有额外生成逻辑：`Run.deck` 来自机体 `mech.deck`（`run.js:82`），只有进入奥特曼后才由 `transform()` → `resetTigaPiles()`/`drawTigaHand()` 按 `config.cosmos.decks[form]` 实例化（`battle.js:7892-7938`）。因此四套牌组不必写进存档。

---

## B. 形态切换、单向图与未来追击

### B.1 现有三种形态系统的实际差异

| 模板 | 形态机制现状 | 回退/锁 |
|---|---|---|
| 迪迦 `tiga` | 没有 `switchGraph`；`multi/sky/power` 三套 deck，三张切换卡可逆 | `canSwitchTo()` 在无 graph 时直接 true（`7817-7818`）；靠手牌决定 |
| 戴拿 `dyna` | `switchGraph` 为 `flash → strong/miracle`，后两者只能回 `flash`；`switchRamp:1`，第二次切换本回合加费 | `formBranch`（`7820-7821`）阻止从闪亮切到另一分支；`switchCount` 每回合重置（`991`） |
| 盖亚/阿古茹 `gaia` | 不走 `switchGraph`；`duo` + `switchCards` 每回合免费发一张临时切换卡，可来回；`duoSwitch()` 增加 SV，满了合体 `sv` | `mergeDuo()` 后不再切换（`7753-7765`、`7791-7810`）；`duoMerged` 锁 |
| 艾克斯 `x` | `switchGraph` 为 `x → x_beta → x_zero → x`，三张切换卡都 `exhaust:true`；循环 | 可由 `x_zero` 回到 `x`，**不是不可逆**；`x_switch_base` 的 0 费回程是现成反例 |
| 高斯（建议） | `luna → corona → eclipse → future`；`future: []`；只有前两张切换卡，都 `exhaust:true` | 由 graph 硬拒绝一切逆向/跳级/未来出边；`formBranch` 不是主要保障 |

现有切换入口：`playCard()` → `applyEffects()` 的 `case 'switch_form'`（`battle.js:2910-2912`）→ `switchForm()`；`canPlay()` 先通过 `canSwitchTo()` 拦截（`1706-1709`）。`switchForm()` 会：`preserveMeteorSwappedInHand()`；`switchCount++`；改 `tiga.form`；`refreshTigaEnergyMax()`；推 `fx {kind:'form'}`；执行 `bestFusion`/`onlyProtectYou` 等通用切换奖励；把旧手牌放进旧形态弃牌区、清手牌、重建新形态抽牌堆并抽新手牌；触发 `grantFormSwitchBenefit()`。它**不会**改 `hp`、`block`、`statuses`、`turnsLeft`、`turnsMax`，**不会**调用 `beginPlayerTurn()`，所以不会清护盾、抽回合、重置状态或重置 `turn`（`7825-7860`）。
- 这些「切换继承」正符合用户口径：变身进入的形态状态继承、切换只换形态与牌组。
- `this.switchCount` 清零发生在 **`beginPlayerTurn()`**（`991`），不是 `switchForm()`；所以同回合多次切换的共同计数器在 Cosmos 下不用收费（没有 `switchRamp`），但后续测试不应拿它当永久形态标志。

### B.2 建议的形态切换卡（1/2）

```json
{
  "id": "cosmos_form_corona",
  "name": "形态切换·日冕型",
  "mode": "tiga",
  "form": "luna",
  "type": "skill",
  "rarity": "tiga",
  "cost": 2,
  "glyph": "冕",
  "exhaust": true,
  "text": "变身为日冕型，重新抽取日冕型的卡牌。本场不能回到月神型。",
  "effects": [{ "type": "switch_form", "form": "corona" }]
}
```

```json
{
  "id": "cosmos_form_eclipse",
  "name": "形态切换·日蚀型",
  "mode": "tiga",
  "form": "corona",
  "type": "skill",
  "rarity": "tiga",
  "cost": 2,
  "glyph": "蚀",
  "exhaust": true,
  "text": "变身为日蚀型，重新抽取日蚀型的卡牌。本场不能回到日冕型或月神型。若已招募藤原树理并解锁其进阶羁绊，自动追击「形态切换·未来型」。",
  "effects": [{ "type": "switch_form", "form": "eclipse" }],
  "followup": {
    "card": "cosmos_form_future",
    "require": { "advancedBond": "fujiwara_juri", "form": "eclipse" }
  }
}
```

**费用与消耗：**

- `cost:2`，用现有 `costOf()` 计算；普通减费（`costDown`、单卡折扣等）仍可能把它降到 1/0，这是全项目所有切换卡的一致口径。如果需求是「无论任何减费都固定 2」，再额外加 `unreducible:true`，但那会与现有 2 费牌不一致，不建议。
- `exhaust:true` 是必须的（不是可选项）：切换后 `resetTigaPiles(form)` 会清掉旧 draw/discard，但 `playCard` 在效果后才把已打出的切换牌放进**新形态**的弃牌/消耗区（`2128-2136`）。戴拿的回程牌靠这个机制循环；高斯若不加 `exhaust`，旧切换牌会回到新形态弃牌堆。虽然 graph 会让它不能打出，但会污染新牌组。艾克斯的三张切换卡已经先例设了 `exhaust:true`。
- `switchCount` 每回合从 0 起；未配 `switchRamp` 后，不会加价。`costOf` 的 `switchRamp` 分支（`1669-1672`）对 Cost 为 2 的切换牌不起作用。

### B.3 未来形态追击卡（第 3 张必要卡）

```json
{
  "id": "cosmos_form_future",
  "name": "形态切换·未来型",
  "mode": "tiga",
  "form": "future",
  "type": "skill",
  "rarity": "tiga",
  "cost": 0,
  "glyph": "未",
  "hidden": true,
  "unplayable": true,
  "text": "变身为未来型，重新抽取未来型的卡牌。未来型每回合只消耗 1 个持续回合；本场不能退回日蚀型、日冕型或月神型。",
  "effects": [{ "type": "switch_form", "form": "future" }]
}
```

- **不进任何 `decks`，不加进 `extraCards`。** 它只靠追击自动出现；`hidden:true` 让图鉴的 `followupSection()` 收录它；`unplayable:true` 让手牌强行塞入该实例时 `canPlay()` 在 `data.js:437` 返回的 `unplayable` 上拦截（`battle.js:1682-1684`）。两者缺一不可。
- 它不是初始牌组的一部分，不需要 `oncePerBattle:true`；追击门控是 `followupUsedThisBattle`（`battle.js:2218-2221`），而 `triggerFollowupCard()` **不经过 `canPlay()`**，所以不要以为 `oncePerBattle:true` 能替代该 Set。
- `form:"future"` 是为了颜色、说明及图鉴 `forms[c.form]` 的收录；真正切换成功后 `this.tiga.form` 是 `future`，`this.ultraCfg.forms.future` 及 `decks.future` 必须存在。

### B.4 新增的通用追击条件 `advancedBond`

`resolveFollowup()` 目前支持 `physique / hpBelowPct / form / status / enemyStatus / speedAbove / energyAbove / chainHitsAbove / protagonist / advancedBondsAbove / fourBrothersPassive3 / crit / turnsFull / sameIceAx`（`battle.js:2175-2216`）。建议在「按针对的羁绊分组」处增加：

```js
if (need.advancedBond) {
  const id = need.advancedBond;
  if (!this.run.hasBond(id) || !this.hasAbility(id)) return;
}
```

必须**同时**检查普通羁绊已招募和 `run.bondAbilities` 已解锁进阶。`hasAbility()` 只是 `bondAbilities.includes(id)`（`battle.js:4728-4730`）；`hasBond()` 只是 `run.bonds.includes(id)`（`run.js:329-331`）。只查前者会在测试/旧档异常状态里放行；只查后者会把「普通羁绊」误当「进阶」。

`codex.js:133-153` 的 `requireText` 增加对应文案，建议：

```js
if (req.advancedBond) {
  const b = db.bonds.get(req.advancedBond);
  parts.push(`已招募「${b?.name || req.advancedBond}」并解锁进阶「${b?.abilityName || req.advancedBond}」`);
}
```

### B.5 「刚使用的卡 ID」、触发时序与每场一次

- `playCard()` 开头就写 `prevCardId = lastCardId; lastCardId = view.id`（`1768-1770`），**随后不因追击而改写**。本卡（`cosmos_form_eclipse`）仍是最“刚使用”的主卡；未来追击卡只通过 `resolveFollowup()` 用局部 `view` 触发。  
- 不需要新写「是否刚用了日蚀切换卡」的全局标志。把 `followup` 直接挂在日蚀切换卡上，就是最准确的判断：牌面来源固定、不能放到别的牌上、也不受后续 `switchForm` 影响。
- `resolveFollowup(view, target, ...)` 在 `playCard` 的 `applyEffects(view, target)` 之后（`1937` 与 `2049`），所以主效果的 `switch_form→eclipse` 已发生，`require.form:"eclipse"` 能看到新形态；不要移到效果前。
- `this.followupUsedThisBattle` 在 `start()` 末尾重置（`battle.js:753-754`），**`transform()` 与 `switchForm()` 都不清它**（`transform` 只重设 turn/switchCount 等，`7617-7618`；`switchForm` 不碰它）。因此同一场同一张未来追击卡最多触发一次，跨形态继承，下一场重新可用。
- 没有「每场战斗两次未来形态」的路径：未来没有返回边、没有其他切换牌、未来牌组里也没有切换牌。不要改成每回合复用或像雷欧那样 `repeatable`（雷欧的可重复是 `applyMiraiShingoHitBonds` 直调 `triggerFollowupCard` 的专门例外，不走 `resolveFollowup`）。
- 追击不耗能量、不检查 `canPlay()`、不丢进牌堆/弃牌堆，也不增加 `cardsPlayedThisTurn`（`triggerFollowupCard` `2225-2237` 只 `applyEffects` 并恢复临时伤害上下文）。它使用 `resolveTarget(target)`；未来卡无视目标，传谁都不影响。
- 未来切换是**战内不可逆**：`switchForm()` 后无返回边。下一场 `transform()` 会重新从 `startForm:"luna"` 开始（`transform` 的 `form` 在 `7531-7545`），状态、牌组、未来形态均不跨战斗持久化，和现有形态一致。若产品想跨战斗记忆形态，那要另加 `Run` 字段及存档，绝不能在这次顺手假定。

---

## C. 「日蚀每回合持续回合减2」与未来形态无惩罚

### C.1 准确的接入点：`endTurn()` 自然递减处

现状：

- `beginPlayerTurn()` 在奥特曼阶段开始时检查 `turnsLeft <= 0` 判负（`battle.js:1295-1302`）。
- 真正消耗 1 个持续回合的是 `endTurn()` 的 `this.tiga.turnsLeft--`（`1484-1495`），位置在敌方行动、燃油、MG5、`checkEnd` 之后、开始下回合之前。
- `switchForm()` 不碰 `turnsLeft`；`transform()` 以 `this.run.tigaTurns` 初始化并设定 `turnsMax`（`7541`、`7694`）；`add_turns` / `lose_turn`（`2563-2601`）、敌人 `drain.turn`（`8188-8196`）、复活被动（`4472-4483`）均另有自己的固定数值，不属于「每回合」。

建议加一个通用读取 helper：

```js
// 自然回合消耗；缺省 1，只有显式配了 turnCost 的形态改变它
formTurnCost(form = this.tiga?.form) {
  return Math.max(1, this.ultraCfg.forms?.[form]?.turnCost ?? 1);
}
```

然后把 `endTurn()` 的递减替换为：

```js
if (this.phase === 'tiga') {
  const before = this.tiga.turnsLeft;
  this.tiga.turnsLeft = Math.max(0, this.tiga.turnsLeft - this.formTurnCost());
  if (this.tiga.turnsLeft < before) {
    this.fx.push({ kind: 'turn', amount: this.tiga.turnsLeft - before });
  }
  if (this.tiga.turnsLeft <= 0) { /* 保留原 iwamoto/kingMiracle/败北流程 */ }
}
```

**只改自然递减**，不要按形态放大 `lose_turn`、敌人的 `drain.turn`、复活消耗的回合；它们文本写的是「失去 1 回合」「持续回合 -1」，不是「每回合」。`cosmos_truth` 等「最后一回合」的判定则必须另看 C.3。

### C.2 翻倍的具体口径

- 日蚀：`turnsLeft` 在每次 `endTurn` 的常规消耗点从 `n` 变为 `max(0, n-2)`；一次性扣 2 点并显示 `-2`，不是“额外强制结束一个完整回合 / 额外敌方行动”。也就是说日蚀玩家每打一个完整玩家回合 + 敌方阶段，只消耗 2 个持续回合，但不会多让敌人行动一次。
- 月神、日冕、未来：均缺省 `1`，不配 `turnCost` 就自然无惩罚。
- 进入日蚀的**那个回合**：只加基础消耗 2。它是在 corona 形态下开始、打切换牌变日蚀、结束回合时已在日蚀，所以该回合末也要 `-2`；没有“下一整回合才开始扣”的宽限。
- 从日蚀切换卡自动追到未来（如果已解锁藤原树理进阶）是同一回合内：回合末已经是 `future`，因此只扣 1。日蚀的 `-2` 不回溯收取；否则等于未来仍背惩罚，违背「未来形态相当于没有持续回合减2的日蚀」。
- 切换本身**不额外扣 2**。`turnCost` 只在 `endTurn` 生效；`switchForm()` 不调用该 helper。

### C.3 相关影响与必须处理的边界

1. **`cosmos_truth`（旧五被动之一）会在日蚀里“跳过最后一回合”。** 它只在 `beginPlayerTurn()` 且 `turnsLeft === 1` 时触发 35% 换 3 回合（`battle.js:1286-1294`）。日蚀从 2 直接到 0 时永远看不到 1；而从前一回合 3 到下一回合 1 时还能触发一次，从 2 开始的那一回合则不能。建议把该判断抽成「是否处在本轮结束就会熄灯」：
   ```js
   const lastRound = this.tiga.turnsLeft <= this.formTurnCost();
   ```
   在月神/日冕/未来，`formTurnCost()===1`，与原 `===1` 完全等价；在日蚀 `turnsLeft===2` 时也会触发，保住旧被动的承诺（1+3 循环测试也要新增日蚀版本）。这是对旧被动的最小一致性适配，不是改它的数值。
2. **回合编号日志会跳号。** `turnNo = max(1, turnsMax - turnsLeft + 1)` 在 `battle.js:1376`，原先假定每回合只减 1。日蚀每回合 -2 会导致回合编号 1、3、5…（或从切换点跳）。左上角显示的「剩余回合」直接读 `tiga.turnsLeft`（`js/ui/screens/battle.js:628`、`components.js:51`），那里的显示是对的；**建议**为日志另存 `tiga.roundNo`（进入奥特曼时 1，每回合末加 1，切形态不变），不要改 `turnsLeft` 的语义，也不要靠 `turnsMax - turnsLeft` 做规则判定。`turnsMax` 仍保留给 `turnsFull` 等旧追击条件（`battle.js:2214`）。
3. **判负顺序不变。** 先打完整回合（含敌方阶段、`checkEnd` 可能已胜利），再扣持续回合；若击杀全部敌人，`endTurn` 会在 `1449` 提前 return，绝不会倒扣或判负。只有时间到且未胜，才走 `iwamotoBomb` / `kingMiracleAtTurnEnd` / `phase='lost'`（`1484-1495`）。执行卡在 `playCard` 中击杀最后一个敌人会让 `checkEnd()` 直接 `phase='won'`（`8897-8913`），之后不会再进入扣回合。
4. **`turnsLeft` 到 0 的即时效果不要混入 `switchForm`。** `lose_turn` 会在效果处直接判负（`2586-2601`），但自然消耗只在回合末；把自然消耗挪进切换效果会改变时点，还会让未来追击的结算顺序紊乱。不要这么做。
5. **`turnsLeft` 继承。** `switchForm()` 不触碰它，所以月神→日冕、日冕→日蚀、未来追击都继承剩余回合；只有 endTurn 按当前形态的 cost 减。`turnsMax` 同样继承。`hp`、`block`、`statuses`、`turnsMax`、`energy`（除已支付的牌费）都继承；手牌/抽牌堆/弃牌堆/专属抽牌堆重建（`7825-7860`、`7892-7938`）。
6. **`cosmos_truth` 是旧被动，别删。** 保留五项；只是其“最后一回合”的判定在日蚀下需按上条适配。其他旧被动（`love_is` 倍疗、`gentle_power` 15% 同战、`fly_with_you` 机体牌组加未来能源、`believe` 20% 退场）都不因新形态改变；`believe` 与 `execute_low_hp` 的关底口径应一致，见 D。

### C.4 「每回合减2」的其它可能解读（不推荐按这些实现）

| 可能解读 | 行为 | 评价 |
|---|---|---|
| A（采用） | 日蚀每次自然结束回合 `turnsLeft -= 2` | 与「每回合持续回合减2」字面一致；未来自然为 1；好测试、好显示 |
| B | 切到日蚀时一次性 `turnsLeft -= 2`，以后仍 -1 | 只是入场代价降总时长 2，不能体现「每回合」；且未来追击会否扣、什么时点扣都脆弱，不建议 |
| C | 全高斯 `baseTurns` 从 4 改成 2，或日蚀把最大回合设为初始的一半 | 会把月神/日冕/未来也削弱，或制造不可逆的 max 持久化问题，功能不等价 |
| D | 回合开始额外扣 1（总消耗 2） | 总量近似，但回合开始扣完可能来不及最后再行动、空回合流程复杂、还会重复影响 `cosmos_truth`；不如统一在现有 endTurn 消耗点实现 |

如果用户原意是 B，应回问；本期按原文与最自然的游戏语义选 A。设计报告和测试名都用「每回合自然消耗 2」，避免与固定 `lose_turn` 混淆。

---

## D. 满月光波、克兹缪姆光线、未来重击与「净化」

### D.1 术语与总模型

用户说的「净化目标范围 / 净化」在实现里应叫 **处决 / 直接击败**，建议效果类型 **`execute_low_hp`**（或 `defeat_low_hp`）。不要命名成 `purify`：项目已有 `purge`（清敌方 buff，`battle.js:2818-2825`）和 `cleanse`（清己方 debuff，`2655-2665`）；混用会让后续维护者以为它在清状态。

统一语义：**在效果结算的当时，对一个或全体存活敌人，按当前 HP / 最大 HP 的严格百分比判断；符合者不造成伤害，直接置败。** 不是扣 999 血，不触发暴击/防御/护盾/脆弱/反击，也不使用 `dealDamage`。

### D.2 数据建议（阈值、范围、同战、Boss 开关）

建议 `execute_low_hp` 的字段：

| 字段 | 含义 |
|---|---|
| `thresholdPct` | 严格小于的耐久百分比，整数：月神/克兹缪姆 40，未来重击 45 |
| `scope` | `"single"` 或 `"all"`；基础档用 single/all，卡欧斯覆盖可改成 all |
| `requireStatus` | `"ally"` 或 `null`；只检查敌人当前 `statuses.ally > 0`（`ally` 就是「同战」，`config.json:5244-5251`），不要求是否本回合新施加 |
| `excludeBoss` | `true` 时采用现有 `believe` 的关底保护；`false` 时完全不看 Boss/关底 |
| `advancedOverride` | 可选；`{ bond: "chaos_header", scope, excludeBoss, requireStatus, text }`。仅当 `run.hasBond(bond) && hasAbility(bond)` 时，用 override 的这些字段**整体替换**基础值；`thresholdPct` 仍取效果顶层值，文本也取 override 的 `text` |

`advancedOverride` 的 `bond` 是本报告建议的卡欧斯羁绊 ID，需与 `bonds.json`、事件、`followup.require` 使用同一个字符串；换成中文键会在 JSON 里无法用代码常量比较。建议全项目只使用英文 ID。`fujiwara_juri` 与 `chaos_header` 是两个**待确认的占位 ID**；实现时统一替换即可，但不要把同一个 ID 写成多个拼法。

**Boss / 关底判定的现有事实：**

- `data/enemies.json` 有 22 个 `boss:true` 的敌人；`boss` 是模板静态字段。
- `encounters.kind` 有 `normal / elite / boss / final`。当前所有 `kind:"boss"` 与 `kind:"final"` 遭遇的敌人都是 `boss:true`；`kind:"elite"` 中有一个 `f1_elite`（`boss_gorzan`，`boss:true`）。
- 现有 `believe` 的 `retreatWeak()`（`battle.js:5702-5721`）是**双层门槛**：先 `if (this.encounter.kind === 'boss' || this.encounter.kind === 'final') return;`，再对每个 `const t = this.db.enemies.get(e.tid); if (t?.boss) return false;`。所以它在 `f1_elite` 也不处决火焰哥尔赞，且在 boss/final 遭遇中对任何陪场普通怪也完全不生效。
- **建议高斯的基础处决复用这同一判定**，提取为
  ```js
  isExecutionBossProtected(e) {
    const t = this.db.enemies.get(e.tid);
    return this.encounter.kind === 'boss'
      || this.encounter.kind === 'final'
      || !!t?.boss;
  }
  ```
  这样「非关底Boss」与项目既有文案口径一致，不会出现 `believe` 不能退场、满月光波却能退场的矛盾。若产品实际只想排除 `kind:"final"`，或只想看 `t.boss`、不想连带排除 boss 遭遇里的普通怪，那是另一种更窄的规则，需改文案/测试确认；本报告默认复刻 `believe`。
- **卡欧斯②的满月光波按用户补充原文不设 Boss 排除，也不要求同战。** 它的 override 为 `scope:"all", excludeBoss:false, requireStatus:null`。这意味着连 `boss/final` 遭遇中低于40%的关底 Boss 也会被直接击败（例如 `e3_final` 的加坦杰厄）。这是一条很强的字面结论；若产品不是这个意思，应修改原口径，而不能默默沿用基础档的 `excludeBoss:true`。克兹缪姆的卡欧斯②则**明确保留**「非关底Boss」限制（`excludeBoss:true`），只去掉同战要求并把处决范围写明为「所有」；满月光波与克兹缪姆在这一点上不对称是原文要求。

### D.3 满月光波（月神专属，基础单体）

```json
{
  "id": "cosmos_moonlight_wave",
  "name": "满月光波",
  "mode": "tiga",
  "form": "luna",
  "type": "skill",
  "rarity": "tiga",
  "cost": 3,
  "glyph": "月",
  "text": "直接击败一名耐久低于 40% 的非关底Boss敌人。",
  "effects": [
    {
      "type": "execute_low_hp",
      "thresholdPct": 40,
      "scope": "single",
      "excludeBoss": true,
      "requireStatus": null,
      "advancedOverride": {
        "bond": "chaos_header",
        "scope": "all",
        "excludeBoss": false,
        "requireStatus": null,
        "text": "直接击败场上所有耐久低于 40% 的敌人（包含关底Boss，不要求同战）。"
      }
    }
  ]
}
```

- 3 费、`type:"skill"`、**没有伤害**，不应顺手加 `damageType:"light"` 让界面误以为走光线增伤；效果不经过 `tigaAttack`。无 `exhaust` / `oncePerBattle`，每场可按牌组循环打。
- 基础只检查传进来的 `target`。`target` 由 `playCard` 的 `view.target` 解析（`battle.js:1785-1789`）；`needsTarget` 必须包含 `execute_low_hp`（`data.js:383-387`）。`scope:"all"` 时忽略 `targetUid`，只用 `aliveEnemies()`。
- 卡欧斯②时效果描述应显示 override 的文本。可在 `Battle.viewCard()`（`battle.js:3190-3202`）根据 `run.hasBond/hasAbility` 改写 `view.text`，并可选把 `view.target` 设为 `false`（已改为全体就不必选目标）；`cardView()` 是纯数据层，不知道 `run`，不要把它做成全局动态。图鉴至少应把 `advancedOverride.text` 或羁绊说明展示出来，否则玩家会只看到基础档。
- 基础目标不是 Boss/关底、且 HP 严格 `< 40%` 才处决；不要求 `ally`。低于阈值但带 `stun/paralyze/freeze/petrify/weak/vulnerable` 都照常处决；这些状态既不是免死也不是护盾。

### D.4 克兹缪姆光线（日蚀，单点光线 + 全体处决）

伤害建议 **30 点光线**、3 费。理由：当前未隐藏的 3 费单体光线牌的实际本体伤害从 `k_knight_ray` 24、`x_zero_burst` 26（13×2）、`ace_timer_shot` 32、`gv_break` 34，到消耗牌 `max_cannon` 40；`克兹缪姆`已经有“全体低血量同战处决”的超模条件，基础直伤放在 30 比顶格 32/34 更稳（且它不需要额外破甲/眩晕）。若平衡测试显示偏弱，调整的是直伤即可，不应动 40% 阈值。

```json
{
  "id": "cosmos_kuzumiu_ray",
  "name": "克兹缪姆光线",
  "mode": "tiga",
  "form": "eclipse",
  "type": "attack",
  "rarity": "tiga",
  "cost": 3,
  "glyph": "缪",
  "damageType": "light",
  "text": "造成 30 点光线伤害，并直接击败场上所有耐久低于 40% 且处于同战的非关底Boss敌人。",
  "effects": [
    { "type": "damage", "amount": 30 },
    {
      "type": "execute_low_hp",
      "thresholdPct": 40,
      "scope": "all",
      "excludeBoss": true,
      "requireStatus": "ally",
      "advancedOverride": {
        "bond": "chaos_header",
        "scope": "all",
        "excludeBoss": true,
        "requireStatus": null,
        "text": "造成 30 点光线伤害，并直接击败场上所有耐久低于 40% 的非关底Boss敌人（不要求同战）。"
      }
    }
  ]
}
```

- **顺序必须是先 `damage` 后 `execute_low_hp`**。`applyEffects()` 按 `view.effects` 原序执行（`battle.js:2270-2272`）；这正是「保留原有单体光线伤害后追加全体斩杀」。处决阈值按**伤害结算后的当前 HP** 判断：例如 maxHp=1000、先吃 30 点后 HP=400（正好40%）存活；HP=401 时伤害后为371，严格低于40%，会处决。不能用出牌前快照（与 `enemyStatus` 那种需要出牌前快照的条件不同；`battle.js:1933-1936` 仅用于 `enemyStatus`）。伤害可能击倒主目标时，后续 `aliveEnemies` 自动排除已死目标。
- 克兹缪姆的「光线单体伤害」仍完整走 `damage` → `tigaAttack` → `dealDamage`：暴击、能源、防御、护盾、脆弱、负面词条、光明等都照原规则（`battle.js:3973-4076`）。不要为了处决把它改成 `pierce` 或 `ignoreDef`，也不要绕过护盾；护盾只影响直伤，不影响随后处决。
- 基础和卡欧斯②的处决均是**全体**；区别只有基础需要 `ally`、卡欧斯②不需要。基础不要求敌人血量在直伤前已低；按任何敌人当前状态统一筛选。
- 只有 `form:"eclipse"` 的卡槽会抽到它；卡欧斯②的 override 不能影响未来重击（见 D.5）。

### D.5 未来重击（未来型专属，独立卡而非克兹缪姆改名）

**推荐独立卡，ID `cosmos_future_smash`。** 未来牌组中用它，不放克兹缪姆；`switchForm('future')` 的 `resetTigaPiles()`/`drawTigaHand()` 会用未来牌组重建牌堆和手牌（`7892-7938`），因此实际显示、`cardView.id`、效果和伤害加成都切换得很干净。它同时满足「用未来形态卡槽」的意图：未来形态的牌槽里就是未来重击，不是显示成克兹缪姆的伪装。

```json
{
  "id": "cosmos_future_smash",
  "name": "未来重击",
  "mode": "tiga",
  "form": "future",
  "type": "attack",
  "rarity": "tiga",
  "cost": 3,
  "glyph": "来",
  "damageType": "light",
  "text": "造成 36 点光线伤害，并直接击败场上所有耐久低于 45% 且处于同战的非关底Boss敌人。",
  "effects": [
    { "type": "damage", "amount": 36 },
    {
      "type": "execute_low_hp",
      "thresholdPct": 45,
      "scope": "all",
      "excludeBoss": true,
      "requireStatus": "ally"
    }
  ]
}
```

- 3 费（与原牌槽同费）、**36 点光线**：比克兹缪姆的 30 高 6（+20%），在 `ace_timer_shot` 32 / `gv_break` 34 之上但仍低于顶格消耗牌 `max_cannon` 40；配合 45% 阈值与未来形态的回合惩罚豁免，已是明确升级。它不用 `damage_bond`，不添加任何自定义伤害字段。
- **45% 是严格小于**，按「先伤害后处决」的当前 HP 判定：HP 恰好为最大耐久的45%在吃直伤后若仍不低于45%则不被处决；例如 maxHp=1000，受 36 后 HP=450（45.0%）存活，HP=449 被处决。不要用 `<=` 或整数除法后比较（用 `hp * 100 < maxHp * 45`，并先保证 `maxHp > 0`）。
- **非关底Boss过滤仍为 `excludeBoss:true`**，与基础克兹缪姆相同。即它保留「非关底」限制，不因未来形态升级而突破关底。
- **同战要求仍在**（`requireStatus:"ally"`）。「卡欧斯②对克兹缪姆的免同战加成不适用于未来重击」：未来重击没有 `advancedOverride`，所以卡欧斯②的 `requireStatus:null` 与范围文本都不会作用到它；它和基础克兹缪姆一样需要敌人已带 `ally`。若产品希望未来重击自带“无需同战”，那是对未来重击的新规则，需另行说明；本报告按「不享受该加成」保留条件。
- **不享受克兹缪姆的羁绊加成：** 它是不同的 ID、名称、`form:"future"`，没有与克兹缪姆共享的家族/标签。以后任何“因卡名/卡 ID/标签”给克兹缪姆的伤害或处决加成，只能精确匹配 `cosmos_kuzumiu_ray`（建议用 `view.id`，不要用 `view.name.includes('克兹缪姆')`，不要给它加 `kuzumiu` 标签）。这样 `cosmos_future_smash` 天然不匹配。不要为了省一张卡而把未来重击做成“克兹缪姆视图改名”：那会让所有 `view.id===cosmos_kuzumiu_ray` 的判定误伤它，也容易把卡欧斯②的 override 再跑一遍。
- 这条“不享受加成”只限制**针对克兹缪姆这张牌的专项加成**。通用的“每张光线攻击卡 +N / 每张攻击卡 +N”羁绊并非按卡名或卡 ID 指定克兹缪姆，仍应按各自文本对攻击卡生效；实施时应把这一点写进测试说明，避免错误地全局禁用未来重击的所有羁绊。
- 如果以后确实存在“克兹缪姆专属羁绊伤害”数据，请把它建模成显式条件（例如 `{ cardId: "cosmos_kuzumiu_ray", amount: N }` 并仅在该 id 生效），而不是模糊的名称或共享标签。当前工作树中并没有这样一个已实现的羁绊字段/条目（`battle.js` 的 `view.id ===` 只有战头和模式切换三处），所以本报告不能假装它已存在；需要实现者在新羁绊钩子里遵守上述隔离。
- 光线伤害的常规修正（暴击、能源、护盾、防御等）仍按 `damage` 结算；未来重击没有“不能暴击”的要求。若未来的“克兹缪姆羁绊加成”同时改伤害，基础克兹缪姆与未来重击应当分开计算，不能把最终伤害写在共享的 `cosmos...` 标签或卡池上。

### D.6 `execute_low_hp` 的结算 helper（建议）

在 `Battle` 中增加三个小方法（名字可按项目风格定，语义必须如下）：

```js
executionProfile(e) {
  const ov = e.advancedOverride;
  if (ov && this.run.hasBond(ov.bond) && this.hasAbility(ov.bond)) return ov;
  return e;
}

isExecutionBossProtected(t) {
  const def = this.db.enemies.get(t.tid);
  return this.encounter.kind === 'boss' || this.encounter.kind === 'final' || !!def?.boss;
}

executionEligible(t, p) {
  if (!t?.alive || t.hp <= 0) return false;
  const max = t.maxHp || 0;
  if (!(max > 0) || !(t.hp * 100 < max * (p.thresholdPct ?? 40))) return false;
  if (p.requireStatus && !((t.statuses?.[p.requireStatus] || 0) > 0)) return false;
  if (p.excludeBoss && this.isExecutionBossProtected(t)) return false;
  return true;
}
```

在 `applyEffects()` 新增：

```js
case 'execute_low_hp': {
  const p = this.executionProfile(e);
  const candidates = p.scope === 'all'
    ? this.aliveEnemies()
    : (target && target.alive ? [target] : []); // single 不悄悄转火
  const doomed = candidates.filter((t) => this.executionEligible(t, p));
  for (const t of doomed) this.defeatEnemyDirectly(t, view.name);
  this.checkEnd();
  if (this.phase === 'won') return;
  break;
}
```

`defeatEnemyDirectly` 应与正常死亡后的收尾一致：

```js
defeatEnemyDirectly(e, sourceName = '') {
  if (!e?.alive || e.hp <= 0) return false;
  e.hp = 0;
  e.alive = false;
  this.fx.push({ kind: 'execute', target: e.uid, source: sourceName });
  this.fx.push({ kind: 'death', target: e.uid });
  this.logMsg(`「${sourceName}」：${e.name} 被直接击败（视为击败）`);
  this.itsFreeStun(); // 与 dealDamage / tickPoison 的死亡分支一致；现有 retreatWeak 漏了它是旧债
  this.onEnemyDefeated(e);
  return true;
}
```

要点：

- **护盾**：不经过 `dealDamage`，所以不扣 block、不触发 `noteEnemyShieldCleared`、不触发奥特之王的奇迹、皮帕破盾等；目标已经死了，残留护盾没有规则意义。不要把护盾清零当副作用写进日志/动画。
- **锁定 / 目标**：`single` 只认本次 `playCard` 解析出的真实 `target`；它若已死就 `[]`，不要用 `resolveTarget()` 自动改锁另一个敌人。`all` 一律重新读取结算时的 `aliveEnemies()`，不依赖 UI 选中的 `targetUid`；所以先前伤害导致目标死亡/重新选敌都不会影响全体列表。眩晕/冻结/石化/麻痹/弱化/脆弱/锁敌 UI 状态都不是处决免疫，均照常判定；本代码树没有“不可处决/不死”的敌人标记或通用 `killLowHp` helper。
- **死亡**：先 `alive=false` 再 fx/钩子；`onEnemyDefeated` 是项目统一的「视为击败」入口（`battle.js:4506-4591`），负责宇宙人首杀抽牌、坂田次郎回能、光石息吹抽牌、异生兽积蓄等；**必须调用**。`itsFreeStun` 的「它自由了」也是普通死亡路径会调的（`deck` 死亡 `6594-6598`、毒 `7488-7492`），新 helper 调它才能与“视为击败”一致。不要重复调用 `onEnemyDefeated`：只处理 `executionEligible` 的存活目标，普通 damage 杀死的敌人已经调用过。
- **fx / UI**：只新增 `execute` + `death`，不要伪造 `{kind:'damage', amount:999}`。`js/main.js:1060-1181` 的 `playFx` 没有 `execute` 分支，新增后要补一个动画/飘字（例如「净化/直接击败」），`death` 已有把目标加 `.dead` 的处理（`1132-1137`）。`return this.fx` / `takeFx()` 机制沿用；不要在 helper 里另起 timer。`break` 后本轮 `applyEffects` 其余效果（若有）仍继续；`if (this.phase==='won') return` 要保留，防止胜利后继续抽牌/加状态。
- **`checkEnd()`** 在整批处决后调用（`battle.js:8897-8913`）：若全部敌人已死，立刻 `phase='won'`，之后 `playCard` 的 `2144` 再次 `checkEnd` 也无害；胜利后不会进 `endTurn` 的时间扣减。`run.stats` 的击杀计数/奖励在 `main.afterBattle()` 以后按胜场结算，不依赖 helper 另记。
- **伤害前的条件快照**：`resolveFollowup` 的 `enemyStatus` 会在 `applyEffects` 前拍快照（`1933-1936`）；`execute_low_hp` 不要复用那个快照。它必须读结算时 HP/`ally`，与 `enemyStatus` 无关。
- **伤害事件**：处决不进入 `cardDamage`、`cardHitTargetsThisCard`、`attack` 统计、不回能吸血、不破盾，因为未调用 `dealDamage`；这正符合「直接击败」不是伤害。普通伤害效果仍在自己的代码路径完整结算。

### D.7 需要同步的效果注册与文本入口

- `js/core/data.js:9-23` 的 `KNOWN_EFFECTS` 加 `execute_low_hp`。`validate()` 用这个 Set 报 warning（`:119-124`）。
- `data.js:383-387` 的 `needsTarget()` 把 `execute_low_hp` 视为需要目标的卡（至少让 `single` 的月神可被 UI 选目标）；进阶全体的动态取消只是 UX 优化。
- `data.js` 的 `describeEffects()` 若没显式 `c.text` 会走到 `default` 生成空串；本报告各卡都写了 `text`，但建议仍加 `execute_low_hp` 的描述分支，以后无 `text` 也能生成。
- `data.js:421-447` 的 `cardView` 已透传 `name/id/text/effects/target/unplayable/hidden`；不用为未来重击改 schema，只需让 `Battle.viewCard()` 对 `advancedOverride.text` 做动态替换。
- `data.js:389-390` 的 `FORM_NAME/FORM_COLOR`、`main.js:1172-1174` 的切换横幅需要补四个名称（见 A.2）。

### D.8 卡欧斯两条羁绊与藤原树理羁绊的落点

`bonds.json` 的一条记录同时装普通 `desc`（获得羁绊即有）与 `abilityName/abilityDesc`（`run.bondAbilities` 解锁后的进阶）。建议新增 **2 条**记录（不是 4 条）：

```json
{
  "id": "chaos_header",
  "name": "卡欧斯·我不想再战斗了",
  "glyph": "卡",
  "role": "混沌的另一个声音",
  "desc": "每回合开始时，随机选择一名敌人，有 20% 几率赋予其 1 层同战。",
  "trigger": "passive",
  "effects": [],
  "abilityName": "我不想再战斗了",
  "abilityDesc": "「满月光波」改为直接击败场上所有耐久低于 40% 的敌人；「克兹缪姆光线」在保留单体光线伤害后，直接击败场上所有耐久低于 40% 的非关底Boss敌人，不再要求同战。",
  "abilityEffects": [],
  "protagonist": "haruno_musashi"
}
```

```json
{
  "id": "fujiwara_juri",
  "name": "藤原树理·（普通羁绊标题待文案确认）",
  "glyph": "树",
  "role": "藤原树理",
  "desc": "（普通效果/文案待定；至少保留可招募的被动条目。）",
  "trigger": "passive",
  "effects": [],
  "abilityName": "（进阶能力名待定，例如「未来的约定」）",
  "abilityDesc": "使用日蚀形态切换卡后，若本进阶羁绊已解锁，自动追击「形态切换·未来型」。",
  "abilityEffects": [],
  "protagonist": "haruno_musashi"
}
```

`fujiwara_juri` 的普通/进阶标题和普通效果用户尚未给出，必须由内容作者填；**机制只需要进阶标记**，不要为了给它加效果而擅自设数值。`abilityEffects` 为空、卡欧斯②的文本通过 `execute_low_hp.advancedOverride` 与 `battle.js` 中的 `hasBond+hasAbility` 实现；普通①需要 `beginPlayerTurn()` 的一个钩子，不能只写文案。

**卡欧斯普通①落点**：在 `beginPlayerTurn()` 清空每回合标记之后、两条阶段分支之前或任一分支之后，所有 `beginPlayerTurn` 入口统一调用；不要挂进 `switchForm`（形态切换不算「回合开始」）。示例逻辑：

```js
if (this.run.hasBond('chaos_header')) {
  // 每次 beginPlayerTurn 都是一次新回合并由 playerTurns 递增（transform 也调用 beginPlayerTurn(true)）。
  // 若想明确防重复：if (this.chaosAllyTurn === this.playerTurns) skip; 然后设 this.chaosAllyTurn=this.playerTurns。
  if (this.aliveEnemies().length && this.rng.next() * 100 < 20) {
    const t = this.rng.pick(this.aliveEnemies());
    if (t) this.addStatus(t, 'ally', 1);
    this.fx.push({ kind: 'bond', name: '我不想再战斗了', text: '同战 1 回合' });
    this.logMsg(`「我不想再战斗了」：${t?.name || '一名敌人'} 获得同战 1 回合`);
  }
}
```

- 普通①只要求 `run.hasBond`；不要求 `hasAbility`。它应在回合开始的状态清点之后、玩家能行动前发生。没有存活敌人时不要空耗 RNG。
- 先掷 20% 还是先选人，规则等价但不影响结果；建议先判 `rng.next()*100 < 20` 再 `rng.pick(aliveEnemies())`。`ally` 是该敌人在本回合 `enemyPhase` 倒戈攻击同伴的既有状态（`battle.js:8068-8072`；状态表 `config.json:5244-5251`），1 层在其行动后由 `decayStatuses` 消耗（`7405` / `8051`）。若该敌人被眩晕/冻结跳过，仍按现有状态衰减规则处理。
- 卡欧斯②的 `advancedOverride` 取样时应**同时**判断 `run.hasBond('chaos_header') && hasAbility('chaos_header')`；只招募普通羁绊不改变月光/克兹缪姆范围。未来重击没有 override，不受任何一部分影响。
- 按现有规范，新建的 2 条羁绊最好各补一个 `events.json` 的招募事件（`protagonist:"haruno_musashi"`、`act:0`、选项含 `add_bond`），否则它们只能在开局选择时被看到，不能在后继事件里补招；而且现有「全员 102 条有事件」检查会扩大范围。事件标题/选项文案不属于本次已知口径，最少不要漏掉 `add_bond` 的 effect。若不做事件，要在验收中坦率注明。
- 新羁绊 `bondList.length` 会从 102 变 104；`engine.test.mjs:147` 与 `12721` 的断言要改。`tests/mirai-shingo-acceptance.mjs:313`、`tests/xio-daichi-bonds-acceptance.mjs:143` 也有 102 的直接断言（独立验收脚本，`npm test` 默认未必跑）。`chester-data-check` 的 81 / `chester-acceptance` 的 ultraList 12 本就落后（不在默认 `npm test` 中），如果运行应一并更新；不要为了迁就旧验收而少加模板/羁绊。
- `run.bonds` / `run.bondAbilities` 存于 `Run.toJSON/fromJSON`（`run.js` 793-862 附近），新增的 `chaos_header`/`fujiwara_juri` 不需要新存档字段，也没有新等级。

---

## E. 启用步骤、旧被动与兼容性清单

### E.1 最小启用顺序

1. 写入 `data/config.json → cosmos`（A.2）及新建卡（B、D）。
2. `data.js:166-168` 的 `ultraList()` 追加 `db.config.cosmos`。
3. `haruno_musashi` 增加 `"ultra":"cosmos"`；把 `locked` 改 false，删/改 `lockNote`；`enabled` 维持 false；保留旧 `passives` / `costs` / `unlockCost:600`。
4. 若要求「可正常游玩」而非仅可解锁：补真实机体线路或 loadout；当前 `mechs:[]` 会回退全局首机，且不能参与剧本试用。这是启用前必须向 lead 明示的未完成项。
5. 将 2 个羁绊条目和可选招募事件补入 `data/bonds.json` / `events.json`，并让 `chaos_header` 的 ID 与所有 `advancedOverride.bond` / `require.advancedBond` 完全一致。
6. 将新卡加入 `KNOWN_EFFECTS` / `needsTarget` / `describeEffects` / `FORM_NAME` / `FORM_COLOR` / `main.js` form banner；如采用 A.2 的 `turnCost`，在 `endTurn` 和 `cosmos_truth` 落 hooks；新增 `advancedBond` 到 `resolveFollowup` 与 `requireText`。
7. 更新测试计数 / 白名单、新增 cosmos 测试、跑默认 `npm test` 及相关 smoke（见 F）。

### E.2 旧五项被动：全部保留

| 被动 | 现状落点 | 新形态影响 |
|---|---|---|
| `cosmos_truth`「奥特曼是真实存在的」 | `battle.js:1286-1294`（`beginPlayerTurn`，`turnsLeft===1`） | 保留；日蚀每回合 -2 时要按 C.3 改为 `<= formTurnCost()`，否则从2直接到0会跳过触发 |
| `love_is`「爱是什么」 | 卡牌治疗翻倍，已有测试 `engine.test.mjs:3255-3265` | 不受形态影响；不建议额外在本次顺手改 |
| `gentle_power`「因温柔而生的力量」 | `battle.js:2011-2023`，每张攻击卡只判定一次 15% 给目标 ally | 保留；它给的是 `ally`，会自然成为克兹缪姆/未来重击的处决条件，但不要人为扩大判定次数 |
| `fly_with_you`「与你再翱翔」 | `run.js:87-90` 给机体牌组加 future_energy | 保持不变；Cosmos 的机体/牌组若未配仍走既有能力 |
| `believe`「只要肯去相信」 | `battle.js:5702-5721`，回合末 <20% 非关底退场 | 保留，与新 `execute_low_hp` 共用 Boss 判定/死亡 helper 最一致；不要删旧被动给新卡让路 |

### E.3 新增/变化断言点

- `engine.test.mjs:144-150`：`db.warnings.length===0` 不因新卡缺失而变；`bondList.length` 102→104（若采用两条新羁绊）。
- `engine.test.mjs:784` `playable` 白名单加入 `haruno_musashi`；`:796` 仍只有 1 个 `enabled`（若采纳 `enabled:false`）。
- `engine.test.mjs:147` / `12721`（102），以及独立脚本 `mirai-shingo-acceptance.mjs:313` / `xio-daichi-bonds-acceptance.mjs:143` 的计数；`chester-data-check`/`chester-acceptance` 的 `ultraList` 长度 12 检查如运行需升级。
- `tests/codex-art.test.mjs` 本身不枚举模板；但 `codex.js` 的 `followupSection` 要能看到 `cosmos_form_future`，`requireText` 要给 `advancedBond` 生成中文；可以加一个 data 层断言（见 F）。
- `README.md`、`agents/ultraroglike/knowledge.md` 的「已实装模板/新增内容」说明已落后（其中 knowledge 仍写只 8 个模板），以实际 `ultraList` 和代码为准；实施完成后补一段 Cosmos 说明即可，不是机制依赖。
- 存档：形态只在 `Battle` 对象里，不进 `Run.toJSON`；`bondAbilities` 已在存档。无需升级 `SAVE_VERSION`。新 `turnCost`/`advancedOverride` 是配置，不落盘。不要新增跨战斗形态字段。

### E.4 画师 / 卡图缺省

- 角色/形态立绘：`assets/art/ultra_cosmos.png` 已存在；`assets/art/haruno_musashi.png` 已存在。未来/日冕/日蚀缺图可继续复用这一张，`forms[form].art` 或顶层 `art` 给有效路径即可，图鉴/战斗不会崩。
- 新卡 `art` 可省略；`cardView` 返回 `null`，`components.js:197-214` 的卡面显示 `glyph`；若未来补图，直接写 `assets/art/cards/<id>.png` 即可，不需要修改 `cards.json` 结构。不要给缺失路径写假 `art`（会先出图失败再回退，体验差）。

---

## F. 测试矩阵（建议新建 `tests/cosmos-forms.test.mjs`）

除特别说明外，用真实 `data` 的 `buildDatabase` + `new Run`/`new Battle`，沿用 `engine.test.mjs:55-75` 的 `newBattle` 格式。将新文件加入 `package.json` 的 `test` 脚本（当前默认脚本不包含任何新验收脚本）。至少覆盖：

### F.1 配置、查找、数据

1. `db.config.cosmos` 存在；`warnings=[]`；四套 `decks` 每个 `forms` key 都有；`startForm==="luna"`；关键模板数值为 `hpMultiplier 2/baseTurns4/baseCrit20/energy3/handSize4`。
2. `ultraList(db).includes(db.config.cosmos)`；`ultraFor(db,'haruno_musashi')===db.config.cosmos`；`new Run(...,{protagonist:'haruno_musashi'}).ultra.name==='高斯奥特曼'`；`newBattle(...).ultraCfg===db.config.cosmos`；`transform().tiga.form==='luna'`。
3. `ultraList` 没有 `cosmos` 前查找会回退 Tiga（反向回归即可，不必真删）；`custom` 用 `ultraman:'高斯奥特曼'` 也能找到。
4. 四个形态 `name` 与 `FORM_NAME` 一致；卡牌 `cosmos_future_smash.name==='未来重击'` 且 `id !== cosmos_kuzumiu_ray`；任何形态 deck 不含 `cosmos_form_future`；`future` deck 不含 `cosmos_kuzumiu_ray`；`eclipse` deck 含克兹缪姆；月神 deck 含满月光波、日冕 deck 含日冕→日蚀切换卡。
5. `cosmos_form_future.hidden/unplayable === true`；把该卡强行放进手牌、energy 充足时 `canPlay()` 仍拒绝（含 `view.unplayable` 原因）；其他角色/形态不能通过自动途径得到它。

### F.2 形式图与切换

1. 用真实卡切换：月神 `energy=10` → 打 `cosmos_form_corona` → `form==='corona'`、扣 2 能量、`switchCount===1`、手牌/牌堆属于 corona deck、旧切换卡去向为 exhaust（或至少不在 corona 的 draw/discard）、`switchCount` 本回合内再打日冕→日蚀为 2 次但费用仍各为 2（没有 ramp）。
2. **不可以回退**：`switchForm('luna')` 从 corona 返回 false；eclipse→corona/luna false；future→任意旧形态 false；把旧切换卡硬塞进手牌（能量充足）不能通过 `canPlay`（graph 原因），不能用 `switchForm` 绕过。`switchGraph.future` 无出边、月神只能 corona、日冕只能 eclipse、日蚀只能 future。
3. **跳级**：月神直接 `switchForm('eclipse')` 或 `switchForm('future')` 为 false；只有图上下一跳可通过。
4. **继承**：切换前记录 hp/block/statuses（如 energy、vulnerable）/turnsLeft/turnsMax；切换后这些均不变（hp/block/status/turns）；能量只减牌费；新形态抽牌堆来自新 deck、手牌是新手牌；`switchForm()` 不调用 `beginPlayerTurn()`，不会回能、清零护盾或衰减状态。切换后的下一次自然 endTurn 才按新形态的 `turnCost` 扣。
5. `switch_count` 在 `beginPlayerTurn` 重置，形态跨战斗不保留：同一 Run 内下一场 `transform` 仍从 luna 开始。

### F.3 未来追击（`followup`/`advancedBond`）

1. 只有普通 `fujiwara_juri` 被招募、未推 `bondAbilities`：打日蚀切换卡后停在 `eclipse`；不写 `followupUsedThisBattle`、不消耗额外能量。
2. `bondAbilities.push('fujiwara_juri')` 但 `bonds` 里没有该 id（异常状态）：也不追（同时检查 bond+ability）。
3. 两者齐：打日蚀切换卡（2 费）后自动 `future`；只扣 2 点；`tiga.turnsLeft` 未立即变；`followupUsedThisBattle.has('cosmos_form_future')`；未来 deck 的首手牌立即重建，日蚀牌被换掉。
4. **每场一次**：同场不能再次进入未来（已是 terminal、graph 无回边，任何重复测试都为 false）；新 `new Battle` 的 `start()` 后 Set 清空，在相同条件下可再次追。`transform()`/`switchForm()` 不清 Set。
5. 日蚀切换卡的 `followup.require.advancedBond` 必须是在 `resolveFollowup` 中检查，不是只靠 `followupSources` UI；不使用 `oncePerBattle` 属性充当门控。测试要分别证明无进阶、普通羁绊、只有 ability 三条负例。
6. Codex/数据：`followupSection` 可找到 `cosmos_form_future` 的来源与 `advancedBond` 文案（若导出 helper 可纯 data 测）；`hidden` 卡不能进卡池或 supply。

### F.4 日蚀/未来的持续回合

1. 日蚀 `turnsLeft=4`，无足以击杀敌人的卡，调用一次 `endTurn()` 且不让敌方致死（把 enemies 的 move/damage 置空或只 `begin`/直接观察）：→ `turnsLeft===2`；再结束→0，phase `lost`，reason `time`（保留原日志/fx）。月神、日冕、未来同样 4→3（未来不得扣2）；`cosmos_truth` 的旧月神测试仍 1→+3。
2. `turnsLeft===2`、`hp>35%` 的日蚀：若采用 C.3 的适配，`beginPlayerTurn` 触发 `cosmos_truth` → 2+3=5 且扣35%最大耐久；`hp<=35%` 不触发。月神/日冕/未来的 `turnsLeft===1` 行为与原测试一致。
3. **切换当回合**：在月神第 N 回合打日冕切换卡，不再额外立即 -2/-1；结束回合在日冕只扣1。下一回合打日蚀切换卡（没解锁进阶）结束回合扣2；若同回合解锁进阶并追到未来，结束回合只扣1。
4. **胜利优先**：日蚀 turnsLeft=2，用克兹缪姆/未来重击直接击败最后一个敌人 → `phase==='won'`，不进 lost，不在击杀后再扣回合；turnsLeft 可以保持击杀前值（或至少不被判负）。若未击杀全部，则 endTurn 后能正常因时间归零 lost。
5. **不误伤定点减回合**：`lose_turn`/敌人 `drain` 的数值仍只减其声明的 n，不会因日蚀变 2 倍；`turnsMax` 不被 `turnCost` 改写；日志回合编号不用于规则（若引入 roundNo 则单独断言 1,2,3…不跳号）。

### F.5 `execute_low_hp` 基础 / 卡欧斯②

1. **月神基础**（`scope:single, excludeBoss:true, no ally`）：目标 HP 39%（max=1000,hp=390）被直接击败；HP=400（40%）不被处决、HP 不变；护盾 100 仍死但 `block` 不被当伤害吸收；不产生 `damage` fx，产生 execute/death。非目标 39% 不受伤、不死亡。目标带 stun/freeze 等仍被处决；目标已死不二次触发。
2. **Boss 门**：月神基础对普通遭遇的 `boss:true` 敌人、对 `kind:'elite' f1_elite` 的 boss_gorzan、对 `kind:'boss'` / `kind:'final'` 都不处决（与 `believe` 同）；若采用更窄产品口径，先改对应测试口径。克兹缪姆基础同样受门；卡欧斯②克兹缪姆仍受门。
3. **卡欧斯②月神**：同时存在多只 <40%（含 boss/final、含非 ally），全部减少并 `alive=false`；40% 整不杀；不要求 `ally`。这一条必须在 `e3_final` 或临时 boss fixture 中单独断言「按原文包含关底Boss」；如不同意则停止实现并回问，不要悄悄改变。
4. **克兹缪姆基础**：单一目标 high HP 吃 30 光线（验证原伤害/护盾/防御/暴击等未被替换）；其他同战且 <40 的敌人无论是否为主目标都被处决；没有 ally 的其他低血敌人不杀；非关底 boss 不杀。先伤害后判定：如 max=1000 目标初始 HP=430，伤害后400（正好40%）不杀；初始 HP=420 → 390 被处决；无伤害修正（def=0/无暴击）时用这些数。处决不发生在直伤前。
5. **克兹缪姆卡欧斯②**：保留同样的 30 光线主伤害；<40% 非关底、**不再要求 ally**的全体都死；=40% 不杀；boss/final 仍保护（`excludeBoss:true`）；有 ally 但 40% 不杀。
6. **`ally` 状态本身**：`config.statuses.ally.name==='同战'`；层数 >0 才算（严格 >0）；没有 `ally` 的 `statuses.ally=0` 等同要求失败。不要检查字符串 "同战" 或 `allies` 字段；不要以 `statuses.ally` 在战斗开始时是否存在做缓存，必须按处决时点。
7. **护盾/防御/易伤/暴击/负面词条**：护盾 >0、def=99、vulnerable 等均不阻止直接处决；处决不造成 `damage`、不触发回头吸血/反击/引爆器/破盾计数/国王奇迹；普通 30 伤害本身仍可被它们修正。确保没有把基础 cap 或 floor 用到判断：比较 `hp * 100 < maxHp * thresholdPct`，严格小于。
8. **`onEnemyDefeated` 与多目标**：一次处决多只时，每个都触发且只触发一次击败钩子（例如带 `sakata_jiro` 可多次回能；`itsFreeStun` 对存活敌人按原死亡路径）；全部死时 `phase='won'`。不能让第一次 `checkEnd()` 提前阻断对已选中其余目标的处理，也不能二次 kill 再触发 `onEnemyDefeated`。
9. **旧 `believe` 不回归**：20% 退场仍只发生其原条件；共用 helper 后 `retreatWeak` 的旧测试（`engine.test.mjs:3297-3314`）必须仍过。注意现实现 `retreatWeak` 未调用 `itsFreeStun`；重构如补上应同步测试/说明，但不要改变是否击杀的判定。
10. **卡欧斯普通①**：仅 `hasBond` 时，随机 alive 敌人、`rng.next()*100<20` 时恰好一只 `ally` 层 +1（用固定 RNG 边界 0.199…通过、0.2失败；无敌人不抽 RNG）；`hasAbility` 不需要。`switchForm` 不触发，`beginPlayerTurn` 才触发（含 `transform()` 内的首个奥特曼回合要按现有口径明确）；普通①不改变处决范围，只有②才改。

### F.6 未来重击

1. 未来形态下抽到/持有的卡是 `cosmos_future_smash`（name「未来重击」），没有 `cosmos_kuzumiu_ray`；`cardView`/`Battle.viewCard` 的 name/id/effects/text 都指向未来重击，卡面不会继续显示克兹缪姆。
2. 未来重击基础伤害为 36，比同场景克兹缪姆 30 高；3 费；只有同战非关底且 <45% 的敌人被处决。44.9%（或伤害后严格 <45%）处决，45%（或伤害后 =45%）不处决；伤害后跨线的判定要与克兹缪姆一样。`excludeBoss:true`：boss/final 即便 <45% 也不处决。`requireStatus:'ally'`；无 ally 不处决。
3. **卡欧斯②不影响它**：同时有 `chaos_header` 的普通+进阶时，无 ally 的低血敌人仍不被未来重击处决；满月光波的全场/无Boss限制不套用到它；对应的卡面 text 不变。
4. **克兹缪姆专项加成不影响它**：以测试替身/新羁绊钩子人为提供“仅 `view.id==='cosmos_kuzumiu_ray'` 的 +N 或 +% 伤害/斩杀”，在未触发克兹缪姆的情况下打到未来重击，伤害仍只有 36、阈值仍 45%；`cosmos_future_smash` 没有 `kuzumiu` 标签或共享 family，`cosmos_future_smash !== cosmos_kuzumiu_ray`。同时验证通用“所有光线攻击 +N”按该通用规则正常生效，避免把两者混淆。
5. 未来重击不会自行触发未来形态追击或再次切换；它的 `effects` 里只有 damage+execute，无 switch/followup。

### F.7 回归与验收

- 运行 `npm test`（`package.json:9` 当前：engine、mirai-shingo、kaito、codex-art、update、scenario、redeem）；更新明确的计数后再跑。再本地跑相关独立验收（`mirai-shingo-acceptance`、`xio-daichi-bonds-acceptance` 等）与 `npm run smoke` 若可启动浏览器。
- 重点旧回归：五条春野被动（`engine.test.mjs:3235-3315`）全过；现有奥特曼 `switchGraph`（戴拿/艾克斯）、`switchForm` 继承、`followupUsedThisBattle` 跨 `transform`/跨形态不清、`resolveFollowup` 旧条件（`enemyStatus` 的出牌前快照不能误改）全过。
- 新增浏览器 smoke（可选）：图鉴高斯页显示四形态、月神牌组有满月光波、日蚀牌组有克兹缪姆、未来形态区有未来重击、追击区显示「使用形态切换·日蚀型后，若满足：…已解锁进阶…当前为日蚀型 → 自动打出未来型」；实战中打日蚀切换卡时出现「未来型」横幅并换手牌；日蚀/未来回合结束的剩余回合显示分别 -2/-1。

---

## 附：实施优先级（建议给 worker 的切分）

- **P0（可验收机制）**：`cosmos` 模板（luna/corona/eclipse/future 四个 deck）、`ultra` + `ultraList`、三张切换/追击卡、两张处决卡（月神/克兹缪姆）、未来重击独立卡、`advancedBond`、`endTurn` 的 `turnCost`、`execute_low_hp` 与 helper、卡欧斯② override、两条羁绊数据和卡欧斯①钩子。P0 用最简单的填充卡即可让四套牌组可运行，但不要改变上面的卡 IDs/阈值/费用。
- **P1（体验/内容）**：填充卡与新建普通牌的文案/数值、`FORM_NAME/COLOR` 与横幅、主界面图鉴、动态文本、`cosmos_truth` 适配、`roundNo`、招募事件、卡图/glyph。普通填充牌可以在 P0 先用已经存在且语义无害的卡临时替代，只要保留四形态 deck/switchGraph 和封印未来切换卡；但不建议长期用带其他角色 `form` 标签的牌造成卡面显示错误。
- **未解决需 lead 确认**：① `fujiwara_juri` / `chaos_header` 的正式英文 ID、藤原树理普通/进阶标题与普通效果；② 卡欧斯②月神「所有敌人」按原文包含关底 Boss 是否确认；③ 是否真的要让武藏仅凭 `mechs:[]` 回退默认机体就成为可玩，还是同一批补专属机体；④ 未来重击保留「同战」条件是本报告依据“免同战加成不适用”的推断，若产品想让它无条件处决须另改。
