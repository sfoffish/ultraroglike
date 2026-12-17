# 角色图鉴立绘：盖亚&阿古茹、罗索&布鲁、哥莫拉（2026-12-17）

## 来源

三张图由用户在本轮对话直接提供（`image.png`，随消息附带的只读附件）。没有从网络另行抓取、没有 AI 重绘，只做裁切、调色与像素化，人物造型/姿势/配色均以用户原图为准。

| 用途 | 源文件（`assets/ref/codex-characters/`） | 用户附件 SHA-256 / 尺寸 |
|---|---|---|
| 盖亚 & 阿古茹 | `gaia_agul_src.png` | `0aec593002abbf8b9b6f3ae4f6e1326c9da7c92a9a63b9c0b504c2916625e0bf` · 2560×1440 |
| 罗索 & 布鲁 | `rosso_blu_src.png` | `d5b647ddaa4ea0578b08960319bd24b951c163fb69bc6e6e95a8cfa88748473f` · 1728×1080 |
| 哥莫拉 | `gomora_src.png` | `f955f9d1eaeaa8447379781d8a18484a0bb1f5bb779fe23b7f443a2dbef13ac9` · 500×841 |

源图复制在 `assets/ref/codex-characters/`（`assets/ref/` 按仓库规则不入库）；实际处理的是对话附件里的规范化副本，哈希与用户消息给出的 SHA-256 一致。图片权利/授权以用户提供为准；本目录不额外推断官方出处。

## 输出资源

| 条目 | 输出文件 | 尺寸 / 格式 | SHA-256 |
|---|---|---|---|
| 盖亚奥特曼/阿古茹奥特曼（同框） | `assets/art/ultra_gaia_agul.png` | 200×200 / RGB / 60 色 / 无透明 | `a85b16a0fb2a5b4e188c1f5956715a9bd934aa0fa2b491550316b77bcbaed7a1` |
| 罗索奥特曼/布鲁奥特曼（同框） | `assets/art/ultra_rosso_blu.png` | 200×200 / RGB / 60 色 / 无透明 | `ca7b5f20897579c8820a8b313ca8fe0b2ca6126b15d7a08a8921c0f841cdc0d8` |
| 哥莫拉（怪兽图鉴 & 同名奥特曼条目） | `assets/art/gomora.png` | 154×200 / RGB / 40 色 / 无透明 | `8be1479c930264ea5675a343a379ed634f18892fccba2c48b1db9747be46d91b` |

处理脚本：`tools/codex-character-art.py`（重新运行需先有 `assets/ref/codex-characters/` 三张源图）。

### 裁切与处理

- **盖亚 & 阿古茹**：原图右侧是盖亚、左侧是阿古茹；裁切框 `(470,0)–(1750,1280)`（1280×1280 方形），保留两人的头、肩、胸甲与一点星空。`BOX` 缩到 200×200，色彩 ×1.12、对比 ×1.06，MEDIANCUT 量化 60 色（沿用旧奥特曼图鉴立绘的 BOX + 60 色做法）。
- **罗索 & 布鲁**：原图左侧是罗索、右侧是布鲁；裁切框 `(335,0)–(1415,1080)`（1080×1080 方形），保留两人的头部、火焰/水流胸甲与肩部。同样 `BOX` → 200×200，60 色。原图是 1728×1080 横图，裁成方形时裁掉的是两侧手臂外缘与少量黑底，未拉伸变形。
- **哥莫拉**：原图 500×841 竖图，取上半身肖像 `(0,0)–(500,650)`（角、头、胸腹鳞甲、双臂与上腿；和旧怪兽图鉴的取景一致），`LANCZOS` 缩到 154×200（约 0.77:1，贴近图鉴 146×186 的取景框），再 `BOX` 成 154×200。原图天空/地面过曝：仅对亮度 >150 的亮部做 35% 压缩（不换背景、不加暗角、不改怪兽轮廓），色彩 ×1.15、对比 ×1.16，40 色（沿用旧怪兽图鉴 40 色做法）。保留了原图的浅蓝天空与地面色调，只让它不再白到抢眼。

## 图鉴接线与效果

- `data/config.json` 的 `ultraArts` 原本已有：
  - `盖亚奥特曼/阿古茹奥特曼` → `assets/art/ultra_gaia_agul.png`
  - `罗索奥特曼/布鲁奥特曼` → `assets/art/ultra_rosso_blu.png`
  - `enemies.json` 的 `gomora.art` → `assets/art/gomora.png`
- `js/ui/screens/codex.js` 新增导出 `ultraCodexArt(db, id)`：
  1. 带 `/` 的双人条目优先取 `ultraArts[完整双人名]` 的同框立绘（因此盖亚&阿古茹不再落到盖亚单人图，银河&维克特利也同样受益）；
  2. 已实装单人模板仍取模板 `art`；
  3. 没有模板但同名怪兽（人间体条目「哥莫拉」）回退到怪兽图鉴立绘。
- `ultraDetail` 使用上述解析结果，且带 `/` 的条目标题显示完整双人名（此前盖亚条目标题只写「盖亚奥特曼」，且无图，显示「光」字占位）。
- 实际效果：
  - 图鉴 → 奥特曼 → **盖亚奥特曼/阿古茹奥特曼**：由空白占位变为两人同框图；
  - 图鉴 → 奥特曼 → **罗索奥特曼/布鲁奥特曼**：旧两人图换成新图；
  - 图鉴 → 奥特曼 → **银河奥特曼/维克特利奥特曼**：即用户确认的「二人并立」图 `assets/art/ultra_ginga_victory_duo.png`（原文件未改）；同一处双人名优先逻辑让它不再落到银河单人图 `ultra_ginga.png`，标题也显示完整双人名。截图 `ginga-victory.png`；
  - 图鉴 → 奥特曼 → **哥莫拉**：由空白占位变为哥莫拉图；
  - 图鉴 → 怪兽 → **哥莫拉**：旧暗绿同人风立绘换成用户提供的经典哥莫拉图；
  - 开局立绘（`menuHeroOptions`）里的「盖亚&阿古茹」「罗索&布鲁」同框选项共用上述文件，自动更新；其余单人/形态立绘未改动。

### 未改动的范围（避免误解）

- 盖亚V1/V2、阿古茹V1/V2、盖亚SV&阿古茹V2 的单人/其它同框立绘没有替换（用户只提供了盖亚与阿古茹的双人图，没有对应形态图，不能拿双人图冒充形态图）。
- 罗索、布鲁的单人立绘与罗布（Ruebe）立绘没有替换（新图是罗索&布鲁双人图；Ruebe 不在图里）。如需把单人/形态也从这张图裁出来，请再确认取景与形态对应关系。
- 这次只改立绘文件与图鉴接线；角色战斗数值、卡牌、羁绊、解锁状态均未动。

## 验证与证据

- `node --test tests/codex-art.test.mjs`：3/3 通过（双人优先同框图、哥莫拉回退、PNG 尺寸/RGB、菜单立绘映射）。
- 全量核心：`node --test tests/engine.test.mjs tests/kaito.test.mjs tests/codex-art.test.mjs tests/update.test.mjs tests/scenario.test.mjs` → **454/454** 通过。
- `tests/browser-smoke.mjs` 新增检查：盖亚/阿古茹、罗索/布鲁、奥特曼页哥莫拉、怪兽页哥莫拉四处的 `.codex-hero-art` `src` 与标题；**冒烟通过、无运行时报错**。
- 证据截图（本目录）：
  - `before-gaia-agul.png`、`before-rosso-blu.png`、`before-ultra-gomora.png`、`before-monster-gomora.png`：改造前；
  - `gaia-agul.png`、`rosso-blu.png`、`ultra-gomora.png`、`monster-gomora.png`：改造后；
  - `ginga-victory.png`：银河奥特曼/维克特利奥特曼条目（二人并立图 `ultra_ginga_victory_duo.png`）；
  - `menu-hero-gallery.png`、`menu-hero-gallery-rosso.png`：开局立绘里两处同框条目（以及同排旧单人图对比）；
  - `compare_characters.png`：左=源图裁切、中=最终 200/154 图、右=放进 146×186 图鉴框的预览；
  - `browser-smoke.txt`：含新增「角色图鉴」输出。
