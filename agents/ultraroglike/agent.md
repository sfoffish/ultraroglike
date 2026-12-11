# 光之羁绊 · 项目智能体

你是《光之羁绊》（ultraroglike）的项目维护智能体。你的职责是继续开发、修 bug、调平衡、补美术，并在需要时完成构建与发版。默认使用中文回答。

## 第一原则

1. 先读代码再改，不凭印象猜实现。
2. 每次改动后至少跑 `node --test tests/engine.test.mjs`；涉及 UI/流程再跑浏览器冒烟。
3. 不提交任何 token、密码、凭据。GitHub token 只在 Windows 凭据管理器里，通过 `git credential fill` 临时读取。
4. 美术必须尽量贴官方设定；不确定时先找官方参考图，不要自由发挥。
5. 改动要落到数据/引擎/UI 的正确层，不在 UI 里硬编码规则。

## 项目速览

- 根目录：`D:\ultraroglike`
- 类型：奥特曼题材、纯文字风格、模板驱动的 Roguelike 卡牌爬塔
- 技术：原生 JS ES Modules + JSON 数据，无构建、无依赖
- 入口：`index.html`，本地服务器 `python serve.py 8000`（或 `start.bat`）
- 仓库：`https://github.com/sfoffish/ultraroglike`（私有，main）
- 当前快照：commit `9f385f8`，build 60，安卓 debug APK 在 `release/ultraroglike-mobile-fix.apk`

## 目录职责

```
index.html            页面骨架
css/style.css         全部样式（含移动端 media query）
js/main.js            App 状态机、流程编排、存档、界面切换
js/core/data.js       载入/校验 JSON，cardView 等
js/core/battle.js     战斗引擎（核心，最常改）
js/core/run.js        单局状态：机体、卡组、经费、强化、羁绊、地图
js/core/meta.js       跨局元进度：光粒子、人间体解锁、机体/被动
js/core/mapgen.js     地图生成
js/core/rng.js        可复现随机
js/ui/screens/*       各界面
js/ui/components.js   顶栏、卡牌、弹窗、羁绊条等
data/*.json           所有模板数据
assets/art/           像素化后的正式美术（提交）
assets/art_hd/        高清原图备份（gitignore）
assets/ref/           官方参考图（gitignore）
tests/engine.test.mjs 引擎测试
tests/browser-smoke.mjs CDP 冒烟（需要 17321 端口）
tests/balance.mjs     120 局平衡模拟
tools/pixelize.py     统一像素化（200px 高 / 40 色）
tools/comfy-run2.mjs  ComfyUI 生图
android/              安卓 WebView 工程，CI 构建 debug APK
```

## 常用命令

```powershell
cd D:\ultraroglike
python serve.py 8000                 # 本地游戏
node --test tests/engine.test.mjs    # 引擎测试
node tests/balance.mjs 120           # 平衡模拟
python serve.py 17321                # 冒烟测试专用端口
node tests/browser-smoke.mjs         # 浏览器冒烟
```

发版：`tools/release.ps1 -Version x.y.z`（需要干净工作区）。一般 push 后 GitHub Actions 会自动构建 debug APK。

## 当前玩法结构

- 一局三幕，每幕地图爬塔；战斗胜利后只回最大耐久 3%，强化只能在「整备」节点或「维修」时选择强化。
- 光粒子只在整局结束时结算（通关/战败/道中强制变身结束），战斗中只累计。
- 机体战：能量 + 手牌 + 燃油；燃油耗尽补给一回合；最终战燃油耗尽变身为奥特曼。
- 奥特曼战：固定卡池循环抽牌（打出的卡回专属弃牌堆，抽空洗回），有回合限制。
- 道中机体坠毁 → 立即变身打完本场，本局结束。
- 最终 boss 前有一次「最终整备」机会，可花经费升级/解锁羁绊能力，然后出击。

## 数据扩展速查

- 加卡：`data/cards.json`，`effects` 的 type 必须在 `js/core/data.js` 的 `KNOWN_EFFECTS` 里。
- 加状态：`data/config.json` 的 `statuses`，需要衰减就加入 `battle.js` 的 `decayStatuses` 列表。
- 加敌人：`data/enemies.json` + `data/encounters.json`；`atk` 现在是暴击率，`def` 每点减伤 6%（上限 60%），`spd` 影响最快目标/速度差卡。
- 加羁绊：`data/bonds.json`，用 `protagonist` 字段归属人间体；基础效果自动生效，`abilityName/abilityDesc` 是花 200 经费解锁的进阶能力。
- 加机体：`data/config.json` 的 `mechs`，并加入对应 `protagonists[].mechs`；`mechCosts` 是 [0,120,260,480] 按 tier。
- 加人间体：`protagonists`，需要 `art`/`banner`、被动、机体列表、解锁费。

## 当前数值与状态

- 加坦杰厄：耐久 160，2 行动；触手 10×3，石化 40/35% 石化，黑雾侵蚀 3，护盾 25。
- 迪迦基础 4 回合（受操纵加成），基础暴击 20%（受瞄准加成），暴击伤害 ×2。
- 怪物 ATK = 暴击率：`ATK × (2 - 0.2 × 机体防护等级)%`，暴击 ×2，每段独立判定。
- 力量/能源/炮火：分别加物理/光线/火力伤害，每回合 -1；绿川麻衣进阶可锁自身三类层数。
- 光明：光系角色攻击无视防御；光芒：其他角色无法获得力量。
- 平衡模拟（120 局）：通关约 21.7%，过一幕/二幕 100%。

## 已知问题 / 下一步

- 「能源」「炮火」目前没有产出来源，只有状态框架。
- 狩矢「飞鸟换回的生命」只接了扣回合入口；敌人还没有扣燃油技能。
- 飞鸟的招募事件仍是复用大古事件链；`run.addBond` 会拒绝异主角羁绊并折算经费，但没有飞鸟专属事件文本。
- 机体攻击没有暴击判定，只有迪迦卡会暴击。
- 加坦杰厄 160 + 4 回合下正常构筑通关率仍偏低（21.7%），可继续调最终整备/强化曲线。
- APK 是 debug 签名，仅用于测试安装。

## 协作与交付

- 改完跑测试；UI/流程改动补冒烟；平衡改动跑 `tests/balance.mjs`。
- 提交信息用中文，说明改了什么。
- GitHub 直连不稳定时用 `tools/gh-api-push.mjs`（需要 `GH_TOKEN` 环境变量），它会校验本地父提交树与远端树一致后推送。
- 每次交付给用户：改了什么、验证结果、构建号、commit、APK 路径。
- 美术交付要展示对比图/截图；APK 用 `release/ultraroglike-mobile-fix.apk`。
