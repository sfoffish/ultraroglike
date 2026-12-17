# ART-QF2 · 全机体特有卡卡图增量终验报告（QA）

- 任务：ART-QF2（增量终验；art-3 第二轮补漏：`ugm_r1_missile` 解 block）
- 角色：qa（独立验收；未改产品/数据/UI/引擎/美术/回归测试；仅更新自有审计脚本与证据）
- 时间：2026-12-17
- 本轮证据：`shots/art-specials/final/`；上一轮 ART-QF 证据完整归档于 `shots/art-specials/final/art-qf1/`（旧报告/旧 blocked-7/旧清单保留可追溯）

## 0. 最终结论

**美术部分通过、未全量完成：69/75 张完成（58 张新图 + 11 张既有），6 张 blocked。**

- 本轮增量：`ugm_r1_missile` 解除 block 并完成、接线（art 121→122，PNG 121→122）；上一轮 68 张完成卡的图文件 hash 全部未变（含 3 张授权替换后的 hash），既有 11 张基线 manifest 校验 `mismatches=[]`。
- 仍 blocked **6 张**：`ugm_laser_gun`、`ugm_flame_gun`、`missile_cluster`、`mac2_separate`、`mac2_wide_strike`、`xig_space_laser`；均无 `art` 字段、无卡图文件、无 compare，未造图/未接线。解 block 所需官方材料逐卡见 `blocked-6.md`。
- 最终门禁 `tests/mech-special-art-check.py --final --baseline-manifest ...` **exit 1**，失败**仅**来自 expected blocked 6：`nonblocked_failures=0`、`blocked_anomalies=0`、`complete=false`、`all_nonblocked_ok=true`、`existing=69`、`pending=0`。**不宣称 75/75 全量通过。**

## 1. 验收标准逐项结果

| 项目 | 结果 |
|---|---|
| 全清单覆盖 | 75 = `mechs[].special` ∪ `loadouts[*].special` ∪ `variants[].id` 唯一化；与 ART-Q0 基线一致 |
| 完成数 | **69/75**（58 新 + 11 既有）；**6 blocked**（UGM 2、MAC 3、XIG 1） |
| 69 张 PNG 规格 | 69/69 存在、PNG 可解码、375×200、RGB、无透明、精确 40 色、非空白、非损坏 |
| `cards.json.art` | 69/69 为 `assets/art/cards/<id>.png` 且文件存在；全仓 `art` 字段 **122**、`assets/art/cards` PNG **122**、全部有效、无重复/外部路径 |
| 来源/自检材料 | 8 份 `SOURCES.md` 覆盖 **69/69**；`compare_<id>.png` **69/69**；各批 `batch_contact_sheet.png` 均在（UGM `unblocked_contact_sheet.png` 已更新为 3 张解 block 卡：`ugm_spark_ray`、`amoeba_overflow`、`ugm_r1_missile`） |
| blocked 状态 | 6/6 无 `art`、无卡图文件、无 compare；仅在 SOURCES 记录 blocked 原因；`blocked_anomalies=[]` |
| 既有 11 基线 | 8 张 hash 未变；3 张授权替换 hash 仍与更新后 manifest 一致，旧图备份 hash = 替换前基线；`BASELINE_MANIFEST mismatches=[]` |
| 上一轮 68 张稳定性 | 逐一比对 QF1 清单：**68/68 完成卡文件 SHA-256 全部未变**；仅 `ugm_r1_missile` 由 blocked→completed 新增 |
| `--final` 门禁 | exit 1（预期）；`existing=69`、`pending=0`、`expected_blocked=6`、`nonblocked_failures=0`、`blocked_anomalies=0`、`complete=false` |
| 数据/其他字段 | `cards.json` 卡牌 247、art 122；相对 CHESTER 基线除 58 个 art 外仅 6 个既有 BAL-Q1 数值字段差异，机体仅 `jet_vtol.assist`（BAL2-Q）；无其他本轮新增字段改动；外部 WIP 未回滚 |
| 临时清理 | R-1 补漏的 `assets/ref/cardart-ugm-unblock` 在 QA 初检（约 13:58）已不存在、`assets/raw` 无 `cardart-*`；但 **14:00 复核时 art-3 正在并行制作**，`assets/ref/cardart-ugm-unblock/` 重新出现（`Laser-Gun.jpg`、`Space_7.png` 等，mtime 13:59:08–43）——属新进行中的素材，非 R-1 残留，QA 未删除/改动他人 WIP；`.tmp/art3try` 不存在；`tools/__pycache__` 空；历史旧 raw 文件未动 |
| 回归 | engine **407/407**、engine+update+scenario **437/437**、backup **15/15**、daily **8/8**、chester-data-check **299/299**、浏览器冒烟 exit 0 无运行时报错 |
| 浏览器 17321/URL | `tests/browser-smoke.mjs`：`✔ 无运行时报错`、`✔ 冒烟测试通过`；新图 URL `GET /assets/art/cards/ugm_r1_missile.png` → 200 `image/png` 38660 B；页面 `GET /?still=1` → 200；结束已恢复 tracked `shots/smoke`，无 17321/9333 监听、无本批 Chrome 残留 |

## 2. 本轮增量：`ugm_r1_missile` 解 block

| 项目 | 结果 |
|---|---|
| 最终文件 | `assets/art/cards/ugm_r1_missile.png`（375×200 / RGB PNG / 40 色，38660 B，SHA-256 `be650feb3c2c2e76c14730c6fb258d71913cb6f72becae298da6353c5e29e556`，与 SOURCES §10.1 记录一致） |
| 数据接线 | `data/cards.json` 的 `ugm_r1_missile.art = "assets/art/cards/ugm_r1_missile.png"`；其他字段与 QF1 相同（仅新增 art） |
| SOURCES | `card_art_samples/ugm/SOURCES.md` §10（新增第二轮补漏记录）；覆盖 `ugm_r1_missile` |
| compare | `card_art_samples/ugm/compare_ugm_r1_missile.png`（官方参考① R-1 剧照 + 参考② Space 7 交叉 + 成品 2×/1:1/58px）；`unblocked_contact_sheet.png` 更新为 3 张解 block 卡 |
| 官方来源 | Fandom Ultraman Wiki `File:R1 Missile.png`（1610×1208，第23话 R-1 于海边发射场发射的官方剧照：白色多级弹体 + 蓝色环带 + 助推器、发射架/烟雾/水面倒影；图内无人物/字幕/水印）；该文件唯一使用页面为 `UGM (Utility Government Members)`，图库说明 `R1 Missile`，对应 UGM 的 R1ミサイル（拦截被宇宙阿米巴占据的 Space 7 的多级重型导弹）；上传者 Mrmarkertw，2024-04-25。交叉参考 `File:Space 7.png` 仅用于确认拦截对象，不进入成品像素 |
| 排除的错误候选 | `Missile R-1 2.png` / `Missile R-1 3.png` 经 API `imageusage` 核对使用页面均为 **TDF（1966《奥特曼》）** 的 Planet-Attack Missile R-1，**未采用**；lead 提供的 `LASER-GUN.png` 实为 **MAT 的 Laser Gun SP-70**，不是 UGM Riser Gun，**未采用**（`ugm_laser_gun`/`ugm_flame_gun` 仍 blocked） |
| 视觉抽检 | 已看 `compare_ugm_r1_missile.png`：官方白/蓝 R-1 弹体、发射架、山坡/水面与成品对应，无人物/水印/文字；黄昏蓝调、尾焰/激波环/在途虚线轨迹/3 处目标锁定标记为程序合成演出；SOURCES 已披露“官方剧照为白天发射瞬间，在途画面/黄昏色调是程序演出；弹体/发射架/场景原像素未重绘” |

## 3. 基线/授权替换与既有资产稳定

- 3 张授权替换（`hawk_air_combine`、`tornado`、`tornado_three`）新 hash 与 `baseline-manifest.json` 一致；旧图备份 `hawk/legacy_hawk_air_combine.png`、`legacy-guts/legacy_tornado.png`、`legacy-guts/legacy_tornado_three.png` 的 hash 仍等于替换前基线（`5de21fa8d81d` / `ebb31ff13069` / `cbc1cdc2e985`）。
- 其余 8 张既有卡 hash 未变：`abylock_missile`、`delac_cannon`、`full_salvo`、`hyper_strike_vanisher`、`mega_cannon_vanisher`、`strike_vanisher`、`ultimate_vanisher_charge`、`ultimate_vanisher_shot`。
- 上一轮 68 张完成卡逐一 hash 比对：**全部未变**；`ugm_r1_missile` 从 blocked 转为完成；新 `ugm_r1_missile` 是唯一新增完成图。当前 tracked 修改的 art 仍仅为 3 张授权替换图；其余旧图未改。
- 替换前 manifest 备份仍为 `baseline-manifest-pre-qf.json`；`baseline-replacement-check.json` 保留。

## 4. 数据与接线

- `data/cards.json`：卡牌 247；`art` 字段 **122**（64 旧 + 58 新）；`assets/art/cards` PNG **122**；路径全部存在、无重复、无外部路径；6 张 blocked 均无 art/文件/compare。
- 相对 CHESTER 基线 7516432：`cards.json` 差异 = **58 个 art 字段** + **6 个非 art 字段**（仅 `strong_beam.text/effects`、`twin_cannon.text/effects`、`detonator.cost`、`hurricane_fan.cost`，既有 BAL-Q1 数值卡）；机体仅 `jet_vtol.assist`（BAL2-Q 既有改动）。未发现本轮新增的 art 以外字段改动；外部 WIP 保留未回滚。详见 `data-integrity.json`、`full-inventory.json`。
- 更新 QA 自有脚本：`tests/chester-data-check.mjs` 的 art 期望 121→122（标签改为“64 基线 + 58 新接线；6 blocked 未接线”），其余允许清单/校验逻辑不变，**299/299 pass**；`tests/mech-special-art-check.py` 的 `EXPECTED_BLOCKED` 7→6（移除 `ugm_r1_missile`），其余校验不变。

## 5. 来源/贴合性复核（本轮与累计）

- **R-1**：本轮已逐张查看 compare 与 unblocked 总览；官方依据明确为 UGM 页面 `R1 Missile.png`；排除 TDF R-1 与 MAT 枪误代。R-1 已解除 blocked，完成 69/75。
- **UGM 前两张补漏口径仍成立且未变**：`ugm_spark_ray` 用官方 Space 7 剧照 + 程序电光（无官方同名“电光棒射线”武装）；`amoeba_overflow` 用官方アメーザ剧照 + 程序黏菌/污染波纹（无独立官方“外溢阿米巴”形态）；二者 hash 与 QF1 相同，SOURCES 已记录未确认点；若严格按卡名/独立形态口径可退回 blocked（需 lead 确认）。
- **3 张授权替换**：`hawk_air_combine`（Bandai No.13 3機合体官方图）、`tornado`（Bandai 2024 GUTS Eagle 合体官方图）、`tornado_three`（官方 α/β/γ 单机商品图）；对比表与 SOURCES 如实记录旧图问题、旧图备份、重新制作、光束为演出级（官方未给清晰光束造型）；见 `hawk/SOURCES.md` §8、`legacy-guts/SOURCES.md`。
- **MAC/XIG 与 MAT/TAC/ZAT 已知不足点**（QF 已复核，本轮未变）：MAC 1974 タカトク官方授权合金玩具/2020 Bandai ガシャポン官方图，XIG Adventure/Siren 7500 为 omochagura 的 Bandai 官方商品实拍；`red_flash` 低清 F-4、`aerial_flip`/`photon_beam` 近景不全、`box_missile`/`grapple` 简化演出、TAC_Falcon 俯视旋转等均在 SOURCES §6 如实披露；本轮 68 张 hash 未变，未新增或隐藏问题。
- 人工抽检累计：ART-Q1 17 张 + ART-QF 12 张 + QF2 新增 R-1 1 张 = **30/69 张完成卡**逐张并排复核；其余 39 张仅通过全量自动化规格/来源/compare 文件校验与总览核对，未逐张打开 compare。QA 只读本地材料，未联网逐条抓取官方 URL。

## 6. 回归与冒烟

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `node tests/chester-data-check.mjs` | 0 | **299/299 pass** |
| `node --test tests/engine.test.mjs` | 0 | **407 tests / 407 pass / 0 fail** |
| `node --test tests/engine.test.mjs tests/update.test.mjs tests/scenario.test.mjs` | 0 | **437 / 437 pass / 0 fail** |
| `node --test tests/backup.test.mjs` | 0 | **15 / 15 pass** |
| `node --test tests/daily.test.mjs` | 0 | **8 / 8 pass** |
| bundled Python `tests/mech-special-art-check.py --final --baseline-manifest ...` | 1 | **仅 expected blocked 6**；`nonblocked_failures=0`、`blocked_anomalies=0`、`complete=false`、`existing=69`、`pending=0` |
| bundled Python `tests/mech-special-art-check.py --baseline-manifest ...` | 0 | `existing=69`、`expected_blocked=6`、`BASELINE_11_MATCH=yes`、`mismatches=[]` |
| 浏览器：临时 `serve.py 17321` + `node tests/browser-smoke.mjs` | 0 | `✔ 无运行时报错`、`✔ 冒烟测试通过`；另验证 PNG URL 200 `image/png` 38660 B、页面 200；已恢复 `shots/smoke`，无残留服务/Chrome |

说明：`tests/mech-special-art-check.py` 为 `.py`，本机用 bundled Python（系统 Python 缺 Pillow）；`--final` 的 6 个失败均已归类 expected blocked，不与非 blocked 失败混算。

## 7. 风险与遗留（只报告，不改动）

1. **仍 blocked 6 张**：`ugm_laser_gun`、`ugm_flame_gun`、`missile_cluster`、`mac2_separate`、`mac2_wide_strike`、`xig_space_laser`；所需官方材料见 `blocked-6.md`（R-1 已解；lead 提供的 `LASER-GUN.png` 属 MAT、非 UGM Riser Gun；TDF R-1 未用）。
2. **`delac_cannon` 卡名/武器归属既有问题**：旧图表现官方 GUTS Wing 2 的デキサスビーム（飞燕二号），而“デラック砲”官方属于 Artdessei（雅格迪斯号）；lead 决定暂不改名/不换图/不换对象，需在最终上报用户时说明。
3. **`assets/art_hd/sperio.png` 旧立绘与官方 SGM-09 不符**：新 `spark_cannon` 已用 SGM-09 官方商品照，旧立绘未改；属既有资产问题。
4. **`yagdrasil` 命名差异**：项目 id/中文“雅格迪斯号”对应官方 Artdessei，既有立绘印字 ARTDESSEI；`max_cannon` 等沿用该官方立绘，未调命名。
5. **Hawk 一号改/三号改无独立官方造型**：`hawk_missile` 沿用 Hawk 3 官方本体，`hawk_high_laser`/`hawk_separate` 适用于一号改并沿用 Hawk 1 官方本体；SOURCES §5.1 明示不宣称独立官图，需 lead/content 确认项目口径。
6. **UGM 解 block 3 张的演出/形态口径**：`ugm_r1_missile` 官方剧照是白天发射瞬间，成品为黄昏蓝调 + 在途轨迹/目标标记的演出；`ugm_spark_ray` 无官方同名武装、“电光棒射线”为演出；`amoeba_overflow` 无独立官方“外溢阿米巴”形态、以官方アメーザ表现；SOURCES §9.2/§10.1 均已披露。若严格按卡名/独立形态/白天原色口径，需 lead 裁定。
7. **来源等级限制**：XIO Fandom 官方 CG 透明渲染、SSSP 2017 官方商品模型图、Hawk 2017 官方商品图、UGM 部分 Fandom 剧照/HMA/Fujimi 商品图、MAC 1974 官方授权玩具/2020 商品图、MAT/TAC/ZAT 含 Fandom 官方剧照/透明渲染及低清近景、`heavy_anesthetic`/`spark8_cover` 未画武器本体、`mars133_hoist` 的 `Mars_133.png` 上传来源未确认、各卡光束/特效为演出级；详见各 SOURCES §6 与本报告 §5。
8. **`dist/` 仍为旧构建**：`dist/data/cards.json` 仍 241 卡 / 58 art（源码 247 / 122）；未重建，发布前需 release 重新构建；不直接分发旧 `dist`。

## 8. Git/清理/文件边界

- QA 本轮**未修改任何产品代码、`data/**`、`js/**`、`assets/**` 美术或回归测试逻辑**。QA 改动/新增仅：
  - `tests/mech-special-art-check.py`（expected blocked 7→6；允许 blocked 分类与授权替换/备份校验）；
  - `tests/chester-data-check.mjs`（QA 自有审计脚本：art 期望 121→122；其余不变）；
  - `shots/art-specials/final/**` 本轮证据与 `art-qf1/**` 归档；`shots/art-specials/baseline-manifest.json` 仍与 ART-QF 更新后的 3 张授权替换 hash 一致（无需再改）。
- `shots/smoke` 冒烟后已恢复 tracked 文件（`git status --short -- shots/smoke` 为空）；无 17321/9333 监听、无本批 Chrome 残留。R-1 补漏的 ref 目录曾于初检时不存在；14:00 复核时 art-3 的 `assets/ref/cardart-ugm-unblock/`（Laser-Gun/Space_7 等，13:59 写入）正在并行进行，`assets/raw` 无 `cardart-*`；QA 未动该目录，待 art-3 收尾清理。
- 外部 WIP（`README.md`、agents 文档、`data/{bonds,cards,config}.json`、`js/core/*`、`js/ui/screens/codex.js`、`tests/balance.mjs`、`tests/engine.test.mjs`、切斯特资产/脚本等）未被回滚或覆盖；未提交 Git。

## 9. 证据索引（`shots/art-specials/final/`）

- 报告/清单：`ART-QF2-final-report.md`、`blocked-6.md`、`full-inventory.md`、`full-inventory.json`、`data-integrity.json`
- 自动审计：`mech-special-art-final.txt` / `.json`、`mech-special-art-baseline-post-qf2.txt`、`inventory-and-integrity-summary.txt`
- 基线/替换：`baseline-manifest-pre-qf.json`、`baseline-replacement-check.json`、`../baseline-manifest.json`
- 回归：`ART-QF2-chester-data-check.txt`、`ART-QF2-engine.txt`、`ART-QF2-npm-test-equiv.txt`、`ART-QF2-backup.txt`、`ART-QF2-daily.txt`、`ART-QF2-browser-smoke.txt`
- 归档的上一轮 QF：`art-qf1/ART-QF-final-report.md`、`art-qf1/blocked-7.md`、`art-qf1/full-inventory.*`、`art-qf1/mech-special-art-final.*`、`art-qf1/ART-QF-*.txt` 等（完整保留可追溯）
- 历史：`../art-q1/ART-Q1-stage-review.md`、`../baseline-audit.md`、`../QA-plan.md`
