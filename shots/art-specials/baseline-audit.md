# ART-Q0 基线审计（全机体特有卡卡图 · 验收准备）

> 仅只读盘点/规格/来源记录审计，不改产品数据、引擎、UI、测试工具逻辑或美术资产。未完成批次不作最终结论。

## 1. 清单独立核对

按当前 `data/config.json` 独立收集 `mechs[].special` ∪ `mechs[].loadouts[*].special` ∪ `mechs[].variants[].id`（唯一化）：

| 项目 | 数量 | 说明 |
|---|---:|---|
| 去重后总清单 | **75** | 与 lead 计划一致 |
| `mechs[].special` 覆盖 | 71 | 含与 loadout/variant 重叠的卡 |
| `loadouts[*].special` 覆盖 | 3 | 其中 2 张仅由 loadout 提供：`ultimate_vanisher_charge`、`ultimate_vanisher_shot` |
| `variants[].id` 覆盖 | 5 | 其中 2 张仅由 variants 提供：`tornado_three`、`hawk_air_combine` |
| 唯一化构成 | 71 + 2 + 2 = 75 | 2 张 loadout-only + 2 张 variant-only |
| 已有 `cards.json.art` 且文件有效的卡 | **11** | 与 lead 盘点集合完全一致 |
| 缺失 `art`/待制作 | **64** | 与计划第一波 24 + 第二波 40 的并集逐一相等，无重复、无遗漏 |

- 计划第一波 24 张（A GUTS 8 + B 奥特飞鹰 8 + C XIO+科特队 8）与第二波 40 张（UGM 13 + MAC/XIG 14 + MAT/TAC/ZAT 13）逐项比对：`missingNotInPlan=[]`、`planNotMissing=[]`、`duplicates=[]`。
- 已有 11 张（与计划一致）：`delac_cannon`、`full_salvo`、`tornado`、`tornado_three`、`hawk_air_combine`、`abylock_missile`、`strike_vanisher`、`mega_cannon_vanisher`、`ultimate_vanisher_charge`、`ultimate_vanisher_shot`、`hyper_strike_vanisher`。
- 卡牌数据中 75 张卡均存在，无 blocked 缺失卡；所有现有 `art` 指向路径符合 `assets/art/cards/<id>.png`。
- 独立清单证据：`inventory-check.json` / `inventory-check.txt`。

## 2. 已有 11 张规格与数据接线

独立脚本 `tests/mech-special-art-check.py` 基线运行：**11/11 有效、0 broken、0 invalid、0 pending（既有范围）**；全部为 PNG、375×200、RGB、无 alpha/透明、精确 40 色、非空白；文件非空，`cards.json.art` 接线存在且路径正确。

| 卡 ID | 所有者/类别 | 规格 | SOURCES.md | 对比表（compare） |
|---|---|---|---|---|
| `delac_cannon` | 飞燕二号 special（旧卡） | 375×200 RGB 40 PNG | **无** | 无 |
| `full_salvo` | 雅格迪斯号 special（旧卡） | 375×200 RGB 40 PNG | **无** | 无 |
| `tornado` | 胜利神鹰号 special（旧卡） | 375×200 RGB 40 PNG | **无** | 无 |
| `tornado_three` | 胜利神鹰号 variant | 375×200 RGB 40 PNG | **无** | 无 |
| `hawk_air_combine` | 奥特飞鹰一号/一号改 variant | 375×200 RGB 40 PNG | **无** | 无 |
| `abylock_missile` | 切斯特 T1 loadout/special | 375×200 RGB 40 PNG | `card_art_samples/chester/SOURCES.md` | `compare_abylock_missile.png` |
| `strike_vanisher` | 切斯特 T2 | 375×200 RGB 40 PNG | 同上 | `compare_strike_vanisher.png` |
| `mega_cannon_vanisher` | 切斯特 T3 | 375×200 RGB 40 PNG | 同上 | `compare_mega_cannon_vanisher.png` |
| `ultimate_vanisher_charge` | 切斯特 T4 姬矢准 loadout-only | 375×200 RGB 40 PNG | 同上 | `compare_ultimate_vanisher_charge.png` |
| `ultimate_vanisher_shot` | 切斯特 T4 姬矢准 loadout-only | 375×200 RGB 40 PNG | 同上 | `compare_ultimate_vanisher_shot.png` |
| `hyper_strike_vanisher` | 切斯特 T4 千树怜 | 375×200 RGB 40 PNG | 同上 | `compare_hyper_strike_vanisher.png` |

文件哈希与规格已写入 `baseline-manifest.json`，供最终验收检查既有 11 张未被覆盖/改坏。

## 3. 已有来源材料与可确认缺口

### 3.1 切斯特 6 张（有来源记录，附带确认局限）

- 统一记录在 `card_art_samples/chester/SOURCES.md`（含最终路径、官方来源 URL/商品图、对比表清单、制作方法与未确认点），并有 `compare_<id>.png` 6 张与 `batch_contact_sheet.png`。
- 主参考为 Bandai 2024「ウルトライドクロニクル ハイパーストライクチェスター」官方新闻稿商品图（`https://www.atpress.ne.jp/news/399136` 等），不是剧照/设定稿扫描。
- `SOURCES.md` §6 自述的局限（非本轮新增，最终验收仍需 lead/content 知悉）：与 2004 道具/剧中 CG 可能有细微差异；`Hyper Strike Vanisher` 与「超级突入射击」的对应关系未能由官方资料完全确认；阿比洛克导弹单体为简化发光弹形；光束/碎片/电弧为程序合成演出。

### 3.2 旧 5 张（可确认的官方来源缺口）

仓库内未找到下列 5 张的逐卡 `SOURCES.md` 或 `compare_<id>.png`；`card_art_samples/` 当前仅含 `chester/`。README 仅记录 2026-12-15 实装 3 张修正后的特有卡（`delac_cannon`/`full_salvo`/`tornado`），但所引用的 `card_art_samples/regular_contact_1.png`、`regular_contact_2.png` 当前均不存在：

- `delac_cannon`（德拉克炮）
- `full_salvo`（全弹发射）
- `tornado`（龙卷雷鸣）
- `tornado_three`（三机齐射，variant）
- `hawk_air_combine`（空中合体，variant）

因此当前只能确认这 5 张“文件规格与数据接线有效”，**无法从仓库现有材料确认其官方参考来源**。本轮不改旧图；建议后续由 art 补来源/对比记录，或由 lead/content 明确这批既有图是否沿用旧有制作依据（尤其是“100% 贴合原著”的最终交付口径）。其余 64 张尚未制作，来源与对比表均待制作；当前不计为失败。

## 4. 当前状态

- 基线脚本：`RESULT PASS checks failed=0 warnings=1`（warning 即旧 5 张无 SOURCES.md）；`existing_valid=11`、`pending=64`、`existing_with_source=6/11`、`pending_with_source=0/64`、`existing_with_compare=6/11`。
- 尚未验收：全部 64 张新图（待制作/接线）；最终验收须在全部完成并接线后按 `QA-plan.md` 执行。
