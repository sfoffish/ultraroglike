# ART-QF2 · 6 张 blocked 清单与解 block 所需官方材料

> 相比 ART-QF（7 blocked），`ugm_r1_missile` 已由 art-3 用 UGM 页面官方 R-1 导弹剧照解 block 并完成；本轮仍 blocked **6 张**。新证据见 `ART-QF2-final-report.md`；旧版 `blocked-7.md` 已归档到 `art-qf1/`。

结论：**6 张 blocked 均无 `cards.json.art` 字段、无 `assets/art/cards/<id>.png` 文件、无 `compare_<id>.png`**（`tests/mech-special-art-check.py --final`：`blocked_anomalies=[]`、`expected_blocked=6`）。按 lead 口径不造图、不接线，不以自由设计/同人/AI 重绘/GK 或合体图拆解冒充。以下为逐卡解 block 最低材料要求。

| # | 卡 ID / 卡名 | 持有者 | 当前 blocked 原因 | 解 block 所需官方材料 |
|---|---|---|---|---|
| 1 | `ugm_laser_gun` / UGM光线枪·激光 | T1 太空七号（`ugm_space7`） | Riser Gun（ライザーガン）激光模式；写真集 P88 仅 SAMPLE 样张；Fandom `Laser-Gun.jpg` 仅 250×188 低清、枪身放在带英文的报纸上；1980 Popy 玩具配色与剧中差异大。**lead 提供的 `File:LASER-GUN.png` 经核对是 MAT 的 Laser Gun SP-70，不是 UGM Riser Gun，未采用。** | **官方清晰 Riser Gun 道具照/剧照**（写真集 P88 清晰扫描或官方剧照/设定图），能确认 UGM Riser Gun 激光模式（弹夹/枪身）与剧中配色；附 URL/页数/图注。不得用 MAT `LASER-GUN.png` 误代。 |
| 2 | `ugm_flame_gun` / UGM光线枪·火焰 | T1 太空七号（`ugm_space7`） | 同上；Riser Gun 火炎模式，同一道具不同弹夹模式无独立官方图；P88 仅 SAMPLE 样张，Popy 玩具配色失真；`LASER-GUN.png` 为 MAT 枪不适用。 | **同上 UGM Riser Gun 官方清晰材料**，并确认火炎模式（弹夹/枪口形态或官方说明）；如只有本体图而无模式区分，需 lead 明确是否可按同一道具配色+演出处理。 |
| 3 | `missile_cluster` / 导弹集群打击 | T1 F-106战斗机（`mac_f106`） | 未取得可确认的剧中 F-106 官方图像；2024 写真集样张无 F-106 页；型号身份本身存疑（F-106 vs ミラージュIII改）；无 Ultraman 官方商品；USAF 官方 F-106 照片也不能确认是剧中这架。 | **官方剧照或官方确认设定图**：剧中该机的清晰官方画面/设定图；或官方资料确认型号与造型（F-106 / ミラージュIII改），附出处。普通 USAF 照片/同人图不足。 |
| 4 | `mac2_separate` / 分离机动 | T2 麦基二号（`mac_2`） | 可确认的官方图只有**合体**形态（2020 Bandai ガシャポン俯视图、旧玩具合体照）；α/β 分离形态只有同人 GK「こみの工房 α・βセット」与带 SAMPLE 水印写真集样张。不得用合体图自行拆解冒充官方分离形态。 | **官方 Maccy 2 α/β 分离形态参考**：官方商品/设定图/清晰剧照（非 SAMPLE、非同人 GK），需能确认 α号、β号各自完整造型及分离关系。 |
| 5 | `mac2_wide_strike` / 分离广域打击 | T2 麦基二号（`mac_2`） | 同 `mac2_separate`：无官方分离形态参考，无法确认分离后的 α/β 造型。 | **同上 Maccy 2 官方 α/β 分离形态图**；若两张共用同一分离本体，同一官方材料即可解锁两张。 |
| 6 | `xig_space_laser` / 对空间激光系统 | T4 凤凰喷气机（`xig_phoenix`） | 藤宫专用机「フェニックス」（第36话）无官方商品、官方剧照/设定图原件未取得（仅博客截图/带水印资料）；且「対空間レーザーシステム」按官方剧情是 G.U.A.R.D. 的对空间激光卫星系统，并非 Phoenix 固定武装，武装归属亦需确认；Fandom 图库无 Phoenix/卫星官方图。 | **两份官方材料**：(a) 鳳凰/フェニックス 官方机体剧照或设定图；(b) G.U.A.R.D. 対空間レーザーシステム（对空间激光卫星）官方图/设定；并请 lead/content 确认该卡面应表现 Phoenix 还是卫星/武装归属。 |

## 补充说明

- R-1 已解 block：`ugm_r1_missile` 采用 Fandom UGM 页面 `File:R1 Missile.png`（1610×1208，第23话 R-1 发射场官方剧照），已接线；lead 提供的 `Missile R-1 2.png`/`Missile R-1 3.png` 经核对是 1966《奥特曼》TDF 的 Planet-Attack Missile R-1，未采用（详见 `card_art_samples/ugm/SOURCES.md` §10）。
- 6 张 blocked 原因与检索记录：UGM 2 张见 `card_art_samples/ugm/SOURCES.md` §9.3/§10.2；MAC/XIG 4 张见 `card_art_samples/mac-xig/SOURCES.md` §5/§6/§9。
- 解 block 后仍需：官方来源记录 + compare（官方参考/成品并排）+ 375×200/RGB/40 色/非空白 + content 接线；不得用占位图。
- 美术全量口径保持 **69/75（美术部分通过、未全量完成）**；这 6 张是明确未完成项，不影响已完成 69 张的验收结果。
