# CHESTER-Q1 平衡复跑记录（QA）

> 重要：himeya_jun / chigusa_ren 仍为锁定角色，本组 himeya_jun / chigusa_ren 数据全部来自 `--allow-locked --standin-ultra ultraman` 的**测试替身模拟**（正式使用初代 `ultraman` 单形态模板替代未实装的奈克瑟斯模板，仅在内存生效，不改正式数据/锁定/星评）。**替身模拟，不代表奈克瑟斯正式强度，也不能宣称奈克瑟斯正式平衡完成。**

## 参数

- 主矩阵：`glory normal`，`--passives all --rescue off --seed 1000 --top 10 --json`，每组 N=120。
- 第四幕：`glory hard`，同样的 N=120、passives/rescue/seed；himeya_jun/chigusa_ren 为 T4。
- 参考组：`takayama_fujimiya` 的 XIG T1–T4，`glory normal`，同 N=120/seed/passives/rescue，不带替身（使用正式盖亚模板）。
- 原始 JSON：`normal-<host>-T<t>.json`、`ref-takayama_fujimiya-T<t>.json`、`hard-<host>-T4.json`；汇总：`summary.json` / `summary.txt`。

## 结果（N=120，数值为 %）

| 组 | 难度 | 机体 | 过幕（1/2/3/4幕） | 通关率 | 结局 | 进入奥特曼阶段/胜 | ultraHp 实际治疗累计 |
|---|---|---|---|---|---|---|---|
| himeya_jun | normal | T1 突击型切斯特 | 80.8 / 70.8 / 51.7 / — | 51.7 | time 47、legacy_exit 9、victory 62、event 2 | 1261 / 1214 | 1871 |
| himeya_jun | normal | T2 突击型切斯特·合体 | 95.0 / 95.0 / 95.0 / — | 95.0 | victory 114、time 6 | 402 / 396 | 4982 |
| himeya_jun | normal | T3 百万加农炮切斯特 | 99.2 / 99.2 / 99.2 / — | 99.2 | victory 119、time 1 | 36 / 35 | 1442 |
| himeya_jun | normal | T4 超高音速强击型切斯特 | 92.5 / 89.2 / 70.8 / — | 70.8 | victory 85、time 27、legacy_exit 8 | 746 / 719 | 22439 |
| chigusa_ren | normal | T1 突击型切斯特 | 100 / 98.3 / 98.3 / — | 98.3 | victory 118、time 2 | 1086 / 1084 | 0 |
| chigusa_ren | normal | T2 突击型切斯特·合体 | 100 / 100 / 100 / — | 100 | victory 120 | 235 / 235 | 0 |
| chigusa_ren | normal | T3 百万加农炮切斯特 | 100 / 100 / 100 / — | 100 | victory 120 | 16 / 16 | 0 |
| chigusa_ren | normal | T4 超高音速强击型切斯特 | 100 / 100 / 100 / — | 100 | victory 120 | 19 / 19 | 4832 |
| himeya_jun | hard | T4 超高音速强击型切斯特 | 92.5 / 89.2 / 70.8 / 22.5 | 22.5 | victory 27、time 67、crash 18、legacy_exit 8 | 826 / 759 | 28235 |
| chigusa_ren | hard | T4 超高音速强击型切斯特 | 100 / 100 / 100 / 100 | 100 | victory 120 | 19 / 19 | 6314 |
| takayama_fujimiya（参考，非替身） | normal | XIG T1 | 40.8 / 23.3 / 5.8 / — | 5.8 | victory 7、legacy_exit 56、forced_time 43、time 12、event 2 | — | — |
| takayama_fujimiya（参考，非替身） | normal | XIG T2 | 46.7 / 24.2 / 7.5 / — | 7.5 | victory 9、time 17、legacy_exit 61、forced_time 33 | — | — |
| takayama_fujimiya（参考，非替身） | normal | XIG T3 | 71.7 / 49.2 / 22.5 / — | 22.5 | victory 27、time 23、forced_time 15、legacy_exit 52、event 3 | — | — |
| takayama_fujimiya（参考，非替身） | normal | XIG T4 | 100 / 100 / 83.3 / — | 83.3 | victory 100、time 20 | — | — |

## 纵向 / 横向 / 参考比较

- **himeya_jun 纵向（normal）**：T1 51.7 → T2 95.0 → T3 99.2 → **T4 70.8**；T4 明显低于 T2/T3，未呈单调递增。T4 的 e3_final 战斗 102 战 85 胜（83.3%，17 次终局）、`legacy_exit` 8、`time` 27；T3 的 e3_final 为 119 战 119 胜。T4 的 3% 机体胜利治疗/每回合 +20% 条件（仅燃油=1）依赖 AI 行为，T4 需要先打充能再打射击，而现有 `score()` 不识别 `boostIfSelfStatus`、`boostAmount`、`consumeSelfStatus` 等条件字段，且 T3 的两张「百万加农突击射线」（36 伤、无视 50% 护盾）在防守/穿透上可能更适配当前 AI。属于模拟器偏好 + 卡组/机体组合的混合原因，不能据此断言正式奈克瑟斯强度。
- **chigusa_ren 纵向（normal）**：T1 98.3 → T2/T3/T4 均 100，接近天花板，无法区分 T2–T4 差异；T1 相比其他档更低但已极高。
- **横向（同阶同替身同种子 normal）**：T1 51.7 vs 98.3（差 −46.6pp）；T2 95.0 vs 100（−5.0pp）；T3 99.2 vs 100（−0.8pp）；**T4 70.8 vs 100（−29.2pp）**；hard T4 22.5 vs 100（−77.5pp）。T1 全队卡组相同，差距主要来自保留的人间体被动集合（千树怜的拉斐尔伤害减免、星空之鸟等 vs 姬矢准的被动）与当前 AI 决策，不是 T1 机体数据本身；T4 差距还可能叠加 T4 卡组差异/充能 AI 评分缺陷。
- **参考组（不同正式模板/被动，混杂因素大）**：同 normal 下 XIG T1–T3 通关率 5.8/7.5/22.5 明显低于切斯特；XIG T4 83.3 高于 himeya_jun T4 70.8（−12.5pp），低于 chigusa_ren T4 100（+16.7pp）。由于参考组使用正式盖亚模板（非初代替身）、不同被动与机体，不能直接作因果结论。
- **第四幕最终 Boss（hard，T4）**：himeya_jun 在 e4_final（迪莫杰厄）67 战 27 胜，`clears[3]=70.8` 到达第四幕、最终通关 22.5%；chigusa_ren 在 e4_final 120 战 120 胜，第四幕通关 100%。两位均正常走完了第四幕最终 Boss 路径，但强度差异巨大。

## 结论与限制

- 本记录是 **测试替身模拟** 下的相对观察，不是正式奈克瑟斯平衡结论；不改 `starNote`/数据/锁定。
- 现有 `tests/balance.mjs` 的 AI `score()` 不理解充能/条件字段、也不理解 T4 燃油=1 特殊打法，可能低估 himeya_jun T4；`--passives all` 下保留被动差异显著，尤其 T1 横向大差距与机体无关。
- 按要求未擅自调整数据或阈值；出现明显纵向不递增（himeya_jun T4 < T3）与横向大偏差（T1/T4/hard），已完整上报 lead/content/engine 裁定。
- 引擎测试/独立验收已覆盖规则正确性；此处问题属于平衡/模拟口径层，不是规则功能错误。
