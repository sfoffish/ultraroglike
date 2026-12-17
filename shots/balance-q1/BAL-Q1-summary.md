# BAL-Q1 · 四卡数值调整复核记录（QA）

范围：content BAL-01 对 `data/cards.json` 的四卡调整；QA 仅同步 `tests/engine.test.mjs` 一处旧费用断言并执行回归/平衡/数据核对。未改数据、引擎、UI、其他卡、文档；未提交 Git。

## 1. 测试同步

- `tests/engine.test.mjs`（乡秀树 `mat_salute` 测试，约 2716 行）：
  - 旧：`assert.equal(b.costOf(inst), 2, '平时 2 费');`
  - 新：`assert.equal(b.costOf(inst), 3, '平时 3 费');`
  - 原因：`hurricane_fan` 的 `cost` 由 2 改为 3；同测试的 `fuel=1 → costOf(inst)===1`（「向勇敢的MAT战士致敬」压缩到 1 费）行为断言保持不变，仍通过。
- 其余检索：`strong_beam`/`twin_cannon` 仅在 `tests/scenario.test.mjs` 的补给池存在性列表出现（无旧数值断言）；`engine.test.mjs` 无直接引用。`hurricane_fan` 其余用例使用动态卡面伤害、`energy=6`（新费用 3+酸液弹 2=5 仍足够）、预览测试 `energy=3`（仍可支付 3 费）；`detonator` 测试使用 `energy=5`。无需改动其他断言。

## 2. 四卡数据独立核对（22/22 PASS）

| 卡 | 核对结果 |
|---|---|
| `strong_beam` 强力光束 | `effects=[{type:"damage",amount:9}]`；`text="造成 9 点光线伤害。"`；`cost=1`、`damageType=light`、`type=attack`；相对 HEAD 仅 `text` 中 `13→9` 与 `effects[0].amount 13→9`，其余字段完全一致 |
| `twin_cannon` 双联装炮 | `effects=[{type:"damage",amount:6,times:2}]`；`text="造成 6 点伤害，共 2 次。"`；`cost=1`、`damageType=firepower`、`type=attack`；相对 HEAD 仅 `text` 中 `7→6` 与 `amount 7→6`，`times` 仍 2，其余字段完全一致 |
| `hurricane_fan` 飓风旋扇 | `cost=3`（HEAD 为 2）；`effects`/`text`/`damageType=physical`/`type=attack` 等未变 |
| `detonator` 引爆器 | `cost=2`（HEAD 为 1）；`effects=[{type:"detonator"}]`/`text`/`type=skill` 等未变 |

- `data/*.json` 全部可解析；`buildDatabase` 无警告；卡牌总数 247、id 唯一。
- 相对 HEAD：仅新增 6 张切斯特卡 + 四卡目标字段变化；其余旧卡全部深度一致。

## 3. 回归结果（命令与退出码）

| 命令 | 结果 |
|---|---|
| `node --test tests/engine.test.mjs` | exit 0；406 tests / 406 pass / 0 fail / 0 skipped |
| `node --test tests/engine.test.mjs tests/update.test.mjs tests/scenario.test.mjs` | exit 0；436 / 436 pass / 0 fail |
| `node --test tests/backup.test.mjs` | exit 0；15 / 15 pass |
| `node --test tests/daily.test.mjs` | exit 0；8 / 8 pass |
| `node tests/final-boss-yagdrasil.mjs` | exit 0 |

原始输出：`BAL-Q1-engine.txt`、`BAL-Q1-npm-test-equiv.txt`、`BAL-Q1-backup.txt`、`BAL-Q1-daily.txt`、`BAL-Q1-final-boss.txt`、`BAL-Q1-card-check.txt`。

## 4. 平衡 sanity check（`tests/balance.mjs`，N=120，seed=1000）

命令（均在仓库根目录运行；JSON 另存同名 `.json`）：
- `node tests/balance.mjs 120 --seed 1000`（默认 daigo / T1 / passives first / glory normal / rescue off）
- `node tests/balance.mjs 120 --seed 1000 --passives all`（daigo / T1 五被动全开）
- `node tests/balance.mjs 120 --seed 1000 --host takayama_fujimiya --tier 4 --passives all`（典型已开放 host 参考）

| 口径 | 各幕通过率（%） | 通关率（%） | 结局 | 备注 |
|---|---|---:|---|---|
| daigo / T1 / 被动 first（默认） | 84.2 / 48.3 / 24.2 | 24.2 | victory 29、legacy_exit 79、event 2、forced_time 2、time 8 | 强制变身 81 次/胜 79 |
| daigo / T1 / 被动 all | 90.8 / 73.3 / 64.2 | 64.2 | victory 77、legacy_exit 41、event 2 | 强制变身 41 次/胜 41 |
| takayama_fujimiya / XIG T4 / 被动 all | 100 / 100 / 52.5 | 52.5 | victory 63、time 56、legacy_exit 1 | e3_final 119 战 52.9%；与 Q1 同期（BAL-01 前）参考 83.3% 相比 −30.8pp |

注：`takayama_fujimiya` T4 的「BAL-01 前」对照来自 Q1 证据 `shots/chester/balance/ref-takayama_fujimiya-T4.json`（同 N=120、seed=1000、glory normal、passives all、rescue off、无替身）；期间 `js/core/*`、`data/config.json`、`data/bonds.json` 等文件时间戳未变，仅 `data/cards.json` 与 `tests/engine.test.mjs` 在 BAL-01 时更新。该参考值大幅下降作为**观察项**上报 lead/content，未调整数据或阈值，不判定为测试失败。
