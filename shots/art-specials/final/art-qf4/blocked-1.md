# ART-QF4 · 唯一 blocked 卡清单与解 block 所需官方材料

> 相比 ART-QF3（4 blocked），`mac2_separate`、`mac2_wide_strike`、`xig_space_laser` 已解 block；**当前仅剩 `missile_cluster`（F-106战斗机）1 张 blocked**。旧版 `blocked-4.md` 已归档于 `art-qf3/`。

结论：**`missile_cluster` 无 `cards.json.art` 字段、无 `assets/art/cards/missile_cluster.png` 文件、无 `compare_missile_cluster.png`**（`tests/mech-special-art-check.py --final`：`blocked_anomalies=[]`、`expected_blocked=1`）。按 lead 口径不造图、不接线，不以普通 USAF F-106、同人图、SAMPLE 水印图、低清远景替代。

| 卡 ID / 卡名 | 持有者 | 当前 blocked 原因 | 解 block 所需官方材料 |
|---|---|---|---|
| `missile_cluster` / 导弹集群打击 | T1 F-106战斗机（`mac_f106`） | 已核查 Fandom MAC 图库、2024《ウルトラマンレオ MAC超兵器写真集》/Animageplus 样张、講談社 TELEMAGA MAC/第16话专栏、middle-edge、Ameblo、Yahoo 图搜等：MAC 侧官方商品仅 Maccy 1/2/3 等，2024 写真集目录/样张未见 F-106；剧中 F-106（或ミラージュIII改）仅文字设定与 500×333 远距离编队截图（F-106 仅几十像素、无轮廓/标识可辨），无清晰可抠官方本体；型号身份本身亦存疑。 | 满足以下任一官方材料即可重新评估：**(a)** 官方 2024《MAC超兵器写真集》中 F-106 清晰内页（合法清晰扫描/翻拍，非 SAMPLE 水印）；**(b)** 官方剧照/Blu-ray 第15/16话中红色 MAC F-106 清楚近景；**(c)** 官方设定图或官方商品/模型图，且能确认是剧中该机。附 URL/页码/图注/版权出处；需先确认型号（F-106 / ミラージュIII改）。拿到后做官方 F-106 本体 + 程序导弹集群发射/锁定；若官方无导弹单体设计，只做通用尾焰/轨迹并注明。 |

## 补充说明

- 本轮 `mac2_separate`、`mac2_wide_strike` 依据 Fandom 收录旧刊 MAC 页书页扫描 `File:MAC_IV.jpg`（页 11）/`File:MAC_III.jpg`（页 10），**原刊名/年份/版权未能确认**，已排除 2023《ウルトラメカ大全》/2024 写真集；仅从页 11 中部取 α/β 本体，未用合体拆解/同人 GK/含工作人员照片；风险详见 `ART-QF4-final-report.md` §2.1。
- 本轮 `xig_space_laser` 依据 Fandom `File:GUARD 7.png`（官方第36话 G.U.A.R.D. 对空间激光卫星剧照），**画面主体是官方卫星系统，不是 Phoenix 机体**；卡名“对空间激光系统”与系统对应，持有者仍 `xig_phoenix` 未改 data；口径详见报告 §2.2。
- 前几轮已解 block：UGM 5 张（`ugm_spark_ray`、`amoeba_overflow`、`ugm_r1_missile`、`ugm_laser_gun`、`ugm_flame_gun`；低清 Riser Gun 边界沿用）、`mac2_separate`、`mac2_wide_strike`、`xig_space_laser`。UGM 13/13、MAC+XIG 13/14。
- 美术全量口径：**74/75（美术部分通过、未全量完成）**；唯一未完成项为 `missile_cluster`，不影响已完成 74 张的验收结果。
