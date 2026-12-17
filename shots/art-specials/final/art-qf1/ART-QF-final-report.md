# ART-QF · 全机体特有卡卡图最终验收报告（QA）

- 任务：ART-QF（用户要求“所有机体的特有卡制作卡图、形象百分百贴合原著”）
- 角色：qa（独立验收；未改产品/数据/UI/引擎/美术现有测试；仅更新自有审计脚本/manifest/证据）
- 时间：2026-12-17
- 证据目录：`shots/art-specials/final/`

## 0. 最终结论

**美术部分通过、未全量完成：68/75 张完成（57 张新图 + 11 张既有），7 张 blocked。**

- 68 张完成卡：规格全部合法、`cards.json.art` 全部接线、`SOURCES.md` 与 `compare_<id>.png` 全部覆盖；既有 11 张 = 3 张按 lead 授权替换（旧图备份 hash = 原基线）+ 8 张原图 hash 未变。
- 7 张 blocked：**均无 `art` 字段、无卡图文件、无 compare**，未造图/未接线；blocked 清单与解 block 官方材料见 `blocked-7.md`。
- 最终门禁 `tests/mech-special-art-check.py --final --baseline-manifest ...` **exit 1**，失败**仅**来自 7 张 expected blocked：`nonblocked_failures=0`、`blocked_anomalies=0`、`complete=false`、`all_nonblocked_ok=true`。**不宣称 75/75 全量通过。**

## 1. 验收标准逐项结果

| 项目 | 结果 |
|---|---|
| 全清单覆盖 | 75 = `mechs[].special` ∪ `loadouts[*].special` ∪ `variants[].id` 唯一化；与 ART-Q0 基线清单一致 |
| 完成数 | **68/75**（57 新 + 11 既有）；**7 blocked**（UGM 3、MAC 3、XIG 1） |
| 68 张 PNG 规格 | 68/68 存在、PNG 可解码、375×200、RGB、无透明、精确 40 色、非空白、非损坏 |
| `cards.json.art` | 68/68 为 `assets/art/cards/<id>.png` 且文件存在；全仓 `art` 字段 **121**、`assets/art/cards` PNG **121**、路径全部有效、无重复/外部路径 |
| 来源/自检材料 | 8 份 `SOURCES.md`（chester、guts、hawk、legacy-guts、ugm、mac-xig、mat-tac-zat、xio-sssp）覆盖 **68/68**；`compare_<id>.png` **68/68**；各批 `batch_contact_sheet.png` 均在（UGM 另有 `unblocked_contact_sheet.png`；hawk 重做卡有独立 compare，旧总览保留 8 张） |
| blocked 状态 | 7/7 无 `art`、无卡图文件、无 compare；仅在 SOURCES 中记录 blocked 原因；无 `blocked_anomalies` |
| 既有 11 基线 | 8 张 hash 未变；3 张授权替换新 hash 与更新后 manifest 一致，旧图备份 hash = 替换前基线；`BASELINE_MANIFEST mismatches=[]` |
| `--final` 门禁 | exit 1（预期）；`existing=68`、`pending=0`、`expected_blocked=7`、`nonblocked_failures=0`、`blocked_anomalies=0`、`complete=false` |
| 数据/其他字段 | `cards.json` 卡牌 247、art 121；相对 CHESTER 基线除 57 个 art 外仅 6 个既有 BAL-Q1 数值字段差异，机体仅 `jet_vtol.assist`（BAL2-Q）；无其他本轮新增字段改动；外部 WIP 未回滚；详见 §4 |
| 临时清理 | 两轮 `assets/ref/cardart-*`、`assets/raw/cardart-*` 均不存在；`.tmp` 仅有 2026-12-13 旧目录；`tools/__pycache__` 空；历史 `assets/raw/hawk*_hangar*` 等旧文件未动 |
| 回归 | engine **407/407**、engine+update+scenario **437/437**、backup **15/15**、daily **8/8**、chester-data-check **299/299**、浏览器冒烟 exit 0 无运行时报错 |
| 浏览器 17321 | 已跑 `tests/browser-smoke.mjs`（临时 `serve.py 17321`）：`✔ 无运行时报错`、`✔ 冒烟测试通过`；结束已恢复 tracked `shots/smoke`，17321/9333 无监听、无本批 Chrome 残留 |

## 2. 授权替换与基线核对

`shots/art-specials/baseline-manifest.json` 已按 lead 授权更新 3 张新 hash；替换前 manifest 完整保存在 `baseline-manifest-pre-qf.json`；校验记录 `baseline-replacement-check.json`。

| 卡 ID | 旧基线 hash（sha256 前 12） | 当前新图 hash（前 12） | 旧图备份 | 备份 hash = 旧基线 |
|---|---|---|---|---|
| `hawk_air_combine` | `5de21fa8d81d` | `1a81137cf3a1` | `card_art_samples/hawk/legacy_hawk_air_combine.png` | 是 |
| `tornado` | `ebb31ff13069` | `a9fe6b7ff891` | `card_art_samples/legacy-guts/legacy_tornado.png` | 是 |
| `tornado_three` | `cbc1cdc2e985` | `5cb64fdf95eb` | `card_art_samples/legacy-guts/legacy_tornado_three.png` | 是 |

其余 8 张既有卡 hash 未变：`abylock_missile`、`delac_cannon`、`full_salvo`、`hyper_strike_vanisher`、`mega_cannon_vanisher`、`strike_vanisher`、`ultimate_vanisher_charge`、`ultimate_vanisher_shot`。
旧图备份仅用于回滚/审计，未接线；当前 `tornado`/`tornado_three`/`hawk_air_combine` 的 `art` 指向新图。

## 3. 68/75 全量清单与批次

完整逐卡表见 `full-inventory.md` / `full-inventory.json`（含 75 行、规格、art/compare/SOURCES、哈希、持有者）。按批汇总：

| 批次 | 完成 | blocked | 说明 |
|---|---:|---:|---|
| GUTS 第一波（新） | 8 | 0 | `guts/` 8 新图 |
| Hawk 第一波（新） | 8 | 0 | `hawk/` 8 新图 |
| XIO+SSSP 第一波（新） | 8 | 0 | `xio-sssp/` 8 新图 |
| UGM 第二波 | 10 | 3 | `ugm_r1_missile`、`ugm_laser_gun`、`ugm_flame_gun` blocked |
| MAC+XIG 第二波 | 10 | 4 | `missile_cluster`、`mac2_separate`、`mac2_wide_strike`、`xig_space_laser` blocked |
| MAT+TAC+ZAT 第二波 | 13 | 0 | `mat-tac-zat/` 13 新图 |
| legacy-guts（既有 4） | 4 | 0 | `delac_cannon`、`full_salvo` 保持旧图补来源；`tornado`、`tornado_three` 授权替换 |
| Chester（既有 6） | 6 | 0 | `abylock_missile`、`strike_vanisher`、`mega_cannon_vanisher`、`ultimate_vanisher_charge`、`ultimate_vanisher_shot`、`hyper_strike_vanisher` |
| Hawk 既有（授权重做） | 1 | 0 | `hawk_air_combine` 官方合体本体重做 |
| **合计** | **68** | **7** | **57 新 + 11 既有** |

7 张 blocked 的解 block 所需官方材料逐卡见 `blocked-7.md`（含 UGM P54 Space 7 / P88 Riser Gun / R-1 官方图、F-106 官方图、Mac2 官方 α/β 分离图、Phoenix / G.U.A.R.D. 对空间激光官方图）。

## 4. 数据与接线核对

- `data/cards.json`：卡牌 247；`art` 字段 **121**（64 旧 + 57 新）；`assets/art/cards` PNG **121**；121 个 art 路径全部存在、无重复、无外部路径；7 张 blocked 的 `art` 均为空且无文件。
- 其他字段：以仓库唯一可用历史快照 **CHESTER 基线 7516432** 对比，`cards.json` 的全部 63 个字段差异 = **57 个新 art 字段** + **6 个非 art 字段**（`strong_beam.text/effects`、`twin_cannon.text/effects`、`detonator.cost`、`hurricane_fan.cost`，均属既有的 BAL-Q1 四张数值卡调整）；机体仅 `jet_vtol.assist` 一处差异（BAL2-Q 的 25%→5% 既有改动）。未发现本轮新增的 art 以外改动，外部 WIP 保留未回滚。详见 `data-integrity.json`。
- 说明：旧 `tests/chester-data-check.mjs` 是 QA 自有 CHESTER 审计脚本，原断言硬编码 `art=64` 并整包等于旧基线；首次运行出现 3 个过期期望（art 64、48 机体/241 卡旧基线）。已核对差异均为上述已知项，随后仅更新 **QA 自有审计脚本** 的过期期望（art 64→121；显式允许已知 BAL WIP 的 6 个字段 + `jet_vtol.assist`）；未改产品/数据/美术，也未改引擎/回归测试逻辑；更新后 **299/299 pass**。

## 5. 来源与贴合性复核（人工抽检）

### 5.1 授权替换 3 张（新 compare 与官方参考并排查看）

- `hawk_air_combine`：Bandai Hobby No.13 α号商品页「3機合体」官方商品图（官方文字 No.14 β号/No.15 γ号可合体）；新图本体为合体 Hawk 1（α 长胴体 + β 双三角前翼 UH-001-2 + γ 蓝主翼 UH-001-3 + T 尾），旧图为无官方机体的抽象能量环，替换理由与旧图备份均记录在 `hawk/SOURCES.md` §8 / `compare_hawk_air_combine.png`；新图无人物/水印，光效为程序合成。
- `tornado`：Bandai 2024 官方新闻稿商品图（GUTS Eagle 合体形态，atpress_2/3 等）作为机体本体；新图为三机合体并发射光束/雷弧，旧图（来源不可确认、与 `eagle.png` 重合）已备份；SOURCES §5.3 明确官方只确认必杀名与三机能量直列，**未给清晰光束造型，光束/雷弧为演出级**。
- `tornado_three`：Bandai 2024 官方 α号/β号/γ号单机商品图；新图为三架不同机体（红白/蓝白/黄白）分离齐射，旧图“三根同型炮管”已备份；SOURCES §5.4 说明旧图不贴合、新图三机分别取官方图；单机光束样式为演出级。

### 5.2 UGM 补漏 2 张来源口径

- `ugm_spark_ray`：官方第23话 Space 7 剧照（Fandom `File:Space 7.png`，2306×1138），机体本体来自官方剧照；SOURCES §9.2 明确 **“电光棒射线”没有官方同名武装条目**，青白电光/电弧/能量环为程序演出。按“官方 Space 7 本体 + 演出”口径通过；若要求卡名对应官方武装则仍应 blocked（需 lead 口径确认）。
- `amoeba_overflow`：官方高清アメーザ剧照（Fandom `File:Amoeza HD 032.png`，1030×1530）；SOURCES §9.2 明确 **“外溢阿米巴”是游戏内污染状态，无独立官方造型**，本卡用官方阿米巴怪兽 + 程序黏菌/污染波纹表达诅咒主题。按 lead 解 block 口径通过；若要求诅咒卡不得用怪兽剧照/要求独立官方形态，则应退回 blocked。
- 2 张均无人物/奥特曼/字幕/水印进入成品；来源 URL、图注、解除理由、未确认点已记录。

### 5.3 MAC/XIG 与 MAT/TAC/ZAT 已披露不足点复核

- 抽看 `self_destruct`、`photon_engine`、`xig_light`（以及 MAC/XIG 总览 10 张）：MAC 侧以 **1974 年タカトク官方授权合金玩具实物**（Mackie 1/3）与 **2020 Bandai ガシャポン官方目录图**（Mackie 2 合体俯视）为依据，非剧中剧照原件；XIG Adventure / Siren 7500 使用 omochagura 收藏资料站拍摄的 Bandai CV-10/CV-11 官方商品实物（非 Bandai 官网图）；`xig_light` 为整张官方商品实拍调色成金白背景。SOURCES §6 已把这些列为已知口径/风险；无同人/AI 重绘，机体本体匹配官方商品；若要“必须剧照/设定稿”，MAC 这些卡需重新评估来源等级。
- 抽看 `red_flash`、`aerial_flip`、`photon_beam`、`box_missile`（以及 MAT/TAC/ZAT 总览 13 张）：`red_flash` 为官方 F-4 剧照（低清/偏软）；`aerial_flip` 为 Super Swallow 机库近景（机翼/尾段出画，未展示全机）；`photon_beam` 为 Andromeda OP 自下仰视近景（尾部出画）；`box_missile` 弹体为简化发光几何块、`grapple` 钩锁/水绳等为简化演出；`TAC_Falcon` 仅俯视透明图已旋转 90°。以上均已在 `mat-tac-zat/SOURCES.md` §6 如实披露，未以重绘/新结构补全；按“官方像素本体 + 程序演出/已有图片限制”口径通过，属已知不足而非隐藏问题。
- 抽样成品均未见自带文字/水印/人物/明显串机体；SOURCES 中披露的参考图角标、SAMPLE 水印、展示架等均未进入成品。第一波 24 张在 ART-Q1 已抽检 17 张并复核；本轮全部 68 张通过全量自动化规格/来源/compare 校验。

### 5.4 人工抽检范围与能力限制

- 本轮 ART-QF 逐张并排查看了 **12 张** compare（3 张授权替换 + UGM 2 + MAC/XIG 3 + MAT/TAC/ZAT 4），并看了 `mac-xig`、`mat-tac-zat`、`legacy-guts`、`hawk` 4 张总览；加上 ART-Q1 已看的第一波 17 张 compare + 3 张总览，累计 **29/68** 张完成卡做过逐张并排人工复核。其余 39 张完成卡仅通过全量规格/来源/compare 文件自动校验与总览/批次材料核对，未逐张打开 compare 并排确认——这是最终验收的剩余人工覆盖限制，不声称 68 张全部形象已逐张人检。
- QA 只核对了本地 `SOURCES.md`、compare/contact 与文件 hash，**未联网逐条重新抓取官方 URL**；官方来源真实性基于 SOURCES 的 URL/图注记录与本地并排图的对应关系。来源等级限制（Fandom 透明渲染/剧照、2017/2024 商品模型、1974 玩具、SSSP 2017 商品等）见 §5.2/5.3 与各 SOURCES §6。

## 6. 回归与冒烟结果

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `node tests/chester-data-check.mjs` | 0 | **299/299 pass**（QA 自有审计脚本已更新过时期望；见 §4） |
| `node --test tests/engine.test.mjs` | 0 | **407 tests / 407 pass / 0 fail** |
| `node --test tests/engine.test.mjs tests/update.test.mjs tests/scenario.test.mjs` | 0 | **437 / 437 pass / 0 fail** |
| `node --test tests/backup.test.mjs` | 0 | **15 / 15 pass** |
| `node --test tests/daily.test.mjs` | 0 | **8 / 8 pass** |
| `python tests/mech-special-art-check.py --final --baseline-manifest shots/art-specials/baseline-manifest.json` | 1 | **仅 expected blocked 7**；`nonblocked_failures=0`、`blocked_anomalies=0`、`complete=false`；`existing=68`、`pending=0` |
| `python tests/mech-special-art-check.py --baseline-manifest ...` | 0 | `existing=68`、`expected_blocked=7`、`BASELINE_11_MATCH=yes`、`mismatches=[]` |
| 浏览器冒烟：临时 `serve.py 17321` + `node tests/browser-smoke.mjs` | 0 | `流程节点: event → rest → battle → battle → battle → battle`；`✔ 无运行时报错`、`✔ 冒烟测试通过`；结束后恢复 `shots/smoke`，17321/9333 无监听、无本批 Chrome 残留 |

说明：`tests/mech-special-art-check.py` 是 Python 脚本，本机系统 Python 无 Pillow，使用 bundled Python 运行；不是 `node`。其 `--final` 的 7 个失败均已按 `EXPECTED_BLOCKED` 归类，不与非 blocked 失败混算。

## 7. 风险与遗留（只报告，不改动）

1. **`delac_cannon` 卡名/武器归属既有问题**：当前 `delac_cannon`（卡名“德拉克炮”）旧图实际表现官方 **GUTS Wing 2 的デキサスビーム**（飞燕二号），而官方“デラック砲”属于 **Artdessei（雅格迪斯号）**。lead 已决定暂不改名、不换图、不换对象；卡名/文案是否修正需 lead 在最终上报用户时裁定。`legacy-guts/SOURCES.md` §5.1 有完整依据。
2. **`assets/art_hd/sperio.png` 旧立绘与官方 SGM-09 不符**：新 `spark_cannon` 已改用 SGM-09 官方商品实物照（第三方收藏资料页拍摄），旧 `sperio.png` 未改；属既有立绘资产问题，需另派处理。
3. **`yagdrasil` 命名差异**：项目 mech id / 中文“雅格迪斯号”对应官方 Artdessei（アートデッセイ号），既有 `art_hd/yagdrasil.png` 印字为 ARTDESSEI；`max_cannon` 等沿用该官方立绘，未调命名。
4. **Hawk 一号改/三号改无独立官方造型**：`hawk_missile` 沿用 Hawk 3 官方本体，`hawk_high_laser`/`hawk_separate` 适用于一号改并沿用 Hawk 1 官方本体；SOURCES §5.1 明示不宣称有独立官图；这是“100% 贴合”口径的既有缺口，需 lead/content 确认沿用项目口径或另行提供独立官方参考。
5. **UGM 解 block 2 张的演出/形态口径**：`ugm_spark_ray` 无官方同名“电光棒射线”武装，`amoeba_overflow` 无独立官方“外溢阿米巴”形态；当前按官方本体 + 程序演出/官方怪兽本体表现；若严格按卡名/独立形态口径，可退回 blocked 并列入 blocked 7→9。
6. **来源等级限制**：XIO 四机为 Fandom 官方 CG 透明渲染（非官方域名直链）；SSSP 为 2017 官方商品模型图；Hawk 为 2017 官方商品图；UGM 部分为 Fandom 官方剧照/HMA/Fujimi 官方商品图；MAC 为 1974 官方授权玩具/2020 Bandai 商品图；MAT/TAC/ZAT 含 Fandom 官方剧照/透明渲染及低清近景；`heavy_anesthetic`/`spark8_cover` 未画武器道具本体、`mars133_hoist` 的 `Mars_133.png` 上传来源未确认、`tornado`/`tornado_three`/`hawk_air_combine` 的光束均为演出级；`delac_cannon` 若改名需另行处理。详见各 SOURCES §6。
7. **旧 5 张来源缺口**：本轮已通过 `legacy-guts/` 与 `hawk/` 补 SOURCES/compare 记录（4 张保留/替换记录 + 1 张重做记录）；其中 3 张按 lead 授权重做，2 张保留旧图并补来源，已不再出现 SOURCES 覆盖缺口。
8. **构建产物 `dist/` 未重建**：当前 `dist/data/cards.json` 仍为 241 卡 / 58 art（源码 247 / 121），`dist` 未包含本轮新卡图/数据；不属本次美术验收改动范围（release 负责），发布前需重新构建，不能直接分发旧 `dist`。

## 8. Git/清理/文件边界

- QA 本轮**未修改任何产品代码、`data/**`、`js/**`、`assets/**` 美术或既有回归测试逻辑**。QA 改动/新增仅：
  - `tests/mech-special-art-check.py`（QA 自有审计脚本，已更新 expected blocked 分类与授权替换/旧图备份校验）+ `tests/chester-data-check.mjs`（QA 自有 CHESTER 审计脚本，仅更新过时期望/允许已知 WIP，见 §4）；
  - `shots/art-specials/baseline-manifest.json`（按 lead 指示更新 3 张授权替换 hash）；
  - `shots/art-specials/final/**` 本轮证据（含替换前 manifest 备份）。
- `shots/smoke` 冒烟后已恢复 tracked 文件（`git status --short -- shots/smoke` 为空）；`shots/art-specials/art-q1` 等历史证据保留。
- 产品/数据/艺术的既有外部 WIP（`README.md`、agents 文档、`data/{bonds,cards,config}.json`、`js/core/*`、`js/ui/screens/codex.js`、`tests/balance.mjs`、`tests/engine.test.mjs`、切斯特资产/脚本等）未被 QA 回滚或覆盖；art 新增 57 张图、3 张授权替换修改与 `card_art_samples` 均为外部/art 产物。未提交 Git。
- 当前无本批后台服务/Chrome 残留；临时参考/中间稿目录已清理。

## 9. 证据索引（`shots/art-specials/final/`）

- 报告：`ART-QF-final-report.md`、`blocked-7.md`、`full-inventory.md`、`full-inventory.json`
- 自动审计：`mech-special-art-final.txt` / `.json`、`mech-special-art-baseline-post-qf.txt`、`pre-qf-audit.json`
- 基线/替换：`baseline-manifest-pre-qf.json`、`baseline-replacement-check.json`、`../baseline-manifest.json`、`data-integrity.json`、`inventory-and-integrity-summary.txt`
- 回归：`ART-QF-chester-data-check.txt`、`ART-QF-engine.txt`、`ART-QF-npm-test-equiv.txt`、`ART-QF-backup.txt`、`ART-QF-daily.txt`、`ART-QF-browser-smoke.txt`
- 审计脚本：`tests/mech-special-art-check.py`、`tests/chester-data-check.mjs`
- 历史证据：`shots/art-specials/art-q1/ART-Q1-stage-review.md`、`shots/art-specials/baseline-audit.md`、`QA-plan.md`
