# 日比野未来 & 迫水真吾（MIRAI-SHINGO-ART-01）· 19 张新卡卡图来源与自检记录

- 日期：2026-12-17
- 角色：art（美术管线）
- 范围：只新增 19 张新卡卡图 `assets/art/cards/<id>.png`、美术证据 `card_art_samples/mirai-shingo/`、美术脚本 `tools/mirai-card-art.py`、以及 gitignored 的 `assets/raw/mirai_*` 工作缓存。
- **未改** `data/**`、`js/**`、`tests/**`、`agents/**`、README / knowledge / team/**；未执行 git commit。content 已把 19 张卡的 `art` 字段写成 `assets/art/cards/<id>.png`（只读核对，一致）。
- 结论：**19/19 已写入正式路径**，全部 375×200 / RGB PNG / 精确 40 色 / 无透明；逐张规格见 `VERIFICATION.md`（自动生成）与 `sha256.txt`。总览 `batch_contact_sheet.png`，逐卡对比 `compare_<id>.png`（左：官方参考，右：成品 2× / 1× / 58px UI 预览）。
- 口径：官方参考的**机体 / 奥特曼 / 怪兽像素只做抠图、等比缩放、整体色调统一与轮廓光**，不重绘、不改造型/涂装/标志；背景为项目 Z-Image（ComfyUI，`fx_zimage_api.json`）生成的**纯背景**（无机体/人物/文字）；光束、脉冲环、电弧、光扇、护盾、粒子、尾迹等**卡面演出**由 Pillow/NumPy 程序合成。与东马快斗/DASH 批次（`card_art_samples/kaito/SOURCES.md`）同一产法。
- 重要风险：`spacium_warhead_volley`（Gun Crusader MX 官方图未取得、弹体为通用演出形）、`meteor_phoenix_miracle` / `phoenix_cannon`（凤凰巢只取得官方底座形态商品图，飞行形态/主炮官方图未取得）、`meteor_unlock` / `meteor_rearm`（官方没有名为“解禁钥”的实物，改用官方 GUYS Memory Display + 光环演出）。详见 §6。如果验收按最严“每个武器/形态都必须有对应官方造型图”口径，上述几张应转 blocked 待补素材；当前图仍在正式路径，可由 lead 决定撤下或接受带披露的演出。

> **2026-12-18 重绘更新（CARD-REDRAW-BRAVE-CRUSHER-01）**：用户确认「英勇粉碎射线」是**雁-强袭凤凰号的机体光束**，不是梦比优斯的技能。`brave_crusher_ray.png` 已重绘为 `gan_strike_phoenix`（Gun Phoenix Striker）机首光束（见文末 §10）；旧梦比优斯版备份在 `card_art_samples/redraw-brave-crusher/before_brave_crusher_ray.png`。**本文中其它涉及 `brave_crusher_ray` 的梦比优斯 / 光刃 / ∞ 描述为旧版历史记录，均以 §10 为准。** 其余 18 张卡图未动。

---

## 1. 最终资产（19/19 done）

| # | 卡 id | 卡名 | 最终文件 | 官方主体 / 参考 | 结果 |
|---|---|---|---|---|---|
| 1 | `rapid_fire_cannon` | 速射机炮 | `assets/art/cards/rapid_fire_cannon.png` | 雁-飞翼号（Gun Winger）Bandai ガイズマシンシリーズ01 商品图 → Beak Vulcan | done |
| 2 | `pulse_ray` | 脉冲射线 | `assets/art/cards/pulse_ray.png` | 雁-装载号（Gun Loader）Bandai 商品图 → Variable Pulser | done |
| 3 | `gatling_detonator` | 加特林引爆器 | `assets/art/cards/gatling_detonator.png` | 雁-推进号（Gun Booster）Bandai 商品图 → 六门炮齐射 | done |
| 4 | `brave_crusher_ray` | 英勇粉碎射线 | `assets/art/cards/brave_crusher_ray.png` | 雁-强袭凤凰号（Gun Phoenix Striker）官方透明图 → 机首光束（**2026-12-18 重绘，见 §10**） | done（重绘） |
| 5 | `phoenix_strike` | 凤凰强袭 | `assets/art/cards/phoenix_strike.png` | 雁-强袭凤凰号（Gun Phoenix Striker）DX 三机合体商品图 | done |
| 6 | `miclas_brute` | 米克拉斯蛮力 | `assets/art/cards/miclas_brute.png` | Bandai ウルトラ怪獣シリーズ 55 ミクラス 商品图 | done |
| 7 | `miclas_brute_shock` | 米克拉斯蛮力电击 | `assets/art/cards/miclas_brute_shock.png` | 同上（电击型米克拉斯官方设定外观不变） | done |
| 8 | `windom_beam` | 乌英达姆光束 | `assets/art/cards/windom_beam.png` | Bandai ウルトラ怪獣シリーズ 124 ウインダム 商品图 | done |
| 9 | `windom_flame` | 乌英达姆火焰放射 | `assets/art/cards/windom_flame.png` | 旧官网 CBC 怪獣図鑑 p006 ファイヤーウィンダム（242×323 低清） | done（低清官方照） |
| 10 | `meteor_spacium_missile` | 流星技术·斯卑修姆弹头导弹 | `assets/art/cards/meteor_spacium_missile.png` | 雁-飞翼号 Bandai 商品图 + 程序通用弹体 | done（弹体为演出形） |
| 11 | `meteor_blinger_fan` | 流星技术·布灵格扇 | `assets/art/cards/meteor_blinger_fan.png` | 雁-装载号 Bandai 商品图 + 程序光扇 | done |
| 12 | `meteor_spiral_wall` | 流星技术·螺旋防御墙 | `assets/art/cards/meteor_spiral_wall.png` | 雁-推进号 Bandai 商品图 + 程序护盾 | done |
| 13 | `meteor_phoenix_miracle` | 流星技术·凤凰奇迹 | `assets/art/cards/meteor_phoenix_miracle.png` | 凤凰巢（Bandai DX フェニックスネスト 底座形态）+ 程序光辉 | done（缺飞行形态官方图） |
| 14 | `spacium_warhead_volley` | 斯卑修姆弹头弹齐射 | `assets/art/cards/spacium_warhead_volley.png` | **无合格官方图入画**：三枚程序通用弹体 | done*（最高风险，建议 lead 确认） |
| 15 | `twin_rapid_cannon` | 联装速射机炮 | `assets/art/cards/twin_rapid_cannon.png` | 雁-装载号 Bandai 商品图 → Double Gun Launcher 双联火炮 | done |
| 16 | `phoenix_cannon` | 凤凰加农炮 | `assets/art/cards/phoenix_cannon.png` | 凤凰巢（Bandai DX 底座形态）+ 程序炮击光束 | done（缺飞行形态/主炮官方图） |
| 17 | `meteor_unlock` | 流星技术解禁 | `assets/art/cards/meteor_unlock.png` | 官方 DX ガイズメモリーディスプレイ + 蓝橙解禁环 | done（“解禁钥”非官方实物） |
| 18 | `meteor_rearm` | 流星技术二次解禁 | `assets/art/cards/meteor_rearm.png` | 同上（双层叠加解禁/再充能光环） | done（同上） |
| 19 | `phantom_flight` | 幻影飞行 | `assets/art/cards/phantom_flight.png` | 雁-飞翼号 Bandai 商品图；三重残影 + 加速气流 | done |

> `done*` = 已写入正式路径并通过规格自检，但官方造型参考存在缺口，请见 §6；不是隐瞒的“完全自证”。

---

## 2. 官方参考来源（实际用于抠图的文件 → 原 URL）

商品图落地在开发期临时目录 `assets/ref/mirai_shingo/`（**出完 compare 后已按项目规则整目录删除**；来源与 URL 见下，参考像素仍内嵌在 `compare_<id>.png`）。所有页面于 2026-12-17 通过 HTTPS 读取，JPEG/PNG 由官方 CDN 直接下载。

### 2.1 万代 商品・サービスサイト（Bandai 官方商品情报页，560×560 JPG）

| 用到的官方图（临时名） | 官方商品页 URL | 官方图片 URL | 用于 |
|---|---|---|---|
| `bandai_winger.jpg` | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112399540000>（ガイズマシンシリーズ01 ガンウインガー） | <https://bandai-a.akamaihd.net/bc/img/model/b/1000069501_1.jpg> | rapid_fire_cannon、meteor_spacium_missile、phantom_flight |
| `bandai_loader.jpg` | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112399557000>（ガイズマシンシリーズ02 ガンローダー） | <https://bandai-a.akamaihd.net/bc/img/model/b/1000069500_1.jpg> | pulse_ray、meteor_blinger_fan、twin_rapid_cannon |
| `bandai_booster.jpg` | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112416483000>（ガイズマシンシリーズ03 ガンブースター） | <https://bandai-a.akamaihd.net/bc/img/model/b/1000069170_1.jpg> | gatling_detonator、meteor_spiral_wall |
| `bandai_striker.jpg` | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112416490000>（ガイズマシンシリーズDX ガンフェニックストライカー） | <https://bandai-a.akamaihd.net/bc/img/model/b/1000069113_1.jpg> | phoenix_strike |
| `bandai_phoenixnest.jpg` | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112417084000>（ガイズマシンシリーズDX フェニックスネスト） | <https://bandai-a.akamaihd.net/bc/img/model/b/1000068543_1.jpg> | meteor_phoenix_miracle、phoenix_cannon |
| `bandai_memorydisplay.jpg` | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112415783000>（DXガイズメモリーディスプレイ） | <https://bandai-a.akamaihd.net/bc/img/model/b/1000069343_1.jpg> | meteor_unlock、meteor_rearm |
| `bandai_mebiusbrave.jpg` | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112417107000>（ウルトラヒーローシリーズ2006 05 メビウスブレイブ） | <https://bandai-a.akamaihd.net/bc/img/model/b/1000069111_1.jpg> | 旧版 brave_crusher_ray（已废弃；重绘后不再使用） |
| `bandai_miclas55.jpg` | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4549660825340000>（ウルトラ怪獣シリーズ 55 ミクラス） | <https://bandai-a.akamaihd.net/bc/img/model/b/1000175892_1.jpg> | miclas_brute、miclas_brute_shock |
| `bandai_windom124.jpg` | <https://www.bandai.co.jp/catalog/item.php?jan_cd=4549660476818000>（ウルトラ怪獣シリーズ 124 ウインダム） | <https://bandai-a.akamaihd.net/bc/img/model/b/1000146158_1.jpg> | windom_beam、windom_flame 交叉核对 |

商品页版权标注原文含 `(c)2006 円谷プロ・CBC`（2006 年商品）；Windom 124 / Miclas 55 为 2020 / 2022 年商品（页面未在本次摘录取版权行）。

### 2.2 圆谷官方角色页（m-78.jp）

| 用到的官方图 | 页面 | 图片 URL | 用于 |
|---|---|---|---|
| `m78_mebius.png`（851×1200 RGBA 透明立绘） | <https://m-78.jp/character/mebius/> | <https://m-78.jp/wp-content/uploads/2017/09/mebius.png> | 旧版 brave_crusher_ray 的 compare 交叉核对（已废弃；重绘后不再使用，**未进入任何成品像素**） |

### 2.3 旧官方站点 CBC「ウルトラマンメビウス 怪獣図鑑」（hicbc.com，仍在线）

| 用到的官方图（临时名） | 页面 URL | 图片 URL | 用于 |
|---|---|---|---|
| `cbc_miclas_p001.jpg`（242×323） | <https://hicbc.com/tv/mebius/monster/maquette/001.php> | <https://hicbc.com/tv/mebius/monster/maquette/image/p001.jpg> | 仅 compare 交叉核对（米克拉斯官方剧中皮套照） |
| `cbc_windom_p003.jpg`（242×323） | <https://hicbc.com/tv/mebius/monster/maquette/003.php> | <https://hicbc.com/tv/mebius/monster/maquette/image/p003.jpg> | 仅 compare 交叉核对（**未进入成品**） |
| `cbc_firewindom_p006.jpg`（242×323） | <https://hicbc.com/tv/mebius/monster/maquette/006.php> | <https://hicbc.com/tv/mebius/monster/maquette/image/p006.jpg> | **windom_flame 的主体抠图源**（官方剧中 Flame Windom 照，画质低） |

对照其主列表 <https://hicbc.com/tv/mebius/monster/main.php> 确认第 001/003/006 张分别是 ミクラス / ウィンダム / ファイヤーウィンダム。

### 2.4 旧官方站点 CBC「GUYS」（hicbc.com）——交叉核对，不进入成品像素

- 页面：<https://hicbc.com/tv/mebius/guys/base/index.php>
- `cbc_gunphoenix_p002.jpg`（Gun Phoenix，206×119）、`cbc_gunwingermanoeuver_p003b.jpg`（Gun Winger 机动形态）、`cbc_gunloadermanoeuver_p004b.jpg`（Gun Loader 机动形态）、`cbc_gunbooster_p010.jpg`（Gun Booster）——均为旧官网页内低清剧照，仅嵌入 `compare_meteor_*` / `compare_phantom_flight.png` 等作为“机动模式 / 装备存在”的交叉核对。图片 URL 形如 `https://hicbc.com/tv/mebius/guys/base/image/p003b.jpg`。
- 页内文字确认「メテオール（METEOR）」、各机体的 Manoeuver Mode 与武装设定。

### 2.5 仅用于名称 / 设定文字核对（不作为像素依据）

- 日文维基「ウルトラマンメビウス」<https://ja.wikipedia.org/wiki/ウルトラマンメビウス>（2026-12-17 读取 raw）：确认 Beak Vulcan / Variable Pulser / Double Gun Launcher / Bringer Fan / Spiral Wall / Gatling Detonator / スペシウム弾頭弾 / ファンタム・アビエイション / フェニックスキャノン / フェニックス・フェノメノン / ガンクルセイダーMX（三连装 Spacium 弹头发射器）等；**并由此得知电击型米克拉斯（エレキミクラス）外观与米克拉斯相同**（其条目「ミクラス (ウルトラ怪獣)」）。
- 中文维基「超人力霸王梅比斯」<https://zh.wikipedia.org/wiki/超人力霸王梅比斯>：名称中文对照。
- CBC WEBメビナビ 第1话 <https://hicbc.com/tv/mebius/webmebinavi/001.php>：只确认「ＧＵＹＳガンクルセイダー」文字与队长机火焰涂装设定，无图片。

### 2.6 未取得的官方素材（缺口）

- **Gun Crusader / Gun Crusader MX（十字号）官方商品图或设定图**：万代商品目录未检出该机商品；CBC GUYS 页只有 Gun Phoenix / Winger / Loader / Booster。因此 `spacium_warhead_volley` 没有机型入画。
- **官方单体“斯卑修姆弹头弹”造型图**：未取得；`meteor_spacium_missile` / `spacium_warhead_volley` 的弹体是简化的通用演出形（银白/蓝鼻/蓝焰的带尾焰弹形），不是官方弹体设定。
- **Phoenix Nest 飞行形态 / 凤凰加农炮 / 凤凰现象官方设定图**：未取得；只取得 DX 玩具底座形态官方商品图。`phoenix_cannon` / `meteor_phoenix_miracle` 画的是该官方底座形态 + 程序演出，不是飞行形态的官方造型。
- **“流星技术解禁钥”实物**：官方设定中流星技术是“使用许可（由上層批准，1 分钟限制）”，不存在“解禁钥”道具。本批用官方 DX ガイズメモリーディスプレイ（含官方插入胶囊）作为装置主体 + 程序蓝橙光环，未虚构钥匙造型。

---

## 3. 生成 / 编辑流程与种子

### 3.1 纯背景（ComfyUI，当前已确认可用：GET /system_stats HTTP 200；Z-Image `fx_zimage_api.json`）

- 工具：`node tools/kaito-card-bg.mjs "<prompt>" <outName> <seed> 1216 640` → `assets/raw/<outName>.png`（与 DASH 批次同一 ComfyUI 工作流；仅生成纯背景/纯光效，无主体）。
- 6 张背景（种子即 `assets/raw/mirai_bg_*.png`；成品里按需 flip / zoom / crop / 调色）：

| 文件 | seed | prompt（英文原文） |
|---|---:|---|
| `mirai_bg_orbit.png` | 20261235 | Empty deep space background, view over the curved blue-lit horizon of Earth, dark starfield and faint cyan nebula, cinematic lighting, no spacecraft, no people, no objects, no text, no logo |
| `mirai_bg_cobalt.png` | 20261231 | Empty deep cobalt blue nebula sky, scattered stars, faint warm orange rim glow low near the horizon, cinematic science fiction backdrop, no spacecraft, no people, no objects, no text, no logo |
| `mirai_bg_twilight.png` | 20261232 | Dusk sky above layered clouds, deep cobalt blue upper sky fading to warm orange afterglow at the horizon, dramatic clouds, cinematic, no spacecraft, no people, no objects, no text, no logo |
| `mirai_bg_storm.png` | 20261233 | Dark thunderstorm sky, distant lightning bolts, heavy clouds lit electric blue and warm orange, cinematic science fiction backdrop, no spacecraft, no people, no objects, no text, no logo |
| `mirai_bg_flame.png` | 20261234 | Dark navy night sky filled with swirling golden orange fire clouds and embers, dramatic phoenix sunrise glow, no birds, no spacecraft, no people, no objects, no text, no logo |
| `mirai_bg_tech.png` | 20261236 | Abstract sci-fi energy core chamber interior, dark navy metal background with glowing cyan and orange circular energy rings and volumetric light rays, no people, no spacecraft, no text, no logo |

> 披露：`mirai_bg_flame.png` 虽然 prompt 写了 `no birds`，Z-Image 仍画出了一只**火焰凤凰**作为背景中心（属 AI 生成的效果背景，不是官方凤凰造型或任何武器设计）；用于 `phoenix_strike`、`meteor_phoenix_miracle` 的火焰氛围。如不接受 AI 火焰凤凰背景，应重出纯抽象火焰云背景。

### 3.2 官方图抠图（仅去除底图 / 商品照里的地勤与附件）

- 工具：`rembg`（u2net，首次使用自动下载 176MB 模型）+ Pillow/NumPy；`tools/mirai-card-art.py --cutouts`。
- 方法：本地模型得到 alpha → **只保留最大连通域**（生长 2px 保留软边）→ 裁到 bbox。这样去掉了 Gun Winger / Gun Loader 商品照里的两名地勤小人、Phoenix Nest 照片里的地勤与拖车、Memory Display 图左下两个独立胶囊（只保留装在机器上的那一颗）。**没有生成或重绘任何官方像素**。
- 抠图缓存（`assets/raw/mirai_cut_<name>.png`，RGBA）：
  `winger`(498×271)、`loader`(491×373)、`booster`(508×358)、`striker`(493×316)、`nest`(480×333)、`memdisp`(339×375)、`mebius_brave`(230×521)、`miclas`(290×542)、`windom`(323×549)、`firewindom`(183×308)、`mebius`(481×1077；仅对照用，未入成品)。

### 3.3 合成与成品参数

- 脚本：`tools/mirai-card-art.py`（复用了 `tools/kaito-card-art.py` 里已验证的绘图函数：add_beam / add_flare / add_ring / add_crescent / add_arc / add_speed_lines / add_exhaust / add_missile 等，外加 symbol_infinity / spiral_arc / lightning / shock_rings 等新 helper）。
- 母版 1500×800：载入背景 → 程序画光束/环/粒子 → 贴官方抠图（只缩放、旋转、整体对比/明暗/色调一致 + 轮廓光）→ 叠加特效 → 暗角/轻度对比。
- 成品：`master.resize((375,200), Image.BOX)` → `ImageEnhance.Color(1.12)` / `Contrast(1.06)` → `quantize(colors=40, method=MEDIANCUT).convert("RGB")` → PNG。全部 19 张断言 `size==(375,200) & mode=="RGB" & len(getcolors())==40`。
- 母版 `assets/raw/mirai_card_<id>_master.png` ×19、抠图 ×11、背景 ×6 作为 gitignored 工作缓存保留（与 kaito 批次相同，可用于重跑 `tools/mirai-card-art.py`）。**没有 AI 生成或 AI 编辑任何机体 / 奥特曼 / 怪兽像素**；ComfyUI 只生成了 6 张背景。

### 3.4 复现

```powershell
# 背景（ComfyUI 可用时）；prompt/seed 见上表
node tools/kaito-card-bg.mjs "<prompt>" mirai_bg_<name> <seed> 1216 640
# 抠图（需要 assets/ref/mirai_shingo，出完已删；只有想重做抠图时才需按 §2 URL 重新下载）
python tools/mirai-card-art.py --cutouts
# 19 张合成（只需要 assets/raw/mirai_cut_*.png 与 mirai_bg_*.png）
python tools/mirai-card-art.py
python tools/mirai-card-art.py --sheet
```

---

## 4. 自检（证据文件）

- `VERIFICATION.md`：19 行逐一列出存在 / 尺寸 / mode / 颜色数 / 字节 / sha256 / `data/cards.json.art` 一致（YES）。**结果 PASS，19/19；全部 375×200、RGB、40 色；data 中 19 条 art 都是 `assets/art/cards/<id>.png`**。`sha256.txt` 为逐文件哈希。
- `batch_contact_sheet.png`：19 张成品 2× 最近邻总览（同时检查同批风格/背景统一：深蓝/青空冷调 + 青白光线 + 金色 METEOR 粒子/橙色火焰，与 DASH 批次同属“官方抠图 + 电影感天空 + 高对比光效 + 40 色像素化”风格）。
- `compare_<id>.png` ×19：左为**官方参考图**（开发期临时文件，现内嵌在 compare），右为成品 2× / 1× / 58px UI 预览，附来源/披露说明；`spacium_warhead_volley` 的左侧明确写“无合格官方参考入画 / Gun Crusader MX 官方图未取得 / 弹体为通用演出形”。
- 逐张肉眼检查：无残留地勤/额外人物；抠图主体是预期的官方机体/角色/怪兽；背景无其他机体或人物；无文字叠字（官方商品图上原本的 G-WGR / G-LRD / G-BST / CREW-GUYS 编号是官方图自带，保留）；卡片在 58px 高时主体/光效仍可辨识。
- 与同批/同系列比对：机体配色（红白黑黄/金）与官方商品图一致；人物/怪兽外形与官方参考一致；没有改涂装或加装武器结构。

---

## 5. 逐卡来源、演出与自检

> 所有“光束/电弧/光环/尾焰/爆炸/碎块/残影”等均为程序合成的卡面演出；下方只列每张的具体内容与来源对应。

1. **rapid_fire_cannon · 速射机炮** — 主体：Gun Winger 官方商品图（`bandai_winger.jpg`）。演出：从机首两侧 Beak Vulcan 位置打出两条主弹道 + 交错高亮曳光弹、炮口闪焰、左侧远处着弹光；`cobalt` 背景。自检：官方机首红/白/黑 + G-WGR 标记保留，无地勤小人（已从抠图去掉）；游戏 4 段伤害未按字面画 4 发（连射弹幕，不数数）。
2. **pulse_ray · 脉冲射线** — 主体：Gun Loader 官方商品图。演出：机首 Variable Pulser 的蓝白重粒子光束（金/青脉环）、炮口核心爆闪、光束尾端脉冲环；`cobalt`（zoom 1.16）。自检：G-LRD + 火焰涂装保留，无地勤/其他机。
3. **gatling_detonator · 加特林引爆器** — 主体：Gun Booster 官方商品图。演出：6 道青白细光束（按卡面“六道光线”），源点为官方照片可辨的机首两侧 + 翼下四炮的大致位置；`orbit` 背景。自检：六道光束可数、机体黄翼/红白涂装完整、无多余人物；炮口位置为基于商品图的视觉近似（官方六炮精确口位没有设定图）。
4. **brave_crusher_ray · 英勇粉碎射线** — **【旧版·已废弃，见 §10】** 主体：Bandai ウルトラヒーローシリーズ2006 05 メビウスブレイブ 官方软胶商品图（手里的黄色光刃是商品附带件）。演出：光刃点放光、青白主射线 + 金橙外晕、金色 ∞ 光环、粉碎环、粒子；`cobalt` 翻转。自检：勇者形态的红/金线/白花纹、彩色计时器、骑士气息与官方参考一致。**风险**：中文卡名“英勇粉碎射线”未在官方资料中找到逐字对应招式；仅按“勇者形态 + 光刃射线”做合理映射（可能对应 ブレードシュート 等），不是官方中文名。**用户 2026-12-18 明确此卡为雁-强袭凤凰号机体光束，已按 §10 重绘，不再是梦比优斯。**
5. **phoenix_strike · 凤凰强袭** — 主体：Gun Phoenix Striker 官方 DX 三机合体商品图（红白火焰涂装、三机特征保留）。演出：机尾三处推进火焰、机首金色闪光、两道金橙凤凰翼弧光、环形光、`flame` 翻转 + 放射光。自检：三机合体外形/涂装与官方图一致，无闲杂人；火焰翼弧为程序演出，不是官方招式设定。
6. **miclas_brute · 米克拉斯蛮力** — 主体：Bandai ウルトラ怪獣シリーズ 55 ミクラス 商品图（牛角、面部、毛皮纹、体型保留）。演出：左拳前冲弧、冲击波 + 爆炸碎块、速度线、`twilight` 翻转；自检：官方造型一致，无其他怪兽/人物。
7. **miclas_brute_shock · 米克拉斯蛮力电击** — 主体：同上（**电击型米克拉斯 エレキミクラス 官方外观与普通米克拉斯相同**，据日文维基「ミクラス (ウルトラ怪獣)」）。演出：双臂拳头放电、青白电弧/分叉、电场环、`storm` 背景。自检：外观无擅自改造（未把牛角/颜色改掉），电弧为程序演出。
8. **windom_beam · 乌英达姆光束** — 主体：Bandai ウルトラ怪獣シリーズ 124 ウインダム 商品图（银色、铆钉甲、头部尖角与红色额灯）。演出：额头红点处的蓝白激光 + 同轴脉冲环、`cobalt`。自检：外形与官方软胶一致；**Windom 124 是 2020《Z》版软胶**，设计沿用经典温达姆（与 Mebius 期同型），已披露；未用 2006 版软胶实拍（未取得）。
9. **windom_flame · 乌英达姆火焰放射** — 主体：CBC 官方怪獣図鑑 p006 ファイヤーウィンダム 剧照（242×323，**低清**，官方剧中照；图里抬起的红色物件是原剧照的装置，抠图一并保留，已从 compare 可见）。演出：口部橙金火焰射流、分叉火舌、热环、`storm` 翻转 + 暖色。自检：火焰温达姆银色身体/红纹/头角能辨；低清导致面部细节偏软。旁注：副参考用官方 Windom 124 图核对同型。
10. **meteor_spacium_missile · 流星技术·斯卑修姆弹头导弹** — 主体：Gun Winger 官方商品图翻转 + 程序弹体（`add_missile`，银白弹身/蓝鼻/蓝焰/卷曲尾迹 + 蓝色脉冲环 + ∞ 蓝环 + 金色 METEOR 粒子），自运输舱位置发射；`orbit` 背景。自检：机体为官方图、朝向右飞；**弹体为通用演出形，不是官方“斯卑修姆弹头弹”设定造型**（披露）；compare 另嵌入 CBC 官方 Winger 机动模式剧照（低清）。
11. **meteor_blinger_fan · 流星技术·布灵格扇** — 主体：Gun Loader 官方商品图。演出：左侧 6 片青白/金弧光扇叶 + 7 道螺旋风带 + 外环、青色粒子；`cobalt` 背景。自检：Gun Loader 完整无改造；扇叶为程序效果；compare 含 CBC 官方 Loader 机动模式剧照（206×119 交叉核对）。
12. **meteor_spiral_wall · 流星技术·螺旋防御墙** — 主体：Gun Booster 官方商品图。演出：围绕机体的大型青/金椭圆护盾环、螺旋弧带、左侧来袭光束与偏折弧、命中点光；`orbit` 翻转。自检：机体涂装/结构保留；护盾为程序效果；compare 含 CBC 官方 Gun Booster 低清剧照。
13. **meteor_phoenix_miracle · 流星技术·凤凰奇迹** — 主体：Phoenix Nest 官方 DX 商品图（**底座形态**）。演出：`flame` 背景（含 AI 火焰凤凰）+ 全屏金色放射光 + ∞ 环 + 上升光柱 + 粒子。自检：Nest 建筑结构/塔楼/红色围栏与官方商品图一致。**风险**：官方飞行形态与“フェニックス・フェノメノン”的造型/炮口未取得，画面不等于官方飞行形态（披露）。
14. **spacium_warhead_volley · 斯卑修姆弹头弹齐射** — **无任何官方机型/弹体像素入画**；三枚程序弹体 + 蓝白尾迹/脉冲环从画面左下向右上齐射；`cobalt` 翻转。自检：设计规格/构图/色彩/40 色达标；但**“与参考相符”不成立（无参考）**——compare 左侧明确空白警告，这是本批最高风险项。对应十字号（Gun Crusader MX）与斯卑修姆弹头弹的官方图需要补充；如严格按“找不到官方参考=blocked”，请把本张计 blocked/待补。
15. **twin_rapid_cannon · 联装速射机炮** — 主体：Gun Loader 官方商品图。演出：从尾部双联旋回机炮（官方图上的两枚红色炮口，Double Gun Launcher）射出两条主弹道 + 散乱短曳光；`orbit` 背景。自检：双联炮口与机体一致，两条弹道可数，无闲杂人。
16. **phoenix_cannon · 凤凰加农炮** — 主体：Phoenix Nest 官方 DX 商品图（**底座形态**）。演出：顶部炮口（**演出假设位置**）发出金白巨幅炮击光束、炮口爆闪、椭圆冲击环、`twilight` 翻转。自检：Nest 建筑与官方商品图一致。**风险**：官方主炮在飞行形态，官方图未取得，画面底座形态与炮口位置为演出假设。
17. **meteor_unlock · 流星技术解禁** — 主体：官方 DX ガイズメモリーディスプレイ 商品图（含装上的胶囊；两个独立胶囊已抠掉）+ `tech` 背景 + 蓝/橙同心环、∞ 环、上升光柱、粒子。自检：装置与官方图一致，无人物；“解禁钥”非官方实物，未虚构钥匙（披露）。
18. **meteor_rearm · 流星技术二次解禁** — 主体：同一官方 Memory Display（位置/角度不同）+ `tech` 翻转放大 + **双环系统/第二充能核心** + 橙金电弧 + 粒子。自检：与 unlock 可区分（双环+左侧充能核心+橙色为主），装置仍是官方图；“二次解禁”没有对应官方实物造型（披露）。
19. **phantom_flight · 幻影飞行** — 主体：Gun Winger 官方商品图 1 实 + 3 渐淡残影（透明度/冷色偏） + `twilight` + 4 道绕流弧、尾喷蓝焰、速度线、粒子。自检：机体为官方图、残影是同一官方抠图的程序叠层，不是重画；compare 含 CBC 官方 Winger 机动模式剧照交叉核对（ファンタム・アビエイション 为官方设定名）。

---

## 6. 风险与未覆盖（需要 lead / QA 决策或后续补材）

1. **`spacium_warhead_volley`（最高风险）**：十字号 = Gun Crusader / Gun Crusader MX 的官方图未取得；三枚弹体是通用程序演出形、不是官方单体设定。若按“不得自由设计武器造型”的最严口径，本张应计 **blocked（缺官方 Gun Crusader MX 商品图/设定图 + 官方斯卑修姆弹头弹造型图）**，当前图已在正式路径，请 lead 决定是否撤下或接受披露。
2. **`meteor_spacium_missile`**：弹体为通用演出形（同上缺官方弹体设定）；Gun Winger 的官方运输舱与机体部分成立。
3. **`phoenix_cannon` / `meteor_phoenix_miracle`**：只找到 Phoenix Nest 官方**底座形态**商品图；未取得官方**飞行形态**、主炮炮口、**フェニックス・フェノメノン** 造型。当前画面为“官方底座形态 Nest + 程序炮击/光辉”，不是飞行形态设定画；炮口位置为演出假设。
4. **`meteor_unlock` / `meteor_rearm`**：“解禁钥”是 content 报告的建议用语，原著无此实物；画的是官方 DX GUYS Memory Display + 程序光环，**不是钥匙造型**。二次解禁也无官方专属视觉，靠双环/双核心/不同配色区分。
5. **`brave_crusher_ray`（旧版风险已由用户口径解决）**：`英勇粉碎射线`是用户/内容给出的卡名；按用户 2026-12-18 指示，它属于**雁-强袭凤凰号的机体光束**，不再是梦比优斯技能。已用 Gun Phoenix Striker 官方透明图为机体主体重绘（§10）。官方 Gun Phoenix Striker 没有逐字叫「英勇粉碎射线」的招式图；光束的炮口/颜色/形态为程序演出（发射点为官方图机首前端，方向沿机首轴）；若验收要求逐帧招式画面，需另补官方剧照/设定图。
6. **`windom_flame`**：唯一可用的官方 Flame Windom 图像是旧官网 242×323 低清剧照，抠图放大到 375×200 后细节偏软；且该剧照中角色抬起的红色道具一并保留在抠图里。官方高清设定图/商品图未取得。
7. **主体来源的共性限制**：机体/怪兽/勇者形态主体均来自**官方授权玩具商品图**（Bandai 2006 UHS / ガイズマシンシリーズ等），不是剧中皮套照/官方设定画，可能有玩具涂装/比例差异（如 Gun Booster 商品图色彩更鲜亮、Windom 124 为 2020 版软胶、Windom 微侧站姿）。Mebius 官方透明立绘仅用于 compare 对照，未入成品。
8. **AI 背景**：6 张背景由 Z-Image 纯文生图；其中 `mirai_bg_flame.png` 出现了 AI 火焰凤凰鸟（prompt 要求 no birds 但未遵守），用于 2 张凤凰题材卡作为效果背景，属于生成式效果不是官方造型；如不接受可换纯火焰云背景重出。
9. **效果造型均为演出**：脉冲环数、光束颜色/走向、风扇叶数、六道炮口精确位置、护盾形状、残影数量等均非官方设定；这是沿用 DASH 批次“官方主体抠图 + 程序光效”的已验收口径。卡的玩法效果（4 段伤害、6 次光线、3 层加速等）没有被用来硬性限定图中数量。
10. **没有重绘/改造官方主体**：没有 AI 编辑/生成任何机体、奥特曼、怪兽；没有使用 `comfy-edit` 改背景（用的是 rembg 抠图 + 程序合成背景）。所有官方原像素仅缩放/调色/加轮廓光。未对主体使用 img2img。
11. `data/**` 未改；19 张卡面数据已由 content 接线，无需本批额外接线。没有跑引擎/平衡/浏览器测试（非美术权限范围）；只做了图像规格 + data.art 字段只读一致性检查。

---

## 7. 临时文件清理情况

- 已删除 `assets/ref/mirai_shingo/`（整目录，17 个开发期官方参考临时拷贝）→ 原始参考 URL 见 §2，参考图仍内嵌在 `compare_<id>.png` 中；**只剩 2 个与本批无关的 assets/ref 既有目录（cardart-mat-tac-zat、codex-characters），未触碰**。
- 已删除本批在 `.tmp/` 下的抓取页、坐标网格、预览拼版、临时脚本（bandai/、cbc*/、cutgrid*/、grid*/、wiki/、mirai_preview*/、mirai_cut_sheet、m78 探测输出、bing 搜索页、verify/prev 脚本等）。
- 已删除 `tools/__pycache__/`（此前 git status 的未跟踪项；含 kaito-card-art / mirai-card-art 的 .pyc）。
- 保留（交付/复核用）：`assets/art/cards/<19 id>.png`、`card_art_samples/mirai-shingo/`（SOURCES.md、VERIFICATION.md、sha256.txt、batch_contact_sheet.png、compare_*.png ×19）、`tools/mirai-card-art.py`。
- 保留（gitignored 工作缓存，与 kaito 批次同规则）：`assets/raw/mirai_cut_*.png` ×11、`assets/raw/mirai_bg_*.png` ×6、`assets/raw/mirai_card_<id>_master.png` ×19。`assets/raw/` 已 gitignore，不进交付。
- 未执行 git add / commit / push；未触碰别人正在修改的 data/js/tests/docs 文件。

## 8. 本批新增文件清单

- `assets/art/cards/`：19 个新 PNG（见 §1）。
- `card_art_samples/mirai-shingo/`：`SOURCES.md`、`VERIFICATION.md`、`sha256.txt`、`batch_contact_sheet.png`、`compare_<id>.png` ×19。
- `tools/mirai-card-art.py`（新，约 1000 行；抠图 + 19 张配方 + 对比表/总览生成）。
- `assets/raw/mirai_*`（gitignored，见 §7）。

## 9. 建议（未改共享文档）

- 在 knowledge/美术管线节补一行：MIRAI-SHINGO-ART-01，19 张全入正式路径，来源 `card_art_samples/mirai-shingo/SOURCES.md`；披露 Gun Crusader MX / Phoenix Nest 飞行形态 / 官方弹体图缺口。
- acceptance 脚本里“art 文件存在性”现在应会显示 `19/19 新卡 art 文件已存在`；美术口径上的待补请以本文件 §6 为准。

---

## 10. 2026-12-18 重绘记录：`brave_crusher_ray`（CARD-REDRAW-BRAVE-CRUSHER-01）

- **用户口径**：“调整强袭凤凰号的英勇粉碎射线是机体光束不是梦比优斯的技能”。旧版画面主体为梦比优斯勇者形态本人（Bandai 软胶商品图 + 光刃射线 + ∞ 光环），**不符合，已废弃**。本卡数据归属 `gan_strike_phoenix`（data/config.json：`name = 雁-强袭凤凰号`, `tier 4`, `desc = 雁系列的强袭凤凰号，由火焰乌英达姆协战；以英勇粉碎射线和凤凰强袭作战。`, `special = [brave_crusher_ray, phoenix_strike, meteor_unlock]`, `art = assets/art/gan_strike_phoenix.png`）——重绘主体为对应的 **Gun Phoenix Striker（ガンフェニックストライカー，三机 DX 合体）**。
- **旧版备份**：`card_art_samples/redraw-brave-crusher/before_brave_crusher_ray.png`（sha256 `73b0c85692cccc2312dd04bf1a694b27f17ea044c16e8c967c398c557d039ced`，34564 bytes；= 旧正式图，逐字节一致）；旧 compare 备份 `legacy_compare_brave_crusher_ray.png`。旧版所用的 `bandai_mebiusbrave.jpg` / `m78_mebius.png` / `mebius_brave` 抠图不再进入本卡新画面。
- **新主体官方参考**：**Gun Phoenix Striker 官方透明图** — Fandom Ultraman Wiki `File:Gun_Phoenix_Striker.png`（原图直链 <https://static.wikia.nocookie.net/ultra/images/c/ca/Gun_Phoenix_Striker.png>，4160×2704 RGBA；Bandai DX 商品图；与 `card_art_samples/mech-images/SOURCES.md` §36 的 `gan_strike_phoenix` 机体卡同一来源、同一合体形态；`assets/art/gan_strike_phoenix.png` 也由此图裁切/机库合成）。本次重绘时该官方图已在仓库 `assets/raw/mechgap/cut_gan_strike_phoenix.png`（4160×2704 RGBA，已去背），另存 1600×1040 等比缩小 RGBA 缓存 `assets/raw/mirai_cut_striker_hr.png`；不使用 AI 生成/重绘任何机体像素，也未镜像。
- **炮口 / 光束依据**：官方透明图的机首（座舱 + 红黑机首 + 机首探针）在画面右下；1600×1040 抠图坐标的机首尖点约 (1560,1010)、机身中轴点约 (1067,533)。新配方 `tools/mirai-card-art.py::card_brave_crusher_ray` 只把官方本体**旋转 +28°**（机首朝右，完整保留 G-WGR / G-LRD / G-BST 三机识别与红白黄火焰涂装），并把光束发射点设在机首最前端 `to(1560,1010)`，方向沿机身中轴 `to(1067,533)→to(1560,1010)` 朝画面右侧（略偏下）射出；**不是从机尾/尾部喷口发出，也不再有梦比优斯人物或 ∞ 符号**。旧版 `mebius_brave` 分支已从配方移除。
- **画面演出（程序合成）**：`cobalt` 深蓝星空（与同批一致）+ 速度线；机首炮口爆闪；金白外晕 + 青白中层 + 白热芯的强光束；沿光束轴的能量冲击环；两侧金色凤凰翼状流光；火花/光片/粒子。未新增/改造机体或武器结构（光束为卡面演出，不代表官方逐帧招式）。
- **新图规格**：`assets/art/cards/brave_crusher_ray.png` — **375×200 / RGB PNG / 精确 40 色 / 无透明**，**35445 bytes**，sha256 **`f22c5ceb163a69f488d45bf5ff7b4380b995804145293d3bffa827ce1481c131`**。
- **同批记录更新**：`compare_brave_crusher_ray.png`（左：官方 Gun Phoenix Striker 透明图；右：新成品 2× / 1× / 58px）；`batch_contact_sheet.png`（用同脚本版式重生，换成新图）；`VERIFICATION.md` 第 4 行更新为新字节数/hash；`tools/mirai-card-art.py` 的 `card_brave_crusher_ray` 配方与 `CARD_META` 已改为新主体；`tools/cardart-brave-crusher-redo.py` 生成对比/总览/更新规格记录。
- **独立前后对比**：`card_art_samples/redraw-brave-crusher/compare_before_after.png`（旧梦比优斯 vs 新强袭凤凰号）；`before_brave_crusher_ray.png`、`legacy_compare_brave_crusher_ray.png` 同目录留档（另含 `SOURCES.md` 简短索引）。
- **自检**：新图为 375×200 / RGB / 40 色；目视仅官方 Gun Phoenix Striker 机体（无人物、无梦比优斯、无 ∞），机首朝右，光束从机首前端向右/右下射出，和 `assets/art/gan_strike_phoenix.png` 的官方机体/涂装/三机标识一致；背景/色系与同批深蓝星空统一。只改了本卡正式图；未改卡名/数据/数值/其他卡图（其余 18 张同一批的图未动）。
- **临时文件**：本轮生成的 `.tmp/striker_*`、`.tmp/brave_new_*`、`.tmp/gsp_*`、`.tmp/make_hr_cut.py`、`.tmp/striker_grid.py` 等草稿、`tools/__pycache__/` 已在收尾清理；`assets/raw/mirai_cut_striker_hr.png`（1600×1040 官方抠图缓存）与 `assets/raw/mirai_card_brave_crusher_ray_master.png`（新母版）保留为 gitignored 工作缓存；`assets/raw/mechgap/` 属其他任务现有缓存未动。
- **未覆盖 / 披露**：`英勇粉碎射线`是用户/内容命名，官方 Gun Phoenix Striker 没有逐字同名的招式图（官方最大武器为全炮门齐射的“Variant Smasher”）；本卡用“机首向前的机体强光束”表现，发射点为官方图机首前端、方向沿机首轴，光束颜色/冲击环/翼状流光为程序演出假设。若验收要求逐帧官方招式画面，需另补官方剧照/设定图。
