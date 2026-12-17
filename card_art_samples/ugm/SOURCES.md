# 第二波 A 组（UGM 线）· 13 张机体特有卡来源与自检记录

> **2026-12-17 补漏（art-3）**：`ugm_spark_ray`、`amoeba_overflow`（§9）、`ugm_r1_missile`（§10）、`ugm_laser_gun`、`ugm_flame_gun`（§11）已由 art-3 解除 blocked 并出图。**UGM 线现为完成 13 张 / 0 blocked**（MAC+XIG 线仍 4 blocked，另见 `card_art_samples/mac-xig/SOURCES.md` §9）。以下 §1–§8 为 art 原始记录（完成/blocked 清单以 §9–§11 为准）；`batch_contact_sheet.png` 仍为原始 8 张版，5 张新解 block 卡见 `unblocked_contact_sheet.png` 与各自 `compare_*.png`。

- 日期：2026-12-17
- 角色：art
- 范围：`ugm_spark_ray`、`ugm_r1_missile`、`ugm_laser_gun`、`ugm_flame_gun`、`amoeba_overflow`、`ugm_monster_analysis`、`silver_eagle_joint`、`silver_eagle_tactic`、`silver_eagle_split`、`silver_eagle_lure`、`silver_eagle_dash`、`silver_eagle_merge`、`ugm_mothership_repair`（共 13 张）。
- **结论：完成 8 张；blocked 5 张（不产出凑数图，不标完成）。**
  - 完成（8）：`ugm_monster_analysis`、`silver_eagle_joint`、`silver_eagle_tactic`、`silver_eagle_split`、`silver_eagle_lure`、`silver_eagle_dash`、`silver_eagle_merge`、`ugm_mothership_repair`。
  - blocked（5）：`ugm_spark_ray`、`ugm_r1_missile`、`ugm_laser_gun`、`ugm_flame_gun`、`amoeba_overflow`。
- 原则：本体像素只来自官方商品图/官方刊载剧照；未使用 AI 图像生成/编辑，未重绘、未补全机体结构；背景与光效为 Pillow/NumPy 程序合成。参考图的 ©/角标与说明文字只留在自检对比表，不进入成品。

## 1. 完成卡与最终资产（8 张）

| 卡名 | 最终文件 | 本体/形态 | 本体官方参考 |
|---|---|---|---|
| 怪兽分析摄影 | `assets/art/cards/ugm_monster_analysis.png` | スカイハイヤー（Sky Higher；项目名 空中战车） | Fujimi 1/350 官方商品图 |
| 银鹰联合射击 | `assets/art/cards/silver_eagle_joint.png` | シルバーガル合体形态（Silver Gull；项目名 银色雄鹰） | HMA 2025 官方商品图 |
| 战术机动 | `assets/art/cards/silver_eagle_tactic.png` | シルバーガル合体形态 | HMA 2025 官方商品图 |
| 分离机动 | `assets/art/cards/silver_eagle_split.png` | シルバーガル α号 + β号 | HMA 2025 官方商品图（α/β） |
| β号诱敌机动 | `assets/art/cards/silver_eagle_lure.png` | シルバーガル β号 | HMA 2025 官方商品图（β） |
| α号折刀飞行 | `assets/art/cards/silver_eagle_dash.png` | シルバーガル α号 | HMA 2025 官方商品图（α） |
| 合体机动 | `assets/art/cards/silver_eagle_merge.png` | シルバーガル α号 + β号 → 合体 | HMA 2025 官方商品图（α/β/合体） |
| 母舰修整 | `assets/art/cards/ugm_mothership_repair.png` | スペースマミー（Space Mammy；项目名 宇宙妈咪号） | 讲谈社 TELEMAGA 官方剧照 |

自检：`card_art_samples/ugm/compare_<id>.png`（8 张，含官方参考 + 2× 最近邻 + 1:1 + 109×58/58px 预览）；总览 `batch_contact_sheet.png`（附 blocked 清单）。

## 2. 官方来源记录（逐卡）

### 2.1 シルバーガル（Silver Gull / 项目名 银色雄鹰）— 6 张
- 官方商品：**HMA（エイチエムエー）『ウルトラマン80』UGM主力戦闘機 シルバーガル**（非比例，2025-01-08 发售，6,050 日元；円谷プロダクション監修；α号、β号 2 机构成，可分离/合体）。  
  - 电击 Hobby Web 官方商品报道（含 HMA 官方 α/β/合体 3D 商品图）：<https://hobby.dengeki.com/news/2562097/>
  - HLJ 商品页（HMA 监修说明、发售日、官方商品图）：<https://www.hlj.com/ultraman-80-ugm-main-fighter-silver-gull-plastic-model-kit-hma83243>
  - 日本亚马逊/Suruga-ya 商品记录（α号、β号 2 机；可分离合体）：<https://www.suruga-ya.com/zh-hans/product/603181010>
  - Hobby Japan Web 制作评测（仅核对分离/合体机构；其图带 HJ 版权水印，**未**作本体来源）：<https://hjweb.jp/article/2052685/>
- 本体来源（开发期本地名 → 对应官方图）：
  - 合体形态：HMA 官方商品图 `hma83243_0.jpg`（HLJ 官方商品图 URL：<https://www.hlj.com/productimages/hma/hma83243_0.jpg>，1924×1406；©円谷プロ，含“開発中の3Dモデル/カラーリングはイメージ”注记）。
  - α号（高速机）：电击 Hobby 报道所载 HMA 官方 α号 3D 商品图 `dengeki_34.jpg`（800×507；©円谷プロ）。
  - β号（倾斜旋翼全翼机）：电击 Hobby 报道所载 HMA 官方 β号 3D 商品图 `dengeki_22.jpg`（800×507；©円谷プロ）。
  - 以上均已抠出本体（白底差分→主连通域→填孔），官方图下方的日文说明与 © 角标不在抠图内，未进入成品。
- 官方设定（文字核对，非图片源；日文维基）：シルバーガル是复座多用途 VTOL 战斗攻击机，结构为“β号（倾斜旋翼全翼机）上方叠放 α号（高速机）”；合体时操縦席在 α号，分离时二座后移至 β号；α号武装有主翼内激光炮（Fire Stream）、翼根 Laser Shock 炮等；β号主武装为机腹/（第5话起改）机背上部空对地导弹发射机与主翼内激光炮；战法「フォーメーション・ヤマト」为 α号先行急上升诱敌、β号自下方折刀攻击。  
  <https://ja.wikipedia.org/wiki/ウルトラマン80>（航空機・宇宙船 段）
- 逐卡：
  - `silver_eagle_joint`（银鹰联合射击）：合体形态 `hma83243_0.jpg`；多炮门蓝白/橙色光束、火点、翼下红荚舱轮廓光为程序合成。
  - `silver_eagle_tactic`（战术机动）：合体形态 `hma83243_0.jpg`；环形护盾/径向光条/规避速度线为程序合成。
  - `silver_eagle_split`（分离机动）：α号 `dengeki_34.jpg` + β号 `dengeki_22.jpg`（另以 `hma83243_0.jpg` 核对合体关系）；中央白闪、分离光环与轨迹为程序合成。
  - `silver_eagle_lure`（β号诱敌机动）：β号 `dengeki_22.jpg`；橙色诱敌脉冲环、左侧目标标记与火花为程序合成。
  - `silver_eagle_dash`（α号折刀飞行）：α号 `dengeki_34.jpg`；俯冲速度带、橙色刀锋弧、机首光束为程序合成。
  - `silver_eagle_merge`（合体机动）：α号 `dengeki_34.jpg` + β号 `dengeki_22.jpg`（`hma83243_0.jpg` 为合体后形态参考）；对接锁定环/汇合光带为程序合成。
- 自检：α号（单尾、深色大三角翼、翼上 UGM 金色字、红黄饰线、机首黑色/白红）与 β号（两台大型红色圆盘倾斜旋翼舱、白/蓝/红机体、双尾部）为 HMA 2025 官方商品图的不同机体，未混用；合体形态红色旋翼荚舱位于 α号机翼下方。官方图自带“開発中3Dモデル、カラーリングはイメージ用”免责声明，本批按官方图颜色呈现，未自行改色（详见风险）。卡面无人物/文字/水印。

### 2.2 スカイハイヤー（Sky Higher / 项目名 空中战车）— ugm_monster_analysis
- 官方商品：**Fujimi（フジミ模型）1/350 特撮6『単座式主力多目的戦闘攻撃機 スカイハイヤー』**（JAN 4968728092263；2024-09 发售；2024-09-27 出货；全长约 27cm；含独特条纹水贴；官方定价 14,300 日元）。
  - Fujimi 官方商品页：<https://fujimimokei.com/item/items/4968728092263/>
  - HLJ 商品页（含发售日/JAN/商品说明）：<https://www.hlj.com/1-350-scale-single-seat-main-multipurpose-fighter-aircraft-sky-hire-fuj09226>
  - Hobby Search 商品页（JAN/发售信息核对）：<https://www.1999.co.jp/11099293>
- 本体来源：Fujimi 官方商品图 `fuj09226_0.jpg`（本地开发期名；HLJ 官方商品图 URL：<https://www.hlj.com/productimages/fuj/fuj09226_0.jpg>，2093×991；©円谷プロ）。白底抠图后保留整机，官方图右下 © 角标未进入本体。
- 官方设定（文字核对，非图片源；日文维基）：スカイハイヤー为单座主力多用途 VTOL 战斗攻击机，3 台原子力喷气发动机；机首与机翼可折叠成战车形态（剧中未使用）；机首除雷达外，搭载以图像分析怪兽能力的 **ボディリサーチ・レイ**（Body Research Ray）；主武装包括主翼内近距激光炮、カナード翼下 Laser Shock 炮、空对地导弹、热射线ファイヤーストリーム、机首左右炮门的核等离子炮等。  
  <https://ja.wikipedia.org/wiki/ウルトラマン80>（航空機・宇宙船 段）
- 本卡：`ugm_monster_analysis`（怪兽分析摄影）采用官方 Fujimi 商品图的飞行形态整机；从机首射出的青色扫描锥、分析环、格线与左侧分析准星为程序合成的“ボディリサーチ・レイ（图像分析）”演出；未画剧中未出现的战车形态，未添加虚构怪物或人物。
- 自检：Fujimi 官方渲染图的灰色机身、黑/黄机首、红色翼面饰条、蓝绿色座舱盖、双垂尾/腹鳍、翼下导弹等识别点保留；无官方图文字/© 进入成品。注：2024 年 HMA 亦发售过 Sky Higher 套件；本卡只使用 Fujimi 官方渲染图作本体，未与 HMA 图混用（两厂细节/涂装略有差异）。

### 2.3 スペースマミー（Space Mammy / 项目名 宇宙妈咪号）— ugm_mothership_repair
- 本体来源（官方剧照）：讲谈社 TELEMAGA.net 文章《ウルトラマン80』リアリティ重視のメカニック群！》所载官方剧照（©円谷プロ PHOTO／講談社）：  
  文章：<https://cocreco.kodansha.co.jp/telemaga/news/ultraman/ultraseries/NqUfo>  
  图片：<https://d34gglw95p9zsk.cloudfront.net/item_cocreco_images/images/000/218/863/large/bf375596-4ee2-4e60-93f4-b4bf0cc821a7.jpg?1705402643>（本地开发期名 `tm_09.jpg`，968×943）
- 处理：成品底图裁取原图 `y=104..620`（避开左上“©円谷プロ PHOTO／講談社”与底边毛边），宽度 968 → 1500×800；保留官方剧照中的舰体/海面/烟雾/光照关系，整体压暗并偏深蓝，以与同批深色卡面统一；护盾穹顶、径向护盾光条、维修光束、焊花与舰体指示灯为程序合成。版权行不进入成品。
- 辅助核对（不进入成品）：Popy『デラックス スペースマミー』（1980，全长约 37cm）官方商品实物照片 `mammy_1.jpg`，用于核对该舰的舰桥/天线/侧翼/机首轮廓；官方旧商品记录：Popy ポピニカ PB-99 スペースマミー（1980-12-31，全长约 180mm）<https://www.suruga-ya.jp/kaitori/kaitori_detail/607079826> 。  
- 官方设定（文字核对）：スペースマミー 是本来为外宇宙行星探测建造的大型宇宙母舰兼移动前线指令基地；大气圈内用辅助原子力喷气发动机、主翼展开，宇宙中折叠主翼用三基光子发动机；舰桥可前倾/倒立警戒；武装有光子激光炮、大型导弹发射机各1门，第28话追加舰体左右等离子导弹发射机2门、第37话追加舰体下部迎击导弹发射机2门；舰首搭载小型战斗机（剧中未使用）；大气圈内也作为 Sky Higher/Silver Gull 母舰。  
  <https://ja.wikipedia.org/wiki/ウルトラマン80>（航空機・宇宙船 段）
- 自检：`ugm_mothership_repair`（母舰修整）仅以官方剧照为底图，舰首、舰桥、天线、侧翼与发光窗位置保留；无人物（官方剧照本身也无人物）；无文字/©/水印；护盾/维修光束属技能演出。

## 3. BLOCKED 清单（5 张，未产出最终卡图）

| 卡名 | 被阻塞的对象/需求 | 已查证内容 | 阻塞原因 |
|---|---|---|---|
| `ugm_spark_ray`（电光棒射线） | 太空七号 スペース7号（或其“电光棒射线”武装） | スペース7号 = UNDA 外宇宙行星探测船，仅第23话登场；由《スターウルフ》バッカスIII世号中号微缩模型改造；官方写真集《ウルトラマン80 UGM超兵器写真集》目录 P54 有「スペース7号」特摄剧照；官方设定/剧集中无“电光棒/Spark Ray”武装条目 | 无官方可下载的完整 Space 7 本体图（讲谈社 TELEMAGA メカ文章、TVer 第23话图、出版社样张均无可用全貌；SAMPLE 样张有水印；博客仅见局部蓝光屏摄/裁切照片）→ 无法确认本体，且“电光棒射线”无官方依据 → blocked |
| `ugm_r1_missile`（在途R-1导弹） | R-1 导弹本体/发射形态 | 日文维基“その他の装備”：R1ミサイル用于迎击被宇宙阿米巴占据的スペース7号；自爆装置因陨石接触故障，最终由スペースマミー的迎击导弹击毁 | 只有文字设定，无 R-1 导弹官方设计图/剧照/商品；不能自由设计导弹外观 → blocked |
| `ugm_laser_gun`（UGM光线枪·激光） | UGM 队员携行光线枪 ライザーガン（Riser Gun）的激光模式 | 官方设定：ライザーガン 可换弹夹成为激光枪/火炎枪/麻醉枪；官方写真集目录 P88 有ライザーガン；1980 年 Popy 曾发售ライザーガン玩具（含“UGM隊員手帳”套装），但收藏评测明确“本编よりかなり派手な色使い”（玩具配色远较剧中原型花哨） | 未找到 Bandai/圆谷官网托管的剧中道具/官方商品白底图；网上流传的 Popy 玩具图颜色与剧中原型明显不同，用它会降低“原著贴合”可信度 → blocked（如提供官方写真集 P88 道具照或官方剧照即可开做） |
| `ugm_flame_gun`（UGM光线枪·火焰） | 同上（Riser Gun 火炎模式） | 同上 | 同上 → blocked |
| `amoeba_overflow`（外溢阿米巴） | 宇宙阿米巴 / アメーバ怪獣アメーザ 或“外溢阿米巴”污染体 | 第23话宇宙阿米巴/アメーザ（アメーバ怪獣）设定；官方写真集收录的是机械/装备，不含アメーザ特摄照片；网上可搜到部分剧集截图（来自博客，画质有限/带字幕）及 Y·MSF 软胶（第三方软胶，非 Bandai/Plex 官方商品，且为强风格化造型） | “外溢阿米巴”是游戏内污染状态，没有官方独立造型；可得的アメーザ剧照仅来自非官方博客且带字幕/低清，Y·MSF 软胶非官方商品，均不满足“官方商品/官方剧照”的严格口径 → blocked |

**blocked 事项的后续解锁条件（建议）**
- 官方写真集《ウルトラマン80 UGM超兵器写真集》（円谷プロダクション監修，復刊ドットコム，2025-04-22，ISBN 978-4-8354-5954-7；104 页、全彩、约 900 张）收录：
  - P02 スペースマミー、P12 スカイハイヤー、P22 シルバーガル、P28 α号、P36 β号、P54 スペース7号、P70 スカウターS7、P88 ライザーガン（均为当時プロップ/特报剧照）。
  - 参考：官方出版页 <https://www.fukkan.com/fk/CartSearchDetail?i_no=68337599> ；7net <https://7net.omni7.jp/detail/1107585174.html> 。若 lead 能提供该书 P54（Space 7）与 P88（Riser Gun）的清晰扫描/翻拍，本组可立即补做 `ugm_spark_ray`、`ugm_laser_gun`、`ugm_flame_gun` 的官方本体卡；R-1 导弹、アメーザ 仍需官方剧照/设定图。

## 4. 制作流程（无 AI 重绘）

脚本：`tools/cardart-ugm.py`（自检拼版 `tools/cardart-ugm-sheets.py`）。  
本批**未使用 ComfyUI / Z-Image 等任何图像生成渠道**，无生成 seed。程序背景 RNG seed：`ugm_monster_analysis`=201、`silver_eagle_joint`=202、`silver_eagle_tactic`=203、`silver_eagle_split`=204、`silver_eagle_lure`=205、`silver_eagle_dash`=206、`silver_eagle_merge`=207；`ugm_mothership_repair` 以官方剧照为底图后做确定性光效（无 RNG）。

1. HMA Silver Gull / Fujimi Sky Higher：读取官方白底商品图 → 四周白底中值差分（阈值 22–26）→ 取最大连通域（文字/© 为独立小连通域，自动排除）→ 填内部孔洞 → 3×3 形态学闭运算+1px 收缩+0.55px 羽化 → RGBA 本体。
2. 程序合成：深蓝/暗色星空（多层平滑随机云+星点+径向辉光）+ 合体/分离机体 + 程序光束/护盾环/扫描锥/速度线/轨迹/火花/轮廓光/暗角。
3. 母舰修整：官方剧照裁掉版权行→Lanczos 缩到 1500×800→深蓝/低亮度统一调色→叠护盾椭圆、径向护盾光条、三束绿/青维修光束、焊花与指示灯。
4. 输出：1500×800 母版（仅开发期）→ BOX 降至 375×200 → Color 1.12 / Contrast 1.06 → MEDIANCUT 量化 40 色 → RGB PNG。
5. 未改 `assets/art_hd/**`、既有卡图、`data/**`、`js/**`、`tests/**`、`agents/**` 或他人文件；未提交 Git。

## 5. 自检结果

- 8/8 成品存在，PIL 核验均为 **375×200 / RGB / 精确 40 色**；每张对比表含官方参考、成品 2× 最近邻、1:1、UI 58px（109×58）预览；`batch_contact_sheet.png` 含 58px 实际尺寸行与 blocked 清单。
- 逐卡：
  - `ugm_monster_analysis`：Fujimi 官方 Sky Higher 本体（灰紫机身/黑黄机首/红色翼面饰条/蓝绿座舱）；青色扫描锥、分析环与准星为程序合成；58px 可辨为战机+扫描束；无人物/文字/水印。
  - `silver_eagle_joint` / `silver_eagle_tactic`：HMA 官方合体形态，α号机翼、双尾与下方β号红色旋翼荚舱关系与官方图一致；多向光束 / 护盾环为合成光效；无人物/文字/水印。
  - `silver_eagle_split`：α号在左上、β号在右下分离，二者与官方单机图一致；中央白闪/轨迹为合成；无人物/文字/水印。
  - `silver_eagle_lure`：β号单机（白/蓝/红机体、两只红色圆盘旋翼舱、双尾）与官方图一致；橙色诱敌环/瞄准图形为合成；无人物/文字/水印。
  - `silver_eagle_dash`：α号单机（单尾高速机、深色三角翼、UGM 金色字）与官方图一致；速度线/橙色刀锋/机首光束为合成；无人物/文字/水印。
  - `silver_eagle_merge`：α号、β号官方单机与合体后的相对方位正确；对接环与汇合光带为合成；无人物/文字/水印。
  - `ugm_mothership_repair`：官方剧照的 Space Mammy 舰体/舰桥/天线/侧翼完整，裁掉版权行后无文字；深蓝调色与护盾/维修光束/焊花为合成；无人物/文字/水印。
- 背景一致性：7 张星空卡共用深蓝/暗色程序星空风格；母舰修整为深蓝夜色剧照底（剪掉 © 后统一压暗），同属暗色系。对比表背景不影响成品。

## 6. 需要的 data 接线

由 content 在 `data/cards.json` 为以下 8 个完成任务写入 `"art": "assets/art/cards/<id>.png"`（本次未改 `data/**`；这 8 条原 `art` 为空）：
`ugm_monster_analysis`、`silver_eagle_joint`、`silver_eagle_tactic`、`silver_eagle_split`、`silver_eagle_lure`、`silver_eagle_dash`、`silver_eagle_merge`、`ugm_mothership_repair`。

以下 5 个 blocked 任务**不要接线为新卡图**，等待官方参考补齐后再开做：
`ugm_spark_ray`、`ugm_r1_missile`、`ugm_laser_gun`、`ugm_flame_gun`、`amoeba_overflow`。

## 7. 风险与未确认点

1. **HMA 官方图自带免责声明**：HMA 2025 商品图注明“画像は開発中の3Dモデルを使用したイメージ画です。カラーリングはイメージ用の物で塗装の参考になる物ではございません。実際の製品とは異なることがございます。”本批按 HMA 官方商品图所呈现的 α/β/合体形态与配色制作；如 QA 要求逐色对应 1980 剧中原型，需用官方写真集 P22/P28/P36 的当時プロップ照片再核对（机体结构/轮廓来自 HMA 官方图与圆谷监修；未自行设计）。
2. **Silver Gull 的 α号/β号/合体三张参考图均来自同一 HMA 官方商品线**（HMA 3D 商品图），未混用旧 Popy PC-01 玩具或同人图；Hobby Japan 的 HJ 水印图只用于核对分离机构，未作本体来源。Silver Gull 的正式中文名在项目中为“银色雄鹰”，官方日文名为“シルバーガル / Silver Gull”；本批按项目 id `silver_eagle_*` 与机体表处理，未改名称。
3. **Sky Higher 采用 Fujimi 官方 1/350 套件渲染图**；2024 年 HMA 亦发售过 Sky Higher 官方套件，两者细节与配色可能略异；本批未在两厂图间混用。未绘制剧外未使用的“战车形态”。车身涂装以 Fujimi 官方图为据。
4. **Space Mammy 官方剧照**为 968×943 印刷/网络图，成品裁取 968×516 后放大到 1500×800，细节偏软；画面有原始烟雾/海面与胶片颗粒（代码未锐化机体）；若 QA 需要更高清官方本体，需官方写真集 P02 的扫描或原始剧照。护盾/维修光束/焊花为程序技能演出，不是官方镜头；未添加新武装或结构。
5. **blocked 的 5 张**未出图，不能算“全部 13 张完成”。其中 Space 7 / Riser Gun 在官方写真集有清晰剧照（P54 / P88），一旦能拿到官方图可较容易解锁；`ugm_r1_missile` 与 `amoeba_overflow` 还缺具体官方造型参考。请 lead 决定是否统一上报为“UGM 线 8/13 完成、5 张待官方参考”。在未取得官方参考前，不为凑数用同人图、自由设计、AI 重绘或配色明显失真的旧玩具图。

## 8. 临时文件清理

- 已删除 `assets/ref/cardart-ugm/`（本批全部官方参考下载、搜索候选、预览拼图、博客/书页样张等约 220 个文件）。
- 已删除 `assets/raw/cardart-ugm/`（抠图、1500×800 母版、预览与测试文件）。
- 未触碰其他批次目录（如 `assets/ref/cardart-mac-xig`、`assets/ref/cardart-mat-tac-zat`、`assets/raw/cardart-hawk` 等）；未改既有 `assets/art_hd`、既有卡图、`data/**`、`js/**`、`tests/**`、`agents/**` 或他人脚本；未提交 Git。
- 保留：8 张最终卡图、`card_art_samples/ugm/` 下 8 张 compare + 1 张 batch_contact_sheet + 本 SOURCES.md、`tools/cardart-ugm.py`、`tools/cardart-ugm-sheets.py` 作为记录。

---

## 9. 补漏（art-3，2026-12-17）：解 block 2 张，仍 blocked 3 张

- 结论：**新增解 block 2 张**：`ugm_spark_ray`、`amoeba_overflow`；**仍 blocked 3 张**：`ugm_r1_missile`、`ugm_laser_gun`、`ugm_flame_gun`。
- 新路线：复查 Fandom Ultraman Wiki 的 UGM / Space 7 / Amoeza 条目与图库（此前 block 时未取到这些官方剧照收录图），取得无水印、无字幕、无人物/奥特曼的官方剧照：
  - `File:Space 7.png` —— スペース7号 / 太空七号 官方剧照，2306×1138。
  - `File:Amoeza HD 032.png` —— アメーザ / Amoeba Monster 官方高清剧照，1030×1530。
  - `File:Space amoeba.png` —— 宇宙アメーバ 官方剧照，423×320（仅作第二参考，未进入成品像素）。
- 制作口径与第二波 A 组一致：**未使用 AI 生成/重绘**；机体/怪兽本体为官方剧照原像素（裁 16:9 + 冷/暗青绿色调统一，未重绘、未补全结构）；光束/电弧/黏菌/波纹/粒子为 Pillow/NumPy 程序合成；无人物、无奥特曼、无文字/水印/边框。

### 9.1 新解 block 资产（2 张）

| 卡名 | 卡 id | 持有者 | 最终文件 | 规格 | 字节 | SHA-256（前 16） |
|---|---|---|---|---|---|---|
| 电光棒射线 | `ugm_spark_ray` | T1 太空七号（`ugm_space7` / Space 7） | `assets/art/cards/ugm_spark_ray.png` | 375×200 / RGB PNG / 40 色 | 33839 | `249ced26b7047d02` |
| 外溢阿米巴 | `amoeba_overflow` | T1 太空七号（`ugm_space7`）卡组诅咒卡 | `assets/art/cards/amoeba_overflow.png` | 375×200 / RGB PNG / 40 色 | 61638 | `b32daff0c613c542` |

自检：`card_art_samples/ugm/compare_ugm_spark_ray.png`、`compare_amoeba_overflow.png`（官方参考 + 成品 2× 最近邻 + 1:1 + 109×58 / 58px 预览）；小总览 `unblocked_contact_sheet.png`。未改动原有 8 张 compare、`batch_contact_sheet.png` 或任何既有卡图。

### 9.2 官方来源（URL + 图注 + 对应卡）

- **`ugm_spark_ray`（电光棒射线）**
  - 主参考 / 画面基底：`File:Space 7.png`（2306×1138，第23话宇宙空镜；画面内无人物/字幕/水印）—— スペース7号 / Space 7。
    - 文件页：<https://ultra.fandom.com/wiki/File:Space_7.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/e/e1/Space_7.png>
  - 官方设定（文字）：スペース7号 = UNDA 外宇宙行星探测船（第23话登场；返航途中被宇宙阿米巴袭击/占据）；见 Fandom「UGM (Utility Government Members)」条目 Space 7 段、日文 Wikipedia「ウルトラマン80」、Fandom「S.O.S.!! Invasion of the Space Amoeba」条目。
  - 解除理由：原 blocked 的核心是“无官方可下载完整 Space 7 本体图”。本次在 Fandom UGM 页面图库取得第23话官方剧照 `Space 7.png`（2306×1138，整舰全貌、无水印/字幕/人物），以官方剧照为基底出图（与同批 `ugm_mothership_repair` 使用官方剧照作底图的先例一致）。
  - 未确认点：**「电光棒射线」没有官方同名武装条目**（原 block 记录即指出）。本卡按「官方 Space 7 机体 + 程序合成青白电光射线/分叉电弧/能量环」表现光线伤害与“耐久<65% 获能源”，与第二波 `red_flash`、`water_jet` 等“卡名演出”口径一致；若 QA 要求卡名必须对应官方武装，则此卡仍应视为 blocked（本体官方、演出为创作）。
- **`amoeba_overflow`（外溢阿米巴）**
  - 主参考 / 画面基底：`File:Amoeza HD 032.png`（1030×1530，官方高清剧照；无 Ultraman/人物/字幕/水印）—— アメーザ / Amoeba Monster（アメーバ怪獣）。
    - 文件页：<https://ultra.fandom.com/wiki/File:Amoeza_HD_032.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/6/66/Amoeza_HD_032.png>
  - 第二参考（仅作交叉核对，未进入成品像素）：`File:Space amoeba.png`（423×320，宇宙アメーバ 剧照）。
    - 文件页：<https://ultra.fandom.com/wiki/File:Space_amoeba.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/0/04/Space_amoeba.png>
  - 官方设定：第23话「SOS!! 宇宙アメーバの大侵略」登场的アメーバ怪獣アメーザ / 宇宙阿米巴；见 Fandom「Amoeza」条目、第23话条目、日文 Wikipedia「ウルトラマン80」。
  - 解除理由：原 blocked 时仅见博客低清/带字幕截图与 Y·MSF 非官方软胶。本次取得 Fandom 收录的官方高清剧照 `Amoeza HD 032.png`（1030×1530，干净无字幕/无水印/无奥特曼），达到质量门槛。
  - 口径说明：「外溢阿米巴」是游戏内污染状态，**没有独立官方造型**；本卡以第23话官方阿米巴怪兽アメーザ（污染太空七号的宇宙阿米巴）为官方本体，配程序合成的外溢黏菌球泡/污染波纹/孢子，表达诅咒卡主题。
  - 未确认点：怪兽“阿米巴/アメーザ”与卡面“外溢阿米巴”诅咒并非一一对应的官方卡图设定（属游戏内表现）；如 QA 要求“诅咒卡不得使用怪兽剧照”，则此卡应退回 blocked。

### 9.3 仍 blocked（3 张）与本次已尝试来源

| 卡 id | 仍 blocked 原因 | 本次新尝试（无可用结果） |
|---|---|---|
| `ugm_r1_missile` | 仅有文字设定（R1ミサイル：拦截被阿米巴占据的 Space 7 的多级重型导弹），无官方设计图/剧照/商品 | 复查 Fandom「UGM」条目全文与 96 个 UGM 图片：R1 Missile 仅文字条目，无图；无 Bandai/厂商商品记录；维持 blocked（不自由设计导弹造型） |
| `ugm_laser_gun` | 无合格官方本体图（写真集 P88 纸质/样张带 SAMPLE；Popy 1980 玩具配色明显失真） | Fandom UGM 页面找到 `File:Laser-Gun.jpg`（“Riser Gun”）：仅 **250×188** 的道具照，枪身躺在印有英文文字的报纸上（背景含大量报纸文字、低清模糊）；不满足“清晰、无文字背景、可确认官方”的质量门槛，未采用；维持 blocked |
| `ugm_flame_gun` | 同上（Riser Gun 火炎模式） | 同上；同一道具不同弹夹模式无独立官方图；维持 blocked |

- 仍 blocked 的 3 张**未创建**任何 `assets/art/cards/<id>.png`，请 content 不要接线；`ugm_laser_gun`/`ugm_flame_gun`/`ugm_r1_missile` 待官方写真集 P88 清晰扫描或官方道具图后再开做。

### 9.4 需 content 接线（新增 2 张）

请 content 在 `data/cards.json` 为以下 2 个 id 写入 `"art": "assets/art/cards/<id>.png"`（本次未改 `data/**`）：
`ugm_spark_ray`、`amoeba_overflow`。
仍 blocked 的 `ugm_r1_missile`、`ugm_laser_gun`、`ugm_flame_gun` 不应接线。

### 9.5 补漏脚本与临时文件清理

- 脚本：`tools/cardart-ugm-unblock.py`（合成/量化）、`tools/cardart-ugm-unblock-sheets.py`（compare + 小总览）。复用 `tools/cardart-xio-sssp.py` 的绘制辅助函数（仅 import，未修改）。未改动 `tools/cardart-ugm.py` / `tools/cardart-ugm-sheets.py`。
- 已删除 `assets/ref/cardart-ugm-unblock/`（Space_7 / Amoeza_HD_032 / Space_amoeba 临时参考）、`assets/raw/cardart-ugm-unblock/`（母版/预览）、`.tmp/art3try/`（检索期临时图）；已清理 `tools/__pycache__/cardart-xio-sssp*.pyc`。
- 未触碰其他批次目录/文件、`assets/art_hd/**`、既有卡图、`data/**`、`js/**`、`tests/**`、共享文档；未提交 Git。

---

## 10. 补漏第二轮（art-3，2026-12-17，goal round 1）：`ugm_r1_missile` 解 block；LASER-GUN 线索核对（2 张仍 blocked）

- 结论：本轮 **解 block 1 张**：`ugm_r1_missile`；**仍 blocked 2 张**：`ugm_laser_gun`、`ugm_flame_gun`（lead 提供的 `File:LASER-GUN.png` 经核对是 MAT 的 Laser Gun SP-70，不是 UGM Riser Gun）。
- 另：lead 提供的 `Missile R-1 2.png` / `Missile R-1 3.png` 经核对是 1966《奥特曼》TDF 的 Planet-Attack Missile R-1，并非本卡 UGM 的 R-1，未采用。

### 10.1 新解 block 资产：`ugm_r1_missile`（在途R-1导弹）

| 卡名 | 卡 id | 持有者 | 最终文件 | 规格 | 字节 | SHA-256（前 16） |
|---|---|---|---|---|---|---|
| 在途R-1导弹 | `ugm_r1_missile` | T1 太空七号（`ugm_space7`）卡组技能卡（exhaust） | `assets/art/cards/ugm_r1_missile.png` | 375×200 / RGB PNG / 40 色 | 38660 | `be650feb3c2c2e76` |

自检：`card_art_samples/ugm/compare_ugm_r1_missile.png`（官方参考① R-1 剧照 + 参考② Space 7 交叉 + 成品 2×/1:1/58px）；`unblocked_contact_sheet.png` 已更新为 3 张解 block 卡（`ugm_spark_ray`、`amoeba_overflow`、`ugm_r1_missile`）。未动原 8 张 compare / `batch_contact_sheet.png` / 既有卡图；前一节 2 张哈希复核未变（`ugm_spark_ray` 249ced26b7047d02；`amoeba_overflow` b32daff0c613c542）。

**官方来源**

- 主参考 / 画面基底：`File:R1 Missile.png`（1610×1208，官方剧照：R-1 导弹于海边发射场发射，白色多级弹体 + 蓝色环带 + 助推器，发射架/烟雾/水面倒影；画面内无人物/字幕/水印）。
  - 文件页：<https://ultra.fandom.com/wiki/File:R1_Missile.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/c/ce/R1_Missile.png>
  - 归属核对：该文件**唯一使用页面为 `UGM (Utility Government Members)`**（API `list=imageusage`），图库说明为 `R1 Missile.png|R1 Missile`，紧接文字「R1 Missile：A multi-stage heavy missile used to intercept Space 7, which was controlled by Amoeza」；上传者 Mrmarkertw，2024-04-25。
- 交叉参考（`compare_ugm_r1_missile.png` 参考②，不进入成品像素）：`File:Space 7.png`（2306×1138，スペース7号 官方剧照，见 §9.2）—— R-1 的拦截对象。
- 官方设定：R1ミサイル = 拦截被宇宙阿米巴占据的スペース7号的多级重型导弹（Fandom UGM 条目 / 日文维基「ウルトラマン80」/ 第23话「SOS!! 宇宙アメーバの大侵略」）。

**处理**：`R1_Missile.png` 直接作画面基底：裁 16:9 `(0,40,1610,946)` → 1500×800；整体按黄昏/夜色调色（tint 0.58/0.68/0.96）并压暗；**未重绘**导弹、发射架、山体、水面或倒影。程序合成：尾焰/发射底光（暖橙白）、上升段 3 道激波环、星点、自弹头向右上的在途虚线光迹、3 处目标锁定环/十字标记、火星 —— 表达「下一回合开始时对敌方全体造成 16 点火力（延期打击）」与“在途”。无人物/奥特曼/文字/水印/边框。

**口径 / 未确认点**：原 block 为“仅文字设定、无 R-1 导弹官方图”；现取得 UGM 条目使用的官方剧照 `R1 Missile.png`，弹体、发射架与发射场景均为官方剧照原像素，故解 block。卡面的“黄昏色调 / 在途轨迹 / 多目标标记”为程序演出（原剧照为白天发射场景）；R-1 升空飞向 Space 7 的“在途”画面本身并非官方镜头（官方剧照为发射瞬间）。若 QA 要求必须以官方白天原色呈现，可另议色调。

### 10.2 `File:LASER-GUN.png` 核对结果（未采用；`ugm_laser_gun`、`ugm_flame_gun` 仍 blocked）

lead 提供的 `File:LASER-GUN.png`（501×127，白底清晰侧视道具图）经 API 核对：

- 文件页：<https://ultra.fandom.com/wiki/File:LASER-GUN.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/0/0d/LASER-GUN.png> ；上传者 Gabirurezende，2020-06-07。
- **唯一使用页面 = `MAT (Monster Attack Team)`**（API `list=imageusage`），图库说明为 `LASER-GUN.png|Laser Gun SP-70`，紧接文字「Laser Gun SP-70（レーザーガンSP-70）：A ray gun that fires an extremely hot laser」——即 1971《归来的奥特曼》MAT 的「Laser Gun SP-70」长管光线枪（锥形枪口 + 圆筒冷却罐 + 枪托），**不是** 1980《奥特曼80》UGM 的「ライザーガン / Riser Gun」紧凑型手枪。
- 对照：`UGM (Utility Government Members)` 条目的「Riser Gun」条目（可换弹夹切换 flame / laser / tranquilizer 三模式）所用图是 `File:Laser-Gun.jpg`（250×188，枪体放在印有英文的报纸上的低清照，见 §9.3）；两文件不是同一张。
- 结论：`LASER-GUN.png` 为 MAT 的 Laser Gun SP-70，**不得**用于 UGM 的 `ugm_laser_gun` / `ugm_flame_gun`；两者**仍 blocked**（质量合格的 UGM Riser Gun 官方道具图仍只有 250×188 报纸背景版；Popy 1980 玩具配色失真；写真集 P88 不可用）。本卡组的 `ugm_laser_gun` / `ugm_flame_gun` 是 UGM 的 Riser Gun，不能用 MAT 的枪替代。

### 10.3 `Missile R-1 2.png` / `Missile R-1 3.png` 核对（未采用）

- `File:Missile R-1 2.png`（1604×1202）与 `File:Missile R-1 3.png`（1610×1204，发射筒内蓝色光柱）经 API `imageusage` 核对，**使用页面均为 `TDF (Terrestrial Defense Force)`**，图库说明分别为 `Planet-Attack Missile R1` / `Planet-Attack Missile R-1` —— 即 1966《奥特曼》中 TDF 开发的“行星攻击导弹 R-1”（室内发射设施 / 发射筒），**并非** 1980《奥特曼80》UGM 的 R1ミサイル（同字母数字命名，不同作品 / 不同道具）。
- 因此这两张**未采用、未进入成品**；`ugm_r1_missile` 只使用 UGM 页面的 `File:R1 Missile.png`。特此记录，避免后续误用。

### 10.4 当前仍 blocked（UGM 2 张 + MAC/XIG 4 张，未变）

- UGM：`ugm_laser_gun`、`ugm_flame_gun`（见 §10.2）。
- MAC+XIG：`missile_cluster`、`mac2_separate`、`mac2_wide_strike`、`xig_space_laser`（本轮未再尝试；见 `card_art_samples/mac-xig/SOURCES.md` §9）。
- 未创建上述 6 个 id 的任何卡图 / 占位图。

### 10.5 需 content 接线（新增 1 张）

请 content 为 `ugm_r1_missile` 写入 `"art": "assets/art/cards/ugm_r1_missile.png"`（§9.4 的 `ugm_spark_ray`、`amoeba_overflow` 若尚未接线请一并处理）；`ugm_laser_gun`、`ugm_flame_gun` 仍不应接线。

### 10.6 脚本与清理

- `tools/cardart-ugm-unblock.py` 追加 `card_ugm_r1_missile()`（复用本脚本的 `fit_still` 与 xio 光效辅助）；`tools/cardart-ugm-unblock-sheets.py` 的 META 追加 `ugm_r1_missile`，`unblocked_contact_sheet.png` 更新为 3 张。未改 `tools/cardart-ugm.py` 等他人脚本。
- 已删除本轮 `assets/ref/cardart-ugm-unblock/`（R1_Missile / Space_7 / Amoeza 等参考与预览）、`assets/raw/cardart-ugm-unblock/`（母版 / 预览）、`tools/__pycache__/cardart-xio-sssp*.pyc`。
- 未动 `data/**`、`js/**`、`tests/**`、共享文档、其他批次或既有卡图；未提交 Git。

---

## 11. 补漏第三轮（art-3，2026-12-17，lead goal round 2）：`ugm_laser_gun`、`ugm_flame_gun` 用官方低清道具照出图

- 结论：**解 block 2 张**：`ugm_laser_gun`（UGM光线枪·激光）、`ugm_flame_gun`（UGM光线枪·火焰）。**UGM 线 13/13 完成、0 blocked**。
- 依据：lead 指示以 UGM 条目唯一官方 Riser Gun 本体 `File:Laser-Gun.jpg`（250×188，枪置于英文报纸上）作“官方低清道具照 + 程序演出”，并特别在 compare 展示官方低清原图 vs 成品，供 lead 最终判断。未采用 Popy 1980 玩具照、未采用 MAT 的 `LASER-GUN.png`（Laser Gun SP-70，见 §10.2）。

### 11.1 新解 block 资产（2 张）

| 卡名 | 卡 id | 持有者 | 最终文件 | 规格 | 字节 | SHA-256（前 16） |
|---|---|---|---|---|---|---|
| UGM光线枪·激光 | `ugm_laser_gun` | T1 太空七号（`ugm_space7`）卡组攻击卡 | `assets/art/cards/ugm_laser_gun.png` | 375×200 / RGB PNG / 40 色 | 27863 | `769d28f038cff59a` |
| UGM光线枪·火焰 | `ugm_flame_gun` | T1 太空七号（`ugm_space7`）卡组攻击卡 | `assets/art/cards/ugm_flame_gun.png` | 375×200 / RGB PNG / 40 色 | 24975 | `d8a75c0be7b9dd9d` |

自检：`card_art_samples/ugm/compare_ugm_laser_gun.png`、`compare_ugm_flame_gun.png`（**左：官方低清原图 Laser-Gun.jpg 250×188 放大展示**；右：成品 2× 最近邻 + 1:1 + 109×58/58px 预览）；`unblocked_contact_sheet.png` 更新为 5 张解 block 卡。前置 §9/§10 的 3 张哈希复核未变（`ugm_spark_ray` 249ced26b7047d02、`amoeba_overflow` b32daff0c613c542、`ugm_r1_missile` be650feb3c2c2e76）；原 8 张 compare 与 `batch_contact_sheet.png` 未动。

### 11.2 官方来源（URL + 图注 + 核对）

- **唯一官方 Riser Gun 本体（两张共用）**：`File:Laser-Gun.jpg`（250×188，官方道具照：Riser Gun 置于英文报纸上；无版权水印/角标）。
  - 文件页：<https://ultra.fandom.com/wiki/File:Laser-Gun.jpg> ；原图：<https://static.wikia.nocookie.net/ultra/images/8/8c/Laser-Gun.jpg> ；上传者 Gabirurezende，2013-06-04。
  - 归属核对（API `list=imageusage`）：**唯一使用页面为 `UGM (Utility Government Members)`**；图库说明 `Laser-Gun.jpg|Riser Gun`；紧接文字「Riser Gun（ライザーガン）：A compact sidearm used by UGM members. It switches between flame, laser, and tranquilizer modes by changing cartridges.」——即 UGM 队员携行光线枪 Riser Gun，可换弹夹切换火焰/激光/麻醉三模式。本批 `ugm_laser_gun` / `ugm_flame_gun` 即对应其中 laser / flame 两种模式。
  - 官方设定/出版佐证：日文 Wikipedia「ウルトラマン80」；官方写真集《ウルトラマン80 UGM超兵器写真集》（復刊ドットコム，2025，P88「ライザーガン」）。
  - 排除项：`File:LASER-GUN.png`（501×127 白底长枪）使用页面仅 MAT、图注「Laser Gun SP-70」，为 MAT 光线枪（1971），**不是** UGM Riser Gun（§10.2）；Popy 1980 玩具配色与剧中不符，未采用。
- **背景 / 组合来源**：`File:Space 7.png`（2306×1138，スペース7号 官方剧照，见 §9.2）——作暗蓝背景（水平翻转 + 冷蓝压暗 + 弱化，让前景枪体可读）；未改舰体。

### 11.3 制作流程（保守，无生成式补全 / 无重绘）

脚本：`tools/cardart-ugm-riser-cut.py`（抠图）→ `tools/cardart-ugm-riser.py`（合成/量化）；复用 `tools/cardart-xio-sssp.py` 光效辅助（仅 import）。

1. **手工多边形抠图**：在 5× 放大视图上逐点描出枪体外轮廓（主轮廓 MAIN：枪管/枪口/肋状散热段/扳机护圈/后部/顶部圆钮；握把 GRIP 并集），在 1250×940（5×）画布上栅格化 → 高斯羽化（半径 3.2px@5× ≈ 0.64 原图像素）；用该 alpha 从官方原图剥出枪体。**不含报纸背景/英文字**（成品中无任何可读文字）。
2. **保守放大**：官方 250×188 原图 → 5× LANCZOS 到 1250×940 → 按 alpha 裁切 → 顺时针旋转 24°（使枪身近水平、枪口朝右，便于构图；同一官方本体，仅旋转）→ `cut_riser_rot.png`（1023×507）→ 在 1500×800 母版上以 1000px 宽 LANCZOS 贴入（≈0.98×），即母版 ≈4.9×源图、成品 1:1 中枪体约 250×124px ≈ 源图 1.1×。**没有 AI 超分 / 生成式补全 / 重绘结构**；仅对枪体做轻微对比/增益/冷暖统一（gain≈1.08、contrast≈1.08，色偏 ±4%）。
3. **构图**：Space 7 官方剧照（16:9、水平翻转、tint 0.52/0.64/0.94、dim 0.74）作暗蓝背景 + 星点/柔光；Riser Gun 抠图置左下—中，枪口朝右；**枪体轮廓、肋状散热段、扳机护圈、握把、后部圆钮与顶部圆钮均来自官方原图像素**；无新造结构。
4. **程序演出**：
   - `ugm_laser_gun`（青白激光）：枪口青白激光束（核心白 + 青蓝外晕 + 锥形光）指向右侧；命中处蓝色六边护盾（有缺口）+ 碎片/火花；枪口闪光、能量环、星点 —— 对应「攻击前额外削减目标 4 点护盾，随后造成 8 点光线伤害」。
   - `ugm_flame_gun`（橙红火焰）：枪口橙红火焰喷流（外橙内白 + 多层火舌 + 湍流火团）向右喷出，余烬/火星 + 火焰末端的绿毒烟 hint —— 对应「6 火力 + 2 层炙蚀 + 移除手牌 1 张外溢阿米巴」。
5. **量化**：1500×800 → BOX 375×200 → Color 1.12 / Contrast 1.06 → MEDIANCUT 40 色 → RGB PNG。

### 11.4 低清来源与质量边界（请 lead / QA 终判）

- **低清来源已明示**：唯一官方本体原图仅 **250×188**（枪体约占 223×133px），本身带明显模糊与压缩痕迹；成品中的“软”来自原图，未用 AI 补造细节/重绘结构。成品 1:1 中枪体约 250×124px（≈源图 1.1×），**在 375×200 下可辨认**：长枪管（前段光滑 + 中段肋状散热段）、枪口、扳机护圈椭圆、深色握把、后部圆钮与顶部圆钮、整体银灰金属 + 深色握把配色。**58px（109×58）UI 预览下枪体仅约 30px 宽，无法清晰辨认细节**（与同批小细节卡一致，属低清源限制；见 compare 中 58px 预览）。
- **抠图精度**：手工多边形按 5× 视图描边（非自动精准分割），边缘带原始模糊与轻微羽化/暗底残留；已去除报纸与全部英文字（成品无可读文字，原报纸上的 "Times" 等字样均在 mask 外）。握把底缘/枪管下沿等局部可能有 1–2px 源的模糊过渡，属官方低清源本身。
- **结论取舍**：按 lead 指示，作为「官方低清道具照 + 程序演出」成品交付，并在 compare 特示官方低清原图 vs 成品供 lead 最终判断；若 lead/QA 认为低清模糊程度不达成品门槛，可整体退回 blocked（两张一并处理），不另以同人/玩具/AI 替代。
- 另：lead 最初线索中的 `File:LASER-GUN.png` 经核对为 MAT 的 Laser Gun SP-70，未用于本批（§10.2）。

### 11.5 当前 blocked 清单（仅剩 MAC + XIG 4 张；UGM 0）

- `missile_cluster`（F-106）、`mac2_separate`、`mac2_wide_strike`（Maccy 2 分离形态）、`xig_space_laser`（Phoenix / 对空间激光系统）—— 见 `card_art_samples/mac-xig/SOURCES.md` §5、§9。本轮未再尝试，未创建任何卡图/占位。

### 11.6 需 content 接线（新增 2 张）

请 content 为 `ugm_laser_gun`、`ugm_flame_gun` 写入 `"art": "assets/art/cards/<id>.png"`；并核对 §9.4/§10.5 的 `ugm_spark_ray`、`amoeba_overflow`、`ugm_r1_missile` 已接线。**UGM 线 13 张可全部接线**；MAC+XIG 的 4 张仍不应接线。

### 11.7 脚本与清理

- 新增 `tools/cardart-ugm-riser-cut.py`（手工多边形抠图 → `cut_riser.png` / `cut_riser_rot.png`）、`tools/cardart-ugm-riser.py`（合成/量化）。`tools/cardart-ugm-unblock-sheets.py` META 追加两张，`unblocked_contact_sheet.png` 更新为 5 张。未改 `tools/cardart-ugm.py` 等他人脚本。
- 本轮已删除 `assets/ref/cardart-ugm-unblock/`（Laser-Gun.jpg、Space_7、R1_Missile、Amoeza_HD_032、Space_amoeba 及全部网格/预览/叠加调试图）、`assets/raw/cardart-ugm-unblock/`（cut_riser*.png、母版、预览）、`tools/__pycache__/**`（本轮 import 产生的 `cardart-xio-sssp*.pyc`、`cardart-ugm-riser-cut*.pyc`、`cardart-ugm-unblock*.pyc`）。
- 未动 `data/**`、`js/**`、`tests/**`、共享文档、其他批次或既有卡图；未提交 Git。
