# 光之羁绊：同行 · 项目维护智能体包

这是一个可直接归档/交接的项目智能体包。把 `agent.md` 作为系统提示词，把 `knowledge.md` 作为项目上下文，即可让另一个编码智能体接手这个项目。

## 文件

| 文件 | 用途 |
| --- | --- |
| `agent.md` | 智能体系统提示：职责、原则、项目地图、工作流、禁止事项 |
| `knowledge.md` | 深度知识库：战斗公式、状态、人间体/机体/羁绊、美术管线、测试发布、已知坑 |
| `agent.json` | 机器可读的包元数据：入口、上下文、命令、护栏、快照 |
| `README.md` | 本文件 |
| `team/` | 团队协作预设：`lead` 调度 + `engine` / `content` / `frontend` / `art` / `qa` / `release` 六个领域子智能体 |

## 使用方式

1. 将整个包放到项目根目录的 `agents/ultraroglike/`。
2. 智能体启动时注入：
   - system：`agent.md`
   - context：`knowledge.md`
   - 可选：`agent.json` 用于读取命令与护栏。
3. 工作目录设为 `D:\ultraroglike`，按 `agent.md` 的命令跑测试与构建。

## 团队模式（可选）

需要多人协作时，使用 `team/README.md` 中的角色拆分：

- 主处理任务 `lead` 只负责拆解、派发、调度和收口。
- 领域子智能体为 `engine`（规则引擎）、`content`（内容与平衡）、`frontend`（界面交互）、`art`（美术管线）、`qa`（测试验收）、`release`（构建发布）。
- 每个角色的职责、文件边界、硬规则和验证命令见 `team/roles/<name>.md`；机器可读名册见 `team/manifest.json`。

单智能体使用时仍以 `agent.md` + `knowledge.md` 为准；团队模式不改变项目事实来源。

## 当前快照

- commit：`9f385f8`
- build：60
- 加坦杰厄：160 耐久，触手 10×3，石化 35%
- 迪迦基础 4 回合
- 平衡模拟：通关约 21.7%
- APK：`release/ultraroglike-mobile-fix.apk`（debug）

## 归档

本目录可直接压缩：

```powershell
Compress-Archive -Path agents\ultraroglike\* -DestinationPath release\ultraroglike-agent-v1.zip -Force
```

归档包不包含 token、凭据、`assets/art_hd`、`assets/ref` 或构建产物；这些都在 `.gitignore` 里。
