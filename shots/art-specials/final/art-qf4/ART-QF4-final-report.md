# ART-QF4 · 全机体特有卡卡图最终增量终验报告（QA）

- 任务：ART-QF4（增量终验；Goal round 2：`mac2_separate`、`mac2_wide_strike`、`xig_space_laser` 解 block）
- 角色：qa（独立验收；未改产品/数据/UI/引擎/美术/回归测试；仅更新自有审计脚本与证据）
- 时间：2026-12-17
- 本轮证据：`shots/art-specials/final/`；ART-QF / QF2 / QF3 证据完整归档于 `art-qf1/`、`art-qf2/`、`art-qf3/`（旧报告/旧 blocked 清单/旧清单保留可追溯）

## 0. 最终结论

**美术部分通过、未全量完成：74/75 张完成（63 张新图 + 11 张既有），仅 1 张 blocked（`missile_cluster`）；UGM 13/13、MAC+XIG 13/14。**

- 本轮增量：`mac2_separate`、`mac2_wide_strike`、`xig_space_laser` 解除 block 并完成、接线（art 124→127，PNG 124→127）；上一轮 71 张完成卡的图文件 hash 全部未变（含 3 张授权替换后的 hash），既有 11 张基线 manifest 校验 `mismatches=[]`。
- 仍 blocked **1 张**：`missile_cluster`（T1 F-106战斗机）无 `art` 字段、无卡图文件、无 compare，未造图/未接线。解 block 所需官方材料见 `blocked-1.md`。
- 最终门禁 `tests/mech-special-art-check.py --final --baseline-manifest ...` **exit 1**，失败**仅**来自 expected blocked 1：`nonblocked_failures=0`、`blocked_anomalies=0`、`complete=false`、`all_nonblocked_ok=true`、`existing=74`、`pending=0`。**不宣称 75/75 全量通过。**

## 1. 验收标准逐项结果

| 项目 | 结果 |
|---|---|
| 全清单覆盖 | 75 = `mechs[].special` ∪ `loadouts[*].special` ∪ `variants[].id` 唯一化；与 ART-Q0 基线一致 |
| 完成数 | **74/75**（63 新 + 11 既有：3 授权替换 + 8 原图保留）；**1 blocked**（`missile_cluster`）；UGM 13/13、MAC+XIG 13/14 |
| 74 张 PNG 规格 | 74/74 存在、PNG 可解码、375×200、RGB、无透明、精确 40 色、非空白、非损坏 |
| `cards.json.art` | 74/74 为 `assets/art/cards/<id>.png` 且文件存在；全仓 `art` 字段 **127**、`assets/art/cards` PNG **127**、全部有效、无重复/外部路径 |
| 来源/自检材料 | 8 份 `SOURCES.md` 覆盖 **74/74**；`compare_<id>.png` **74/74**；`mac-xig/batch_contact_sheet.png` 更新为 12 张版；`unblocked_contact_sheet.png` 含 `xig_space_laser`；UGM 5 张解 block 总览保留 |
| blocked 状态 | 1/1 无 `art`、无卡图文件、无 compare；仅在 SOURCES 记录 blocked 原因；`blocked_anomalies=[]` |
| 既有 11 基线 | 8 张 hash 未变；3 张授权替换 hash 仍与更新后 manifest 一致，旧图备份 hash = 替换前基线；`BASELINE_MANIFEST mismatches=[]` |
| 上一轮 71 张稳定性 | 逐一比对 QF3 清单：**71/71 完成卡文件 SHA-256 全部未变**；仅本轮的 `mac2_separate`、`mac2_wide_strike`、`xig_space_laser` 由 blocked→completed 新增 |
| `--final` 门禁 | exit 1（预期）；`existing=74`、`pending=0`、`expected_blocked=1`、`nonblocked_failures=0`、`blocked_anomalies=0`、`complete=false` |
| 数据/其他字段 | `cards.json` 卡牌 247、art 127；相对 CHESTER 基线除 63 个 art 外仅 6 个既有 BAL-Q1 数值字段差异，机体仅 `jet_vtol.assist`（BAL2-Q）；无其他本轮新增字段改动；外部 WIP 未回滚 |
| 临时清理 | `assets/ref/cardart-*`、`assets/raw/cardart-*` 均不存在（含 mac-xig-unblock、missile-cluster）；`.tmp/art3try` 不存在；`tools/__pycache__` 空；历史旧 raw 文件未动；`shots/smoke` 已恢复 |
| 回归 | engine **407/407**、engine+update+scenario **437/437**、backup **15/15**、daily **8/8**、chester-data-check **299/299**、浏览器冒烟 exit 0 无运行时报错 |
| 浏览器/图片 URL | 临时 `serve.py 17321`：`tests/browser-smoke.mjs` → `✔ 无运行时报错`、`✔ 冒烟测试通过`；逐 URL 校验 **127/127** 张 art 均 HTTP 200 `image/png` 且非空（合计 4,781,293 B）；无 17321/9333 残留监听/本批 Chrome |

## 2. 本轮增量：3 张解 block（口径/风险如实记录）

### 2.1 `mac2_separate` / `mac2_wide_strike`（art-2；Fandom 收录旧刊书页扫描）

| 项目 | 结果 |
|---|---|
| 最终文件 | `assets/art/cards/mac2_separate.png`（375×200 / RGB / 40 色，27756 B，SHA-256 `077c063c8f064cb2b26749c270a6afe882ee972c492284adbd41af9979132320`）；`assets/art/cards/mac2_wide_strike.png`（375×200 / RGB / 40 色，27056 B，SHA-256 `64bfe6db9dbd63528eb02652eba1954e95c39ab6419c84d197694e673e5251b9`）；hash 与 `mac-xig/SOURCES.md` §11.1 一致 |
| 数据接线 | `data/cards.json` 两张 `.art` 均指向 `assets/art/cards/<id>.png`；其他字段不变 |
| SOURCES / compare | `card_art_samples/mac-xig/SOURCES.md` §11 覆盖；`compare_mac2_separate.png`、`compare_mac2_wide_strike.png`；`batch_contact_sheet.png` 更新为 12 张版 |
| 官方来源 | Fandom Ultraman Wiki 收录的 MAC 页旧刊书页扫描：`File:MAC_IV.jpg`（1652×1169，页 11）与 `File:MAC_III.jpg`（页 10），Fandom 用户 Gabirurezende 于 **2018-12-28** 上传；页 11 中部取 **α号**（细长红色胴体/银色座舱/MAC 字样/小翼/上翘红尾翼/尖鼻）与 **β号**（双红黑圆盘翼/中央胴体/垂直尾翼/黄色端部）两件独立本体；页 10 印刷文字「機体を本体と主翼の2つに分離」与另一角度分离图用于交叉核对。**原刊名、年份、版权标注未能确认**（Fandom 文件页无说明/来源/版权；扫描页内未见可读刊名/版权页）。已排除：2023《ウルトラメカ大全》（晚于上传）、2013《超兵器大研究》（未能确认出处）、2024 写真集样张（非本扫描出处且带 SAMPLE）、同人 GK「こみの工房 α・βセット」、合体图自行拆解。 |
| 制作/抽检 | 仅从页 11 中部抠出 α/β 独立本体（源扫描约 332×127 / 349×197 px，在 1500 母版中放大 1.45–1.55×；成品中约 150–175px 宽），未用合体拆解/同人 GK/含工作人员摄影棚实拍/文字/页边/编号；两张均同时出现 α、β 两机；`mac2_separate` 为分离闪光/冲击环/尾迹，`mac2_wide_strike` 为 α 主炮+β 多向光线扇/光幕/冲击波，均程序合成演出；无 AI 生成/重绘机体。 |
| 人工查看 | 已查看两张 compare：成品红 α 细长机身/MAC 字样/尾翼与红黑双圆盘 β 与书页参考对应；成品无文字/页码/页框/人物/水印；扫描来源见左侧参考拼版（包含官方原页/缩略图）。 |
| **质量/出处风险** | ① 扫描来自 Fandom 用户上传，非出版社/圆谷官网直链；**原刊名、年份、版权标注未能确认**，只能确认“Fandom 收录的官方旧刊 MAC 页书页扫描”，不夸大为已核实出版物；② 扫描分辨率有限（α 约 332×127、β 约 349×197），成品边缘略软、细节有限（SOURCES §11.4）；③ 线扇/光幕/冲击波为演出，非书页/官设武器精确造型。lead 已接受该口径，不退回；若最终要求可追溯至具体出版物，需另核实原刊。 |

### 2.2 `xig_space_laser`（art-3；官方 G.U.A.R.D. 对空间激光卫星剧照）

| 项目 | 结果 |
|---|---|
| 最终文件 | `assets/art/cards/xig_space_laser.png`（375×200 / RGB / 40 色，32943 B，SHA-256 `7c9d449c11f35160b832a959297a3797b81bcbf7883c058e2f0816e876faa877`，与 `mac-xig/SOURCES.md` §10.1 一致） |
| 数据接线 | `data/cards.json.art` 指向该文件；**持有者仍为 `xig_phoenix`（data 未改）** |
| SOURCES / compare | `card_art_samples/mac-xig/SOURCES.md` §10 覆盖；`compare_xig_space_laser.png`；`unblocked_contact_sheet.png` 含该卡 |
| 官方来源 | Fandom Ultraman Wiki `File:GUARD 7.png`（1522×948，官方第36话 G.U.A.R.D. 对空间激光卫星/系统剧照：两侧大型太阳能板 + 中央模块与抛物面反射器 + 星空；无人物/文字/水印）；上传者 Mrmarkertw，2023-01-09；API `imageusage` 唯一使用页面 `GUARD (Geocentric Universal Alliance against the Radical Destruction)`，图注 `GUARD Anti-Space Laser Satellite`；官方设定为太阳能军用卫星，两侧太阳能板收集太阳能、中央反射器聚焦发射高输出激光用于大气圈防卫（第36话「再会の空」）。 |
| 口径（重要） | **画面主体是官方 G.U.A.R.D. 对空间激光卫星/系统，不是 Phoenix 机体**；卡名“对空间激光系统”与官方系统对应；持有者 `xig_phoenix` 未改 data；Phoenix（藤宫专用机 Mate Jet）经 Fandom XIG/Mate/Fujimiya/Phoenix/第36话等检索仍未取得合格官方机体图。若口径要求“持有者特有卡必须出现 Phoenix 机体”，本卡应视为仍 blocked；按 lead 当前接受口径（卡名与系统对应）完成并如实披露。 |
| 制作/抽检 | 卫星主体直接用官方剧照原像素（缩至 1250 宽，0.821×，max 合入程序深空，未重绘卫星结构）；激光柱/充能环/太阳能能量流/琥珀目标锁定/星点为程序合成演出；官方剧照为卫星在星空（未发射），发射画面为演出。已查看 compare：两片蓝太阳能板、中央模块、抛物面反射器、支架与成品对应；无人物/文字/水印/边框。 |
| 风险 | 卫星主体与 Phoenix 的归属口径（见上）；官方卫星剧照仅此一张 1522×948，缩放后已清晰；程序深空合入沿用 `xig_light` 的“换背景+光效”口径。 |

### 2.3 UGM 与低清 Riser Gun 边界（沿用，未变）

- `ugm_laser_gun`、`ugm_flame_gun` 继续按 QF3 “官方低清 Riser Gun 道具照（`File:Laser-Gun.jpg` 250×188）+ 程序演出”口径完成；低清源、58px 枪体仅约 30px 宽细节不可辨、手工描边 1–2px 过渡等边界已写入 `ugm/SOURCES.md` §11.4 与 QF3 报告，本轮 hash 未变，lead 已接受，不退回、不隐瞒。
- UGM 13/13 完成（解 block 5 张：`ugm_spark_ray`、`amoeba_overflow`、`ugm_r1_missile`、`ugm_laser_gun`、`ugm_flame_gun`）。

## 3. 基线/授权替换与既有资产稳定

- 3 张授权替换（`hawk_air_combine`、`tornado`、`tornado_three`）新 hash 与 `baseline-manifest.json` 一致；旧图备份 hash 仍等于替换前基线（`5de21fa8d81d` / `ebb31ff13069` / `cbc1cdc2e985`）。
- 其余 8 张既有卡 hash 未变：`abylock_missile`、`delac_cannon`、`full_salvo`、`hyper_strike_vanisher`、`mega_cannon_vanisher`、`strike_vanisher`、`ultimate_vanisher_charge`、`ultimate_vanisher_shot`。
- 上一轮 71 张完成卡逐一 hash 比对：**全部未变**；`mac2_separate`、`mac2_wide_strike`、`xig_space_laser` 从 blocked 转为完成；三者是唯一新增完成图。当前 tracked 修改的 art 仍仅为 3 张授权替换图；其余旧图未改。
- 替换前 manifest 备份 `baseline-manifest-pre-qf.json`、校验 `baseline-replacement-check.json` 保留；QF1–QF3 归档保留完整历史。

## 4. 数据与接线

- `data/cards.json`：卡牌 247；`art` 字段 **127**（64 旧 + 63 新）；`assets/art/cards` PNG **127**；路径全部存在、无重复、无外部路径；唯一 blocked `missile_cluster` 无 art/文件/compare。
- 相对 CHESTER 基线 7516432：`cards.json` 差异 = **63 个 art 字段** + **6 个非 art 字段**（仅 `strong_beam.text/effects`、`twin_cannon.text/effects`、`detonator.cost`、`hurricane_fan.cost`，既有 BAL-Q1 数值卡）；机体仅 `jet_vtol.assist`（BAL2-Q 既有改动）。未发现本轮新增的 art 以外字段改动；外部 WIP 保留未回滚。详见 `data-integrity.json`、`full-inventory.json`。
- 更新 QA 自有脚本：`tests/chester-data-check.mjs` 的 art 期望 124→127（标签“64 基线 + 63 新接线；1 blocked 未接线”），其余允许清单/校验逻辑不变，**299/299 pass**；`tests/mech-special-art-check.py` 的 `EXPECTED_BLOCKED` 4→1（仅保留 `missile_cluster`），其余校验不变。

## 5. 来源/贴合性复核（本轮与累计）

- **本轮 3 张**：已逐张查看 `compare_mac2_separate.png`、`compare_mac2_wide_strike.png`、`compare_xig_space_laser.png` 与 `mac-xig/unblocked_contact_sheet.png`。成品机体/卫星本体与官方参考对应，无文字/水印/人物；书页扫描的出处不确定性、Mac2 低分辨率、xig 卫星非 Phoenix 等口径均如实记录（§2）。
- **先前解 block 的 UGM 5 张 + R-1 + Riser Gun**：hash 未变，SOURCES §9–§11 的未确认点/低清边界保留；UGM 13/13 完成。
- **3 张授权替换**：`hawk_air_combine`（Bandai No.13「3機合体」官方图）、`tornado`（Bandai 2024 GUTS Eagle 合体官方图）、`tornado_three`（官方 α/β/γ 单机商品图）；旧图备份/替换理由/演出级光束披露见 `hawk/SOURCES.md` §8、`legacy-guts/SOURCES.md`。
- **其余线路已知不足点**（本轮 71 张 hash 未变）：MAC 1974 官方授权合金玩具/2020 Bandai ガシャポン图（Mackie 1/3/2 合体）；XIG Adventure/Siren 7500 为 omochagura 的 Bandai 官方商品实拍；`red_flash` 低清 F-4、`aerial_flip`/`photon_beam` 近景不全、`box_missile`/`grapple` 简化演出、TAC_Falcon 俯视旋转等均在 SOURCES §6 披露。
- 人工抽检累计：ART-Q1 17 + ART-QF 12 + ART-QF2 1 + ART-QF3 2 + ART-QF4 3 = **35/74 张完成卡**逐张并排复核；其余 39 张仅通过全量自动化规格/来源/compare 文件校验与总览核对，未逐张打开 compare。QA 只读本地材料，未联网逐条抓取官方 URL。
- **自检材料小观察**：`card_art_samples/mac-xig/unblocked_contact_sheet.png` 顶部标题区可见轻微叠印字影（仅该总览标题；3 张新 compare/成品无此问题，不影响验收结论）；建议 art 有余力时重生成干净总览。

## 6. 回归与冒烟

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `node tests/chester-data-check.mjs` | 0 | **299/299 pass** |
| `node --test tests/engine.test.mjs` | 0 | **407 tests / 407 pass / 0 fail** |
| `node --test tests/engine.test.mjs tests/update.test.mjs tests/scenario.test.mjs` | 0 | **437 / 437 pass / 0 fail** |
| `node --test tests/backup.test.mjs` | 0 | **15 / 15 pass** |
| `node --test tests/daily.test.mjs` | 0 | **8 / 8 pass** |
| bundled Python `tests/mech-special-art-check.py --final --baseline-manifest ...` | 1 | **仅 expected blocked 1**；`nonblocked_failures=0`、`blocked_anomalies=0`、`complete=false`、`existing=74`、`pending=0` |
| bundled Python `tests/mech-special-art-check.py --baseline-manifest ...` | 0 | `existing=74`、`expected_blocked=1`、`BASELINE_11_MATCH=yes`、`mismatches=[]` |
| 浏览器：临时 `serve.py 17321` + `node tests/browser-smoke.mjs` | 0 | `✔ 无运行时报错`、`✔ 冒烟测试通过`；逐 URL 校验 **127/127** art HTTP 200 `image/png` 非空（4,781,293 B）；已恢复 `shots/smoke`，无残留监听/Chrome |

说明：`tests/mech-special-art-check.py` 为 `.py`，用 bundled Python（系统 Python 缺 Pillow）；`--final` 唯一失败已归类 expected blocked，不与非 blocked 失败混算。

## 7. 风险与遗留（只报告，不改动）

1. **唯一 blocked：`missile_cluster`（F-106战斗机）**：无清晰可抠的官方 F-106 本体；Fandom MAC 图库/2024 MAC 写真集样张/講談社 TELEMAGA/第16话等仅文字设定与远距离低清编队截图；不硬做。解 block 材料见 `blocked-1.md`。
2. **Mac2 书页扫描出处未确认**：`File:MAC_IV.jpg`/`MAC_III.jpg` 为 Fandom 用户上传的官方旧刊 MAC 页书页扫描（2018-12-28 上传）；**原刊名、年份、版权标注未能确认**；已排除 2023《ウルトラメカ大全》/2024 写真集/同人 GK/合体拆解；扫描分辨率有限（α≈332×127、β≈349×197），成品边缘略软；不夸大为已核实出版物，若最终要求可追溯需另核实原刊。
3. **`xig_space_laser` 画面主体是 G.U.A.R.D. 卫星，不是 Phoenix 机体**：卡名与官方系统对应；持有者仍 `xig_phoenix`（data 未改）；Phoenix 官方机体图仍未取得；若要求持有者机体必须出镜，则该卡应退回 blocked（lead 当前接受此口径）。
4. **Riser Gun 低清边界**：`ugm_laser_gun`/`ugm_flame_gun` 官方低清 250×188 道具照；58px 枪体约 30px 宽细节不可辨、手工描边 1–2px 过渡；lead 已接受，不退回，已记录 `ugm/SOURCES.md` §11.4 与 QF3 报告。
5. **`delac_cannon` 卡名/武器归属既有问题**：旧图表现官方 GUTS Wing 2 的デキサスビーム（飞燕二号），而“デラック砲”官方属于 Artdessei（雅格迪斯号）；lead 决定暂不改名/不换图/不换对象，需在最终上报用户时说明。
6. **`assets/art_hd/sperio.png` 旧立绘与官方 SGM-09 不符**：新 `spark_cannon` 已用 SGM-09 官方商品照，旧立绘未改；`yagdrasil` 命名与官方 Artdessei 差异；Hawk 一号改/三号改无独立官方造型（沿用 Hawk 1/3 官方本体，SOURCES §5.1 已披露）。
7. **UGM 解 block 5 张的演出/形态口径**：`ugm_r1_missile` 官方剧照为白天发射瞬间、成品黄昏/在途为演出；`ugm_spark_ray` 无官方同名武装；`amoeba_overflow` 无独立官方“外溢阿米巴”形态；`ugm_laser_gun`/`ugm_flame_gun` 为低清道具照 + 演出；均在 SOURCES 披露，若严格按卡名/独立形态/高清/白天原色口径需 lead 裁定。
8. **来源等级限制**：XIO Fandom 官方 CG 透明渲染、SSSP 2017 官方商品模型图、Hawk 2017 官方商品图、UGM 部分 Fandom 剧照/HMA/Fujimi 商品图、MAC 1974 官方授权玩具/2020 商品图/2018 上传旧刊扫描、MAT/TAC/ZAT 含 Fandom 官方剧照/透明渲染及低清近景、`heavy_anesthetic`/`spark8_cover` 未画武器本体、`mars133_hoist` 的 `Mars_133.png` 上传来源未确认、各卡光束/特效为演出级；详见各 SOURCES §6 与本报告 §2/§5。
9. **自检总览小瑕疵**：`mac-xig/unblocked_contact_sheet.png` 顶部标题轻微叠印；仅总览，不影响 compare/成品。
10. **`dist/` 仍为旧构建**：`dist/data/cards.json` 仍 241 卡 / 58 art（源码 247 / 127）；未重建，发布前需 release 重新构建；不直接分发旧 `dist`。

## 8. Git/清理/文件边界

- QA 本轮**未修改任何产品代码、`data/**`、`js/**`、`assets/**` 美术或回归测试逻辑**。QA 改动/新增仅：
  - `tests/mech-special-art-check.py`（expected blocked 4→1）；
  - `tests/chester-data-check.mjs`（QA 自有审计脚本：art 期望 124→127；其余不变）；
  - `shots/art-specials/final/**` 本轮证据与 `art-qf1/**`、`art-qf2/**`、`art-qf3/**` 归档；`shots/art-specials/baseline-manifest.json` 仍与授权替换 hash 一致（无需再改）。
- `shots/smoke` 冒烟后已恢复 tracked 文件（`git status --short -- shots/smoke` 为空）；无 17321/9333 监听、无本批 Chrome 残留；`assets/ref/cardart-*`、`assets/raw/cardart-*`、`.tmp/art3try`、`tools/__pycache__/*` 均不存在/空。
- 外部 WIP（`README.md`、agents 文档、`data/{bonds,cards,config}.json`、`js/core/*`、`js/ui/screens/codex.js`、`tests/balance.mjs`、`tests/engine.test.mjs`、切斯特资产/脚本等）未被回滚或覆盖；未提交 Git。

## 9. 证据索引（`shots/art-specials/final/`）

- 报告/清单：`ART-QF4-final-report.md`、`blocked-1.md`、`full-inventory.md`、`full-inventory.json`、`data-integrity.json`
- 自动审计：`mech-special-art-final.txt` / `.json`、`mech-special-art-baseline-post-qf4.txt`、`inventory-and-integrity-summary.txt`
- 基线/替换：`baseline-manifest-pre-qf.json`、`baseline-replacement-check.json`、`../baseline-manifest.json`
- 回归：`ART-QF4-chester-data-check.txt`、`ART-QF4-engine.txt`、`ART-QF4-npm-test-equiv.txt`、`ART-QF4-backup.txt`、`ART-QF4-daily.txt`、`ART-QF4-browser-smoke.txt`、`ART-QF4-cleanup-check.txt`
- 归档：`art-qf1/`（ART-QF）、`art-qf2/`（ART-QF2）、`art-qf3/`（ART-QF3）完整旧报告/旧清单/旧日志
- 历史：`../art-q1/ART-Q1-stage-review.md`、`../baseline-audit.md`、`../QA-plan.md`
