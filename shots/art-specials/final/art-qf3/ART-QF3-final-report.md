# ART-QF3 · 全机体特有卡卡图最终增量终验报告（QA）

- 任务：ART-QF3（增量终验；art-3 第三轮补漏：`ugm_laser_gun`、`ugm_flame_gun` 解 block）
- 角色：qa（独立验收；未改产品/数据/UI/引擎/美术/回归测试；仅更新自有审计脚本与证据）
- 时间：2026-12-17
- 本轮证据：`shots/art-specials/final/`；ART-QF、ART-QF2 证据完整归档于 `art-qf1/`、`art-qf2/`（旧报告/旧 blocked 清单/旧清单保留可追溯）

## 0. 最终结论

**美术部分通过、未全量完成：71/75 张完成（60 张新图 + 11 张既有），4 张 blocked；UGM 线 13/13 完成。**

- 本轮增量：`ugm_laser_gun`、`ugm_flame_gun` 解除 block 并完成、接线（art 122→124，PNG 122→124）；上一轮 69 张完成卡的图文件 hash 全部未变（含 3 张授权替换后的 hash），既有 11 张基线 manifest 校验 `mismatches=[]`。
- 仍 blocked **4 张**（MAC 3 + XIG 1）：`missile_cluster`、`mac2_separate`、`mac2_wide_strike`、`xig_space_laser`；均无 `art` 字段、无卡图文件、无 compare，未造图/未接线。解 block 所需官方材料见 `blocked-4.md`。
- 最终门禁 `tests/mech-special-art-check.py --final --baseline-manifest ...` **exit 1**，失败**仅**来自 expected blocked 4：`nonblocked_failures=0`、`blocked_anomalies=0`、`complete=false`、`all_nonblocked_ok=true`、`existing=71`、`pending=0`。**不宣称 75/75 全量通过。**

## 1. 验收标准逐项结果

| 项目 | 结果 |
|---|---|
| 全清单覆盖 | 75 = `mechs[].special` ∪ `loadouts[*].special` ∪ `variants[].id` 唯一化；与 ART-Q0 基线一致 |
| 完成数 | **71/75**（60 新 + 11 既有：3 授权替换 + 8 原图保留）；**4 blocked**（MAC 3、XIG 1）；UGM 13/13 |
| 71 张 PNG 规格 | 71/71 存在、PNG 可解码、375×200、RGB、无透明、精确 40 色、非空白、非损坏 |
| `cards.json.art` | 71/71 为 `assets/art/cards/<id>.png` 且文件存在；全仓 `art` 字段 **124**、`assets/art/cards` PNG **124**、全部有效、无重复/外部路径 |
| 来源/自检材料 | 8 份 `SOURCES.md` 覆盖 **71/71**；`compare_<id>.png` **71/71**；各批 `batch_contact_sheet.png` 均在（UGM `unblocked_contact_sheet.png` 更新为 5 张解 block 卡） |
| blocked 状态 | 4/4 无 `art`、无卡图文件、无 compare；仅在 SOURCES 记录 blocked 原因；`blocked_anomalies=[]` |
| 既有 11 基线 | 8 张 hash 未变；3 张授权替换 hash 仍与更新后 manifest 一致，旧图备份 hash = 替换前基线；`BASELINE_MANIFEST mismatches=[]` |
| 上一轮 69 张稳定性 | 逐一比对 QF2 清单：**69/69 完成卡文件 SHA-256 全部未变**；仅 `ugm_laser_gun`、`ugm_flame_gun` 由 blocked→completed 新增 |
| `--final` 门禁 | exit 1（预期）；`existing=71`、`pending=0`、`expected_blocked=4`、`nonblocked_failures=0`、`blocked_anomalies=0`、`complete=false` |
| 数据/其他字段 | `cards.json` 卡牌 247、art 124；相对 CHESTER 基线除 60 个 art 外仅 6 个既有 BAL-Q1 数值字段差异，机体仅 `jet_vtol.assist`（BAL2-Q）；无其他本轮新增字段改动；外部 WIP 未回滚 |
| 临时清理 | `assets/ref/cardart-*`、`assets/raw/cardart-*` 均不存在；`.tmp/art3try` 不存在；`tools/__pycache__` 空；历史旧 raw 文件未动；`shots/smoke` 已恢复 |
| 回归 | engine **407/407**、engine+update+scenario **437/437**、backup **15/15**、daily **8/8**、chester-data-check **299/299**、浏览器冒烟 exit 0 无运行时报错 |
| 浏览器/图片 URL | 临时 `serve.py 17321`：`tests/browser-smoke.mjs` → `✔ 无运行时报错`、`✔ 冒烟测试通过`；逐 URL 校验 **124/124** 张 art 均 HTTP 200 `image/png` 且非空（合计 4,693,538 B）；无 17321/9333 残留监听/本批 Chrome |

## 2. 本轮增量：`ugm_laser_gun` / `ugm_flame_gun`（低清来源质量边界已如实记录）

| 项目 | 结果 |
|---|---|
| 最终文件 | `assets/art/cards/ugm_laser_gun.png`（375×200 / RGB / 40 色，27863 B，SHA-256 `769d28f038cff59a33a0c6ad9f3fb9954691ef28aa44c804d63e71b4b79926a5`）；`assets/art/cards/ugm_flame_gun.png`（375×200 / RGB / 40 色，24975 B，SHA-256 `d8a75c0be7b9dd9d33cd1d2451944a5493d21fadf95764dee65a10341b5ea0e9`）；两 hash 与 `ugm/SOURCES.md` §11.1 记录一致 |
| 数据接线 | `data/cards.json` 两张 `.art` 均指向 `assets/art/cards/<id>.png`；其他字段不变 |
| SOURCES / compare | `card_art_samples/ugm/SOURCES.md` §11 覆盖；`compare_ugm_laser_gun.png`、`compare_ugm_flame_gun.png`；`unblocked_contact_sheet.png` 更新为 5 张（`ugm_spark_ray`、`amoeba_overflow`、`ugm_r1_missile`、`ugm_laser_gun`、`ugm_flame_gun`） |
| 官方来源 | 两张共用 UGM 条目唯一官方 Riser Gun 本体 `File:Laser-Gun.jpg`：**250×188 官方低清道具照**（枪置于英文报纸上；无版权水印/角标）；文件页 <https://ultra.fandom.com/wiki/File:Laser-Gun.jpg>，原图 <https://static.wikia.nocookie.net/ultra/images/8/8c/Laser-Gun.jpg>，上传者 Gabirurezende，2013-06-04；API `imageusage` 唯一使用页面为 `UGM (Utility Government Members)`，图库说明 `Riser Gun`，相邻文字明确 Riser Gun 可换弹夹切换 flame / laser / tranquilizer 三模式。背景用 `File:Space 7.png`（官方剧照，水平翻转/冷蓝压暗）；排除 MAT 的 `LASER-GUN.png`（Laser Gun SP-70，非 UGM Riser Gun）与 Popy 1980 玩具照。 |
| 制作口径（非 AI 重造） | 5× 视图手工多边形抠出枪体（排除报纸/英文字）→ 5× LANCZOS 保守放大 → 顺时针旋转 24° → 母版约 4.9× 源图、成品 1:1 枪体约 250×124px ≈ 源图 1.1×；**无 AI 超分 / 生成式补全 / 结构重绘**；青白激光/六边护盾或橙红火焰/余烬/绿毒烟、星点、能量环均为程序合成演出；枪体轮廓、肋状散热段、扳机护圈、握把、后部/顶部圆钮来自官方原图像素 |
| 人工查看结果 | 已查看 `compare_ugm_laser_gun.png`、`compare_ugm_flame_gun.png` 与 unblocked 总览：左侧官方低清原图（枪在报纸上）与右侧成品对应；成品中长枪管/肋状段/扳机护圈/握把/圆钮等结构来自原图，未见 AI 新造型或补造细节；**成品无可见英文/报纸文字、无水印/边框、无人物**；激光/火焰特效为程序图形 |
| **低清与质量边界（lead 已接受，不退回、不隐瞒）** | ① 唯一官方本体仅 **250×188**（枪体约 223×133px），原图自带明显模糊/压缩；成品的“软”来自原图，非 AI 伪造；② 58px 预览下枪体仅约 30px 宽，**细节不可辨**，仅隐约可见枪体剪影+光束/火焰；③ 手工多边形 5× 描边非自动精准分割，握把底缘/枪管下沿可能有 1–2px 模糊过渡/轻微羽化/暗底残留，属官方低清源与手工抠图精度限制；④ 激光/火焰模式共用同一枪体本体，仅程序演出不同（官方低清照无模式区分细节）。上述均写入 `ugm/SOURCES.md` §11.4 与本节，按 lead“官方低清道具照 + 程序演出”口径通过。 |

## 3. 基线/授权替换与既有资产稳定

- 3 张授权替换（`hawk_air_combine`、`tornado`、`tornado_three`）新 hash 与 `baseline-manifest.json` 一致；旧图备份 `hawk/legacy_hawk_air_combine.png`、`legacy-guts/legacy_tornado.png`、`legacy-guts/legacy_tornado_three.png` 的 hash 仍等于替换前基线（`5de21fa8d81d` / `ebb31ff13069` / `cbc1cdc2e985`）。
- 其余 8 张既有卡 hash 未变：`abylock_missile`、`delac_cannon`、`full_salvo`、`hyper_strike_vanisher`、`mega_cannon_vanisher`、`strike_vanisher`、`ultimate_vanisher_charge`、`ultimate_vanisher_shot`。
- 上一轮 69 张完成卡逐一 hash 比对：**全部未变**；`ugm_laser_gun`、`ugm_flame_gun` 从 blocked 转为完成；二者是唯一新增完成图。当前 tracked 修改的 art 仍仅为 3 张授权替换图；其余旧图未改。
- 替换前 manifest 备份 `baseline-manifest-pre-qf.json` 与校验 `baseline-replacement-check.json` 保留；上一轮 QF2 归档含 69 完成清单与 6 blocked 记录。

## 4. 数据与接线

- `data/cards.json`：卡牌 247；`art` 字段 **124**（64 旧 + 60 新）；`assets/art/cards` PNG **124**；路径全部存在、无重复、无外部路径；4 张 blocked 均无 art/文件/compare。
- 相对 CHESTER 基线 7516432：`cards.json` 差异 = **60 个 art 字段** + **6 个非 art 字段**（仅 `strong_beam.text/effects`、`twin_cannon.text/effects`、`detonator.cost`、`hurricane_fan.cost`，既有 BAL-Q1 数值卡）；机体仅 `jet_vtol.assist`（BAL2-Q 既有改动）。未发现本轮新增的 art 以外字段改动；外部 WIP 保留未回滚。详见 `data-integrity.json`、`full-inventory.json`。
- 更新 QA 自有脚本：`tests/chester-data-check.mjs` 的 art 期望 122→124（标签“64 基线 + 60 新接线；4 blocked 未接线”），其余允许清单/校验逻辑不变，**299/299 pass**；`tests/mech-special-art-check.py` 的 `EXPECTED_BLOCKED` 6→4（移除 `ugm_laser_gun`、`ugm_flame_gun`），其余校验不变。

## 5. 来源/贴合性复核（本轮与累计）

- **本轮 2 张 Riser Gun**：已逐张查看 compare 与 unblocked 总览；官方依据为 UGM 页面 `File:Laser-Gun.jpg`（250×188 低清官方道具照，唯一使用页面 UGM；不是 MAT `LASER-GUN.png`）。本体来自原图、未 AI 重造；无文字/水印/人物；低清/58px 细节限制已如实记录（§2）。
- **UGM 13/13 完成**：`ugm_spark_ray`（官方 Space 7 剧照 + 程序电光；无官方同名“电光棒射线”武装）、`amoeba_overflow`（官方アメーザ剧照 + 程序黏菌/污染波纹；无独立官方“外溢阿米巴”形态）、`ugm_r1_missile`（UGM 页面官方 R-1 剧照；排除 TDF R-1）、`ugm_laser_gun`/`ugm_flame_gun`（官方低清 Riser Gun + 程序演出）；前述 3 张 hash 未变，SOURCES §9–§11 已记录未确认点/低清边界。
- **3 张授权替换**：`hawk_air_combine`（Bandai No.13「3機合体」官方图）、`tornado`（Bandai 2024 GUTS Eagle 合体官方图）、`tornado_three`（官方 α/β/γ 单机商品图）；旧图备份/替换理由/演出级光束披露见 `hawk/SOURCES.md` §8、`legacy-guts/SOURCES.md`。
- **MAC/XIG 与 MAT/TAC/ZAT 已知不足点**（QF 已复核，本轮 69 张 hash 未变）：MAC 1974 官方授权合金玩具/2020 Bandai ガシャポン图；XIG Adventure/Siren 7500 为 omochagura 的 Bandai 官方商品实拍；`red_flash` 低清 F-4、`aerial_flip`/`photon_beam` 近景不全、`box_missile`/`grapple` 简化演出、TAC_Falcon 俯视旋转等均在 SOURCES §6 披露。
- 人工抽检累计：ART-Q1 17 + ART-QF 12 + ART-QF2 1 + ART-QF3 2 = **32/71 张完成卡**逐张并排复核；其余 39 张仅通过全量自动化规格/来源/compare 文件校验与总览核对，未逐张打开 compare。QA 只读本地材料，未联网逐条抓取官方 URL。

## 6. 回归与冒烟

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `node tests/chester-data-check.mjs` | 0 | **299/299 pass** |
| `node --test tests/engine.test.mjs` | 0 | **407 tests / 407 pass / 0 fail** |
| `node --test tests/engine.test.mjs tests/update.test.mjs tests/scenario.test.mjs` | 0 | **437 / 437 pass / 0 fail** |
| `node --test tests/backup.test.mjs` | 0 | **15 / 15 pass** |
| `node --test tests/daily.test.mjs` | 0 | **8 / 8 pass** |
| bundled Python `tests/mech-special-art-check.py --final --baseline-manifest ...` | 1 | **仅 expected blocked 4**；`nonblocked_failures=0`、`blocked_anomalies=0`、`complete=false`、`existing=71`、`pending=0` |
| bundled Python `tests/mech-special-art-check.py --baseline-manifest ...` | 0 | `existing=71`、`expected_blocked=4`、`BASELINE_11_MATCH=yes`、`mismatches=[]` |
| 浏览器：临时 `serve.py 17321` + `node tests/browser-smoke.mjs` | 0 | `✔ 无运行时报错`、`✔ 冒烟测试通过`；逐 URL 校验 **124/124** art HTTP 200 `image/png` 非空（4,693,538 B）；已恢复 `shots/smoke`，无残留监听/Chrome |

说明：`tests/mech-special-art-check.py` 为 `.py`，用 bundled Python（系统 Python 缺 Pillow）；`--final` 的 4 个失败均已归类 expected blocked，不与非 blocked 失败混算。

## 7. 风险与遗留（只报告，不改动）

1. **仍 blocked 4 张**：`missile_cluster`、`mac2_separate`、`mac2_wide_strike`、`xig_space_laser`；所需官方材料见 `blocked-4.md`（MAC F-106 官方图、Maccy 2 官方 α/β 分离图、Phoenix/G.U.A.R.D. 对空间激光官方图）。
2. **Riser Gun 低清边界**：官方仅 250×188 低清道具照；成品软、58px 细节不可辨、手工描边可能有 1–2px 过渡；lead 已接受，不作为退回项，但已如实记录于 §2 与 `ugm/SOURCES.md` §11.4。
3. **`delac_cannon` 卡名/武器归属既有问题**：旧图表现官方 GUTS Wing 2 的デキサスビーム（飞燕二号），而“デラック砲”官方属于 Artdessei（雅格迪斯号）；lead 决定暂不改名/不换图/不换对象，需在最终上报用户时说明。
4. **`assets/art_hd/sperio.png` 旧立绘与官方 SGM-09 不符**：新 `spark_cannon` 已用 SGM-09 官方商品照，旧立绘未改；属既有资产问题。
5. **`yagdrasil` 命名差异**：项目 id/中文“雅格迪斯号”对应官方 Artdessei，既有立绘印字 ARTDESSEI；`max_cannon` 等沿用该官方立绘，未调命名。
6. **Hawk 一号改/三号改无独立官方造型**：`hawk_missile` 沿用 Hawk 3 官方本体，`hawk_high_laser`/`hawk_separate` 适用于一号改并沿用 Hawk 1 官方本体；SOURCES §5.1 明示不宣称独立官图，需 lead/content 确认项目口径。
7. **UGM 解 block 5 张的演出/形态口径**：`ugm_r1_missile` 官方剧照为白天发射瞬间，成品黄昏/在途为演出；`ugm_spark_ray` 无官方同名武装、`amoeba_overflow` 无独立官方“外溢阿米巴”形态、`ugm_laser_gun`/`ugm_flame_gun` 为低清道具照 + 演出；均在 SOURCES 披露，若严格按卡名/独立形态/高清口径需 lead 裁定。
8. **来源等级限制**：XIO Fandom 官方 CG 透明渲染、SSSP 2017 官方商品模型图、Hawk 2017 官方商品图、UGM 部分 Fandom 剧照/HMA/Fujimi 商品图、MAC 1974 官方授权玩具/2020 商品图、MAT/TAC/ZAT 含 Fandom 官方剧照/透明渲染及低清近景、`heavy_anesthetic`/`spark8_cover` 未画武器本体、`mars133_hoist` 的 `Mars_133.png` 上传来源未确认、各卡光束/特效为演出级；详见各 SOURCES §6 与本报告 §5。
9. **`dist/` 仍为旧构建**：`dist/data/cards.json` 仍 241 卡 / 58 art（源码 247 / 124）；未重建，发布前需 release 重新构建；不直接分发旧 `dist`。

## 8. Git/清理/文件边界

- QA 本轮**未修改任何产品代码、`data/**`、`js/**`、`assets/**` 美术或回归测试逻辑**。QA 改动/新增仅：
  - `tests/mech-special-art-check.py`（expected blocked 6→4）；
  - `tests/chester-data-check.mjs`（QA 自有审计脚本：art 期望 122→124；其余不变）；
  - `shots/art-specials/final/**` 本轮证据与 `art-qf1/**`、`art-qf2/**` 归档；`shots/art-specials/baseline-manifest.json` 仍与授权替换 hash 一致（无需再改）。
- `shots/smoke` 冒烟后已恢复 tracked 文件（`git status --short -- shots/smoke` 为空）；无 17321/9333 监听、无本批 Chrome 残留；`assets/ref/cardart-*`、`assets/raw/cardart-*`、`.tmp/art3try`、`tools/__pycache__/*` 均不存在/空。
- 外部 WIP（`README.md`、agents 文档、`data/{bonds,cards,config}.json`、`js/core/*`、`js/ui/screens/codex.js`、`tests/balance.mjs`、`tests/engine.test.mjs`、切斯特资产/脚本等）未被回滚或覆盖；未提交 Git。

## 9. 证据索引（`shots/art-specials/final/`）

- 报告/清单：`ART-QF3-final-report.md`、`blocked-4.md`、`full-inventory.md`、`full-inventory.json`、`data-integrity.json`
- 自动审计：`mech-special-art-final.txt` / `.json`、`mech-special-art-baseline-post-qf3.txt`、`inventory-and-integrity-summary.txt`
- 基线/替换：`baseline-manifest-pre-qf.json`、`baseline-replacement-check.json`、`../baseline-manifest.json`
- 回归：`ART-QF3-chester-data-check.txt`、`ART-QF3-engine.txt`、`ART-QF3-npm-test-equiv.txt`、`ART-QF3-backup.txt`、`ART-QF3-daily.txt`、`ART-QF3-browser-smoke.txt`、`ART-QF3-cleanup-check.txt`
- 归档：`art-qf1/`（ART-QF）、`art-qf2/`（ART-QF2）完整旧报告/旧清单/旧日志
- 历史：`../art-q1/ART-Q1-stage-review.md`、`../baseline-audit.md`、`../QA-plan.md`
