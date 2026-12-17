# CHESTER-Q2 被动隔离诊断（QA）

> 全部为测试替身模拟：`--allow-locked --standin-ultra ultraman`（仅内存生效，正式数据/锁定/星评/starNote 未改）。**替身模拟，不代表奈克瑟斯正式强度**；本诊断不改 Q1 结论/数据/阈值。

## 参数

- 主组：`glory normal N=120 --passives first --rescue off --seed 1000 --allow-locked --standin-ultra ultraman --json`，himeya_jun / chigusa_ren 各 T1–T4。
- 补充：两位 T4 `glory hard N=120 --passives first --rescue off --seed 1000 --allow-locked --standin-ultra ultraman --json`。
- `--passives first` 实际只启用第一条被动：himeya_jun = `war_camera`（每回合 25% 获得 1 层战术分析）；chigusa_ren = `prometheus_son`（免疫情报透明）。两人后续的既有被动（含千树怜的拉斐尔、星空之鸟、生命的倒计时、竭尽全力的呐喊；姬矢准的疗伤石之翼、与宿命战斗、这份力量、光是纽带）均未启用。

## 结果（N=120，数值为 %）

| 组 | 难度 | 机体 | 各幕通过率 | 通关率 | 结局 | 进入奥特曼/胜 | ultraHp 治疗累计 | Q1 全被动通关率对比 |
|---|---|---|---|---|---|---|---:|---:|
| himeya_jun | normal | T1 | 79.2 / 50.0 / 20.0 | 20.0 | victory 24、time 53、legacy_exit 37、forced_time 3、event 3 | 1317 / 1261 | 1193 | 51.7 |
| himeya_jun | normal | T2 | 90.8 / 88.3 / 85.0 | 85.0 | victory 102、time 14、legacy_exit 3、event 1 | 506 / 492 | 4626 | 95.0 |
| himeya_jun | normal | T3 | 99.2 / 99.2 / 98.3 | 98.3 | victory 118、time 1、legacy_exit 1 | 65 / 64 | 1199 | 99.2 |
| himeya_jun | normal | T4 | 87.5 / 79.2 / 59.2 | 59.2 | victory 71、time 32、legacy_exit 14、forced_time 2、event 1 | 872 / 838 | 21140 | 70.8 |
| chigusa_ren | normal | T1 | 65.0 / 40.0 / 9.2 | 9.2 | victory 11、time 74、legacy_exit 33、forced_time 1、event 1 | 1210 / 1135 | 206 | 98.3 |
| chigusa_ren | normal | T2 | 90.8 / 89.2 / 80.8 | 80.8 | victory 97、time 22、legacy_exit 1 | 567 / 545 | 36 | 100.0 |
| chigusa_ren | normal | T3 | 100 / 100 / 100 | 100.0 | victory 120 | 91 / 91 | 0 | 100.0 |
| chigusa_ren | normal | T4 | 100 / 100 / 99.2 | 99.2 | victory 119、time 1 | 93 / 92 | 11023 | 100.0 |
| himeya_jun | hard | T4 | 87.5 / 79.2 / 59.2 / 5.8 | 5.8 | victory 7、time 72、crash 23、legacy_exit 14、forced_time 2、event 2 | 944 / 870 | 25926 | 22.5 |
| chigusa_ren | hard | T4 | 100 / 100 / 99.2 / 55.8 | 55.8 | victory 67、time 46、crash 6、event 1 | 201 / 155 | 15347 | 100.0 |

补充最终 Boss 明细：normal T4 himeya_jun `e3_final` 85 战 71 胜（83.5%），chigusa_ren T4 `e3_final` 120 战 119 胜（99.2%）；hard T4 himeya_jun `e3_final` 85 战 71 胜（83.5%）、`e4_final` 47 战 7 胜（14.9%），chigusa_ren `e3_final` 120 战 119 胜（99.2%）、`e4_final` 112 战 67 胜（59.8%）。

## 诊断结论

1. **T1 全被动组的大横向差距主要来自后几项既有被动，而非 T1 新机体/卡牌**：全被动 normal T1 为 himeya_jun 51.7% vs chigusa_ren 98.3%（−46.6pp）；仅第一条被动时变为 himeya_jun 20.0% vs chigusa_ren 9.2%（+10.8pp，方向反转），两者都处于低通关区间。后几项被动（尤其千树怜的拉斐尔等防御/输出被动）把千树怜 T1 通关率抬高了 89.1pp，而 himeya_jun 仅提高 31.7pp。T1 机体卡组/属性两人完全相同，因此 T1 横向差距不能归因于 T1 机体/专属卡。
2. **T4 的横向大差距在只启用第一条被动时仍存在**：normal T4 himeya_jun 59.2% vs chigusa_ren 99.2%（−40.0pp）；hard T4 5.8% vs 55.8%（−50.0pp）。两条第一条被动都是弱功能型被动（war_camera vs prometheus_son），差异不足以解释 40–50pp；主要指向 T4 专属卡组差异（姬矢准的终极射线充能+射击 vs 千树怜的超级突入射击×2）及/或现有平衡 AI 对充能/条件字段的评分缺陷，而非后续既有被动。
3. **himeya_jun T4 低于 T3 的纵向不递增在只启用第一条被动时仍存在**：normal 下 T3 98.3% → T4 59.2%（全被动时 99.2% → 70.8%），因此并非后几项既有被动造成，主要落在 T4 专属卡组/机体机制与 AI 评分的交互上（现有 `score()` 不识别 `boostIfSelfStatus/boostAmount/consumeSelfStatus` 等条件字段，且 himeya_jun 的 T4 需要充能铺垫，T3 的两张 36 伤/无视 50% 护盾卡在当前 AI 下更直接）。
4. 后几项既有被动对强度的贡献：chigusa_ren T1 +89.1pp、T2 +19.2pp、T4 normal +0.8pp、T4 hard +44.2pp；himeya_jun T1 +31.7pp、T2 +10.0pp、T3 +0.9pp、T4 normal +11.6pp、T4 hard +16.7pp（全被动 − 仅第一条被动，均为通关率）。`prometheus_son` 的首被动条件下 chigusa_ren T1–T4 为 9.2 → 80.8 → 100 → 99.2，仍有 T2 低点/T4 略低，但仅首被动时 T1/T2 的绝对强度显著低于全被动组，说明“拉斐尔等后续被动”是 T1 横向差距的主要来源。
5. 本诊断仅用于定位差距来源；结论仍为 Q1 已上报的“平衡验收项未达成/需 lead 裁定”，不调整数据、阈值或 starNote。
