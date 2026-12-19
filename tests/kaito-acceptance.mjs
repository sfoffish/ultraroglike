// 东马快斗 / DASH 验收入口（DASH-ALPHA-01 重写，2026-12-18）。
//
// 旧版1272行验收累积了多轮已合法变更前的过期断言（旧海陆支援名、技能卡条件、
// 攻击模式+3盾、单向切换、旧艾莉/怀特/光能/数值等），不能再靠“修到旧断言通过”
// 代表当前产品。完整旧稿留档于 .tmp/dash-alpha-01/kaito-acceptance-pre-rewrite.mjs。
//
// 现行入口只聚合 QA 自写、独立于实现者 tests/kaito.test.mjs 的当前基线探针：
//  - dash-alpha-01-acceptance.mjs：DASH母舰双向切换、海陆/空中支援、存档/新战/兼容。
//  - balance-batch-01-acceptance.mjs：现行艾莉/怀特/光能/未来/ABYLOCK/HAWK等真实Battle数据。
// 运行：node tests/kaito-acceptance.mjs（由 node:test 汇总；任一断言失败即非0退出）。
import './dash-alpha-01-acceptance.mjs';
import './balance-batch-01-acceptance.mjs';
