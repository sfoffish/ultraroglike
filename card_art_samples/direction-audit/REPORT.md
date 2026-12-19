# ART-DIRECTION-01 · 特有卡炮火射击方向全量复查 + 重绘报告

- 日期：2026-12-18（art）
- 工作目录：`D:\ultraroglike`
- 后续变更注记（2026-12-18）：`brave_crusher_ray` 已由后续任务 `CARD-REDRAW-BRAVE-CRUSHER-01` 重绘为雁-强袭凤凰号（Gun Phoenix Striker）机体光束（原为梦比优斯）；本表该卡观察已按新图更新，方向结论仍 PASS。详见 `mirai-shingo/SOURCES.md` §10。
- 范围：`data/config.json` 的 `mechs[].special` + `mechs[].loadouts[*].special` + `mechs[].variants[].id` 去重后的 **97 张**特有卡（全部有 art 文件），以及 lead 指定的 32 张炮火/射击向重点。
- 机读结果：`card_art_samples/direction-audit/direction_audit.json`（逐卡 97 条，含 verdict / observation / focus 标记）；全量 2× 联系表：`sheets/sheet_01.png` … `sheet_11.png`。

## 1. 结论

- **97/97 全部过目**（11 张 2× 联系表全量扫一遍 + 35 张疑点/重点单卡 3× 放大 + 36 张其余攻击卡 2× 放大；非射击技能/诅咒 31 张按规则记 N/A 并注明）。
- **发现并修正 1 张严重反向：`rocket_barrage`（联排火箭弹）**。原图 TAC Falcon 机首朝右，但四波 12 道火箭射向机身左下方（机尾一侧）；已改为官方本体顺时针旋转 90°（机首朝左）、火箭自翼下发射位向画面左侧前方扇形射出，目标爆点全部位于机首前半区。
- 其余疑点逐张核实后均不成立：`delac_cannon`（中央 Hyper Rail Gun 向画面右下，官方商品图同构）、`exj_freeze`（α 号翼尖冷光束炮位向左）、`heat_ray`（Condor 1 机首向右）、`xio_particle_shot`（Sky Muskety 机首 / 双翼炮向右）、`missile_cluster`（用户确认 F-106 机首朝右、弹向右）、`hawk_beta_cannon` / `hawk_gamma_rocket` / `hawk_missile`、`dash_ragnarok_missile`、`spark8_cover`、`phoenix_strike`（非弹道）、`twin_rapid_cannon` 等均方向正确或为 N/A。
- 重绘后规格：`rocket_barrage.png` 仍为 375×200 / RGB PNG / 40 色；旧图备份 `before_rocket_barrage.png`（sha256 `acc38b14…`），新图 sha256 `da7fdc2c…`。

### 分类计数

| 口径 | PASS | 保留（披露） | N/A | REDRAW | 合计 |
|---|---:|---:|---:|---:|---:|
| 审计初判（重绘前） | 49 | 8 | 39 | 1 | 97 |
| 重绘完成后 | 50 | 8 | 39 | 0 | 97 |

> 口径：PASS = 可见弹道/弹头从炮口（或发射管）出射且沿炮管/机头前方；保留（披露）= 方向正确但发射点、束形或弹体属演出推定（原 SOURCES 已披露）；N/A = 技能/增益/切换/纯防御/效果攻击、炸弹投放或没有可见炮口弹道；REDRAW = 严重偏离。
**方向正确合计（PASS + 保留）为 58/58 张攻击卡（其余 N/A 39 张中包含 31 张 skill/curse 与 8 张无炮口/效果向 attack）。待重绘 0 张。**

### 32 张重点清单结果
重点 32 张初判：PASS 18、保留（披露）5、N/A 8、REDRAW 1；重绘后 PASS 19。
N/A 的 8 张重点：`falcon_armament`（skill 武装化改造）、`napalm`（机腹投弹）、`warhead`（弹头装填）、`uranium_load`（装填 skill）、`un105x_bomb`（仅机首前爆炸、无弹体）、`ugm_r1_missile`（skill 发射轨迹）、`dash_attack_switch`（skill 切换）、`phoenix_strike`（火焰俯冲光环、无弹道）。

## 2. REDRAW 详情：`rocket_barrage`（联排火箭弹）

- **原图问题（严重）**：官方 `TAC_Falcon.png` 俯视图中机首朝下、尾翼朝上；旧图用 `rot=-90°`（逆时针）把机首转到画面右侧，但旧 recipe 的 4 波 12 道火箭尾焰全部射向画面左下（机尾一侧），等同于机头朝右、火箭从机翼下往后飞 → 判定 **REDRAW**。对照旧图：`before_rocket_barrage.png`、`legacy_compare_rocket_barrage.png`。
- **官方参考（未换素材）**：`TAC_Falcon.png`（816×1438 RGBA，Fandom Ultraman Wiki `File:TAC_Falcon.png` 的官方透明道具俯视图；来源 URL 与原 `mat-tac-zat/SOURCES.md` §2.2 相同）。本次重新取得的是 `assets/ref/mech-gap/TAC_Falcon.png` 的同一文件（实际字节为 WEBP，转存 PNG；尺寸一致 816×1438），并放回 `assets/ref/cardart-mat-tac-zat/TAC_Falcon.png` 供重绘；仅作参考，出图后清理。
- **重绘做法**（`tools/cardart-direction-audit.py`）：同一官方 TAC Falcon 去背景透明本体、同比例 0.68、同配色/轮廓光/背景（night_battle）/四波 12 道火箭语汇；**仅改旋转方向与弹道**：改为 `rot=+90°`（顺时针）使机首朝左，火箭发射点仍是官方切图的翼下 4 个发射位（原坐标），目标改为机首前方（画面左侧）的 4 组共 12 个爆点；无任何机体/武器造型重绘或新增结构。
- **修改文件**：`assets/art/cards/rocket_barrage.png`（唯一改动的正式卡图）；`card_art_samples/mat-tac-zat/SOURCES.md` 追加 §9 更新；`card_art_samples/mat-tac-zat/compare_rocket_barrage.png` 更新为修正后的对比；`card_art_samples/mat-tac-zat/batch_contact_sheet.png` 用同脚本 `make_contact()` 重生（新图替换旧缩略图）。新增 `card_art_samples/direction-audit/` 证据与 `tools/cardart-direction-audit.py`。
- **前后对比**：`compare_rocket_barrage_before_after.png`（左旧右新，2× + 1× + 58px 预览）；`after_contact_sheet.png`（受影响卡 2× 总览）。
- **自检**：修改前 `rocket_barrage.png` sha256 `acc38b14b8c4a7e80ffa68b5538f941e6471b8d45b54dbbc7c4642e0d8386d32`（旧图备份逐字节一致）；修改后 sha256 `da7fdc2ce80c60910bc73f17bbd0ac387605918db4dbf934942947d52a7afe6b`，26870 bytes，375×200，RGB，40 色。新图可见：机首（驾驶舱/空速探针）朝左，四波火箭从翼下向画面左下前方扇形射出，爆点位于机首前方半区；尾部（X 形尾翼）在右，未被火箭/光效盖住；机体辨识与旧图相同。
- **需 QA 注意**：`shots/art-specials/baseline-manifest.json` 里 `rocket_barrage` 的旧 hash `acc38b14…` 会因本次授权重绘而失配，需按新 hash `da7fdc2c…` 作一次授权更新（该 manifest 不在 art 可写范围，本次未动）。

## 3. 逐卡判定表（97 张）

> 观察列：炮口/发射点在哪、弹道/尾迹朝哪边；『重绘』列：是/—。全部 97 张的 type/damageType/batches 机读在 `direction_audit.json`。

| # | id | 名称 | 类型 | 结论（重绘后） | 炮口位置 / 方向观察 | 重绘 |
|---:|---|---|---|---|---|---|
| 1 | `falcon_armament` | 武装化改造 | skill/- | N/A | 技能【武装化改造】。图上有 GUTS Wing 1 机首光束朝左、与机首同向（视觉无误），但按非射击技能记 N/A。 | — |
| 2 | `delac_cannon` | 德拉克炮 | attack/light | PASS | GUTS Wing 2 ハイパーモード：中央ハイパーレールガン炮身在右下、橙金光束自该炮口沿炮管轴线向右下射出；与官方商品图 w2_2 的デキサスビーム构型一致（卡名归属问题见 legacy-guts，非本审计）。 | — |
| 3 | `exj_freeze` | 冷冻光束 | attack/light | PASS | GUTS Wing EX-J 完整飞行形态：冷光束自左上翼尖的光束炮荚舱发出、向画面左方射出，与 α号翼尖冷光束炮位和机头方向一致。 | — |
| 4 | `exj_heat` | 高热光束 | attack/light | PASS | GUTS Wing EX-J：橙红高热束自机首（β号机首位置，画面左下）沿机头朝向左下前方喷出，命中火花在机头前方。 | — |
| 5 | `max_cannon` | 麦克斯炮 | attack/light | PASS | Artdessei 舰首朝左下；蓝白主束从舰体中部前炮座向左/左下前射，沿舰体前进方向。 | — |
| 6 | `full_salvo` | 全弹发射 | attack/firepower | 保留（披露） | Artdessei 朝左下；多道蓝白炮束从中前部甲板/炮位向左前方射出，方向一致。官方没有『全炮门齐射』指定镜头，发射点与束数为程序演出，保留（披露）。 | — |
| 7 | `spark_cannon` | 火花轰炮 | attack/firepower | 保留（披露） | GUTS Eagle α Speriol 机首朝左；金白大束自机首下方朝左前射出。官方 Spark Bomber 为机体下部大口径炮、画面从机首下方发射属演出推定；方向一致，保留（披露）。 | — |
| 8 | `tornado` | 龙卷雷鸣 | attack/light | PASS | 合体 GUTS Eagle 机首朝左；蓝白トルネードサンダー主束自机首向左沿轴线前射，命中外缘。 | — |
| 9 | `three_body` | 三体战术 | skill/- | N/A | 技能【三体战术/分离】；三机分离阵位，无射击弹道。 | — |
| 10 | `tornado_three` | 三机齐射 | attack/light | PASS | α（左上红白）、β（右上蓝白）、γ（左下黄白）三机机首均朝左；每机光束自各自机首向左沿机头前射（α/γ 射出左缘，β 长束至左缘）。 | — |
| 11 | `neo_max_cannon` | 新麦克斯炮 | attack/light | 保留（披露） | Clarkov NF-3000 正面朝前（舰体朝画面左下）；蓝白主束自舰体前下方向左下前射。没有高清官方发射口图，发射点与束形为演出推定；方向向前，保留（披露）。 | — |
| 12 | `gyuvern_cannon` | 居韦恩炮 | attack/firepower | 保留（披露） | Clarkov NF-3000 正面朝前；橙红双束自左右前部炮荚向画面中下方（前方目标）汇聚射出。官方ギューベルン砲本编未使用、无发射画面，炮荚位置/双束形态为艺术推定；方向朝前，保留（披露）。 | — |
| 13 | `sssp_private_car` | 私车公用 | skill/- | N/A | 技能【私车公用】；无射击。 | — |
| 14 | `heavy_anesthetic` | 强效麻醉弹 | skill/- | N/A | 技能【强效麻醉弹】；虽有机首向左的绿色光迹，但为眩晕技能演出、无炮口弹道可判；N/A。 | — |
| 15 | `mars133_hoist` | 吊装 | attack/physical | PASS | 吊在 S111 机腹下方的 MARS-133 长枪管枪口朝左；四道橙白光束自枪口向左前射出、命中左侧。 | — |
| 16 | `spark8_cover` | 火花8号掩护 | attack/firepower | PASS | 宇宙威托 117 机首朝左；六道橙金火花光弹自机首向左扇形前射（抽象光弹、非官方弹体），方向一致。 | — |
| 17 | `hawk_alpha_beam` | α光束 | attack/light | PASS | 鹰一号 α 分体机首朝左下；白光束自机首向左下沿机头方向射出。 | — |
| 18 | `hawk_precision` | 宇宙精准打击 | attack/light | PASS | 鹰二号（宇宙精准打击）前部机首/探针在左；白束自机首前端向左直线射出至左侧命中光斑。 | — |
| 19 | `hawk_emerium` | 艾梅利姆能量供给 | skill/- | N/A | 技能【艾梅利姆能量供给】；机周能量光环，无射击。 | — |
| 20 | `hawk_high_laser` | 高能激光 | attack/light | PASS | 鹰一号机首朝左下；蓝白高能激光自机首向左下前射。 | — |
| 21 | `hawk_separate` | 分离战术 | skill/- | N/A | 技能【分离战术】；三机编队，无射击。 | — |
| 22 | `hawk_beta_cannon` | β激光炮 | attack/firepower | PASS | 鹰一号 β 分体机首在左（左端有蓝色传感器、翼根前伸）；两道青白光束自机首向左前射。 | — |
| 23 | `hawk_gamma_rocket` | γ火箭炮 | attack/physical | PASS | 鹰一号 γ 分体机首朝左下；火箭自翼下/机腹发射位朝机首前方（左下）成束射出，爆点也在左下。 | — |
| 24 | `hawk_air_combine` | 空中合体 | skill/- | N/A | 技能【空中合体】；无射击。 | — |
| 25 | `hawk_missile` | 飞鹰导弹 | attack/firepower | PASS | 鹰三号改（UH-3 圆环机）长炮管指向左下；导弹尾迹自炮管口向左下前射并命中左下目标。 | — |
| 26 | `xio_scan` | XIO 战术扫描 | skill/- | N/A | 技能【XIO 战术扫描】；扫描光束自空战马斯凯迪机首朝左下，非射击技能，N/A。 | — |
| 27 | `xio_particle_shot` | XIO 粒子射击 | attack/firepower | PASS | 空战马斯凯迪官方图机首朝右下；蓝白双光子束从两翼炮荚向右（机头前方）射出，与官方 SkyMuskety 透明图方向一致。 | — |
| 28 | `xio_tactical_strike` | XIO 战术打击 | attack/physical | 保留（披露） | 宇宙马斯凯迪机首/前翼朝左下；一道白束自左侧前缘向左打到爆点。该卡是通用『战术打击』演出、未找到同名官方招式，方向向前但发射点为演出；保留（披露）。 | — |
| 29 | `xio_ultimate_particle` | XIO 终极粒子炮 | attack/firepower | PASS | 陆上马斯凯迪长黄色炮塔朝右；青白巨束自炮口向右射出，命中爆点/环在右侧前方。 | — |
| 30 | `napalm` | 凝固汽油弹 | attack/firepower | N/A | 凝固汽油弹：MAT Gyro 机腹向下投放火流/火池，不是炮口前射的弹道；按航空炸弹投放效果记 N/A。 | — |
| 31 | `water_jet` | 水流推进机动 | skill/- | N/A | 技能【水流推进机动】；水流从机首下方喷向左下，属推进/护盾技能，N/A。 | — |
| 32 | `warhead` | 加装弹头 | attack/firepower | N/A | 技能/效果【加装弹头】；左侧三色弹头光核与机体能量连线为装填演出，无发射弹道，N/A。 | — |
| 33 | `laser_rocket` | 激光炮火箭 | attack/light | PASS | MAT 爱罗2号机首朝左；三枚火箭与两道激光从机首/前下方朝左前射，尾焰在右端、弹头/命中在左。 | — |
| 34 | `red_flash` | 红色闪光炮 | attack/light | PASS | 四架 F-4 机首朝左；红白闪光束自各机机首向左前射。 | — |
| 35 | `special_laser` | 特殊激光 | attack/light | PASS | TAC 爱罗号机首朝左下；一道束自机首向左下、一道自左翼炮舱向左射出，均朝前。 | — |
| 36 | `supersonic` | 超音速飞行 | skill/- | N/A | 技能【超音速飞行】；机首蓝白激波环，无弹道。 | — |
| 37 | `rocket_barrage` | 联排火箭弹 | attack/firepower | REDRAW → PASS | 修改前：TAC Falcon 机首朝右（逆时针转 90°），四波 12 道火箭却射向机身左下方（机尾后方），严重反向。修改后：顺时针旋转 90° 使机首朝左，火箭仍从翼下发射位出发，朝画面左侧/左下前方扇形射出，目标爆点均在机首前半区；重绘后 PASS。 | 是（已重绘） |
| 38 | `photon_beam` | 光子能量束 | attack/light | PASS | 安德罗米达（官方 OP 剧照）箭体前部朝右上；青白光子束自前上端沿箭体轴线向右上（画面外）射出。 | — |
| 39 | `aerial_flip` | 空中翻筋斗 | skill/- | N/A | 技能【空中翻筋斗】；翻滚/护盾，无射击。 | — |
| 40 | `heat_ray` | 热能光束发射器 | attack/light | PASS | 神鹰号 Condor 1 机首朝右；橙红热能束自机首向右沿轴线射出，命中爆环在右。 | — |
| 41 | `box_missile` | 箱型导弹 | attack/firepower | 保留（披露） | 天鲸号机首朝左下；4 枚箱形发光弹从两侧翼根发射位向画面左前飞出、爆点在左。弹体为简化几何发光块（非官方单体），方向正确；保留（披露）。 | — |
| 42 | `grapple` | 钩锁 | attack/physical | N/A | 攻击【钩锁】；缆绳从机腹/前下向左下目标，非炮口弹道，N/A。 | — |
| 43 | `missile_cluster` | 导弹集群打击 | attack/firepower | PASS | 用户确认的 F-106 三机机首朝右；导弹尾迹/弹头自机首/翼下向右（前方）飞出、爆点在右；与用户原图朝向一致。 | — |
| 44 | `self_destruct` | 自爆突击 | attack/physical | N/A | 攻击【自爆突击】；MAC-2 机体后方/侧面的爆炸是自爆效果，不是射击，N/A。 | — |
| 45 | `mac2_separate` | 分离机动 | skill/- | N/A | 技能【分离机动】；无射击。 | — |
| 46 | `mac2_combine` | 合体机动 | skill/- | N/A | 技能【合体机动】；无射击。 | — |
| 47 | `mac2_laser_missile` | 激光导弹连发 | attack/light | PASS | Mackie 2 合体形态：机首探针在左、叉形尾翼在右；两道蓝白激光自机首向左沿轴线射出。 | — |
| 48 | `mac2_wide_strike` | 分离广域打击 | attack/light | 保留（披露） | Mackie 2 分离 α（上）与 β（下）机首均朝左；多道光束自各自机首/圆盘翼向左前方扇形射出。方向一致；旧刊书页扫描参考与广域光束扇为演出，保留（披露）。 | — |
| 49 | `photon_engine` | 光子力引擎全开 | skill/- | N/A | 技能【光子力引擎全开】；无射击。 | — |
| 50 | `uranium_load` | MAC铀燃料装填 | skill/- | N/A | 技能【MAC 铀燃料装填】；无射击弹道。 | — |
| 51 | `un105x_bomb` | UN-105X炸弹 | attack/firepower | N/A | 画面只有 Mackie 1 机首前方的巨大爆炸/冲击环（纯能量演出，无弹体/炮口弹道；原 SOURCES 说明不画 UN-105X 弹体）；N/A。 | — |
| 52 | `ugm_spark_ray` | 电光棒射线 | attack/light | PASS | UGM 宇宙站主体向左发射青白射线，光束沿发射口向外朝左。 | — |
| 53 | `ugm_r1_missile` | 在途R-1导弹 | skill/- | N/A | 技能【在途 R-1 导弹】；画面为地面发射竖直升空后向右上锁定三目标的轨迹（非机炮口），N/A。 | — |
| 54 | `ugm_laser_gun` | UGM光线枪·激光 | attack/light | PASS | UGM 光线枪银蓝枪身水平朝右，枪口在右；蓝白激光自枪口向右射出。 | — |
| 55 | `ugm_flame_gun` | UGM光线枪·火焰 | attack/firepower | PASS | 同一 UGM 光线枪朝右；橙白火焰自枪口向右喷出。 | — |
| 56 | `amoeba_overflow` | 外溢阿米巴 | curse/- | N/A | 诅咒【外溢阿米巴】；绿色溢出效果，无射击。 | — |
| 57 | `ugm_monster_analysis` | 怪兽分析摄影 | skill/- | N/A | 技能【怪兽分析摄影】；机首朝左的青色扫描光纹向左，非射击，N/A。 | — |
| 58 | `silver_eagle_joint` | 银鹰联合射击 | attack/firepower | PASS | 银鹰联合形态机首朝左下；多道青白束自机首/翼前缘炮位向左前方射出。 | — |
| 59 | `silver_eagle_tactic` | 战术机动 | skill/- | N/A | 技能【战术机动】；护盾。 | — |
| 60 | `silver_eagle_split` | 分离机动 | skill/- | N/A | 技能【分离机动】；无射击。 | — |
| 61 | `silver_eagle_lure` | β号诱敌机动 | skill/- | N/A | 技能【β号诱敌机动】；橙色锁定环，无射击。 | — |
| 62 | `silver_eagle_dash` | α号折刀飞行 | attack/firepower | PASS | α号折刀飞行机首朝左下；长束自机首向左下前射。 | — |
| 63 | `silver_eagle_merge` | 合体机动 | skill/- | N/A | 技能【合体机动】。 | — |
| 64 | `ugm_mothership_repair` | 母舰修整 | skill/- | N/A | 技能【母舰修整】；无射击。 | — |
| 65 | `marin_burst` | 马林爆裂炮 | attack/firepower | PASS | Siren 7500 船首朝左；两道橙白爆裂炮束自船首黄色炮位向左前方射出。 | — |
| 66 | `xig_space_laser` | 对空间激光系统 | attack/light | PASS | G.U.A.R.D. 对空间激光卫星；长束从卫星右侧发射口向右射出。 | — |
| 67 | `xig_light` | 光！ | skill/- | N/A | 技能【光！】；金色光之手，无射击。 | — |
| 68 | `entasia_cannon` | 恩塔西亚炮 | attack/light | PASS | 恩塔西亚号（黑灰战机）机首朝左下；三道光束自机首向左前射出。 | — |
| 69 | `auto_pilot` | 智能驾驶模式 | skill/- | N/A | 技能【智能驾驶模式】；护盾。 | — |
| 70 | `abylock_missile` | 阿比洛克导弹 | attack/firepower | PASS | Chrom Chester γ 机首/翼前炮位朝左；导弹/光迹自机首翼前向左前方射出，命中左侧。 | — |
| 71 | `strike_vanisher` | 突击射线 | attack/light | PASS | Strike Chester 顶炮塔朝左；青白主束自炮塔向左射出。 | — |
| 72 | `mega_cannon_vanisher` | 百万加农突击射线 | attack/light | PASS | Mega Cannon Chester 双联长炮管朝左；暖白双束自炮口向左射出。 | — |
| 73 | `hyper_strike_vanisher` | 超级突入射击 | attack/light | PASS | Hyper Strike Chester 机首朝左下；多道锐利光束从机头前部向左下前射。 | — |
| 74 | `ultimate_vanisher_charge` | 终极射线充能 | skill/- | N/A | 技能【终极射线充能】；无射击。 | — |
| 75 | `ultimate_vanisher_shot` | 终极射线射击 | attack/light | PASS | Hyper Strike Chester 前部长炮管朝左；粗壮终极射线自炮口向左射出。 | — |
| 76 | `dash_broadside_missiles` | 两舷导弹 | attack/firepower | PASS | DASH 飞鸟3号机首朝左；两舷各 3 枚（共 6）导弹自机首两侧荚舱向左前飞，弹头朝左、尾焰在右。 | — |
| 77 | `dash_ray_wingblade` | 切割射线翼刃 | attack/physical | PASS | DASH 飞鸟2号攻击形态机首朝左下；两道青白翼刃自左右翼尖向前弧射，刃尖朝左。 | — |
| 78 | `dash_melee_switch` | 切换近战模式 | skill/- | N/A | 技能【切换近战模式】；环形脉冲，无常规弹道。 | — |
| 79 | `dash_energy_burst` | 能量波爆击 | attack/light | PASS | DASH 飞鸟1号通常形态机首朝左；蓝白能量束自机首向左前射。 | — |
| 80 | `dash_cutting_blade` | 切割光线翼片 | attack/physical | PASS | DASH 飞鸟1号攻击形态机首朝左；金色翼刃自翼尖/机首向左前方射出。 | — |
| 81 | `dash_attack_switch` | 切换攻击模式 | skill/- | N/A | 技能【切换攻击模式】。 | — |
| 82 | `dash_ragnarok_missile` | 空对空诸神黄昏导弹 | attack/firepower | PASS | DASH 母舰机首朝左下；4 枚诸神黄昏导弹自前上发射舱口向左前飞，红橙弹头朝左、尾焰在右。 | — |
| 83 | `dash_final_laser` | 最终极限激光炮 | attack/light | PASS | DASH 母舰攻击形态机首朝左；蓝白极限激光自舰首向左沿轴线射出。 | — |
| 84 | `rapid_fire_cannon` | 速射机炮 | attack/firepower | PASS | 飞翼号机首朝左；机首两侧炮口向左连射曳光弹/弹道，命中/弹头在左。 | — |
| 85 | `meteor_unlock` | 流星技术解禁 | skill/- | N/A | 技能【流星技术解禁】；光环/装置。 | — |
| 86 | `meteor_spacium_missile` | 流星技术·斯卑修姆弹头导弹 | attack/light | PASS | 飞翼号翻转后机首朝右；导弹从机背运输舱口向右上飞行，弹头在右、尾迹在左，沿机头方向（弹体通用披露见原 SOURCES）。 | — |
| 87 | `pulse_ray` | 脉冲射线 | attack/light | PASS | 装载号机首朝左下；蓝白脉冲光束自机首 Variable Pulser 向左沿轴线射出。 | — |
| 88 | `meteor_blinger_fan` | 流星技术·布灵格扇 | attack/physical | N/A | 攻击效果【布灵格扇】；左侧旋风/光扇，无弹道，按效果攻击记 N/A。 | — |
| 89 | `gatling_detonator` | 加特林引爆器 | attack/light | PASS | 推进号机首朝左；6 道青白光束从机首/翼下前向炮位向左扇形射出（炮口位为官方商品图的近似）。 | — |
| 90 | `meteor_spiral_wall` | 流星技术·螺旋防御墙 | skill/- | N/A | 技能【螺旋防御墙】；护盾。 | — |
| 91 | `brave_crusher_ray` | 英勇粉碎射线 | attack/light | PASS | 雁-强袭凤凰号（Gun Phoenix Striker）官方透明图：机首朝右，金白+青白强光束自机首前端沿机首轴向右前射出（CARD-REDRAW-BRAVE-CRUSHER-01 重绘后；旧版梦比优斯图已废弃）。 | — |
| 92 | `phoenix_strike` | 凤凰强袭 | attack/firepower | N/A | 攻击【凤凰强袭】；机体周围火焰环/凤凰俯冲效果，无炮口或弹道，N/A。 | — |
| 93 | `spacium_warhead_volley` | 斯卑修姆弹头弹齐射 | attack/light | PASS | 纯弹体演出：三枚斯卑修姆弹头朝右上飞，弹头在前、尾焰在后；无发射器/炮口（缺 Gun Crusader MX 官方图），但无反向；PASS（披露见 mirai-shingo SOURCES）。 | — |
| 94 | `twin_rapid_cannon` | 联装速射机炮 | attack/firepower | PASS | 装载号机首朝左下；两道橙白弹链从尾部上方双联旋回炮塔向左前方射出。 | — |
| 95 | `meteor_rearm` | 流星技术二次解禁 | skill/- | N/A | 技能【流星技术二次解禁】；装置/双环。 | — |
| 96 | `phoenix_cannon` | 凤凰加农炮 | attack/firepower | 保留（披露） | 凤凰巢（底座形态）顶部炮位的金白主束射向左上；底座形态入画、炮口位置与飞行形态为演出假设（官方飞行形态缺图）；方向朝前，保留（披露）。 | — |
| 97 | `meteor_phoenix_miracle` | 流星技术·凤凰奇迹 | attack/light | N/A | 攻击【流星技术·凤凰奇迹】；Phoenix Nest + 全屏放射光辉，无弹道，N/A。 | — |

## 4. 保留（披露）8 张（方向通过，但发射点/束形/形态有披露）

- `full_salvo`（全弹发射）：Artdessei 朝左下；多道蓝白炮束从中前部甲板/炮位向左前方射出，方向一致。官方没有『全炮门齐射』指定镜头，发射点与束数为程序演出，保留（披露）。
- `spark_cannon`（火花轰炮）：GUTS Eagle α Speriol 机首朝左；金白大束自机首下方朝左前射出。官方 Spark Bomber 为机体下部大口径炮、画面从机首下方发射属演出推定；方向一致，保留（披露）。
- `neo_max_cannon`（新麦克斯炮）：Clarkov NF-3000 正面朝前（舰体朝画面左下）；蓝白主束自舰体前下方向左下前射。没有高清官方发射口图，发射点与束形为演出推定；方向向前，保留（披露）。
- `gyuvern_cannon`（居韦恩炮）：Clarkov NF-3000 正面朝前；橙红双束自左右前部炮荚向画面中下方（前方目标）汇聚射出。官方ギューベルン砲本编未使用、无发射画面，炮荚位置/双束形态为艺术推定；方向朝前，保留（披露）。
- `xio_tactical_strike`（XIO 战术打击）：宇宙马斯凯迪机首/前翼朝左下；一道白束自左侧前缘向左打到爆点。该卡是通用『战术打击』演出、未找到同名官方招式，方向向前但发射点为演出；保留（披露）。
- `box_missile`（箱型导弹）：天鲸号机首朝左下；4 枚箱形发光弹从两侧翼根发射位向画面左前飞出、爆点在左。弹体为简化几何发光块（非官方单体），方向正确；保留（披露）。
- `mac2_wide_strike`（分离广域打击）：Mackie 2 分离 α（上）与 β（下）机首均朝左；多道光束自各自机首/圆盘翼向左前方扇形射出。方向一致；旧刊书页扫描参考与广域光束扇为演出，保留（披露）。
- `phoenix_cannon`（凤凰加农炮）：凤凰巢（底座形态）顶部炮位的金白主束射向左上；底座形态入画、炮口位置与飞行形态为演出假设（官方飞行形态缺图）；方向朝前，保留（披露）。

## 5. 风险 / 未覆盖 / 需知会

1. 本审计判的是**画面射击方向**，不重做此前已披露的造型来源问题：`delac_cannon` 的卡名「德拉克炮」与官方武器（GUTS Wing 2 的デキサスビーム）归属差异、`spark_cannon` 的官方 Spark Bomber 位置为演出推定、`mac2_wide_strike`/`mac2_separate` 的旧刊扫描参考、`spacium_warhead_volley` 的 Gun Crusader MX 参考缺口等，均保留原 SOURCES 披露，不在本次改动范围。
2. `gyuvern_cannon` / `neo_max_cannon`（Clarkov）与 `phoenix_cannon`（Phoenix Nest 飞行形态）、`full_salvo` 等没有可逐帧核对的官方开火镜头/炮口图；只能确认『弹道朝机头/发射口前方，没有反向』，并把发射点/束形标为演出（保留披露）。
3. `phoenix_cannon` 仍使用官方 Phoenix Nest 底座形态商品图（飞行形态官方图未取得），本次只做方向审计，没有改变该披露。
4. `spark8_cover` / `spacium_warhead_volley` 等为纯光弹/纯弹体演出，方向判定以光束/弹头的头部与尾迹为准；`spacium_warhead_volley` 画面无发射器（仅三枚弹体朝右上），故不是『炮口出射』可验证项，但无反向。`brave_crusher_ray` 已于 2026-12-18 由 `CARD-REDRAW-BRAVE-CRUSHER-01` 重绘为强袭凤凰号机体光束（见 `mirai-shingo/SOURCES.md` §10）。
5. 所有非攻击（30 skill + 1 curse）按口径记 N/A，即使画面有光效朝向（如 `falcon_armament`、`heavy_anesthetic`、`water_jet`、`ugm_r1_missile`、`ugm_monster_analysis`、`xio_scan`）也不作为射击 PASS 计入。
6. 只改了 `rocket_barrage` 一张正式卡图；其他 96 张 `assets/art/cards/*.png` 未动（hash 逐一与审计前一致，见 `hash_before_after.txt`）。`data/**` / `js/**` / `tests/**` / 文档未改，未提交 Git。

## 6. 改动文件清单 / 临时文件

- 改：`assets/art/cards/rocket_barrage.png`（旧图备份在 `card_art_samples/direction-audit/before_rocket_barrage.png`）；`card_art_samples/mat-tac-zat/compare_rocket_barrage.png`（更新为修正后）；`card_art_samples/mat-tac-zat/batch_contact_sheet.png`（重生）；`card_art_samples/mat-tac-zat/SOURCES.md`（追加 §9）。
- 新增：`card_art_samples/direction-audit/`（本报告、`direction_audit.json`、`after_contact_sheet.png`、`compare_rocket_barrage_before_after.png`、`before_rocket_barrage.png`、`legacy_compare_rocket_barrage.png`、`sheets/sheet_01..11.png`、`hash_before_after.txt`、`audit_input.json`）；`tools/cardart-direction-audit.py`（重绘脚本）、`tools/cardart-direction-audit-report.py`（本报告生成器）。
- 规格自检：`card_art_samples/direction-audit/verification.md`（97 张逐张尺寸 / mode / 颜色数 / sha256）+ `hash_before_after.txt`；97/97 为 375×200 / RGB PNG / 精确 40 色。
- 临时：`assets/ref/cardart-mat-tac-zat/`（本轮重下的 TAC_Falcon 参考）与 `assets/raw/cardart-mat-tac-zat/`（重绘用背景/抠图/母版）、本审计在 `.tmp/` 下的放大预览/联系表草稿与 `tools/__pycache__` 已在收尾时清理；`assets/ref/mech-gap/**` 属其他任务现有参考目录，未改未删。官方参考像素已内嵌 `direction-audit` 对比图与 `compare_rocket_barrage.png` 留档。
- 未改：其余 96 张正式卡图、`data/**`、`js/**`、`tests/**`、`agents/**`、文档；未 git commit。
