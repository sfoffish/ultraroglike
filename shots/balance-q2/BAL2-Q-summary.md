# BAL2-Q · 火星133 追击几率 25%→5% 独立复核记录（QA）

范围：`jet_vtol` 协战 `mars133` 触发概率 25%→5%。QA 未改产品代码/数据/测试（本次无旧断言需要同步）；仅新增本目录证据。未提交 Git。

## 1. 实现与文案一致性核对

- `js/core/battle.js` 与 HEAD 对比，`mars133` 相关差异仅为：
  - `tryMars133()` 阈值 `this.rng.next() * 100 >= 25` → `>= 5`；
  - 两处注释 `25%` → `5%`（`playCard` 多段调用处约 2104 行、`tryMars133` 上方约 3177 行）。
  - 其余逐行一致：`assistId() !== 'mars133'` 返回、`!target || target.alive === false` 返回、`dealDamage(target, 4, { attack: true, type: 'physical', sources: ['火星133'] })` 均为 4 点物理；调用条件 `if (hits > 1 && t.alive) this.tryMars133(t);` 不变（仅多段卡每段调用）。
- `data/config.json`：`jet_vtol.assist.id = "mars133"`，`assist.desc = "使用多段攻击卡时，每段攻击有 5% 几率触发火星133追击，造成 4 点物理伤害。"`（与 HEAD 对比仅 25%→5%）。
- `agents/ultraroglike/knowledge.md` 第 142 行：`mars133` 记为“多段卡每段 5% 追击 4 物理”；同行的 `torpedo`“单卡 >25 伤给 3 炮火”保留未动。
- 源码/数据/文档/测试范围检索：`火星133`/`mars133` 无 25% 旧值残留；`tests/engine.test.mjs` 旧测试注释已同步为 5%。
- **发现（仅报告，不在授权修改范围）**：构建产物目录 `dist/` 仍是旧值：
  - `dist/data/config.json:2275` 仍为 `25%`；
  - `dist/js/core/battle.js:2015/2914` 仍为 `25%`，`tryMars133` 仍 `>= 25`。
  - `dist/` 未跟踪（`git ls-files -- dist` 计数 0），未修改；最终发布/打包前需由 release 重新构建，避免 APK/Web 包带旧 25% 行为与文案。

## 2. 测试边界与独立验证

- `tests/engine.test.mjs:3600` 新增用例 `喷气威托·火星133：追击概率 5% 边界（rng 0.04 触发、0.05 不触发），仍为 4 点物理伤害`：
  - 固定 `b.rng.next = () => 0.04` → 触发，目标 4 点损耗且有 `mars133` fx；
  - 固定 `b.rng.next = () => 0.05` → 不触发，损耗 0 且无 fx。
  - 不是只测 0/0.99；`0.04×100=4<5`、`0.05×100=5>=5`，正好覆盖比较符边界。
- QA 独立探测（不依赖 engine 测试）：`0.04` 触发、`0.049999` 触发、`0.05` 不触发、`0.050001` 不触发、`0.99` 不触发；触发时仅 1 个 `amount=4,type=physical,sources=['火星133']` 伤害事件。共 14 项检查全过。
- 本次无需修改 `tests/engine.test.mjs`（旧断言均已兼容 5% 阈值且注释已同步）；未改任何测试文件。

## 3. 回归（命令与结果）

| 命令 | 结果 |
|---|---|
| `node --test tests/engine.test.mjs` | exit 0；**407 tests / 407 pass / 0 fail / 0 skipped** |
| `node --test tests/engine.test.mjs tests/update.test.mjs tests/scenario.test.mjs` | exit 0；**437 / 437 pass / 0 fail** |
| `node --test tests/backup.test.mjs` | exit 0；**15 / 15 pass** |
| `node --test tests/daily.test.mjs` | exit 0；**8 / 8 pass** |
| `node tests/final-boss-yagdrasil.mjs` | exit 0 |

原始输出：`BAL2-Q-engine.txt`、`BAL2-Q-npm-test-equiv.txt`、`BAL2-Q-backup.txt`、`BAL2-Q-daily.txt`、`BAL2-Q-final-boss.txt`、`BAL2-Q-source-check.txt`。

## 4. 平衡 sanity check（`tests/balance.mjs`，N=120，seed=1000）

```powershell
node tests/balance.mjs 120 --host hayata --tier 3 --passives all --rescue off --seed 1000
node tests/balance.mjs 120 --seed 1000
```

| 口径 | 各幕通过率（%） | 通关率（%） | 结局 | 备注 |
|---|---|---:|---|---|
| hayata / jet_vtol / 被动 all | 94.2 / 75.8 / 67.5 | **67.5** | victory 81、event 5、legacy_exit 34 | 强制变身 34 次/胜 34；喷气威托所在 T3 |
| daigo / falcon1 / 被动 first（默认） | 84.2 / 48.3 / 24.2 | **24.2** | victory 29、legacy_exit 79、event 2、forced_time 2、time 8 | 与 BAL-Q1 时默认 daigo JSON **完全一致**（无旧基线之外变化） |

- hayata T3 在仓库内无本次改动前的同口径（N=120、同 seed）历史基线可对照，故只记录当前 sanity 结果，不虚构旧值。
- 默认 daigo 对照文件：`shots/balance-q1/BAL-Q1-balance-default.json`（BAL-Q1 时同样 N=120/seed=1000）与本次 `BAL2-Q-balance-default.json` 深度一致。
- 原始文本/JSON：`BAL2-Q-balance-hayata-T3-all.{txt,json}`、`BAL2-Q-balance-default.{txt,json}`。

## 5. 结论

源码实现、配置文案、知识库、边界测试均一致且回归通过；本次未改数据/阈值、未改测试。唯一需发布侧关注项：`dist/` 构建产物仍为旧 25%，需重新构建后再交付；不改变当前源码验收结论。
