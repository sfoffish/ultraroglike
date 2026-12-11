# 《光之羁绊》项目归档

归档日期：2026-12-12  
快照：commit `9f385f8` · build 60

## 一句话

奥特曼题材、纯文字风格、模板驱动的 Roguelike 卡牌爬塔：驾驶战机爬塔，燃油耗尽/坠毁后变身奥特曼打最终 boss。

## 怎么跑

```powershell
cd D:\ultraroglike
python serve.py 8000
# 浏览器打开 http://127.0.0.1:8000/
```

无构建、无 npm 依赖，改完文件刷新即可。

## 怎么验证

```powershell
node --test tests/engine.test.mjs     # 引擎测试（当前 66 项）
python serve.py 17321                  # 冒烟专用端口
node tests/browser-smoke.mjs          # 浏览器冒烟
node tests/balance.mjs 120            # 平衡模拟
```

## 当前内容

- 人间体：真角大古（默认）、飞鸟信（600 光粒子解锁）、早田进（预留）。
- 大古四机：飞燕一号 / 二号 / EX-J / 雅格迪斯。
- 飞鸟四机：胜利神鹰α号 / 斯佩里奥号 / 胜利神鹰号 / 库拉克呼号。
- 六羁绊体系：大古 6 人、飞鸟 6 人，每位有基础能力 + 200 经费解锁的进阶能力。
- 最终 boss：加坦杰厄，160 耐久，2 行动，触手 10×3，石化 40/35%。
- 迪迦基础 4 回合，暴击 20%，暴击伤害 ×2；怪物 ATK 为暴击率。
- 最终战前有一次「最终整备」机会。

平衡模拟（120 局）：过一幕 100%、过二幕 100%、通关约 21.7%。

## 归档物

| 内容 | 位置 |
| --- | --- |
| 源码/数据/素材 | 本仓库 |
| 安卓 debug APK | `release/ultraroglike-mobile-fix.apk` |
| 项目智能体包 | `agents/ultraroglike/` |
| 智能体压缩包 | `release/ultraroglike-agent-v1.zip` |

## 智能体包

`agents/ultraroglike/` 内含：

- `agent.md`：系统提示词（职责、项目地图、工作流、护栏）
- `knowledge.md`：战斗公式、状态、机体/羁绊、美术管线、测试发布、已知坑
- `agent.json`：机器可读元数据
- `README.md`：使用与归档说明

交接时把 `agent.md` 作为 system、`knowledge.md` 作为 context 注入即可。

## 已知问题 / 后续

1. 「能源」「炮火」还没有产出来源。
2. 狩矢「飞鸟换回的生命」只接了扣回合入口，敌人还没有扣燃油技能。
3. 飞鸟的招募事件仍复用大古事件链，没有专属事件文本。
4. 机体攻击没有暴击，只有迪迦卡暴击。
5. 加坦杰厄 160 + 4 回合下正常构筑通关率仍偏低（约 22%），可继续调最终整备/强化曲线。
6. APK 为 debug 签名，仅测试安装。

## 从归档恢复

1. 克隆仓库并切到 `9f385f8`（或更新提交）。
2. 确认 Node 20+、Python 3、Chrome（冒烟用）。
3. 按上面的命令启动/测试。
4. APK 可直接安装；如需重出包，push 到 main 由 GitHub Actions 构建。
