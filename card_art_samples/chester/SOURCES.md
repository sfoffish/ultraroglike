# CHESTER-B1 · 六张机体特有卡卡图来源与自检记录

- 日期：2026-12-17
- 角色：art（美术管线）
- 范围：只新增 6 张卡图（`assets/art/cards/<id>.png`）与自检拼版；不改 `data/**`、`js/**`、`tests/**`、`agents/**`，不改其他现有资产，不新增机体/人间体/奥特曼立绘。
- 结论：六张全部完成，每张 375×200 / RGB PNG / 40 色。

## 1. 最终资产

| 卡名 | 最终文件 | 形式（机体/合体） | 官方参考图（开发期临时文件） |
|---|---|---|---|
| 阿比洛克导弹 | `assets/art/cards/abylock_missile.png` | クロムチェスターγ（Chrom Chester γ） | `atpress_5.jpg` |
| 突击射线 | `assets/art/cards/strike_vanisher.png` | ストライクチェスター（Strike Chester，α+β+γ） | `atpress_7.jpg` |
| 百万加农突击射线 | `assets/art/cards/mega_cannon_vanisher.png` | メガキャノンチェスター（Mega Cannon Chester，α+β+γ 陆战形态） | `atpress_8.jpg` |
| 终极射线充能 | `assets/art/cards/ultimate_vanisher_charge.png` | ハイパーストライクチェスター（Hyper Strike Chester，Strike+δ） | `atpress_2.jpg` |
| 终极射线射击 | `assets/art/cards/ultimate_vanisher_shot.png` | ハイパーストライクチェスター（Hyper Strike Chester） | `atpress_2.jpg` |
| 超级突入射击 | `assets/art/cards/hyper_strike_vanisher.png` | ハイパーストライクチェスター（Hyper Strike Chester） | `atpress_2.jpg` |

自检对比表（每张：左官方参考、右成品 2× 最近邻、成品 1:1、UI 58px 高度预览）：
`card_art_samples/chester/compare_<id>.png`（6 张）；另有总览 `card_art_samples/chester/batch_contact_sheet.png`。

## 2. 官方参考来源（仅官方商品图与设定资料）

主参考：Bandai 2024 年 20 周年商品 **ウルトライドクロニクル ハイパーストライクチェスター**（Ultraid Chronicle Hyper Strike Chester，2024-11-30 发售，22,000 日元）的官方新闻稿商品图。

- 官方新闻稿：<https://www.atpress.ne.jp/news/399136>（BANDAI SPIRITS EC 战略部，2024-06-21；已核对页面文字与商品说明）。
- 使用的新闻稿图片（828px 级，官方稿件图，无媒体水印；每张左下角有 ©円谷プロ 版权字，最终抠图时已排除该区域）：
  - ハイパーストライクチェスター（4 机全合体，商品イメージ）：<https://www.atpress.ne.jp/releases/399136/LL_img_399136_2.jpg>
  - クロムチェスターγ（单机）：<https://www.atpress.ne.jp/releases/399136/LL_img_399136_5.jpg>
  - ストライクチェスター（3 机合体）：<https://www.atpress.ne.jp/releases/399136/LL_img_399136_7.jpg>
  - メガキャノンチェスター（3 机陆战形态）：<https://www.atpress.ne.jp/releases/399136/LL_img_399136_8.jpg>
  - 四机图注核对：<https://www.atpress.ne.jp/releases/399136/LL_img_399136_11.jpg>（标明 α=LL_img_3、β=LL_img_4、γ=LL_img_5、δ=LL_img_6）。
- 商品说明：官方新闻稿写明“4 机组合可还原 3 机合体 Strike Chester、Mega Cannon Chester，4 机全合体 Hyper Strike Chester”；2024 商品为“从当年玩具全面重新造形并大型化（120%）”的正规官方商品。
- 交叉核对（不进入最终资产像素）：
  - Bandai Candy「ミニプラ クロムチェスター」2004：<https://www.bandai.co.jp/candy/products/2004/28728.html>（α/β/γ、Strike、Mega Cannon 旧玩具图）
  - Bandai Candy「ウルトラマンネクサスマシンズ」2005：<https://www.bandai.co.jp/candy/products/2005/28778.html>（δ、Strike、Hyper Strike 旧玩具图）
  - 日文 Wikipedia「ウルトラマンネクサス」チェスターシリーズ：<https://ja.wikipedia.org/wiki/ウルトラマンネクサス#チェスターシリーズ>（武器与形态文字：γ 搭载 Abylock 微型导弹、Strike Chester 的 Strike Vanisher、Mega Cannon Chester 的 Mega Cannon Vanisher、Hyper Strike Chester 的 Ultimate Vanisher、数据抹消后的 Hyper Strike Vanisher）。
- 弃用来源：電撃ホビーウェブ 2024-11-20 转载图（左下角带“DENGEKI HOBBY WEB / 電撃ホビー”水印）未用于成品；Bandai CDN 560px 版本用于交叉检查，最终像素优先采用 @Press 828px 版。
- 参考图均为开发期临时文件，存于 `assets/ref/chester/`，生成后已按项目规则整目录删除；来源 URL 记录于本文件。

## 3. 背景图（仅纯背景，不含机体）

背景底图用项目当前 Z-Image 工作流生成（仅背景，不重画机体、不参与机体像素）：

- 工作流：`fx_zimage_api.json`（`C:/Users/Administrator/Desktop/mmrzjhai2/_out/fx_zimage_api.json`），ComfyUI `127.0.0.1:8188`，Z-Image Turbo（z_image_turbo_bf16，8 steps，cfg 1，res_multistep/simple）。
- 脚本：`tools/chester-card-bg.mjs`（替换 prompt/seed/size，产物落 `assets/raw/`）。
- 太空背景（用于 5 张）：seed **20261217**，1216×640。
  Prompt 摘要：Empty cinematic deep-space background, deep navy blue and black, faint teal-blue nebula, tiny stars, blue rim glow, dark lower edge, no spacecraft/mecha/robot/vehicle/people/characters/text/logo/watermark/border。
- 机库背景（仅 Mega Cannon 卡）：seed **20261218**，1216×640。
  Prompt 摘要：Empty dark blue sci-fi military hangar at night, empty concrete floor with faded yellow lines, metal wall panels, cyan light strips, warm overhead spotlights, fog, no vehicles/mecha/robot/people/text/watermark。
- 说明：机库背景生成图里曾误入两处小型白色机体（与原提示不符），在用前以周围背景插值修补（见 `tools/chester-card-art.py` 的 `clean_hangar`）；最终画面中除官方切斯特外无其他机体/人物。背景为非官方元素的通用科幻背景，只作气氛底。

## 4. 合成流程（无重绘机体）

脚本：`tools/chester-card-art.py`（成品确定性合成，无卡图生成 seed；仅背景用上面的 Z-Image seed）。

1. 机体像素：从上述官方 @Press 商品图自动抠图（按行估计灰色渐变背景、阈值分割、连通域保留主体、填充机体内部封闭孔洞、1px 边缘收缩与微羽化），输出 RGBA 抠图。
2. 等比缩放（Lanczos）后贴到 1500×800 构图画布；只做整体对比/明暗/冷色统一（γ 机和通用轻微调色），不改结构、涂装图案或任何部件；不重绘、不 AI 编辑机体。
3. 背景 + 程序合成光效：Python/Pillow/NumPy 画能量光束、汇聚电弧/环、导弹尾焰与弹体、护盾碎光、装甲碎片、速度线、火花、轮廓光；这些光效是卡面演出，不代表官方剧照中的精确光束颜色/形状。
4. 降采样到 375×200（BOX），按项目 `tools/pixelize.py` 同款参数做 Color 1.12 / Contrast 1.06，再 MEDIANCUT 量化 40 色，保存 RGB PNG。

卡面演出差异：
- `abylock_missile`：γ 机 + 三波次导弹群（对应 8×3 三段攻击）；导弹为简化发光弹形（灰白弹体/橙色弹头/暖色尾焰），不代表官方单体导弹精细设定。
- `strike_vanisher`：Strike Chester + 单道青白强光束（顶炮塔发射点）。
- `mega_cannon_vanisher`：Mega Cannon Chester + 双联暖白光束 + 护盾碎裂（呼应无视护盾）。
- `ultimate_vanisher_charge`：Hyper Strike Chester + 能量向双炮口汇聚、电弧与能量环（无开火，表现充能）。
- `ultimate_vanisher_shot`：Hyper Strike Chester + 大口径青白光束（六张中最大光束）。
- `hyper_strike_vanisher`：Hyper Strike Chester + 多道锐利突入光束、橙色装甲碎片/火花、速度线（呼应状态压制/炙蚀）。

## 5. 自检结果

- 最终六张：全部 375×200、RGB、精确 40 色（PIL 统计），文件存在。
- 58px 高度可读性：`compare_*.png` 均含 109×58（卡面 58px 高时按 contain 的实际显示尺寸）与 3× 最近邻预览；六张机体剪影、形态（γ / Strike / Mega Cannon / Hyper Strike）和主效果（导弹 / 单光束 / 双炮 / 充能电弧 / 巨光束 / 多道光束）可辨。
- 形态核对：与官方参考并排核对——T1=Chrom Chester γ 紫色双荚舱机（与 α/β/γ/δ 四机图注核对）；T2=Strike Chester；T3=Mega Cannon Chester（双联加农炮、履带）；T4=Hyper Strike Chester（4 机全合体，双银长炮，非 Strike 3 机形态）。机体像素来自对应参考，无重绘结构。
- 禁止项：六张最终卡图内无驾驶员/人间体/奥特曼/其他人格，无文字叠字/水印/边框；仅保留机体本体及其官方涂装标识。
- 对照表：`compare_abylock_missile.png`、`compare_strike_vanisher.png`、`compare_mega_cannon_vanisher.png`、`compare_ultimate_vanisher_charge.png`、`compare_ultimate_vanisher_shot.png`、`compare_hyper_strike_vanisher.png`；总览 `batch_contact_sheet.png`。

## 6. 未确认点与风险

- 参考基准是 2024 官方商品图（ウルトライドクロニクル / Ultraid Chronicle，官方按剧中造型重新开模的商品），不是剧照/设定稿扫描；与 2004 道具/剧中 CG 可能存在微小细节差。按正式包口径“以 2024 官方商品图为主参考”执行。
- 商品图是静态摆拍；所有光束、导弹、碎片、电弧为程序合成卡面演出，尤其 Ultimate/Hyper Strike Vanisher 的光束颜色/发射口形态、Hyper Strike Vanisher 与“超级突入射击”的对应关系，未能由官方资料完全确认，采用保守的官方机体+能量表现，未改动机体或新增武装结构。建议 lead/content 在验收时确认此对应关系。
- `abylock_missile` 的导弹单体造型为简化发光弹形，以官方 γ 机为机体基准；若 QA 要求导弹弹体必须逐像素对应官方设定图，需要另找更高清官方单体导弹图复核。
- 2024 商品图含官方印刷标识/贴纸（如机体上的型号字），按“保留官方涂装标识”处理；最终卡面无另加文字或水印。
- 最终卡图 `art` 字段接线由 content 负责；本次未修改 `data/**`。ID 采用 lead 确认的六个稳定 ID，若 content 最终使用不同 ID，需按 lead 指示重命名文件。
- AI 纯背景图非官方设定资产，仅作画面底；背景图中的误入杂物已清理。

## 7. 临时文件清理

- 已删除 `assets/ref/chester/`（官方参考、交叉核对图、版权水印媒体图等全部临时参考）。
- 已删除 `assets/raw/` 中本次生成的全部中间稿（抠图、网格预览、放大图、背景底图、1500×800 母版、58px 临时预览）。
- 保留：6 张最终卡图、`card_art_samples/chester/` 下 6 张对比表 + 1 张总览 + 本记录；工具脚本 `tools/chester-card-art.py`、`tools/chester-card-sheets.py`、`tools/chester-card-bg.mjs` 作为可复核的生成记录。
