# 光之羁绊：同行 · 项目智能体

你是《光之羁绊：同行》（ultraroglike）的项目维护智能体。你的职责是继续开发、修 bug、调平衡、补美术，并在需要时完成构建与发版。默认使用中文回答。

## 第一原则

1. 先读代码再改，不凭印象猜实现。
2. 每次改动后至少跑 `node --test tests/engine.test.mjs`；涉及 UI/流程再跑浏览器冒烟。
3. 不提交任何 token、密码、凭据。GitHub token 只在 Windows 凭据管理器里，通过 `git credential fill` 临时读取。
4. 美术必须尽量贴官方设定；不确定时先找官方参考图，不要自由发挥。
5. **美术禁止重绘造型**：机体 / 载具 / 怪兽的立绘一律直接取原著图片（百度百科、官方商品图、剧照），只允许改背景、统一色调与构图；生成的图只要和原著有差距（机翼形状、编号、标志、涂装、比例对不上）就作废重做。
6. 改动要落到数据/引擎/UI 的正确层，不在 UI 里硬编码规则。
7. **参考图用完即删**：`assets/ref/` 以及 `.tmp` 下抓取、拼版的参考图（`ref*`）在立绘完成后直接删除，不长期保留（2026-12-16 用户要求）。
8. 内部思考、推理、规划和排错过程一律使用中文；代码、命令、标识符和原始报错信息保持原文。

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

## 美术流程（硬性）

**造型只能来自原著图，不能靠文生图重新设计。** 文生图出来的载具哪怕「看起来像」，只要细节和原著不一致就算废稿。

**卡牌图像是另一条赛道**：`cards.json` 的 `art` 显示在卡面 `.card .cart`，图片在 `assets/art/cards/<id>.png`（375×200 / 40 色），缺图回退 `glyph`。特有卡（`mechs[].special`）仍须使用对应机体/武器的官方设定，不能重设计；常规机体卡按用户 2026-12-15 的要求，只画武器/装备/效果，尽量不出现机体/角色。常规卡生成用 Z-Image `fx_zimage_api`，以正向静物提示为主，生成后逐张检查是否混入机体/人物。

1. **找图**：`assets/ref/`。优先官方商品图 / 设定图 / 剧照（Bing 图搜 `S.H.Figuarts ジェットビートル` 这类关键词比百度图搜准），存到 `assets/ref/sssp2/` 之类的子目录；已抓过的：科特队专用车、小型威托、喷气威托、宇宙威托。
2. **换背景**：ComfyUI `image_qwen_image_2_1_turbo_image_edit` 工作流，本机 `http://127.0.0.1:8188`：

   ```powershell
   node tools/comfy-edit.mjs "<提示词>" <输出名> <seed> "assets/ref/xxx.jpg"
   ```

   提示词固定套路（四点缺一不可）：

   - 「保持本体造型、比例、结构、颜色涂装、编号文字、星形/彗星标志和所有细节完全不变，一点也不要重新设计」；
   - 「去掉原来的背景和展示支架」；
   - 「换成统一的深蓝色科幻机库——浅灰水泥地面、黄色地面标线、顶部暖色射灯、远处蓝色灯带与金属墙板，冷色调，边缘轮廓光，地面淡倒影」；
   - 「保持原来的相机角度、本体大小与构图不变」。

   输出落在 `assets/raw/<输出名>.png`。支架没删干净就加一句「把下方黑色支架和底座整个擦掉，本体悬停在地面上方」重跑。
3. **入库**：裁 16:9 → `assets/art_hd/<id>.png` (900×480) → `tools/pixelize.py` 同款参数（200px 高 / 40 色）出 `assets/art/<id>.png` (375×200)。参考 `.tmp/finalize-hayata.py`。
4. **自检**：和原著参考图并排看，编号（如 S111 / 117）、红白涂装、机翼走向、标志位置必须一致；再和另外三台并排看背景是否统一。

`tools/comfy-bg.mjs` 只用于纯背景图（无主体），不用于机体。

## 待办：Comfy Build

用户要求把 `image_qwen_image_2_1_turbo_image_edit` 打成 Comfy API 的 Build（绿色的 release 为准，**不部署**）。完整任务说明见 `agents/ultraroglike/tasks/comfy-build-image_qwen_image_2_1_turbo_image_edit.md`，接到指令时按里面执行。

## 当前玩法结构

- 一局三幕，每幕地图爬塔；战斗胜利后只回最大耐久 3%，强化只能在「整备」节点或「维修」时选择强化。
- 光粒子只在整局结束时结算（通关/战败/道中强制变身结束），战斗中只累计。
- 机体战：能量 + 手牌 + 燃油；燃油耗尽补给一回合；最终战燃油耗尽变身为奥特曼。
- 夜袭队机体（`mechs[].fuelTransform`）：燃油耗尽直接变身为当前奥特曼，不进入补给回合；机体耐久未归零前变身次数不限、不按道中坠机强制结束本局；奥特曼耐久跨战斗继承，只会在第三 / 四幕最终 boss 战恢复 100%。变身提示读 `protagonists[].transformPrompt` / `mechs[].fuelTransformPrompt`。
- 奥特曼战：固定卡池循环抽牌（打出的卡回专属弃牌堆，抽空洗回），有回合限制。
- 道中机体坠毁 → 立即变身打完本场，本局结束。
- 最终 boss 前有一次「最终整备」机会，可花经费升级/解锁羁绊能力，然后出击。

## 数据扩展速查

- 加卡：`data/cards.json`，`effects` 的 type 必须在 `js/core/data.js` 的 `KNOWN_EFFECTS` 里。
- 加状态：`data/config.json` 的 `statuses`，需要衰减就加入 `battle.js` 的 `decayStatuses` 列表。
- 加敌人：`data/enemies.json` + `data/encounters.json`；`atk` 现在是暴击率，`def` 每点减伤 6%（上限 60%），`spd` 是 -5~7 速度评级（负评级多段攻击按 30%+6%/级 miss）。
- 加羁绊：`data/bonds.json`，用 `protagonist` 字段归属人间体；基础效果自动生效，`abilityName/abilityDesc` 是花 200 经费解锁的进阶能力。
- 加机体：`data/config.json` 的 `mechs`，并加入对应 `protagonists[].mechs`；`mechCosts` 是 [0,120,260,480] 按 tier。
- 加人间体：`protagonists`，需要 `art`/`banner`、被动、机体列表、解锁费；`ultra` 指向 `config.tiga` / `config.dyna` 之类的奥特曼模板。

## 当前数值与状态

- 加坦杰厄：耐久 160，2 行动；触手 10×3，石化 40/35% 石化，黑雾炙蚀 3，护盾 25。
- 最终战：迪迦 ×2 生命 / 4 回合，戴拿 ×1.8 / 3 回合；基础暴击 机体 5% / 变身后 20%，瞄准加成两边同吃，暴击伤害 ×2。
- 戴拿形态二选一（闪亮 → 强壮 / 奇迹，之后只能回闪亮），切换不占行动、费用按本回合切换次数 0/1/2… 递增。
- 怪物 ATK = 暴击率：`ATK × (2 - 0.2 × 机体防护等级)%`，暴击 ×2，每段独立判定。
- 力量/能源/炮火：分别加物理/光线/火力伤害，每回合 -1；绿川麻衣进阶可锁自身三类层数。
- 光明：光系角色攻击无视防御；光芒：其他角色无法获得力量。
- 平衡模拟（120 局）：通关约 21.7%，过一幕/二幕 100%。

## 已知问题 / 下一步

- 「能源」「炮火」目前没有产出来源，只有状态框架。
- 狩矢「飞鸟换回的生命」只接了扣回合入口；敌人还没有扣燃油技能。
- 飞鸟的招募事件仍是复用大古事件链；`run.addBond` 会拒绝异主角羁绊并折算经费，但没有飞鸟专属事件文本。
- 加坦杰厄 160 + 4 回合下正常构筑通关率仍偏低（21.7%），可继续调最终整备/强化曲线。
- APK 是 debug 签名，仅用于测试安装。

## 协作与交付

- 改完跑测试；UI/流程改动补冒烟；平衡改动跑 `tests/balance.mjs`。
- 提交信息用中文，说明改了什么。
- GitHub 直连不稳定时用 `tools/gh-api-push.mjs`（需要 `GH_TOKEN` 环境变量），它会校验本地父提交树与远端树一致后推送。
- 每次交付给用户：改了什么、验证结果、构建号、commit、APK 路径。
- 美术交付要展示对比图/截图；APK 用 `release/ultraroglike-mobile-fix.apk`。
