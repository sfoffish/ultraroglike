# HAWK-B1 · 八张奥特飞鹰线机体特有卡卡图来源与自检记录

- 日期：2026-12-17
- 角色：art-2（美术协作者，B 组 / 奥特飞鹰线）
- 范围：新增 8 张 Hawk 线卡图 `assets/art/cards/<id>.png` 与自检拼版/来源记录；2026-12-17 按 lead 授权追加重做旧卡 `hawk_air_combine`（§8，旧图已备份）。不改 `data/**`、`js/**`、`tests/**`、`agents/**`、既有脚本、既有卡图或其他批次；不提交 Git。
- 结论：**8 张全部完成，0 blocked**。每张 375×200 / RGB PNG / 精确 40 色；机体本体全部来自 Bandai 官方商品图直接抠图，无重绘、无 AI 生成/编辑的机体。
- 最高原则：机体/武装造型 100% 来自官方商品图本体；只做抠图、等比缩放、整体色调微调，以及程序合成的背景/光束/导弹/能量/火花演出。

## 1. 最终资产

| 卡名 | 卡 id | 机体/形态（游戏内） | 官方参考（开发期临时文件） | 最终文件 | 规格 |
|---|---|---|---|---|---|
| α光束 | `hawk_alpha_beam` | 奥特飞鹰一号α（T1，UH-001-1） | `bandai_alpha_153.jpg`（三机分离展示中的 α 号） | `assets/art/cards/hawk_alpha_beam.png` | 375×200 RGB 40 色 |
| 宇宙精准打击 | `hawk_precision` | 奥特飞鹰二号（T2，UH-002） | `bandai_hawk2_153.jpg`（二号侧面商品图） | `assets/art/cards/hawk_precision.png` | 375×200 RGB 40 色 |
| 艾梅利姆能量供给 | `hawk_emerium` | 奥特飞鹰三号（T3，UH-3） | `bandai_hawk3_153.jpg`（三号前 3/4 商品图） | `assets/art/cards/hawk_emerium.png` | 375×200 RGB 40 色 |
| 高能激光 | `hawk_high_laser` | 奥特飞鹰一号（T4，α+β+γ 合体） / 一号改 | `bandai_alpha_155.jpg`（合体状态商品图） | `assets/art/cards/hawk_high_laser.png` | 375×200 RGB 40 色 |
| 分离战术 | `hawk_separate` | 奥特飞鹰一号 / 一号改（T4，α/β/γ 三机分离） | `bandai_alpha_153.jpg`（三机分离展示） | `assets/art/cards/hawk_separate.png` | 375×200 RGB 40 色 |
| β激光炮 | `hawk_beta_cannon` | 奥特飞鹰一号β（T1，UH-001-2） / 分离后追加 | `bandai_alpha_153.jpg`（三机分离展示中的 β 号） | `assets/art/cards/hawk_beta_cannon.png` | 375×200 RGB 40 色 |
| γ火箭炮 | `hawk_gamma_rocket` | 奥特飞鹰一号γ（T2，UH-001-3） / 分离后追加 | `bandai_alpha_153.jpg`（三机分离展示中的 γ 号） | `assets/art/cards/hawk_gamma_rocket.png` | 375×200 RGB 40 色 |
| 飞鹰导弹 | `hawk_missile` | 奥特飞鹰三号改（T3；项目内沿用三号官方本体） | `bandai_hawk3_156.jpg`（三号机腹，可见导弹炮） | `assets/art/cards/hawk_missile.png` | 375×200 RGB 40 色 |

自检对比表（每张：左官方参考、右成品 2× 最近邻放大 + 1:1 + UI 58px 预览）：
`card_art_samples/hawk/compare_<id>.png`（8 张）；总览 `card_art_samples/hawk/batch_contact_sheet.png`。
规格核对脚本：`tools/cardart-hawk-check.py`（只读）。

## 2. 官方来源（Bandai Hobby 官网商品页 + 円谷官方新闻稿交叉核对）

主参考全部为 **BANDAI SPIRITS / Bandai Hobby「メカコレクション ウルトラマンシリーズ」官方商品图**（2017 年发售的官方商品写真，页面标注「画像は試作品です」/展示品经涂装；官方说明「小さいながらもメカのフォルムやディテールを忠実に再現」「プロップの資料を基に再現」）。

| 机体 | 官方商品页（URL） | 官方图注 / 页面要点 | 用于 |
|---|---|---|---|
| ウルトラホーク1号 α号（No.13） | <https://www.bandai-hobby.net/item/01_1090/> | 「ウルトラセブン」に登場するウルトラ警備隊のウルトラホーク1号 α号。No.14 β号・No.15 γ号と合体可能。2017-08-26 发售，550 円。页面商品图含 3 机合体状态与 α/β/γ 三机分离展示。 | `hawk_alpha_beam`、`hawk_separate`、`hawk_high_laser`、`hawk_beta_cannon`、`hawk_gamma_rocket` |
| ウルトラホーク1号 β号（No.14） | <https://www.bandai-hobby.net/item/01_1091/> | ウルトラホーク1号 β号；与 No.13 α号・No.15 γ号合体可能（同一组三机分离展示图）。 | β号造型核对（`hawk_beta_cannon`）、`hawk_separate` |
| ウルトラホーク1号 γ号（No.15） | <https://www.bandai-hobby.net/item/01_1092/> | ウルトラホーク1号 γ号；与 No.13 α号・No.14 β号合体可能（同一组三机分离展示图）。 | γ号造型核对（`hawk_gamma_rocket`）、`hawk_separate` |
| ウルトラホーク2号（No.08） | <https://www.bandai-hobby.net/item/01_786/> | 「スマートなフォルムと特徴あるリアノズルを、プロップの資料を基に再現！」JAN 4549660121985，2017-01-28 发售，550 円。 | `hawk_precision` |
| ウルトラホーク3号（No.10） | <https://www.bandai-hobby.net/item/01_827/> | 「多目的攻撃戦闘機ウルトラホークの3号」「**機体下部にミサイル砲を装備**」「水転写式デカールで特徴的なマーキングを再現」。JAN 4549660144991，2017-03-30 发售，550 円。 | `hawk_emerium`、`hawk_missile` |

交叉核对 / 官方说明来源（未进入成品像素）：

- 円谷プロ官方新闻稿（m-78.jp）：
  - 「3機合体可能！メカコレクション ウルトラマンシリーズに「ウルトラホーク1号」α号、β号、γ号が登場！」<https://m-78.jp/news/n-5030>（500px 官方新闻图，与 Bandai 商品图为同一组照片，用作三机身份核对）
  - 「メカコレクション ウルトラマンシリーズ第8弾「ウルトラホーク2号」1/28(土)発売！」<https://m-78.jp/news/n-4440>
  - 「メカコレクション ウルトラマンシリーズ第10弾「ウルトラホーク3号」が3/30(木)発売！」<https://m-78.jp/news/n-4613>
- Bandai Hobby No.02 ウルトラホーク1号（2016，已发售的合体版）<https://www.bandai-hobby.net/item/01_489/>：仅用于核对合体形态/编号，未用其像素。
- 日文维基「ウルトラ警備隊」：α号=中央胴体部（UH001-1）、β号=ダブルデルタ翼前部（UH001-2）、γ号=主翼部（UH001-3），`UH-001-1 / -2 / -3` 编号与商品图印花一致，用于核对三机分工与卡名对应。
- 未使用：同人图、AI 重绘图、带媒体水印的转载图、百科缩略图、任何非官方来源。

### 2.1 实际下载并使用的官方图片文件（开发期临时文件，已删除）

下载自上述 Bandai Hobby 商品页的 1200px 商品图（`bandai-hobby.net/images/...`）：

| 开发期文件名 | 官方原图 URL | 内容 | 用于卡 |
|---|---|---|---|
| `bandai_alpha_155.jpg` | <https://bandai-hobby.net/images/155_2021_s_xxz2xo2m7rwxqpgpim7dzebdulxr.jpg> | No.13 α号 商品图：**3 机合体状态**（1200×1200，银白机体+蓝主翼+红尾，`UH-001-2` / `UH-001-3`，含展示架） | `hawk_high_laser` |
| `bandai_alpha_153.jpg` | <https://bandai-hobby.net/images/153_2021_s_63vkvivd9eamwvhgxavde3l5ssxo.jpg> | No.13 α号 商品图：**α/β/γ 三机分离展示**（1200×1200，含展示架） | `hawk_alpha_beam`、`hawk_separate`、`hawk_beta_cannon`、`hawk_gamma_rocket` |
| `bandai_hawk2_153.jpg` | <https://bandai-hobby.net/images/153_1732_s_psosszl5qltf0gis08pybod62j4m.jpg> | No.08 二号商品图：**侧面**（1200×1200 黑底，含上下白边/版权字） | `hawk_precision` |
| `bandai_hawk3_153.jpg` | <https://bandai-hobby.net/images/153_1771_s_xy7tt1vvbr5dcxee65gymnpfd3cg.jpg> | No.10 三号商品图：**前 3/4 视角**（1200×1200，含展示架） | `hawk_emerium` |
| `bandai_hawk3_156.jpg` | <https://bandai-hobby.net/images/156_1771_s_lz9bath6fp6laoa524ol9j6mwy2z.jpg> | No.10 三号商品图：**机腹视角**，可见翼下导弹炮与 `UH-3` 编号（1200×1200） | `hawk_missile` |

另下载并用于交叉核对的官方图（未进入成品像素）：`bandai_alpha_156.jpg`、`bandai_beta_153/155/156.jpg`、`bandai_gamma_153/155/156.jpg`、`bandai_hawk1_153/155/156.jpg`、`bandai_hawk2_155/156/157.jpg`、`bandai_hawk3_155/157.jpg`、`n-5030-*.jpg`、`n-4440-*.jpg`、`n-4613-*.jpg`。

> 版权说明：商品图画面内含「©円谷プロ」版权字；抠图时已全部排除在成品像素之外。机体上官方印刷的编号/贴花（`UH-001-2`、`UH-001-3`、`UH-002`、`UH-3`、尾翼 `3` 等）属于官方涂装标识，按“保留官方涂装标识”处理。

## 3. 合成流程（无重绘机体；本轮未使用 AI 生成图）

### 3.1 官方本体抠图 —— `tools/cardart-hawk-cut.py`

只做阈值分割 / 连通域 / 填洞 / 1px 收边 / 0.8px 羽化，输出 RGBA 抠图到 `assets/raw/cardart-hawk/cut_*.png`（中间稿，已删）。不改结构、涂装、编号。

- 灰底商品图（α/β/γ 三机分离、合体 Hawk 1）：按行取左右边缘中值为背景，联合「亮度明显高于本行背景 + 高饱和度涂装（红/蓝/黄）+ 与机体相邻的暗部（黑舱/黑条/翼下阴影）」建掩码；按 ROI 排除展示架与其它机；保留主连通域并填内部孔洞。
  - 三机分离图：α 用 ROI 排除 γ、β 区域；β 用 ROI 取右下机；γ 用 ROI 取左上机。机头座舱深蓝区单独用局部颜色差阈值补回（β）；并清除 β 机头后上方残留的展示架深色底座。
  - 合体图：按 ROI 排除顶部文字、底部展示架；展示架与深蓝灰底座不满足亮度/高饱和条件，未被带入。
- Hawk 2 黑底侧面图：`mx > 24` 亮度阈值；只填 ≤1200px 的小孔，**保留**上方助推器与机身之间的真实镂空（约 5200px，不得填死）。
- Hawk 3 前 3/4 图：自适应亮度阈值；`y ≤ 732` 裁掉展示架；未带入版权字。
- Hawk 3 机腹图：自适应亮度阈值；不含展示架；未带入版权字。

### 3.2 背景 + 光效程序合成 —— `tools/cardart-hawk.py`

- 1500×800 master → 等比缩放贴入官方抠图（只做整体 `contrast/gain/saturation/grade_tint` 微调 + 轮廓光；轮廓光只落在机体轮廓外侧，不染色机体内部）。
- 背景：**全部为 Pillow/NumPy 程序生成**（无 AI 图）：
  - `space_a` / `space_b`：深蓝星云底（纵向深蓝渐变 + 低频噪声星云 + 星点 + 局部辉光）。
  - `corridor`：深蓝发射走廊（星云底 + 水平青蓝速度光条）。
  - `hangar`：深蓝机库/格纳库（墙板 + 顶灯暖光锥 + 蓝色灯带 + 透视地面 + 黄色标线）。
- 光束、电弧、能量环、能量球、简化导弹（弹体/尾焰）、火花、装甲碎片、速度线、瞄准环：全部为程序合成卡面演出。
- 说明：本轮曾尝试用 ComfyUI Z-Image 生成纯背景，但首张在共享显卡上排队/推理超过 15 分钟未完成（模型反复换入换出），已中断并**未采用**；最终 8 张的背景与全部光效均为程序合成，未使用任何 AI 生成或 AI 编辑图像。`tools/cardart-hawk-bg.mjs` 未实际用于成品，已删除。
- 降采样与量化：master → `375×200`（BOX）→ Color 1.12 → Contrast 1.06 → `quantize(colors=40, MEDIANCUT)` → RGB PNG。
- 无卡图生成 seed（确定性合成）；仅星点/火花/碎片用固定 `numpy.random.default_rng(seed)`，可复现。

### 3.3 卡面演出差异（均为程序合成的“演出”，不代表官设中该武器的精确形状/颜色）

| 卡 | 演出 |
|---|---|
| `hawk_alpha_beam` | α号（长胴体红尾）自机头射出青白光束 + 枪口星芒/火花 + 深蓝星云。 |
| `hawk_precision` | Hawk 2 细长本体自机头射出细锐青白光束，命中左侧金橙瞄准环/刻度，带装甲碎光。 |
| `hawk_emerium` | Hawk 3 位于深蓝机库，翠绿能量流自上方汇入 + 能量环 + 电弧 + **6 枚翠绿能量球**（呼应「+6 层能源」）。 |
| `hawk_high_laser` | 合体 Hawk 1（α+β+γ）自机头射出大口径白芯青蓝激光 + 枪口能量环 + 走廊速度线。 |
| `hawk_separate` | 官方 α/β/γ 三机分离本体同框：左上 γ、中部 α、右下 β；加三机光轨、能量涟漪、机头光点。**不含合体形态**。 |
| `hawk_beta_cannon` | β号（白黄双三角前翼）自前缘射出三发橙白激光，暖色火花/碎片 + 星云。 |
| `hawk_gamma_rocket` | γ号（蓝白主翼）向左下扇形齐射 5 枚简化发光火箭弹 + 尾焰/爆炸火光/碎片。 |
| `hawk_missile` | Hawk 3 机腹（可见翼下导弹炮）向左下扇形发射 6 枚简化发光导弹 + 炙蚀绿雾/绿光 + 发射口闪光。 |

## 4. 自检结果

### 4.1 规格（`tools/cardart-hawk-check.py` 输出）

8 张全部：`375×200`、`RGB`、`PNG`、`colors=40`、非空白（std 50.8–79.0）。既有 11 张先例卡图 + 3 张 hawk 常规卡图只读核对全部仍在且合法（未被覆盖/破坏）；`hawk_air_combine.png` 等 mtime 仍为 2026-12-15。

| 卡 | 尺寸/模式 | 色数 | 文件大小 | std |
|---|---|---|---|---|
| hawk_alpha_beam | 375×200 RGB | 40 | 21183 B | 60.9 |
| hawk_precision | 375×200 RGB | 40 | 19927 B | 58.5 |
| hawk_emerium | 375×200 RGB | 40 | 35624 B | 50.8 |
| hawk_high_laser | 375×200 RGB | 40 | 26118 B | 79.0 |
| hawk_separate | 375×200 RGB | 40 | 30405 B | 69.9 |
| hawk_beta_cannon | 375×200 RGB | 40 | 17254 B | 73.2 |
| hawk_gamma_rocket | 375×200 RGB | 40 | 25204 B | 64.0 |
| hawk_missile | 375×200 RGB | 40 | 31841 B | 58.5 |

### 4.2 造型核对（成品 vs 官方参考并排，见 `compare_*.png`）

- `hawk_alpha_beam`：α = 中央长胴体 + 红垂直尾翼 + T 形尾翼 + 双翼下挂弹；`UH-001-1` 结构对位官方分离图，未混用 β/γ/三号。
- `hawk_precision`：Hawk 2 长针状机身、上置双长助推器、下置双助推器、红色尾部喷口环、`UH-002` 编号，与 Bandai 侧视商品图一致；中段真实镂空保留。
- `hawk_emerium`：Hawk 3 圆盘大翼、蓝白涂装、尾翼 `3`、机头双炮口、`UH-3` 编号与 Bandai 前 3/4 商品图一致；展示架已去净。
- `hawk_high_laser`：合体 Hawk 1 = α 长胴体 + β 双三角前翼（黄条 `UH-001-2`）+ γ 蓝主翼（`UH-001-3`）+ T 尾；与 Bandai 合体状态商品图一致，展示架已去净。
- `hawk_separate`：三机齐全且比例/朝向取自官方三机分离商品图：左上 γ（蓝主翼 `UH-001-3`）、中部 α（长胴体红尾 `UH-001-1`）、右下 β（白黄双三角 `UH-001-2`）。
- `hawk_beta_cannon`：β = 白底黄条双三角前翼 + 上置黄色双鳍 + `UH-001-2`；与官方分离图中 β 一致；未混用 α/γ/三号。
- `hawk_gamma_rocket`：γ = 蓝白主翼部 + 上置双鳍 + `UH-001-3`；与官方分离图中 γ 一致；未混用 α/β/三号。
- `hawk_missile`：Hawk 3 机腹视角：圆盘翼、`UH-3` 编号、翼下两根粗导弹炮管/炮口，与 Bandai 机腹商品图一致；导弹为演出符号。

### 4.3 58px 高度可读性

`batch_contact_sheet.png` 含每张 `109×58` 实际尺寸与 `2× 最近邻` 预览；`compare_*.png` 各含 `3×` 放大 + 实际尺寸。58px 下：α 长杆机体+光束、Hawk 2 细长剪影+瞄准命中、Hawk 3 圆盘+绿能、合体 Hawk 1+粗光束、三机编队、β 双三角、γ 蓝翼+火箭群、Hawk 3 机腹+导弹群均可辨。

### 4.4 禁止项检查

- 8 张成品均**无驾驶员/人间体/奥特曼/其他人物**（座舱为暗色玻璃，无人物）。
- 无文字叠字、卡名、费用、水印、媒体角标、边框；仅保留机体上官方印刷的型号/编号/标志。
- 未出现其他机体/非本卡对应的机体（`hawk_separate` 按卡面需求出现 α/β/γ 三机）。
- 既有 11 张先例卡图和他人资产未被改动。

### 4.5 背景一致性

整体统一为深蓝/暗色科幻基调：6 张深蓝星云/发射走廊 + 1 张深蓝机库（`hawk_emerium`）+ 1 张深蓝星云暖色演出（`hawk_gamma_rocket` / `hawk_missile` 的暖色仅作光效）；与切斯特 6 张先例的深蓝/暗色风格一致，不要求逐像素同构图。

## 5. 未确认点与风险

1. **三号改 / 一号改无独立官方造型**：`data/config.json` 中 `hawk3_kai.art` 指向 `assets/art/hawk3.png`、`hawk1_kai.art` 指向 `assets/art/hawk1.png`，知识库写明「`hawk3.png`（三号 / 三号改）」「`hawk1.png`（一号 / 一号改）」。本轮按项目既有口径沿用三号/一号官方本体：`hawk_missile` 用三号机腹（「機体下部にミサイル砲を装備」）商品图；`hawk_high_laser`/`hawk_separate` 用一号合体/三机分离图。未找到「三号改」独立官方设定/商品，若 lead/QA 另有官方三号改参考，需提供后再替换；本记录不宣称三号改有独立官图。
2. **官方基准为 2017 Bandai Hobby メカコレ商品图**（约 9cm 小比例官方模型，页面标注「画像は試作品です」，为涂装/贴花后的展示品），不是剧中道具/CG 截图或设定稿扫描；与剧中可能存在微小细节差。选择理由：官方商品图清晰、视角合适、无水印，且项目既有 `hawk1/hawk2/hawk3` 立绘与 `hawk1_alpha/beta/gamma` 立绘亦以同系列商品图为参考基准。
3. **光是演出**：卡面光束/激光/瞄准环/能量流/能量球/导弹/绿雾/火花/碎片均为程序合成的游戏演出；卡牌文本未规定官方光束形状，故不保证与剧中特效逐帧一致。**机体本身无任何新增实体结构或重绘**。导弹单体为简化发光弹形（呼应 `abylock_missile` 先例），不代表官设单体导弹的精细外形。
4. **α/β/γ 分离形态以「三机分离展示」商品图为基准**：项目既有俯视分离立绘来自更暗的低分辨率截图；本轮改用 1200px 官方商品图抠图，三机身份按 `UH-001-1/2/3` 印花与官方「α=中央胴体、β=ダブルデルタ翼前部、γ=主翼部」说明核对。成品中 α/β/γ 为 3/4 视角而非俯视（与官方商品图一致）。
5. **数据接线**：本轮未修改 `data/cards.json`；8 张卡图已就位，`art` 字段由 content 按任务约定接线为 `assets/art/cards/<id>.png`。若 content 最终改用其他 ID，需同步改名。
6. **背景为程序生成**（非官方场景、非 AI）：深蓝星云/走廊/机库为通用科幻气氛底，不含任何机体/人物/文字；因共享 ComfyUI 排队超时，未采用 AI 背景图。
7. 官方商品图内含展示架/版权字已去除；`hawk_beta_cannon` 机头深蓝座舱、`hawk_high_laser` 合体机腹阴影等暗部由阈值+填洞恢复，均为原图像素，未补画。

## 6. 临时文件清理

- 已删除 `assets/ref/cardart-hawk/`（全部官方参考原图、交叉核对图、网格放大图）。
- 已删除 `assets/raw/cardart-hawk/`（抠图 RGBA、预览拼版、master、预览稿）。
- 已删除未实际使用的 `tools/cardart-hawk-bg.mjs`。
- 保留：8 张最终卡图、`card_art_samples/hawk/` 下 8 张对比表 + 1 张总览 + 本记录、可复核脚本 `tools/cardart-hawk-cut.py`、`tools/cardart-hawk.py`、`tools/cardart-hawk-sheets.py`、`tools/cardart-hawk-check.py`。
- 未删除/未改动任何既有正式资产或他人文件。

## 7. 复现

```powershell
# 官方参考需重新放回 assets/ref/cardart-hawk/（文件名见 §2.1）后才可重跑抠图
python tools/cardart-hawk-cut.py
python tools/cardart-hawk.py
python tools/cardart-hawk-sheets.py
python tools/cardart-hawk-check.py
```


## 8. 旧卡 `hawk_air_combine`：来源补记 → 2026-12-17 lead 授权重做（旧图备份保留）

### 8.1 阶段一：来源补记（旧图，不重做）

> 背景：QA 基线审计指出旧卡 `hawk_air_combine`（既有 11 张之一）缺少 SOURCES / compare 记录。先按 lead 指示仅补来源与对照，旧图未改（sha256 `5de21fa8d81d8bcf12f5d00ec2a3c039d6de61f0ebfd7eb65ab566fd95e04b5b`）。
> 补记结论：旧图（2026-12-15 常规卡批次产出）是深蓝底上三枚相连青蓝能量环的**抽象技能图形**；无官方 Hawk 1 合体形态像素、无任何机体本体，无法与官方参考作部件级核对，不满足“特有卡使用对应机体/武装官方形象”的严格口径（相应补记对照表初版已被本表替换，旧图本体保留在 `legacy_hawk_air_combine.png` 与下方对照表内嵌缩略图）。

### 8.2 阶段二：按 lead 授权重做（2026-12-17）

- 授权：lead 2026-12-17 消息「基于你核查结论……授权你重做这张旧卡……用 Bandai No.13 α号页官方『3機合体』素材，制作新的 `assets/art/cards/hawk_air_combine.png`（375×200/RGB/精确40色），可沿用你 Hawk 合体卡的美术口径；不要用抽象能量环替代机体合体形态。覆盖旧文件前先保留旧文件备份到自检目录……并将新 compare/SOURCES 记录更新（旧图记录保留并说明替换原因）。」
- **旧图备份**：`card_art_samples/hawk/legacy_hawk_air_combine.png`（＝替换前的 `assets/art/cards/hawk_air_combine.png`，375×200 RGB 40 色，sha256 `5de21fa8d81d8bcf12f5d00ec2a3c039d6de61f0ebfd7eb65ab566fd95e04b5b`，与旧基线一致）。
- **新图**：`assets/art/cards/hawk_air_combine.png`，375×200 / RGB PNG / 精确 40 色，sha256 `1a81137cf3a1e853778b25cd01f5609aa2b27d212d32dccdfed6dcaf04c8745f`（旧图 sha256 `5de21fa8…` → 新图 sha256 `1a81137c…`；**请 QA 按新图更新基线 manifest**）。

| 卡名 | 卡 id | 形态（官方参考） | 最终文件（新） | 旧图备份 | 自检对比表 | 官方来源 |
|---|---|---|---|---|---|---|
| 空中合体 | `hawk_air_combine` | ウルトラホーク1号（α+β+γ 合体，UH001；`hawk_high_laser` 同一官方合体本体） | `assets/art/cards/hawk_air_combine.png`（重做后新图） | `card_art_samples/hawk/legacy_hawk_air_combine.png`（旧抽象能量环图，sha256 `5de21fa8…`） | `card_art_samples/hawk/compare_hawk_air_combine.png`（官方参考 + 新图 2×/1:1/58px + 旧图缩略图与替换说明） | 官方参考：Bandai Hobby No.13「ウルトラホーク1号 α号」商品页“3機合体”展示图 <https://www.bandai-hobby.net/item/01_1090/>（官方文字：No.14 β号とNo.15 γ号合体が可能！）；原图 <https://bandai-hobby.net/images/155_2021_s_xxz2xo2m7rwxqpgpim7dzebdulxr.jpg>（`bandai_alpha_155.jpg`，1200×1200；©円谷プロ / BANDAI SPIRITS）；交叉核对 <https://m-78.jp/news/n-5030> |

- **造型来源**：与 `hawk_high_laser` 同一张 Bandai Hobby No.13 α号 商品页「3機合体」官方商品图（`bandai_alpha_155.jpg`）抠出的 **Hawk 1 合体本体**（`tools/cardart-hawk-cut.py --only hawk1` → `cut_hawk1.png`）：α 长胴体 + β 双三角前翼（UH-001-2）+ γ 蓝主翼（UH-001-3）+ T 尾 + 机体黄色条纹。**完全来自官方商品图本体，未重绘、未新增结构。**
- **重做方法**（`tools/cardart-hawk-aircombine.py`；沿用 Hawk 合体卡 `hawk_high_laser` 的美术口径，构图/演出不同）：
  - 1500×800 master：深蓝星空程序背景；官方合体 Hawk 1 本体抠图等比放大（s=0.96，440,120）贴入；轮廓光只落轮廓外侧（青蓝）；gain 0.99 / contrast 1.09 / saturation 1.07 整体微调。
  - 「空中合体」演出（程序合成，不代表官设武器的精确形状）：α 青 / β 琥珀 / γ 蓝 **三色弧形能量尾迹**自三个方向汇入机体上方的合体点（含沿尾迹光点/电弧/光环）+ 合体点三色环与星芒 + 3 道短注入光束 + 合体冲击环 + 短放射光束 + 速度线/光粒/火花；**未用抽象能量环替代机体合体形态，机体本体为画面主体**。
  - 降采样 375×200（BOX）→ Color 1.12 → Contrast 1.06 → quantize(40, MEDIANCUT) → RGB PNG；确定性（固定 rng seed 711/716/717/718）。
- **自检**（`card_art_samples/hawk/compare_hawk_air_combine.png`）：官方参考 + 新图 2× 最近邻 / 1:1 / UI 58px；另含旧图备份缩略图与“旧图记录（保留）与替换原因”。对照可见：新图机体为官方合体 Hawk 1（α+β+γ：长胴体、双三角前翼 UH-001-2、蓝主翼 UH-001-3、T 尾、黄色条纹），与官方商品图一致；58px 下合体机体与合体光爆仍可辨。
- **替换原因**：旧图仅抽象三能量环、无官方机体本体，不满足“特有卡使用对应机体/武装官方形象”的严格口径；新图用官方「3機合体」Hawk 1 本体，贴合原著。
- 旧 `tools/cardart-hawk-aircombine-note.py`（初版补记/旧图对照用）已删除以免误用；现行脚本为 `tools/cardart-hawk-aircombine.py`。参考/中间稿（`assets/ref/cardart-hawk/`、`assets/raw/cardart-hawk/`）出图后已删；留存 `legacy_hawk_air_combine.png`、新 `compare_hawk_air_combine.png`、本记录、新卡图与脚本。
- 复现：
```powershell
# 官方参考 bandai_alpha_155.jpg 放到 assets/ref/cardart-hawk/ 后：
python tools/cardart-hawk-cut.py --only hawk1
python tools/cardart-hawk-aircombine.py --apply
```
