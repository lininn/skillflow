# Skillflow

[English](../../README.md)

Skillflow 是一个本地优先的工作流构建器，用于将 Claude、Codex、Cursor 以及手动技能编排成可复用的 workflow skill。

它会扫描你机器上已经存在的 skills 和 commands，让你在可视化设计器中编排节点、校验工作流图，并生成目标工具可直接调用的 `SKILL.md`，同时保留规范化的 `workflow.json`。

## 为什么使用 Skillflow

- **本地优先**：项目状态保存在 `.skillflow/`，全局状态保存在 `~/.skillflow/`。
- **多工具资源库**：支持导入 Claude、Codex、Cursor 以及手动 `SKILL.md` 资源。
- **工作流生成**：把已导入资源编排为节点，并生成目标工具可运行的 skill。
- **明确交接规则**：同工具节点可自动流转、询问后流转或手动流转；跨工具节点强制手动交接。
- **可恢复运行状态**：生成的工作流包含 active run、pending task、handoff 和 artifact summary 的有限恢复规则。

## 安装

```bash
npm install -g @lininn/skillflow
```

验证安装：

```bash
skillflow --version
skillflow --help
```

Skillflow 需要 Node.js 18 或更高版本。

## 快速开始

在当前项目启动 UI：

```bash
skillflow ui
```

或指定另一个项目目录：

```bash
skillflow ui --project /absolute/path/to/project
```

Skillflow 会启动本地 Web 服务并打印类似下面的 URL：

```text
Skillflow UI: http://127.0.0.1:12345
```

打开该 URL 后即可扫描资源、构建工作流、校验并生成目标工具 skill。

## 使用流程

### 1. 扫描或导入资源

在 UI 中扫描已知目录或导入手动路径。Skillflow 会发现：

- `~/.claude/skills/`
- `~/.codex/skills/`
- `~/.cursor/skills/`
- `<project>/.claude/skills/`
- `<project>/.codex/skills/`
- `<project>/.cursor/skills/`
- Claude command markdown 文件
- 包含 `SKILL.md` 的手动目录

项目级导入保存在：

```text
<project>/.skillflow/skills/index.json
```

全局导入保存在：

```text
~/.skillflow/skills/index.json
```

### 2. 构建工作流

从已导入的 skill、command 或 subcommand 创建工作流节点。每个工作流保存为：

```text
<project>/.skillflow/workflows/<workflow-name>/workflow.json
```

### 3. 配置节点和边

节点定义要执行的资源以及节点级提示词约束。

边定义上下文如何从一个节点流转到下一个节点：

| 模式 | 行为 |
| --- | --- |
| `auto` | 当下一步唯一且明确时自动继续。 |
| `ask` | 进入下游节点前先询问用户。 |
| `manual` | 停止并要求手动交接后再继续。 |

跨工具流转始终是手动模式，因为 Skillflow 不会替你以程序方式调用另一个宿主工具。

### 4. 校验并生成

校验会检查图结构、节点引用、边兼容性和作用域规则。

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
│       └── artifacts/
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
├── bin/skillflow.js
├── src/
│   ├── cli/
│   ├── core/
│   ├── server/
│   └── web/
├── templates/
├── test/
└── docs/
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
