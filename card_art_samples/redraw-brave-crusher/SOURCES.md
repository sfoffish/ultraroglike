# CARD-REDRAW-BRAVE-CRUSHER-01 · 英勇粉碎射线重绘记录（索引）

- 日期：2026-12-18 ｜ 角色：art
- 用户口径：英勇粉碎射线是**雁-强袭凤凰号的机体光束**，不是梦比优斯的技能。
- 结论：**已重绘**。旧版主体为梦比优斯勇者形态本人（已废弃）；新版主体为 **Gun Phoenix Striker（ガンフェニックストライカー，雁-强袭凤凰号，三机合体）** 官方透明图，机首向右侧发出金白+青白强光束；画面无梦比优斯人物、无 ∞ 符号。
- 数据对应（只读核对）：`data/config.json` 的 `gan_strike_phoenix`：name 雁-强袭凤凰号、tier 4、desc「雁系列的强袭凤凰号，由火焰乌英达姆协战；以英勇粉碎射线和凤凰强袭作战。」、special 含 `brave_crusher_ray`、art `assets/art/gan_strike_phoenix.png`。本卡 `data/cards.json` 的 `art` 仍为 `assets/art/cards/brave_crusher_ray.png`，未改 data。

## 文件
- 新正式卡图：`assets/art/cards/brave_crusher_ray.png` — **375×200 / RGB PNG / 40 色 / 无透明 / 35445 bytes**；sha256 `f22c5ceb163a69f488d45bf5ff7b4380b995804145293d3bffa827ce1481c131`。
- 旧版备份：`before_brave_crusher_ray.png` — 375×200 / RGB / 40 色 / 34564 bytes；sha256 `73b0c85692cccc2312dd04bf1a694b27f17ea044c16e8c967c398c557d039ced`。
- 旧 compare 备份：`legacy_compare_brave_crusher_ray.png`。
- **前后对比**：`compare_before_after.png`（左旧：梦比优斯本人；右新：强袭凤凰号机体光束；含 1× / 58px / 官方参考）。
- 更新后的批次 compare / 总览 / 完整记录：`card_art_samples/mirai-shingo/compare_brave_crusher_ray.png`、`batch_contact_sheet.png`、`SOURCES.md` §10、`VERIFICATION.md` 第 4 行。
- 脚本：`tools/mirai-card-art.py`（`card_brave_crusher_ray` 配方已改为新主体；新增 `striker_hr` 抠图缓存加载）；`tools/cardart-brave-crusher-redo.py`（对比板 / 总览 / 规格行更新）。
- 工作缓存（gitignored）：`assets/raw/mirai_cut_striker_hr.png`（1600×1040 RGBA，官方 Gun Phoenix Striker 透明图等比缩小）、`assets/raw/mirai_card_brave_crusher_ray_master.png`（1500×800 新母版）。

## 官方参考
- Gun Phoenix Striker 官方透明图：Fandom Ultraman Wiki `File:Gun_Phoenix_Striker.png` <https://ultra.fandom.com/wiki/File:Gun_Phoenix_Striker.png>，原图直链 <https://static.wikia.nocookie.net/ultra/images/c/ca/Gun_Phoenix_Striker.png>，**4160×2704 RGBA**（Bandai DX 商品图）。
- 来源交叉：`card_art_samples/mech-images/SOURCES.md` §36（`gan_strike_phoenix` 机体卡与 `assets/art/gan_strike_phoenix.png` 使用同源透明图：G-WGR / G-LRD / G-BST 三机合体、红白黄火焰涂装）。
- 重绘时使用仓库内已有官方图去背版 `assets/raw/mechgap/cut_gan_strike_phoenix.png`，等比缩小成 1600×1040 缓存后入画；**没有重绘、改造型、镜像或 AI 生成任何机体像素**。官方原参考不留在 ref，对比图内嵌留档。

## 流程 / 画面
- 1500×800 母版：`cobalt` 深蓝星空（同批 Z-Image 背景，seed 20261231）→ `paste(..., angle=28.0, width=750)` 将官方 Gun Phoenix Striker 本体旋转 +28° 使机首朝右 → 由 `to(1560,1010)`（机首最前端）沿机身中轴 `to(1067,533)→to(1560,1010)` 方向（约向右下 16°）绘制光束 → 金白外晕 + 青白中层 + 白热芯、炮口爆闪、沿轴能量冲击环、两侧金色凤凰翼状流光、火花/光片/粒子、速度线 → 360° 暗角 → BOX 降采样 375×200 → Color 1.12 / Contrast 1.06 → MEDIANCUT 40 色 RGB PNG（`tools/mirai-card-art.py::finish`）。
- 梦比优斯残留检查：新配方只调用 `CUTS["striker_hr"]`，**不再加载 `mebius_brave` / `mebius` 抠图、不调用 `symbol_infinity`、不引用 `bandai_mebiusbrave.jpg` / `m78_mebius.png`**；成品只含 Gun Phoenix Striker 机体、光束与背景。可在 compare 中目视确认无人形/红色奥特曼。

## 自检
- 375×200 / RGB / 40 色 / 无透明（`VERIFICATION.md` 已更新第 4 行）。
- 新旧主体：旧=梦比优斯（红白银人形）已移除；新=官方 Gun Phoenix Striker（白/红/黄、G-WGR/G-LRD/G-BST）三机合体，机首朝右、光束从机首前端向右前出射。
- 背景/风格：`cobalt` 深蓝星空与同批 `rapid_fire_cannon` / `pulse_ray` 等一致；金白+青白光效为同批语汇。
- 范围：只改 `brave_crusher_ray` 正式卡图；未改卡名/数据/数值/其他卡图；未 commit。

## 披露
- 「英勇粉碎射线」是用户/内容命名；官方 Gun Phoenix Striker 没有逐字同名的单束光线设定图（官方最大武器为全炮门齐射的「Variant Smasher」）。本卡用“机首主炮/机首前端发出的机体强光束”来表现；发射点取官方图机首前端、方向沿机身中轴，光束颜色/环/翼状流光为程序演出。
- 官方透明图是 Bandai DX 商品图（非剧中设定画/剧照）；作为 `gan_strike_phoenix` 机体卡的同一官方参考口径沿用，原先已在 `mech-images/SOURCES.md` 披露。

## 临时文件清理
- 已删除本轮 `.tmp/striker_*`、`.tmp/brave_new_*`、`.tmp/gsp_*`、`.tmp/make_hr_cut.py`、`.tmp/striker_grid.py`、`.tmp/striker_zoom.py`、`tools/__pycache__/` 等草稿。
- 保留：`assets/raw/mirai_cut_striker_hr.png`、`assets/raw/mirai_card_brave_crusher_ray_master.png`（gitignored 工作缓存）；`assets/raw/mechgap/` 属其他任务现有缓存，未改未删。
