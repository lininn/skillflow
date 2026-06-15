# Skillflow

[English](../../README.md)

Skillflow 是一个本地优先的工作流构建器，用于将 Claude、Codex、Cursor 以及手动技能编排成可复用的 workflow skill。

它会扫描你机器上已经存在的 skills 和 commands，让你在可视化设计器中编排节点、校验工作流图，并生成目标工具可直接调用的 `SKILL.md`，同时在旁边保留规范化的 `workflow.json`。

## 为什么使用 Skillflow

- **本地优先**：项目状态保存在 `.skillflow/`，全局状态保存在 `~/.skillflow/`。
- **多工具资源库**：支持导入 Claude、Codex、Cursor 以及手动 `SKILL.md` 资源。
- **可视化工作流编排**：在浏览器设计器中把资源组织成 layers、nodes 和 edges。
- **工作流生成**：把已导入资源编排为节点，并为目标工具生成可运行的 skill。
- **明确交接规则**：同工具节点可自动流转、询问后流转或手动流转；跨工具节点强制手动交接。
- **可恢复运行契约**：生成的 skill 包含 active run、pending task、handoff 和 artifact summary 的有限恢复规则。

## 架构图

![Skillflow 架构图](../assets/skillflow-architecture.svg)

Skillflow 主要分为四层：

1. **入口与本地 Web 运行时**：`skillflow ui` 启动本地 Node HTTP 服务，并提供浏览器可视化设计器。
2. **核心工作流服务**：API 路由负责扫描/导入 skill、持久化 registry、校验 workflow graph、生成目标工具 skill，并支持恢复元数据。
3. **本地优先存储**：可见状态拆分保存到全局 `~/.skillflow/` 和项目级 `<project>/.skillflow/`。
4. **目标工具生成包**：Skillflow 根据目标工具写入 `.claude/skills`、`.codex/skills` 或 `.cursor/skills`，每个生成包包含 `SKILL.md` 与 `workflow.json`。

## 数据流转

![Skillflow 数据流转图](../assets/skillflow-data-flow.svg)

核心数据流如下：

1. **发现资源**：UI 调用 `/api/skills/scan` 或导入手动路径；Skillflow 将发现的 skills 和 commands 规范化为 `ImportedSkill[]` 元数据。
2. **保存资源库**：UI 通过 `/api/registry` 保存合并后的 registry；Skillflow 将全局条目写入 `~/.skillflow/skills/index.json`，将项目级条目写入 `<project>/.skillflow/skills/index.json`。
3. **构建工作流**：设计器创建包含 layers、nodes、edges、目标工具和 scope 的 workflow draft。
4. **校验并保存**：`/api/workflows/:name` 与 `/api/workflows/:name/validate` 会检查 schema、图结构、资源作用域和目标工具兼容性，再持久化 `workflow.json`。
5. **生成 skill**：`/api/workflows/:name/generate` 会重新校验已保存 workflow，并写入目标工具 skill 包。
6. **恢复生成工作流状态**：生成后的 skill 以相邻的 `workflow.json` 为权威来源，并可从 `.skillflow/runs/` 元数据中恢复受限上下文。

## 安装

Skillflow 需要 Node.js 18 或更高版本。

```bash
npm install -g @lininn/skillflow
```

验证安装：

```bash
skillflow --version
skillflow --help
```

## 快速开始

### 1. 启动本地 UI

在当前项目启动：

```bash
skillflow ui
```

或指定另一个项目目录：

```bash
skillflow ui --project /absolute/path/to/project
```

如需固定本地地址，可以指定 host 和 port：

```bash
skillflow ui --host 127.0.0.1 --port 3333 --project /absolute/path/to/project
```

Skillflow 会启动本地 Web 服务并打印类似下面的 URL：

```text
Skillflow UI: http://127.0.0.1:3333
```

在浏览器中打开该 URL。

### 2. 扫描或导入资源

在 UI 中扫描已知目录或导入手动路径。Skillflow 会发现：

- `~/.claude/skills/`
- `~/.codex/skills/`
- `~/.cursor/skills/`
- `~/.claude/commands/`
- `<project>/.claude/skills/`
- `<project>/.codex/skills/`
- `<project>/.cursor/skills/`
- `<project>/.claude/commands/`
- 包含 `SKILL.md` 的手动目录

项目级导入保存在：

```text
<project>/.skillflow/skills/index.json
```

全局导入保存在：

```text
~/.skillflow/skills/index.json
```

### 3. 构建工作流

从已导入的 skill、command 或 subcommand 创建工作流节点。每个工作流保存为：

```text
<project>/.skillflow/workflows/<workflow-name>/workflow.json
```

一个 workflow document 会记录：

- `claude`、`codex`、`cursor` 等目标工具
- 有序 layers
- 引用已导入 skill 或 command 的 nodes
- 描述上下文如何流转的 edges
- scope、metadata 与运行时契约信息

### 4. 配置交接规则

边定义上下文如何从一个节点流转到下一个节点：

| 模式 | 行为 |
| --- | --- |
| `auto` | 当下一步唯一且明确时自动继续。 |
| `ask` | 进入下游节点前先询问用户。 |
| `manual` | 停止并要求手动交接后再继续。 |

跨工具流转始终是手动模式，因为 Skillflow 不会替你以程序方式调用另一个宿主工具。

### 5. 校验并生成

校验会检查：

- workflow schema
- 重复 node ID
- 未知 edge endpoint
- 同层或 backward edge
- graph cycle
- resource scope 规则
- 目标工具兼容性

生成会写入目标工具的 skill 目录，例如：

```text
<project>/.claude/skills/<workflow-name>/SKILL.md
<project>/.claude/skills/<workflow-name>/workflow.json
```

之后即可通过目标工具原本的 skill 或 command 入口调用生成结果。

## 运行时契约

生成的 `SKILL.md` 会把 `workflow.json` 视为权威工作流来源，并遵守这些边界：

1. `workflow.json` 优先于说明文字。
2. 每个节点只执行它引用的 skill 或 command。
3. 边模式决定自动继续、先询问还是停止。
4. 跨工具边界必须手动交接。
5. 恢复时只加载 active run、选中的 pending task、直接 handoff payload，以及下一步必要的有限 artifact summary。

Skillflow 是工作流构建器和生成器。当前版本不包含 `skillflow run` 执行引擎。

## 本地数据结构

项目状态：

```text
<project>/.skillflow/
├── skills/
│   └── index.json
├── capabilities/
│   └── index.json
├── runs/
│   ├── index.json
│   └── <runId>/
│       ├── state.json
│       ├── events.jsonl
│       ├── handoffs/
│       ├── artifacts/
│       └── nodes/
└── workflows/
    └── <name>/
        └── workflow.json
```

全局状态：

```text
~/.skillflow/
├── skills/
│   └── index.json
└── capabilities/
    └── index.json
```

生成的目标工具 skill：

```text
# project scope
<project>/.claude/skills/<workflow-name>/
<project>/.codex/skills/<workflow-name>/
<project>/.cursor/skills/<workflow-name>/

# global scope
~/.claude/skills/<workflow-name>/
~/.codex/skills/<workflow-name>/
~/.cursor/skills/<workflow-name>/
```

每个生成目录包含：

```text
SKILL.md
workflow.json
```

## 开发

```bash
npm install
npm run build
npm test
```

测试覆盖 CLI、服务端路由、静态资源、skill 发现、工作流校验、工作流生成、capability 存储和恢复行为。

## 项目结构

```text
skillflow/
├── bin/skillflow.js          # npm executable entry
├── src/
│   ├── cli/                  # commander CLI and UI launcher
│   ├── core/                 # discovery, storage, validation, generation, recovery
│   ├── server/               # Node HTTP API and static asset server
│   └── web/                  # browser-based workflow designer
├── templates/                # generated skill templates
├── test/                     # node:test coverage
├── docs/                     # localized docs and diagrams
└── package.json
```

## 发布包

安装命令：

```bash
npm install -g @lininn/skillflow
```

仓库地址：

```text
https://github.com/lininn/skillflow
```

## 许可证

MIT
