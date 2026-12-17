# ART-QF3 · 4 张 blocked 清单与解 block 所需官方材料

> 相比 ART-QF2（6 blocked），`ugm_laser_gun`、`ugm_flame_gun` 已用 UGM 条目官方低清 Riser Gun 道具照 `File:Laser-Gun.jpg`（250×188）+ 官方 Space 7 背景 + 程序演出解 block；**UGM 线 13/13 完成、0 blocked**。本轮仍 blocked **4 张（MAC 3 + XIG 1）**。旧版 `blocked-6.md` / `blocked-7.md` 已归档在 `art-qf2/` / `art-qf1/`。

结论：**4 张 blocked 均无 `cards.json.art` 字段、无 `assets/art/cards/<id>.png` 文件、无 `compare_<id>.png`**（`tests/mech-special-art-check.py --final`：`blocked_anomalies=[]`、`expected_blocked=4`）。按 lead 口径不造图、不接线，不以自由设计/同人/AI 重绘/GK 或合体图拆解冒充。以下为逐卡解 block 最低材料要求（沿用 `card_art_samples/mac-xig/SOURCES.md` §5/§6/§9）。

| # | 卡 ID / 卡名 | 持有者 | 当前 blocked 原因 | 解 block 所需官方材料 |
|---|---|---|---|---|
| 1 | `missile_cluster` / 导弹集群打击 | T1 F-106战斗机（`mac_f106`） | 未取得可确认的剧中 F-106 官方图像；2024 写真集样张无 F-106 页；型号身份本身存疑（F-106 vs ミラージュIII改）；无 Ultraman 官方商品；USAF 官方 F-106 照片也不能确认是剧中这架。 | **官方剧照或官方确认设定图**：剧中该机的清晰官方画面/设定图；或官方资料确认型号与造型（F-106 / ミラージュIII改），附出处。普通 USAF 照片/同人图不足。 |
| 2 | `mac2_separate` / 分离机动 | T2 麦基二号（`mac_2`） | 可确认的官方图只有**合体**形态（2020 Bandai ガシャポン俯视图、旧玩具合体照）；α/β 分离形态只有同人 GK「こみの工房 α・βセット」与带 SAMPLE 水印写真集样张。不得用合体图自行拆解冒充官方分离形态。 | **官方 Maccy 2 α/β 分离形态参考**：官方商品/设定图/清晰剧照（非 SAMPLE、非同人 GK），需能确认 α号、β号各自完整造型及分离关系。 |
| 3 | `mac2_wide_strike` / 分离广域打击 | T2 麦基二号（`mac_2`） | 同 `mac2_separate`：无官方分离形态参考，无法确认分离后的 α/β 造型。 | **同上 Maccy 2 官方 α/β 分离形态图**；若两张共用同一分离本体，同一官方材料即可解锁两张。 |
| 4 | `xig_space_laser` / 对空间激光系统 | T4 凤凰喷气机（`xig_phoenix`） | 藤宫专用机「フェニックス」（第36话）无官方商品、官方剧照/设定图原件未取得（仅博客截图/带水印资料）；且「対空間レーザーシステム」按官方剧情是 G.U.A.R.D. 的对空间激光卫星系统，并非 Phoenix 固定武装，武装归属亦需确认；Fandom 图库无 Phoenix/卫星官方图。 | **两份官方材料**：(a) 鳳凰/フェニックス 官方机体剧照或设定图；(b) G.U.A.R.D. 対空間レーザーシステム（对空间激光卫星）官方图/设定；并请 lead/content 确认该卡面应表现 Phoenix 还是卫星/武装归属。 |

## 补充说明

- **UGM 线已 13/13 完成、0 blocked**：解 block 5 张为 `ugm_spark_ray`、`amoeba_overflow`、`ugm_r1_missile`、`ugm_laser_gun`、`ugm_flame_gun`；其中前 3 张已在前两轮验证，本轮新增 2 张用 `File:Laser-Gun.jpg`（250×188 官方低清道具照，UGM 条目唯一使用页面）作枪体本体，`File:Space 7.png` 作背景，未使用 MAT 的 `LASER-GUN.png`、未采用 Popy 玩具或 AI 重造。低清源边界见 `ART-QF3-final-report.md` §2。
- 其余 4 张 blocked 的检索/原因记录见 `card_art_samples/mac-xig/SOURCES.md` §5/§6/§9（本轮未再尝试，未产出占位图）。
- 解 block 后仍需：官方来源记录 + compare + 375×200/RGB/40 色/非空白 + content 接线；不得用占位图。
- 美术全量口径保持 **71/75（美术部分通过、未全量完成）**；这 4 张是明确未完成项，不影响已完成 71 张的验收结果。
