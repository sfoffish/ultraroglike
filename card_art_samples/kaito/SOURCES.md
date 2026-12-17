# 东马快斗 / DASH · 八张新卡卡图来源与自检记录

- 日期：2026-12-17
- 角色：art（美术管线，art-dash）
- 范围：只新增 8 张 DASH 机体特有卡卡图（`assets/art/cards/dash_*.png`）、DASH 美术证据（`card_art_samples/kaito/`）、美术工具脚本（`tools/kaito-card-*.py|mjs`）与 `assets/raw/` 下的开发期母版/背景/抠图缓存（raw 已 gitignore）。**未改** `data/**`、`js/**`、`tests/**`、`agents/**`、其他既有卡图与立绘；未提交 git。
- 结论：**8 张全部完成**，每张 375×200 / RGB PNG / 精确 40 色 / 无透明 / 非空白；机体像素均来自 Bandai 2005「ダッシュマシンシリーズ」官方商品图（只抠图、等比缩放、整体色调统一与轮廓光），**未重绘、未改造型/比例/涂装/标志**。未取得可公开核实的官方高分辨率设定画/剧照，武器光效与导弹弹体均属程序合成卡面演出，已在第 6 节逐项标注。

## 1. 最终资产

| # | 卡 id | 卡名 | 最终文件 | 采用形态（官方图位置） | 官方参考图（开发期临时文件） |
|---|---|---|---|---|---|
| 1 | `dash_broadside_missiles` | 两舷导弹 | `assets/art/cards/dash_broadside_missiles.png` | DASH飞鸟3号 · 飞行/喷气模式（商品图左上「ジェットモード」） | `assets/ref/kaito/bandai_bird3_1.jpg`（原图 `1000070235_1.jpg`，560×560） |
| 2 | `dash_ray_wingblade` | 切割射线翼刃 | `assets/art/cards/dash_ray_wingblade.png` | DASH飞鸟2号 · 攻击/必杀模式（商品图下「必殺モード」） | `assets/ref/kaito/bandai_bird2_1.jpg`（原图 `1000070633_1.jpg`，560×560） |
| 3 | `dash_melee_switch` | 切换近战模式 | `assets/art/cards/dash_melee_switch.png` | DASH飞鸟1号 · 攻击/必杀模式（商品图下「必殺モード」） | `assets/ref/kaito/bandai_bird1_1.jpg`（原图 `1000070789_1.jpg`，560×560） |
| 4 | `dash_energy_burst` | 能量波爆击 | `assets/art/cards/dash_energy_burst.png` | DASH飞鸟1号 · 通常模式（商品图上「通常モード」） | `assets/ref/kaito/bandai_bird1_1.jpg`（原图 `1000070789_1.jpg`，560×560） |
| 5 | `dash_cutting_blade` | 切割光线翼片 | `assets/art/cards/dash_cutting_blade.png` | DASH飞鸟1号 · 攻击/必杀模式（商品图下「必殺モード」） | `assets/ref/kaito/bandai_bird1_1.jpg`（原图 `1000070789_1.jpg`，560×560） |
| 6 | `dash_attack_switch` | 切换攻击模式 | `assets/art/cards/dash_attack_switch.png` | DASH母舰 · 攻击/爆击模式（商品图上「爆撃モード」） | `assets/ref/kaito/bandai_mother_1.jpg`（原图 `1000070632_1.jpg`，560×560） |
| 7 | `dash_ragnarok_missile` | 空对空诸神黄昏导弹 | `assets/art/cards/dash_ragnarok_missile.png` | DASH母舰 · 通常/巡航模式（商品图下「通常モード」） | `assets/ref/kaito/bandai_mother_1.jpg`（原图 `1000070632_1.jpg`，560×560） |
| 8 | `dash_final_laser` | 最终极限激光炮 | `assets/art/cards/dash_final_laser.png` | DASH母舰 · 攻击/爆击模式（商品图上「爆撃モード」） | `assets/ref/kaito/bandai_mother_1.jpg`（原图 `1000070632_1.jpg`，560×560） |

逐卡证据（参考与成品对比，左：Bandai 官方商品图 + 红框标出采用形态；右：成品 2× 最近邻、1:1、UI 58px 预览）：

- `card_art_samples/kaito/compare_dash_broadside_missiles.png`
- `card_art_samples/kaito/compare_dash_ray_wingblade.png`
- `card_art_samples/kaito/compare_dash_melee_switch.png`
- `card_art_samples/kaito/compare_dash_energy_burst.png`
- `card_art_samples/kaito/compare_dash_cutting_blade.png`
- `card_art_samples/kaito/compare_dash_attack_switch.png`
- `card_art_samples/kaito/compare_dash_ragnarok_missile.png`
- `card_art_samples/kaito/compare_dash_final_laser.png`

总览：`card_art_samples/kaito/batch_contact_sheet.png`（8 张成品 2× 最近邻 + 58px 高度 UI 预览）。

> 参考图 `assets/ref/kaito/` 为开发期临时文件，出完 compare 后已按 `agents/ultraroglike/agent.md` 规则**整目录删除**；来源 URL 与本地落地路径记录于本文件，官方参考图仍内嵌在 compare 图中。

## 2. 官方参考来源（主参考：Bandai 官方商品页与官方商品图）

主参考全部取自 **Bandai 商品・サービスサイト（バンダイ 商品情報）** 的 2005 年「ダッシュマシンシリーズ」商品页及页内官方商品图（560×560 JPG，页面标注 `(c)2005 円谷プロ・CBC`）。商品图是 Bandai 以《ウルトラマンマックス》剧中 DASH 机设为基础、官方授权开模的可变形商品实拍；本批所有机体像素均直接来自这 4 张图（逐模式抠图），未使用 AI 生成或重绘的机体。

| 机体 | 官方商品页 URL | JAN / 发售 / 定价 | 官方商品图 URL（落地为本地临时文件） |
|---|---|---|---|
| DASH飞鸟1号（ダッシュバード1号） | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329561000> | JAN 4543112329561；2005年7月下旬；1,980円(税込) | <https://bandai-a.akamaihd.net/bc/img/model/b/1000070789_1.jpg> → `assets/ref/kaito/bandai_bird1_1.jpg` |
| DASH飞鸟2号（ダッシュバード2号） | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329578000> | JAN 4543112329578；2005年8月下旬；1,980円(税込) | <https://bandai-a.akamaihd.net/bc/img/model/b/1000070633_1.jpg> → `assets/ref/kaito/bandai_bird2_1.jpg` |
| DASH飞鸟3号（ダッシュバード3号） | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112349088000> | JAN 4543112349088；2005年11月18日；1,980円(税込) | <https://bandai-a.akamaihd.net/bc/img/model/b/1000070235_1.jpg> → `assets/ref/kaito/bandai_bird3_1.jpg` |
| DASH母舰（ダッシュマザー） | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329585000> | JAN 4543112329585；2005年8月下旬；5,170円(税込) | <https://bandai-a.akamaihd.net/bc/img/model/b/1000070632_1.jpg> → `assets/ref/kaito/bandai_mother_1.jpg` |

官方商品页文字（已核对页面原文，用于确定照片中每个形态的官方叫法与位置）：

- **ダッシュバード1号**：「格納モード（写真中央）から通常モード（写真上）へ一発変形！そして必殺モード（写真下）に変形可能！別売の『ダッシュマザー』に格納可能です。全長約１７０ｍｍ」
- **ダッシュバード2号**：同上（格納=写真中央、通常=写真上、必殺=写真下）。
- **ダッシュバード3号**：「写真左上『ジェットモード』から写真右の『サブマリンモード』へ変形可能。さらに玩具オリジナルのドリルパーツを装備できます。（写真下）」
- **ダッシュマザー**：「チームダッシュの大型母艦です。通常モード（写真下）から爆撃モード（写真上）に変形可能です。さらに別売のダッシュマシンシリーズ１号、２号を格納できます。（各１機計２機）」

> 注意：Bandai 商品页命名与剧中共用设定名略有差异（商品页：通常/必殺/格納/爆撃/ジェット/サブマリン；作品设定常用：ノーマル/アタック/スタンバイ/フライト等）。本文档与 compare 图都以**商品图照片位置 + 商品页原文**为准，并给出对应的设定名（见第 6 节）。

### 2.1 交叉核对（不进入成品机体像素）

1. **Bandai Channel 官方作品页《ウルトラマンマックス》** — <https://www.b-ch.com/titles/3528/?ttl_c=3528>
   - 官方机设小图（165×165）：
     - <https://image2.b-ch.com/ttl2/3528/3528_mecha_001.jpg> → `assets/ref/kaito/bch_mecha_001.jpg`（ダッシュバード1号 通常模式）
     - <https://image2.b-ch.com/ttl2/3528/3528_mecha_002.jpg> → `assets/ref/kaito/bch_mecha_002.jpg`（ダッシュバード2号 攻击形态）
     - <https://image2.b-ch.com/ttl2/3528/3528_mecha_003.jpg> → `bch_mecha_003.jpg`（ダッシュアルファ）
     - <https://image2.b-ch.com/ttl2/3528/3528_mecha_004.jpg> → `bch_mecha_004.jpg`（ダッシュライザー）
     - <https://image2.b-ch.com/ttl2/3528/3528_mecha_005.jpg> → `bch_mecha_005.jpg`（ダッシュデリンジャー）
   - 页面文字：「ダッシュバード1号：DASHの主力戦闘機。機体は3形態にモードチェンジをすることが可能で、高速性を重視したノーマルモード、攻撃用のアタックモード、空母であるマザー基地に格納するためのスタンバイモードがある。」「ダッシュバード2号：ダッシュバード1号の兄弟機。基本性能は共通だが、高速性を抑えた分、運動性や装備を充実させており…」
   - 用途：飞鸟1号/2号的**官方彩色机设小图**在 compare 图中作为交叉核对；造型与 Bandai 商品图对应模式一致（1号小图=通常模式，2号小图=宽前掠翼攻击形态）。分辨率仅 165×165，未用于成品像素。该页未列 3 号机与母舰机设图。
2. **円谷プロ 公式サイト（Tsuburaya Station / Tsuburaya Productions）**
   - DASH 角色页：<https://m-78.jp/character/dash/>（「事件の際には大型母艦ダッシュマザーに、戦闘機ダッシュバードを搭載して出動する」；官方 DASH 队合影 `https://m-78.jp/wp-content/uploads/2021/07/dash.jpg` → `assets/ref/kaito/m78_dash.jpg`，仅作团队/机体存在性核对，未用其像素）
   - Ultraman Max 官方全球页：<https://tsuburaya-prod.com/heroes/ultraman-max>（确认 DASH 队员 Kaito Toma 与作品背景；未列 DASH 机设图）
   - 说明：Tsuburaya 官网能确认「ダッシュマザー」「ダッシュバード」为官方设定，但**没有**公开可下载的高清机设画/剧照；因此机体像素只能采用 Bandai 官方商品图（见第 6 节）。
3. **日文 Wikipedia「ウルトラマンマックス」** — <https://ja.wikipedia.org/wiki/ウルトラマンマックス>（2026-12-17 读取；非官方，仅用于核对武装名/形态设定与商品图命名对应）：
   - ダッシュマザー：「ノーマルモード（巡航形態）からアタックモード（戦闘形態）に変形」「武装は空対地・空対空**ラグナロックミサイル**、レーザー砲**ブラストバスター**、高出力レーザー砲**ファイナルエクストリーム**など」「デザインはノーマルモードが盾、アタックモードがB-2爆撃機をモチーフ」。
   - ダッシュバード1号：「武装は小型自動追尾ミサイル**スネークウィザード**、**エネルギー波ブレイクショット**、高精度レーザー銃**アロービーム**、クラスター爆弾など…**アタックモード時には主翼の先端部からカッター光線ウイングブレードを発射して接近戦も行う**」「待機中はスタンバイモードだが、戦闘時には…ノーマルモードや…全翼機型のアタックモードに変形する」。
   - ダッシュバード2号：「武装はスネークウィザード、アロービーム、電磁プラズマ砲**プラズマショット**、カッター光線**ウイングブレード**など」。
   - ダッシュバード3号：「武装は**両舷のミサイル**」「サブマリンモード…からフライトモード（戦闘機）に変形して飛行することが可能」。
   - 其他 DASH 装备（本批卡面未作主体，仅核名）：ダッシュライザー（红色左轮式多目的激光枪）、ダッシュデリンジャー（强袭机枪/爆破筒）、ダッシュドゥカ（Ducati Multistrada 改装摩托）、ダッシュアルファ（Alfa GT 改装可变特搜车）、A.G.メイザー（Anti Geo-Monster MASER，飞鸟1/2号发射光线合成）。
4. **百度百科「DASH」** — <https://baike.baidu.com/item/DASH/3510915>（中文二手资料，仅用于中文译名对照：如「拉格纳洛克导弹 / 诸神黄昏导弹」「最终极限 / 最终至尊」「两舷导弹」等；**不作为图像依据**）。

### 2.2 未找到、无法核实或未采用的来源

- 未找到可公开访问的官方**设定画集扫描/剧照/剧集中武器演出截图**（如讲谈社/小学馆官方设定资料、剧中 DASH 母舰/飞鸟发射导弹与光束的清晰画面）。官方在线可得的机体图只有：Bandai 2005 商品图（560×560，本批主参考）与 Bandai Channel 机设小图（165×165，仅交叉核对）。
- Bing 图片检索出现的多为二手玩具实拍、包装盒与商品页，未发现可确认版权与出处的官方剧照；其中可辨认的官方商品图/包装与 Bandai 商品页一致。**未将二手图、同人图、包装盒图、视频截图等用作像素或来源。**
- 卡片中文名与官方武装名的对应（见第 6 节「名称映射」）是依据卡面最终文本做出的合理映射，官方没有这些中文卡名；如验收需要逐字对应的官方命名，请以日文设定名核对。

## 3. 逐卡来源与自检记录

> 以下每张的「机体像素来源」均为第 2 节对应的 Bandai 官方商品图中红框形态的**直接抠图**；本地临时参考路径 `assets/ref/kaito/...` 已清理，原图 URL 与官方页面见上表。

### 1) `dash_broadside_missiles` · 两舷导弹

- 最终卡图：`assets/art/cards/dash_broadside_missiles.png`；对比表：`card_art_samples/kaito/compare_dash_broadside_missiles.png`
- 采用形态：DASH飞鸟3号 飞行/喷气模式（Bandai 商品图左上「ジェットモード」）
- 官方参考来源/URL：Bandai「ダッシュマシンシリーズ０３ ダッシュバード３号」商品页 <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112349088000>；商品图 <https://bandai-a.akamaihd.net/bc/img/model/b/1000070235_1.jpg> → `assets/ref/kaito/bandai_bird3_1.jpg`（已清理）
- 落地路径：机体抠图缓存 `assets/raw/kaito_cut_bird3_jet.png`（291×189，源图 bbox (25,25)-(316,214)）；母版 `assets/raw/kaito_card_dash_broadside_missiles_master.png`（1500×800）；背景 `assets/raw/kaito_bg_twilight.png`（Z-Image seed 20261217）
- 官方设定依据：日文维基/百度百科「ダッシュバード3号…武装は両舷のミサイル」；Bandai 商品页「写真左上『ジェットモード』」。
- 卡面演出（程序合成）：官方飞行模式机体 + **上下两舷荚舱各 3 枚（共 6 枚）** 导弹，自两舷分别向左前方扇形射出，橙白尾焰/弧形尾迹/荚舱口焰/远处薄光。示意 10×2 多段火力，**非逐发计数**；导弹弹体为简化通用弹形（不是官方单体导弹设定）。
- 自检：可辨「黄/银涂装 3 号机（前部钻头探针未装、双舷侧荚舱）+ 上下两路导弹齐射」；机体未重绘；无其他机体/人物/文字叠字。

### 2) `dash_ray_wingblade` · 切割射线翼刃

- 最终卡图：`assets/art/cards/dash_ray_wingblade.png`；对比表：`card_art_samples/kaito/compare_dash_ray_wingblade.png`
- 采用形态：DASH飞鸟2号 攻击/必杀模式（Bandai 商品图下「必殺モード」）
- 官方参考来源/URL：Bandai「ダッシュマシンシリーズ０２ ダッシュバード２号」商品页 <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329578000>；商品图 <https://bandai-a.akamaihd.net/bc/img/model/b/1000070633_1.jpg> → `assets/ref/kaito/bandai_bird2_1.jpg`（已清理）；交叉核对 <https://image2.b-ch.com/ttl2/3528/3528_mecha_002.jpg> → `assets/ref/kaito/bch_mecha_002.jpg`（已清理，已内嵌 compare）
- 落地路径：抠图 `assets/raw/kaito_cut_bird2_attack.png`（359×176，源图 bbox (152,359)-(511,535)）；母版 `assets/raw/kaito_card_dash_ray_wingblade_master.png`；背景 `assets/raw/kaito_bg_sunset.png`（seed 20261218）
- 官方设定依据：Bandai 商品图下「必殺モード」= 设定「アタックモード」；日文维基「アタックモード時には主翼の先端部からカッター光線ウイングブレードを発射して接近戦も行う」（2 号机武装含ウイングブレード）；Bandai Channel 官方机设小图（2 号机攻击形态）与本图造型一致。
- 卡面演出（程序合成）：官方攻击模式机体 + 自两侧前伸翼尖放出的**双道青色弧形翼刃**（外晕/中层/白热芯 + 翼尖发光节点 + 末端爆点 + 细伴生切割线），落日高空背景。刃形与青色为卡面表现，官方未给出固定颜色/形状。
- 自检：可辨「蓝/白/黄涂装 2 号机（DASH 盾徽、长前掠翼）+ 两道青色切割翼刃」；与飞鸟1号近战卡以机体与刃色（青 vs 金）区分。

### 3) `dash_melee_switch` · 切换近战模式

- 最终卡图：`assets/art/cards/dash_melee_switch.png`；对比表：`card_art_samples/kaito/compare_dash_melee_switch.png`
- 采用形态：DASH飞鸟1号 攻击/必杀模式（Bandai 商品图下「必殺モード」）
- 官方参考来源/URL：Bandai「ダッシュマシンシリーズ０１ ダッシュバード１号」商品页 <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329561000>；商品图 <https://bandai-a.akamaihd.net/bc/img/model/b/1000070789_1.jpg> → `assets/ref/kaito/bandai_bird1_1.jpg`（已清理）；交叉核对 <https://image2.b-ch.com/ttl2/3528/3528_mecha_001.jpg> → `assets/ref/kaito/bch_mecha_001.jpg`（已清理，已内嵌 compare，为同机通常模式，用于涂装/标志对照）
- 落地路径：抠图 `assets/raw/kaito_cut_bird1_attack.png`（274×149，源图 bbox (24,387)-(298,536)）；母版 `assets/raw/kaito_card_dash_melee_switch_master.png`；背景 `assets/raw/kaito_bg_aurora.png`（seed 20261221）
- 官方设定依据：Bandai Channel 官方页「3形態にモードチェンジ…攻撃用のアタックモード」；Bandai 商品页「必殺モード（写真下）」；日文维基「全翼機型のアタックモード」「アタックモード時には主翼の先端部から…ウイングブレード…接近戦」。
- 卡面演出（程序合成）：官方攻击模式机体 + 环形脉冲/旋转弧段 + 翼尖金白刃光「点火」（短刃，未完全放出）+ 电弧 + 向心放射线 + 速度线，表现从通常形态切到近战形态的瞬间；极光星空背景。**不表现资源恢复**（无补给/耐久回复符号）。
- 自检：可辨「红/白/黄涂装 1 号机（攻击模式宽翼）+ 环形切换脉冲 + 双翼尖点火刃光」；技能卡气质与直接攻击卡区分。

### 4) `dash_energy_burst` · 能量波爆击

- 最终卡图：`assets/art/cards/dash_energy_burst.png`；对比表：`card_art_samples/kaito/compare_dash_energy_burst.png`
- 采用形态：DASH飞鸟1号 通常模式（Bandai 商品图上「通常モード」）
- 官方参考来源/URL：Bandai「ダッシュマシンシリーズ０１ ダッシュバード１号」商品页 <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329561000>；商品图 <https://bandai-a.akamaihd.net/bc/img/model/b/1000070789_1.jpg> → `assets/ref/kaito/bandai_bird1_1.jpg`（已清理）；交叉核对 <https://image2.b-ch.com/ttl2/3528/3528_mecha_001.jpg> → `assets/ref/kaito/bch_mecha_001.jpg`（已清理，已内嵌 compare，官方 1 号机通常模式小图）
- 落地路径：抠图 `assets/raw/kaito_cut_bird1_normal.png`（380×216，源图 bbox (24,23)-(404,239)）；母版 `assets/raw/kaito_card_dash_energy_burst_master.png`；背景 `assets/raw/kaito_bg_twilight.png`（seed 20261217）
- 官方设定依据：Bandai 商品图上「通常モード」= 设定「ノーマルモード」；日文维基「エネルギー波『ブレイクショット』」（1 号机武装）；卡面文本「默认形态光线攻击」。
- 卡面演出（程序合成）：官方通常模式机体 + 自机首向前推进的**蓝白能量波**：中央锥形强光、四层同心波前弧（向外扩散）、冲击环、发射点与爆点星芒、电弧、速度线；黎明云海背景。光束颜色/发射点位置/波前具体形状官方未固定，属演出假设。
- 自检：可辨「红/白/黄 1 号机（通常/高速形态）+ 蓝白能量波爆击」；与母舰主炮卡以机体、波前形态与规模区分。

### 5) `dash_cutting_blade` · 切割光线翼片

- 最终卡图：`assets/art/cards/dash_cutting_blade.png`；对比表：`card_art_samples/kaito/compare_dash_cutting_blade.png`
- 采用形态：DASH飞鸟1号 攻击/必杀模式（Bandai 商品图下「必殺モード」）
- 官方参考来源/URL：Bandai「ダッシュマシンシリーズ０１ ダッシュバード１号」商品页 <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329561000>；商品图 <https://bandai-a.akamaihd.net/bc/img/model/b/1000070789_1.jpg> → `assets/ref/kaito/bandai_bird1_1.jpg`（已清理）；交叉核对 <https://image2.b-ch.com/ttl2/3528/3528_mecha_001.jpg> → `assets/ref/kaito/bch_mecha_001.jpg`（已清理，已内嵌 compare，用于同机涂装/标志对照）
- 落地路径：抠图 `assets/raw/kaito_cut_bird1_attack.png`（274×149，源图 bbox (24,387)-(298,536)）；母版 `assets/raw/kaito_card_dash_cutting_blade_master.png`；背景 `assets/raw/kaito_bg_twilight.png`（水平翻转，seed 20261217）
- 官方设定依据：日文维基「アタックモード時には主翼の先端部からカッター光線ウイングブレードを発射して接近戦も行う」；Bandai 商品页「必殺モード（写真下）」。
- 卡面演出（程序合成）：官方攻击模式机体 + 自两主翼尖放出的**双道金白色镰形翼刃**（与 2 号机青色翼刃区分的配色）+ 翼尖节点/末端爆点/细伴生切割线/火花；翻转暮色云海背景与速度线。
- 自检：可辨「红/白/黄 1 号机（攻击模式）+ 两道金白切割翼刃」；对应官方ウイングブレード（1 号机近战武装）。

### 6) `dash_attack_switch` · 切换攻击模式

- 最终卡图：`assets/art/cards/dash_attack_switch.png`；对比表：`card_art_samples/kaito/compare_dash_attack_switch.png`
- 采用形态：DASH母舰 攻击/爆击模式（Bandai 商品图上「爆撃モード」）
- 官方参考来源/URL：Bandai「ダッシュマシンシリーズＤＸ ダッシュマザー」商品页 <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329585000>；商品图 <https://bandai-a.akamaihd.net/bc/img/model/b/1000070632_1.jpg> → `assets/ref/kaito/bandai_mother_1.jpg`（已清理）
- 落地路径：抠图 `assets/raw/kaito_cut_mother_bombing.png`（450×205，源图 bbox (86,24)-(536,229)）；母版 `assets/raw/kaito_card_dash_attack_switch_master.png`；背景 `assets/raw/kaito_bg_storm.png`（seed 20261219）
- 官方设定依据：Bandai 商品页「通常モード（写真下）から爆撃モード（写真上）に変形可能」；日文维基「ノーマルモード（巡航形態）からアタックモード（戦闘形態）に変形」；卡面文本「切换至攻击模式…不恢复耐久、能量、燃油」。
- 卡面演出（程序合成）：官方爆击模式舰体 + 多层环形感应脉冲/旋转弧段 + 能量向舰首开启舱口汇聚 + 电弧 + 向心放射线 + 推进尾焰，表现由巡航切到攻击模式的瞬间；暴风海面/夜云背景。**不表现资源恢复**。
- 自检：可辨「红/白/黑母舰（爆击模式宽体）+ 环形切换脉冲 + 舱口充能」；与「最终极限激光炮」以无主炮发射区分。

### 7) `dash_ragnarok_missile` · 空对空诸神黄昏导弹

- 最终卡图：`assets/art/cards/dash_ragnarok_missile.png`；对比表：`card_art_samples/kaito/compare_dash_ragnarok_missile.png`
- 采用形态：DASH母舰 通常/巡航模式（Bandai 商品图下「通常モード」）
- 官方参考来源/URL：Bandai「ダッシュマシンシリーズＤＸ ダッシュマザー」商品页 <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329585000>；商品图 <https://bandai-a.akamaihd.net/bc/img/model/b/1000070632_1.jpg> → `assets/ref/kaito/bandai_mother_1.jpg`（已清理）
- 落地路径：抠图 `assets/raw/kaito_cut_mother_normal.png`（348×279，源图 bbox (187,256)-(535,535)）；母版 `assets/raw/kaito_card_dash_ragnarok_missile_master.png`；背景 `assets/raw/kaito_bg_sunset.png`（水平翻转，seed 20261218）
- 官方设定依据：日文维基「武装は空対地・空対空**ラグナロックミサイル**」（母舰）；Bandai 商品图下「通常モード」；卡面文本「空对空…默认形态火力攻击」。
- 卡面演出（程序合成）：官方通常模式舰体 + **4 枚空对空导弹**自背部红色荚舱区向左侧/左上扇形发射（2 大 2 中），橙白尾焰、弧形尾迹、发射口焰与远处爆闪；落日云海背景。
- 自检：可辨「红/白/黑母舰（巡航盾形）+ 4 枚橙白空对空导弹及弧形尾迹」；弹体为简化通用弹形，发射荚/枚数为演出假设（见第 6 节）。

### 8) `dash_final_laser` · 最终极限激光炮

- 最终卡图：`assets/art/cards/dash_final_laser.png`；对比表：`card_art_samples/kaito/compare_dash_final_laser.png`
- 采用形态：DASH母舰 攻击/爆击模式（Bandai 商品图上「爆撃モード」）
- 官方参考来源/URL：Bandai「ダッシュマシンシリーズＤＸ ダッシュマザー」商品页 <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329585000>；商品图 <https://bandai-a.akamaihd.net/bc/img/model/b/1000070632_1.jpg> → `assets/ref/kaito/bandai_mother_1.jpg`（已清理）
- 落地路径：抠图 `assets/raw/kaito_cut_mother_bombing.png`（450×205，源图 bbox (86,24)-(536,229)）；母版 `assets/raw/kaito_card_dash_final_laser_master.png`；背景 `assets/raw/kaito_bg_orbit.png`（seed 20261220）
- 官方设定依据：日文维基「高出力レーザー砲**ファイナルエクストリーム**」（母舰武装）；Bandai 商品图「爆撃モード（写真上）」；卡面文本「攻击模式替换卡…32 光线…消耗，每场战斗限一次」。
- 卡面演出（程序合成）：官方爆击模式舰体 + 自舰首开启舱口向左侧的**大口径蓝白主炮光束**（外层紫色电浆鞘 + 中层蓝白 + 白热芯 + 炮口冲击环/星芒/电弧 + 左侧终点爆闪），地球轨道背景。为 8 张中光束/冲击规模最大的一张，表现「最终极限」与每战一次。
- 自检：可辨「红/白/黑母舰（爆击模式）+ 超大口径蓝白主炮 + 炮口冲击环」；与「能量波爆击」以机体/口径/冲击环/规模区分。

## 4. 背景图（仅纯背景，不含任何机体/人物/文字）

背景底图用项目当前 Z-Image 工作流生成（纯背景，无机体；不参与机体像素）：

- 工作流：`fx_zimage_api.json`（`C:/Users/Administrator/Desktop/mmrzjhai2/_out/fx_zimage_api.json`），ComfyUI `127.0.0.1:8188`，Z-Image Turbo（`z_image_turbo_bf16.safetensors`，8 steps，cfg 1，`res_multistep`/`simple`）。脚本：`tools/kaito-card-bg.mjs`（替换 prompt/seed/size；产物落 `assets/raw/kaito_bg_*.png`）；工作流实际节点核对：UNETLoader/CLIPLoader(qwen_3_4b lumina2)/VAELoader(ae)/CLIPTextEncode/EmptySD3LatentImage/KSampler(8 steps,cfg1,res_multistep,simple)/VAEDecode/SaveImage。
- 统一提示词骨架：`Empty cinematic <场景>, ... painterly anime background art, rich saturated colors. Absolutely no spacecraft, no aircraft, no mecha, no robot, no vehicle, no people, no character, no text, no logo, no watermark, no frame, no border.` 尺寸均 1216×640。
- 已逐张查看生成结果：5 张均无机体/飞行器/人物/文字/水印/边框，只有天空、云海、极光、海面/闪电或地球地平线。

| 背景文件（`assets/raw/`） | 种子 | 场景摘要 | 使用卡 |
|---|---|---|---|
| `kaito_bg_twilight.png` | 20261217 | 高空黎明云海，深靛蓝→冷青→桃色地平线，微星与薄云 | 两舷导弹、能量波爆击、切割光线翼片（水平翻转） |
| `kaito_bg_sunset.png` | 20261218 | 高空落日云海，深紫→洋红→橙金地平线，层云与余晖 | 切割射线翼刃、空对空诸神黄昏导弹（水平翻转） |
| `kaito_bg_storm.png` | 20261219 | 夜海风暴云，深海军蓝/近黑，青绿灯带与远雷 | 切换攻击模式 |
| `kaito_bg_orbit.png` | 20261220 | 地球高轨/高层大气，深空星野、蓝色大气缘与云顶 | 最终极限激光炮 |
| `kaito_bg_aurora.png` | 20261221 | 高空极光夜空，紫红/青绿极光帘、星空与薄云 | 切换近战模式 |

说明：背景是通用科幻氛围底，非官方设定资产；每张卡按主题选底并做轻度统一（`load_bg`：Color 1.12 / Contrast 1.07 / 增益 0.86–1.07；`finish` 再做轻微对比与暗角）。`kaito_bg_twilight` 云层附近有少量星点状亮斑，属背景自然高光，非机体/文字。

## 5. 合成流程（无重绘机体）

脚本：`tools/kaito-card-art.py`（成品确定性合成，无卡图生成 seed；仅 5 张纯背景用上面的 Z-Image seed）。相关工具：`tools/kaito-card-bg.mjs`（纯背景）、`tools/kaito-card-art.py`（抠图 + 合成 + 像素化）、`tools/kaito-card-sheets.py`（compare + 总览）。

1. **抠图**：对 Bandai 560×560 官方商品图，用四周 6px 边框像素拟合二次二维背景模型（每通道最小二乘），得到逐像素背景色差 `diff`；高置信阈值 `diff>36` 再腐蚀 1px 得种子连通域；按各模式在图中的位置/面积规则选中对应机体连通域；在 `diff>24` 内做 3 步测地膨胀恢复边缘，填充封闭洞，做 1px 闭运算；输出 α 为「腐蚀 1px + 0.6px 高斯羽化」。**只做背景去除与边缘清理，不修改机体内部像素。** 抠图缓存：`assets/raw/kaito_cut_<mode>.png`。
   - 采用的 6 个抠图（源图→输出尺寸 / 源图 bbox）：`bird1_normal` 380×216 / (24,23)-(404,239)；`bird1_attack` 274×149 / (24,387)-(298,536)；`bird2_attack` 359×176 / (152,359)-(511,535)；`bird3_jet` 291×189 / (25,25)-(316,214)；`mother_normal` 348×279 / (187,256)-(535,535)；`mother_bombing` 450×205 / (86,24)-(536,229)。
   - 未采用形态（仅用于核对，不参与成品）：3 号机潜水/钻探、1/2 号格纳（スタンバイ）、母舰另一形态等。
2. **缩放/贴图**：抠图等比 Lanczos 缩放（2.33×–3.20×）贴到 1500×800 构图画布；只做整体对比/亮度/轻微色调统一（`gain` 1.09–1.13、`contrast` 1.07–1.10、`grade_tint` 约 ±3%）+ 轮廓光（暖/冷色外晕，`rim_strength` 0.48–0.62）。**不改结构、比例、涂装图案、徽标/文字。**
3. **程序合成光效**：Pillow/NumPy 画能量光束（多层高斯模糊 + 白热芯）、弧形翼刃（二次贝塞尔 + 变宽多边形 + 外晕/中层/白热芯）、能量波前弧、冲击环、十字星芒、电弧、放射线、速度线、尾焰、导弹（弧形尾迹 + 简化弹体 RGBA + 尾焰/口焰）、火花/碎光。这些是卡面演出，不代表官方设定图/剧照中的精确颜色、尺寸与形状。
4. **成品规格**：1500×800 母版（`assets/raw/kaito_card_<id>_master.png`）→ `resize((375,200), Image.BOX)` → `ImageEnhance.Color(...).enhance(1.12)` → `ImageEnhance.Contrast(...).enhance(1.06)` → `quantize(colors=40, method=Image.MEDIANCUT).convert("RGB")` → 保存 PNG 到 `assets/art/cards/<id>.png`。与 `tools/pixelize.py`（200px 高 / 40 色、Color 1.12 / Contrast 1.06 / MEDIANCUT）同款参数；脚本内置断言 `375×200 / RGB / 40 色`，不满足即报错。

## 6. 未确认点、风险与名称映射

### 6.1 名称/形态映射（卡面文本 → 官方设定）

| 卡 id | 卡名 | 映射的官方名称/设定 | 依据与把握 |
|---|---|---|---|
| `dash_broadside_missiles` | 两舷导弹 | ダッシュバード3号「両舷のミサイル」 | 日文维基/百度百科原文；高 |
| `dash_ray_wingblade` | 切割射线翼刃 | ウイングブレード（カッター光線）；2 号机攻击模式 | 设定描述明确为翼尖切割光线；卡名/物理伤害属性为游戏化 |
| `dash_melee_switch` | 切换近战模式 | ダッシュバード1号 ノーマル→アタックモード | 官方三形态切换；「近战」对应攻击模式可近战/全翼机 |
| `dash_energy_burst` | 能量波爆击 | ブレイクショット（エネルギー波）——**推断** | 卡面文本「能量波」与官方「エネルギー波『ブレイクショット』」最接近；未取得该武器画面，不能排除对应其他光线武装 |
| `dash_cutting_blade` | 切割光线翼片 | ウイングブレード（カッター光線）；1 号机攻击模式 | 日文维基明述 1 号机攻击模式自翼尖放出ウイングブレード；高 |
| `dash_attack_switch` | 切换攻击模式 | ダッシュマザー ノーマル→アタック（爆撃）モード | 官方变形设定；高 |
| `dash_ragnarok_missile` | 空对空诸神黄昏导弹 | ラグナロックミサイル（空対地・空対空） | 官方武装名；中文「诸神黄昏」为 Ragnarok 意译，百度百科译作「拉格纳洛克」；高 |
| `dash_final_laser` | 最终极限激光炮 | ファイナルエクストリーム（高出力レーザー砲） | 官方武装名；「最终极限」为意译；高 |

### 6.2 未核实 / 需 lead 验收确认

1. **参考基准是 2005 年 Bandai 官方可变形玩具商品图，不是剧照或设定画稿扫描。** 商品页自身注明「商品の写真・イラストは実際の商品と一部異なる場合がございます」。与剧中道具/ CG 相比，玩具在分件缝隙、变形机构、印刷标识上可能有小差异；本批遵守「以可得最强官方图为准，不重绘」的口径（与 CHESTER 以 2024 Bandai 官方商品图为主参考一致）。如验收要求必须为剧中造型，需要另找高清官方设定画/剧照再替换。
2. **未取得官方高分辨率机设图/武器演出图**：Bandai Channel 机设图仅 165×165（只作交叉核对：飞鸟1号通常、飞鸟2号攻击形态与商品图一致；3 号机与母舰该页无图）；Tsuburaya 官网无机设图；未找到可用官方剧照。因此：
   - **ウイングブレード**：官方只描述为「自机翼先端放出的切割光线」；卡面用弧形光刃表现，形状/长度/青（2 号机）或金（1 号机）配色为程序演出，非官方固定设定。
   - **ブレイクショット / 能量波爆击**：官方只述为「エネルギー波」；卡面用蓝白锥形光束 + 同心波前 + 冲击环表现，光束色/发射口位置（取机首）为演出假设；卡名与ブレイクショット的对应为推断。
   - **ラグナロックミサイル**：官方只述为空对地/空对空导弹；卡面 4 枚、简化弹体（灰白弹身/橙红弹头/尾翼）、背部红色荚舱区发射、弧形尾迹与枚数均为演出假设，不对应 16 点伤害的逐发计数；「空对空」取自卡面文本，发射形态按「默认形态」取通常模式。
   - **ファイナルエクストリーム**：官方只述为母舰高出力激光炮；炮口位置（取爆击模式前部开启舱口）、蓝白光束色、口径与冲击环均为演出假设；「攻击模式替换卡」取自卡面文本，未在官方资料中确认该炮只在攻击模式使用。
   - **两舷导弹**：3 号机两舷荚舱为官方涂装结构，但两舷「各 3 枚」与弹道、弹体造型为演出简化，并非官方逐发设定；不排除剧中导弹发射口/数量与卡面示意的差异。
   - **技能卡（切换近战/攻击模式）**：无官方变形过程图可用；卡面用对应攻击/爆击模式机体 + 环/电弧/舱口充能等表现「切换」，不代表官方变形机构或光效；**不表现资源恢复**。
3. **模式名对照**：Bandai 商品页的「必殺モード」「爆撃モード」对应设定常用名「アタックモード」；「通常モード」=「ノーマルモード」；「ジェットモード」=「フライトモード」；「格納モード」=「スタンバイモード」。本批按商品页照片位置与日文维基描述对应：飞鸟1号/2号「写真下」=攻击模式（宽前掠翼/全翼机近战形态）；母舰「写真上」=爆击/攻击模式（宽翼展开），母舰「写真下」=通常/巡航模式（盾形）。飞鸟1号攻击模式未获 Bandai Channel 小图独立复核（该页只有通常模式小图），依据为 Bandai 商品页明示的「必殺モード（写真下）」与设定「全翼機型攻击模式」。
4. **涂装/标志**：机体像素保留官方商品图上的涂装、徽标与印刷字（如「DASHDER」/「DASH MOTHER」/「TEAMDASH」等商品图上的官方标识）；未另行重绘或增删标志。商品图分辨率 560px、成品再量化到 40 色，极小字在 58px 显示下可能不可读，但 1:1/2× 预览中机体涂装、编号区域与标志位置保持原图一致。卡面上**没有**任何额外叠字、标题、水印或边框。
5. **商品图来源页**：Bandai 商品页为 2005 年历史商品页（当前仍可访问，已核对标题、JAN、发售日、价格、说明与 `(c)2005 円谷プロ・CBC` 标注）；官方图托管于 `bandai-a.akamaihd.net`，已按 URL 下载；如未来链接失效，compare 图中保留了原图与出处说明。
6. **非官方素材**：5 张 Z-Image 纯背景为通用科幻氛围底（不含官方设定元素、不含机体/人物/文字），只作气氛；光效/导弹/翼刃为程序合成。卡片中出现的所有机体均来自上述 Bandai 官方商品图，无 AI 生成机体、无自由发明造型。
7. 本批 8 张仅使用飞鸟1/2/3号与母舰；DASH 其他装备（莱萨枪、德林杰枪、杜卡迪机车、阿尔法支援、A.G. MASER）经检索确认了官方/商品页/百科说明（Bandai Channel 机设小图 003–005 等），但**未作为卡面主体**（本批 8 张卡面均无这些装备；协战名称仅出现在卡文本中），故未进入成品像素；其来源见 2.1 节备查。
8. 本次未改 `data/**` 等任何数据/代码；8 张卡 `art` 字段已由 lead 侧接线为约定路径（已只读核对 `data/cards.json` 中 8 条 `dash_*` 的 `art` 均指向 `assets/art/cards/<id>.png`）。

## 7. 自检结果

### 7.1 机器校验（Pillow；与 `tests/mech-special-art-check.py` 口径一致）

全部 8 张：`format=PNG`、`size=375×200`、`mode=RGB`、`bands=R,G,B`、`has_alpha=False`、`colors=40`（`getcolors(maxcolors=1000000)`）、非空白（RGB 标准差均远大于 10，主色占比 < 0.15）。

| 卡 id | 字节数 | 色数 | RGB 标准差 (R/G/B) | 主色占比 | SHA-256（PNG 文件） |
|---|---|---|---|---|---|
| `dash_broadside_missiles` | 30,561 | 40 | 84.16 / 75.93 / 53.97 | 0.0473 | `22103004188cc879efe4bb32b6535d0f46672664f400ec5a087d11baf04c72ad` |
| `dash_ray_wingblade` | 31,108 | 40 | 74.65 / 71.00 / 56.58 | 0.0707 | `a881b3a1a285e91f6ea304dba29890c0a16f8ea3c00fab0069ef9d5b4ffdf2e6` |
| `dash_melee_switch` | 39,982 | 40 | 74.11 / 70.16 / 51.80 | 0.0556 | `197afae982e0fb58f84f2c879c279c96acc3332589e2425f6a46d09295a0dd63` |
| `dash_energy_burst` | 31,129 | 40 | 88.32 / 84.44 / 73.62 | 0.0945 | `bcd71b50dc191ca25d8f2068afe9380c9d62f34cadccf3767885ca904e63c36d` |
| `dash_cutting_blade` | 33,381 | 40 | 83.18 / 74.17 / 58.67 | 0.0529 | `36166ecda47a74d55299f6a843eff0878a9829424a72133c52009c851efd4372` |
| `dash_attack_switch` | 52,463 | 40 | 82.21 / 73.63 / 65.96 | 0.0658 | `f2e0cc38347ab3504b6dc193cd2b4d1911e7ac084b3571a0fa4f7b513aaa30b5` |
| `dash_ragnarok_missile` | 44,011 | 40 | 72.96 / 67.73 / 57.94 | 0.0500 | `89e543ead5dd4244c19704c0b684434016ee29b20b9c90070330131328445b0d` |
| `dash_final_laser` | 39,186 | 40 | 96.63 / 89.97 / 83.66 | 0.1440 | `2b3126d6c50df3399df3bbd389b58006c394046e433c58068cc1bef4e424cdf8` |

（以上哈希对应最终文件；若重跑脚本，未改动代码/输入时结果可复现。）

### 7.2 人工自检

- **形态核对**：8 张逐一与官方商品图红框形态并排核对（见 8 张 compare 图）：涂装（飞鸟1红/白/黄、飞鸟2蓝/白/黄、飞鸟3黄/银、母舰红/白/黑）、轮廓、机翼走向、座舱、涂装标志位置一致；机体像素直接来自对应官方商品图，未重绘。
- **禁止项**：8 张最终卡图内无驾驶员/人间体/奥特曼/其他人物，无其他机体/载具，无文字叠字/水印/边框；仅保留官方机体本体及商品图自带标志。
- **58px 可读性**：compare 图与 `batch_contact_sheet.png` 均含 109×58（卡面 58px 高时 375:200 的 contain 尺寸）与 2×/3× 最近邻预览：辨识结果——两舷导弹（黄机+两路导弹）、切割射线翼刃（蓝机+双青刃）、切换近战模式（红机攻击形态+环形脉冲/点火）、能量波爆击（红机通常形态+蓝白能量波）、切割光线翼片（红机攻击形态+双金刃）、切换攻击模式（母舰爆击形态+环形/充能）、空对空诸神黄昏导弹（母舰巡航形态+四导弹尾迹）、最终极限激光炮（母舰爆击形态+超大蓝白主炮）。
- **技能卡语义**：两张 switch 卡用环/电弧/充能/点火表现「模式切换」，未画资源回复/耐久恢复；攻击卡未附加异常状态/控制符号。
- **卡面与最终文本对齐**：已只读核对 `data/cards.json` 的 8 条 `dash_*` 定义（名称、类型、伤害类型、消耗标记、每战一次）：`dash_final_laser` 为 epic/消耗/每战一次，画面用最大主炮；其余非消耗按普通攻击/技能表现；技能卡为 rare 技能。未修改数据。
- **QA 脚本**：`tests/mech-special-art-check.py --final --baseline-manifest shots/art-specials/baseline-manifest.json` 在本文档与 compare 写入后运行，结果见第 8 节。

## 8. 验收命令与结果

```powershell
# 用 bundled Python（本机 PATH 的 python 无 Pillow）
& "C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe" -X utf8 tests/mech-special-art-check.py --final --baseline-manifest shots/art-specials/baseline-manifest.json
```

实际输出（2026-12-17，清理参考图后复跑）：

- 8 张 `dash_*` 全部 `EXISTING dash_* size=[375, 200] mode=RGB colors=40 format=PNG source=card_art_samples/kaito/SOURCES.md compare=card_art_samples/kaito/compare_dash_<id>.png`；
- `SOURCES_MD=...card_art_samples/kaito/SOURCES.md... existing_covered=83/83 pending_covered=0/0`；
- `COMPARE existing=83/83 pending=0/0`；`BASELINE_MANIFEST mismatches=[]`；
- `NONBLOCKED_FAILURES=0 BLOCKED_ANOMALIES=0 EXPECTED_BLOCKED=0 WARNINGS=0`；
- `RESULT PASS  complete=True all_nonblocked_ok=True`。

另：清理 `assets/ref/kaito/` 后，用缓存抠图重跑 `python tools/kaito-card-art.py --only dash_ray_wingblade` 成功，输出 `SHA-256 = a881b3a1a285e91f6ea304dba29890c0a16f8ea3c00fab0069ef9d5b4ffdf2e6`，与上表一致，确认合成流程确定性可复现。

## 9. 临时文件与清理

- **已删除**：`assets/ref/kaito/` 整目录（Bandai 官方商品图 4 张、Bandai Channel 机设小图 5 张、Tsuburaya 官方 DASH 队合影/logo/头像、`.tmp/kaito/` 全部研究探针与 Bing 缩略图、裁剪/放大预览）。清理前已把所有需要的官方参考图内嵌进 8 张 compare（Red-frame 采用形态 + 官方机设小图交叉核对）；本文件记录了全部来源 URL 与落地路径。
- **保留（`assets/raw/`，已 gitignore）**：5 张 Z-Image 纯背景（`kaito_bg_twilight/sunset/storm/orbit/aurora.png`）、6 张机体抠图缓存（`kaito_cut_bird1_normal/bird1_attack/bird2_attack/bird3_jet/mother_normal/mother_bombing.png`）、8 张 1500×800 母版（`kaito_card_dash_*_master.png`）。保留了原始官方参考之外的开发期中间物；**没有长期保留抓取的原始参考图**（官方参考只存在于证据 compare 图中）。
- **保留（正式资产/工具）**：`assets/art/cards/dash_*.png` ×8；`card_art_samples/kaito/`（8 张 compare + `batch_contact_sheet.png` + 本 `SOURCES.md`）；`tools/kaito-card-bg.mjs`、`tools/kaito-card-art.py`、`tools/kaito-card-sheets.py`（可复核的生成记录）。
- **未改动**：`data/**`、`js/**`、`tests/**`、`agents/**`、既有 11 张基线卡图哈希、其他 DASH 阵营既有资产、其他样本目录、其他玩家/画师 raw 素材；未提交 git（未执行 commit/push）。
