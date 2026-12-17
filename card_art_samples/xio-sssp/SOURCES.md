# XIO + SSSP · C 组八张机体特有卡卡图来源与自检记录

- 日期：2026-12-17
- 角色：art-3（C 组，临时美术协作者）
- 范围：只新增 8 张卡图（`assets/art/cards/<id>.png`）、自检对比表与总览、来源记录、自建脚本；不改 `data/**`、`js/**`、`tests/**`、共享文档、既有 11 张卡图、他人文件或既有脚本；未提交 Git。
- 结论：**8 张全部完成，0 张 blocked**。全部 375×200、RGB PNG、精确 40 色。
- 最高原则执行口径：机体 / 载具 / 武器本体像素只来自官方图像（官方商品图、官方透明渲染、官方道具透明图），**没有 AI 重绘、没有文生图机体、没有补全官方结构**；AI 仅用于 1 张纯背景（无机体/人物/文字），其余背景、全部光束/扫描波/电弧/火花/吊索为程序合成演出。

## 1. 最终资产（8 张）

| 卡名 | 卡 id | 持有者 / 版本 | 画面主体 | 官方参考（开发期临时文件） |
|---|---|---|---|---|
| XIO 战术扫描 | `xio_scan` | T1 XIO 火枪手（`xio_alpha`）特有；T2–T4 卡组沿用 | ジオマスケッティ / XIO 火枪手（XIO Muskety） | `xio_musketty_fandom.png`（官方透明渲染，379×227） |
| XIO 粒子射击 | `xio_particle_shot` | T1–T2 共有 | スカイマスケッティ / 空战马斯凯迪（Sky Muskety） | `sky_musketty_fandom.png`（官方透明渲染，400×238） |
| XIO 战术打击 | `xio_tactical_strike` | T2–T4 共有 | スペースマスケッティ / 宇宙马斯凯迪号（Space Muskety） | `space_musketty_fandom.png`（官方透明渲染，400×302） |
| XIO 终极粒子炮 | `xio_ultimate_particle` | T4 陆上马斯凯迪号（`xio_ultimate`）特有 | ランドマスケッティ / 陆上马斯凯迪号（Land Muskety） | `land_musketty_fandom.png`（官方透明渲染，400×326） |
| 私车公用 | `sssp_private_car` | T1 科特队专用车（`sssp_car`）特有 | 科学特捜隊専用車 / 科特队专用车 | `dengeki_sssp_car.jpg`（官方商品图 800×600，mechacolle-ultra_005_R.jpg） |
| 强效麻醉弹 | `heavy_anesthetic` | T2 小型威托（`mini_vtol`）特有 | 小型ビートル / 小型威托（Sub VTOL） | `dengeki_mini_beetle.jpg`（官方商品图，mechacolle-ultra_007_R1.jpg） |
| 吊装 | `mars133_hoist` | T3 喷气威托（`jet_vtol`）特有 | ジェットビートル S111 + マルス133 / MARS-133 射线枪 | `dengeki_jet_beetle.jpg`（官方商品图，mechacolle-ultra_008_R1.jpg）+ `Mars_133.png`（MARS-133 道具透明图 718×301） |
| 火花8号掩护 | `spark8_cover` | T4 宇宙威托（`space_vtol`）特有 | 宇宙ビートル 117 / 宇宙威托 | `dengeki_space_beetle.jpg`（官方商品图，mechacolle-ultra_009_R.jpg） |

自检对比表（每张：左官方参考、右成品 2× 最近邻、成品 1:1、UI 58px 高度预览 + 3× 放大）：
`card_art_samples/xio-sssp/compare_<id>.png`（8 张）；总览：`card_art_samples/xio-sssp/batch_contact_sheet.png`。

## 2. 官方参考来源（URL + 图注 + 对应卡）

### 2.1 XIO 四机（`xio_scan` / `xio_particle_shot` / `xio_tactical_strike` / `xio_ultimate_particle`）

**造型像素来源（官方透明背景机体渲染）：**

- `XiO_Musketeee.png`（379×227，RGBA）：ジオマスケッティ / XIO 火枪手 —— 用于 `xio_scan`。
  - 文件页：<https://ultra.fandom.com/wiki/File:XiO_Musketeee.png>
  - 原图：<https://static.wikia.nocookie.net/ultra/images/d/d6/XiO_Musketeee.png>
- `SkyMuskety.png`（400×238，RGBA）：スカイマスケッティ / 空战马斯凯迪 —— 用于 `xio_particle_shot`。
  - 文件页：<https://ultra.fandom.com/wiki/File:SkyMuskety.png>
  - 原图：<https://static.wikia.nocookie.net/ultra/images/0/0e/SkyMuskety.png>
- `SpaceMuskety.png`（400×302，RGBA）：スペースマスケッティ / 宇宙马斯凯迪号 —— 用于 `xio_tactical_strike`。
  - 文件页：<https://ultra.fandom.com/wiki/File:SpaceMuskety.png>
  - 原图：<https://static.wikia.nocookie.net/ultra/images/e/eb/SpaceMuskety.png>
- `LandMuskety.png`（400×326，RGBA）：ランドマスケッティ / 陆上马斯凯迪号 —— 用于 `xio_ultimate_particle`。
  - 文件页：<https://ultra.fandom.com/wiki/File:LandMuskety.png>
  - 原图：<https://static.wikia.nocookie.net/ultra/images/c/c7/LandMuskety.png>

> 这四张透明渲染与既有 XIO 四机立绘 `assets/art/xio_musketty.png` / `sky_musketty.png` / `space_musketty.png` / `land_musketty.png` 同源（`agents/ultraroglike/knowledge.md` 第 6 节记载既有立绘“主体使用 Fandom 的官方透明背景机体图”）。本次**没有**直接拿 375×200 的既有立绘二次放大，而是取同一官方透明渲染原图重新合成。

**官方身份 / 武器设定交叉核对（不作为像素来源）：**

- 圆谷官方角色页「Xio」：<https://m-78.jp/character/xio/>（“3種の特捜車両と合体して変形するジオマスケッティというメカ”）。
- 圆谷官方新闻 2015-07-10：<https://m-78.jp/news/n-3195>（DX スカイマスケッティ 等主要玩具发售；“ジオマスケッティとジオアトスが合体してスカイマスケッティ”）。
- Bandai 官方商品页「ＤＸスカイマスケッティ」：<https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112945464000>（JAN 4543112945464，2015-07-10，3,850 日元；Sky = ジオマスケッティ + ジオアトス）。
- Bandai 官方商品页「ＤＸジオアラミス＆ジオポルトスセット」：<https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112965790000>（JAN 4543112965790，2015-08-01，2,090 日元）。
- 电击 Hobby（2015 东京玩具展报道）：<https://hobby.dengeki.com/event/78154>（ジオマスケッティ + ジオアトス/ジオアラミス/ジオポルトス → スカイ/スペース/ランドマスケッティ）。
- 武器名交叉核对（文字）：Sky Muskety 两翼「梵顿光子炮」（梵顿 = ファントン）；Land Muskety 主炮「ファントンレールキャノン / 梵顿电磁诱导炮」。见 百度百科「艾克斯奥特曼」<https://baike.baidu.com/item/%E8%89%BE%E5%85%8B%E6%96%AF%E5%A5%A5%E7%89%B9%E6%9B%BC/17489348>、日文 Wikipedia「ウルトラマンX」<https://ja.wikipedia.org/wiki/ウルトラマンX>。
- 交叉核对用官方玩具图（仅核对，不进入成品像素）：`bandai_dxsky_1..4.jpg`（Bandai 官方 DX スカイマスケッティ 商品图）；DX 玩具与剧中 CG 渲染细节不同，故最终以官方透明渲染为准。已随参考目录清理。

### 2.2 科特队四机（SSSP，1966《奥特曼》）

**官方商品图来源：** BANDAI 2017 年 9 月「メカコレクション ウルトラマンシリーズ 科学特捜隊セット [エクストラフィニッシュ]」（Premium Bandai 限定，6,500 日元＋税，发售元：バンダイホビー事業部；全 6 机型：ジェットビートル / 特殊潜航艇S号 / 小型ビートル / 宇宙ビートル / ベルシダー / 科学特捜隊専用車）。

- 官方商品介绍（电击 Hobby Web 2017-07-29 刊载，刊载官方商品图）：<https://hobby.dengeki.com/news/416637/>
- 商品页链接（报道内）：<http://p-bandai.jp/item/item-1000115996/>（Premium Bandai 旧链接，可能已失效）
- 各机官方商品图（800×600 JPEG，开发期下载文件名 → URL）：
  - 科学特捜隊専用車：`mechacolle-ultra_005_R.jpg` → <https://hobby.dengeki.com/ss/hobby/2017/07/mechacolle-ultra_005_R.jpg> —— 用于 `sssp_private_car`。
  - 小型ビートル：`mechacolle-ultra_007_R1.jpg` → <https://hobby.dengeki.com/ss/hobby/2017/07/mechacolle-ultra_007_R1.jpg> —— 用于 `heavy_anesthetic`。
  - ジェットビートル：`mechacolle-ultra_008_R1.jpg` → <https://hobby.dengeki.com/ss/hobby/2017/07/mechacolle-ultra_008_R1.jpg> —— 用于 `mars133_hoist`。
  - 宇宙ビートル：`mechacolle-ultra_009_R.jpg` → <https://hobby.dengeki.com/ss/hobby/2017/07/mechacolle-ultra_009_R.jpg> —— 用于 `spark8_cover`。
  - 套装总览（仅核对，未用于成品）：`mechacolle-ultra_002_R.jpg` → <https://hobby.dengeki.com/ss/hobby/2017/07/mechacolle-ultra_002_R.jpg>。
- 商品图特征说明（官方报道原文要点）：ジェットビートル 附带 “シーボーズ移動用アンカー射出装置”；小型ビートル 附带 “フラッシュ弾発射装置”；宇宙ビートル “尾翼がアーチ状プレートで連結した特徴的な形状”；科学特捜隊専用車 “実車を徹底的に考証”。图片左下/顶部有「電撃ホビー」水印与 ©円谷プロ 版权字；抠图只取机体本体，水印与版权字不进入成品。
- 官方商品图是 2017 年“Extra Finish”涂装模型样品（金属银、红色高光），与 1966 剧中原道具在表面质感/贴纸上存在细节差；与既有 SSSP 四机立绘同属“官方商品图”口径。

**剧情/设定交叉核对（文字，不作像素来源）：**

- 日文 Wikipedia「ウルトラマン」/「科学特捜隊」、百度百科「科学特别搜查队」<https://baike.baidu.com/item/%E7%A7%91%E5%AD%A6%E7%89%B9%E5%88%AB%E6%90%9C%E6%9F%A5%E9%98%9F/22207396>、百度百科「威托」<https://baike.baidu.com/item/%E5%A8%81%E6%89%98/66239011>：
  - 喷气威托（ジェットビートル）载重/吊运：第 26 集运输怪兽、第 34 集「ワイヤーロック作戦」3 机吊起史盖顿、第 35 集拖行怪兽；武器系统含专用火星133 发射口。第 34 集吊运说明亦见 <https://cocreco.kodansha.co.jp/telemaga/news/ultraman/kaijubiyori/lQGBg?page=2>。
  - 麻醉弹：第 34 集对史盖顿使用，使其昏睡约 10 分钟（百度百科「科学特别搜查队」）；另有 UNG 麻醉弹/新型麻醉弹。
  - 火花 8 号（スパーク8）：第 37 集登场，伊出队员（イデ）为皮古蒙之死愤怒取出，连射光弹、威力巨大，击碎再生多拉考（百度百科；日文 Wikipedia 系资料）。

### 2.3 火星 133 射线枪（`mars133_hoist` 的武装）

- `Mars_133.png`（718×301，RGBA 道具透明抠图，含原始道具铭文 `MARS-133`）：
  - 文件页：<https://ultra.fandom.com/wiki/File:Mars_133.png>
  - 原图：<https://static.wikia.nocookie.net/ultra/images/2/23/Mars_133.png>
  - 上传记录：2020-07-30；仅用于 `mars133_hoist` 的枪体本体像素（不重绘、不改铭文）。
- 设定文字核对：マルス133 / MARS 133，全长 78cm，井手队员（イデ）发明的强力光线枪，共 2 丁、平时分解收纳于专用手提箱；第 16 集「科特隊宇宙へ」初登场。参考 <https://seesaawiki.jp/w/ebatan/d/%a5%de%a5%eb%a5%b9133>、<https://dic.pixiv.net/a/%E3%83%9E%E3%83%AB%E3%82%B9133>、百度百科「科学特别搜查队」。
- 该透明图的具体拍摄来源（官方道具照 / 授权复刻品）Fandom 页面未标明，见“未确认点”。

## 3. 背景（仅场景，不含机体/载具/人物/文字）

- `xio_scan`：**Z-Image 纯背景**，工作流 `fx_zimage_api.json`（ComfyUI `127.0.0.1:8188`，Z-Image Turbo，8 steps），seed **202612171**，1216×640 → 覆盖裁到 1500×800。脚本 `tools/cardart-xio-sssp-bg-run.mjs` / `tools/cardart-xio-sssp-bg.mjs`，输出 `bg_storm_night.png`。Prompt 摘要：空镜暴风雨夜海面、深海军蓝与炭黑雷云、云内冷青闪电、低对比、底部暗；`no vehicles, no aircraft, ... no people, no characters, no text, no logo, no watermark, no border`。成图核对：无机体/人物/文字，仅天空、云、海面、闪电。
- 其余 7 张背景：**程序合成纯背景**（`tools/cardart-xio-sssp-procbg.py`，Pillow/NumPy 噪声云、星空、星云、地平线剪影、车灯散景、窗户灯点等；无任何机体/人物/文字）：`bgp_high_sky`（xio_particle_shot）、`bgp_space`（xio_tactical_strike、spark8_cover）、`bgp_battlefield`（xio_ultimate_particle）、`bgp_night_road`（sssp_private_car）、`bgp_retro_citynight`（heavy_anesthetic）、`bgp_night_clouds`（mars133_hoist）。
- 说明：曾尝试用同一 Z-Image 工作流批量生成其余 5 张纯背景，但 ComfyUI 队列被其他批次长时间占用（首张耗时约 4 分钟，后续排队 >10 分钟未轮到），为不阻塞其他批次、保证“深蓝/暗色科幻”统一基调，取消排队并改用程序合成背景；未使用任何其他来源的背景图。

## 4. 制作流程（无重绘机体）

脚本：`tools/cardart-xio-sssp.py`（抠图 + 成员合成 + 量化）、`tools/cardart-xio-sssp-procbg.py`（程序背景）、`tools/cardart-xio-sssp-sheets.py`（对比表/总览）、`tools/cardart-xio-sssp-bg*.mjs`（Z-Image 纯背景）。

1. **XIO 四机**：直接读取官方透明渲染 RGBA，仅裁到不透明主体边界；等比放大（Lanczos）后贴到 1500×800 画布；只做整体对比/饱和/冷暖统一，不改结构、涂装、编号、机翼/炮管走向。陆上马斯凯迪号仅做 22° 整体平面旋转以让主炮指向右侧（结构不变）。
2. **SSSP 四机**：读取电击 Hobby 官方商品图 800×600；按亮度/红色饱和度阈值分割机体，按人工核对过的“支架排除多边形”擦除透明展示支架与台座，并恢复官方模型自带的腹下小滑橇/挂舱（jet、space）；车窗深色玻璃区域对 科特队专用车 用人工多边形补回（属车体本身，非新增结构）；宇宙威托的拱形尾翼内孔保持镂空透明。抠图只去背景与支架，不重绘、不补全任何部件；等比放大后做整体色调统一。
3. **火星 133 枪**：直接使用官方道具透明抠图，等比缩放、整体暖色统一；保留原始 `MARS-133` 铭文。
4. **光效 / 演出（全部程序合成）**：
   - `xio_scan`：机首蓝色扫描光锥、同心扫描环、锁定准星与刻度、目标处橙红装甲裂纹火花（对应“施加装甲破损 + 抽 1 张”）。
   - `xio_particle_shot`：两翼炮位射出的蓝白双光子束、炮口闪光、速度线（对应“光子炮”齐射）。
   - `xio_tactical_strike`：左侧橙色动能冲击、多层冲击环、蓝灰装甲碎片与火花、速度线（对应“战术打击 / 对装甲破损增伤”）。
   - `xio_ultimate_particle`：主炮口青白巨幅粒子束 + 白热束芯、电弧、右端命中环/碎光/火花（对应“终极粒子炮”）。
   - `sssp_private_car`：金色光轮、放射光柱、车头灯暖光、金橙粒子与光弧（对应“2 回合光明”）。
   - `heavy_anesthetic`：青绿色麻醉弹光/光迹、同心催眠波纹、药雾光点与气泡（对应“眩晕 2 回合”）。
   - `mars133_hoist`：两条细吊索（程序合成的钢索线）自喷气威托腹下连到 MARS-133 枪体；枪口四道橙白光束与四个命中爆点/环/火花（对应 2×4 物理伤害、火星133 追击）。
   - `spark8_cover`：六道橙金色“火花”光弹弹幕与多个命中爆点/火花/碎片（抽象光弹，不复刻也不虚构道具外形；对应“火花8号掩护”火力支援）。
5. **降采样与量化**：1500×800 母版 → 375×200（BOX）→ Color 1.12 / Contrast 1.06 → MEDIANCUT 量化 40 色 → RGB PNG 存 `assets/art/cards/<id>.png`。母版（`card_<id>_master.png`）仅作开发期中间稿，已清理。

## 5. 自检结果

**规格（脚本复核，Pillow）**：8 张全部为 PNG、RGB、375×200、精确 40 色、非空白（像素标准差 > 10）。无 alpha 通道。

| 卡 id | 尺寸 | 模式 | 色数 | 字节 | SHA-256（前 16） |
|---|---|---|---|---|---|
| `xio_scan` | 375×200 | RGB | 40 | 40296 | `11476cbccc5c55f0` |
| `xio_particle_shot` | 375×200 | RGB | 40 | 22226 | `0000c9e256190bcc` |
| `xio_tactical_strike` | 375×200 | RGB | 40 | 31938 | `6a8baed47ae8f32f` |
| `xio_ultimate_particle` | 375×200 | RGB | 40 | 32975 | `d5ff3cdfa8e36e0f` |
| `sssp_private_car` | 375×200 | RGB | 40 | 31144 | `1be540753fa25c7e` |
| `heavy_anesthetic` | 375×200 | RGB | 40 | 25996 | `acc64da66892a278` |
| `mars133_hoist` | 375×200 | RGB | 40 | 30658 | `d40b95859fb82308` |
| `spark8_cover` | 375×200 | RGB | 40 | 29514 | `6f5ce4c3ab2088f3` |

（哈希为交付时数值；若后续重跑合成脚本，光效随机种子固定，数值应可复现。）

**逐张官方参考并排核对**（见 `compare_<id>.png`）：

- `xio_scan`：机体与 `XiO_Musketeee.png` 一致——红白三角翼、黑色长机首、双发荚舱、翼上红白几何涂装；重心中置偏右，机首朝左下；扫描锥/环/准星可读。58px 下机体与左侧亮环可辨。
- `xio_particle_shot`：机体与 `SkyMuskety.png` 一致——红白空战型、黑红机首、双翼炮荚舱、机背红舱；双蓝白光束自两翼炮位射向右侧；58px 下“双束”轮廓可辨。
- `xio_tactical_strike`：机体与 `SpaceMuskety.png` 一致——蓝舱、灰白主体、左右长翼/双尖、尾部深色推进器；左侧冲击环 + 金属碎片；58px 下蓝白机体与左侧爆点可辨。
- `xio_ultimate_particle`：机体与 `LandMuskety.png` 一致——黄色高炮塔+长炮管、蓝白履带式车体、灰白翼；仅整体顺时针 22° 旋转，结构/炮管/涂装未改；青白巨束贯穿右侧；58px 下黄色炮塔+光束可辨。
- `sssp_private_car`：与官方商品图一致——银色双门轿车、车顶红蓝星标、车门蓝底徽章+红蓝标记、四圆灯、轮毂、后视镜天线；金色光轮/光柱/车灯为演出；58px 下轿车轮廓+金色放射光可辨。
- `heavy_anesthetic`：与官方商品图一致——小型ビートル 白身红条、双尾翼/后掠翼、黑窗、机首红鼻；绿色光迹与催眠波纹为演出；58px 下白红小机与左下绿环可辨。
- `mars133_hoist`：与官方商品图一致——S111 喷气威托（银白机身、红鼻/红条、S111 编号、尾翼黄边、红白翼尖浮筒、背脊天线）；枪体与 `Mars_133.png` 一致——长蓝枪管、银白枪身、黑握把、顶部黑色瞄准镜、`MARS-133` 铭文；吊索为细亮线；58px 下“上机下枪 + 左下爆点”可辨（S111/MARS-133 铭文在 58px 不可读，属正常）。
- `spark8_cover`：与官方商品图一致——117 宇宙ビートル（白红机身、117 编号、特征性拱形尾翼板、两侧圆筒引擎、黑窗）；橙金光弹幕为抽象光效；58px 下拱形尾翼轮廓与金色光束可辨。

**禁止项检查**：8 张最终卡图内均无驾驶员、人间体、奥特曼、其他人形角色；无怪兽；无叠加文字/卡名/费用/水印/边框/媒体角标；仅保留官方机体/道具自身的原始涂装标识与道具铭文（S111、117、`MARS-133`，以及机体原有的 SSSP 星标等），与切斯特先例口径一致。官方参考图上的「電撃ホビー」水印与 ©円谷プロ 版权字未进入成品。

**背景一致性**：8 张均为深蓝/暗色科幻基调（暴风夜海、高空夜空、太空星云、夜色废墟、湿路夜城、复古夜城、夜云、太空星云）；光效主色按线路区分：XIO 系青蓝（物理打击用橙白冲击），SSSP 系金橙 / 青绿 / 橙白 / 橙金。总览见 `batch_contact_sheet.png`。

**与既有 11 张卡图/其他批次的关系**：未覆盖、未改动 `delac_cannon`、`full_salvo`、`tornado`、`tornado_three`、`hawk_air_combine`、`abylock_missile`、`strike_vanisher`、`mega_cannon_vanisher`、`ultimate_vanisher_charge`、`ultimate_vanisher_shot`、`hyper_strike_vanisher`；未动他人新卡（hawk 等）。`git status` 仅显示新增文件，无 tracked 既有卡图被修改。

## 6. 未确认点与风险

1. **XIO 四机透明渲染的官方原始链接未确认**：四张 RGBA 图托管于 Fandom Ultraman Wiki（用户上传，文件页无来源说明），不是官方站直链；但其为官方剧中 CG 机体渲染，且与项目既有 XIO 立绘同源。已用圆谷官网 Xio 页、圆谷官方新闻、Bandai 官方商品页与玩具图交叉核对机体身份与合体关系；Bandai 官方玩具图与 CG 渲染细节不同，最终以 CG 渲染为像素源。如 QA 要求“参考图 URL 必须为官方域名”，需 lead 裁定或另寻官方设定集扫描。
2. **SSSP 四机参考为 2017 官方商品模型图，而非 1966 剧照/设定稿**：官方商品为“Extra Finish”金属涂装模型（成品照片为涂装完成品），表面质感与部分细小贴纸/刻线可能与剧中道具略有差异；与既有 SSSP 四机立绘同一“官方商品图”口径。造型主特征（机身比例、S111/117 编号、红色涂装、尾部拱板、翼尖浮筒、车体/徽章）一致。
3. **`MARS-133` 道具透明图的拍摄来源未标明**：Fandom 文件页仅记 “Mars 133”，上传于 2020-07-30；从枪体造型与 `MARS-133` 铭文判断为原剧道具（或按其复刻的官方授权品）照片抠图。枪体外观按 1966 道具设计使用，未重绘；该图的原始媒体/权利人未确认。
4. **`吊装` 的画面解读属卡面创作**：把“吊装”解读为喷气威托用钢索吊装火星133 枪（呼应第 34 集“ワイヤーロック作戦”的吊运战法 + 喷气威托的 MARS-133 武装）。**吊索、吊装姿态与四连光束是程序合成演出，不是某张官方剧照的还原**；`MARS-133` 枪被吊在 Jet 腹下亦非官方画面。机体与枪体本身均未改。
5. **`火花8号` 与 `强效麻醉弹` 未复刻道具本体外形**：未找到既不含人物、又可确认造型的官方“火花 8 号 / 麻醉弹”道具清晰图（找到的 `Spark_8.png` 为伊出队员持枪剧照，含人物故未使用）；为避免虚构武器结构，卡面只以官方机体 + 抽象橙金光弹 / 青绿麻醉光与波纹表现效果。若 QA 要求“必须出现火花8号/麻醉弹道具本体”，需另补官方参考。
6. **XIO 卡面效果的对应关系属推断**：`xio_scan`（扫描/锁定）、`xio_particle_shot`（Sky 两翼梵顿光子炮）、`xio_ultimate_particle`（Land 梵顿电磁诱导炮）有设定文字支撑；`xio_tactical_strike`（Space 机体 + 动能冲击）是通用“战术打击”演出，未找到同名官方招式，采用保守的“官方机体 + 能量冲击/碎片”表现，未新增武装结构。
7. **40 色量化后的精细度**：375×200 / 40 色下，S111、117、MARS-133 等原始标识在 1:1 可见但较软，在 58px 高度不可读（属规格限制）；机体剪影、主要涂装与前部武器/效果在 58px 可辨。
8. **接线未做**：`data/cards.json` 的 8 张卡 `art` 字段未写（按分工由 content 负责，约定值 `assets/art/cards/<id>.png`）；未改 `data/**`、`js/**`、`tests/**`。若 content 最终使用不同 id，需按 lead 指示重命名。
9. **背景为通用科幻/夜城场景，非官方设定场景**；`bg_storm_night` 为 Z-Image 生成的纯背景，其余 7 张为程序合成背景，均不含机体/人物/文字。个别程序背景的远景剪影为抽象建筑/废墟轮廓，不指向具体官方地点。

## 7. 临时文件清理

- 已删除 `assets/ref/cardart-xio-sssp/` 整个目录：全部官方参考图（XIO 透明渲染、SSSP 商品图、Mars_133、Bandai 交叉核对图、Fandom 备选/未用图、网格与调试预览等）。
- 已删除 `assets/raw/cardart-xio-sssp/` 整个目录：抠图 `cut_*.png`、1500×800 母版 `card_*_master.png`、程序背景 `bgp_*.png`、AI 背景 `bg_storm_night.png`、全部网格/调试/预览图与 `_bg_gen.log`。
- 保留：
  - 最终卡图 8 张：`assets/art/cards/<id>.png`；
  - 自检：`card_art_samples/xio-sssp/compare_<id>.png` × 8、`batch_contact_sheet.png`、本 `SOURCES.md`；
  - 脚本：`tools/cardart-xio-sssp.py`、`tools/cardart-xio-sssp-procbg.py`、`tools/cardart-xio-sssp-sheets.py`、`tools/cardart-xio-sssp-bg.mjs`、`tools/cardart-xio-sssp-bg-run.mjs`（可复核；参考图已按项目规则清理，重新生成需按本文件 URL 重新下载参考图）。
- 未删除/未改动：既有 11 张卡图、`assets/art/**`、`assets/art_hd/**` 其他文件、`assets/raw/` 其他既有中间稿、`assets/ref/` 其他批次文件、`data/**`、`js/**`、`tests/**`、共享文档、他人脚本与卡图。未提交 Git。
