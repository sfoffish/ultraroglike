# 羁绊称号盘点（inventory）

- 数据源：[data/bonds.json](../../data/bonds.json)（`bonds` 数组）
- 性质：只读盘点，未修改数据。
- 总条数：**102** 条；protagonist 数：**17** 个；作品/队伍分组：**15** 组。
- 称号相关字段：**`role`**。原始 `role` 共 79 种不同文本（含跨角色重复）；102 条均有非空字符串 `role`。

## 一、称号字段核对

`bonds.json` 中全部条目的区分字段只有以下这些（括号内为覆盖条数）：

- `id` (102)、`name` (102)、`glyph` (102)、**`role` (102)**、`desc` (102)
- `trigger` (102)、`effects` (102)、`abilityName` (102)、`abilityDesc` (102)
- `protagonist` (102)，以及 43 条才有的可选字段 `abilityEffects`

递归检查所有嵌套对象的键名后，称号/别名类字段（title、subtitle、alias、nickname、nick、epithet、外号、role 等）**只有 `role` 一个**；未发现其他称号字段。
非称号字段的用途：`name` 为「人物名·羁绊名」格式（102/102 含 `·`）；`glyph` 是单字图标；`abilityName` / `abilityDesc` 是羁绊能力名与效果文案；`effects` / `abilityEffects` 是数值效果，不是称号。

## 二、作品与队伍概况

按 `protagonist` 关联 `data/config.json` 的主角资料及项目既有命名，初步覆盖 **14 部奥特曼作品**（初代、赛文〈含平成 OV〉、杰克、艾斯、泰罗、雷欧、爱迪、迪迦、戴拿、盖亚、奈克瑟斯、麦克斯、梦比优斯、艾克斯），分 17 个 protagonist、15 个「作品/队伍」组。每组 6 条，奈克瑟斯与梦比优斯各有两个 protagonist（各 12 条）。作品名是按 protagonist 的初判，并非 `bonds.json` 直接字段。

| 组 | 作品（初判） | 队伍／关系圈 | protagonist | 条数 |
|---:|---|---|---|---:|
| 1 | 初代奥特曼 | SSSP（科学特搜队） | `hayata` | 6 |
| 2 | 赛文奥特曼（昭和 TV） | UG（奥特警备队）及光之国关系者 | `dan_moroboshi` | 6 |
| 3 | 赛文奥特曼（平成 OV 系列） | 奥特警备队 UG 第三代（role 原文标作 DASH） | `kazamori_masaki` | 6 |
| 4 | 杰克奥特曼 | MAT＋坂田家 | `go_hideki` | 6 |
| 5 | 艾斯奥特曼 | TAC | `hokuto_minami` | 6 |
| 6 | 泰罗奥特曼 | ZAT＋白鸟家 | `higashi_kotaro` | 6 |
| 7 | 雷欧奥特曼 | MAC＋梅田家、伙伴及亲属 | `ohtori_gen` | 6 |
| 8 | 爱迪奥特曼 | UGM | `yamato_takeshi` | 6 |
| 9 | 迪迦奥特曼 | GUTS | `daigo` | 6 |
| 10 | 戴拿奥特曼 | 超级胜利队（Super GUTS） | `shin` | 6 |
| 11 | 盖亚奥特曼 | XIG＋炼金之星/地球的守护者 | `takayama_fujimiya` | 6 |
| 12 | 奈克瑟斯奥特曼 | TLT／夜袭队／记忆警察（MP）及记者等关系人 | `himeya_jun`、`chigusa_ren` | 12 |
| 13 | 麦克斯奥特曼 | DASH＋UDF | `toma_kaito` | 6 |
| 14 | 梦比优斯奥特曼 | GUYS | `hibi_mirai`、`sakomizu_shingo` | 12 |
| 15 | 艾克斯奥特曼 | XIO | `daichi` | 6 |

### 称号文本的常见格式

- 主流是「组织/队伍 + 空格 + 职务/身份」：英文缩写如 `GUTS 队长`、`TAC 通讯员`、`XIG 数据解析员`、`XIO 实战队员`、`UGM 队员`，中文队名如 `超级胜利队队长`、`夜袭队副队长`、`记忆警察（MP）队员`。
- 关系类称号常用「家族/关系 + 身份」：`坂田家的妹妹 / 乡的恋人`、`凤源的伙伴`、`梅田家的哥哥`、`雷欧的弟弟`、`白鸟家的姐姐`。
- 少数多身份用 ` / ` 分隔（5 条，例如 `MAC 队长 / 奥特赛文人间体`）；1 条用间隔号连接 `TLT 北美本部研究员·超能力者`；2 条带引号称号 `TLT 作战参谋「预知者」`。
- 也有不带组织前缀的纯身份：`摄影师`、`自由记者`、`《东都日报》记者`、`炼金之星`、`地球的守护者`、`光之国的上司`、`奥特六弟`，以及「凤源的俱乐部队友」。
- 文本并不完全统一：英文缩写后的空格、队伍名写法（`超级胜利队` 无空格；`TAC 队队长` 有重复「队」字）及斜杠两边空格均已原样保留。

> 说明：上表的分组是作品/队伍初判，不是新的数据字段。尤其第 3 组的 `role` 原文写 DASH，但它们的人物属于平成赛文 OV 的 UG 第三代，疑似跨作品误标；本报告不改数据，逐条原文见下。

## 三、逐条清单（按作品/队伍分组）

### 1. 初代奥特曼 — SSSP（科学特搜队）

- protagonist：`hayata`；**6 条**

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 1 | `muramatsu` | 村松敏夫·冷静的决策 | SSSP 队长 | `hayata` |
| 2 | `ide` | 伊初光弘·火力改造 | SSSP 队员 | `hayata` |
| 3 | `arashi` | 岚大助·超人之躯 | SSSP 队员 | `hayata` |
| 4 | `fuji` | 富士明子·通讯中枢 | SSSP 通讯员 | `hayata` |
| 5 | `hoshino` | 星野勇·跟随登机 | SSSP 少年队员 | `hayata` |
| 6 | `iwamoto` | 岩本博士·宇宙化改造 | SSSP 科学班 | `hayata` |

### 2. 赛文奥特曼（昭和 TV） — UG（奥特警备队）及光之国关系者

- protagonist：`dan_moroboshi`；**6 条**
- 备注：桐山薰、古桥茂、尤里安奴、天成、索加属 UG；赛文上司的 role 是「光之国的上司」。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 7 | `kiriyama` | 桐山薰·V3的支援 | UG 队长 | `dan_moroboshi` |
| 8 | `furuhashi` | 古桥茂·北海道男儿的使命 | UG 队员 | `dan_moroboshi` |
| 9 | `yuriannu` | 尤里安奴·医务包扎 | UG 队员 | `dan_moroboshi` |
| 10 | `amagi` | 天成·克服火药 | UG 队员 | `dan_moroboshi` |
| 11 | `soga` | 索加·必杀的0.1秒 | UG 队员 | `dan_moroboshi` |
| 12 | `seven_boss` | 赛文上司·只有一个忠告 | 光之国的上司 | `dan_moroboshi` |

### 3. 赛文奥特曼（平成 OV 系列） — 奥特警备队 UG 第三代（role 原文标作 DASH）

- protagonist：`kazamori_masaki`；**6 条**
- 备注：⚠ 疑点：这一组的角色是平成赛文 OV 的 UG 第三代成员，但当前 role 原文统一写作 DASH（如「DASH 队长」）。项目内依据：`data/config.json` 中 `kazamori_masaki` 的 title 是「奥特警备队 / 赛文人间体」、`ultra` 是 `seven`；本表只读抄录 role 原文，不修正；分组按 protagonist 与作品归属放置。外部佐证：[白勇三四郎（百度百科）](https://baike.baidu.com/item/%E7%99%BD%E5%8B%87%E4%B8%89%E5%9B%9B%E9%83%8E/64167462)、[风森正辉（百度百科）](https://baike.baidu.com/item/%E9%A3%8E%E6%A3%AE%E6%AD%A3%E8%BE%89/6152561)。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 13 | `shirogane` | 白勇三四郎·真相不会永远被埋没 | DASH 队长 | `kazamori_masaki` |
| 14 | `shima` | 圭介志摩·驾驶支援 | DASH 队员 | `kazamori_masaki` |
| 15 | `mizuno` | 水野琢磨·情报分析 | DASH 队员 | `kazamori_masaki` |
| 16 | `hayakawa` | 早川里美·星之物语 | DASH 队员 | `kazamori_masaki` |
| 17 | `furuhashi_k` | 古桥茂·拜托你了 | DASH 队员 | `kazamori_masaki` |
| 18 | `kashiwa` | 何志参谋·友谊计划 | DASH 参谋 | `kazamori_masaki` |

### 4. 杰克奥特曼 — MAT＋坂田家

- protagonist：`go_hideki`；**6 条**
- 备注：坂田秋子、坂田健、坂田次郎的 role 按家族关系书写，其余为 MAT 职务。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 19 | `sakata_akiko` | 坂田秋子·因为乡回来了 | 坂田家的妹妹 / 乡的恋人 | `go_hideki` |
| 20 | `sakata_ken` | 坂田健·烧掉的流星号 | 坂田家的长兄 / 流星号设计者 | `go_hideki` |
| 21 | `sakata_jiro` | 坂田次郎·击败怪兽的承诺 | 坂田家的弟弟 / 小学四年级 | `go_hideki` |
| 22 | `kishida` | 岸田文夫·军部的支援 | MAT 武器开发专家 | `go_hideki` |
| 23 | `ibuki` | 伊吹龙·决胜的匕首 | MAT 队长 | `go_hideki` |
| 24 | `ueno` | 上野一平·爆破预备 | MAT 队员 | `go_hideki` |

### 5. 艾斯奥特曼 — TAC

- protagonist：`hokuto_minami`；**6 条**
- 备注：梅津段的 role 是「奥特六弟」，不是 TAC 的职位。role「TAC 队队长」「TAC 队神枪手」中的「队」为原文重复，照录。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 25 | `yamamoto` | 山中一郎·神枪手 | TAC 队神枪手 | `hokuto_minami` |
| 26 | `ryu` | 龙五郎·炮火支援 | TAC 队队长 | `hokuto_minami` |
| 27 | `umezu` | 梅津段·看见奥特之星 | 奥特六弟 | `hokuto_minami` |
| 28 | `yoshimura` | 吉村公三·生物字典 | TAC 队员 | `hokuto_minami` |
| 29 | `kaji` | 木梶洋一·极速开发 | TAC 整备主任 | `hokuto_minami` |
| 30 | `mikawa` | 美川典子·胸针炸弹 | TAC 通讯员 | `hokuto_minami` |

### 6. 泰罗奥特曼 — ZAT＋白鸟家

- protagonist：`higashi_kotaro`；**6 条**
- 备注：白鸟纱织、白鸟健一的 role 按家族关系书写；白鸟健一另有「ZAT 粉丝」身份。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 31 | `shirahata_saori` | 白鸟纱织·光太郎的礼物 | 白鸟家的姐姐 | `higashi_kotaro` |
| 32 | `shirahata_kenichi` | 白鸟健一·ZAT也在拼命干 | 白鸟家的弟弟 / ZAT 粉丝 | `higashi_kotaro` |
| 33 | `nambara` | 南原忠男·母亲的关照 | ZAT 队员 | `higashi_kotaro` |
| 34 | `izumi` | 森山泉·燕子号炮火打击 | ZAT 王牌飞行员 | `higashi_kotaro` |
| 35 | `arakaki` | 荒垣修平·天鲸号道具支援 | ZAT 副队长 | `higashi_kotaro` |
| 36 | `kitajima` | 北岛哲也·地球有英勇的ZAT在守护着 | ZAT 情报与武器开发 | `higashi_kotaro` |

### 7. 雷欧奥特曼 — MAC＋梅田家、伙伴及亲属

- protagonist：`ohtori_gen`；**6 条**
- 备注：只有诸星团、阿斯特拉带 MAC / 奥特关系，其余为凤源的伙伴、俱乐部同伴或梅田家亲属。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 37 | `ohtori_moroboshi` | 诸星团·赛文已经不在了 | MAC 队长 / 奥特赛文人间体 | `ohtori_gen` |
| 38 | `ohtori_momoko` | 山口百子·梦见你来救我 | 凤源的伙伴 | `ohtori_gen` |
| 39 | `ohtori_tooru` | 梅田通·保护妹妹的男子汉 | 梅田家的哥哥 | `ohtori_gen` |
| 40 | `ohtori_kaoru` | 梅田香·娇惯不是真的同情 | 梅田家的妹妹 | `ohtori_gen` |
| 41 | `ohtori_takeshi` | 野村猛·俱乐部的同好 | 凤源的俱乐部队友 | `ohtori_gen` |
| 42 | `ohtori_astra` | 阿斯特拉·幸免于难的弟弟 | 雷欧的弟弟 | `ohtori_gen` |

### 8. 爱迪奥特曼 — UGM

- protagonist：`yamato_takeshi`；**6 条**
- 备注：相原京子的 role 是「UGM 教师」，其余为 UGM 队员/队长。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 43 | `aihara_kyoko` | 相原京子·体育教师 | UGM 教师 | `yamato_takeshi` |
| 44 | `jono_megumi` | 城野惠美·怪兽安魂曲 | UGM 队员 | `yamato_takeshi` |
| 45 | `aruma` | 阿露玛·冒充的妻子 | UGM 队员 | `yamato_takeshi` |
| 46 | `hoshi_ryoko` | 星凉子·光之国的公主 | UGM 队员 | `yamato_takeshi` |
| 47 | `ito_junkichi` | 伊藤顺吉·瞬间移动达人 | UGM 队员 | `yamato_takeshi` |
| 48 | `oyama_kazuki` | 大山一树·身经百战 | UGM 队长 | `yamato_takeshi` |

### 9. 迪迦奥特曼 — GUTS

- protagonist：`daigo`；**6 条**

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 49 | `rena` | 七濑丽娜·白雪号尖锋弹 | GUTS 王牌飞行员 | `daigo` |
| 50 | `shinjoh` | 新城哲夫·改用手动操作 | GUTS 射击手 | `daigo` |
| 51 | `iruma` | 居间惠·雅格迪斯号庇护 | GUTS 队长 | `daigo` |
| 52 | `munakata` | 宗方诚一·飞燕EX号冷热光束 | GUTS 副队长 | `daigo` |
| 53 | `horii` | 崛井正美·能源系统改造 | GUTS 技术专家 | `daigo` |
| 54 | `yazumi` | 野瑞八隅·电子讯号支援 | GUTS 通讯员 | `daigo` |

### 10. 戴拿奥特曼 — 超级胜利队（Super GUTS）

- protagonist：`shin`；**6 条**
- 备注：role 原文用中文「超级胜利队」，没有写成 GUTS 缩写。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 55 | `hibiki` | 喜比刚助·胜利神鹰龙卷雷鸣 | 超级胜利队队长 | `shin` |
| 56 | `yumimura` | 由美村良·守护之曲 | 超级胜利队王牌飞行员 | `shin` |
| 57 | `nakajima` | 中岛勉·线路整改 | 超级胜利队整备天才 | `shin` |
| 58 | `kouda` | 幸田敏行·滑翔机突进 | 超级胜利队副队长 | `shin` |
| 59 | `kariya` | 狩矢幸平·库拉克呼主炮支援 | 超级胜利队王牌射手 | `shin` |
| 60 | `midorikawa` | 绿川麻衣·数据分析 | 超级胜利队通讯员 | `shin` |

### 11. 盖亚奥特曼 — XIG＋炼金之星/地球的守护者

- protagonist：`takayama_fujimiya`；**6 条**
- 备注：壬龙（地球的守护者）与丹尼尔（炼金之星）不是 XIG 队员；其余为 XIG 职务。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 61 | `sasaki_atsuko` | 佐佐木敦子·数据支援 | XIG 数据解析员 | `takayama_fujimiya` |
| 62 | `ishimuro` | 石室章雄·敏锐的观察 | XIG 队长 | `takayama_fujimiya` |
| 63 | `kajio` | 梶尾克美·我可不会轻易被打下来 | XIG 王牌飞行员 | `takayama_fujimiya` |
| 64 | `nunaki` | 壬龙·地脉之气 | 地球的守护者 | `takayama_fujimiya` |
| 65 | `daniel` | 丹尼尔·炼金之星的分析 | 炼金之星 | `takayama_fujimiya` |
| 66 | `yoshii` | 吉井玲子·人类不是为了等待死亡而存在的 | XIG 队员 | `takayama_fujimiya` |

### 12. 奈克瑟斯奥特曼 — TLT／夜袭队／记忆警察（MP）及记者等关系人

- protagonist：`himeya_jun`、`chigusa_ren`；**12 条**
- 备注：同一人物（孤门一辉、西条凪、吉良泽优）在两位 protagonist 下各有一条；记者、摄影师是非 TLT 身份。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 67 | `chigusa_nonomiya` | 野野宫瑞生·我想保护你们 | 记忆警察（MP）队员 | `chigusa_ren` |
| 68 | `chigusa_komon` | 孤门一辉·光或许是人们托付的希望 | 夜袭队队员 | `chigusa_ren` |
| 69 | `chigusa_nagi` | 西条凪·强迫回避 | 夜袭队副队长 | `chigusa_ren` |
| 70 | `chigusa_kirazawa` | 吉良泽优·不自由的鸟 | TLT 作战参谋「预知者」 | `chigusa_ren` |
| 71 | `chigusa_umimoto` | 海本隼人·暗处的保护者 | TLT 北美本部研究员·超能力者 | `chigusa_ren` |
| 72 | `chigusa_mizuhara` | 水原沙罗·被禁止的研究 | TLT 北美本部检查官 | `chigusa_ren` |
| 73 | `himeya_sera` | 塞拉·拍到好看的照片了吗 | 摄影师 | `himeya_jun` |
| 74 | `himeya_komon` | 孤门一辉·寻找光的意义 | 夜袭队队员 | `himeya_jun` |
| 75 | `himeya_nagi` | 西条凪·眼前所见未必就是真相 | 夜袭队副队长 | `himeya_jun` |
| 76 | `himeya_kirazawa` | 吉良泽优·攻击奥特曼 | TLT 作战参谋「预知者」 | `himeya_jun` |
| 77 | `himeya_sakuta` | 佐久田惠·安心休息的地方 | 《东都日报》记者 | `himeya_jun` |
| 78 | `himeya_negoro` | 根来甚藏·传递真相 | 自由记者 | `himeya_jun` |

### 13. 麦克斯奥特曼 — DASH＋UDF

- protagonist：`toma_kaito`；**6 条**
- 备注：富冈贤三是「UDF 日本支部最高长官」，其余为 DASH 职务。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 79 | `kaito_mizuki` | 小石川瑞希·人类有纠正自己错误的决心 | DASH 王牌飞行员 | `toma_kaito` |
| 80 | `kaito_elly` | 艾莉·AI分析 | DASH 机器人队员 | `toma_kaito` |
| 81 | `kaito_hijikata` | 土方茂·令人感动的心意 | DASH 队长 | `toma_kaito` |
| 82 | `kaito_sean` | 希恩·怀特·天才的灵感 | DASH 队员 | `toma_kaito` |
| 83 | `kaito_kiba` | 木庭健次郎·即便人类并不完美 | DASH 队员 | `toma_kaito` |
| 84 | `kaito_tomioka` | 富冈贤三·亲自出击 | UDF 日本支部最高长官 | `toma_kaito` |

### 14. 梦比优斯奥特曼 — GUYS

- protagonist：`hibi_mirai`、`sakomizu_shingo`；**12 条**
- 备注：迫水真吾组另有总监代理、前队长、最高议长等身份，以及两条「GUYS 相关人士」。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 85 | `mirai_ryu` | 相原龙·击穿我心中的火焰 | GUYS 队员 | `hibi_mirai` |
| 86 | `mirai_george` | 斑鸠乔治·流星射门 | GUYS 队员 | `hibi_mirai` |
| 87 | `mirai_marina` | 风间真理奈·超人的听觉 | GUYS 队员 | `hibi_mirai` |
| 88 | `mirai_midori` | 天谷木之美·勇气的咒语 | GUYS 队员 | `hibi_mirai` |
| 89 | `mirai_teppei` | 久赖哲平·奥特怪兽百科 | GUYS 队员 | `hibi_mirai` |
| 90 | `mirai_sakomizu` | 迫水真吾·好好看看人类 | GUYS 队长 | `hibi_mirai` |
| 91 | `sakomizu_mirai` | 日比野未来·坚信我们的力量与未来 | GUYS 队员 | `sakomizu_shingo` |
| 92 | `sakomizu_toriyama` | 鸟山重吉&丸辅佐官秘书·英明指挥的报告书 | GUYS 相关人士 | `sakomizu_shingo` |
| 93 | `sakomizu_misaki` | 美崎雪·总监代理 | GUYS 总监代理 | `sakomizu_shingo` |
| 94 | `sakomizu_serizawa` | 芹泽和也·并肩的战友 | GUYS 前队长 | `sakomizu_shingo` |
| 95 | `sakomizu_fujisawa` | 藤泽麻美·新流星技术 | GUYS 相关人士 | `sakomizu_shingo` |
| 96 | `sakomizu_takenaka` | 竹中最高议长·同龄的故人 | GUYS 最高议长 | `sakomizu_shingo` |

### 15. 艾克斯奥特曼 — XIO

- protagonist：`daichi`；**6 条**
- 备注：XIO 成员的职务含实战队员、研究员、队长、日本支部队长等。

| # | id | name | role（称号原文） | protagonist |
|---:|---|---|---|---|
| 97 | `xio_asuna` | 山濑明日奈·地狱训练 | XIO 实战队员 | `daichi` |
| 98 | `xio_kazama` | 风间渡·现场应援 | XIO 队员 | `daichi` |
| 99 | `xio_kamiki` | 神木正太郎·队长的判断 | XIO 日本支部队长 | `daichi` |
| 100 | `xio_guruman` | 格尔曼博士·卡片研制 | XIO 研究员 | `daichi` |
| 101 | `xio_sayuri` | 橘小百合·XIO 协同作战 | XIO 队长 | `daichi` |
| 102 | `xio_rui` | 高田琉依·与奥特曼的合照 | XIO 队员 | `daichi` |
