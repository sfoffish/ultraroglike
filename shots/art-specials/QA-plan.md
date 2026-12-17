# 全机体特有卡卡图 · 最终验收与抽检方案（QA）

> 适用任务：用户要求“美术这边对所有机体的特有卡进行制作，注意形象百分百贴合原著”。lead 计划见 `agents/ultraroglike/tasks/mech-special-cards-art.md`。
> 当前阶段（ART-Q0）仅为准备/基线审计，不代表 64 张新图已验收。

## 1. 范围与基线

- 清单：`config.mechs[].special` ∪ `loadouts[*].special` ∪ `variants[].id`（唯一化）。
- 基线：**75 张唯一卡**；已有 11（9 特有 + 2 形态）不重做；本轮待制作 **64 张**（第一波 24 + 第二波 40）。
- 既有 11 张的基线规格/哈希保存在 `shots/art-specials/baseline-manifest.json`；最终验收必须核对未被覆盖/改坏。
- 最终验收门槛：全部 75 张有合法 PNG（`assets/art/cards/<id>.png`）；`cards.json.art` 全部指向存在文件；全部 75 张均有官方来源记录（`SOURCES.md`）；新制作 64 张有 `compare_<id>.png` 自检对比；无 blocked 未决；既有 11 张哈希不变；数据校验/引擎测试通过；临时参考/中间稿清理。

## 2. 自动化门禁（覆盖 100%，不抽样）

### 2.1 静态审计脚本

脚本：`tests/mech-special-art-check.py`（bundled Python + Pillow；只读）。

基线/阶段复核：
```powershell
& $py tests/mech-special-art-check.py
```
- 核对 75 张清单与 11/64 分类、卡牌引用；对**所有已接线/已有 art 的卡**核对文件存在、PNG 可解码、375×200、RGB、无透明通道、精确 40 色、非空白、非损坏；列出 pending/blocked 与来源覆盖。
- 阶段复核时，新 `PENDING` 不直接算失败，但任何已开展批次若出现 invalid/broken 即回派；**不得把基线模式 PASS 当作最终验收通过**。

最终门禁（全部完成 + content 接线后）：
```powershell
& $py tests/mech-special-art-check.py --final --baseline-manifest shots/art-specials/baseline-manifest.json
```
- 75/75 必须为 `existing`（合法 art + 文件 + 规格）；75/75 均被至少一份 `card_art_samples/**/SOURCES.md` 以卡 ID 覆盖；
- 新制作 64 张必须各有 `compare_<id>.png`；
- 既有 11 张文件 SHA-256 与 `baseline-manifest.json` 全部一致；
- 任何 pending / broken / invalid / 未接线 / 无来源 / 既有图被改，退出码非 0（不通过）。

### 2.2 数据与回归

- `node -e`/临时只读检查：`data/config.json`、`data/cards.json` 可解析，`buildDatabase` 无警告；`cards.json` 中所有 75 张 art 路径正确、无意外改其他卡字段（除 art 接线）；`mechs[].special`/`loadouts`/`variants` 清单仍为 75（若数据变动须先回报）。
- `node --test tests/engine.test.mjs`（以及 lead 要求的 `npm test` 等价命令）；本工作只应改图片与 `cards.json` 的 `art` 字段（及自检材料），不应改变玩法数值/行为。
- 可选 UI 抽检：打开图鉴/强化页确认新卡图 `card_art_samples` 接线后的 `<img>` 正常加载、不裂图；非卡图批次的核心门禁仍是上面的文件/来源/人工审图。

### 2.3 文件/清理

- 每个美术批次完成后检查其自有前缀目录是否清理：`assets/ref/cardart-<batch>/`、`assets/raw/cardart-<batch>/` 不残留本次参考图与中间稿（保留 `card_art_samples/<batch>/SOURCES.md`、`compare_<id>.png`、`batch_contact_sheet.png`）；不得误删其他历史文件。
- 工具仅允许各批次 `tools/cardart-<batch>.*` 作为生成记录；不得改动既有 `tools/chester-*` 或他人工具。
- 本轮不得提交/构建/发布。

## 3. 人工抽检方案（官方形象贴合度）

自动化只能证明“文件/规格/来源文件存在”；“百分百贴合原著”必须用官方参考与成品并排人工核对。按 lead 的两波、每波三个批次线路抽检：

| 波次/批次线路 | 批次目录 | 新卡数 | 最低人工抽检 | 覆盖要求 |
|---|---|---:|---:|---|
| 第一波 A · GUTS 线 | `card_art_samples/guts/` | 8 | ≥4 张 | 至少覆盖 4 个不同持有者；飞燕二号/飞燕EX-J/雅格迪斯/斯佩里奥/胜利神鹰/库拉克呼均不得混用 |
| 第一波 B · 奥特飞鹰线 | `card_art_samples/hawk/` | 8 | ≥4 张 | 必须含 `hawk_alpha_beam`、`hawk_beta_cannon`、`hawk_gamma_rocket` 中至少 2 张 + 一号改/二号/三号（或三号改）至少 2 个不同机体；不得把 α/β/γ 或一号/一号改/二号/三号/三号改混用 |
| 第一波 C · XIO + 科特队线 | `card_art_samples/xio-sssp/` | 8 | ≥4 张 | XIO 四机至少覆盖 3 个持有者、科特队线至少覆盖 2 张（如 `sssp_private_car`、`mars133_hoist`/`spark8_cover` 等） |
| 第二波 A · UGM 线 | `card_art_samples/ugm/` | 13 | ≥5 张 | 太空七号 / 空中战车 / 银色雄鹰各形态 / 宇宙妈咪号至少覆盖 3 类持有者/形态族；银色雄鹰分离/合体/诱饵/联合中至少 2 张 |
| 第二波 B · MAC + XIG 线 | `card_art_samples/mac-xig/` | 14 | ≥5 张 | MAC 侧至少 2 张（覆盖 F-106/麦基二号或合体/分离）；XIG 侧至少 3 张且覆盖至少 3 个不同机体持有者（`xig_space_laser`/`xig_light`/`entasia_cannon`/`auto_pilot`/`marin_burst`） |
| 第二波 C · MAT + TAC + ZAT 线 | `card_art_samples/mat-tac-zat/` | 13 | ≥5 张 | MAT、TAC、ZAT 每系列至少 1 张，且至少覆盖 4 个不同持有者；不得跨系列混用 |

- 抽检总数下限：24 张（约新图 64 张的 38%）；另加**所有 blocked 卡、所有来源存疑卡、所有 compare 缺失/来源只有一个且无法确认的卡必须 100% 人工检查**。
- 抽检取样优先：每批先选结构最复杂/最容易错形的卡（多机合体、分离形态、武器可辨识度低的卡）与普通卡混合；其余在批内按固定种子（如 `ART-Q` 抽样）或按卡的发布顺序均匀取；具体抽样 ID 在每波验收记录中写明，可追溯。
- 如某张抽检失败，回派 art 修正并扩大该批/该机体系列抽检；若官方参考只能确认到“相似”而无法确认具体形态/武器，必须按 blocked 处理，不允许“看着像”通过。

### 逐张人工检查点（每个抽检样本）

1. **官方来源可追溯**：`SOURCES.md` 中有该卡对应的 URL + 官方图注/文件名 + 原始参考图与卡的映射；优先 Bandai/Plex/圆谷官方商品、官方设定、官方剧照/宣传图。Wikipedia/第三方仅作交叉核对，不可替代官方主参考；不得用同人重绘/AI 重画机体。
2. **本体与参考一致**：并排查看官方参考与成品 2×/1:1；核对轮廓、比例、机体/载具型号、炮管/机翼/零件走向、涂装/编号/标志不缺失、不新增、不变形；不得重绘/补全不存在的结构。
3. **形态/机体不串**：α/β/γ 与一号/一号改/二号/三号/三号改、MAC 二号各形态、银色雄鹰各形态、XIO 四机、科特队四机等严格按 ID 对应；不得把 A 机体/武器画成 B。
4. **无禁用内容**：无驾驶员/人间体/奥特曼/其他人物（除非卡面明确要求，本轮特有卡均为机体/武装主体）；无文字、卡名、费用、水印、媒体角标、边框；官方参考上的版权角标不得进入成品；无无关杂物/其他机体/人物。
5. **画面可读**：58px 高度下主体和主要武装可辨认；深色科幻背景/光束/弹道/能量/护盾/火花等演出不得遮盖或篡改主体。
6. **规格与接线**：375×200、RGB、PNG、精确 40 色、非空白/无透明/无损坏；`cards.json.art` 正确接线（由静态脚本全量核对，抽检时再确认无裂图/glitch）。
7. **自检材料**：`compare_<id>.png` 含官方参考 + 成品并排（2× 最近邻与 1:1，可含 58px 预览）；`batch_contact_sheet.png` 存在；`SOURCES.md` 的“未确认点/blocked”与 lead 汇总一致。

## 4. 分批介入时点

1. **第一波完成后（lead 通知）**：只对该波 24 张做阶段复核：
   - 运行基线脚本（不因第二波缺失判失败），核对新增已接线卡的规格/来源/对比表；确认 11 张基线哈希未变、尚无新图片覆盖已有 11 张；清理各自 `cardart-*` 批目录；
   - 按上表抽检第一波 3 个批次（每批 ≥4 张）并记录抽样 ID/结论；发现官方来源不足或形态错误只回报 lead/art，不自行改图。
2. **第二波/全部制作完成且 content 统一接线后**：运行 `--final --baseline-manifest` 全量门禁 + 第二波人工抽检 + 必要时对第一波抽检补抽；核对 75 全部通过、blocked 清零或 lead 明确接受。
3. **最终交付前**：复跑数据/引擎回归、核对 git 变更范围（只应有 `assets/art/cards/**` 新图、`cards.json.art`、自检材料及约定工具；不相关的外部 WIP 不得回滚）、汇总 75 张清单与来源/证据链接。旧 5 张来源缺口须在最终汇总明确说明是否补齐/由谁确认。

## 5. 判定与回派口径

- **通过**：自动化 final 退出 0；75/75 合法且接线；11 张既有基线哈希未变；75/75 `SOURCES.md` 可追溯；新 64 张 compare 齐全；人工抽检无“形象不贴原著”问题；无 blocked；批次临时目录清理完成。
- **失败（回派 art）**：规格不符、文件/接线缺失、来源记录缺失/非官方、机体/形态错配、重绘/新增结构、人物/文字/水印、参考或中间稿残留、既有 11 张被改动；由 lead 安排 art 重做/补记录后复验。
- **blocked（回报 lead/content）**：找不到可确认的官方参考；不得用自由设计/AI 重画代替，最终汇总必须逐卡列出 blocked，不把未完成项算作通过。
- QA 只读审计与留证，不直接修改产品/数据/美术资产；任何修复均由对应负责人处理。
