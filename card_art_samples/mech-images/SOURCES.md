# ART-MECH-GAP-01 · 40 台缺图鉴机体立绘来源与自检（SOURCES）

- 日期：2026-12-18（Asia/Shanghai）；执行：art-mech（临时美术专员）
- 任务：为图鉴 64 台中 **40 台没有 `art` 字段** 的机体各产出一张 `assets/art/<id>.png`；不改 `data/**`（`art` 字段由 content 接线）。
- **结论：40 done / 0 blocked。40/40 全部完成（xig_phoenix 已用第36话正片帧补齐，见其逐台记录）。**
- 成品规格：`375×200` / `RGB` / `40 色` / `无透明` / PNG 非空；逐张 sha256 见下。另写 `assets/art_hd/<id>.png`（900×480 RGB）。
- 2× 总览：`batch_contact_sheet.png`；逐张参考-成品对比：`compare_<id>.png`；规格自检：`VERIFICATION.md`；manifest：`manifest.json`。

## 0. 方法与硬规则对照

- **造型只来自官方参考**：官方透明图/官方剧照/官方商品图（Bandai、Fujimi、HMA、@Press 官方新闻稿、Bandai 商品目录、omochagura 收录官方商品实拍、Fandom 收录官方透明渲染/官方剧照）。本批**没有对任何机体使用文生图、图生图或 AI 超分/补画**；只做 alpha 裁边、色差/GrabCut 抠图、旋转、等比缩放、轻微整体调色。
- **背景**：Z-Image（ComfyUI 本机，`fx_zimage_api.json`）生成的 3 张**纯空机库背景**（无机体/人物/文字），脚本 `tools/kaito-card-bg.mjs`：`mechgap_hangar_a.png` seed **20261231**；`mechgap_hangar_b.png` seed **20261232**；`mechgap_hangar_c.png` seed **20261233**（均 1536×800）。a=纵深钢构机库，b=圆形星空闸门机库，c=暗色重工业机库。
- **合成**：`tools/mech-art-gap-cutouts.py` 出 RGBA 抠图 → `tools/mech-art-gap-build.py` 在 1500×800 母版上：背景 + 冷色后置光晕 + 地面椭圆阴影 + 官方机体（等比、轻微色调统一）+ 淡倒影 + 内缘冷色轮廓光 + 暗角 → 缩到 375×200（Lanczos）→ Color×1.12 / Contrast×1.06（同 `tools/pixelize.py`）→ `quantize(colors=40, MEDIANCUT)` → RGB PNG。全流程确定性、无随机种子（仅背景用上列 Z-Image seed）。
- **xig_phoenix 追加（ART-MECH-GAP-01B）**：用户确认『凤凰喷气机就是藤宫博也那个喷气机』后，按《ウルトラマンガイア》第36话「再会の空」正片 15:54.05 的一帧（1440×1080，BDrip 1080p；YouTube 视频 id VHJRZxQcvJU）补图：16:9 裁切 (0,270)-(1440,1080) → Lanczos 1500×800 → 375×200；Color×1.25 / Brightness×1.12 / Contrast×1.10；**因 MEDIANCUT 会把两枚橙色尾焰这种极小块暖色丢掉，特例改用确定性加权 k-means 调色板（暖色像素×12 采样，cv2 KMEANS_PP_CENTERS，seed 42，K=40）** → RGB 40 色。保留官方虫洞背景，未抠图、无 AI 重绘/超分。脚本 `tools/mech-art-gap-phoenix-build.py`，官方帧存 `assets/raw/mechgap/xig_phoenix_official_frame.png`。
- **同一机体多形态的处理**：mac_2 用合体形态；mac_3 用红球机首官方透明渲染（旋转 90°）；dash_bird2 用官方商品图『通常モード』；dash_bird1 用通常模式；dash_mothership 用通常模式；dash_bird3 用喷气模式；chester T1 用クロムチェスターγ 单机（与 T1 特有卡 abylock_missile 官方来源一致），T2–T4 用官方合体形态（Strike / Mega Cannon / Hyper Strike）；ugm_silver_eagle 用官方默认合体形态；sakomizu_phoenix 用 Winger+Loader 合体 Gun Phoenix；gan_strike_phoenix 用三机 DX 合体 Gun Phoenix Striker。

## 1. 总结表（按任务顺序）

| # | id | 名称 | 归属 | 状态 | 取用形态 | 官方参考（图） | 成品规格 | sha256 |
|---:|---|---|---|---|---|---|---|---|
| 1 | `mat_jiro` | 杰罗号 | 乡秀树 | done | MAT Gyro（杰罗号） | [MAT Gyro Full.png](https://ultra.fandom.com/wiki/File:MAT_Gyro_Full.png) | 375×200 RGB 40 色 / 56617 B | `ed1678ac956f8ffcad888cfcd41f44e31ddd878e91310114cbe5395e227d2a72` |
| 2 | `mat_airo1` | 爱罗一号 | 乡秀树 | done | MAT Arrow 1（爱罗一号） | [MAT-ARROW1.png](https://ultra.fandom.com/wiki/File:MAT-ARROW1.png) | 375×200 RGB 40 色 / 45712 B | `7a4b4c6ea15b6b8cc43b90362ddeb468351ecf8befccdc0b4122abb08351399e` |
| 3 | `mat_airo_space` | 宇宙爱罗号 | 乡秀树 | done | Space Arrow（宇宙爱罗号） | [SPACE-ARROW.png](https://ultra.fandom.com/wiki/File:SPACE-ARROW.png) | 375×200 RGB 40 色 / 52027 B | `daf6f449e847083d18cd431ea10d17b46be068e829571b54eee3378647434898` |
| 4 | `mat_airo2` | 爱罗二号 | 乡秀树 | done | MAT Arrow 2（爱罗二号） | [MAT-ARROW-2.png](https://ultra.fandom.com/wiki/File:MAT-ARROW-2.png) | 375×200 RGB 40 色 / 55520 B | `8435eb4cf9242cb4630c4c3138d61a10932778b94de809a526f2b61ed7b5b4f6` |
| 5 | `tac_fighter` | 防卫军战机 | 北斗星司&南夕子 | done | 地球防卫军 F-4 Phantom II 单机（取左上） | [F-4.png](https://ultra.fandom.com/wiki/File:F-4.png) | 375×200 RGB 40 色 / 45227 B | `f6aff1939e36f1f414c83c800c537a1bae542d40e83501c5bb27605944d0a40a` |
| 6 | `tac_airo` | TAC爱罗号 | 北斗星司&南夕子 | done | TAC Arrow（TAC爱罗号） | [TAC_Arrow.png](https://ultra.fandom.com/wiki/File:TAC_Arrow.png) | 375×200 RGB 40 色 / 48274 B | `22cb8090403ee38c49217c049b5edaebef38fe8fd4d8facf19dc0a780f2632bf` |
| 7 | `tac_space` | 宇宙号 | 北斗星司&南夕子 | done | TAC Space（宇宙号） | [TAC_Space.png](https://ultra.fandom.com/wiki/File:TAC_Space.png) | 375×200 RGB 40 色 / 54365 B | `873e363248d3b98848a5cde1706c0b7a7c1857ccdb8efb28ef6518db88c114ef` |
| 8 | `tac_eagle` | 鹰号 | 北斗星司&南夕子 | done | TAC Falcon（鹰号） | [TAC_Falcon.png](https://ultra.fandom.com/wiki/File:TAC_Falcon.png) | 375×200 RGB 40 色 / 51941 B | `1310c781405226c41ccee0cfadcf1fb96a0064cf5599f91dd0956d25dbcd838e` |
| 9 | `zat_andromeda` | 安德罗米达 | 东光太郎 | done | Andromeda（安德罗米达） | [Andromeda.png](https://ultra.fandom.com/wiki/File:Andromeda.png) | 375×200 RGB 40 色 / 47408 B | `5970bfc56cd4cc423a030ac3c878c18ec318aae79bed2baccb5108f05c50b050` |
| 10 | `zat_tsubame` | 燕子号 | 东光太郎 | done | Super Swallow（燕子号）官方机库特写剧照（交叉核对：Sky_Whale_OP_1.png 官方 OP 俯视画面） | [Super_Swallow.png](https://ultra.fandom.com/wiki/File:Super_Swallow.png) | 375×200 RGB 40 色 / 46775 B | `abad9a434f9916d71b7460b83a87f5b46cc2403c0fa1077e405da0bb71fffe8b` |
| 11 | `zat_condor` | 神鹰号 | 东光太郎 | done | Condor 1（神鹰号） | [Condor_1.png](https://ultra.fandom.com/wiki/File:Condor_1.png) | 375×200 RGB 40 色 / 53862 B | `22bc854130f0cda59016d70e3dfbc0373912ab6b70aecde4fe08c5860aa21dc2` |
| 12 | `zat_whale` | 天鲸号 | 东光太郎 | done | Sky Whale（天鲸号） | [Sky_Whale_HD_0001.png](https://ultra.fandom.com/wiki/File:Sky_Whale_HD_0001.png) | 375×200 RGB 40 色 / 55971 B | `71a5f65e65bccabdb36db931845f85c01c3a501b3668f500ba4ca4ad0ad279b1` |
| 13 | `mac_f106` | F-106战斗机 | 凤源 | done | F-106 战斗机（三机编队原图） | user_f106_reference.png（card_art_samples/mac-xig 证据副本） | 375×200 RGB 40 色 / 17413 B | `e4f7a3e35fd38bdf0f1378778b0aef638327a7d01e2ff7917fe603b90bb996a9` |
| 14 | `mac_3` | 麦基三号 | 凤源 | done | Maccy 3（麦基三号） | [Maccy 3.png](https://ultra.fandom.com/wiki/File:Maccy_3.png) | 375×200 RGB 40 色 / 49229 B | `859749ebe30ae36cb8cc5707e5d311df43930563cdd6fdbdf6c6f457acb83917` |
| 15 | `mac_2` | 麦基二号 | 凤源 | done | Maccy 2 合体形态（data 名称『麦基二号』主形态；非分离 α/β） | [Maccy 2.png](https://ultra.fandom.com/wiki/File:Maccy_2.png) | 375×200 RGB 40 色 / 53455 B | `ef27ba6172bf3c7cdb17bfbe3fe3bd57aa67e3991e9f95f6a5a0396adae5ace7` |
| 16 | `mac_1` | 麦基一号 | 凤源 | done | Maccy 1（麦基一号） | [Maccy 1.png](https://ultra.fandom.com/wiki/File:Maccy_1.png) | 375×200 RGB 40 色 / 53827 B | `c2236020e67920f6012ad4952d8b3e095ba8a2511f1a6dfac56deac1103c10bf` |
| 17 | `ugm_space7` | 太空七号 | 矢的猛 | done | スペース7号 / Space 7（太空七号） | [Space 7.png](https://ultra.fandom.com/wiki/File:Space_7.png) | 375×200 RGB 40 色 / 25687 B | `3a439909e88f6f519bead6d172b03f134df9e0e6ed93285abab1fca70ddac96e` |
| 18 | `ugm_sky` | 空中战车 | 矢的猛 | done | スカイハイヤー / Sky Higher（空中战车）1/350 Fujimi 官方商品图（飞行形态） | [fuj09226_0.jpg](https://fujimimokei.com/item/items/4968728092263/) | 375×200 RGB 40 色 / 49497 B | `b90421991db3a368e984d02b66d4b57d11fce6d4ad700b0974f78e5320ca57ac` |
| 19 | `ugm_silver_eagle` | 银色雄鹰 | 矢的猛 | done | シルバーガル合体形态（Silver Gull；项目名 银色雄鹰）— data 默认合体形态 | [hma83243_0.jpg](https://www.hlj.com/ultraman-80-ugm-main-fighter-silver-gull-plastic-model-kit-hma83243) | 375×200 RGB 40 色 / 58000 B | `2fef665ac8faf414585012e53f1745cccd2cf454cd3b32c894efefaab2a56491` |
| 20 | `ugm_mothership` | 宇宙妈咪号 | 矢的猛 | done | スペースマミー / Space Mammy（宇宙妈咪号） | [Space Mammy Miscellaneous 01.png](https://ultra.fandom.com/wiki/File:Space_Mammy_Miscellaneous_01.png) | 375×200 RGB 40 色 / 31465 B | `25122247b53aa4a8e8d0f1d89b080d73f4f856881d0b370fdbcd7c01aad16794` |
| 21 | `xig_swordfish` | 箭鱼7500 | 高山我梦&藤宫博也 | done | セイレーン7500 / Siren 7500（箭鱼7500） | [Siren 7500.png](https://ultra.fandom.com/wiki/File:Siren_7500.png) | 375×200 RGB 40 色 / 49247 B | `a6c1a7d47b00f2e8da79004d8dbfb885cb5ebffea2b10e2f0fcf0306500ab1cd` |
| 22 | `xig_phoenix` | 凤凰喷气机 | 高山我梦&藤宫博也 | done | 藤宮専用機「フェニックス」（Phoenix；白色自製カスタムジェット、自爆装置搭載）。盖亚第36话；非 XIG 制式机。画面为自机后下方视角：细长机身、平直长主翼 + 翼尖荚舱、双发尾喷、T 尾。 | [ウルトラマンガイア 第36話「再会の空」15:54.05 フェニックス（藤宮専用機）](https://www.youtube.com/watch?v=VHJRZxQcvJU) | 375×200 RGB 40 色 / 23686 B | `dd9ca5fff0e5142a56f8cae4cc8470e3d8a3d67ab2f7eb407e472d2dd872a6dc` |
| 23 | `xig_adventure` | 冒险号 | 高山我梦&藤宫博也 | done | XIG Adventure（シグアドベンチャー）battle mode（CV-10） | [gaia0141.jpg](http://omochagura.sakura.ne.jp/bandai/gaia/gaia6.html) | 375×200 RGB 40 色 / 57676 B | `73d5023a3d562687f8786df72b03a0bf9bef5557fb5b5ae6af3a7e5ad0928b20` |
| 24 | `xig_fighter_ex` | 希格战斗机EX | 高山我梦&藤宫博也 | done | XIG Fighter EX（希格战斗机EX） | [XIG Fighter EX.png](https://ultra.fandom.com/wiki/File:XIG_Fighter_EX.png) | 375×200 RGB 40 色 / 65334 B | `385a479e44fb7ff0acb30c8dd81f50a18b5490238076d1a3da5f6ca632daeaa3` |
| 25 | `chester_assault` | 突击型切斯特 | 姬矢准/千树怜 | done | クロムチェスターγ（Chrom Chester γ）单机（T1 特有卡 abylock_missile 官方来源即 γ 机）；T1 取单机形态，T2 起才是合体 | [LL_img_399136_5.jpg（クロムチェスターγ 单机）](https://www.atpress.ne.jp/news/399136) | 375×200 RGB 40 色 / 59011 B | `2715ff85315854b8bca9f9e7aa68c22f1cc0c1eede0656e8b143315295a25b06` |
| 26 | `chester_combine` | 突击型切斯特·合体 | 姬矢准/千树怜 | done | ストライクチェスター（Strike Chester，α+β+γ 三机合体） | [LL_img_399136_7.jpg（ストライクチェスター）](https://www.atpress.ne.jp/news/399136) | 375×200 RGB 40 色 / 58949 B | `3711618ee21c8678a8e12afb4f45cbc88d53709a333cf4733585f55a16c72690` |
| 27 | `chester_mega_cannon` | 百万加农炮切斯特 | 姬矢准/千树怜 | done | メガキャノンチェスター（Mega Cannon Chester，α+β+γ 陆战炮形态） | [LL_img_399136_8.jpg（メガキャノンチェスター）](https://www.atpress.ne.jp/news/399136) | 375×200 RGB 40 色 / 66125 B | `e27dcf9bd4f5d4f96a3e374a4cd2559e7994e0d67ab44794200307dbcb350a9b` |
| 28 | `chester_hyper_strike` | 超高音速强击型切斯特 | 姬矢准/千树怜 | done | ハイパーストライクチェスター（Hyper Strike Chester，4 机全合体） | [LL_img_399136_2.jpg（ハイパーストライクチェスター）](https://www.atpress.ne.jp/news/399136) | 375×200 RGB 40 色 / 57385 B | `c911768af102b79989ae53e53584fc51be623df28c471c547d0569d0064b9f35` |
| 29 | `dash_bird3` | DASH飞鸟3号 | 东马快斗 | done | DASH Bird 3 · 飞行/喷气模式（data 默认机体；与专属卡 dash_broadside_missiles 同源同形态） | [kaito_cut_bird3_jet.png ← 1000070235_1.jpg（ジェットモード）](https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112349088000) | 375×200 RGB 40 色 / 49403 B | `c97e9b0eb54808ba2843e36e1d62743c0963b810ad631e43b881e92e05c7ae0c` |
| 30 | `dash_bird2` | DASH飞鸟2号 | 东马快斗 | done | DASH Bird 2 · 通常模式（data 名称无模式；取主形态 通常モード，非下方必杀模式/左侧待机） | [bandai_bird2.jpg → 1000070633_1.jpg（上：通常モード）](https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329578000) | 375×200 RGB 40 色 / 55595 B | `1cdb479b5452811841b34a7ae32a59ae7bfe66575fa54518328f381996762d03` |
| 31 | `dash_bird1` | DASH飞鸟1号 | 东马快斗 | done | DASH Bird 1 · 通常/默认模式（data 默认形态，非攻击/近战模式） | [kaito_cut_bird1_normal.png ← 1000070789_1.jpg（ノーマルモード）](https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329561000) | 375×200 RGB 40 色 / 56855 B | `e04b57ff0c7d172976b80eca0daa381d4f0cf5b6b20e2b3c0c31d2deaba2f649` |
| 32 | `dash_mothership` | DASH母舰 | 东马快斗 | done | DASH Mother · 通常（巡航）模式（data 默认形态，非爆击模式） | [kaito_cut_mother_normal.png ← 1000070632_1.jpg（通常モード）](https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329585000) | 375×200 RGB 40 色 / 53005 B | `c6b30d279a991e75b8c11aba16b89aae8153a458d809a6e518885ed838664553` |
| 33 | `gan_wing` | 雁-飞翼号 | 日比野未来 | done | ガンウィンガー（Gun Winger；雁-飞翼号） | [Gun Winger.png](https://ultra.fandom.com/wiki/File:Gun_Winger.png) | 375×200 RGB 40 色 / 45292 B | `8e9e56c045e629d6dc515e6c9d0773f66021ce7122d5976aea83584aa10f7763` |
| 34 | `gan_loader` | 雁-装载号 | 日比野未来 | done | ガンローダー（Gun Loader；雁-装载号） | [Gun Loader.png](https://ultra.fandom.com/wiki/File:Gun_Loader.png) | 375×200 RGB 40 色 / 58762 B | `4af318141553cb5514821a6c289cee1f5bb8950f3271f45f66600c5b9f20b598` |
| 35 | `gan_booster` | 雁-推进号 | 日比野未来 | done | ガンブースター（Gun Booster；雁-推进号） | [Gun Booster.png](https://ultra.fandom.com/wiki/File:Gun_Booster.png) | 375×200 RGB 40 色 / 53752 B | `860af1ccc35fb418f78b104750e2648874bd91dc3d99500cb1ecf09221565607` |
| 36 | `gan_strike_phoenix` | 雁-强袭凤凰号 | 日比野未来 | done | ガンフェニックストライカー（Gun Phoenix Striker；雁-强袭凤凰号，三机 DX 合体） | [Gun Phoenix Striker.png](https://ultra.fandom.com/wiki/File:Gun_Phoenix_Striker.png) | 375×200 RGB 40 色 / 56809 B | `3751fc4b412c24cfcd98ad39f8eebfa02f9ef9ae51fe654fc77707018ed9e0e8` |
| 37 | `sakomizu_cross` | 十字号 | 迫水真吾 | done | ガンクルセイダー（Gun Crusader；十字号，旧 GUYS 主力机，非 MX） | [Gun Crusader.png](https://ultra.fandom.com/wiki/File:Gun_Crusader.png) | 375×200 RGB 40 色 / 60713 B | `72064302a4db8e44a5e98f8c57d5a32fd66ba5ebd3ef97d622e14f844ccb882f` |
| 38 | `sakomizu_phoenix` | 凤凰号 | 迫水真吾 | done | ガンフェニックス（Gun Phoenix；凤凰号 = Winger + Loader 合体） | [Gun Phoenix.png](https://ultra.fandom.com/wiki/File:Gun_Phoenix.png) | 375×200 RGB 40 色 / 53761 B | `82737676375416afe6e99abce2b739a2ee99989192ed703e1dbca42b7e8d6a8e` |
| 39 | `sakomizu_hyper_vtol` | 超光速喷气威托 | 迫水真吾 | done | Space VTOL S217（超光速移动装置搭载机；Mebius 第42话迫水回忆中的 FTL-equipped VTOL S217） | [Space VTOL S217 HD 000.png](https://ultra.fandom.com/wiki/File:Space_VTOL_S217_HD_000.png) | 375×200 RGB 40 色 / 54510 B | `aa9a99d4b2b8032ec72b7a013e16c477f3d750c154aadd198693070033c25fa4` |
| 40 | `sakomizu_phoenix_nest` | 凤凰巢 | 迫水真吾 | done | フェニックスネスト（Phoenix Nest；凤凰巢，官方底座形态） | [Phoenix Nest.png](https://ultra.fandom.com/wiki/File:Phoenix_Nest.png) | 375×200 RGB 40 色 / 53938 B | `80bca654898702deca5fc1cd6c84dfc2917639d17d5985d0f37d58a6bc8523a7` |

## 2. 逐台来源 / 方法 / 自检

### 1. `mat_jiro` · 杰罗号（乡秀树）— done

- **最终文件**：`assets/art/mat_jiro.png` — 375×200 / RGB / 40 色 / 56617 bytes；sha256 `ed1678ac956f8ffcad888cfcd41f44e31ddd878e91310114cbe5395e227d2a72`
- **附带高清**：`assets/art_hd/mat_jiro.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `b1605171f4da55d5987968ba434076b2edef9d529e3a1ff07baf17da0c5bd6ab`
- **官方参考**：Fandom 收录官方透明渲染 — [MAT Gyro Full.png](https://ultra.fandom.com/wiki/File:MAT_Gyro_Full.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/e/ec/MAT_Gyro_Full.png；参考规格 379×259 RGBA
- **取用形态**：MAT Gyro（杰罗号）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：双大型涵道风扇 + 后部小风扇、白红蓝涂装、圆鼻座舱，与官方透明图一致；无重绘。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_mat_jiro.png`。

### 2. `mat_airo1` · 爱罗一号（乡秀树）— done

- **最终文件**：`assets/art/mat_airo1.png` — 375×200 / RGB / 40 色 / 45712 bytes；sha256 `7a4b4c6ea15b6b8cc43b90362ddeb468351ecf8befccdc0b4122abb08351399e`
- **附带高清**：`assets/art_hd/mat_airo1.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `8d33c98078f710246061e560960cd6ee38f4974d7beb49316bc8e6ec6860690f`
- **官方参考**：Fandom 收录官方透明渲染 — [MAT-ARROW1.png](https://ultra.fandom.com/wiki/File:MAT-ARROW1.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/f/f4/MAT-ARROW1.png；参考规格 907×516 RGBA
- **取用形态**：MAT Arrow 1（爱罗一号）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：红白箭形机身、上反尾翼、单发尾喷口，官方透明图轮廓与红条位置一致。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_mat_airo1.png`。

### 3. `mat_airo_space` · 宇宙爱罗号（乡秀树）— done

- **最终文件**：`assets/art/mat_airo_space.png` — 375×200 / RGB / 40 色 / 52027 bytes；sha256 `daf6f449e847083d18cd431ea10d17b46be068e829571b54eee3378647434898`
- **附带高清**：`assets/art_hd/mat_airo_space.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `2cfe00e80f7005699fd70c390411ace1c50ae9d699c23c246ebc190712e4873f`
- **官方参考**：Fandom 收录官方透明渲染 — [SPACE-ARROW.png](https://ultra.fandom.com/wiki/File:SPACE-ARROW.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/b/ba/SPACE-ARROW.png；参考规格 604×441 RGBA
- **取用形态**：Space Arrow（宇宙爱罗号）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=b + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：红白机身 + 机背双圆筒、前掠翼，官方 Space Arrow 透明图一致；未混用爱罗一号。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_mat_airo_space.png`。

### 4. `mat_airo2` · 爱罗二号（乡秀树）— done

- **最终文件**：`assets/art/mat_airo2.png` — 375×200 / RGB / 40 色 / 55520 bytes；sha256 `8435eb4cf9242cb4630c4c3138d61a10932778b94de809a526f2b61ed7b5b4f6`
- **附带高清**：`assets/art_hd/mat_airo2.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `c9b10e8467705aa84f7ea8202695f6ab2e18ba00a147b6430caeb4aff1793367`
- **官方参考**：Fandom 收录官方透明渲染 — [MAT-ARROW-2.png](https://ultra.fandom.com/wiki/File:MAT-ARROW-2.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/c/cb/MAT-ARROW-2.png；参考规格 780×541 RGBA
- **取用形态**：MAT Arrow 2（爱罗二号）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边；本批亦与 assets/ref/cardart-mat-tac-zat/MAT-ARROW-2.png 为同一图。 → 合成：空机库 bg=c + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：红白宽机身 + 中央矩形进气口，官方 MAT Arrow 2 透明图一致（水平翻转仅用于构图，无改涂装）。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_mat_airo2.png`。

### 5. `tac_fighter` · 防卫军战机（北斗星司&南夕子）— done

- **最终文件**：`assets/art/tac_fighter.png` — 375×200 / RGB / 40 色 / 45227 bytes；sha256 `f6aff1939e36f1f414c83c800c537a1bae542d40e83501c5bb27605944d0a40a`
- **附带高清**：`assets/art_hd/tac_fighter.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `ababb00734c566caef283e0de16e8d8adca12315822e56fbab827401c8227030`
- **官方参考**：Fandom 收录官方剧照 — [F-4.png](https://ultra.fandom.com/wiki/File:F-4.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/5/57/F-4.png；参考规格 1614×1200 RGB（四机编队）
- **取用形态**：地球防卫军 F-4 Phantom II 单机（取左上）
- **裁切/抠图/合成**：官方四机编队剧照裁剪左上单机 → 以天空蓝差(B−R<74)取机体 mask + 形态学开闭/填小洞/1px 收边 0.8px 羽化；未重绘。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：官方 F-4 编队剧照左上单机：双座/串列舱、白灰机身红条、深色垂尾、机腹副油箱保留；对蓝天空做了轻微去蓝偏色。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_tac_fighter.png`。

### 6. `tac_airo` · TAC爱罗号（北斗星司&南夕子）— done

- **最终文件**：`assets/art/tac_airo.png` — 375×200 / RGB / 40 色 / 48274 bytes；sha256 `22cb8090403ee38c49217c049b5edaebef38fe8fd4d8facf19dc0a780f2632bf`
- **附带高清**：`assets/art_hd/tac_airo.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `746d6968c3cd4435b7b00efcd7c13c0cdb2fafea002a76e355622ee3df116b16`
- **官方参考**：Fandom 收录官方透明渲染 — [TAC_Arrow.png](https://ultra.fandom.com/wiki/File:TAC_Arrow.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/3/3e/TAC_Arrow.png；参考规格 1440×930 RGBA
- **取用形态**：TAC Arrow（TAC爱罗号）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：红白双尾撑、双发动机舱、下弯长机鼻，TAC Arrow 官方图一致。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_tac_airo.png`。

### 7. `tac_space` · 宇宙号（北斗星司&南夕子）— done

- **最终文件**：`assets/art/tac_space.png` — 375×200 / RGB / 40 色 / 54365 bytes；sha256 `873e363248d3b98848a5cde1706c0b7a7c1857ccdb8efb28ef6518db88c114ef`
- **附带高清**：`assets/art_hd/tac_space.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `2292d9015be8cc89ba18087a871916ac2a36eb582b99cb95e25e3e15ce2c8595`
- **官方参考**：Fandom 收录官方透明渲染 — [TAC_Space.png](https://ultra.fandom.com/wiki/File:TAC_Space.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/d/d2/TAC_Space.png；参考规格 1428×860 RGBA
- **取用形态**：TAC Space（宇宙号）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=c + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：橙红/灰白、双发、长弯机鼻、宽三角翼，TAC Space 官方图一致。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_tac_space.png`。

### 8. `tac_eagle` · 鹰号（北斗星司&南夕子）— done

- **最终文件**：`assets/art/tac_eagle.png` — 375×200 / RGB / 40 色 / 51941 bytes；sha256 `1310c781405226c41ccee0cfadcf1fb96a0064cf5599f91dd0956d25dbcd838e`
- **附带高清**：`assets/art_hd/tac_eagle.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `aef0f5d62aed07570f2cfc6ff2693f413eda41d7ee25be6badd320bf1e6b337a`
- **官方参考**：Fandom 收录官方透明渲染 — [TAC_Falcon.png](https://ultra.fandom.com/wiki/File:TAC_Falcon.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/0/0a/TAC_Falcon.png；参考规格 816×1438 RGBA（官方俯视透明图）
- **取用形态**：TAC Falcon（鹰号）
- **裁切/抠图/合成**：RGBA 官方俯视图，整机逆时针旋转 90° 以适配 16:9 构图（与 mirai 批次同一旋转方向）；未改结构涂装。 → 合成：空机库 bg=b + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：浅蓝大飞机、X 形尾翼、宽翼、四喷口、双座舱，TAC Falcon 官方俯视图；整机逆 90° 旋转仅为构图。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_tac_eagle.png`。

### 9. `zat_andromeda` · 安德罗米达（东光太郎）— done

- **最终文件**：`assets/art/zat_andromeda.png` — 375×200 / RGB / 40 色 / 47408 bytes；sha256 `5970bfc56cd4cc423a030ac3c878c18ec318aae79bed2baccb5108f05c50b050`
- **附带高清**：`assets/art_hd/zat_andromeda.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `79f8c814c4c939f917cf6fc5ef4b2841ac29410312fe20ecf7b9a0bd42a5917a`
- **官方参考**：Fandom 收录官方 OP 剧照 — [Andromeda.png](https://ultra.fandom.com/wiki/File:Andromeda.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/e/e6/Andromeda.png；参考规格 1608×1208 RGB
- **取用形态**：Andromeda（安德罗米达）
- **裁切/抠图/合成**：官方 OP 剧照 16:9 裁切 (0,300)-(1608,1205) → 1500×800，整体提亮+冷蓝调；未抠图未重绘（船体透视与发射井保留）。 → 合成：官方剧照 16:9 裁切 → 1500×800 + 深蓝调色/暗角/顶部冷光 → 缩 375×200 + 调色 + 40 色量化。
- **剧照裁切坐标**：[0, 300, 1608, 1205]（源 [1608, 1208]）；官方 OP 剧照取下方红银船体区（16:9）；保留发射井结构与原始透视。
- **自检**：官方 OP 剧照的银白圆柱船体、红环/红色徽记、侧火箭引擎与原剧照一致；为场景基底不是抠图（已披露）。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为官方剧照场景的深蓝调色版。参考-成品对比见 `compare_zat_andromeda.png`。

### 10. `zat_tsubame` · 燕子号（东光太郎）— done

- **最终文件**：`assets/art/zat_tsubame.png` — 375×200 / RGB / 40 色 / 46775 bytes；sha256 `abad9a434f9916d71b7460b83a87f5b46cc2403c0fa1077e405da0bb71fffe8b`
- **附带高清**：`assets/art_hd/zat_tsubame.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `63c0e3d3e32e2e7c96ff28917cd94cd2a0995d474fe688a579ed10e2b344fbe5`
- **官方参考**：Fandom 收录官方剧照 — [Super_Swallow.png](https://ultra.fandom.com/wiki/File:Super_Swallow.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/5/57/Super_Swallow.png；参考规格 1610×1208 RGB
- **取用形态**：Super Swallow（燕子号）官方机库特写剧照（交叉核对：Sky_Whale_OP_1.png 官方 OP 俯视画面）
- **裁切/抠图/合成**：官方剧照 16:9 裁切 (0,150)-(1610,1055) → 1500×800，冷蓝压色 + 暗角；未抠图未重绘。机首/座舱/前翼与官方造型一致。 → 合成：官方剧照 16:9 裁切 → 1500×800 + 深蓝调色/暗角/顶部冷光 → 缩 375×200 + 调色 + 40 色量化。
- **剧照裁切坐标**：[0, 150, 1610, 1055]（源 [1610, 1208]）；官方 Super Swallow 机库特写剧照 16:9 裁切 (0,150)-(1610,1055)；保留红色机首/座舱/前翼与官方机库环境（同源第二参考 Sky_Whale_OP_1.png 为交叉核对）。
- **自检**：官方 Super Swallow 机库特写的红色机首、银蓝座舱盖、红色翼条/前翼保留；为官方剧照基底（未抠图），另以 Sky_Whale_OP_1.png 官方 OP 俯视画面交叉核对。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为官方剧照场景的深蓝调色版。参考-成品对比见 `compare_zat_tsubame.png`。

### 11. `zat_condor` · 神鹰号（东光太郎）— done

- **最终文件**：`assets/art/zat_condor.png` — 375×200 / RGB / 40 色 / 53862 bytes；sha256 `22bc854130f0cda59016d70e3dfbc0373912ab6b70aecde4fe08c5860aa21dc2`
- **附带高清**：`assets/art_hd/zat_condor.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `85b232a2f2ff7cfebd0ac5a88b3ae05cd8e5e263a22e12acf271daf76f55d75c`
- **官方参考**：Fandom 收录官方透明渲染 — [Condor_1.png](https://ultra.fandom.com/wiki/File:Condor_1.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/d/dc/Condor_1.png；参考规格 1548×1179 RGBA
- **取用形态**：Condor 1（神鹰号）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：红/蓝双环形主翼、细长黄头机鼻、红色机身，Condor 1 官方透明图一致。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_zat_condor.png`。

### 12. `zat_whale` · 天鲸号（东光太郎）— done

- **最终文件**：`assets/art/zat_whale.png` — 375×200 / RGB / 40 色 / 55971 bytes；sha256 `71a5f65e65bccabdb36db931845f85c01c3a501b3668f500ba4ca4ad0ad279b1`
- **附带高清**：`assets/art_hd/zat_whale.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `e3d80582df6dbdff52a48ba52eb115eb9f9625965d8bd7583fe0a443dcfc07eb`
- **官方参考**：Fandom 收录官方透明渲染 — [Sky_Whale_HD_0001.png](https://ultra.fandom.com/wiki/File:Sky_Whale_HD_0001.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/b/b7/Sky_Whale_HD_0001.png；参考规格 1200×996 RGBA
- **取用形态**：Sky Whale（天鲸号）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=b + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：浅蓝鸟形机身、红条、机首长炮、四组翼尖引擎/尾翼，Sky Whale 官方透明图一致。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_zat_whale.png`。

### 13. `mac_f106` · F-106战斗机（凤源）— done

- **最终文件**：`assets/art/mac_f106.png` — 375×200 / RGB / 40 色 / 17413 bytes；sha256 `e4f7a3e35fd38bdf0f1378778b0aef638327a7d01e2ff7917fe603b90bb996a9`
- **附带高清**：`assets/art_hd/mac_f106.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `11f6ddf126a874d35f197f1acf03c780712b6252360de485450000a745d26c37`
- **官方参考**：用户提供并确认的官方机型参考 — user_f106_reference.png（card_art_samples/mac-xig 证据副本）；参考规格 378×284 RGB（三架红色 F-106 编队）
- **取用形态**：F-106 战斗机（三机编队原图）
- **裁切/抠图/合成**：证据副本（sha256 16c675091d161693b41d1db7515e42a75c838331664a21c206ff783bcddcae6e）裁 y=42..243 → 等比放大到 1500×800 + 深蓝调色/暗角。未 AI 超分；低清风险已披露。 → 合成：官方剧照 16:9 裁切 → 1500×800 + 深蓝调色/暗角/顶部冷光 → 缩 375×200 + 调色 + 40 色量化。
- **剧照裁切坐标**：[0, 42, 378, 243]（源 [378, 284]）；用户本人提供并确认『这个就是 f106』的 378×284 参考（sha256 16c67509…）；原图三机编队，裁 y=42..243 → 375×200 等比。原图低清已如实披露。
- **自检**：用户确认的三架红色 F-106 编队原图全保留（低清原样，未超分、未重画）；压成深蓝暮色调。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为官方剧照场景的深蓝调色版。参考-成品对比见 `compare_mac_f106.png`。

### 14. `mac_3` · 麦基三号（凤源）— done

- **最终文件**：`assets/art/mac_3.png` — 375×200 / RGB / 40 色 / 49229 bytes；sha256 `859749ebe30ae36cb8cc5707e5d311df43930563cdd6fdbdf6c6f457acb83917`
- **附带高清**：`assets/art_hd/mac_3.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `5d9de045daafc6d91f7d5e2f87512cc97efd8d53e5b6b455b7e591cf95b33840`
- **官方参考**：Fandom 收录官方透明渲染 — [Maccy 3.png](https://ultra.fandom.com/wiki/File:Maccy_3.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/b/bc/Maccy_3.png；参考规格 216×394 RGBA
- **取用形态**：Maccy 3（麦基三号）
- **裁切/抠图/合成**：RGBA 官方透明渲染，整机顺时针旋转 90° 适配横构图；原始分辨率仅 216×394（放大后略软，已披露）。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：红球机首 + 银灰机身 + 红翼的官方透明渲染；整机顺时针旋转 90° 适配横构图；分辨率有限（源 216×394）已披露。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_mac_3.png`。

### 15. `mac_2` · 麦基二号（凤源）— done

- **最终文件**：`assets/art/mac_2.png` — 375×200 / RGB / 40 色 / 53455 bytes；sha256 `ef27ba6172bf3c7cdb17bfbe3fe3bd57aa67e3991e9f95f6a5a0396adae5ace7`
- **附带高清**：`assets/art_hd/mac_2.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `1773c4bcfd574098712540af109f553840bdb24d6c02abe6142ed4f138804307`
- **官方参考**：Fandom 收录官方透明渲染 — [Maccy 2.png](https://ultra.fandom.com/wiki/File:Maccy_2.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/5/5a/Maccy_2.png；参考规格 553×352 RGBA
- **取用形态**：Maccy 2 合体形态（data 名称『麦基二号』主形态；非分离 α/β）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边；未用分离形态。 → 合成：空机库 bg=b + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：红色双圆盘翼 + 中央机身 + 尾部喷口的合体形态官方透明图；非分离 α/β。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_mac_2.png`。

### 16. `mac_1` · 麦基一号（凤源）— done

- **最终文件**：`assets/art/mac_1.png` — 375×200 / RGB / 40 色 / 53827 bytes；sha256 `c2236020e67920f6012ad4952d8b3e095ba8a2511f1a6dfac56deac1103c10bf`
- **附带高清**：`assets/art_hd/mac_1.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `d41ec6f579d3c7e1972bc66b3a3b5295ff6ac4a00cf75057bfc444544ca05eb8`
- **官方参考**：Fandom 收录官方透明渲染 — [Maccy 1.png](https://ultra.fandom.com/wiki/File:Maccy_1.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/c/cd/Maccy_1.png；参考规格 2185×1465 RGBA
- **取用形态**：Maccy 1（麦基一号）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=c + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：蓝红船体、MAC 字样、双翼/尾翼与舰桥，Maccy 1 官方透明图一致。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_mac_1.png`。

### 17. `ugm_space7` · 太空七号（矢的猛）— done

- **最终文件**：`assets/art/ugm_space7.png` — 375×200 / RGB / 40 色 / 25687 bytes；sha256 `3a439909e88f6f519bead6d172b03f134df9e0e6ed93285abab1fca70ddac96e`
- **附带高清**：`assets/art_hd/ugm_space7.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `f419626640bd57147c56c60bb3c02fae374d660a645fa90b6c6d2b1ae7e33099`
- **官方参考**：Fandom 收录官方剧照 — [Space 7.png](https://ultra.fandom.com/wiki/File:Space_7.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/e/e1/Space_7.png；参考规格 2306×1138 RGB
- **取用形态**：スペース7号 / Space 7（太空七号）
- **裁切/抠图/合成**：官方第23话剧照 16:9 裁切 (86,0)-(2220,1138) → 1500×800 + 深蓝调色/暗角；保留完整舰体。 → 合成：官方剧照 16:9 裁切 → 1500×800 + 深蓝调色/暗角/顶部冷光 → 缩 375×200 + 调色 + 40 色量化。
- **剧照裁切坐标**：[86, 0, 2220, 1138]（源 [2306, 1138]）；官方第23话剧照的 Space 7 整舰；16:9 裁切（裁掉两侧少量留白）。
- **自检**：官方剧照 Space 7 整舰（双圆鼓舱、格栅船体、两侧细长桨）一致；场景基底（未抠图）。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为官方剧照场景的深蓝调色版。参考-成品对比见 `compare_ugm_space7.png`。

### 18. `ugm_sky` · 空中战车（矢的猛）— done

- **最终文件**：`assets/art/ugm_sky.png` — 375×200 / RGB / 40 色 / 49497 bytes；sha256 `b90421991db3a368e984d02b66d4b57d11fce6d4ad700b0974f78e5320ca57ac`
- **附带高清**：`assets/art_hd/ugm_sky.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `5aa1794387fa33c3208a99c147d73aee00404c28d0b1278fc2cbbdf3bc3188b7`
- **官方参考**：Fujimi 官方商品图（经 HLJ 官方 CDN） — [fuj09226_0.jpg](https://fujimimokei.com/item/items/4968728092263/)；原图直链 https://www.hlj.com/productimages/fuj/fuj09226_0.jpg；参考规格 2093×991 RGB
- **取用形态**：スカイハイヤー / Sky Higher（空中战车）1/350 Fujimi 官方商品图（飞行形态）
- **裁切/抠图/合成**：白底差分+GrabCut 精修（最大连通域、填小洞、1px 收边、0.8px 羽化）；右下 © 角标区域置为背景不进入抠图。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Fujimi 官方图的灰机身、黑/黄机首、红条、蓝绿座舱、双垂尾、翼下导弹保留；© 角标已排除。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_ugm_sky.png`。

### 19. `ugm_silver_eagle` · 银色雄鹰（矢的猛）— done

- **最终文件**：`assets/art/ugm_silver_eagle.png` — 375×200 / RGB / 40 色 / 58000 bytes；sha256 `2fef665ac8faf414585012e53f1745cccd2cf454cd3b32c894efefaab2a56491`
- **附带高清**：`assets/art_hd/ugm_silver_eagle.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `a578cd54416c7e435288797b185837cc7850e76339cab41d073657a56378b569`
- **官方参考**：HMA 官方商品图（经 HLJ 官方 CDN） — [hma83243_0.jpg](https://www.hlj.com/ultraman-80-ugm-main-fighter-silver-gull-plastic-model-kit-hma83243)；原图直链 https://www.hlj.com/productimages/hma/hma83243_0.jpg；参考规格 1924×1406 RGB
- **取用形态**：シルバーガル合体形态（Silver Gull；项目名 银色雄鹰）— data 默认合体形态
- **裁切/抠图/合成**：裁 y<1215 避开底部日文注记/©；白底差分+GrabCut（最大连通域、填小洞、1px 收边、0.8px 羽化）。官方注记『開発中の3Dモデル』已按官方图呈现、未改色。 → 合成：空机库 bg=b + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：HMA 官方合体形态：白色大三角翼、深蓝饰带、UGM 字样、红色旋翼荚舱、机首大型炮口保留；底部注记/© 已排除。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_ugm_silver_eagle.png`。

### 20. `ugm_mothership` · 宇宙妈咪号（矢的猛）— done

- **最终文件**：`assets/art/ugm_mothership.png` — 375×200 / RGB / 40 色 / 31465 bytes；sha256 `25122247b53aa4a8e8d0f1d89b080d73f4f856881d0b370fdbcd7c01aad16794`
- **附带高清**：`assets/art_hd/ugm_mothership.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `aaec069d1953a0e94929557d0a124a03b4ec9237fcf49172e451bf965c73087a`
- **官方参考**：Fandom 收录官方剧照 — [Space Mammy Miscellaneous 01.png](https://ultra.fandom.com/wiki/File:Space_Mammy_Miscellaneous_01.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/7/7f/Space_Mammy_Miscellaneous_01.png；参考规格 952×546 RGB
- **取用形态**：スペースマミー / Space Mammy（宇宙妈咪号）
- **裁切/抠图/合成**：官方剧照 16:9 裁切 (0,5)-(952,540) → 1500×800 + 深蓝压色/暗角；原图无文字无水印，保留海天场景。 → 合成：官方剧照 16:9 裁切 → 1500×800 + 深蓝调色/暗角/顶部冷光 → 缩 375×200 + 调色 + 40 色量化。
- **剧照裁切坐标**：[0, 5, 952, 540]（源 [952, 546]）；官方剧照（无版权字的 Miscellaneous 01）16:9 裁切；保留原海天场景，压成深蓝冷调。
- **自检**：官方剧照 Space Mammy 的舰桥/天线/侧翼/长机鼻/黄色舷窗一致；场景基底（未抠图，原图无字）。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为官方剧照场景的深蓝调色版。参考-成品对比见 `compare_ugm_mothership.png`。

### 21. `xig_swordfish` · 箭鱼7500（高山我梦&藤宫博也）— done

- **最终文件**：`assets/art/xig_swordfish.png` — 375×200 / RGB / 40 色 / 49247 bytes；sha256 `a6c1a7d47b00f2e8da79004d8dbfb885cb5ebffea2b10e2f0fcf0306500ab1cd`
- **附带高清**：`assets/art_hd/xig_swordfish.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `6b356d2e9b50139a603354b5280812da6610ba37b912f5c5a71466fe942d7466`
- **官方参考**：Fandom 收录官方透明图 — [Siren 7500.png](https://ultra.fandom.com/wiki/File:Siren_7500.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/1/1e/Siren_7500.png；参考规格 2514×1807 RGBA
- **取用形态**：セイレーン7500 / Siren 7500（箭鱼7500）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。比旧卡用的 omochagura 商品实拍更清晰；官方形象一致。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Fandom 官方透明图：灰黄艇身、上方竖鳍/黄色推进器、两侧舱体与尾部圆筒，与 CV-11 官方形象一致。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_xig_swordfish.png`。

### 22. `xig_phoenix` · 凤凰喷气机（高山我梦&藤宫博也）— done

- **最终文件**：`assets/art/xig_phoenix.png` — 375×200 / RGB / 40 色 / 23686 bytes；sha256 `dd9ca5fff0e5142a56f8cae4cc8470e3d8a3d67ab2f7eb407e472d2dd872a6dc`
- **附带高清**：`assets/art_hd/xig_phoenix.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `d4f71c99866d8a9479f3c8a44efffa2b9932c56a4e4c33bb6f17dabc680ee1ad`
- **官方参考**：官方特摄剧画面（第36话正片一帧；官方作品画面，YouTube 用户上传的 1080p BDrip） — [ウルトラマンガイア 第36話「再会の空」15:54.05 フェニックス（藤宮専用機）](https://www.youtube.com/watch?v=VHJRZxQcvJU)；参考规格 1440×1080 RGB 视频帧（16:9 裁切区 1440×810）；原帧 sha256 3f7b24bca7bcde173d0e6daa4691f321460410144032473e1d3053b835ab3db9
- **取用形态**：藤宮専用機「フェニックス」（Phoenix；白色自製カスタムジェット、自爆装置搭載）。盖亚第36话；非 XIG 制式机。画面为自机后下方视角：细长机身、平直长主翼 + 翼尖荚舱、双发尾喷、T 尾。
- **裁切/抠图/合成**：官方正片帧（BDrip 1080p，YouTube 视频 id VHJRZxQcvJU，1080p 格式）用 OpenCV 按时间 954.05s 取帧 → 16:9 裁切 (0,270)-(1440,1080)（1440×810）→ Lanczos 放大到 1500×800 母版；不抠图、不换背景（保留官方虫洞漩涡），不做 AI 超分/重绘；仅亮度/饱和/对比微调后量化 40 色（加权 k-means 调色板保留橙色发动机尾焰）。 → 合成：官方剧照 16:9 裁切 → 1500×800 + 深蓝调色/暗角/顶部冷光 → 缩 375×200 + 调色 + 40 色量化。
- **剧照裁切坐标**：[0, 270, 1440, 1080]（源 [1440, 1080]）；第36话 15:54.05 官方帧：虫洞中的藤宫专用机「フェニックス」全机（自机后下方视角）；16:9 裁切 (0,270)-(1440,1080)，保留官方虫洞背景，未抠图、未合成虚构图。
- **自检**：官方第36话正片 15:54.05 帧（1440×1080 视频取帧）：虫洞中自机后下方视角的藤宫专用机「フェニックス」全机——细长机身、平直长主翼 + 两翼尖荚舱、双发橙色尾焰、T 尾，全机完整未裁掉；保留官方虫洞漩涡背景；未抠图、未重绘；在蓝紫光下机体呈暗蓝灰（设定称『白いカスタムジェット』）。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为官方正片虫洞场景的深蓝调色版（未换机库）。参考-成品对比见 `compare_xig_phoenix.png`。

### 23. `xig_adventure` · 冒险号（高山我梦&藤宫博也）— done

- **最终文件**：`assets/art/xig_adventure.png` — 375×200 / RGB / 40 色 / 57676 bytes；sha256 `73d5023a3d562687f8786df72b03a0bf9bef5557fb5b5ae6af3a7e5ad0928b20`
- **附带高清**：`assets/art_hd/xig_adventure.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `5e8b02f22b505f414b000764d19337f1fd924f3e1e068b7356754c8ca08abc3c`
- **官方参考**：Bandai ポピニカ 官方商品实拍（omochagura 收藏资料站） — [gaia0141.jpg](http://omochagura.sakura.ne.jp/bandai/gaia/gaia6.html)；原图直链 http://omochagura.sakura.ne.jp/bandai/gaia/gaia0141.jpg；参考规格 900×634 RGB
- **取用形态**：XIG Adventure（シグアドベンチャー）battle mode（CV-10）
- **裁切/抠图/合成**：GrabCut(55,30)-(875,615) 抠图 → 最大连通域、仅填小洞(<1200px)、1px 收边 0.8px 羽化。官方商品实拍（非官网渲染，同前批口径）。 → 合成：空机库 bg=b + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：官方 CV-10 玩具实拍 battle mode：绿色双钳、银色躯干、底部起落架；白底与阴影已抠除；无重绘。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_xig_adventure.png`。

### 24. `xig_fighter_ex` · 希格战斗机EX（高山我梦&藤宫博也）— done

- **最终文件**：`assets/art/xig_fighter_ex.png` — 375×200 / RGB / 40 色 / 65334 bytes；sha256 `385a479e44fb7ff0acb30c8dd81f50a18b5490238076d1a3da5f6ca632daeaa3`
- **附带高清**：`assets/art_hd/xig_fighter_ex.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `11c40058afb6ded53464a091bf7e51ddc884b109899db2ad26f26f8250b1b1be`
- **官方参考**：Fandom 收录官方透明商品图 — [XIG Fighter EX.png](https://ultra.fandom.com/wiki/File:XIG_Fighter_EX.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/a/a7/XIG_Fighter_EX.png；参考规格 2091×1239 RGBA
- **取用形态**：XIG Fighter EX（希格战斗机EX）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。与 atpress 新闻稿商品图造型一致但更清晰；右下 © 字已不在透明图内。 → 合成：空机库 bg=c + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：官方透明图：深灰/黑机体、银机首、红白翼尖、黄色小标，与 atpress 新闻稿商品图一致；© 未入图。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_xig_fighter_ex.png`。

### 25. `chester_assault` · 突击型切斯特（姬矢准/千树怜）— done

- **最终文件**：`assets/art/chester_assault.png` — 375×200 / RGB / 40 色 / 59011 bytes；sha256 `2715ff85315854b8bca9f9e7aa68c22f1cc0c1eede0656e8b143315295a25b06`
- **附带高清**：`assets/art_hd/chester_assault.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `4353cfe41a8e13d0d45468b6522a70bf5e3ec9da94e6fd80671ebf70f6d61530`
- **官方参考**：Bandai 2024 Ultraid Chronicle 官方新闻稿商品图（@Press） — [LL_img_399136_5.jpg（クロムチェスターγ 单机）](https://www.atpress.ne.jp/news/399136)；原图直链 https://www.atpress.ne.jp/releases/399136/LL_img_399136_5.jpg；参考规格 828×828 RGB
- **取用形态**：クロムチェスターγ（Chrom Chester γ）单机（T1 特有卡 abylock_missile 官方来源即 γ 机）；T1 取单机形态，T2 起才是合体
- **裁切/抠图/合成**：沿用 chester-card-art.py 的 atpress 抠图口径：行边缘中值背景 → 颜色差>18 → 主连通域 → 填洞 → 1px 收边/0.7px 羽化；mask 排除底部 © 円谷プロ 区域。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Bandai 2024 官方商品图 クロムチェスターγ：蓝/白/黄双体单机，底部 © 已排除；与官方图注 atpress_11 的 γ 对应。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_chester_assault.png`。

### 26. `chester_combine` · 突击型切斯特·合体（姬矢准/千树怜）— done

- **最终文件**：`assets/art/chester_combine.png` — 375×200 / RGB / 40 色 / 58949 bytes；sha256 `3711618ee21c8678a8e12afb4f45cbc88d53709a333cf4733585f55a16c72690`
- **附带高清**：`assets/art_hd/chester_combine.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `6fc28ac313d7cc9863d7d5ff312218e6edfe9aea6352d5cf651e3b0e6a7fd3ec`
- **官方参考**：Bandai 2024 Ultraid Chronicle 官方新闻稿商品图（@Press） — [LL_img_399136_7.jpg（ストライクチェスター）](https://www.atpress.ne.jp/news/399136)；原图直链 https://www.atpress.ne.jp/releases/399136/LL_img_399136_7.jpg；参考规格 828×828 RGB
- **取用形态**：ストライクチェスター（Strike Chester，α+β+γ 三机合体）
- **裁切/抠图/合成**：同上 atpress 抠图；画面为三机合体形态（data 名称带『合体』）。 → 合成：空机库 bg=b + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Bandai 2024 官方商品图 ストライクチェスター：蓝白橙三机合体、机首炮、双旋盘引擎，与官方图注一致。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_chester_combine.png`。

### 27. `chester_mega_cannon` · 百万加农炮切斯特（姬矢准/千树怜）— done

- **最终文件**：`assets/art/chester_mega_cannon.png` — 375×200 / RGB / 40 色 / 66125 bytes；sha256 `e27dcf9bd4f5d4f96a3e374a4cd2559e7994e0d67ab44794200307dbcb350a9b`
- **附带高清**：`assets/art_hd/chester_mega_cannon.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `7ae9415f9b152ebec1fb317cd8dd4b4e13f8a098856e4dc35c6463a670d77c90`
- **官方参考**：Bandai 2024 Ultraid Chronicle 官方新闻稿商品图（@Press） — [LL_img_399136_8.jpg（メガキャノンチェスター）](https://www.atpress.ne.jp/news/399136)；原图直链 https://www.atpress.ne.jp/releases/399136/LL_img_399136_8.jpg；参考规格 827×827 RGB
- **取用形态**：メガキャノンチェスター（Mega Cannon Chester，α+β+γ 陆战炮形态）
- **裁切/抠图/合成**：同上 atpress 抠图。 → 合成：空机库 bg=c + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Bandai 2024 官方商品图 メガキャノンチェスター：双联加农炮 + 履带炮架 + 蓝白机体，与官方图注一致。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_chester_mega_cannon.png`。

### 28. `chester_hyper_strike` · 超高音速强击型切斯特（姬矢准/千树怜）— done

- **最终文件**：`assets/art/chester_hyper_strike.png` — 375×200 / RGB / 40 色 / 57385 bytes；sha256 `c911768af102b79989ae53e53584fc51be623df28c471c547d0569d0064b9f35`
- **附带高清**：`assets/art_hd/chester_hyper_strike.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `d8319fca261dc75497346b4ad16800272c67444b982ffb22995ce7fc649c861e`
- **官方参考**：Bandai 2024 Ultraid Chronicle 官方新闻稿商品图（@Press） — [LL_img_399136_2.jpg（ハイパーストライクチェスター）](https://www.atpress.ne.jp/news/399136)；原图直链 https://www.atpress.ne.jp/releases/399136/LL_img_399136_2.jpg；参考规格 827×827 RGB
- **取用形态**：ハイパーストライクチェスター（Hyper Strike Chester，4 机全合体）
- **裁切/抠图/合成**：同上 atpress 抠图。 → 合成：空机库 bg=b + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Bandai 2024 官方商品图 ハイパーストライクチェスター：4 机全合体、白/蓝/灰炮管与尾部结构，与官方图注一致。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_chester_hyper_strike.png`。

### 29. `dash_bird3` · DASH飞鸟3号（东马快斗）— done

- **最终文件**：`assets/art/dash_bird3.png` — 375×200 / RGB / 40 色 / 49403 bytes；sha256 `c97e9b0eb54808ba2843e36e1d62743c0963b810ad631e43b881e92e05c7ae0c`
- **附带高清**：`assets/art_hd/dash_bird3.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `05d204d66cf54256c0e8dafab0171d83b493df566599b388fcf793776b8b1eaa`
- **官方参考**：Bandai 2005 ダッシュマシンシリーズ 官方商品图（kaito 批次既有官方抠图缓存） — [kaito_cut_bird3_jet.png ← 1000070235_1.jpg（ジェットモード）](https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112349088000)；原图直链 https://bandai-a.akamaihd.net/bc/img/model/b/1000070235_1.jpg；参考规格 291×189 RGBA（raw 抠图）
- **取用形态**：DASH Bird 3 · 飞行/喷气模式（data 默认机体；与专属卡 dash_broadside_missiles 同源同形态）
- **裁切/抠图/合成**：复用 assets/raw/kaito_cut_bird3_jet.png（来自 Bandai 商品图逐模式抠图）；未重做/未重绘。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Bandai 商品官方抠图（kaito 批次）：黄白机身、蓝舱盖、3 号标识，取喷气模式。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_dash_bird3.png`。

### 30. `dash_bird2` · DASH飞鸟2号（东马快斗）— done

- **最终文件**：`assets/art/dash_bird2.png` — 375×200 / RGB / 40 色 / 55595 bytes；sha256 `1cdb479b5452811841b34a7ae32a59ae7bfe66575fa54518328f381996762d03`
- **附带高清**：`assets/art_hd/dash_bird2.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `a4928f6c8209c5a09b033d44b5178bb8ef335163d2eacb07e10884e4214142d4`
- **官方参考**：Bandai 2005 ダッシュマシンシリーズ 官方商品图 — [bandai_bird2.jpg → 1000070633_1.jpg（上：通常モード）](https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329578000)；原图直链 https://bandai-a.akamaihd.net/bc/img/model/b/1000070633_1.jpg；参考规格 560×560 RGB；取上方 通常モード 单机
- **取用形态**：DASH Bird 2 · 通常模式（data 名称无模式；取主形态 通常モード，非下方必杀模式/左侧待机）
- **裁切/抠图/合成**：本批新抠：裁 (200,12)-(558,202) 的上方『通常モード』单机 → GrabCut → 最大连通域 → 填洞 → 1px 收边/0.8px 羽化。 → 合成：空机库 bg=b + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Bandai 商品图上方『通常モード』：蓝白黄机身、双前掠翼、DASH 徽；未用必杀模式或待机小图。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_dash_bird2.png`。

### 31. `dash_bird1` · DASH飞鸟1号（东马快斗）— done

- **最终文件**：`assets/art/dash_bird1.png` — 375×200 / RGB / 40 色 / 56855 bytes；sha256 `e04b57ff0c7d172976b80eca0daa381d4f0cf5b6b20e2b3c0c31d2deaba2f649`
- **附带高清**：`assets/art_hd/dash_bird1.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `77ea6051e6bfb40cced9b0d740a6775ed97f278f3d88367cfa778f98559acdf5`
- **官方参考**：Bandai 2005 ダッシュマシンシリーズ 官方商品图（kaito 批次既有抠图缓存） — [kaito_cut_bird1_normal.png ← 1000070789_1.jpg（ノーマルモード）](https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329561000)；原图直链 https://bandai-a.akamaihd.net/bc/img/model/b/1000070789_1.jpg；参考规格 380×216 RGBA（raw 抠图）
- **取用形态**：DASH Bird 1 · 通常/默认模式（data 默认形态，非攻击/近战模式）
- **裁切/抠图/合成**：复用 assets/raw/kaito_cut_bird1_normal.png；未重绘。 → 合成：空机库 bg=c + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Bandai 商品官方抠图：红白黄 1 号机、前掠翼、DASH 盾徽，取默认通常模式。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_dash_bird1.png`。

### 32. `dash_mothership` · DASH母舰（东马快斗）— done

- **最终文件**：`assets/art/dash_mothership.png` — 375×200 / RGB / 40 色 / 53005 bytes；sha256 `c6b30d279a991e75b8c11aba16b89aae8153a458d809a6e518885ed838664553`
- **附带高清**：`assets/art_hd/dash_mothership.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `4b831815741a0e81e6e1903a28d14236829a10e959f24d825d0b6b83522c7954`
- **官方参考**：Bandai 2005 ダッシュマシンシリーズ 官方商品图（kaito 批次既有抠图缓存） — [kaito_cut_mother_normal.png ← 1000070632_1.jpg（通常モード）](https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112329585000)；原图直链 https://bandai-a.akamaihd.net/bc/img/model/b/1000070632_1.jpg；参考规格 348×279 RGBA（raw 抠图）
- **取用形态**：DASH Mother · 通常（巡航）模式（data 默认形态，非爆击模式）
- **裁切/抠图/合成**：复用 assets/raw/kaito_cut_mother_normal.png；未重绘。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Bandai 商品官方抠图：红白母舰、DASH 字样与舷侧结构，取通常模式（非爆击）。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_dash_mothership.png`。

### 33. `gan_wing` · 雁-飞翼号（日比野未来）— done

- **最终文件**：`assets/art/gan_wing.png` — 375×200 / RGB / 40 色 / 45292 bytes；sha256 `8e9e56c045e629d6dc515e6c9d0773f66021ce7122d5976aea83584aa10f7763`
- **附带高清**：`assets/art_hd/gan_wing.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `8ba44d7b3054e5d2ef806483c0eedd41aedb4e2ecd0d6e2e5ad389ad8da875bc`
- **官方参考**：Fandom 收录官方透明图（Bandai ガイズマシンシリーズ商品图） — [Gun Winger.png](https://ultra.fandom.com/wiki/File:Gun_Winger.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/5/59/Gun_Winger.png；参考规格 3426×1283 RGBA
- **取用形态**：ガンウィンガー（Gun Winger；雁-飞翼号）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。同前批 mirai 卡的 Bandai 商品图一致，但分辨率更高。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Gun Winger 官方透明图：白红黄涂装、G-WGR 编号、机首炮与翼尖结构完整。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_gan_wing.png`。

### 34. `gan_loader` · 雁-装载号（日比野未来）— done

- **最终文件**：`assets/art/gan_loader.png` — 375×200 / RGB / 40 色 / 58762 bytes；sha256 `4af318141553cb5514821a6c289cee1f5bb8950f3271f45f66600c5b9f20b598`
- **附带高清**：`assets/art_hd/gan_loader.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `5c86e74fb82ff778704494884f015efa3a5a95e896bd44a49d132272ecd6093e`
- **官方参考**：Fandom 收录官方透明图（Bandai 商品图） — [Gun Loader.png](https://ultra.fandom.com/wiki/File:Gun_Loader.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/d/d1/Gun_Loader.png；参考规格 2817×1977 RGBA
- **取用形态**：ガンローダー（Gun Loader；雁-装载号）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=b + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Gun Loader 官方透明图：黑/白/黄/红加载机、G-LRD 编号、大型后体与尾部双联炮保留。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_gan_loader.png`。

### 35. `gan_booster` · 雁-推进号（日比野未来）— done

- **最终文件**：`assets/art/gan_booster.png` — 375×200 / RGB / 40 色 / 53752 bytes；sha256 `860af1ccc35fb418f78b104750e2648874bd91dc3d99500cb1ecf09221565607`
- **附带高清**：`assets/art_hd/gan_booster.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `89c357f6c23653e5945535c9da9c6cdc687fc8f20184c0ad14a5469f860facea`
- **官方参考**：Fandom 收录官方透明图（Bandai 商品图） — [Gun Booster.png](https://ultra.fandom.com/wiki/File:Gun_Booster.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/c/cc/Gun_Booster.png；参考规格 2350×1918 RGBA
- **取用形态**：ガンブースター（Gun Booster；雁-推进号）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=c + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Gun Booster 官方透明图：红黄推进机、G-BST 编号、六炮门与推进器结构保留。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_gan_booster.png`。

### 36. `gan_strike_phoenix` · 雁-强袭凤凰号（日比野未来）— done

- **最终文件**：`assets/art/gan_strike_phoenix.png` — 375×200 / RGB / 40 色 / 56809 bytes；sha256 `3751fc4b412c24cfcd98ad39f8eebfa02f9ef9ae51fe654fc77707018ed9e0e8`
- **附带高清**：`assets/art_hd/gan_strike_phoenix.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `f50737b0572bbaa55bb802e2d570475e9c7a98c1fa1e5d8d2ac58bf36e1bfb00`
- **官方参考**：Fandom 收录官方透明图（Bandai DX 商品图） — [Gun Phoenix Striker.png](https://ultra.fandom.com/wiki/File:Gun_Phoenix_Striker.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/c/ca/Gun_Phoenix_Striker.png；参考规格 4160×2704 RGBA
- **取用形态**：ガンフェニックストライカー（Gun Phoenix Striker；雁-强袭凤凰号，三机 DX 合体）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=b + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Gun Phoenix Striker 官方 DX 合体透明图：白红黄火焰涂装、三机合体特征完整。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_gan_strike_phoenix.png`。

### 37. `sakomizu_cross` · 十字号（迫水真吾）— done

- **最终文件**：`assets/art/sakomizu_cross.png` — 375×200 / RGB / 40 色 / 60713 bytes；sha256 `72064302a4db8e44a5e98f8c57d5a32fd66ba5ebd3ef97d622e14f844ccb882f`
- **附带高清**：`assets/art_hd/sakomizu_cross.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `ae7500a0ac6f9a894e7ec90d3553f906184ac0f437e129e10fc01bf6aae09ed6`
- **官方参考**：Fandom 收录官方透明图 — [Gun Crusader.png](https://ultra.fandom.com/wiki/File:Gun_Crusader.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/1/1e/Gun_Crusader.png；参考规格 1022×810 RGBA
- **取用形态**：ガンクルセイダー（Gun Crusader；十字号，旧 GUYS 主力机，非 MX）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Gun Crusader 官方透明图：银白宽三角翼、蓝灰舱盖、蓝色线条涂装；非 MX 型。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_sakomizu_cross.png`。

### 38. `sakomizu_phoenix` · 凤凰号（迫水真吾）— done

- **最终文件**：`assets/art/sakomizu_phoenix.png` — 375×200 / RGB / 40 色 / 53761 bytes；sha256 `82737676375416afe6e99abce2b739a2ee99989192ed703e1dbca42b7e8d6a8e`
- **附带高清**：`assets/art_hd/sakomizu_phoenix.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `59afcb009e382751df1a221a812622e638d1fdbedd112cc5ac7dfee0dbc96f3b`
- **官方参考**：Fandom 收录官方透明图 — [Gun Phoenix.png](https://ultra.fandom.com/wiki/File:Gun_Phoenix.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/2/2f/Gun_Phoenix.png；参考规格 3089×2737 RGBA
- **取用形态**：ガンフェニックス（Gun Phoenix；凤凰号 = Winger + Loader 合体）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=b + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Gun Phoenix 官方透明图：白红黄凤凰涂装、双机合体、尾翼与机首结构完整。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_sakomizu_phoenix.png`。

### 39. `sakomizu_hyper_vtol` · 超光速喷气威托（迫水真吾）— done

- **最终文件**：`assets/art/sakomizu_hyper_vtol.png` — 375×200 / RGB / 40 色 / 54510 bytes；sha256 `aa9a99d4b2b8032ec72b7a013e16c477f3d750c154aadd198693070033c25fa4`
- **附带高清**：`assets/art_hd/sakomizu_hyper_vtol.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `d0beb4d5061182a2b52f839a46a1de564cb81f2cbb3de5b862bdb64678eea8d3`
- **官方参考**：Fandom 收录官方模型照片（HD） — [Space VTOL S217 HD 000.png](https://ultra.fandom.com/wiki/File:Space_VTOL_S217_HD_000.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/2/2a/Space_VTOL_S217_HD_000.png；参考规格 2134×1426 RGB
- **取用形态**：Space VTOL S217（超光速移动装置搭载机；Mebius 第42话迫水回忆中的 FTL-equipped VTOL S217）
- **裁切/抠图/合成**：GrabCut(150,70,1870,1240) → 主连通域/只填小洞 → 用外圈像素拟合米色背景平面并剔除颜色接近的大块米色背景 → 收边羽化；保留机腹编号 S217。这张官方模型照带米色棚拍底，已抠掉。 → 合成：空机库 bg=c + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Space VTOL S217 官方模型照片抠图：银灰机身、红条/红鼻、拱形环与 S217 编号保留；米色棚底/阴影已剔除。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_sakomizu_hyper_vtol.png`。

### 40. `sakomizu_phoenix_nest` · 凤凰巢（迫水真吾）— done

- **最终文件**：`assets/art/sakomizu_phoenix_nest.png` — 375×200 / RGB / 40 色 / 53938 bytes；sha256 `80bca654898702deca5fc1cd6c84dfc2917639d17d5985d0f37d58a6bc8523a7`
- **附带高清**：`assets/art_hd/sakomizu_phoenix_nest.png` — 900×480 RGB（母版 1500×800 等比）；sha256 `efa54ec2879d6712a96bc1fc1b0dc12852e3a347e6bafc24d3e1dd1baf1d08cd`
- **官方参考**：Fandom 收录官方透明图 — [Phoenix Nest.png](https://ultra.fandom.com/wiki/File:Phoenix_Nest.png)；原图直链 https://static.wikia.nocookie.net/ultra/images/9/9b/Phoenix_Nest.png；参考规格 3989×2708 RGBA
- **取用形态**：フェニックスネスト（Phoenix Nest；凤凰巢，官方底座形态）
- **裁切/抠图/合成**：RGBA 官方透明图，取 alpha 裁边。 → 合成：空机库 bg=a + 冷光/阴影/淡倒影/轮廓光 → 缩 375×200 + 调色 + 40 色量化。
- **自检**：Phoenix Nest 官方透明图：橙红/黑/银白基地、塔台/天线/甲板结构与官方图一致。 规格复检通过（375×200 / RGB / 40 色 / 无透明 / 非空）；背景为统一机库合成。参考-成品对比见 `compare_sakomizu_phoenix_nest.png`。

## 3. Blocked 汇总

无（0 blocked）。原 blocked 的 `xig_phoenix` 已由第36话正片帧补齐为 done（见 §2.22）；如后续取得更清晰的官方独立剧照/设定稿，可再升级。

## 4. 风险与未覆盖（如实披露）

- **global**：Fandom Ultraman Wiki 收录的透明渲染部分为官方主图/透明渲染（用户上传），非全部可由厂方官网直链验证；沿用 card_art_samples/mat-tac-zat 与 mirai-shingo 批次的口径，已与同批官方商品/剧照交叉核对机体身份。若验收要求『每个像素来源 URL 必须为官方域名』，需 lead 裁定。
- **background**：机库背景为 Z-Image 纯背景（无任何机体/文字）；机体像素全部来自官方参考，未用 AI 编辑/重绘。背景不属于原著设定。
- **stills**：zat_andromeda、zat_tsubame、ugm_space7、ugm_mothership、mac_f106 共 5 台以官方剧照/官方确认参考作 16:9 裁切基底；后来追加的 xig_phoenix 是第36话正片帧 16:9 裁切（保留官方虫洞漩涡背景）。这 6 张的背景保留了原剧照/正片的机库/发射井/海天/暮色/虫洞场景，并统一成深蓝冷调，与其余机库合成图背景不完全相同。
- **lowres**：mac_f106 来源为用户确认的 378×284 三机低清参考（未 AI 超分，已披露）；mac_3 透明渲染仅 216×394（放大略软）；mat_jiro 透明图 379×259。
- **chester**：T1 突击型切斯特取官方『クロムチェスターγ』单机（其 T1 特有卡 abylock_missile 的官方来源即 γ 机）；T2 起为官方合体形态（Strike / Mega Cannon / Hyper Strike）。官方参考为 Bandai 2024 Ultraid Chronicle 商品图（与 2004 剧中道具/早期玩具有细节差异），沿用 chester 批次口径。
- **mac**：mac_3 透明渲染来自 Fandom 收录官方图（与卡片批次使用的 1974 Takatoku 合金玩具不同造型来源，但同为圆谷官方授权形象）；mac_2 采用合体形态（data 名『麦基二号』，非 α/β 分离）。
- **dash**：dash_bird2 用官方商品图上方『通常モード』（data 未指定模式，取主形态）；dash_bird1 用通常模式；dash_mothership 用通常模式；dash_bird3 用喷气模式。Bandai 商品图是官方授权的可变形玩具实拍（卡片批次已采用的口径）。
- **xig**：xig_adventure 用 omochagura 转载的 Bandai 官方商品实拍（battle mode）；xig_swordfish / xig_fighter_ex 改用 Fandom 官方透明图（比旧卡更清晰，造型一致）。
- **ugm_silver_eagle**：HMA 商品图为官方标注『開発中の3Dモデル／カラーリングはイメージ』的监修中商品图；按官方图颜色呈现、未改色。
- **xig_phoenix**：xig_phoenix 来源为《盖亚奥特曼》第36话「再会の空」正片 15:54.05 一帧（1440×1080 的 BDrip 1080p 帧，取自 YouTube 用户上传的完整剧集，视频 id VHJRZxQcvJU；不是官方单独发布的定妆照/设定稿）。画面内容是官方作品画面。该机体在 Fandom XIG 图库、万代/Plex 商品线与官方独立图库里均未找到图片，这是目前取得的官方影像依据；身份由第36话剧情（藤宫博也驾驶该机、自爆装置）、用户确认『藤宫博也那个喷气机』与日文维基『藤宮専用機／通称フェニックス／白いカスタムジェット機』条互证。画面为自机后下方背光视角，机体在虫洞蓝紫光下显暗蓝灰色，缺少白天的正面/侧面细节；未用 AI 重画补齐，这是本图的已知局限。
- **xig_phoenix_quant**：xig_phoenix 的 40 色量化改用确定性加权 k-means 调色板（对暖色尾焰像素加权采样，cv2 KMEANS_PP_CENTERS，RNG seed 42，K=40）；因为 MEDIANCUT 会丢掉两枚橙色发动机尾焰这种 200px 级的小块暖色（实测量化后 0 暖色像素）。其余 39 张仍为 MEDIANCUT。两者输出都满足 375×200 / RGB / 恰好 40 色 / 无透明。
- **未覆盖**：无 blocked（40/40 done）；`data/config.json` 的 `art` 字段未接线（lead 另派 content）；`assets/art_hd` 只是附带高分辨率母版，不代表游戏引用。
- **未改**：`data/**`、`js/**`、`tests/**`、`docs/**`、既有 24 张机体图与所有 card 卡图、其他既有立绘、构建产物；未 git commit。

## 5. 清理与留存

- 已删除开发期 `assets/ref/mech-gap/`（官方参考工作副本）与 `.tmp/mechgap_view/`（查看用转换副本）；参考原件仍可从上面 URL 重新取得，官方参考缩略/对比已留存在 `compare_<id>.png`（证据）。
- 保留（gitignored `assets/raw/`）：`assets/raw/mechgap/cut_<id>.png`（官方抠图 RGBA）、`master_<id>.png`（1500×800 母版）、`manifest.json`；`assets/raw/mechgap_hangar_{a,b,c}.png`（Z-Image 背景，seed 见 §0）；`assets/raw/mechgap/xig_phoenix_official_frame.png`（xig_phoenix 官方正片帧副本，sha256 3f7b24bc…）。
- 本任务工具：`tools/mech-art-gap-cutouts.py`、`tools/mech-art-gap-build.py`、`tools/mech-art-gap-phoenix-build.py`、`tools/mech-art-gap-report.py`、`tools/mech-art-gap-probe.py`、`tools/mech-art-gap-info.py`、`tools/mech-art-gap-phoenix-search.mjs`（新美术脚本，均在允许的 tools 新脚本范围）。
- 备注：本批 `assets/art` 新增 40 个 PNG（不改既有文件）；生成后由 lead 交给 content 在 `data/config.json` 对应 mechs 添加 `"art": "assets/art/<id>.png"`（不要由美术改 data）。
