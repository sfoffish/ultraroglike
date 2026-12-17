# ART-QF5 · 全机体特有卡卡图最终全量验收报告（QA）

- 任务：ART-QF5（最终全量验收；`missile_cluster` 由用户提供并确认的 F-106 图像的版本解 block）
- 角色：qa（独立验收；未改产品/数据/UI/引擎/美术/回归测试；仅更新自有审计脚本与证据）
- 时间：2026-12-17
- 本轮证据：`shots/art-specials/final/`；ART-QF / QF2 / QF3 / QF4 证据完整归档于 `art-qf1/`、`art-qf2/`、`art-qf3/`、`art-qf4/`

## 0. 最终结论

**美术通过、75/75 完成（64 张新图 + 11 张既有），0 blocked；UGM 13/13、MAC+XIG 14/14。**

- 最终门禁 `tests/mech-special-art-check.py --final --baseline-manifest ...` → **exit 0 / complete=true / existing=75 / pending=0 / expected_blocked=[] / nonblocked_failures=0 / blocked_anomalies=0 / manifest mismatches=[]**。未放宽任何非 blocked 检查。
- 本轮增量：`missile_cluster` 解除最后 1 张 block 并接线（art 127→128，PNG 127→128）；上一轮 74 张完成卡 hash 全部未变（含 3 张授权替换后 hash），既有 11 张基线 manifest 校验通过。
- 全部 75 张：PNG 合法（375×200/RGB/无透明/精确 40 色/非空白/非损坏）、`cards.json.art` 接线、SOURCES 与 compare 覆盖均为 **75/75**。
- 遗留的命名/来源口径/低清质量/既有立绘问题继续在 §7 如实列明（不属本轮可修改范围，不阻断美术验收）。

## 1. 最终验收标准逐项结果

| 项目 | 结果 |
|---|---|
| 全清单覆盖 | 75 = `mechs[].special` ∪ `loadouts[*].special` ∪ `variants[].id` 唯一化；与 ART-Q0 基线一致 |
| 完成数 | **75/75**（64 新 + 11 既有：3 授权替换 + 8 原图保留）；**0 blocked**；UGM 13/13、MAC+XIG 14/14 |
| 75 张 PNG 规格 | 75/75 存在、PNG 可解码、375×200、RGB、无透明、精确 40 色、非空白、非损坏 |
| `cards.json.art` | 75/75 为 `assets/art/cards/<id>.png` 且文件存在；全仓 `art` 字段 **128**、`assets/art/cards` PNG **128**、全部有效、无重复/外部路径 |
| 来源/自检材料 | 8 份 `SOURCES.md` 覆盖 **75/75**；`compare_<id>.png` **75/75**；各批 `batch_contact_sheet.png` 齐备；`mac-xig/batch_contact_sheet.png` 更新为 14 张版（BLOCKED 0）；`mac-xig/unblocked_contact_sheet.png` 含 xig_space_laser；UGM unblocked 5 张总览保留 |
| blocked 状态 | **无**（0/75）；`blocked_anomalies=[]`；历史 blocked 记录在 SOURCES §9–§13 保留 |
| 既有 11 基线 | 8 张 hash 未变；3 张授权替换 hash 与更新后 manifest 一致、旧图备份 hash = 替换前基线；`BASELINE_MANIFEST mismatches=[]` |
| 上一轮 74 张稳定性 | 逐一比对 QF4 清单：**74/74 完成卡文件 SHA-256 全部未变**；仅 `missile_cluster` 由 blocked→completed 新增 |
| `--final` 门禁 | **exit 0**；`ok=true`、`complete=true`、`all_nonblocked_ok=true`、`existing=75`、`pending=0`、`expected_blocked=[]`、`nonblocked_failures=0`、`blocked_anomalies=0` |
| 数据/其他字段 | `cards.json` 卡牌 247、art 128；相对 CHESTER 基线差异 = **64 个新 art 字段 + 6 个既有 BAL-Q1 数值字段**；机体仅 `jet_vtol.assist`（BAL2-Q 既有改动）；无其他本轮新增字段改动；外部 WIP 未回滚 |
| 临时清理 | `assets/ref/cardart-*`、`assets/raw/cardart-*` 均不存在（含 missile-cluster、mac-xig）；`.tmp/art3try` 不存在；`tools/__pycache__` 空；历史旧 raw 未动；`shots/smoke` 已恢复 |
| 回归 | engine **407/407**、engine+update+scenario **437/437**、backup **15/15**、daily **8/8**、chester-data-check **299/299**、浏览器冒烟 exit 0 无运行时报错 |
| 浏览器/图片 URL | 临时 `serve.py 17321`：`tests/browser-smoke.mjs` → `✔ 无运行时报错`、`✔ 冒烟测试通过`；逐 URL 校验 **128/128** 张 art 均 HTTP 200 `image/png` 且非空（合计 4,806,345 B）；无 17321/9333 残留监听/本批 Chrome |

## 2. 本轮增量：`missile_cluster`（用户提供并确认的 F-106 原图）

| 项目 | 结果 |
|---|---|
| 最终文件 | `assets/art/cards/missile_cluster.png`（375×200 / RGB / 40 色，25052 B，SHA-256 `f9fd49038bf7d15c9ddc87b47beb6c361bc54f646cdabd76d70276eed740dd77`，与 `mac-xig/SOURCES.md` §13.1 一致） |
| 用户原图/证据副本 | 用户提供并明确说明“这个就是 f106”的 378×284 RGB PNG；证据副本保留在 `card_art_samples/mac-xig/user_f106_reference.png`（73075 B，SHA-256 `16c675091d161693b41d1db7515e42a75c838331664a21c206ff783bcddcae6e`，与 lead 提供 hash `16c67509…` 逐字节一致）；工作副本 `assets/ref/cardart-missile-cluster/` 已清理，证据副本未删 |
| 数据接线 | `data/cards.json` 的 `missile_cluster.art = "assets/art/cards/missile_cluster.png"`；其他字段不变 |
| SOURCES / compare | `card_art_samples/mac-xig/SOURCES.md` §13 覆盖；`compare_missile_cluster.png`；`batch_contact_sheet.png` 更新为 14 张版（BLOCKED 0） |
| 来源与处理 | 唯一 F-106 本体参考＝用户原图（三架红色 F-106 编队，云层/暮色天空）；取原图整幅宽 × 纵向 y=42..244（378×202，三机均完整）→ LANCZOS 放大至 1500×800 master → 成品 375×200；三机相对位置/大小/朝向/间距保留，未移动/复制/增减机体；未换机型、无 AI 生成/超分/重绘/结构补全；仅整图统一色彩变换（对比/饱和、径向暮色暗角、红色增强），天空保留原云层并压暗，未替换背景；成品量化 BOX 375×200 → Color 1.22 / Contrast 1.08 → 40 色。 |
| 程序演出 | 5 道发光导弹轨迹（对应 5 段 × 5 伤害）+ 发射焰、2 处锁定环、5 处着弹爆点/冲击环/火花、远处小爆点、余烬/火星、3 道细弱副弹道、机首短光；**不画导弹弹体结构**（无官方单体设计），仅发光轨迹/尾焰/弹头光点，未新增挂架/机体结构；脚本 `tools/cardart-mac-xig-missile.py` 直接读证据副本，可复现。 |
| 人工查看 | 已查看 `compare_missile_cluster.png` 与 14 张总览：左侧用户原图三机与成品右图三机位置/轮廓/红色涂装对应；成品无文字/水印/人物/额外机体；右侧 5 道导弹光轨/爆点为程序合成；未见 AI 补造座舱/编号/徽标等模糊细节（保持原图模煳）。 |
| **风险（如实记录）** | ① 原图仅 **378×284**，成品中单机约 80–100px 宽，偏软来自原图；未 AI 超分/补造；② 上方远机本身较淡/雾化，成品保留未加深/重画；③ **F-106 身份依据为用户口头确认**（非官方出版物/剧照链接）；④ 导弹轨迹/爆点/锁定环为程序演出，**非官方导弹造型**（无官方单体设计，未画弹体）；⑤ 背景为原图天空调色/暗角，较同批多数卡更亮；58px 下可辨三机编队+右侧爆炸/光轨，但单机细节有限。 |

## 3. 其余口径/来源风险（沿用并写入最终记录）

- **Mac2 书页扫描**：`mac2_separate`/`mac2_wide_strike` 依据 Fandom 用户上传的旧刊 MAC 页书页扫描 `File:MAC_IV.jpg`（页 11）/`MAC_III.jpg`（页 10），2018-12-28 上传；**原刊名、年份、版权标注未能确认**；已排除 2023《ウルトラメカ大全》/2024 写真集/同人 GK/合体拆解；α/β 源图约 332×127 / 349×197，成品边缘略软。见 `mac-xig/SOURCES.md` §11。
- **`xig_space_laser` 画面主体是 G.U.A.R.D. 对空间激光卫星/系统，不是 Phoenix 机体**：依据官方 `File:GUARD 7.png` 剧照，卡名“对空间激光系统”与系统对应；持有者仍 `xig_phoenix`（data 未改）；Phoenix 官方机体图仍未取得；若要求持有者机体必须出镜则该卡需退回 blocked（lead 已接受当前口径）。见 `mac-xig/SOURCES.md` §10。
- **Riser Gun 低清边界**：`ugm_laser_gun`/`ugm_flame_gun` 使用 UGM 页面唯一官方低清道具照 `File:Laser-Gun.jpg` 250×188 + 官方 Space 7 背景 + 程序演出；58px 枪体约 30px 宽细节不可辨、手工描边可能有 1–2px 过渡、成品软来自原图；未 AI 重造；lead 已接受，未退回、未隐瞒。见 `ugm/SOURCES.md` §11.4 与 QF3 报告。
- **R-1**：`ugm_r1_missile` 用 UGM 页面官方 `File:R1 Missile.png`（白天发射剧照；成品黄昏/在途为演出），排除 1966 TDF R-1；**`ugm_spark_ray`** 用官方 Space 7 剧照（无官方同名“电光棒射线”武装，电光为演出）；**`amoeba_overflow`** 用官方アメーザ剧照（无独立官方“外溢阿米巴”形态，黏菌/污染为演出）；见 `ugm/SOURCES.md` §9–§10。
- **3 张授权替换**：`hawk_air_combine`（Bandai No.13「3機合体」官方图）、`tornado`（Bandai 2024 GUTS Eagle 合体官方图）、`tornado_three`（官方 α/β/γ 单机商品图）；旧图备份与替换记录在 `hawk/SOURCES.md` §8、`legacy-guts/SOURCES.md`；光束/雷弧为演出级。
- **其他线路已知不足点**：MAC 1974 官方授权合金玩具/2020 Bandai ガシャポン图；XIG Adventure/Siren 7500 为 omochagura 的 Bandai 官方商品实拍；`red_flash` 低清 F-4、`aerial_flip`/`photon_beam` 近景不全、`box_missile`/`grapple` 简化演出、TAC_Falcon 俯视旋转等均在 SOURCES §6 披露；XIO Fandom 官方 CG 透明渲染、SSSP 2017 官方商品模型图、Hawk 2017 官方商品图、UGM HMA/Fujimi 商品图、MAT/TAC/ZAT Fandom 剧照/透明渲染等来源等级限制沿用。
- **既有遗留（只报告、不改动）**：`delac_cannon` 卡名“德拉克炮”与实际 GUTS Wing 2 デキサスビーム不符（官方德拉克炮属 Artdessei；lead 决定暂不改）；`assets/art_hd/sperio.png` 旧立绘与官方 SGM-09 不符（新 `spark_cannon` 已用官方商品照）；`yagdrasil` 命名与官方 Artdessei 差异；Hawk 一号改/三号改无独立官方造型（沿用 Hawk 1/3 官方本体）；`heavy_anesthetic`/`spark8_cover` 未画武器本体、`mars133_hoist` 的 `Mars_133.png` 上传来源未确认。
- **自检总览小瑕疵**：`mac-xig/unblocked_contact_sheet.png` 顶部标题轻微叠印（仅总览，不影响 compare/成品）；建议余力时重生成。
- **`dist/` 仍为旧构建**：`dist/data/cards.json` 仍 241 卡 / 58 art（源码 247 / 128）；未重建，发布前需 release 重新构建，不直接分发旧 `dist`。

## 4. 数据与接线

- `data/cards.json`：卡牌 247；`art` 字段 **128**（64 旧 + 64 新）；`assets/art/cards` PNG **128**；路径全部存在、无重复、无外部路径；全部 75 张特有卡均接线，无 blocked。
- 相对 CHESTER 基线 7516432：`cards.json` 差异 = **64 个 art 字段** + **6 个非 art 字段**（仅 `strong_beam.text/effects`、`twin_cannon.text/effects`、`detonator.cost`、`hurricane_fan.cost`，既有 BAL-Q1 数值卡）；机体仅 `jet_vtol.assist`（BAL2-Q 既有改动）。**无其他字段改动**；外部 WIP 保留未回滚。详见 `data-integrity.json`、`full-inventory.json`。
- 更新 QA 自有脚本：`tests/mech-special-art-check.py` 的 `EXPECTED_BLOCKED` 1→0；`tests/chester-data-check.mjs` art 期望 127→128（标签“64 基线 + 64 新接线；0 blocked”）；其余校验/允许清单不变，**299/299 pass**。未放宽任何非 blocked 检查。

## 5. 人工抽检/能力限制

- 本轮已查看 `compare_missile_cluster.png`（官方/用户原图 vs 成品）与 `mac-xig/batch_contact_sheet.png`（14 张完成、BLOCKED 0）；`mac-xig/unblocked_contact_sheet.png`（xig_space_laser）已在 QF4 查看。
- 人工抽检累计：ART-Q1 17 + ART-QF 12 + ART-QF2 1 + ART-QF3 2 + ART-QF4 3 + ART-QF5 1 = **36/75 张完成卡**逐张并排复核；其余 39 张仅通过全量自动化规格/来源/compare 文件校验与总览核对，未逐张打开 compare。
- QA 只读本地 SOURCES/compare/contact 与 hash，**未联网逐条抓取官方 URL**；来源真实性基于 SOURCES 的 URL/图注记录与本地并排图对应关系；来源等级限制见 §3。

## 6. 回归与浏览器

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `node tests/chester-data-check.mjs` | 0 | **299/299 pass** |
| `node --test tests/engine.test.mjs` | 0 | **407 tests / 407 pass / 0 fail** |
| `node --test tests/engine.test.mjs tests/update.test.mjs tests/scenario.test.mjs` | 0 | **437 / 437 pass / 0 fail** |
| `node --test tests/backup.test.mjs` | 0 | **15 / 15 pass** |
| `node --test tests/daily.test.mjs` | 0 | **8 / 8 pass** |
| bundled Python `tests/mech-special-art-check.py --final --baseline-manifest ...` | **0** | **complete=true / existing=75 / pending=0 / nonblocked_failures=0 / blocked_anomalies=0 / manifest mismatches=[]** |
| bundled Python `tests/mech-special-art-check.py --baseline-manifest ...` | 0 | `existing=75`、`expected_blocked=[]`、`BASELINE_11_MATCH=yes`、`mismatches=[]` |
| 浏览器：临时 `serve.py 17321` + `node tests/browser-smoke.mjs` | 0 | `流程节点: battle → event → rest → upgrade → rest → battle`；`✔ 无运行时报错`、`✔ 冒烟测试通过`；逐 URL 校验 **128/128** art HTTP 200 `image/png` 非空（4,806,345 B） |

`shots/smoke` 冒烟后已恢复 tracked 文件（`git status --short -- shots/smoke` 为空）；17321/9333 无监听、无本批 Chrome 残留；`assets/ref/cardart-*`、`assets/raw/cardart-*`、`.tmp/art3try`、`tools/__pycache__/*` 均不存在/空。

## 7. 遗留风险汇总（均不阻断美术通过）

1. `missile_cluster`：用户原图 378×284 低清；F-106 身份依据用户确认；导弹为程序发光轨迹而非官方造型；单机细节有限。
2. `mac2_separate`/`mac2_wide_strike`：旧刊扫描原刊名/年份/版权未确认；源扫描分辨率有限、成品边缘略软。
3. `xig_space_laser`：画面为官方 G.U.A.R.D. 卫星系统、非 Phoenix 机体；持有者仍 `xig_phoenix`；若要求持有者机体出镜需退回。
4. `ugm_laser_gun`/`ugm_flame_gun`：官方低清 250×188 Riser Gun 源；58px 细节不可辨、手工描边 1–2px 过渡；lead 已接受。
5. 既有内容/资产问题：`delac_cannon` 命名归属不符、`sperio.png` 旧立绘不符、`yagdrasil` 命名差异、Hawk 一号改/三号改无独立官方造型；均未改。
6. 其他 UGM 解 block 口径（R-1 在途/黄昏、电光棒射线无官方同名武装、外溢阿米巴无独立形态）、低清/特摄商品/玩具/透明渲染来源等级（XIO、SSSP、Hawk、MAC、MAT/TAC/ZAT 等）如各 SOURCES §6/§9–§13。
7. 自检总览小瑕疵：`mac-xig/unblocked_contact_sheet.png` 标题轻微叠印。
8. `dist/` 未重建：`dist/data/cards.json` 仍 241 卡 / 58 art；发布前需 release 重新构建。
9. 人工抽检 36/75 逐张、其余 39 张靠全量自动化+总览；未联网逐条核验官方 URL。

## 8. Git/清理/文件边界

- QA 本轮**未修改任何产品代码、`data/**`、`js/**`、`assets/**` 美术或回归测试逻辑**。QA 改动/新增仅：
  - `tests/mech-special-art-check.py`（expected blocked 1→0；未放宽非 blocked 检查）；
  - `tests/chester-data-check.mjs`（QA 自有审计脚本：art 期望 127→128；其余不变）；
  - `shots/art-specials/final/**` 最终证据与 `art-qf1/**`–`art-qf4/**` 历史归档；`shots/art-specials/baseline-manifest.json` 仍与授权替换 hash 一致（无需再改）。
- `shots/smoke` 已恢复；无 17321/9333 监听、无本批 Chrome 残留；refs/raw/pycache 清空。
- 外部 WIP（`README.md`、agents 文档、`data/{bonds,cards,config}.json`、`js/core/*`、`js/ui/screens/codex.js`、`tests/balance.mjs`、`tests/engine.test.mjs`、切斯特资产/脚本等）未被回滚或覆盖；未提交 Git。

## 9. 最终证据索引（`shots/art-specials/final/`）

- 报告/清单：`ART-QF5-final-report.md`、`full-inventory.md`、`full-inventory.json`（75 行全完成、0 blocked）、`data-integrity.json`
- 自动审计：`mech-special-art-final.txt` / `.json`、`mech-special-art-baseline-post-qf5.txt`、`inventory-and-integrity-summary.txt`
- 基线/替换：`baseline-manifest-pre-qf.json`、`baseline-replacement-check.json`、`../baseline-manifest.json`
- 回归：`ART-QF5-chester-data-check.txt`、`ART-QF5-engine.txt`、`ART-QF5-npm-test-equiv.txt`、`ART-QF5-backup.txt`、`ART-QF5-daily.txt`、`ART-QF5-browser-smoke.txt`、`ART-QF5-cleanup-check.txt`
- 归档：`art-qf1/`（ART-QF）、`art-qf2/`（ART-QF2）、`art-qf3/`（ART-QF3）、`art-qf4/`（ART-QF4）各 18 个文件完整保留旧报告/旧清单/旧日志
- 历史：`../art-q1/ART-Q1-stage-review.md`、`../baseline-audit.md`、`../QA-plan.md`
