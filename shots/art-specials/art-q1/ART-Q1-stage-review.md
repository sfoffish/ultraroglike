# ART-Q1 第一波 24 张 · 阶段复核记录（QA）

> 范围：GUTS 8 + Hawk 8 + XIO+SSSP 8，共 24 张新图及三组自检材料。第二波 40 张仍在制作中；`cards.json.art` 尚未接线属预期。本阶段不是最终验收，不对此后完成的第二波或无数据接线下最终结论。未修改任何产品/数据/美术文件。

## 1. 自动规格与材料审计（24/24）

运行（bundled Python + Pillow）：
```powershell
& $py tests/mech-special-art-check.py --baseline-manifest shots/art-specials/baseline-manifest.json
```
- exit 0；`existing_valid=11`（既有 11 张全部仍有效）、`pending=40`（第二波）、`file_not_wired=24`（第一波已落盘、待 content 接线）、`broken=0`、`invalid=0`；`BASELINE_MANIFEST mismatches=[]`（既有 11 张文件哈希未变）。
- 第一波 24/24：最终 PNG 均存在、PNG 可解码、375×200、RGB、无透明、精确 40 色、非空白、非损坏；文件路径均 `assets/art/cards/<id>.png`。
- 第一波 24/24：`card_art_samples/{guts,hawk,xio-sssp}/SOURCES.md` 有实质来源行覆盖（已修复脚本对“未覆盖/未改动”声明行的误匹配；旧 5 张来源缺口仍被正确列为 WARN，不在本阶段返工）。
- 第一波 24/24：`compare_<id>.png` 存在（三批各 8 张）；三批 `batch_contact_sheet.png` 均存在且可解码。
- `data/cards.json` 中第一波 24 张均尚无 `art` 字段（0 接入）——按任务口径 **预期，不算失败**；最终需由 content 接线后通过 `--final` 门禁。
- 第一波临时清理：`assets/ref/cardart-{guts,hawk,xio-sssp}` 与 `assets/raw/cardart-{guts,hawk,xio-sssp}` 均不存在；第二波 `assets/raw/cardart-ugm`、`assets/raw/cardart-mat-tac-zat` 正在并行制作，不误判为第一波残留。

批次汇总（证据 `wave1-audit.json` / `wave1-audit-summary.txt`）：

| 批次 | 卡数 | 规格有效 | SOURCES 覆盖 | compare 覆盖 | 最终图已落盘/未接线 |
|---|---:|---:|---:|---:|---:|
| GUTS（guts） | 8 | 8/8 | 8/8 | 8/8 | 8/8（待接线） |
| Hawk（hawk） | 8 | 8/8 | 8/8 | 8/8 | 8/8（待接线） |
| XIO+SSSP（xio-sssp） | 8 | 8/8 | 8/8 | 8/8 | 8/8（待接线） |

## 2. 人工抽检（对比表并排复核）

按 `QA-plan.md` 每线路 ≥4 张（实际共 17 张 compare 逐张查看 + 3 张批次总览）：

- **GUTS**（4 张 compare + 总览 8 张）：`falcon_armament`、`exj_freeze`、`spark_cannon`、`three_body`。
  - 观察：官方商品图/官方商品实物照与成品本体轮廓、配色、编号/标识一致；EX-J 官方参考图上的日文说明框和版权字未进入成品；三体战术三机齐全；无驾驶员/人物、无叠字/水印/边框；光束/电弧为程序演出。`spark_cannon` 使用 SGM-09 官方商品实物照，未沿用与官方不符的旧 `sperio` 立绘。
- **Hawk**（6 张 compare + 总览 8 张）：`hawk_alpha_beam`、`hawk_beta_cannon`、`hawk_gamma_rocket`、`hawk_high_laser`、`hawk_separate`、`hawk_missile`。
  - 观察：α/β/γ 的 `UH-001-1/2/3` 编号与形态未串；分离战术三机齐全；高能激光为官方合体形态；展示架/版权字已去除；无人物/水印/边框。`hawk_missile` 采用 Hawk 3 机腹官方商品图（三号改无独立官方造型，见 §3）。
- **XIO+SSSP**（7 张 compare + 总览 8 张）：`xio_scan`、`xio_ultimate_particle`、`xio_tactical_strike`、`sssp_private_car`、`heavy_anesthetic`、`mars133_hoist`、`spark8_cover`。
  - 观察：XIO 四机参考为 Fandom 官方 CG 透明渲染（对应关系与既有立绘同源）；SSSP 为 2017 官方商品模型图，官方参考的水印/版权字未进入成品；`mars133_hoist` 使用官方 S111 喷气威托商品图 + Fandom `Mars_133.png` 道具图，成品无人物/水印；`heavy_anesthetic`/`spark8_cover` 成品为官方机体 + 抽象麻醉/火花光效，未出现道具枪本体（见 §3）。

未逐张并排人工看的其余 7 张 compare：`exj_heat`、`max_cannon`、`neo_max_cannon`、`gyuvern_cannon`、`hawk_precision`、`hawk_emerium`、`xio_particle_shot`。它们已通过规格/接线/来源/compare 文件自动化核对，并在批次总览中可见；建议最终验收前补逐张或按 lead 要求扩大抽检。QA 只读了本地 SOURCES/对比表，未联网逐条复核官方 URL/原始图。

## 3. 需 lead/content 知悉或裁定的事项（非本轮硬性失败）

1. **Hawk 一号改 / 三号改的独立官方造型缺失**：SOURCES.md §5.1 明确：`hawk3_kai`、`hawk1_kai` 没有独立官方设定/商品参考；`hawk_missile` 按项目既有口径沿用 Hawk 3 官方本体，`hawk_high_laser`/`hawk_separate` 沿用 Hawk 1 官方本体。未自由设计，但若“100% 贴合原著”要求每个卡名对应独立官方形态，这几张应按 blocked/待裁定处理，而不是宣称已有三号改/一号改独立官图。回派/裁定：lead + content + art。
2. **XIO / SSSP / MARS-133 来源口径**（SOURCES §6 已自述）：
   - XIO 四机为 Fandom Wiki 用户上传的官方 CG 透明渲染，非官方域名直链、原始官方链接未确认；身份已用圆谷/Bandai 页面交叉核对（与 lead 已知口径一致）。
   - `mars133_hoist` 的 `Mars_133.png` 上传来源未标明（道具/授权复刻未确认），且“钢索吊装枪体 + 四连光束”是程序合成演出，不是官方剧照。
   - `heavy_anesthetic` 与 `spark8_cover` 因无合适且不含人物的官方道具图，只用了官方机体 + 抽象麻醉/火花光效，未画“麻醉弹/火花8号”道具本体；若最终要求卡面对应武装本体可见，需另补官方道具参考后由 art 重做，否则需 lead/content 明确接受此演出方案。
   - `xio_tactical_strike` 无同名官方招式，采用通用战术打击演出（机体本体来自官方渲染）。
3. **GUTS 既有立绘依赖/演出推定**（SOURCES §6）：`max_cannon` / `neo_max_cannon` / `gyuvern_cannon` 的机体本体来自项目既有官方立绘（`assets/art_hd/yagdrasil.png` / `kurakof.png`，仓库未保留其原始外部官方 URL 的逐卡记录）；`neo_max_cannon`/`gyuvern_cannon` 的光束发射口和形态为推定（`gyuvern_cannon` 剧中未使用、无官方发射画面）；`exj_freeze`/`exj_heat` 共用官方 EX-J 完整飞行形态本体，不拆分 α/β。既有 `sperio.png` 疑与 SGM-09 不符（本卡未使用，属既有资产问题，不在第一波改动范围）。回派/裁定：lead/content 确认口径。
4. **非阻断卫生项**：观察到未跟踪 `tools/__pycache__/cardart-xio-sssp.cpython-312.pyc`（疑似美术脚本运行缓存），非参考图/中间稿图片，未清理；可交 art 在收尾时删除，不影响本阶段规格结论。
5. 旧 5 张既有卡图来源/对比记录缺口仍存在（`delac_cannon`、`full_salvo`、`tornado`、`tornado_three`、`hawk_air_combine`），按 lead 口径本阶段不返工；最终汇总时仍需说明或由 art 补记录。

## 4. 阶段结论

- 第一波 24 张：**规格、文件落盘、三组 SOURCES/compare/总览材料、临时清理均通过**；既有 11 张哈希未变；data 未接线属预期。
- 人工抽检（17 张 compare + 总览）**未发现**成品自带水印/人物/明显串机体或错形态；所有官方参考中的媒体水印/版权字均未进入成品；光效/部分武器演出已按 SOURCES 披露。
- 需 lead/content 裁定/知悉的主要事项集中在 **Hawk 一号改/三号改无独立官方参考**、XIO/MARS-133/SSSP 来源口径、`heavy_anesthetic`/`spark8_cover` 未画武器本体及 GUTS 既有立绘/发射口推定。上述不由 QA 修改，等待 lead 安排。
- **尚未最终验收**：第二波 40 张、content 接线后的全量 75 张 `--final` 门禁、其余 7 张 compare 的逐张人工复核；待第二波全部完成 + content 接线后执行。
