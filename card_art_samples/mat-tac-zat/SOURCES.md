# MAT + TAC + ZAT · C 组第二波 13 张机体特有卡卡图来源与自检记录

- 日期：2026-12-17
- 角色：art-3（C 组，临时美术协作者）
- 范围：只新增 13 张卡图（`assets/art/cards/<id>.png`）、自检对比表与总览、来源记录、本批自建脚本；不改 `data/**`、`js/**`、`tests/**`、共享文档、既有卡图、其他批次（GUTS / HAWK / XIO+SSSP）或他人脚本；未提交 Git。
- 结论：**13 张全部完成，0 张 blocked**。全部 375×200、RGB PNG、精确 40 色。
- 最高原则执行口径（除 2026-12-17 重做的 `laser_rocket` 外）：**机体 / 载具 / 武器造型只来自官方图像**（官方透明渲染、官方商品图核对、官方剧照、官方道具抠图），其余 12 张**没有 AI 重绘、没有文生图机体、没有补全官方结构**，**未使用任何 AI 生成背景/光效**（背景程序合成、光效程序合成演出；仅 `photon_beam`、`aerial_flip` 直接以官方剧照为画面基底）。**`laser_rocket` 于 2026-12-17 按用户“太难看了，重新做”要求重做：以官方透明渲染为基底经 Z-Image img2img 0.55 统一光影，背景改 Z-Image 纯背景，武器/爆炸仍为程序合成；详细、旧图备份与差异见 `card_art_samples/laser-rocket-redo/SOURCES.md` 与本文 §8。**

## 1. 最终资产（13 张）

| 卡名 | 卡 id | 持有者 / 版本 | 画面主体 | 官方参考（开发期临时文件） |
|---|---|---|---|---|
| 凝固汽油弹 | `napalm` | T1 杰罗号（`mat_jiro` / MAT Gyro） | マットジャイロ / MAT Gyro | `MAT_Gyro_Full.png`（官方透明渲染，379×259）、`MAT_Gyro.png`（官方设定画，697×381） |
| 水流推进机动 | `water_jet` | T2 爱罗一号（`mat_airo1` / MAT Arrow 1） | マットアロー1号 / MAT Arrow 1 | `MAT-ARROW1.png`（官方透明渲染，907×516）、`MAT_Arrow_1_2009.png`（官方道具模型照） |
| 加装弹头 | `warhead` | T3 宇宙爱罗号（`mat_airo_space` / Space Arrow） | スペースアロー / Space Arrow | `SPACE-ARROW.png`（官方透明渲染，604×441）、`SPACE-ARROW-1.png`（官方设定页） |
| 激光炮火箭 | `laser_rocket` | T4 爱罗二号（`mat_airo2` / MAT Arrow 2） | マットアロー2号 / MAT Arrow 2 | `MAT-ARROW-2.png`（官方透明渲染，780×541）、`MAT_Arrow_2_HD_003.png`（官方剧照）；**2026-12-17 重做，见 §8** |
| 红色闪光炮 | `red_flash` | T1 防卫军战机（`tac_fighter` / TDF Fighter） | 地球防衛軍戦闘機 F-4 Phantom II 编队 | `F-4.png`（官方剧照，1614×1200）、`Terrestrial_Defense_Force_Fighter.png`（官方剧照） |
| 特殊激光 | `special_laser` | T2 TAC 爱罗号（`tac_airo` / TAC Arrow） | タックアロー / TAC Arrow | `TAC_Arrow.png`（官方透明渲染，1440×930）、`TAC_Arrow_TV_04.png`（官方剧照） |
| 超音速飞行 | `supersonic` | T3 宇宙号（`tac_space` / TAC Space） | タックスペース / TAC Space | `TAC_Space.png`（官方透明渲染，1428×860）、`TAC_Space_Missile.png`（官方剧照） |
| 联排火箭弹 | `rocket_barrage` | T4 鹰号（`tac_eagle` / TAC Falcon） | タックファルコン / TAC Falcon | `TAC_Falcon.png`（官方俯视透明图，816×1438）、`TAC_Falcon_and_ZAT_Sky_Whale.png`（官方频道画面） |
| 光子能量束 | `photon_beam` | T1 安德罗米达（`zat_andromeda` / Andromeda） | アンドロメダ / Andromeda | `Andromeda.png`（官方 OP 剧照，1608×1208；**作为画面基底**） |
| 空中翻筋斗 | `aerial_flip` | T2 燕子号（`zat_tsubame` / Super Swallow） | スーパースワロー / Super Swallow | `Super_Swallow.png`（官方剧照，1610×1208；**作为画面基底**）、`Sky_Whale_OP_1.png`（官方 OP 画面） |
| 热能光束发射器 | `heat_ray` | T3 神鹰号（`zat_condor` / Condor 1） | コンドル1号 / Condor 1 | `Condor_1.png`（官方透明渲染，1548×1179）、`ZATMecha.png`（ZAT 机体检证图） |
| 箱型导弹 | `box_missile` | T4 天鲸号（`zat_whale` / Sky Whale） | スカイホエール / Sky Whale | `Sky_Whale_HD_0001.png`（官方透明渲染，1200×996）、`Sky_Whale_TV_024.png`（官方剧照） |
| 钩锁 | `grapple` | T4 天鲸号（`zat_whale` / Sky Whale） | スカイホエール / Sky Whale | `Sky_Whale_HD_0001.png`（官方透明渲染）、`Sky_Whale_TV_029.png`（官方剧照） |

自检对比表（每张：左官方参考 1–2 张，右成品 2× 最近邻、成品 1:1、UI 58px 高度预览 + 3× 放大 + 来源/自检说明）：
`card_art_samples/mat-tac-zat/compare_<id>.png`（13 张）；总览：`card_art_samples/mat-tac-zat/batch_contact_sheet.png`。

## 2. 官方参考来源（URL + 图注 + 对应卡）

### 2.1 MAT 线（《归来的奥特曼》，1971）

**官方商品核对**：BANDAI 2008-01「HDM ウルトラ超兵器 -Monster Attack Team編-」（食玩，全 5 种：マットアロー1号 / マットアロー2号 / スペースアロー / マットジャイロ / マットサブ+マットジャイクル）。
- Bandai 商品页：<https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112505859000>
- Bandai Candy 商品页：<https://www.bandai.co.jp/candy/products/2008/50585.html>
- Bandai 官方商品图（阵容确认，仅核对，不进入成品像素）：<https://www.bandai.co.jp/candy/products/2008/item_photo/50585etc1.jpg>（1 マットアロー1号 / 2 マットアロー2号 / 3 スペースアロー / 4 マットジャイロ / 5 マットサブ+マットビハイクル）
- 官方商品主图：<https://www.bandai.co.jp/candy/products/2008/item_photo/item_photo_50585.jpg>；Bandai catalog 图：<https://bandai-a.akamaihd.net/bc/img/model/b/1000066850_1.jpg>
- 文字设定：百度百科「怪兽特别攻击队」<https://baike.baidu.com/item/%E6%80%AA%E5%85%BD%E7%89%B9%E5%88%AB%E6%94%BB%E5%87%BB%E9%98%9F/2713862>（杰罗号 = MAT Gyro：长 13m、重 3t、1 马赫、2 人，左右大型推进器 + 后部小型推进器的倾转旋翼；宇宙爱罗号 = Space Arrow：宇宙站往返大型宇宙船，大小形状与爱罗 1 号几乎相同；爱罗 1 号 = MAT Arrow 1；爱罗 2 号 = MAT Arrow 2）；日文 Wikipedia「帰ってきたウルトラマン」<https://ja.wikipedia.org/wiki/帰ってきたウルトラマン>；Fandom「MAT (Monster Attack Team)」<https://ultra.fandom.com/wiki/MAT_(Monster_Attack_Team)>。

**像素来源（Fandom Ultraman Wiki 收录的官方透明渲染/官方设定画/照片；原始直链见“未确认点”）**：

- `MAT_Gyro_Full.png`（379×259，RGBA）：MAT Gyro 正面 3/4 透明渲染 —— 用于 `napalm` 的**机体像素**。
  - 文件页：<https://ultra.fandom.com/wiki/File:MAT_Gyro_Full.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/e/ec/MAT_Gyro_Full.png>
- `MAT_Gyro.png`（697×381，RGB 蓝底）：MAT Gyro 官方设定画（后侧 3/4） —— 用于 `napalm` 的交叉核对（未作像素，蓝底不易无损抠出）。
  - 文件页：<https://ultra.fandom.com/wiki/File:MAT_Gyro.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/2/26/MAT_Gyro.png>
- `MAT-ARROW1.png`（907×516，RGBA）：MAT Arrow 1 透明渲染 —— 用于 `water_jet` 的**机体像素**。
  - 文件页：<https://ultra.fandom.com/wiki/File:MAT-ARROW1.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/f/f4/MAT-ARROW1.png>
- `MAT_Arrow_1_2009.png`（1352×732，RGB）：MAT Arrow 1 官方道具模型照片 —— 用于 `water_jet` 的交叉核对。
  - 文件页：<https://ultra.fandom.com/wiki/File:MAT_Arrow_1_2009.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/a/ae/MAT_Arrow_1_2009.png>
- `SPACE-ARROW.png`（604×441，RGBA）：Space Arrow 透明渲染 —— 用于 `warhead` 的**机体像素**。
  - 文件页：<https://ultra.fandom.com/wiki/File:SPACE-ARROW.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/b/ba/SPACE-ARROW.png>
- `SPACE-ARROW-1.png`（539×755，RGB）：Space Arrow 官方设定页（杂志图） —— 用于 `warhead` 的交叉核对。
  - 文件页：<https://ultra.fandom.com/wiki/File:SPACE-ARROW-1.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/0/0c/SPACE-ARROW-1.png>
- `MAT-ARROW-2.png`（780×541，RGBA）：MAT Arrow 2 透明渲染 —— 用于 `laser_rocket` 的**机体像素**。
  - 文件页：<https://ultra.fandom.com/wiki/File:MAT-ARROW-2.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/c/cb/MAT-ARROW-2.png>
- `MAT_Arrow_2_HD_003.png`（1794×1230，RGB）：MAT Arrow 2 官方剧照（飞行） —— 用于 `laser_rocket` 的交叉核对。
  - 文件页：<https://ultra.fandom.com/wiki/File:MAT_Arrow_2_HD_003.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/2/2d/MAT_Arrow_2_HD_003.png>

### 2.2 TAC 线（《艾斯奥特曼》，1972）

**官方商品/资料核对**：BANDAI ダイカモデル「TACアロー」「TACスペース」「TACファルコン」等（1993–94 年，TAC 机体系列）；官方超兵器写真集《ウルトラマンA TAC超兵器写真集》（復刊ドットコム，2023，收录 TAC Arrow / TAC Space / TAC Falcon 等官方剧照与道具照）<https://books.rakuten.co.jp/rb/17021389/>。
- 文字设定：日文 Wikipedia「ウルトラマンA」<https://ja.wikipedia.org/wiki/ウルトラマンA>（タックファルコン：事件現場の移動司令部となる大型攻撃戦闘機；机首天线固定激光炮、左右主翼火箭弹、机底灭火液/气体中和剂、胴内弹仓；タックスペース：超高速宇宙战斗攻击机）；百度百科「超兽攻击队」<https://baike.baidu.com/item/%E8%B6%85%E5%85%BD%E6%94%BB%E5%87%BB%E9%98%9F>（鹰号 = 全长 210m、宽 103.5m、6.6 马赫、乘员 6，移动司令部型大型主力战斗攻击机，武器火箭炮/导弹/激光，可垂直起降并搭载 2 架 TAC 爱罗号；宇宙号 = 长 18m、宽 14.5m、重 20t、7.7 马赫、单座）；Fandom「TAC (Terrible-monster Attacking Crew)」<https://ultra.fandom.com/wiki/TAC_(Terrible-monster_Attacking_Crew)>（TDF Fighter：TDF 常规战斗机 F-4 Phantom II；TAC Falcon：大型战斗攻击机/移动指挥中心；TAC Space：超高速宇宙战斗攻击机；TAC Arrow：旗舰单座战斗攻击机）。
- 官方频道画面（TAC Falcon / ZAT Sky Whale 实体道具）：`TAC_Falcon_and_ZAT_Sky_Whale.png`（左上角带“ULTRAMAN OFFICIAL”官方频道标识，仅作参考，不进入成品）。文件页：<https://ultra.fandom.com/wiki/File:TAC_Falcon_and_ZAT_Sky_Whale.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/2/23/TAC_Falcon_and_ZAT_Sky_Whale.png>

**像素/参考来源**：

- `F-4.png`（1614×1200，RGB）：防卫军 F-4 Phantom II 四机编队官方剧照 —— 用于 `red_flash` 的**机体抠图像素**（4 架全部抠出）。
  - 文件页：<https://ultra.fandom.com/wiki/File:F-4.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/5/57/F-4.png>
- `Terrestrial_Defense_Force_Fighter.png`（1604×1198，RGB）：TDF 战斗机编队官方剧照 —— 用于 `red_flash` 的交叉核对。
  - 文件页：<https://ultra.fandom.com/wiki/File:Terrestrial_Defense_Force_Fighter.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/7/77/Terrestrial_Defense_Force_Fighter.png>
- `TAC_Arrow.png`（1440×930，RGBA）：TAC Arrow 透明渲染 —— 用于 `special_laser` 的**机体像素**。
  - 文件页：<https://ultra.fandom.com/wiki/File:TAC_Arrow.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/3/3e/TAC_Arrow.png>
- `TAC_Arrow_TV_04.png`（1610×1208，RGB）：TAC Arrow 双机飞行官方剧照 —— 用于 `special_laser` 的交叉核对。
  - 文件页：<https://ultra.fandom.com/wiki/File:TAC_Arrow_TV_04.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/7/72/TAC_Arrow_TV_04.png>
- `TAC_Space.png`（1428×860，RGBA）：TAC Space 透明渲染 —— 用于 `supersonic` 的**机体像素**。
  - 文件页：<https://ultra.fandom.com/wiki/File:TAC_Space.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/d/d2/TAC_Space.png>
- `TAC_Space_Missile.png`（1514×1064，RGB）：TAC Space 夜间发射官方剧照 —— 用于 `supersonic` 的交叉核对。
  - 文件页：<https://ultra.fandom.com/wiki/File:TAC_Space_Missile.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/8/81/TAC_Space_Missile.png>
- `TAC_Falcon.png`（816×1438，RGBA）：TAC Falcon 官方道具俯视透明图 —— 用于 `rocket_barrage` 的**机体像素**（成品整体逆时针旋转 90° 构图；结构/涂装未改）。
  - 文件页：<https://ultra.fandom.com/wiki/File:TAC_Falcon.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/0/0a/TAC_Falcon.png>

### 2.3 ZAT 线（《泰罗奥特曼》，1973）

**官方商品核对**：BANDAI 2008-06「HDM創絶 ウルトラ超兵器 ZARIBA OF ALL TERRITORY編」（食玩，全 6 种：スカイホエール / コンドル1号 / スーパースワロー / ドラゴン / アンドロメダ&ウルフ777 / ラビットパンダ&ベルミダーII世&アイアンフィッシュ）。
- Bandai 商品页：<https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112530073000>
- Bandai Candy 商品页：<https://www.bandai.co.jp/candy/products/2008/53007.html>
- Bandai 官方商品图（阵容确认，仅核对，不进入成品像素）：<https://www.bandai.co.jp/candy/products/2008/item_photo/53007etc1.jpg>（1 スカイホエール / 2 コンドル1号 / 3 スーパースワロー / 4 ドラゴン / 5 アンドロメダ&ウルフ777 / 6 ラビットパンダ&ベルミダーII世&アイアンフィッシュ）；官方商品主图 <https://www.bandai.co.jp/candy/products/2008/item_photo/item_photo_53007.jpg>；Bandai catalog 图 <https://bandai-a.akamaihd.net/bc/img/model/b/1000066133_1.jpg>
- 文字设定：日文 Wikipedia「ウルトラマンタロウ」<https://ja.wikipedia.org/wiki/ウルトラマンタロウ>（スカイホエール：全高 20m、全長 60m、全幅 54m、50t、3.3 马赫、6 名；“空飛ぶ鯨”的主力大型战斗机兼移动司令室；スーパースワロー：全高 8m、全長 19m、全幅 17m；コンダクター…コンドル1号：可折叠环形主翼、内装热能光束发射器；アンドロメダ：全長 167m、全幅 32m、8 名，船体周围 3 基火箭引擎、以光子力能量飞行，仅 OP 登场）；快懂百科「宇宙科学警备队」<https://www.baike.com/wikiid/5714151490448400614>（天鲸号、神鹰 1 号、超级燕子号）；百度百科「天鲸号」<https://baike.baidu.com/item/%E5%A4%A9%E9%B2%B8%E5%8F%B7/15861542>；pixiv 百科「スカイホエール」<https://dic.pixiv.net/a/スカイホエール>（武装：机首激光炮、两主翼根部箱型导弹、凝固汽油弹发射器；必要时机腹可加挂装备）；Fandom「ZAT (Zariba of All Territory)」<https://ultra.fandom.com/wiki/ZAT_(Zariba_of_All_Territory)>（Sky Whale：大型战斗攻击机/移动指挥中心；Condor 1：可折叠环形主翼、热能光束发射器；Super Swallow：小型高机动战斗攻击机；Andromeda：光子能量大型宇宙火箭，三基引擎）。
- 武器文字佐证：`箱型ミサイル`（两主翼根部箱型导弹）见 pixiv 百科 / 日文 Wikipedia；「天鲸号」词条（百度）与知乎等转述官方设定「两主翼下箱型火箭弹」「机腹可装备」；`タックファルコン` 火箭弹与弹仓见日文 Wikipedia「ウルトラマンA」。
- 官方频道画面（TAC Falcon / ZAT Sky Whale 实体道具）：见 2.2 的 `TAC_Falcon_and_ZAT_Sky_Whale.png`。

**像素/参考来源**：

- `Andromeda.png`（1608×1208，RGB）：Andromeda 官方 OP 剧照（自下仰视、银红火箭从地下机库升空） —— 用于 `photon_beam` 的**画面基底**（裁 16:9，未重绘；尾部出画属原剧照取景）。
  - 文件页：<https://ultra.fandom.com/wiki/File:Andromeda.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/e/e6/Andromeda.png>
- `Super_Swallow.png`（1610×1208，RGB）：Super Swallow 官方剧照（机库内、发射轨上近景） —— 用于 `aerial_flip` 的**画面基底**（裁 16:9，未重绘；原剧照为近景特写，非全机远景）。
  - 文件页：<https://ultra.fandom.com/wiki/File:Super_Swallow.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/5/57/Super_Swallow.png>
- `Sky_Whale_OP_1.png`（1756×1318，RGB）：官方 OP 画面（Super Swallow 在发射轨上的全机俯视，机库内） —— 用于 `aerial_flip` 的交叉核对（展示 Super Swallow 的完整蓝/红翼面与红色座舱）。
  - 文件页：<https://ultra.fandom.com/wiki/File:Sky_Whale_OP_1.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/7/74/Sky_Whale_OP_1.png>
- `Condor_1.png`（1548×1179，RGBA）：Condor 1 透明渲染（红/蓝、双环形主翼） —— 用于 `heat_ray` 的**机体像素**。
  - 文件页：<https://ultra.fandom.com/wiki/File:Condor_1.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/d/dc/Condor_1.png>
- `ZATMecha.png`（1814×853，RGB）：ZAT 机体检证图（标有 ZAT コンドル1号 20m / ZAT スーパースワロー 19m / ZAT スカイホエール 60m 的俯视图） —— 用于 `heat_ray` 的交叉核对（仅参考，不进入成品；图中文字不进入成品）。
  - 文件页：<https://ultra.fandom.com/wiki/File:ZATMecha.jpeg> ；原图：<https://static.wikia.nocookie.net/ultra/images/9/98/ZATMecha.jpeg>
- `Sky_Whale_HD_0001.png`（1200×996，RGBA）：Sky Whale 透明渲染（俯视，浅蓝/红） —— 用于 `box_missile`、`grapple` 的**机体像素**。
  - 文件页：<https://ultra.fandom.com/wiki/File:Sky_Whale_HD_0001.png> ；原图：<https://static.wikia.nocookie.net/ultra/images/b/b7/Sky_Whale_HD_0001.png>
- `Sky_Whale_TV_024.jpeg`（1024×768，RGB）：Sky Whale 官方剧照（蓝天飞行，含机首炮与机腹挂载） —— 用于 `box_missile` 的交叉核对（开发期存为 `Sky_Whale_TV_024.png`）。
  - 文件页：<https://ultra.fandom.com/wiki/File:Sky_Whale_TV_024.jpeg> ；原图：<https://static.wikia.nocookie.net/ultra/images/8/87/Sky_Whale_TV_024.jpeg>
- `Sky_Whale_TV_029.jpeg`（1024×768，RGB）：Sky Whale 官方剧照（蓝天飞行） —— 用于 `grapple` 的交叉核对（开发期存为 `Sky_Whale_TV_029.png`）。
  - 文件页：<https://ultra.fandom.com/wiki/File:Sky_Whale_TV_029.jpeg> ；原图：<https://static.wikia.nocookie.net/ultra/images/5/51/Sky_Whale_TV_029.jpeg>

> 说明：Fandom Ultraman Wiki 上的 `F-4.png`、`MAT_Arrow_1_2009.png`、`Super_Swallow.png`、`Andromeda.png`、`Sky_Whale_TV_*`、`TAC_Arrow_TV_*`、`TAC_Space_Missile.png` 等为官方剧照/官方道具模型照片的收录图（部分文件无版权水印）；`MAT-*`/`TAC_*`/`Condor_1`/`Sky_Whale_HD_0001` 等透明图为该 Wiki 的机体主图/透明渲染（详见“未确认点”）。

## 3. 背景（纯背景，无机体/人物/文字）

本批 **13 张全部不使用 AI 背景**；背景由 `tools/cardart-mat-tac-zat-procbg.py` 程序合成（Pillow/NumPy 噪声云、星空、星云、地平线剪影、海面波光、火光等），输出 `assets/raw/cardart-mat-tac-zat/bg_<name>.png`（1500×800），已随中间稿清理：

- `bg_night_fire`：夜间燃烧的废墟/地平线橙红火光 + 余烬（`napalm`）。
- `bg_sea_dusk`：深蓝黄昏海面 + 远处暖光/冷光 + 波光（`water_jet`、`grapple`）。
- `bg_space`：深空星云 + 星点（`warhead`、`supersonic` 翻转）。
- `bg_night_clouds`：深蓝夜云 + 底部微暖光（`laser_rocket`、`heat_ray` 翻转暖调）。
- `bg_dusk_sky`：紫红黄昏云 + 地平线暖光（`red_flash`）。
- `bg_high_sky`：高空夜云 + 星点 + 青蓝地平线光（`special_laser`、`box_missile` 翻转）。
- `bg_night_battle`：夜色废墟/塔架剪影 + 远火与余烬（`rocket_barrage`）。

`photon_beam`、`aerial_flip` 不换背景：直接采用官方剧照（见 2.3）裁 16:9 + 冷色调 + 程序光效。

## 4. 制作流程（无重绘机体）

脚本：`tools/cardart-mat-tac-zat.py`（抠图 + 合成 + 量化）、`tools/cardart-mat-tac-zat-procbg.py`（程序背景）、`tools/cardart-mat-tac-zat-sheets.py`（对比表/总览）。绘制/合成辅助函数复用本批次第一波自建脚本 `tools/cardart-xio-sssp.py`（不修改该文件，仅 import）。

1. **官方透明渲染（9 张卡）**：`MAT-ARROW1`、`MAT-ARROW-2`、`SPACE-ARROW`、`MAT_Gyro_Full`、`TAC_Arrow`、`TAC_Space`、`TAC_Falcon`、`Condor_1`、`Sky_Whale_HD_0001` 直接读取 RGBA，仅裁到不透明主体；等比放大后贴到 1500×800 画布；只做整体对比/饱和/冷暖统一，不改结构、涂装、编号、机翼/炮管走向。
2. **官方剧照抠图（1 张卡）**：`F-4.png` 中 4 架 F-4 Phantom II 按“饱和度高/亮度低的天空为背景”阈值分割 + 形态学开闭 + 连通域（>12000px）保留 4 个机体 + 补洞 + 1px 收缩/0.7px 羽化，抠成透明 RGBA 后贴到程序黄昏天空；未重绘机体，边缘略软（源剧照为标清级放大）。
3. **官方剧照基底（2 张卡）**：`Andromeda.png`、`Super_Swallow.png` 直接取官方剧照像素作为画面基底（16:9 裁切 + 冷色调统一），仅叠加程序光效（光束、能量环、回环光轨、六边形护盾、速度线、粒子）；未抠图、未重绘。
4. **旋转**：`TAC_Falcon` 俯视图整体逆时针旋转 90° 构图（使机首朝右、便于表现投弹；结构/涂装不变）；其余机体不旋转（`Supersonic`/`box_missile` 等只翻转背景，机体不翻转）。
5. **光效 / 演出（全部程序合成）**：
   - `napalm`：机腹 4 道凝固汽油火流 + 地面火池 + 橙白火焰 + 黄绿毒烟光 + 余烬（对应火力 + 3 层炙蚀）。
   - `water_jet`：机腹/机首 3 道高压水柱 + 海面浪花 + 两圈蓝色水幕护盾环 + 速度线（对应 12 护盾 + 速度 +2）。
   - `warhead`：左侧橙（燃烧）/青（冷冻）/紫（电击）三枚弹头能量核心 + 能量连线/小电弧 + 装填环（对应三种弹头加装）。
   - `laser_rocket`：旧版为机首两道蓝白激光 + 机翼下三枚橙白火箭尾焰与命中爆点；**新版（2026-12-17 重做）为左右翼下两处发射点 → 左下两道青白激光（细芯 + 蓝辉光）、三枚带白灰弹体/红鼻锥的火箭 + 橙白尾焰、三处橙黄白命中爆炸（光线 12 + 火力 8）**，详见 §8。
   - `red_flash`：4 架 F-4 机首齐射红色/红白闪光束与红色冲击辉光（对应 10 光线 + 条件装甲破损）。
   - `special_laser`：机首 + 炮舱两道青白特殊激光 + 穿透命中爆点 + TAC 红粉电弧（对应 14 光线 / 无视护盾）。
   - `supersonic`：机首激波环、音爆锥光、左侧速度线、引擎暖光（对应速度 +3 / 下一张多段不衰减）。
   - `rocket_barrage`：四波共 12 道联排火箭尾焰 + 地面爆点与橙白火花（对应 8×4 火力 / 转向最低耐久）。
   - `photon_beam`：光子能量束（青白）+ 光子核心放射光 + 能量环 + 星点粒子（对应 10 光线 / 能源）。
   - `aerial_flip`：翻筋斗回环光轨（三重椭圆环）+ 六边形闪避护盾 + 速度线 + 光点（对应 10 护盾 + 40% 闪避）。
   - `heat_ray`：机首橙红热能光束 + 火焰弧 + 命中爆环 + 带绿意的炙蚀烟雾（对应 18 光线 + 炙蚀 +50%）。
   - `box_missile`：两波共 4 枚「箱型」发光弹体（几何发光块 + 橙白尾迹）+ 4 处落点爆光（对应 9×2；弹体为简化演出）。
   - `grapple`：机腹钩锁缆绳 + 三爪钩 + 落点爆光/失衡旋纹 + 机体六边形护盾环（对应 8 物理 + 失衡 2 回合 + 6 护盾）。
6. **降采样与量化**：1500×800 母版 → 375×200（BOX）→ Color 1.12 / Contrast 1.06 → MEDIANCUT 量化 40 色 → RGB PNG 存 `assets/art/cards/<id>.png`。母版 `card_<id>_master.png` 仅作开发期中间稿，已清理。例外：`laser_rocket` 重做使用 1536×832 母版（Color 1.08 / Contrast 1.06 / 40 色），见 §8。

## 5. 自检结果

**规格（Pillow 复核）**：13 张全部 PNG / RGB / 375×200 / 精确 40 色 / 非空白（像素标准差 > 10）、无 alpha 通道。

| 卡 id | 尺寸 | 模式 | 色数 | 字节 | SHA-256（前 16） |
|---|---|---|---|---|---|
| `napalm` | 375×200 | RGB | 40 | 30167 | `d59c69743d3b8112` |
| `water_jet` | 375×200 | RGB | 40 | 28744 | `68263f200df96602` |
| `warhead` | 375×200 | RGB | 40 | 32032 | `f2eba24f9479db0e` |
| `laser_rocket`（重做后） | 375×200 | RGB | 40 | 61273 | `a87517978afc8588` |
| `red_flash` | 375×200 | RGB | 40 | 19498 | `1689fbebd31b585a` |
| `special_laser` | 375×200 | RGB | 40 | 24766 | `603f737bf59987bc` |
| `supersonic` | 375×200 | RGB | 40 | 33376 | `bcb4b834e46b9be6` |
| `rocket_barrage` | 375×200 | RGB | 40 | 29052 | `acc38b14b8c4a7e8` |
| `photon_beam` | 375×200 | RGB | 40 | 46266 | `3541dc9a51e32c68` |
| `aerial_flip` | 375×200 | RGB | 40 | 48912 | `00ba0614c008dfb8` |
| `heat_ray` | 375×200 | RGB | 40 | 25797 | `e7963f391c9e0027` |
| `box_missile` | 375×200 | RGB | 40 | 26972 | `d0f6743262248984` |
| `grapple` | 375×200 | RGB | 40 | 38873 | `9ea6abd258b223cc` |

（哈希为交付时数值；本批未使用随机种子以外的不可复现因素，脚本中随机种子固定。）

**逐张官方参考并排核对**（见 `compare_<id>.png`）：

- `napalm`：与 `MAT_Gyro_Full.png` 一致——双大型涵道风扇 + 后部小型风扇、白/红/蓝涂装、圆鼻座舱；无重绘。58px 下大风扇轮廓 + 底部火海可辨。
- `water_jet`：与 `MAT-ARROW1.png` 一致——红白单座 VTOL、双垂尾+平尾、长机首；58px 下红白机身与蓝色水雾可辨。
- `warhead`：与 `SPACE-ARROW.png` 一致——红白箭头形宇宙机、后部双“眼”喷口、两翼圆形标志；58px 下三色能量核 + 机体可辨。
- `laser_rocket`：重做后仍与 `MAT-ARROW-2.png` 同一机体——半圆形主翼、方框尾架、单发大尾喷口、红白条带（经 img2img 重绘表面质感，见 §8）；58px 下白红机体、双青白激光与左下三处橙白爆点/火箭尾焰可辨。旧图（`c9d25079…`）备份在 `card_art_samples/laser-rocket-redo/legacy_laser_rocket.png`。
- `red_flash`：与 `F-4.png` 同一批 4 架 F-4（双座/单座、白色机身、红条、深色垂尾、下单翼）；58px 下 4 架深色战机 + 红白光束可辨。
- `special_laser`：与 `TAC_Arrow.png` 一致——红白双尾撑、双发动机舱、下弯机首；58px 下红白机体 + 青白激光可辨。
- `supersonic`：与 `TAC_Space.png` 一致——橙红/灰白、双发、长弯机首、宽三角翼；58px 下机体 + 机首激波环可辨。
- `rocket_barrage`：与 `TAC_Falcon.png` 一致——浅蓝大飞机、X 形尾翼、宽翼、4 个尾部喷口、双座舱；成品仅整体逆时针旋转 90°；58px 下浅蓝大机 + 橙白火箭幕可辨。
- `photon_beam`：与 `Andromeda.png` 同一官方 OP 剧照——银白圆柱船体、红色核心舱与红色徽记、两侧红色圆灯、三基火箭引擎；成品为同一剧照 + 冷调 + 光子束/环/粒子；58px 下银红火箭 + 青白光束可辨。
- `aerial_flip`：与 `Super_Swallow.png` 同一官方剧照——红色座舱/背鳍、银色机身、蓝色弧面翼与红色翼条、大型圆灯；成品为同一剧照 + 冷调 + 回环光轨/六边形护盾/速度线；58px 下红蓝机身与环轨可辨。
- `heat_ray`：与 `Condor_1.png` 一致——红/蓝双环形主翼、细长机鼻（黄头）、红色机身、蓝色翼面；58px 下红蓝环形翼 + 橙红光束可辨。
- `box_missile`：与 `Sky_Whale_HD_0001.png` 一致——浅蓝鸟形机身、红色条带、机首长激光炮、四组翼尖引擎/多发尾翼；58px 下浅蓝大机 + 橙白弹道/爆点可辨。
- `grapple`：与 `Sky_Whale_HD_0001.png` 一致——同上；58px 下浅蓝机体 + 蓝色护盾环 + 左下钩锁命中光可辨。

**禁止项检查**：13 张最终卡图内均无驾驶员/人间体/奥特曼/其他人形角色、无怪兽；无叠加文字/卡名/费用/水印/边框/媒体角标。`aerial_flip`/`photon_beam` 基底来自官方剧照，其中不含文字水印（`Sky_Whale_OP_1.png`、`TAC_Falcon_and_ZAT_Sky_Whale.png` 仅作参考未进入成品像素；参考图上的“ULTRAMAN OFFICIAL”标识不进入成品）。`ZATMecha.png` 参考图上的文字不进入成品。仅保留机体自身官方涂装/标识。

**背景一致性**：13 张为深蓝/暗色科幻/夜战基调（夜火、黄昏海、深空、夜云、紫红黄昏、高空、夜废墟），MAT/TAC 偏蓝白青、ZAT 偏蓝紫 + 橙红/金橙；2 张官方剧照基底（机库深蓝调）亦统一到冷色调。总览见 `batch_contact_sheet.png`。

**与既有卡图/其他批次的关系**：未覆盖或改动既有 11 张卡图、C 组第一波 8 张、其他批次（`cardart-guts`、`cardart-hawk` 等）任何文件；`git status` 中 `assets/art/cards/` 仅新增，无 tracked 既有卡图被改。未改 `data/**`、`js/**`、`tests/**`、共享文档与他人脚本。

## 6. 未确认点与风险

1. **9 张透明渲染的官方原始出处未确认**：`MAT-ARROW1.png`、`MAT-ARROW-2.png`、`SPACE-ARROW.png`、`MAT_Gyro_Full.png`、`TAC_Arrow.png`、`TAC_Space.png`、`TAC_Falcon.png`、`Condor_1.png`、`Sky_Whale_HD_0001.png` 均托管于 Fandom Ultraman Wiki（用户上传；文件页无来源说明），非官方站直链；本批已用 Bandai 官方 HDM 食玩商品页/商品图（MAT 5 种、ZAT 6 种）与官方剧照/官方频道画面逐一交叉核对机体身份与外形，透明渲染的造型与官方商品一致。若 QA 要求“像素来源 URL 必须为官方域名”，需 lead 裁定或另寻官方设定集扫描。
2. **`MAT_Gyro_Full.png` 分辨率偏低（379×259）**：是 Fandom 透明渲染中唯一的 MAT Gyro 透明图；更清晰的 `MAT_Gyro.png`（697×381）为蓝底 RGB，背景与机体同色系、无法无损抠出，故未作为像素源（仅列参考）。成品在 375×200 下合格，但机件细节略软。
3. **`red_flash`（TDF Fighter）的官方源为标清级剧照**：从 `F-4.png` 抠出的 4 架 F-4 边缘略软、细节有限；F-4 为剧中实机影像（TDF 常规战斗机 = F-4 Phantom II）。另外「红色闪光炮」为卡牌名，未找到同名官方招式；画面采用官方 F-4 编队 + 程序合成的机首红色闪光束。若 QA 要求更高清单机官方图，需要另补来源。
4. **`aerial_flip`（Super Swallow）无透明渲染/完整远景官方图**：仅有官方剧照近景（`Super_Swallow.png`，机库内特写，机翼/尾段部分出画）与 OP 发射轨俯视（有起落架/发射轨遮挡）。成品直接用前者为基底（官方像素未重绘），因此卡面呈“近景特写 + 翻筋斗回环光轨/护盾”，未展示全机完整轮廓；若 QA 要求全机完整轮廓，需另找官方设定图。
5. **`photon_beam`（Andromeda）仅有官方 OP 剧照**：官方设定 Andromeda 仅在 OP 登场，可得图为自下仰视近景（尾部出画、背景为机库）。成品直接用该剧照为基底 + 光子束/环/粒子；卡面非全箭远景。若要求全箭轮廓，需另找官方设定图/商品图（官方 HDM 食玩「アンドロメダ&ウルフ777」中 Andromeda 仅约数十像素，未采用）。
6. **`TAC_Falcon`（鹰号）只有俯视透明图**：未找到干净的官方侧视/3/4 视图（官方频道画面为正面仰视近景且有机库杂物）；成品使用俯视透明图并整体逆时针旋转 90° 构图（结构/涂装不变）。若 QA 要求侧视/3/4，需要另补来源。
7. **卡面效果均属程序合成演出**：`napalm` 火流、`water_jet` 水柱/水幕、`warhead` 三色弹头光核、`laser_rocket` 激光/火箭、`red_flash` 红色闪光、`special_laser` 激光、`supersonic` 激波、`rocket_barrage` 火箭弹、`photon_beam` 光子束、`aerial_flip` 回环/护盾、`heat_ray` 热能束/火、`box_missile` 弹体、`grapple` 钩锁均为程序绘制，不是官方剧照/名场面的逐帧还原。
8. **`box_missile` 的“箱型导弹”弹体为简化发光几何块**（官方确有“两主翼根部箱型导弹”设定；单体精细外形未在参考中可辨，故只做抽象箱形发光弹体，不代表官方单体设定）；**`grapple` 的钩锁缆绳 + 三爪钩为简化演出**（官方仅确认天鲸号可机腹挂载装备/剧中钩爪用途，具体钩体外形未确认）；**`water_jet` 的“水流推进”**为卡名对应的程序水柱演出（未找到同名官方招式）。
9. **`red_flash` 与 `aerial_flip` 的“光束/护盾/回环”颜色与形态**为卡面表现，非官方固定配色；`aerial_flip` 的六边形护盾为通用“闪避盾”视觉符号。
10. **40 色量化后**：S111 类小号涂装、`MAT`/`TAC` 徽标等细节在 1:1 下较软、58px 不可读（规格限制）；主体轮廓与主效果 58px 可辨（`red_flash` 的 F-4 较小，58px 下为 4 个深色机型剪影 + 红白束）。
11. **接线未做**：13 张的 `data/cards.json` `art` 字段未写（按分工由 content 负责，约定 `assets/art/cards/<id>.png`）；未改任何数据/测试。
12. **背景/场景为通用科幻/夜战场景**，非官方设定地点；`photon_beam` / `aerial_flip` 保留官方剧照中的机库场景（分别来自 OP 与剧照），未替换背景。

## 7. 临时文件清理

- 已删除 `assets/ref/cardart-mat-tac-zat/` 整个目录：全部官方参考（透明渲染、官方商品图核对图、官方剧照、OP 画面、设定页、ZAT 检证图、下载备选图、预览/测试蒙版等）。
- 已删除 `assets/raw/cardart-mat-tac-zat/` 整个目录：抠图 `cut_*.png`、1500×800 母版 `card_*_master.png`、程序背景 `bg_*.png`、参考网格/预览图等中间稿。
- 保留：
  - 最终卡图 13 张：`assets/art/cards/<id>.png`；
  - 自检：`card_art_samples/mat-tac-zat/compare_<id>.png` × 13、`batch_contact_sheet.png`、本 `SOURCES.md`；
  - 脚本：`tools/cardart-mat-tac-zat.py`、`tools/cardart-mat-tac-zat-procbg.py`、`tools/cardart-mat-tac-zat-sheets.py`（可复核；参考图已按项目规则清理，重新生成需按本文件 URL 重新下载参考图）。
- 未删除/未改动：既有 11 张卡图、C 组第一波 8 张、`assets/art/**` 其他文件、`assets/art_hd/**`、`assets/raw/` 其他既有中间稿、`assets/ref/` 其他批次（`cardart-guts`、`cardart-hawk` 等）、`data/**`、`js/**`、`tests/**`、共享文档、他人脚本与卡图。未提交 Git。（2026-12-17 用户要求重做 `laser_rocket` 是唯一后续例外：只替换该卡图与对应 compare；旧图/旧 compare 备份在 `card_art_samples/laser-rocket-redo/`。）

## 8. 2026-12-17 重做记录：`laser_rocket`

用户反馈旧版“太难看了”，要求重做。详细来源、prompt、哈希与逐阶段对比见 **`card_art_samples/laser-rocket-redo/SOURCES.md`**，此处只列变更点：

- 旧文件：`assets/art/cards/laser_rocket.png`（sha256 `c9d2507948df5159c544cb9dcf5b30523a27b9b3c06347c96c2b23d27c190ca9`，375×200 / 40 色 / 24727 bytes）→ 备份 `card_art_samples/laser-rocket-redo/legacy_laser_rocket.png`；旧 compare 备份 `legacy_compare_laser_rocket.png`。
- 新文件：`assets/art/cards/laser_rocket.png`（sha256 `a87517978afc8588098d83209d043d926c28433fabe458c0aa3816034cbeda54`，375×200 / RGB / 40 色 / 61273 bytes）。
- 流程：Z-Image 纯背景（风暴海夜，`assets/raw/laser_rocket_bg_a.png`）→ 官方 `MAT-ARROW-2.png` 透明渲染等比 800 宽 / 旋转 4° 贴入（`tools/cardart-laser-rocket-redo/make-base.py`）→ Z-Image img2img（denoise 0.55，8 steps，seed 20261217；`img2img.mjs`）统一云层/光影/机体质感 → 程序合成双激光、三枚火箭与爆炸（`effects.py`）→ 1536×832 母版 → 375×200 / 40 色。
- 弃用的纯文生图草稿：`laser_rocket_full_a.png`（sha256 `279bb5d2…`；`card_art_samples/laser-rocket-redo/rejected_text2img_generic_jet.jpg`）——生成的是普通双垂尾战机而非 MAT Arrow 2，未采用。
- 诚实披露：新版对官方机体使用了 img2img 重绘（舱盖/面板/红条边缘有变化，不是纯官方像素）；半圆翼、方框尾架、红白涂装与整体轮廓以官方透明渲染为基底，未用纯文生图另造机体；背景为 Z-Image 生成（非官方场景），火箭弹体/激光/爆炸为程序合成演出，非官方武器设定。其余 12 张卡图未变。
- 重下参考图（原临时目录清理后）：`assets/ref/cardart-mat-tac-zat/MAT-ARROW-2.png`、`MAT_Arrow_2_HD_003.png`（实为 WebP；`assets/ref` 不入库）。脚本与证据：`tools/cardart-laser-rocket-redo/`、`card_art_samples/laser-rocket-redo/`、`shots/laser-rocket-redo/`。

## 9. 2026-12-18 炮火射击方向修正：`rocket_barrage`（ART-DIRECTION-01，REDRAW）

- 任务：lead 派发 **ART-DIRECTION-01**（97 张特有卡炮火方向全量复查 + 严重偏离重绘）。全量逐卡报告在 **`card_art_samples/direction-audit/REPORT.md`**、`direction_audit.json`（本批只有 `rocket_barrage` 判 REDRAW）。
- **旧图问题（方向严重反向）**：旧图把官方俯视透明图 `TAC_Falcon.png` 逆时针旋转 90°（`rot=-90°`）使机首朝右，但原 recipe 的四波 12 道火箭全部射向画面左下方（机身尾部一侧）——机头朝右、火箭向机尾方向飞。旧图（sha256 `acc38b14b8c4a7e80ffa68b5538f941e6471b8d45b54dbbc7c4642e0d8386d32`，29052 bytes）已备份为 **`card_art_samples/direction-audit/before_rocket_barrage.png`**（逐字节一致）；旧 compare 备份 `card_art_samples/direction-audit/legacy_compare_rocket_barrage.png`。
- **官方参考（未换素材）**：仍为 `TAC_Falcon.png`（816×1438 RGBA；Fandom Ultraman Wiki `File:TAC_Falcon.png`，官方透明俯视道具图，机首原本朝下；原 URL 见本文件 §2.2）。因原临时参考已删除，本轮从仓库现有 `assets/ref/mech-gap/TAC_Falcon.png` 取得同一文件（字节为 WEBP、扩展名 .png；已用 Pillow 转存真 PNG 到临时 `assets/ref/cardart-mat-tac-zat/TAC_Falcon.png` 后抠出透明主体，尺寸一致）。
- **炮口依据（官方本体结构）**：TAC Falcon 官方俯视图的机首（双座舱 + 机首探针）位于画面下端、X 形尾翼在画面上端；两主翼下有整排火箭发射管（原 recipe 的 4 个发射位坐标 `(200,360),(600,360),(220,470),(580,470)` 即取自该翼下发射区）。修正后**顺时针**旋转 90°（`rot=+90°`）使机首朝左，这 4 个翼下发射位在画面右侧，火箭朝画面左侧/左下方（机首前半区）扇形射出，目标爆点全部在机首前方。**没有镜像机体**（避免反字/反涂装），没有重绘、补全或新增结构。
- **修正做了什么**（`tools/cardart-direction-audit.py`）：只改旋转方向（-90° → +90°）与火箭目标/爆点位置；沿用同一官方透明图（等比 0.68）、同一背景 `bg_night_battle`（`tools/cardart-mat-tac-zat-procbg.py` 程序背景）、同一轮廓光/色调、同一『四波 × 三枚 = 12 道』火箭尾焰 + 爆点语汇。发射位仍是翼下 4 个原坐标（`launches`），目标改为画面左侧前方四组 12 点。
- **新图规格**：`assets/art/cards/rocket_barrage.png`，375×200 / RGB / 精确 40 色，**26870 bytes**，sha256 **`da7fdc2ce80c60910bc73f17bbd0ac387605918db4dbf934942947d52a7afe6b`**。自检：2× 图可见机首探针/座舱朝左，尾翼在右，12 道火箭自翼下向画面左前扇形射出、爆点在左前；机体可辨性与旧图一致（官方透明图，无重绘）；无人物/叠字。
- **证据与更新**：`card_art_samples/direction-audit/compare_rocket_barrage_before_after.png`（前后对比）、`after_contact_sheet.png`（受影响卡总览）、`REPORT.md`（97 张逐卡表；**初判 PASS 49 / 保留（披露）8 / N/A 39 / REDRAW 1；重绘后 PASS 50 / 保留 8 / N/A 39 / REDRAW 0**）。本批 `compare_rocket_barrage.png` 已换为修正后成品（左官方参考沿用原 compare 面板）；`batch_contact_sheet.png` 已用原 `cardart-mat-tac-zat-sheets.py::make_contact()` 重生；`hash_before_after.txt` 记新旧 hash。**其余 12 张本批卡与全仓其余 96 张特有卡未改动**。
- **对 QA 的提醒**：`shots/art-specials/baseline-manifest.json` 中 `rocket_barrage` 的旧 hash 会因本次授权重绘失配，需更新为 `da7fdc2c…`（该文件不在 art 可写范围，本轮未动）。
- **临时文件**：`assets/ref/cardart-mat-tac-zat/`（仅本轮重下载的 TAC_Falcon 参考）与 `assets/raw/cardart-mat-tac-zat/`（重绘用背景/抠图/母版）已在收尾删除；`assets/ref/mech-gap/**` 为其他任务现有参考目录，未改未删。参考像素已内嵌 `direction-audit` 的对比图与 `compare_rocket_barrage.png` 留档。
