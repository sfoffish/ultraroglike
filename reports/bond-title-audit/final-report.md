# 羁绊称号审计最终汇总报告

- **审计对象**：`data/bonds.json` 的 `bonds` 数组，共 **102** 条羁绊的 `role` 称号文本（审计快照）
- **审计快照**：`reports/bond-title-audit/inventory.md`
- **审计日期**：2026-12-21
- **汇总材料**：8 份分组报告、3 份交叉复核及 inventory（清单见 1.2）
- **数据状态**：只读审计；本报告**未修改** `data/bonds.json`、`inventory.md` 或任何既有报告
- **最终结论**：**正确 77 · 事实性有误 14 · 表述不严谨 11 · 存疑 0**（合计 102 条）

> 口径提示：`yamamoto`、`ryu` 原分组报告判为「表述不严谨」，经 crosscheck-a 复核后**最终降级为「正确」（仅可选措辞润色，不计谬误）**，本报告按其最终口径统计。另，`izumi` 的 role 在审计后已由用户指令改为「ZAT 通讯员」，审计统计仍以修改前快照为准，详见 1.5。

## 一、范围、方法、口径

### 1.1 范围

审计范围为 `data/bonds.json` 的 `bonds` 数组全部 **102** 条羁绊，对应 `inventory.md` 划分的 15 个「作品/队伍」组、17 个 protagonist、14 部作品（第 12、14 组各 12 条，其余各组各 6 条）。

`inventory.md` 已递归检查所有嵌套对象的键名，称号/别名类字段只有 **`role`**；`name` 为「人物名·羁绊名」，`glyph`、`desc`、`trigger`、`effects`、`abilityName`、`abilityDesc`、`protagonist` 等都不是称号字段。本报告只判定角色 `role` 的事实准确性（队伍归属、职务、身份、关系等），不修改也不评判技能名、效果文案、`name` 副题及姓名译字。

### 1.2 材料与方法

**材料**（均在 `reports/bond-title-audit/` 下）：

- 盘点：[inventory.md](inventory.md)（审计时 102 条 `role` 原文）。
- 分组报告（8 份，覆盖 102 条）：[group-01-02.md](group-01-02.md)、[group-03-04.md](group-03-04.md)、[group-05-06.md](group-05-06.md)、[group-07-08.md](group-07-08.md)、[group-09-10.md](group-09-10.md)、[group-11.md](group-11.md)、[group-12-13.md](group-12-13.md)、[group-14-15.md](group-14-15.md)。
- 交叉复核（3 份）：[crosscheck-a.md](crosscheck-a.md)（第 1–8 组）、[crosscheck-b.md](crosscheck-b.md)（第 12–15 组）、[crosscheck-c.md](crosscheck-c.md)（第 9–11 组）。

**方法**：

1. 以 `inventory.md` 的 102 条 `role` 原文为固定审计快照，逐条核对所属组织、职务、身份与人物关系。
2. 先按作品/队伍分组逐条查证，再由三份交叉复核对全部原判「有误」「表述不严谨」的条目重查，并回读原判「正确」的条目抽查漏判。复核未发现硬性漏判，也未发现应新增的「有误」或「表述不严谨」条目。
3. 证据优先采用圆谷官方（m-78.jp、Tsuburaya Productions、旧作品官网）、CBC 官方作品页、バンダイチャンネル、讲谈社 TELEMAGA.net 等；日文维基用于补足职衔原文，中文维基只作译名与中文表述旁证。证据 URL 见各报告及本报告第 3、4 节。
4. 最终判定采用主审核定的口径；原分组判定与交叉复核冲突处，以复核后的口径为准（见 1.4）。

### 1.3 判定口径

| 判定 | 含义 | 本次适用 |
|---|---|---|
| **正确** | 组织、职务、身份或关系有资料直接支持；非官方但与原著不冲突的合理概括也计入正确。 | 77 条 |
| **事实性有误** | 写错组织、职务层级、身份或人物关系，或把身份安到另一人物身上，必须修正。 | 14 条，见第三节 |
| **表述不严谨** | 主体身份成立，不是反事实；但用词过宽/过窄/含糊，以工作内容代替正式职衔，或漏字、容易误导，宜精确化。 | 11 条，见第四节 |
| **存疑** | 现有可靠资料不足以判断。 | 0 条 |

**区分原则**：

- 「合理概括」与「事实性有误」不同：`GUTS 技术专家`、`ZAT 粉丝`、`地球的守护者` 等并非官方正式职衔，但与资料不冲突，判正确；`XIG 队员` 写成 KCB 记者、`UGM 教师` 写成樱冈中学教师，或把 UG 写成 DASH，则是归属或身份冲突，判事实性有误。
- 「表述不严谨」只处理核心身份成立、用词不够精确者。例如「整备天才」把科学家写成偏窄的整备岗，「研究员」用工作内容代替正式职衔「査察官」；它们不等于为另一组织成员，故不升级为有误。
- 姓名译字（如「崛井／堀井」「久赖／久世」）、职务译名的顺口写法、阶段性身份（如 `kouda` 第 34 话起才升副队长）以及非官方概括，均不单独作为角色 `role` 的事实错误。

### 1.4 最终口径的调整：采纳交叉复核

各分组原判合计为「正确 75、有误 14、不严谨 13、存疑 0」。按主审核定，采纳交叉复核后调整为 **77 / 14 / 11 / 0**，具体调整如下：

- **`yamamoto`、`ryu` → 正确（降级）**：原 [group-05-06.md](group-05-06.md) 以「TAC 队」后多一个「队」字为由判为「表述不严谨」。crosscheck-a 复核认为「TAC 队神枪手」「TAC 队队长」可读作「TAC 队的神枪手／队长」，事实与身份均无误，应降级为「正确」；仅可选润色为「TAC 神枪手」「TAC 队长」，不计谬误。两条因此从「表述不严谨」移入「正确」。
- **`furuhashi_k`、`kashiwa` → 只建议「地球防卫军参谋」**：不采用原分组报告中把参谋写成 UG 内部职务的备选；参谋属地球防卫军上级体系，不能写成 UG 队内职务。
- **`shima` → 「UG 副队长（副队长格）」**：保留日文原文「副隊長格」的限定，不把「格」抹平为已坐实的正式副队长。
- **`kaji` → 「TAC 武器开发主任技师」**（可简作「TAC 武器开发主任」）：采用复核推荐、更忠实日文原文「兵器開発担当の主任技師」的写法。
- **`nakajima` → 「超级胜利队科学家（机械调整与科学分析担当）」**：同时保留其机械调整与科学分析两项职责，不再使用过窄的「科学分析员」。
- **`ishimuro` → 「XIG 指挥官（コマンダー）」**（亦可作「XIG 司令官」）：采用复核首选，更贴近官方旧站「コマンダー／指揮官」。
- **`chigusa_umimoto` → 「TLT 北美本部监察官·A 级超能力者」**：日文原词为「査察官」，也可直接保留原词写作「TLT 北美本部査察官·A 级超能力者」；不采用易混淆的「检查官」。
- **`sakomizu_takenaka` → 补「总」为「最高总议长」**：日文原职衔是「タケナカ最高総議長」，统括全世界 GUYS；不能把「GUYS 最高総議長」当作其正式全称。
- **`xio_rui` → 「XIO 实验室成员」**：原资料只称「Xioラボのメンバー」，不采用无原文依据的「研究员」。
- **`himeya_sera` → 「战场孤儿少女（姬矢准的救命恩人）」**：采用复核提出的更中性写法；原报告「战地少女／姬矢准的救命恩人」同义。

### 1.5 审计后数据状态：`izumi` 的 role 已改为「ZAT 通讯员」

本报告核对 `data/bonds.json` 当前内容：**`izumi`（森山泉）的 `role` 已是「ZAT 通讯员」**，不同于审计快照 `inventory.md` 中的「ZAT 王牌飞行员」。这一改动来自用户在本轮审计之后的另行指令，不是审计结论回写；本报告未改动数据。

- **统计口径**：上述 77 / 14 / 11 / 0 是**对修改前 102 条 `role` 的审计结果**。附录「审计时 role」一栏保留当时的「ZAT 王牌飞行员」，并按其时口径列为「正确」（当时作为非官方合理概括）。**新文本不改动 14 + 11 的计数。**
- **新文本评价**：森山泉主要承担 operation、通信、联络与信息处理工作（日文维基：「主にオペレーション業務を担当し、情報処理が得意」；中文资料：「平日負責聯絡與數據分析」），因此「ZAT 通讯员」符合其职责，属于**合理概括**。详见 [group-05-06.md](group-05-06.md) 的 `izumi` 条。
- **程序核对**：当前 `data/bonds.json` 仍有 102 条、id 与 inventory 完全一致；102 条中 101 条 `role` 与审计快照逐字相同，唯一差异即 `izumi`（「ZAT 王牌飞行员」→「ZAT 通讯员」）。

## 二、最终统计

| 最终判定 | 条数 | 占比 | 处理建议 |
|---|---:|---:|---|
| 正确 | **77** | 75.5% | 无需修正；可选文字润色见第五节 |
| 事实性有误（必须修正） | **14** | 13.7% | 按第三节建议 role 修正 |
| 表述不严谨（建议精确化） | **11** | 10.8% | 按第四节建议 role 精确化 |
| 存疑 | **0** | 0.0% | — |
| **合计** | **102** | **100.0%** | |

**分组分布**（已按最终口径，即已把 `yamamoto`、`ryu` 计入正确）：

| 分组报告 | 覆盖组 | 正确 | 事实性有误 | 表述不严谨 | 存疑 | 合计 |
|---|---|---:|---:|---:|---:|---:|
| [group-01-02.md](group-01-02.md) | 第 1–2 组 | 10 | 1 | 1 | 0 | 12 |
| [group-03-04.md](group-03-04.md) | 第 3–4 组 | 5 | 7 | 0 | 0 | 12 |
| [group-05-06.md](group-05-06.md) | 第 5–6 组 | 10 | 1 | 1 | 0 | 12 |
| [group-07-08.md](group-07-08.md) | 第 7–8 组 | 8 | 2 | 2 | 0 | 12 |
| [group-09-10.md](group-09-10.md) | 第 9–10 组 | 11 | 0 | 1 | 0 | 12 |
| [group-11.md](group-11.md) | 第 11 组 | 3 | 1 | 2 | 0 | 6 |
| [group-12-13.md](group-12-13.md) | 第 12–13 组 | 16 | 1 | 1 | 0 | 18 |
| [group-14-15.md](group-14-15.md) | 第 14–15 组 | 14 | 1 | 3 | 0 | 18 |
| **合计** | | **77** | **14** | **11** | **0** | **102** |

## 三、必须修正的 14 条

以下 14 条为最终清单（与主审核定名单一致）。「原 role」均为审计快照文本，「建议 role」已采纳交叉复核的修正。

| # | id | 人物名 | 原 role（审计时） | 建议 role | 一句话原因及关键证据 URL |
|---:|---|---|---|---|---|
| 1 | `iwamoto` | 岩本博士 | SSSP 科学班 | **科学中心科学家（SSSP 协力者）** | 他是御殿山科学中心的外部科学家、SSSP 协力者，并非 SSSP 内部的「科学班」：[日维《科学特捜隊》](https://ja.wikipedia.org/wiki/%E7%A7%91%E5%AD%A6%E7%89%B9%E6%8D%9C%E9%9A%8A) · [讲谈社 TELEMAGA](https://cocreco.kodansha.co.jp/telemaga/news/ultraman/kaijubiyori/d4OsO?page=2)。 |
| 2 | `kaji` | 木梶洋一 | TAC 整备主任 | **TAC 武器开发主任技师**（亦可作 TAC 武器开发主任） | 他是 TAC 兵器开发担当的主任技师，负责武器研发，并非维护检修的「整备主任」：[日维《ウルトラマンA》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B3A) · [pixiv 百科《梶洋一》](https://dic.pixiv.net/a/%E6%A2%B6%E6%B4%8B%E4%B8%80)。 |
| 3 | `shirogane` | 白勇三四郎 | DASH 队长 | **UG 队长** | 他是平成赛文 OV 新编成 UG 的队长；DASH 是《麦克斯奥特曼》的队伍，属组织错置：[日维《ウルトラ警備隊》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E8%AD%A6%E5%82%99%E9%9A%8A) · [讲谈社 TELEMAGA](https://cocreco.kodansha.co.jp/telemaga/news/ultraman/kaijubiyori/nlzVx?page=2)。 |
| 4 | `shima` | 圭介志摩 | DASH 队员 | **UG 副队长（副队长格）** | 他是新编成 UG 中辅佐白勇的「副隊長格」，既非 DASH 队员，也不是普通队员：[日维《ウルトラ警備隊》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E8%AD%A6%E5%82%99%E9%9A%8A)。 |
| 5 | `mizuno` | 水野琢磨 | DASH 队员 | **UG 队员** | 他是平成 UG 第三代队员，科学部门出身、负责分析与整备，不是 DASH 队员：[日维《ウルトラ警備隊》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E8%AD%A6%E5%82%99%E9%9A%8A) · [讲谈社 TELEMAGA](https://cocreco.kodansha.co.jp/telemaga/news/ultraman/kaijubiyori/Zea8l)。 |
| 6 | `hayakawa` | 早川里美 | DASH 队员 | **UG 队员** | 她是平成 UG 第三代队员（格斗、射击在队内数一数二），并非 DASH 队员：[日维《ウルトラ警備隊》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E8%AD%A6%E5%82%99%E9%9A%8A)。 |
| 7 | `furuhashi_k` | 古桥茂 | DASH 队员 | **地球防卫军参谋** | 他在平成 OV 时期已升任地球防卫军参谋（此前才是 UG 队长），不是 DASH 队员；只建议「地球防卫军参谋」：[日维《平成ウルトラセブン》](https://ja.wikipedia.org/wiki/%E5%B9%B3%E6%88%90%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%82%BB%E3%83%96%E3%83%B3) · [讲谈社 TELEMAGA](https://cocreco.kodansha.co.jp/telemaga/news/ultraman/kaijubiyori/YAz90)。 |
| 8 | `kashiwa` | 何志参谋 | DASH 参谋 | **地球防卫军参谋** | 他是地球防卫军参谋（推进「友谊计划」的鹰派），不是 DASH 参谋，也不宜写成 UG 内部的参谋：[日维《平成ウルトラセブン》](https://ja.wikipedia.org/wiki/%E5%B9%B3%E6%88%90%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%82%BB%E3%83%96%E3%83%B3) · [讲谈社 TELEMAGA](https://cocreco.kodansha.co.jp/telemaga/news/ultraman/kaijubiyori/YAz90)。 |
| 9 | `sakata_jiro` | 坂田次郎 | 坂田家的弟弟 / 小学四年级 | **坂田家的弟弟 / 小学五年级** | 设定为小学五年级、11 岁，不是四年级：[日维《帰ってきたウルトラマン》](https://ja.wikipedia.org/wiki/%E5%B8%B0%E3%81%A3%E3%81%A6%E3%81%8D%E3%81%9F%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B3) · [pixiv 百科《坂田次郎》](https://dic.pixiv.net/a/%E5%9D%82%E7%94%B0%E6%AC%A1%E9%83%8E)。 |
| 10 | `aihara_kyoko` | 相原京子 | UGM 教师 | **樱冈中学体育教师** | 她是樱冈中学的体育教师（23 岁新任），UGM 队员名单中没有她，不是 UGM 的教师：[日维《ウルトラマン80》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B380) · [讲谈社 TELEMAGA](https://cocreco.kodansha.co.jp/telemaga/news/ultraman/kaijubiyori/OkFsn)。 |
| 11 | `aruma` | 阿露玛 | UGM 队员 | **银河共和同盟行星调查员** | 她是银河共和同盟的惑星调查员（爱迪的青梅竹马），不是 UGM 队员：[讲谈社 TELEMAGA](https://cocreco.kodansha.co.jp/telemaga/news/ultraman/kaijubiyori/EvWjd?page=2) · [日维《ウルトラマン80の登場怪獣》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B380%E3%81%AE%E7%99%BB%E5%A0%B4%E6%80%AA%E7%8D%A3)。 |
| 12 | `himeya_sera` | 塞拉 | 摄影师 | **战场孤儿少女（姬矢准的救命恩人）** | 她是姬矢准在纷争地区遇见的孤儿少女、曾救过姬矢；摄影师是姬矢准本人：[CBC 第24话予告](https://hicbc.com/tv/nexus/next/024/) · [CBC キャスト](https://hicbc.com/tv/nexus/cast/)。 |
| 13 | `yoshii` | 吉井玲子 | XIG 队员 | **KCB 记者** | 她是电视台 KCB 的报道记者（前新人播音员），不是 XIG 队员：[圆谷官方 2023-11-26](https://m-78.jp/news/post-6942) · [圆谷旧官网 KCB 页](http://ultra2008.jp/gaia/kcb_crew/)。 |
| 14 | `xio_sayuri` | 橘小百合 | XIO 队长 | **XIO 日本支部特搜班副队长**（简写 XIO 副队长） | 她是 Xio 日本支部特搜班副队长（负责情报分析、作战立案）；队长是神木正太郎：[圆谷 2015-06-18 制作发表会](https://m-78.jp/pressrelease/150618-x) · [日维《ウルトラマンX》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B3X)。 |

> 补充：`furuhashi_k`、`kashiwa` 的最终建议只有「地球防卫军参谋」，**不保留**原分组报告里把参谋归入 UG 的备选写法；`shima` 必须保留「副队长格」的限定。以上 14 条即第 3 节的全部事实性有误项，与第 6 节附录中标记为「事实性有误」的 14 行一致。

## 四、表述不严谨的 11 条

以下 11 条不是事实性错误：主体身份成立，但用词不够精确或容易误导，建议按表精确化。

| # | id | 人物名 | 原 role（审计时） | 建议 role | 说明及关键证据 URL |
|---:|---|---|---|---|---|
| 1 | `hoshino` | 星野勇 | SSSP 少年队员 | **SSSP 准队员（少年）** | 他第 17 话才被任命为「準隊員」，并非最初五名正式队员之一，「少年队员」易与正式队员混同：[日维《科学特捜隊》](https://ja.wikipedia.org/wiki/%E7%A7%91%E5%AD%A6%E7%89%B9%E6%8D%9C%E9%9A%8A) · [讲谈社 TELEMAGA](https://cocreco.kodansha.co.jp/telemaga/news/ultraman/kaijubiyori/NGY4H?page=4)。 |
| 2 | `umezu` | 梅津段 | 奥特六弟 | **自称「奥特六弟」的少年** | 「奥特六弟」是他的自称，与奥特兄弟并无直接交集，真正的第六位是泰罗：[日维《ウルトラマンA》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B3A) · [圆谷官方 Taro 页](https://tsuburaya-prod.com/heroes/ultraman-taro)。 |
| 3 | `ohtori_takeshi` | 野村猛 | 凤源的俱乐部队友 | **城南体育俱乐部的辅助指导员** | 他是同一体育俱乐部的「補助指導員」、凤源的后辈，并非同一支运动队的「队友」，也不是 MAC 队员：[日维《ウルトラマンレオ》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B3%E3%83%AC%E3%82%AA)。 |
| 4 | `ito_junkichi` | 伊藤顺吉 | UGM 队员 | **UGM 主任（チーフ／副官）** | 他确属 UGM，但职务是「チーフ（副官）」，不是普通队员：[日维《ウルトラマン80》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B380)。 |
| 5 | `nakajima` | 中岛勉 | 超级胜利队整备天才 | **超级胜利队科学家（机械调整与科学分析担当）** | 他是科学家，兼机械调整与科学分析；「整备天才」以偏概全，且「天才」不是职衔：[日维《ウルトラマンダイナ》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B3%E3%83%80%E3%82%A4%E3%83%8A) · [圆谷旧官网 Super GUTS 角色页](http://ultra2008.jp/dyna/super_guts/character/)。 |
| 6 | `sasaki_atsuko` | 佐佐木敦子 | XIG 数据解析员 | **XIG 操作员（观测报告担当）** | 官方称她为司令室「オペレーター」、观测报告担当；XIG 的「アナライザー（分析担当）」是高山我梦：[日维《ウルトラマンガイア》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B3%E3%82%AC%E3%82%A4%E3%82%A2) · [バンダイチャンネル](https://www.b-ch.com/titles/2884/)。 |
| 7 | `ishimuro` | 石室章雄 | XIG 队长 | **XIG 指挥官（コマンダー）**（亦作 XIG 司令官） | 官方称「コマンダー／指揮官」；负责现场战斗指挥的「チーフ（行动队长）」是堤诚一郎，「队长」易生混淆：[日维《ウルトラマンガイア》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B3%E3%82%AC%E3%82%A4%E3%82%A2) · [圆谷官方 2018-07-17](https://m-78.jp/news/post-4863)。 |
| 8 | `chigusa_umimoto` | 海本隼人 | TLT 北美本部研究员·超能力者 | **TLT 北美本部监察官·A 级超能力者**（或作「査察官」） | 官方职衔是「査察官」，「研究员」只是其工作内容；他确为 A 级超能力者：[CBC「解明された謎」](https://hicbc.com/tv/nexus/nazo/kaimei/) · [日维《ウルトラマンネクサス》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B3%E3%83%8D%E3%82%AF%E3%82%B5%E3%82%B9)。 |
| 9 | `sakomizu_takenaka` | 竹中最高议长 | GUYS 最高议长 | **GUYS 最高总议长** | 漏了「总」字；日文原职衔是「タケナカ最高総議長」、统括全世界 GUYS（「GUYS」不是该职衔的正式开头）：[CBC 第42话](https://hicbc.com/tv/mebius/story/042.php) · [CBC WEB メビナビ第42话](https://www.hicbc.com/tv/mebius/webmebinavi/042.php)。 |
| 10 | `xio_guruman` | 格尔曼博士 | XIO 研究员 | **XIO 实验室特别顾问（外星科学家）** | 正式定位是 Xio Lab 特别顾问、梵顿星人的科学家；「研究员」只概括其研究工作：[日维《ウルトラマンX》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B3X) · [圆谷 Xio 角色页](https://m-78.jp/character/xio/)。 |
| 11 | `xio_rui` | 高田琉依 | XIO 队员 | **XIO 实验室成员** | 她属 Xio Lab 的研究开发团队，不是特搜班实战队员；原资料未称她为「研究员」：[日维《ウルトラマンX》](https://ja.wikipedia.org/wiki/%E3%82%A6%E3%83%AB%E3%83%88%E3%83%A9%E3%83%9E%E3%83%B3X) · [圆谷 Xio 角色页](https://m-78.jp/character/xio/)。 |

> 说明：`chigusa_umimoto` 的建议采用「监察官」，也允许写作原词「査察官」；同职系的 `chigusa_mizuhara` 现 role「TLT 北美本部检查官」仍判正确，但如统一术语，宜一并改用「监察官／査察官」（见 5.2）。`sakomizu_takenaka` 的日文原职衔是「タケナカ最高総議長」，「GUYS 最高总议长」是中文称号，括注其统括全世界 GUYS。

## 五、其他备注

### 5.1 `yamamoto`、`ryu`：最终为「正确」，不计入 14 + 11

原 [group-05-06.md](group-05-06.md) 曾以「TAC 队」之后多一个「队」字为由，把 `yamamoto`「TAC 队神枪手」、`ryu`「TAC 队队长」列为「表述不严谨」。crosscheck-a 复核认为，这两条可读作「TAC 队的神枪手／队长」，事实、身份和所属均无误，不足以构成不严谨；最终**降级为「正确」**。仅可选文字润色为「TAC 神枪手」「TAC 队长」；山中一郎如需补正式职务，可另写「TAC 副队长格 / 神枪手」，但不要写成已坐实的「副队长」。两条已计入 77 条正确，不在第 3、4 节清单内。

### 5.2 其他可选润色（均非事实错误，不计入 77/14/11/0）

| id | 现 role | 可选写法 | 说明 |
|---|---|---|---|
| `ohtori_momoko` | 凤源的伙伴 | 凤源的恋人 | 原著关系是恋人；「伙伴」是更宽泛但不冲突的概括。 |
| `ohtori_moroboshi` | MAC 队长 / 奥特赛文人间体 | MAC 亚洲本部队长 / 奥特赛文人间体 | 正式范围是 MAC 亚洲本部。 |
| `jono_megumi` | UGM 队员 | UGM 通讯员 | 她以通信、分析为主，也会出击；现文本正确。 |
| `kouda` | 超级胜利队副队长 | 超级胜利队副队长（第34话起） | 前段为队员，第 34 话起正式升任；阶段身份不是错误。 |
| `chigusa_mizuhara` | TLT 北美本部检查官 | TLT 北美本部监察官（査察官） | 与海本条目统一译名；属术语统一，不是事实错误。 |
| `kaito_tomioka` | UDF 日本支部最高长官 | UDF 日本支部最高司令官 | 日文原词为「最高司令官」。 |
| `xio_kamiki` | XIO 日本支部队长 | XIO 日本支部特搜班队长 | 官方全称更精确。 |
| `mirai_ryu` | GUYS 队员 | GUYS 队员（终盘继任队长） | 本篇前期为队员，终盘才升任；现文本是阶段身份。 |

同类可选润色还有：`yazumi`「GUTS 通讯员」可作「GUTS 指令室操作员」（与 `sasaki_atsuko` 的宽严略有差异，但复核明确不将其升级为问题）；`daniel`「炼金之星」可作「炼金之星议长」；`kajio`「XIG 王牌飞行员」可补「闪电队队长」；`sakomizu_toriyama`、`sakomizu_fujisawa` 的「GUYS 相关人士」可按各自辅佐官／辅佐官秘书、技术协力·异次元物理学家等具体职衔展开。

### 5.3 名字写法、译名与 `name` 文本（不算 role 事实错误）

下列只是 `name` 用字或中文译名差异，不是 `role` 的事实错误，也不改变统计：

- `mirai_teppei`：数据作「久赖哲平」，通行中文写法为「久世哲平」（日文原名クゼ・テッペイ）。
- `horii`：数据作「崛井正美」，通行写法为「堀井正美」；其 role「GUTS 技术专家」本身正确。
- `kaji` 的「木梶洋一」亦见「梶洋一」写法；`kashiwa` 的「何志」亦见「加治」等译写。
- 另有「天谷木之美／天海好」「高田琉依／高田泪」等译名差异，均不作 role 错误。

## 六、附录：全部 102 条总表

`审计时 role` 逐字录自 [inventory.md](inventory.md)（审计快照），**不是** `data/bonds.json` 的当前值；`最终判定` 为采纳全部交叉复核后的最终口径；`分组报告` 是该条详情所在文件。特别地，`izumi` 的审计时 role 为「ZAT 王牌飞行员」，当前数据已是「ZAT 通讯员」，本表保留审计时值以对应 77/14/11/0 的统计（见 1.5）。

| # | id | name | 审计时 role | 最终判定 | 分组报告 |
|---:|---|---|---|---|---|
| 1 | `muramatsu` | 村松敏夫·冷静的决策 | SSSP 队长 | **正确** | [group-01-02.md](group-01-02.md) |
| 2 | `ide` | 伊初光弘·火力改造 | SSSP 队员 | **正确** | [group-01-02.md](group-01-02.md) |
| 3 | `arashi` | 岚大助·超人之躯 | SSSP 队员 | **正确** | [group-01-02.md](group-01-02.md) |
| 4 | `fuji` | 富士明子·通讯中枢 | SSSP 通讯员 | **正确** | [group-01-02.md](group-01-02.md) |
| 5 | `hoshino` | 星野勇·跟随登机 | SSSP 少年队员 | **表述不严谨** | [group-01-02.md](group-01-02.md) |
| 6 | `iwamoto` | 岩本博士·宇宙化改造 | SSSP 科学班 | **事实性有误** | [group-01-02.md](group-01-02.md) |
| 7 | `kiriyama` | 桐山薰·V3的支援 | UG 队长 | **正确** | [group-01-02.md](group-01-02.md) |
| 8 | `furuhashi` | 古桥茂·北海道男儿的使命 | UG 队员 | **正确** | [group-01-02.md](group-01-02.md) |
| 9 | `yuriannu` | 尤里安奴·医务包扎 | UG 队员 | **正确** | [group-01-02.md](group-01-02.md) |
| 10 | `amagi` | 天成·克服火药 | UG 队员 | **正确** | [group-01-02.md](group-01-02.md) |
| 11 | `soga` | 索加·必杀的0.1秒 | UG 队员 | **正确** | [group-01-02.md](group-01-02.md) |
| 12 | `seven_boss` | 赛文上司·只有一个忠告 | 光之国的上司 | **正确** | [group-01-02.md](group-01-02.md) |
| 13 | `shirogane` | 白勇三四郎·真相不会永远被埋没 | DASH 队长 | **事实性有误** | [group-03-04.md](group-03-04.md) |
| 14 | `shima` | 圭介志摩·驾驶支援 | DASH 队员 | **事实性有误** | [group-03-04.md](group-03-04.md) |
| 15 | `mizuno` | 水野琢磨·情报分析 | DASH 队员 | **事实性有误** | [group-03-04.md](group-03-04.md) |
| 16 | `hayakawa` | 早川里美·星之物语 | DASH 队员 | **事实性有误** | [group-03-04.md](group-03-04.md) |
| 17 | `furuhashi_k` | 古桥茂·拜托你了 | DASH 队员 | **事实性有误** | [group-03-04.md](group-03-04.md) |
| 18 | `kashiwa` | 何志参谋·友谊计划 | DASH 参谋 | **事实性有误** | [group-03-04.md](group-03-04.md) |
| 19 | `sakata_akiko` | 坂田秋子·因为乡回来了 | 坂田家的妹妹 / 乡的恋人 | **正确** | [group-03-04.md](group-03-04.md) |
| 20 | `sakata_ken` | 坂田健·烧掉的流星号 | 坂田家的长兄 / 流星号设计者 | **正确** | [group-03-04.md](group-03-04.md) |
| 21 | `sakata_jiro` | 坂田次郎·击败怪兽的承诺 | 坂田家的弟弟 / 小学四年级 | **事实性有误** | [group-03-04.md](group-03-04.md) |
| 22 | `kishida` | 岸田文夫·军部的支援 | MAT 武器开发专家 | **正确** | [group-03-04.md](group-03-04.md) |
| 23 | `ibuki` | 伊吹龙·决胜的匕首 | MAT 队长 | **正确** | [group-03-04.md](group-03-04.md) |
| 24 | `ueno` | 上野一平·爆破预备 | MAT 队员 | **正确** | [group-03-04.md](group-03-04.md) |
| 25 | `yamamoto` | 山中一郎·神枪手 | TAC 队神枪手 | **正确** | [group-05-06.md](group-05-06.md) |
| 26 | `ryu` | 龙五郎·炮火支援 | TAC 队队长 | **正确** | [group-05-06.md](group-05-06.md) |
| 27 | `umezu` | 梅津段·看见奥特之星 | 奥特六弟 | **表述不严谨** | [group-05-06.md](group-05-06.md) |
| 28 | `yoshimura` | 吉村公三·生物字典 | TAC 队员 | **正确** | [group-05-06.md](group-05-06.md) |
| 29 | `kaji` | 木梶洋一·极速开发 | TAC 整备主任 | **事实性有误** | [group-05-06.md](group-05-06.md) |
| 30 | `mikawa` | 美川典子·胸针炸弹 | TAC 通讯员 | **正确** | [group-05-06.md](group-05-06.md) |
| 31 | `shirahata_saori` | 白鸟纱织·光太郎的礼物 | 白鸟家的姐姐 | **正确** | [group-05-06.md](group-05-06.md) |
| 32 | `shirahata_kenichi` | 白鸟健一·ZAT也在拼命干 | 白鸟家的弟弟 / ZAT 粉丝 | **正确** | [group-05-06.md](group-05-06.md) |
| 33 | `nambara` | 南原忠男·母亲的关照 | ZAT 队员 | **正确** | [group-05-06.md](group-05-06.md) |
| 34 | `izumi` | 森山泉·燕子号炮火打击 | ZAT 王牌飞行员 | **正确** | [group-05-06.md](group-05-06.md) |
| 35 | `arakaki` | 荒垣修平·天鲸号道具支援 | ZAT 副队长 | **正确** | [group-05-06.md](group-05-06.md) |
| 36 | `kitajima` | 北岛哲也·地球有英勇的ZAT在守护着 | ZAT 情报与武器开发 | **正确** | [group-05-06.md](group-05-06.md) |
| 37 | `ohtori_moroboshi` | 诸星团·赛文已经不在了 | MAC 队长 / 奥特赛文人间体 | **正确** | [group-07-08.md](group-07-08.md) |
| 38 | `ohtori_momoko` | 山口百子·梦见你来救我 | 凤源的伙伴 | **正确** | [group-07-08.md](group-07-08.md) |
| 39 | `ohtori_tooru` | 梅田通·保护妹妹的男子汉 | 梅田家的哥哥 | **正确** | [group-07-08.md](group-07-08.md) |
| 40 | `ohtori_kaoru` | 梅田香·娇惯不是真的同情 | 梅田家的妹妹 | **正确** | [group-07-08.md](group-07-08.md) |
| 41 | `ohtori_takeshi` | 野村猛·俱乐部的同好 | 凤源的俱乐部队友 | **表述不严谨** | [group-07-08.md](group-07-08.md) |
| 42 | `ohtori_astra` | 阿斯特拉·幸免于难的弟弟 | 雷欧的弟弟 | **正确** | [group-07-08.md](group-07-08.md) |
| 43 | `aihara_kyoko` | 相原京子·体育教师 | UGM 教师 | **事实性有误** | [group-07-08.md](group-07-08.md) |
| 44 | `jono_megumi` | 城野惠美·怪兽安魂曲 | UGM 队员 | **正确** | [group-07-08.md](group-07-08.md) |
| 45 | `aruma` | 阿露玛·冒充的妻子 | UGM 队员 | **事实性有误** | [group-07-08.md](group-07-08.md) |
| 46 | `hoshi_ryoko` | 星凉子·光之国的公主 | UGM 队员 | **正确** | [group-07-08.md](group-07-08.md) |
| 47 | `ito_junkichi` | 伊藤顺吉·瞬间移动达人 | UGM 队员 | **表述不严谨** | [group-07-08.md](group-07-08.md) |
| 48 | `oyama_kazuki` | 大山一树·身经百战 | UGM 队长 | **正确** | [group-07-08.md](group-07-08.md) |
| 49 | `rena` | 七濑丽娜·白雪号尖锋弹 | GUTS 王牌飞行员 | **正确** | [group-09-10.md](group-09-10.md) |
| 50 | `shinjoh` | 新城哲夫·改用手动操作 | GUTS 射击手 | **正确** | [group-09-10.md](group-09-10.md) |
| 51 | `iruma` | 居间惠·雅格迪斯号庇护 | GUTS 队长 | **正确** | [group-09-10.md](group-09-10.md) |
| 52 | `munakata` | 宗方诚一·飞燕EX号冷热光束 | GUTS 副队长 | **正确** | [group-09-10.md](group-09-10.md) |
| 53 | `horii` | 崛井正美·能源系统改造 | GUTS 技术专家 | **正确** | [group-09-10.md](group-09-10.md) |
| 54 | `yazumi` | 野瑞八隅·电子讯号支援 | GUTS 通讯员 | **正确** | [group-09-10.md](group-09-10.md) |
| 55 | `hibiki` | 喜比刚助·胜利神鹰龙卷雷鸣 | 超级胜利队队长 | **正确** | [group-09-10.md](group-09-10.md) |
| 56 | `yumimura` | 由美村良·守护之曲 | 超级胜利队王牌飞行员 | **正确** | [group-09-10.md](group-09-10.md) |
| 57 | `nakajima` | 中岛勉·线路整改 | 超级胜利队整备天才 | **表述不严谨** | [group-09-10.md](group-09-10.md) |
| 58 | `kouda` | 幸田敏行·滑翔机突进 | 超级胜利队副队长 | **正确** | [group-09-10.md](group-09-10.md) |
| 59 | `kariya` | 狩矢幸平·库拉克呼主炮支援 | 超级胜利队王牌射手 | **正确** | [group-09-10.md](group-09-10.md) |
| 60 | `midorikawa` | 绿川麻衣·数据分析 | 超级胜利队通讯员 | **正确** | [group-09-10.md](group-09-10.md) |
| 61 | `sasaki_atsuko` | 佐佐木敦子·数据支援 | XIG 数据解析员 | **表述不严谨** | [group-11.md](group-11.md) |
| 62 | `ishimuro` | 石室章雄·敏锐的观察 | XIG 队长 | **表述不严谨** | [group-11.md](group-11.md) |
| 63 | `kajio` | 梶尾克美·我可不会轻易被打下来 | XIG 王牌飞行员 | **正确** | [group-11.md](group-11.md) |
| 64 | `nunaki` | 壬龙·地脉之气 | 地球的守护者 | **正确** | [group-11.md](group-11.md) |
| 65 | `daniel` | 丹尼尔·炼金之星的分析 | 炼金之星 | **正确** | [group-11.md](group-11.md) |
| 66 | `yoshii` | 吉井玲子·人类不是为了等待死亡而存在的 | XIG 队员 | **事实性有误** | [group-11.md](group-11.md) |
| 67 | `chigusa_nonomiya` | 野野宫瑞生·我想保护你们 | 记忆警察（MP）队员 | **正确** | [group-12-13.md](group-12-13.md) |
| 68 | `chigusa_komon` | 孤门一辉·光或许是人们托付的希望 | 夜袭队队员 | **正确** | [group-12-13.md](group-12-13.md) |
| 69 | `chigusa_nagi` | 西条凪·强迫回避 | 夜袭队副队长 | **正确** | [group-12-13.md](group-12-13.md) |
| 70 | `chigusa_kirazawa` | 吉良泽优·不自由的鸟 | TLT 作战参谋「预知者」 | **正确** | [group-12-13.md](group-12-13.md) |
| 71 | `chigusa_umimoto` | 海本隼人·暗处的保护者 | TLT 北美本部研究员·超能力者 | **表述不严谨** | [group-12-13.md](group-12-13.md) |
| 72 | `chigusa_mizuhara` | 水原沙罗·被禁止的研究 | TLT 北美本部检查官 | **正确** | [group-12-13.md](group-12-13.md) |
| 73 | `himeya_sera` | 塞拉·拍到好看的照片了吗 | 摄影师 | **事实性有误** | [group-12-13.md](group-12-13.md) |
| 74 | `himeya_komon` | 孤门一辉·寻找光的意义 | 夜袭队队员 | **正确** | [group-12-13.md](group-12-13.md) |
| 75 | `himeya_nagi` | 西条凪·眼前所见未必就是真相 | 夜袭队副队长 | **正确** | [group-12-13.md](group-12-13.md) |
| 76 | `himeya_kirazawa` | 吉良泽优·攻击奥特曼 | TLT 作战参谋「预知者」 | **正确** | [group-12-13.md](group-12-13.md) |
| 77 | `himeya_sakuta` | 佐久田惠·安心休息的地方 | 《东都日报》记者 | **正确** | [group-12-13.md](group-12-13.md) |
| 78 | `himeya_negoro` | 根来甚藏·传递真相 | 自由记者 | **正确** | [group-12-13.md](group-12-13.md) |
| 79 | `kaito_mizuki` | 小石川瑞希·人类有纠正自己错误的决心 | DASH 王牌飞行员 | **正确** | [group-12-13.md](group-12-13.md) |
| 80 | `kaito_elly` | 艾莉·AI分析 | DASH 机器人队员 | **正确** | [group-12-13.md](group-12-13.md) |
| 81 | `kaito_hijikata` | 土方茂·令人感动的心意 | DASH 队长 | **正确** | [group-12-13.md](group-12-13.md) |
| 82 | `kaito_sean` | 希恩·怀特·天才的灵感 | DASH 队员 | **正确** | [group-12-13.md](group-12-13.md) |
| 83 | `kaito_kiba` | 木庭健次郎·即便人类并不完美 | DASH 队员 | **正确** | [group-12-13.md](group-12-13.md) |
| 84 | `kaito_tomioka` | 富冈贤三·亲自出击 | UDF 日本支部最高长官 | **正确** | [group-12-13.md](group-12-13.md) |
| 85 | `mirai_ryu` | 相原龙·击穿我心中的火焰 | GUYS 队员 | **正确** | [group-14-15.md](group-14-15.md) |
| 86 | `mirai_george` | 斑鸠乔治·流星射门 | GUYS 队员 | **正确** | [group-14-15.md](group-14-15.md) |
| 87 | `mirai_marina` | 风间真理奈·超人的听觉 | GUYS 队员 | **正确** | [group-14-15.md](group-14-15.md) |
| 88 | `mirai_midori` | 天谷木之美·勇气的咒语 | GUYS 队员 | **正确** | [group-14-15.md](group-14-15.md) |
| 89 | `mirai_teppei` | 久赖哲平·奥特怪兽百科 | GUYS 队员 | **正确** | [group-14-15.md](group-14-15.md) |
| 90 | `mirai_sakomizu` | 迫水真吾·好好看看人类 | GUYS 队长 | **正确** | [group-14-15.md](group-14-15.md) |
| 91 | `sakomizu_mirai` | 日比野未来·坚信我们的力量与未来 | GUYS 队员 | **正确** | [group-14-15.md](group-14-15.md) |
| 92 | `sakomizu_toriyama` | 鸟山重吉&丸辅佐官秘书·英明指挥的报告书 | GUYS 相关人士 | **正确** | [group-14-15.md](group-14-15.md) |
| 93 | `sakomizu_misaki` | 美崎雪·总监代理 | GUYS 总监代理 | **正确** | [group-14-15.md](group-14-15.md) |
| 94 | `sakomizu_serizawa` | 芹泽和也·并肩的战友 | GUYS 前队长 | **正确** | [group-14-15.md](group-14-15.md) |
| 95 | `sakomizu_fujisawa` | 藤泽麻美·新流星技术 | GUYS 相关人士 | **正确** | [group-14-15.md](group-14-15.md) |
| 96 | `sakomizu_takenaka` | 竹中最高议长·同龄的故人 | GUYS 最高议长 | **表述不严谨** | [group-14-15.md](group-14-15.md) |
| 97 | `xio_asuna` | 山濑明日奈·地狱训练 | XIO 实战队员 | **正确** | [group-14-15.md](group-14-15.md) |
| 98 | `xio_kazama` | 风间渡·现场应援 | XIO 队员 | **正确** | [group-14-15.md](group-14-15.md) |
| 99 | `xio_kamiki` | 神木正太郎·队长的判断 | XIO 日本支部队长 | **正确** | [group-14-15.md](group-14-15.md) |
| 100 | `xio_guruman` | 格尔曼博士·卡片研制 | XIO 研究员 | **表述不严谨** | [group-14-15.md](group-14-15.md) |
| 101 | `xio_sayuri` | 橘小百合·XIO 协同作战 | XIO 队长 | **事实性有误** | [group-14-15.md](group-14-15.md) |
| 102 | `xio_rui` | 高田琉依·与奥特曼的合照 | XIO 队员 | **表述不严谨** | [group-14-15.md](group-14-15.md) |

> 合计：**102** 条；其中正确 **77**、事实性有误 **14**、表述不严谨 **11**、存疑 **0**。

### 6.1 程序校验

校验方式：程序解析 `inventory.md` 的 102 条盘点清单与本报告附录表，按 `id` 做集合比对，并统计「最终判定」。

- 附录数据行 **102**；唯一 `id` **102** 个。
- 附录 `id` 集合与 `inventory.md` 的 102 个 `id` **完全一致**：遗漏 **0**、重复 **0**、多出 **0**。
- 最终判定计数：**正确 77；事实性有误 14；表述不严谨 11；存疑 0**；合计 **102**。
- 与当前 `data/bonds.json` 比对：`bonds` 共 102 条，`id` 集合与 inventory 一致；`role` 逐字一致 **101** 条，唯一差异为 `izumi`（审计时「ZAT 王牌飞行员」／当前「ZAT 通讯员」）；`name` 全部一致。
- `findings.csv` 共 102 条数据行，字段 `id,name,role_audited,verdict,suggested_role,group_report`，与附录逐行一致。


## 七、交付文件

- `final-report.md`：本汇总报告。
- `findings.csv`：102 条明细，UTF-8（带 BOM），列顺序为 `id,name,role_audited,verdict,suggested_role,group_report`；`verdict` 与附录一致，`suggested_role` 只对 14 条必改与 11 条不严谨填写，正确项留空。
- 本报告未修改 `data/bonds.json`、`inventory.md` 及任何既有分组、复核报告；除本报告外只新增 `findings.csv`。
