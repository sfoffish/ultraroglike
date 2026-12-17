# 全机体特有卡卡图制作（2026-12-17，用户睡前布置）

## 用户要求

> “美术这边对所有机体的特有卡进行制作，注意形象百分百贴合原著”

执行口径：
- 覆盖当前 `config.mechs[].special` 与 `loadouts[*].special` 的所有机体特有卡（含形态卡）。当前共 **75** 张唯一卡；其中 **11** 张已有图（9 张特有卡 + 2 张形态卡：`delac_cannon`、`full_salvo`、`tornado`、`tornado_three`、`hawk_air_combine`、`abylock_missile`、`strike_vanisher`、`mega_cannon_vanisher`、`ultimate_vanisher_charge`、`ultimate_vanisher_shot`、`hyper_strike_vanisher`）。本轮为其余 **64** 张缺失卡制作卡图。
- 已有 11 张不重做；最终 QA 统一复核 75 张是否都有合法文件、数据引用与来源记录。
- 新卡图制作完成后由 content 统一把 `art` 字段写入 `data/cards.json`（路径约定 `assets/art/cards/<id>.png`），美术不要自行改数据。

## 硬性形象约束（最高优先级）

1. **机体、载具、武器、怪兽、人物的造型只能来自原著官方图像，禁止自由设计/重画/“补全”不存在的结构。** 优先官方商品图（Bandai/Plex 等）、官方设定/剧照/官方宣传图。禁止使用同人重绘、AI 重画的机体作为造型源。
2. 选定参考后，可直接抠出官方本体，仅更换背景、加光束/弹道/能量/护盾/火花等演出；**不得改变本体比例、结构、涂装、编号、标志、机翼/炮管/零件走向**。若 AI 编辑导致本体走样即作废；纯背景和纯光效可以用 AI 或程序合成，但画面中不得出现 AI 重新生成的机体/武器/人物。
3. “百分百贴合原著”按可核查标准执行：每个机体/武装至少一份官方来源记录（URL + 文件名/图注 + 用于哪张卡）；成品与参考并排自检。若找不到能确认的官方参考，**不得用自由设计替代**：标记 blocked 并回报，不产出凑数图。
4. 不出现驾驶员/人间体/奥特曼/其他人物（除非该卡本身明确以此为主题，但本轮特有卡均以机体/载具/武装为主体，应避免人物）；不出现文字、水印、边框、媒体角标。官方参考图上的版权角标不进入成品。
5. 已有 3 张特殊卡先例（德拉克炮/全弹发射/龙卷雷鸣）与 6 张切斯特新卡（`card_art_samples/chester/`）作为风格参考：深蓝/暗色科幻背景、官方机体本体、清晰可读的光效；不要求逐像素同构图。
6. 图片规格：最终 `assets/art/cards/<id>.png`，PNG、**375×200**、RGB、**40 色**（与现有 64 张卡图一致；量化后检查），主体在 58px 高 UI 下可辨认。卡图不显示文字/卡名/费用。
7. 官方参考图尽量使用无水印、清晰、正/侧 3/4 视角；不使用带“Baidu 百科”等水印的缩略图。用过的 `assets/ref/<batch>/` 参考图在完成后删除；中间稿放 `assets/raw/<batch>/`，不带入最终包。**不要删除既有官方美术、他人文件或既有 `assets/ref` 中不属于本批的文件。**

## 批次与分工（第一波）

三个美术工作者并行，写路径互不重叠；所有产物放在自己的 batch 前缀下。

### 第一波：已有官方机体立绘的线路（共 24 张）

**art（A 组，GUTS/胜利队线，8 张）**
`falcon_armament`、`exj_freeze`、`exj_heat`、`max_cannon`、`spark_cannon`、`three_body`、`neo_max_cannon`、`gyuvern_cannon`
- 拥有者：飞燕一号、飞燕EX-J号、雅格迪斯号、斯佩里奥号、胜利神鹰号、库拉克呼号。
- 可优先检查既有官方立绘：`assets/art_hd/` 与 `assets/art/` 的 `falcon`、`exj`、`yagdrasil`、`sperio`、`eagle`、`kurakof` 等（如有高清源优先用高清源；仅作本体来源，必要时另找更清晰的官方参考）。
- 自检目录：`card_art_samples/guts/`；工具/中间稿前缀 `tools/cardart-guts.*`、`assets/raw/cardart-guts/`、`assets/ref/cardart-guts/`。

**art-2（B 组，奥特飞鹰线，8 张）**
`hawk_alpha_beam`、`hawk_precision`、`hawk_emerium`、`hawk_high_laser`、`hawk_separate`、`hawk_beta_cannon`、`hawk_gamma_rocket`、`hawk_missile`
- 拥有者：奥特飞鹰一号α/一号/一号改/一号β/一号γ、二号、三号、三号改。
- 既有立绘：`hawk1`、`hawk1_alpha`、`hawk1_beta`、`hawk1_gamma`、`hawk1_kai`、`hawk2`、`hawk3`、`hawk3_kai` 等；注意 α/β/γ 分离形态与三号/三号改的区别，不能混用机体。
- 自检目录：`card_art_samples/hawk/`；前缀 `tools/cardart-hawk.*`、`assets/raw/cardart-hawk/`、`assets/ref/cardart-hawk/`。

**art-3（C 组，XIO + 科特队线，8 张）**
`xio_scan`、`xio_particle_shot`、`xio_tactical_strike`、`xio_ultimate_particle`、`sssp_private_car`、`heavy_anesthetic`、`mars133_hoist`、`spark8_cover`
- 拥有者：XIO 四机（XIO火枪手/空战马斯凯迪/宇宙马斯凯迪号/陆上马斯凯迪号）、科特队专用车、小型威托、喷气威托、宇宙威托。
- 既有立绘：`xio_musketty`、`sky_musketty`、`space_musketty`、`land_musketty`、`sssp_car`、`mini_vtol`、`jet_vtol`、`space_vtol`（XIO 的 `art_hd` 可能缺失，可查官方参考或 `assets/art`）。
- 自检目录：`card_art_samples/xio-sssp/`；前缀 `tools/cardart-xio-sssp.*`、`assets/raw/cardart-xio-sssp/`、`assets/ref/cardart-xio-sssp/`。

### 第二波（第一波完成/验收后下发，先从下面范围准备，不要先开工）

**art（A 组，UGM 线，13 张）**
`ugm_spark_ray`、`ugm_r1_missile`、`ugm_laser_gun`、`ugm_flame_gun`、`amoeba_overflow`、`ugm_monster_analysis`、`silver_eagle_joint`、`silver_eagle_tactic`、`silver_eagle_split`、`silver_eagle_lure`、`silver_eagle_dash`、`silver_eagle_merge`、`ugm_mothership_repair`
- 拥有者：太空七号、空中战车、银色雄鹰、宇宙妈咪号；这些机体当前无正式立绘，需另找官方参考（UGM 系）。
- 自检目录：`card_art_samples/ugm/`；前缀 `cardart-ugm`。

**art-2（B 组，MAC + XIG 线，14 张）**
MAC：`missile_cluster`、`self_destruct`、`mac2_separate`、`mac2_combine`、`mac2_laser_missile`、`mac2_wide_strike`、`photon_engine`、`uranium_load`、`un105x_bomb`（F-106战斗机、麦基三号/二号/一号）
XIG：`xig_space_laser`、`xig_light`、`entasia_cannon`、`auto_pilot`、`marin_burst`（凤凰喷气机、冒险号、希格战斗机EX、箭鱼7500）
- 自检目录：`card_art_samples/mac-xig/`；前缀 `cardart-mac-xig`。

**art-3（C 组，MAT + TAC + ZAT 线，13 张）**
MAT：`napalm`、`water_jet`、`warhead`、`laser_rocket`（杰罗号、爱罗一号、宇宙爱罗号、爱罗二号）
TAC：`red_flash`、`special_laser`、`supersonic`、`rocket_barrage`（防卫军战机、TAC爱罗号、宇宙号、鹰号）
ZAT：`photon_beam`、`aerial_flip`、`heat_ray`、`box_missile`、`grapple`（安德罗米达、燕子号、神鹰号、天鲸号）
- 自检目录：`card_art_samples/mat-tac-zat/`；前缀 `cardart-mat-tac-zat`。

## 交付文件约定

- 最终卡图：`assets/art/cards/<card_id>.png`，仅写本批缺失的卡，不覆盖其他卡图。
- 自检：`card_art_samples/<batch>/compare_<id>.png`（官方参考 + 成品并排，至少含 2× 最近邻放大与 1:1；可附 58px 预览）；`batch_contact_sheet.png`；`SOURCES.md`（URL、来源图注、对应卡/机体、制作方法与未确认点）。
- 工具：自建脚本放 `tools/cardart-<batch>.*`；不得修改既有 `tools/chester-*`、他人脚本、`data/**`、`js/**`、`tests/**`、`agents/ultraroglike/knowledge.md`、`agent.md` 等。content 负责最终数据接线与知识库补记；QA 负责独立验收。
- 不提交 Git；不构建/发布。
- 每个工作者完成后立即回报：完成卡列表、blocked 列表、官方来源摘要、规格自检、文件路径、遗留风险。不可为凑数降低“原著贴合”标准。

## 已有/待制作的来源线索

- 既有切斯特卡图与比较表：`card_art_samples/chester/`（官方 2024 商品图 + 程序合成光效；参考图已清理，来源记录在 `SOURCES.md`）。
- 知识库：`agents/ultraroglike/knowledge.md` 第 6 节美术管线、各机体线路小节；`agents/ultraroglike/agent.md` 美术流程（硬性）。
- 机体立绘：`assets/art/<mech_id 或命名>.png`、`assets/art_hd/`；很多近期机体无线条图，需要找官方商品图/设定/剧照；不得退而使用 AI 重绘。
- 卡牌说明：`data/cards.json` 的 `name`/`text`/`type`/`damageType`；持有者：`data/config.json` 的 `mechs[].special` / `loadouts`。

## 验收口径（QA 最终）

- 75 张卡均有合法 PNG，最终 64 张新图尺寸 375×200/RGB/40 色、非空白；`cards.json.art` 全部指向存在文件；`config` 中所有 `special`/`loadouts` 卡都存在对应卡图。
- 新图无文字/水印/人物（除需求允许），机体/武装外观与官方参考一致；`SOURCES.md` 可追溯；参考图/临时稿清理；既有 11 张未被覆盖或破坏。
- 回归：数据校验/引擎测试通过；卡图加载相关冒烟可选；不改玩法数值。
- 任何未达到“官方参考可确认”的卡，不得标记完成；必须列 blocked 并在最终汇总说明。
