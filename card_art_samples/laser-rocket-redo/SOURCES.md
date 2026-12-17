# 激光炮火箭 / laser_rocket · 卡图重做（2026-12-17）

- 持有者：T4 爱罗二号（`mat_airo2` / MAT Arrow 2）特有卡；卡牌效果：先 12 光线、再 8 火力，两段独立结算可分别触发机体协战。
- 触发：用户反馈旧版卡图“太难看了”，要求重新做。
- 结果：`assets/art/cards/laser_rocket.png` 替换为新版，**375×200 / RGB / 精确 40 色 / 无透明 / 无文字**；旧图与旧对比表备份在本目录（`legacy_laser_rocket.png`、`legacy_compare_laser_rocket.png`，旧图 sha256 `c9d25079…` = 旧 SOURCES 记录）。
- 自检对比表：`compare_laser_rocket.png`（同时更新 `card_art_samples/mat-tac-zat/compare_laser_rocket.png`）；过程稿：`step1_official_on_bg.png`（官方机体 + 纯背景）、`step2_i2i_refined.jpg`（img2img 统一光影）、`master_1536x832.png`（加完光效的母版）、`zimage_storm_bg.png`（纯背景）。
- 实际游戏内截图：`shots/laser-rocket-redo/ui-battle-hand.png`（T4 爱罗二号手牌中的「激光炮火箭」新卡面，与普通「激光炮」同屏）。

## 来源（官方参考）

- 机体：`MAT-ARROW-2.png`（780×541 RGBA，MAT Arrow 2 官方透明渲染）。从 Fandom Ultraman Wiki 原直链重新下载（2026-12-17）：
  - 文件页 <https://ultra.fandom.com/wiki/File:MAT-ARROW-2.png>；原图 <https://static.wikia.nocookie.net/ultra/images/c/cb/MAT-ARROW-2.png>
  - 实际下载为 WebP（扩展名 .png）；保留在 `assets/ref/cardart-mat-tac-zat/`（`assets/ref/` 不入库），证据转 PNG 为 `official_render_MAT-ARROW-2.png`；sha256（下载字节）`5fcbb3429815035f9c8a241922b84e67a5c7196f20bc9088cfdccdce156e44e4`。
- 交叉核对：`MAT_Arrow_2_HD_003.png`（1794×1230 官方剧照；同样为 WebP）。证据转 JPG `official_still_MAT_Arrow_2.jpg`；sha256（下载字节）`bb3292d1e8c1307c95b3b315ec555772bd7a2a3eaea18c5dc6b6ec911d2d25c9`。
  - 文件页 <https://ultra.fandom.com/wiki/File:MAT_Arrow_2_HD_003.png>；原图 <https://static.wikia.nocookie.net/ultra/images/2/2d/MAT_Arrow_2_HD_003.png>
- 商品/设定核对：BANDAI 2008-01「HDM ウルトラ超兵器 -Monster Attack Team編-」第 2 弹「マットアロー2号」（Bandai 商品页 <https://www.bandai.co.jp/catalog/item.php?jan_cd=4543112505859000>；商品列表 <https://www.bandai.co.jp/candy/products/2008/50585.html>）。半圆形主翼、内置垂直起降风扇、单发大尾喷口、白/红涂装；激光炮为左右主翼外挂（替换火箭弹荚舱）。文字核对：日文 Wikipedia「帰ってきたウルトラマン」、pixiv 百科「マットアロー2号」。旧 SOURCES 的记录继续有效；本次没有再改动机体设定来源。

## 制作流程

> 旧版是“官方透明渲染直接贴到程序合成背景 + 程序光效”，结果机体过大、红色平涂发亮、左下光束糊成白团。新版改用 **Z-Image 重绘背景/光影 + img2img 统一官方机体质感 + 重做清晰可读的武器与爆炸**，并用 1536×832 母版，最后才降到 375×200。

1. **纯背景（Z-Image 文生图，无机体）**
   - 工具 `tools/kaito-card-bg.mjs`（`fx_zimage_api.json`），seed `20261217`，1536×832：
   - prompt：`Wide cinematic digital painting of a dark indigo storm sky at night above a distant ocean, towering cumulonimbus clouds, deep navy and teal, faint lightning glow on the horizon, scattered stars and soft blue nebula, cold blue rim light, dramatic moody atmosphere, no aircraft, no people, no text, no objects, pure background painting`
   - 产物：`assets/raw/laser_rocket_bg_a.png`（sha256 `4fb932dfb23d63220b5f66b7a9b406e258b58f9da84cae5cdf68e235fd88b0a7`；JPEG 字节保存为 .png，已转存 `zimage_storm_bg.png`）。
2. **全图纯文生图草稿（已弃用，不进入成品）**
   - 同样用 Z-Image 直接生成完整战斗部插画（`assets/raw/laser_rocket_full_a.png`，sha256 `279bb5d2a3fcb9d01a33ce1cec921ebc70594954000a40c9bdd3423294d68d7f`；预览 `rejected_text2img_generic_jet.jpg`）。
   - 问题：画面漂亮，但生成的是**普通双垂尾战机**，不是 MAT Arrow 2（半圆翼/方框尾架不对）。“官方机体不得被自由替换”是本项目美术底线，故弃用；只把它的云层/光影风格作为方向参考。
3. **官方机体 + 纯背景基底**（脚本逻辑见 `tools/cardart-laser-rocket-redo/make-base.py`）
   - 读取官方透明渲染（RGBA，裁到 alpha 边界，780×541），等比放大到宽 800，顺时针旋转 4°，贴到背景 `(700,50)`；背景亮度 ×1.02；机体色彩 ×0.98、对比 ×1.08、亮度 ×0.97、R×0.96 / B×1.05（让米白偏冷、红条稍沉）。
   - 产物：`assets/raw/laser_rocket_base_a.png`（1536×832，sha256 `5b708d630e0d89da2937855b983f97c016b46212d758ea968bb5c78a697e5ec6`；证据副本 `step1_official_on_bg.png`）。此时还是“官方图贴背景”的合成感，交给下一步统一。
4. **img2img（Z-Image，0.55 denoise，8 steps，cfg 1，seed 20261217）**
   - 输入 `step1_official_on_bg.png`；用 `tools/cardart-laser-rocket-redo/img2img.mjs`（LoadImage → VAEEncode → KSampler；`fx_zimage_api.json` 结构，denoise 0.55）。
   - prompt：`Cinematic sci-fi card illustration, no text, no watermark: the white and red MAT Arrow 2 VTOL fighter with two huge semicircular disc wings and a tall rectangular box-like tail frame, banking through a dark indigo stormy night sky above the ocean; twin brilliant cyan-white laser beams fire from under its wings diagonally toward the lower left; three orange-white rockets with glowing white-orange exhaust streak from underwing pods toward the lower left; an orange explosion glow on the horizon reflects on the aircraft; cold blue rim light, glowing storm clouds, lightning, sparks, lens flare, dramatic dynamic lighting, detailed painted mecha concept art`
   - 产物：`assets/raw/laser_rocket_i2i_a.png`（sha256 `57b9564ae81750e70a1a5fad7ad3a3ca11c661c64e0a1ea2c07149385e0e3cb4`；证据 `step2_i2i_refined.jpg`）。
   - 效果：云层变成统一的绘画风格、机体有蓝边光和环境反光、米白/红涂装有明暗层次。**注意：img2img 对官方机体表面做了重绘（舱盖、面板、红色条带边缘有变化），并非逐像素官方原图；这是本次为改善观感做的取舍，已向用户说明。** 机体结构/半圆翼/方框尾架/红白涂装仍以官方渲染为基底，未用纯文生图另造机体。
5. **程序合成武器与爆炸**（`tools/cardart-laser-rocket-redo/effects.py`，Pillow/NumPy）
   - 两个机翼下方发射点（左内翼 (806,462)、右内翼下 (1008,545)）→ 左下目标：两道青白激光（白核 + 蓝青辉光 + 细亮芯）；发射口小 flare。
   - 三枚火箭从机翼下发射（(800,495)/(880,522)/(950,552)），沿二次贝塞尔弧线飞向左下 (430,690)/(525,735)/(630,790)，尾部橙白尾焰 + 白/灰弹体 + 红鼻锥 + 深色尾翼；弹体为简化演出，不代表官方单体精细设定。
   - 命中爆炸：主爆点 (152,712) 半径 82；落点 (505,742) 半径 54、(650,790) 半径 36；橙黄白分层辉光 + 不规则星芒 + 火花；海面/云层加暖橙反光。
   - 画面无文字、无水印、无角色/怪兽。
   - 母版：`assets/raw/laser_rocket_redo_master.png`（1536×832，sha256 `6b75107a123e66cf8c8cc7f7c985fe9e614e3126cbb6f0d7da8f448f35966293`；证据 `master_1536x832.png`）。
6. **成品**：母版 `BOX` 缩到 375×200 → Color ×1.08 / Contrast ×1.06 → MEDIANCUT 量化 40 色 → RGB PNG。
   - `assets/art/cards/laser_rocket.png`；375×200 / RGB / 40 色 / 无透明 / 无文字；**sha256 `a87517978afc8588098d83209d043d926c28433fabe458c0aa3816034cbeda54`**。
   - UI 58px 预览在对比表内（109×58 LANCZOS + 2× 最近邻）；裁剪构图在 58px 下仍能辨认白红机体、双激光与橙白火箭尾焰。

## 旧版问题与新版改动（对照）

| | 旧版 | 新版 |
|---|---|---|
| 机体 | 官方渲染直接贴程序云背景，占满画面 430×?，偏亮偏平 | 官方渲染经 img2img 统一光影；占画面约 60%，留出光束/火箭空间 |
| 红色 | 高饱和纯红大色块 | 保留红白但加明暗与纹理，红色稍沉、米白偏冷 |
| 激光 | 机首几道宽白束 + 大 flare，左下过曝成一团 | 左右翼下两道青白细束 + 细芯/蓝辉光，端点明确 |
| 火箭 | 仅 3 道很细的橙尾焰 + flare，弹体几乎不可见 | 3 枚有白/灰弹体、红鼻锥、尾翼的火箭，尾焰 + 三处命中爆炸 |
| 背景 | 程序合成暗蓝云（较平） | Z-Image 暴风海夜（积雨云、闪电、海面反光） |
| 构图 | 机体几乎贴边；左侧效果挤在角 | 机体偏右上，激光/火箭/爆炸沿对角线到左下，视觉动线完整 |

## 验证

- `tests/mech-special-art-check.py --final --baseline-manifest shots/art-specials/baseline-manifest.json`：见 `shots/laser-rocket-redo/art-audit.txt`（launch proof）。
- 2026-12-17 实际运行：`EXISTING 83/83`、`SOURCES 83/83`、`COMPARE 83/83`、`BASELINE_MANIFEST mismatches=[]`、`RESULT PASS complete=True`；`laser_rocket` 行记录 `375×200 RGB 40 colors 61273 bytes`。核心测试 454/454、浏览器冒烟通过（日志在 `shots/laser-rocket-redo/`）。
- 卡图规格自检：375×200 / RGB / 40 色 / 无 alpha / 非空白；见 `shots/laser-rocket-redo/art-check.txt`。
- `laser_rocket` 不属于受保护 11 张基线，替换不触发基线 manifest mismatch；其余 12 张 MAT/TAC/ZAT 卡与其余批次卡图未改动。
- 卡牌数据/效果/数值未改（`data/cards.json` 的 `laser_rocket` 保持原样）；只替换图片、对比表与来源记录，并同步重建 `dist/` / zip。

## 工具与中间文件

- 可复现工具（入库）：`tools/cardart-laser-rocket-redo/make-base.py`、`img2img.mjs`、`effects.py`、`make-sheet.py`（需要 `assets/ref/cardart-mat-tac-zat/MAT-ARROW-2.png` 与 Z-Image/ComfyUI `127.0.0.1:8188`）。
- 源图与中间稿在 `assets/ref/cardart-mat-tac-zat/`、`assets/raw/laser_rocket_*`（按 `.gitignore` 不入库）；关键阶段副本在本目录与 `shots/laser-rocket-redo/` 证据中。
- 对比表 `compare_laser_rocket.png` 为 1680×1140：左=旧版/官方参考；中=新版 2× 预览/1:1/UI 预览；右=三步过程；底部为流程、取舍与来源说明。
