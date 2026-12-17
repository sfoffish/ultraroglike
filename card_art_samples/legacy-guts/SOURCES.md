# 旧 GUTS 4 卡 · 官方参考 / 贴合性复核（含 lead 授权替换记录）

- 日期：2026-12-17
- 角色：art
- 范围：`delac_cannon`、`full_salvo`、`tornado`、`tornado_three`。
- 当前状态：`delac_cannon`、`full_salvo` **保持原图未改**；`tornado`、`tornado_three` 已按 lead 2026-12-17 决议，用审计暂存稿**替换为新图**；旧图已备份在 `card_art_samples/legacy-guts/legacy_tornado.png`、`legacy_tornado_three.png`。
- 未触碰 `assets/art_hd/**`、`data/**`、`tests/**`、`js/**`、`agents/**`、文档、其他卡图；未提交 Git；`sperio.png` 不符问题与 `yagdrasil` 命名差异仍只报告不改。

## 1. 当前正式卡图与 hash

| 卡 ID | 当前文件 | 状态 | 新/当前 SHA-256 | 旧图备份 / 旧 SHA-256 |
|---|---|---|---|---|
| `delac_cannon` | `assets/art/cards/delac_cannon.png` | 未改（lead 决议） | `bf9849e6bd1b84a5928a9a25439e381cf89c4f9b3aeba9e5362b59472c990089` | — |
| `full_salvo` | `assets/art/cards/full_salvo.png` | 未改（lead 接受） | `fa5457ba3cff193ff81ba715ea61f8000da31dd55346f9719b56071f9f9b80a1` | — |
| `tornado` | `assets/art/cards/tornado.png` | **已替换为新图** | `a9fe6b7ff891075d388cbb5869d94075415fbb0b4ae630a65c70b2fd2e24b356` | `legacy-guts/legacy_tornado.png` / `ebb31ff1306947a28cbb01248d741da585c841e76cccd88600e5bf441e23d0d6` |
| `tornado_three` | `assets/art/cards/tornado_three.png` | **已替换为新图** | `5cb64fdf95ebfc00cd37e38a5cc97b848ac6e4316f1d2badf6988ff901e13326` | `legacy-guts/legacy_tornado_three.png` / `cbc1cdc2e985ca4478427ce4a6b95d00ed3be2503d2f0ae8bf4be679fbc4b7f7` |

- 4 张当前卡图 + 2 张旧图备份均为 **375×200 / RGB / 精确 40 色**（PIL 核验）。
- 替换前校验：2 张旧图 hash 与 `shots/art-specials/baseline-manifest.json` 一致；备份文件 hash＝旧图 hash；新图 hash＝审计暂存稿 `proposed_*.png` hash（逐字节一致）。
- 注意：`baseline-manifest.json` 中 `tornado`/`tornado_three` 的旧 hash 已被本次**授权替换**有意更新；其余 9 张既有卡未动。`delac_cannon`、`full_salvo` 仍与 baseline 一致。

## 2. Lead 决议（2026-12-17）

1. **授权采用 2 张暂存重做稿**：`proposed_tornado.png` → `assets/art/cards/tornado.png`；`proposed_tornado_three.png` → `assets/art/cards/tornado_three.png`。替换前备份旧图到 `card_art_samples/legacy-guts/legacy_tornado.png`、`legacy_tornado_three.png`；更新对比/来源记录，compare 指向新图；核验最终规格。
2. **`delac_cannon` 暂不改名、不换图、不换对象**。旧图本体为官方 GUTS Wing 2 的デキサスビーム；卡名「德拉克炮」与官方归属不符属于既有内容命名问题，由 lead 在最终上报用户时决定。保留来源/对比记录，并在本文件注明差异。
3. **`full_salvo` 接受既有图**（既有官方立绘口径），保留补充的来源记录。
4. `sperio.png` 旧立绘不符只报告不改；`yagdrasil` 命名差异只报告不改；UGM blocked 5 张不再找源。

## 3. 自检与文件

- 当前 4 张正式卡图并排自检（含官方参考、当前成品 2× 最近邻、1:1、UI 58px 预览、判定/证据）：
  - `compare_delac_cannon.png`（旧图未改）
  - `compare_full_salvo.png`（旧图未改）
  - `compare_tornado.png`（**已指向新图**；记录旧图来源不可确认 → lead 授权替换）
  - `compare_tornado_three.png`（**已指向新图**；记录旧图 3 同型炮管不贴合 → lead 授权替换）
- 总览：`batch_contact_sheet.png`（当前 4 张正式卡图 2×；底部为 2 张旧图备份缩略图，已退出正式资产）。
- 旧图备份（仅审计/回滚，不接线）：`legacy_tornado.png`、`legacy_tornado_three.png`。
- 工具：`tools/cardart-legacy-guts.py`（两张新图的制作脚本，输出原为 raw 暂存稿，已采纳为最终图）、`tools/cardart-legacy-guts-sheets.py`（本次复核表生成）。
- 原 `proposed_compare_*.png` 已删除（避免与当前的 `compare_tornado*.png` 混淆）；临时 raw 稿已随替换清理，正式图与旧图备份保留，见 §8。

## 4. 官方参考来源

### 4.1 飞燕二号 ガッツウイング2号（GUTS Wing 2）
- Bandai 官方商品页：**DX GUTSビークル ガッツウイング２号**（玩具，3,850 日元含税，2021-02-27 发售，JAN 4549660571131）  
  <https://www.bandai.co.jp/catalog/item.php?jan_cd=4549660571131000>
- 官方商品图（审计时使用，已随 ref 清理）：
  - `w2_2.jpg`：ハイパーモード＋橙色デキサスビーム（<https://bandai-a.akamaihd.net/bc/img/model/b/1000152503_2.jpg>）
  - `w2_8.jpg`：フライトモード（..._8.jpg）；`w2_6.jpg`：三种模式说明；`w2_5.jpg`：声音列表含「デキサスビーム音」
- 官方页原文：“ガッツウイング２号は「ハイパーモード」「フライトモード」「スタンバイモード」の３モード変形！ 飛行音やデキサスビーム攻撃音など劇中のサウンドを多数搭載！ また、デキサスビームの発射口がLEDで光ります。さらにビームパーツも付属！” → 官方把 GUTS Wing 2 最大攻击标为 **デキサスビーム**；官方页未提「デラック砲」为 GUTS Wing 2 武装。
- 设定文字（日文维基，设定整理，非图片源）：ガッツウイング2号 在ハイパーモード时由中央ハイパーレールガン发射デキサスビーム（最大武器）；另有スパル砲、カノン、ニードル等。  
  <https://ja.wikipedia.org/wiki/ウルトラマンティガ>（ガッツウイング2号 段）
- 「デラック砲」官方归属：**アートデッセイ号（Artdessei／雅格迪斯号）** 舰首后方的大口径炮；与マキシマエンジン直连时成为マキシマ砲。  
  <https://ja.wikipedia.org/wiki/ウルトラマンティガ>（アートデッセイ号 段）；Bandai Artdessei 商品记录见 4.2。

### 4.2 アートデッセイ号（Artdessei；项目名雅格迪斯号）
- Bandai 官方商品页：**ポピニカプラス サウンド母艦アートデッセイ号セット**（2000-08 下旬，8,580 日元）  
  <https://www.bandai.co.jp/catalog/item.php?jan_cd=4902425761398000>
- 官方商品图：`artdessei_1.jpg` = <https://bandai-a.akamaihd.net/bc/img/model/b/1000076069_1.jpg>（商品图含母舰/小飞燕/人物；只以舰体作对照）。
- 既有官方立绘：`assets/art_hd/yagdrasil.png`（900×480；舰体/舰桥/黄黑饰条/ARTDESSEI 与 GUTS 印字；未改动）。
- 设定文字（日文维基）：アートデッセイ号 为大型新造战舰；舰首搭载 GUTS Wing 1×3、Peeper、Dolfer 202，机首后方装大口径デラック砲；Maxima 引擎直连可发マキシマ砲。  
  <https://ja.wikipedia.org/wiki/ウルトラマンティガ>（アートデッセイ号 段）

### 4.3 ガッツイーグル（GUTS Eagle；胜利神鹰号 / α号 / β号 / γ号）
- Bandai 官方新闻稿（BANDAI SPIRITS EC 战略部，2024-08-06）：**ウルトライドクロニクル ガッツイーグル**（2025 年 3 月发送；14,300 日元含税；3 机变形合体；α/β/γ 三机套装）  
  <https://www.atpress.ne.jp/news/405496>；商品页 <https://p-bandai.jp/item/item-1000214255/>
- 官方新闻稿商品图（本地名 `atpress_N.jpg`）：<https://www.atpress.ne.jp/releases/405496/LL_img_405496_N.jpg>（N=1..10）
  - `atpress_2.jpg`：合体形态（前 3/4，白底）— **新 `tornado.png` 的本体来源**
  - `atpress_3.jpg`：合体形态（另一角度）
  - `atpress_4.jpg`：α号单机（红白三角高速机）— **新 `tornado_three.png` 使用**
  - `atpress_6.jpg`：β号单机（蓝白宽翼机）— 新 `tornado_three.png` 使用
  - `atpress_8.jpg`：γ号单机（黄白长机首哨戒机）— 新 `tornado_three.png` 使用
  - `atpress_5/7/9.jpg`：α/β/γ 特写；`atpress_1/10.jpg`：官方宣传图
- Bandai 官方玩具博客：**ウルトラマン玩具ブログVol.74 ウルトライドクロニクル ガッツイーグル**（2024-10-11）  
  <https://toy.bandai.co.jp/ja/topics/01_18958/>  
  官方实物照片（本地名 `blog_N.jpg`）：`blog_05`（合体俯视，新）、`blog_06/07/08`（α/β/γ 单机旧/新对比）、`blog_16`（合体 3/4）、`blog_04`（旧版合体）、`blog_15` 等。
- 官方说明：3 机变形合体；α/β 收录 **トルネードサンダー发射音** 等合体时效果音；γ 机首砲身先端发光；2024 版“より劇中に近いシルエット”。  
- 设定文字（日文维基，设定整理）：
  - ガッツイーグル：α/β/γ 三机合体大型多用途主力战机；三机能量输出系统直列为最大武器 **トルネードサンダー**（破坏光线，可连发；α 换装 αスペリオル时强化）。
  - α号：前部三角高速侦察机，机首两侧红色激光热线**ジーク**；β号：机体/主翼轰炸机，翼尖青色热线**ボルキャノン**、炸弹、机首激光；γ号：尾翼部哨戒机，机首即长砲身（黄色强力破坏光线/ガイナー）。  
  <https://ja.wikipedia.org/wiki/ウルトラマンダイナ>（航空機 段）

## 5. 逐卡当前结论与替换记录

### 5.1 `delac_cannon`（德拉克炮 / 飞燕二号）— 未改；保留来源；命名差异待 lead 上报
- **当前图未改**（hash `bf9849e6…`，与 baseline 一致）。lead 决议：暂不改名、不换图、不换对象。
- 旧图实际内容：黑金色 GUTS Wing 2 在星火背景中朝右下发射橙金巨束；机体＝官方 **ハイパーモード**，橙色光束与官方商品图 **w2_2** 的「デキサスビーム」同构型；双尾翼/白座舱/长左翼/黑黄涂装/GW-02 编号位置一致。旧图为官方白底商品图的暗底星火再合成/再渲染（非官方原始像素），机体无明显走样。
- **差异（必须在最终上报中说明）**：
  - 机体：贴合官方 GUTS Wing 2 ハイパーモード（w2_2 直接对照）。
  - 武器：图中光束在官方对应为 **デキサスビーム**（ハイパーレールガン）；**不是「デラック砲」**。
  - 归属：「デラック砲」官属 **アートデッセイ号**（雅格迪斯号，舰首后方大口径炮）。因此旧图＝“对飞燕二号/デキサスビーム贴合，但卡名德拉克炮的归属不贴合”。属既有内容命名问题，由 lead 在最终上报用户时决定（可改卡名/文案为「德克萨斯光束」，或另做 Artdessei Delac cannon；本次均未执行）。
- 本卡 compare：`compare_delac_cannon.png`（官方参考 w2_2/w2_8/w2_6/w2_5 + 旧卡未改图）。

### 5.2 `full_salvo`（全弹发射 / 雅格迪斯号）— 未改；接受（既有官方立绘口径）
- **当前图未改**（hash `fa5457ba…`，与 baseline 一致）。lead 决议：接受既有图，保留补充来源记录。
- 叠加检验：旧 full_salvo 与 `assets/art_hd/yagdrasil.png` 在 375×200 下舰体/舰桥/尾翼/地球几乎逐像素重合；旧图＝该立绘缩放 + 蓝白全弹光束/光点；无新结构、无机体改造。
- `yagdrasil.png` 为既有官方立绘（2026 年更早批次产物；原始外部 URL 未留存）；其鲸形舰体、舰桥塔、黑黄饰条、舰首格纳库与官方 Artdessei 商品图相符。官方没有名为「全弹发射」的固定招式镜头；多束蓝白炮火为程序演出。
- 本卡 compare：`compare_full_salvo.png`（官方商品图 + 既有立绘 + 旧/现图未改）。

### 5.3 `tornado`（龙卷雷鸣 / 胜利神鹰号）— 已替换为新图（旧图备份）
- **旧图**（备份 `legacy_tornado.png`；hash `ebb31ff1…`）：与既有 `assets/art_hd/eagle.png` 缩放后叠加完全重合；旧图＝`eagle.png`（带月夜/城市火光的艺术化再渲染，无来源记录）＋左下蓝白光束。合体构型与官方 atpress_2/3、blog_05/16 基本一致（α红白前下、β蓝白居中、γ黄白上方；配色/标识/叠合关系对得上），但为再绘、非官方原图；官方未给光束造型。**旧图来源不能确认官方 → 按 lead 授权替换**。旧图未删，保存在 `legacy_tornado.png` 供回滚/审计。
- **新图**（当前 `assets/art/cards/tornado.png`；hash `a9fe6b7f…`；375×200/RGB/40）：
  - 本体：官方 2024-08-06 新闻稿商品图 **atpress_2**（合体 GUTS Eagle）白底抠图；官方图说明文字与 © 不进入成品；未改机体结构、未重绘。
  - 光效/背景：深蓝星云 + 蓝白トルネードサンダー主束 + 青色龙卷光带 + 金色雷弧 + 风环/火花，全部 Pillow/NumPy 程序合成（seed 301）。
  - 对照：`compare_tornado.png` 已指向新图；参考列含 atpress_2/3、blog_05/16、atpress_4/8。
  - 风险：官方仅确认合体必杀名为トルネードサンダー、三机能量直列；**未给清晰光束造型**，新图光束/雷弧为演出级光效。
- 若 lead/QA 要回滚：把 `legacy_tornado.png` 复制回 `assets/art/cards/tornado.png`（需同时恢复旧 hash 记录）。

### 5.4 `tornado_three`（三机齐射 / 胜利神鹰号 variant）— 已替换为新图（旧图备份）
- **旧图**（备份 `legacy_tornado_three.png`；hash `cbc1cdc2…`）：3 根横向排列、完全相同的金属炮管/炮身，各射蓝白光束；无任何官方 α/β/γ 机体/装备可对应。官方 α号（红白高速机）/β号（蓝白宽翼机）/γ号（黄白长机首哨戒机）是三架外形/尺寸/涂装不同的战机；官方商品图/设定无『三连同型炮』。旧图疑似自由设计/生成物、无来源 → **不贴合，按 lead 授权替换**。旧图未删，保存在 `legacy_tornado_three.png` 供回滚/审计。
- **新图**（当前 `assets/art/cards/tornado_three.png`；hash `5cb64fdf…`；375×200/RGB/40）：
  - 本体：官方 **atpress_4 α号**、**atpress_6 β号**、**atpress_8 γ号** 三机白底抠图（三架各自独立，无重复、无改造、无同型炮管）；官方说明/© 不进入成品。
  - 光效/背景：三机分离阵位（α左上、β右上、γ左下）+ 三束不同高度/色调光束（α青白、β青蓝、γ金白）+ 协同光带/火花，全部程序合成（seed 302）。
  - 对照：`compare_tornado_three.png` 已指向新图；参考列含 atpress_4/6/8、blog_06/07/08。
  - 风险：三机同时射击的光束样式为演出级光效；官方 α/β/γ 单机造型为官方商品图本体，未改结构。
- 若 lead/QA 要回滚：把 `legacy_tornado_three.png` 复制回 `assets/art/cards/tornado_three.png`（同时恢复旧 hash 记录）。

## 6. 新图制作方法与规格

- 脚本：`tools/cardart-legacy-guts.py`（两张新图原先输出为 raw 暂存稿，lead 授权后逐字节复制到正式卡图）。本批**未使用 ComfyUI / Z-Image 或任何 AI 图像生成/编辑**；无图像生成 seed。程序背景 RNG seed：`tornado`=301、`tornado_three`=302。
- 本体抠图：atpress 官方白底商品图 → 白底中值差分（阈值 24）→ 最大连通域（官方说明字/© 为独立小域，自动排除）→ 填内部孔洞 → 3×3 形态学闭运算+1px 收缩+0.55px 羽化 → RGBA。
- 合成：1500×800 深蓝程序星空（多层平滑随机云+星点+径向辉光）；paste 本体并加轮廓光；程序光束/龙卷弧/雷弧/风环/协同光带/火花；暗角。
- 最终：1500×800 → BOX 375×200 → Color 1.12 / Contrast 1.06 → MEDIANCUT 40 色 → RGB PNG。无文字/人物/驾驶员/奥特曼/水印/边框/官方 ©。
- 规格核验：`tornado.png` 375×200/RGB/40（33615 B）；`tornado_three.png` 375×200/RGB/40（36962 B）。旧备份亦 375×200/RGB/40。
- 旧/新 hash 与备份对照见 §1；备份由替换前旧图直接复制，逐字节一致。

## 7. 未改动项 / 边界

- 未改：`assets/art_hd/**`、`assets/art/**` 中除 `tornado.png`/`tornado_three.png` 外的文件、`data/**`（`cards.json.art` 路径未变、未写数据）、`tests/**`、`js/**`、`agents/**`、文档、其他卡图、其他批次目录。
- 旧图 `delac_cannon.png`、`full_salvo.png` 保持原 hash；`assets/art_hd/eagle.png`、`assets/art_hd/yagdrasil.png` 未改（仅作为旧图对照与 full_salvo 本体来源；新 `tornado` 不再使用 `eagle.png`）。
- 未提交 Git。
- 旧 `sperio.png` 与官方 SGM-09 不符：仍只报告不改；`yagdrasil` 命名差异只报告不改；UGM blocked 5 张未再找源、未产图。

## 8. 清理记录

- 已删除 `assets/ref/cardart-legacy-guts/`（本次复核重新下载的官方商品图/博客图；官方参考已嵌入 `compare_*.png`）。
- 已删除审计期 raw 中间材料（抠图 `_cut_*`、`_master_*`、叠加/放大/预览）及 2 张已采纳的 `proposed_*.png`（其内容已作为正式卡图 byte-identical 保留）；`assets/raw/cardart-legacy-guts/` 已清空并移除。
- 已删除旧 `proposed_compare_tornado.png`、`proposed_compare_tornado_three.png`（已被当前 `compare_tornado.png`、`compare_tornado_three.png` 取代，避免指向旧暂存状态）。
- 保留：`assets/art/cards/tornado.png`（新）、`tornado_three.png`（新）；`card_art_samples/legacy-guts/` 下 `compare_delac_cannon.png`、`compare_full_salvo.png`、`compare_tornado.png`、`compare_tornado_three.png`、`batch_contact_sheet.png`、`legacy_tornado.png`、`legacy_tornado_three.png`、`SOURCES.md`；`tools/cardart-legacy-guts.py`、`tools/cardart-legacy-guts-sheets.py`。
- 未删除其他批次 refs/raw、既有 `assets/art_hd` 或其他卡图。

## 9. 待 lead/QA 知悉

1. `delac_cannon` 的卡名「德拉克炮」与官方 GUTS Wing 2 武器（デキサスビーム）差异保留未改；由 lead 最终上报用户决定。本记录与 compare 保留该差异说明。
2. `full_salvo` 的“官方参考”为既有 `yagdrasil.png` 官方立绘 + Bandai 官方 Artdessei 商品图对照；既有立绘的原始外部 URL 未留存（非本次新增问题），lead 已接受该口径。
3. 新 `tornado` / `tornado_three` 的机体/三机造型全部取自官方 atpress 商品图；但光束/龙卷/雷弧样式仍是程序演出（官方只确认合体必杀名トルネードサンダー与三机分离设定，未给清晰光束设定图）。
4. `baseline-manifest.json` 的旧 hash 对 `tornado`/`tornado_three` 已被本次授权替换更新；QA 最终验收请以本文件 §1 的当前 hash 为准（旧图备份 hash 仅用于回滚/审计）。
