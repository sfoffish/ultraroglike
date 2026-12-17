# 第一波 A 组（GUTS/胜利队线）· 8 张机体特有卡来源与自检记录

- 日期：2026-12-17
- 角色：art
- 范围：`falcon_armament`、`exj_freeze`、`exj_heat`、`max_cannon`、`spark_cannon`、`three_body`、`neo_max_cannon`、`gyuvern_cannon`。
- 结论：8 张全部完成。全部 375×200 / RGB / 精确 40 色；最终卡图无人物、无叠字、无水印/边框。
- 原则：机体像素只来自官方商品图、官方发售商品的实物照片或项目既有官方立绘；本批未使用任何 AI 图像生成/编辑（背景与光效全部为 Pillow/NumPy 程序合成），未重绘或补全机体结构。

## 1. 最终资产

| 卡名 | 文件 | 机体/形态 | 本体来源 |
|---|---|---|---|
| 武装化改造 | `assets/art/cards/falcon_armament.png` | GUTS Wing 1（ガッツウイング1号） | Bandai 官方商品图 |
| 冷冻光束 | `assets/art/cards/exj_freeze.png` | GUTS Wing EX-J（ガッツウイングEX-J） | Bandai 2025 官方商品图 |
| 高热光束 | `assets/art/cards/exj_heat.png` | GUTS Wing EX-J | Bandai 2025 官方商品图 |
| 麦克斯炮 | `assets/art/cards/max_cannon.png` | Artdessei（アートデッセイ号；项目 id `yagdrasil` / 雅格迪斯号） | 项目既有官方立绘 `assets/art_hd/yagdrasil.png` |
| 火花轰炮 | `assets/art/cards/spark_cannon.png` | GUTS Eagle α Speriol（ガッツイーグルαスペリオル） | Bandai SGM-09 官方商品实物照片 |
| 三体战术 | `assets/art/cards/three_body.png` | GUTS Eagle α号/β号/γ号 | Bandai 2024 官方商品图（三机单机图） |
| 新麦克斯炮 | `assets/art/cards/neo_max_cannon.png` | Clarkov NF-3000（クラーコフNF-3000；项目 id `kurakof`） | 项目既有官方立绘 `assets/art_hd/kurakof.png` |
| 居韦恩炮 | `assets/art/cards/gyuvern_cannon.png` | Clarkov NF-3000 | 项目既有官方立绘 `assets/art_hd/kurakof.png` |

自检对比表：`card_art_samples/guts/compare_<id>.png`（8 张）；总览 `batch_contact_sheet.png`。每张对比表含官方参考、成品 2× 最近邻、成品 1:1、109×58（UI 58px 高度）预览。

## 2. 官方参考记录（逐卡）

### 2.1 falcon_armament — GUTS Wing 1（武装化改造）
- Bandai 官方商品页：**DX GUTSビークル ガッツウイング１号**（2021-02-27 发售，3,850 日元）  
  <https://www.bandai.co.jp/catalog/item.php?jan_cd=4549660571124000>
- 官方图（本体来源）：<https://bandai-a.akamaihd.net/bc/img/model/b/1000152487_1.jpg>（560×560，官方商品图「フライトモード」；本地开发期名 `guts_wing1_official_1.jpg`）。同页其余图 2–9 用于核对飞行/待机/高速三形态与 LED 枪口描述；开发期保存并已随参考目录清理。
- 官方页文字：“ガッツウイング１号は「フライトモード」「ハイパーモード」「スタンバイモード」の３モード変形”“劇中でビーム攻撃を発射する銃口がLEDで光ります”。本卡采用 flight mode；机首炮口与两处翼面武器舱位置来自官方图。翼面武器舱能量化、机首光束为程序光效（表现“武装化改造”，未新增任何硬件）。
- 形象自检：官方商品图中黄色机身、黑色驾驶舱/红色饰条、两侧翼面武器面板、机首与尾部轮廓均保留；仅抠图/等比缩放与轻微整体对比度/色调统一。

### 2.2 exj_freeze / exj_heat — GUTS Wing EX-J（冷冻光束 / 高热光束）
- Bandai 官方新闻稿（BANDAI SPIRITS EC 战略部，2025-07-18，商品「ウルトライドクロニクル ガッツウイングEX-J」，2025 年 12 月发送）：<https://newscast.jp/news/7538456>（同稿 atpress 版本：<https://www.atpress.ne.jp/smart/news/7538456>）
- 商品页：<https://p-bandai.jp/item/item-1000233061/>；官方商品图（Bandai CDN，用于核对）：`https://bandai-a.akamaihd.net/bc/img/model/b/1000233061_4.jpg` 等。
- 本体来源官方图：新闻稿附件 `exj2025_newscast_feature4.jpg`（原文 <https://newscast.jp/attachments/u4yTamXKMwBbtrkuhsiA.jpg>，1200×1200；画面为 EX-J 飞行形态 + 星空背景；顶部/底部有日文说明框，本体抠图时已用区域排除，不进入成品）。
- 核对图：`exj2025_newscast_feature2.jpg`（官方 α号/β号分离形态）；`exj2025_newscast_main.jpg`（官方商品白底图）。二者用于确认 EX-J 轮廓与 α/β 结构；未直接使用。
- 官方设定（日文维基为设定整理，非图片源）：ガッツウイングEX-J 由胴体部 α号 与机首部 β号 构成，α号 装备ハイパーコールドビーム/火炎放射器，β号 装备ハイパーメルトガン；商品录音也列出「ハイパーコールドビーム音」「ハイパーメルトガン音」。  
  <https://ja.wikipedia.org/wiki/ウルトラマンティガ>（ガッツウイングEX-J 段）
- 本卡表现：两张都采用官方 EX-J **完整飞行形态**（α+β 未分离）本体；冷冻光束卡自翼尖光束炮位向画面左方发射冷色光束/冰晶，高热光束卡自机首（β号机首位置）发射橙红高热光束与火星。光束颜色/发射口为程序演出，非官方剧照实测；未改动 α/β 结构或外形。
- 形象自检：EX-J 黑/红/银涂装、机首、双尾翼、四翼尖炮荚与 GW-EXJ 标识均来自官方商品图；含官方原图的机体区域抠出后置于程序星空，未重绘。

### 2.3 max_cannon — Artdessei（麦克斯炮）
- 项目 `yagdrasil`（中文名“雅格迪斯号”）的既有官方立绘 `assets/art_hd/yagdrasil.png`（900×480，机身印字 ARTDESSEI）是本次本体来源（任务文件允许优先使用既有官方立绘）。
- 官方商品记录：Bandai **ポピニカプラス サウンド母艦アートデッセイ号セット**（2000-08 下旬，8,580 日元）  
  <https://www.bandai.co.jp/catalog/item.php?jan_cd=4902425761398000>
- 官方商品图（对照）：<https://bandai-a.akamaihd.net/bc/img/model/b/1000076069_1.jpg>（560×560；本地开发期名 `bandai_1000076069_1.jpg`）。官方页说明该商品包含弹射器上的 Guts Wing 1/2 与母舰；与既有立绘的基干造型相符。
- 武器设定（文字核对）：アートデッセイ号 主武装为德拉克炮（デラック砲），与 Maxima 引擎直连时可发射更强力的マキシマ砲。本卡“麦克斯炮”即该终极主炮；程序光效从船体中部炮座位置向左前发射蓝白主束（发射点、光束方向为卡面演出，非官方剧照逐帧）。
- 形象自检：既有官方立绘的舰体、舰桥、ARTDESSEI/GUTS 印字、地球背景保留；仅缩放 900×480→1500×800 并叠加光效，无机体改造。对比表同时列官方商品图与既有立绘。

### 2.4 spark_cannon — GUTS Eagle α Speriol（火花轰炮）
- 官方商品：Bandai **ポピニカシリーズ SGM-09 ガッツイーグル アルファスペリオル**（1997 年，JAN 4902425604800）。商品信息（含“機首部分を左右に展開し、スパークボンバー発射形態を再現可能”）：  
  <https://www.suruga-ya.jp/kaitori/kaitori_detail/607047194>（零售商品资料；本次未从该页取图）
- 本体来源：Bandai SGM-09 官方商品的实物照片（由收藏资料页 `omochagura` 拍摄），本地开发期名 `sperio_ref_daina51.jpg`：  
  <http://omochagura.sakura.ne.jp/bandai/daina/daina51.jpg>（800×530，白底；同页其他照片 daina50/52/54/58/111 等用于交叉核对，盒面图 daina111 确认商品名「09 ガッツイーグル アルファスペリオル SGM」）。
- 说明：该商品为 1997 年旧商品，Bandai 现官网无独立商品页；上列实物照片并非 Bandai 官网托管图，但它拍摄的是官方 SGM-09 商品本体，未使用任何同人重绘/AI 图。武器设定（GUTS Eagle α Speriol：Spark Bomber / ネオデキサス砲，剧中原作未使用）核对自日文维基 <https://ja.wikipedia.org/wiki/ウルトラマンダイナ>（ガッツイーグルαスペリオル 段）。
- 重要发现：项目既有 `assets/art_hd/sperio.png` 的机体（白/橙、GE-05 字样、四个橙色短舱）与本官方 SGM-09 商品（灰银/红、双翼尖转子荚舱、细长机首与黑色引擎）不一致，疑为既有误用文件；本卡未采用该文件作本体，以免违反“100% 贴合原著”。该既有文件未被修改（不属本任务写入范围），建议 lead/content/QA 另行核对。
- 本卡表现：采用官方 SGM-09 商品照片，闭鼻飞行形态本体；SGM-09 玩具具有“机首左右展开、再现 Spark Bomber 发射形态”的官方玩法（本批无该形态的高清实拍，未做展开状态），炮口能量/金色光束/电弧火花为程序合成。官方设定 Spark Bomber 为机体下部大口径炮；画面从机首下方发射，属演出性推定。

### 2.5 three_body — GUTS Eagle α号/β号/γ号（三体战术）
- Bandai 官方新闻稿（2024-08-06，商品 **ウルトライドクロニクル ガッツイーグル**，2025 年 3 月发送；α/β/γ 三机套装）：<https://www.atpress.ne.jp/news/405496>；商品页：<https://p-bandai.jp/item/item-1000214255/>。
- 官方图（本体来源，840×840）：
  - α号：<https://www.atpress.ne.jp/releases/405496/LL_img_405496_4.jpg>（本地 `guts_eagle_atpress_4.jpg`）
  - β号：<https://www.atpress.ne.jp/releases/405496/LL_img_405496_6.jpg>（本地 `guts_eagle_atpress_6.jpg`）
  - γ号：<https://www.atpress.ne.jp/releases/405496/LL_img_405496_8.jpg>（本地 `guts_eagle_atpress_8.jpg`）
- 官方说明：3 机合体为 Guts Eagle；α/β/γ 三机均具备发光机构，γ 为炮身先端发光；游戏内“三体战术=分离形态”。本卡将官方三机单机图抠出、等比缩放，以三角形分离阵位排列，仅加蓝色分离光带/速度线与发光，无机体重绘。对比表分别并列三机官方参考。
- 形象自检：α（白/红、GE-α）、β（白/蓝、GE-β）、γ（白/黄、GE-γ）各自完整，无混用/重绘。

### 2.6 neo_max_cannon / gyuvern_cannon — Clarkov NF-3000（新麦克斯炮 / 居韦恩炮）
- 本体来源：项目既有官方立绘 `assets/art_hd/kurakof.png`（900×480，官方设定造型；任务文件允许优先使用既有官方立绘）。
- 设定文字（日文维基，图片非来源）：クラーコフNF-3000 是 Super GUTS 的移动基地；可装备/使用 **ネオマキシマ砲**，另装备热射线 **ギューベルン砲**（本编未使用），以及迎撃レーザー/追尾ミサイル。  
  <https://ja.wikipedia.org/wiki/ウルトラマンダイナ>（クラーコフNF-3000 段）
- 官方商品记录：Bandai 食玩「出撃!!超機械精選IV スーパーGUTSメカ大全」/「超機械精選IV 超GATZ機械大全」中包含 Kurakov 配件（商品资料见 <https://www.suruga-ya.com/zh-hant/product/607058732>）；Bandai 现官网无该旧商品的独立页面。
- 本批状态：未找到可下载的 Clarkov 官方白底商品图；使用项目既有官方立绘作为本体来源（依任务说明），并在对比表中把它作为本体对照。未改动机体。
- 本卡表现：
  - `neo_max_cannon`：在官方立绘机体上，自正面中央舰首位置向下方地球发射蓝白主束，并加蓝紫色电气/星环（对应“25% 眩晕”）；最终章官方有ネオマキシマ砲发射，但官方画面中的精确发射口与光束造型未取得，属于保守的程序光效演出。
  - `gyuvern_cannon`：在官方立绘机体上，自左右前部炮荚位置向画面下方双束热射线（橙红），加火星与热晕。官方设定为ギューベルン砲热射线、本编未使用，故**没有可对照的官方发射画面**；发射口和双束形态属艺术推定，本体造型来自既有官方立绘。若 QA 要求发射口亦必须逐帧对应官方，请把本卡列为待补官方剧照/设定图复核。

## 3. 制作流程（无 AI 重绘）

脚本：`tools/cardart-guts.py`（自检拼版 `tools/cardart-guts-sheets.py`）。  
本批**没有使用 ComfyUI / Z-Image 等图像生成渠道**；没有生成 seed；程序背景使用 NumPy RNG seed（falcon_armament=101、exj_freeze=102、exj_heat=103、spark_cannon=105、three_body=106；max/neo/gyuvern 沿用既有立绘背景）。

1. 白底官方商品图（GUTS Wing 1、GUTS Eagle α/β/γ）按行估计白色背景、差分阈值 30 取前景、保留主体连通域、填内部孔洞、3×3 形态学闭运算+1px 收缩+0.6px 羽化；输出 RGBA 抠图。
2. EX-J 官方星空图按 R/G 通道阈值 60 取机体（顶部日文说明、底部说明框按区域排除）、填孔、形态学处理，得到完整飞行形态 RGBA；未包含任何说明框文字。
3. GUTS Eagle α Speriol 用 OpenCV GrabCut（手工多边形初始化、红色/深色前景种子、下方阴影排除）从官方商品照片抠图；未重绘/未补全。
4. 程序合成：深蓝/暗色星空（多层平滑随机云+星点+径向辉光），翼面/机首/炮口光束、冰晶、火星、电弧、十字星芒、护甲/冲击火花、光带、速度线、轮廓光、暗角等，全部 Pillow/NumPy。
5. 输出：1500×800 母版（仅开发期）→ BOX 降至 375×200 → Color 1.12 / Contrast 1.06（同 `tools/pixelize.py` 参数）→ MEDIANCUT 量化 40 色 → RGB PNG。
6. 既有立绘背景卡（`max_cannon`、`neo_max_cannon`、`gyuvern_cannon`）：直接读取 `assets/art_hd/`（只读）等比放大到 1500×800 后叠加光效；未改原文件。

## 4. 自检结果

- 8/8 成品全部存在；PIL 核验均为 375×200 / RGB / 精确 40 色。
- 每张均与官方参考并排核对；对比表含 2× 最近邻、1:1、UI 58px 高度（109×58）预览。主体在 58px 高度下可辨（见各 `compare_*.png`）。
- 逐卡结论：
  - `falcon_armament`：官方 GUTS Wing 1 飞行形态，黄色机身/红色饰条/两处翼面武器舱/机首枪口与官方商品图一致；蓝色机首光束与橙色武器舱能量为程序合成，未增硬件；无人物/文字/水印。
  - `exj_freeze`：官方 EX-J 飞行形态与官方商品图一致（GW-EXJ 标识、黑红银配色、翼尖炮荚、双尾翼）；蓝色冷光束/冰晶为程序合成；无人物/文字/水印。
  - `exj_heat`：同一官方 EX-J 本体，橙红高热光束/火花/热晕为程序合成；无人物/文字/水印。
  - `max_cannon`：既有官方立绘 Artdessei 本体保留，蓝白主炮束为程序合成；背景地球沿用；无新增文字/水印。
  - `spark_cannon`：官方 SGM-09 商品实物照片中的 GUTS Eagle α Speriol，灰银/红涂装、红色翼尖荚舱与机首结构保留；火花轰炮/电弧为程序合成；未使用与官方不符的既有 `sperio.png`；无人物/文字/水印。
  - `three_body`：三机 α/β/γ 分别为官方商品图单机；分离阵位、蓝色光带、速度线为程序构图；三机完整不混用；无人物/文字/水印。
  - `neo_max_cannon` / `gyuvern_cannon`：既有官方立绘 Clarkov NF-3000 本体保留；蓝白新麦克斯炮/橙红居韦恩热射线为程序合成；无人物/文字/水印。
- 全批通用：未见驾驶员/人间体/奥特曼/人物；无叠字、水印、边框；未使用 AI 生成机体。

## 5. 需要的 data 接线

由 content 在 `data/cards.json` 为以下 8 个 id 写入 `"art": "assets/art/cards/<id>.png"`（当前这 8 条 `art` 为空；本次未改 `data/**`）：
`falcon_armament`、`exj_freeze`、`exj_heat`、`max_cannon`、`spark_cannon`、`three_body`、`neo_max_cannon`、`gyuvern_cannon`。

## 6. 未确认点与风险

1. `max_cannon`/`neo_max_cannon`/`gyuvern_cannon` 的机体底图是项目既有官方立绘（任务允许）；其原始外部官方参考 URL 未在仓库中保留。既有的 `assets/art_hd/yagdrasil.png` 实际印字为 ARTDESSEI（官方 Bandai「サウンド母艦アートデッセイ号セット」造型），与项目 mech id `yagdrasil`/中文名“雅格迪斯号”存在命名差异；本批按项目现有 art 与任务 id 处理，建议 content/QA 留意图鉴命名。
2. 项目既有 `assets/art_hd/sperio.png` 与 Bandai SGM-09 官方商品外观不一致（GE-05 白橙四短舱 vs 官方灰银红双翼尖转子荚舱）；本卡未使用该文件，建议另行核对是否替换（本批未改既有文件）。
3. `gyuvern_cannon` 的ギューベルン砲在剧中未使用，没有官方发射画面；`neo_max_cannon` 的精确发射口/光束造型也未取得高清官方剧照。两张卡的光束发射位置/形态/颜色均为程序演出推定；若 QA 要求发射口逐帧贴合，需补官方设定图/剧照再复核。
4. EX-J 冷冻/高热两张卡共用同一张官方飞行形态本体；官方设定 α号/β号 为分离使用，本批未绘制分离形态的武器动作，仅以翼尖/机首位置的光效区分。EX-J 双机未分别拆出（官方分离图中机件被深色接缝分割，单独抠取会损伤机体），故保留完整飞行形态。
5. 官方参考图上的机体标识（GUTS/ARTDESSEI/GE-α/GE-β/GE-γ/GW-EXJ 等）属于机体涂装，按要求保留；最终卡面无额外文字。`spark_cannon` 的 SGM-09 照片为第三方收藏页拍摄的官方商品实物，而非 Bandai 官网托管图；Bandai 现官网已无 1997 年 SGM-09 独立页面。供应商/零售页仅作为官方商品信息记录。
6. 光效颜色、大小和命中位置是卡面演出，非游戏数值/官方剧照的逐像素复刻；所有操作未改机体结构。

## 7. 临时文件清理

- 已删除 `assets/ref/cardart-guts/`（官方参考图、交叉核对图、网格/裁切测试等全部临时参考）。
- 已删除 `assets/raw/cardart-guts/`（抠图、母版、测试预览、OpenCV 与 rembg 的临时 `_pydeps`/模型下载缓存等全部中间文件）。
- 保留：8 张最终卡图、`card_art_samples/guts/` 下 8 张对比表 + 1 张总览 + 本记录、`tools/cardart-guts.py`、`tools/cardart-guts-sheets.py`。
- 清理过程中未删除既有 `assets/art_hd`、既有卡图、他批目录或既有参考文件；未改 `data/**`、`js/**`、`tests/**`、`agents/**`。
