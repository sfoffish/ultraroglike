# 项目知识库（归档版）

最后更新：2026-12-12，对应 commit `9f385f8` / build 60。

## 1. 战斗流程

1. `new Battle({run, encounter, db, rng})` → `battle.start()`。
2. 战斗开始：羁绊 `combat_start` 效果、词条护盾/属性、敌人意图、`beginPlayerTurn(true)`、开局协战。
3. 玩家回合：抽牌/能量 → 出牌 → 结束回合。
4. `endTurn()`：弃手牌 → 玩家状态衰减 → 玩家回合结束羁绊 → 敌人行动 → 燃油/补给 → MG5 → 迪迦回合递减 → 下一回合。
5. 胜利后 `afterBattle()`：奖励、3% 维修、回地图；最终 boss 胜利则结算光粒子并结束。
6. 失败：机体在道中归零会 `pendingTransform` 强制变身；最终战归零/回合耗尽/石化等判负。

核心文件：`js/core/battle.js`。

## 2. 伤害与状态

### 伤害类型
- `physical` 物理、`light` 光线、`firepower` 火力。

### 玩家增伤状态
- 力量：物理伤害 +1/层。
- 能源：光线伤害 +1/层。
- 炮火：火力伤害 +1/层。
- 每回合结束三种都自然 -1；绿川麻衣进阶「我最喜欢的戴拿」让自己这三种不衰减。

### 暴击
- 迪迦攻击：`run.critChance`（20 + 10×瞄准等级）% 概率，伤害 ×2；喜比基础羁绊暴击再 +5。
- 机体攻击：无暴击。
- 怪物攻击：暴击率 = `ATK × (2 - 0.2×机体防护等级)%`，每段独立判定，暴击 ×2。
- 暴击在防御/易伤之后、护盾之前结算。

### 防御与护盾
- 敌人 DEF：玩家伤害 × `(1 - min(0.6, DEF×0.06))`；装甲破损（vulnerable）再 ×1.5。
- 护盾 block 最后吸收伤害；`pierce` 无视护盾，`bond` 伤害通常无视护盾。
- 玩家没有 DEF 属性，靠护盾、被动、羁绊减伤。

### 关键状态
| key | 名称 | 效果 |
| --- | --- | --- |
| strength | 力量 | 物理 +1/层，回合 -1 |
| energy | 能源 | 光线 +1/层，回合 -1 |
| firepower | 炮火 | 火力 +1/层，回合 -1 |
| vulnerable | 装甲破损 | 受伤 +50%，回合 -1 |
| weak | 干扰 | 伤害 -25%，回合 -1 |
| poison | 侵蚀 | 回合开始失去等量耐久，然后 -1 |
| light | 光明 | 光系角色攻击无视防御，1 回合 |
| radiance | 光芒 | 非光系无法获得力量，1 回合 |
| lifesteal | 能量吸收 | 攻击命中回复造成伤害 30%，1 回合 |
| paralyze/freeze/petrify | 麻痹/冻结/石化 | 跳过行动 |
| stun | 眩晕 | 玩家只回 1 能量；敌人只行动 1 次 |
| ammo | 弹药充足 | 下回合能量 +1 |
| imbalance/slow | 失衡/减速 | 速度 -1 |

## 3. 当前人间体

### 真角大古（daigo）
- 变身器神光棒 → 迪迦；默认解锁。
- 机体：飞燕一号 → 飞燕二号 → 飞燕EX-J号 → 雅格迪斯号。
- 五被动：超古代基因、既是光、也是人、根本赢不了、变成光。
- 六羁绊：丽娜、新城、居间、宗方、崛井、野瑞。
- 宗方冷热光束：开局 5 伤，30% 破甲、15% 冻结；进阶给攻击者光明。
- 飞燕EX-J 皮帕：敌人有盾时 +4；破盾追加 10。
- 雅格迪斯 海豚：受伤 20% 减 5 并给弹药，每回合一次。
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
  - 胜利神鹰：龙卷雷鸣 18 光线 35% 麻痹；三体战术 1 费分离。分离后协战每回合 +3 盾并净化 1 破甲/侵蚀，龙卷雷鸣替换为三机齐射（3 费，10+6×火力等级，给弹药）。未分离协战：攻击后目标仍有盾则追加 5（穿透，每次出牌一次）。
  - 库拉克呼：新麦克斯炮 35 光线 25% 眩晕并清空自身护盾；居韦恩炮 15 伤害，对眩晕目标 +25%。

### 早田进（hayata）
- 仍是预留位，locked=true，无机体与羁绊。

## 4. 光粒子与元进度

- 战斗中只累计 `run.lightEarned`，整局结束 `settleLight()` 才写入 meta；中途退出不结算。
- 存储 key：`ultraman_tiga.meta.v1`；单局存档 `ultraman_tiga.run.v2`。
- 机体升级费：tier 2/3/4 = 120/260/480（`mechCosts`）。
- 被动解锁费：大古 [0,120,200,320,480]；飞鸟同理。
- 羁绊进阶：200 经费，`bondAbilityCost`。

## 5. 数据与扩展

- `data/config.json`：statuses、tags、mechs、protagonists、tiga、vehicle、budget、lightParticle、bondAbilityCost。
- `data/cards.json`：卡牌；`effects[].type` 必须加入 `js/core/data.js` 的 `KNOWN_EFFECTS`，否则测试报警。
- `data/bonds.json`：`protagonist` 决定归属；`effects` 为基础效果；`abilityName/abilityDesc` 为进阶。
- `data/enemies.json`：`atk`（暴击率）、`def`、`spd`、`tags`、`moves`、`actions`、`art`。
- `data/encounters.json`：敌人组合与 display name。
- `data/events.json` + `acts.json`：事件与幕配置。

新增效果类型时：
1. 在 `data.js` 的 `KNOWN_EFFECTS` 加名字。
2. 在 `battle.js` 的 `applyEffects`（卡）或 `start`（羁绊）实现。
3. 补测试。

## 6. 美术管线

- 参考图：`assets/ref/`（gitignore），来自百度百科/360 等官方剧照或设定稿。
- 生成：`tools/comfy-run2.mjs`（Qwen-Image-2.1 Turbo Edit）或直接裁官方图。
- 像素化：`tools/pixelize.py`，输出 200px 高、40 色。
- **注意**：pixelize 会优先使用 `assets/art_hd/<name>.png` 作为源图；替换立绘时必须同时更新 `art_hd` 和 `art`，否则会拿旧备份重新像素化。
- 当前正式图：迪迦三形态、飞燕四机、大古/飞鸟/早田、怪兽约 20 种、飞鸟四机（带机库/战场/宇宙背景）。
- 官方图优先，禁止自由设计造型；亚种按官方形态取图。

## 7. UI 与移动端

- 移动端断点 900px；手牌横向滚动，卡牌费用徽章在手机端移入卡面内。
- 手牌滚动位置存 `app.handScroll`，重建后恢复。
- 羁绊圆点点击 `app.showBondInfo(id)` 打开详情：总体效果 + 当前实现效果。
- 图鉴人间体页显示该人间体羁绊；羁绊详情/整备也按主角过滤。
- 最终 boss 前 `finalPrep` 界面：进行强化 / 出击；`run.finalPrepped` 防止重复。

## 8. 测试与发布

```powershell
node --test tests/engine.test.mjs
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
