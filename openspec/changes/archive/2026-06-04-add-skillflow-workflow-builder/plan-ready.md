# 实现计划：add-skillflow-workflow-builder

## 来源

- 提案：`openspec/changes/add-skillflow-workflow-builder/proposal.md`
- 设计：`openspec/changes/add-skillflow-workflow-builder/design.md`
- 规格：`openspec/changes/add-skillflow-workflow-builder/specs/skillflow/spec.md`
- 任务：`openspec/changes/add-skillflow-workflow-builder/tasks.md`

## 实现步骤

### Task 1: 建立 TypeScript CLI 包基础

- 目标：创建可构建、可运行的 `skillflow` CLI 项目骨架。
- 改动文件：`package.json`、`package-lock.json`、`tsconfig.json`、`bin/skillflow.js`、`src/cli/index.ts`、`src/cli/ui.ts`、`src/core/constants.ts`
- 执行步骤：
  1. 初始化 npm package 元数据，设置 `name`、`bin.skillflow`、`type: module`、`engines.node >= 18`。
  2. 添加 TypeScript 构建配置和 `npm run build`、`npm test` 脚本。
  3. 创建 CLI 入口，支持 `skillflow` 默认启动 UI 和 `skillflow ui` 显式启动 UI。
  4. 定义支持工具、全局/项目 skill 目录、Skillflow 存储目录等常量。
- 验证方式：运行 `npm run build`；运行 `node bin/skillflow.js --help` 能显示 CLI 帮助。

### Task 2: 定义核心类型和 JSON 存储

- 目标：建立 Skillflow registry 和 workflow 的稳定数据模型。
- 改动文件：`src/core/types.ts`、`src/core/storage.ts`、`src/core/schema.ts`、`src/core/json.ts`
- 执行步骤：
  1. 定义 `ToolName`、`Scope`、`ImportedSkill`、`SkillSubcommand`、`WorkflowDocument`、`WorkflowNode`、`WorkflowEdge` 类型。
  2. 实现全局根目录 `~/.skillflow/` 和项目根目录 `<project>/.skillflow/` 的解析。
  3. 实现 `skills/index.json` 和 `workflows/<name>/workflow.json` 的读写 helper。
  4. 实现基础 schema 校验，拒绝缺少必填字段、非法 edge mode、非法 tool/scope 的文档。
- 验证方式：添加并运行单元测试，覆盖存储路径解析、缺失文件默认值、JSON 读写往返和非法 schema。

### Task 3: 实现 skill 扫描与人工导入

- 目标：All Skills 能从 Claude、Codex、Cursor 目录和人工路径发现 skill。
- 改动文件：`src/core/skill-discovery.ts`、`src/core/constants.ts`、`src/core/path-utils.ts`
- 执行步骤：
  1. 实现 Claude/Codex/Cursor 的 global skill root 和 project skill root 发现。
  2. 扫描包含 `SKILL.md` 的 skill 目录。
  3. 支持人工导入单个 skill 目录。
  4. 支持人工导入父目录，并返回其下包含 `SKILL.md` 的子目录。
- 验证方式：用临时目录构造 `.codex/skills/foo/SKILL.md` 等 fixture，测试扫描结果包含正确 tool、scope、sourcePath。

### Task 4: 实现 skill 元数据解析和保存

- 目标：导入 skill 时按优先级生成可编辑的规范化 metadata。
- 改动文件：`src/core/skill-metadata.ts`、`src/core/frontmatter.ts`、`src/core/skill-registry.ts`
- 执行步骤：
  1. 如果 skill 目录存在 `skillflow.json`，优先读取它。
  2. 没有 `skillflow.json` 时解析 `SKILL.md` frontmatter 的 `name`、`description`、`argument-hint`。
  3. 扫描同级 `.md` 文件并将非 `SKILL.md` 文件推断为 subcommands。
  4. 将解析结果保存到 Skillflow registry 的 `skills/index.json`。
  5. 提供显式写回 `skillflow.json` 的方法，但不在保存 registry 时隐式写回 source skill 目录。
- 验证方式：测试 metadata source priority、frontmatter fallback、subcommand inference、registry persistence、显式 `skillflow.json` 写回。

### Task 5: 实现 OpenFlow 风格 alias-only 分组

- 目标：避免把 `openflow-build` 这类可见别名默认当成独立主 skill。
- 改动文件：`src/core/alias-detection.ts`、`src/core/skill-metadata.ts`
- 执行步骤：
  1. 识别包含“视为调用 `/openflow <phase>`”或等价结构的 alias skill。
  2. 为候选 alias 生成 `aliasOf`、`aliasCommand`、`subcommand`、`aliasOnly` 元数据。
  3. 保持 alias 判断可被 UI 覆盖，用户编辑后以 registry 为准。
- 验证方式：用 OpenFlow alias fixture 测试能识别 `openflow-build` 指向 `openflow/build`；测试用户覆盖后不会被重新推断覆盖。

### Task 6: 实现 workflow 创建和图校验

- 目标：支持 layered DAG workflow 的保存前校验。
- 改动文件：`src/core/workflow.ts`、`src/core/workflow-validation.ts`
- 执行步骤：
  1. 实现 workflow document 创建，包含 display name、English command name、scope、target tools、entry。
  2. 实现 node 创建，引用 imported skill、subcommand、layer、entryAlias、node prompt。
  3. 实现 edge 创建，支持 `auto`、`ask`、`manual` 和 edge prompt。
  4. 校验 node id 唯一、edge 引用存在、edge source/target 不同层、target layer 大于 source layer。
  5. 校验无循环、无重复 command/output path。
- 验证方式：添加图校验测试，覆盖合法跨层边、同层边拒绝、回连拒绝、循环拒绝、缺失节点拒绝、非法 edge mode 拒绝。

### Task 7: 实现 workflow skill 生成器

- 目标：从 `workflow.json` 生成 Claude/Codex/Cursor 可读的 workflow skill。
- 改动文件：`src/core/skill-generator.ts`、`src/core/tool-targets.ts`、`templates/workflow-SKILL.md`
- 执行步骤：
  1. 创建生成模板，说明 Skillflow workflow skill 的读取、调用解析、节点执行、连线 prompt、edge mode 和歧义处理规则。
  2. 生成目标目录 `<toolSkillRoot>/<workflow>/SKILL.md`。
  3. 将 canonical `workflow.json` 写到同一目标目录。
  4. 根据 global/project scope 选择 home 或 project 作为目标根。
  5. 目标目录已存在时返回需要确认的状态，不静默覆盖。
- 验证方式：测试生成 Codex/Claude/Cursor 目录结构；断言 `SKILL.md` 包含读取 `workflow.json`、`/workflow`、`/workflow entryAlias`、`auto/ask/manual` 规则；测试已有目录不会被静默覆盖。

### Task 8: 实现本地 Web server 和 API

- 目标：提供 UI 所需的文件读写和生成 API。
- 改动文件：`src/server/index.ts`、`src/server/routes.ts`、`src/server/static.ts`、`src/cli/ui.ts`
- 执行步骤：
  1. 启动本地 HTTP server 并返回/打印 URL。
  2. 静态服务前端资源。
  3. 添加 API：扫描 skill、人工导入、读取 registry、保存 registry edit、写回 `skillflow.json`。
  4. 添加 API：workflow create/read/update/delete、validate、generate。
  5. 对文件不存在、不可写、重复输出路径、校验失败返回结构化错误。
- 验证方式：用 node test 或集成测试启动 server，请求健康检查、扫描 fixture、保存 registry、保存 workflow、validate、generate endpoint。

### Task 9: 构建 All Skills UI

- 目标：用户能在 Web UI 管理所有导入 skills。
- 改动文件：`src/web/**` 或 `web/**`
- 执行步骤：
  1. 实现中文界面的 All Skills tab。
  2. 添加 Claude/Codex/Cursor 和 global/project 过滤。
  3. 添加扫描已知目录和人工路径导入入口。
  4. 显示 skill 名称、来源工具、scope、路径、alias、subcommands、alias-only 状态、保存状态。
  5. 支持编辑 alias、subcommands、prompts、alias grouping。
  6. 支持保存到 registry，并单独提供“写入 source skillflow.json”的明确操作。
- 验证方式：本地启动 UI，手动扫描 fixture 或本机 skill 目录，编辑一条记录并确认 `skills/index.json` 更新。

### Task 10: 构建 workflow 创建向导

- 目标：用户能从 All Skills 选择分层 workflow 初始结构。
- 改动文件：`src/web/**` 或 `web/**`
- 执行步骤：
  1. 创建 workflow wizard：display name、English command name、scope、target tools。
  2. 从 All Skills registry 选择第一层节点。
  3. 支持添加第二层及更多层。
  4. 每层默认从剩余 skill/subcommand 中选择，避免重复选择。
  5. 完成后生成 workflow draft 并进入 designer。
- 验证方式：手动创建 workflow，检查 UI draft 包含正确 layers/nodes，并能保存到 `workflow.json`。

### Task 11: 构建 visual designer

- 目标：用户能在画布上连接跨层节点并配置边/节点 prompt。
- 改动文件：`src/web/**` 或 `web/**`
- 执行步骤：
  1. 按 layer 展示 nodes。
  2. 支持从一个节点连接到后续层节点。
  3. UI 层阻止同层连线和回连，并显示中文错误提示。
  4. 支持编辑 edge mode 和 edge prompt，优先在画布上展示 edge prompt 摘要。
  5. 支持在节点详情面板编辑 node prompt。
  6. 保存前调用 validation API 并展示错误。
- 验证方式：手动验证合法连线可保存，同层连线/回连被阻止，edge prompt 和 node prompt 保存进 `workflow.json`。

### Task 12: 串联生成流程和用户反馈

- 目标：用户能从 designer 一键生成目标工具 workflow skill。
- 改动文件：`src/web/**`、`src/server/routes.ts`、`src/core/skill-generator.ts`
- 执行步骤：
  1. Designer 提供生成按钮和目标工具/scope 确认。
  2. 调用 generate API 前先保存并校验 workflow。
  3. 展示生成目标路径和成功/失败状态。
  4. 对已存在目录展示覆盖确认，不自动覆盖。
  5. 生成完成后展示 `/workflow` 和 `/workflow entryAlias` 的调用示例。
- 验证方式：手动生成 Codex/Claude/Cursor 任一目标，确认目标目录包含 `SKILL.md` 与 `workflow.json`，且已有目录时需要确认。

### Task 13: 自动化测试和最终验证

- 目标：确认核心行为被测试覆盖，项目可构建、可运行。
- 改动文件：`test/**` 或 `src/**/*.test.ts`、`package.json`
- 执行步骤：
  1. 添加 storage 和 JSON persistence 测试。
  2. 添加 skill discovery、metadata parsing、subcommand detection、alias grouping 测试。
  3. 添加 workflow validation 测试。
  4. 添加 generated `SKILL.md` 和 `workflow.json` 输出测试。
  5. 执行 build、typecheck/lint（如配置）、test 和手动 UI smoke test。
- 验证方式：`npm run build` 通过；`npm test` 通过；本地运行 `skillflow` 能打开/输出 UI URL；生成的 workflow skill 能被人工检查为符合 `/aaa` 和 `/aaa a1` 语义。

## Amendments

### 2026-06-01: Claude commands and derived workflow scope

- 原因：项目级 Claude slash commands（例如 `.claude/commands/openspec/proposal.md`）需要作为 workflow 节点参与编排；workflow 引用项目级资源时不能安全生成成全局 workflow。
- 影响规格：`openspec/changes/add-skillflow-workflow-builder/specs/skillflow/spec.md`
- 影响任务：`tasks.md` 的 3.7、3.8、4.7、4.8、5.6

## 追加实现步骤

### Task 14: 支持 Claude commands 作为 workflow 资源

- 目标：扫描并规范化 `.claude/commands/**/*.md`，让 OpenSpec 等 Claude command 能作为设计器节点使用。
- 改动文件：`src/core/constants.ts`、`src/core/types.ts`、`src/core/skill-discovery.ts`、`src/core/skill-metadata.ts`、`src/web/app.js`、相关测试文件
- 执行步骤：
  1. 扩展 registry 类型，区分 `skill` 与 `command` 资源，同时保持现有 skill 记录兼容。
  2. 扫描 Claude global/project command roots，递归发现 `.md` 文件并保留嵌套命令名，例如 `openspec/proposal`。
  3. 解析 command frontmatter 的 name/description/category/tags，缺失时从路径生成默认 metadata。
  4. 在 All Skills/资源列表中展示 command 资源，并允许在 workflow layer 中选择。
- 验证方式：添加 fixture 覆盖 `.claude/commands/openspec/proposal.md`；运行 `npm test`；手动扫描当前项目确认 command 出现在 UI。

### Task 15: 根据节点资源推导 workflow scope

- 目标：workflow 包含任一 project 资源时自动使用 project scope；仅全部 global 资源时默认 global。
- 改动文件：`src/core/types.ts`、`src/core/workflow.ts`、`src/core/workflow-validation.ts`、`src/core/skill-generator.ts`、`src/web/app.js`、相关测试文件
- 执行步骤：
  1. 增加 effective scope 计算函数，输入 workflow nodes 与 registry resources。
  2. 保存、校验、生成前都重新计算 effective scope。
  3. UI 中把 scope 选择改为展示“自动推导”的结果，或在用户选择冲突时给出明确错误。
  4. 生成目标路径时使用 effective scope，避免把项目级资源生成到 global workflow。
- 验证方式：测试 all-global workflow 生成 global；测试包含 project command/skill 时生成 project；测试强制 global 冲突会失败或被明确改为 project。

### Task 16: 生成 skill 时支持 command 节点执行

- 目标：生成的 workflow `SKILL.md` 能指导 agent 执行 command markdown 节点，而不仅是 `SKILL.md` skill 节点。
- 改动文件：`src/core/skill-generator.ts`、`templates/workflow-SKILL.md`、相关测试文件
- 执行步骤：
  1. 在 `workflow.json` node/resource 引用中保留 command source path 与 command name。
  2. 更新生成模板：遇到 command 节点时读取并遵循对应 markdown command instructions。
  3. 对 Claude/OpenSpec command 节点保留用户输入上下文和 edge prompt 转换规则。
- 验证方式：生成包含 `openspec/proposal` command 节点的 workflow，检查 `SKILL.md` 和 `workflow.json` 包含 command 执行说明与路径。

### Task 17: 分离 global 与 project registry 持久化

- 目标：全局注册的 skill/command 在所有项目共享，项目注册的资源只在当前项目生效。
- 改动文件：`src/core/storage.ts`、`src/server/routes.ts`、`src/web/app.js`、相关测试文件
- 执行步骤：
  1. 读取 registry 时合并 `~/.skillflow/skills/index.json` 与 `<project>/.skillflow/skills/index.json`。
  2. 保存 registry 时按每条资源的 `scope` 分流：`global` 写全局，`project` 写当前项目。
  3. 扫描和导入后立即保存，避免 global 扫描结果只存在当前项目内存。
  4. UI 文案明确 global 资源跨项目共享、project 资源只对当前项目可见。
- 验证方式：在两个临时项目中保存 registry，确认 global 资源两边可见，project 资源只在对应项目可见。
