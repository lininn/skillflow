# 实现计划：add-workflow-recovery-research-policy

## 来源
- 提案：openspec/changes/add-workflow-recovery-research-policy/proposal.md
- 设计：openspec/changes/add-workflow-recovery-research-policy/design.md
- 规格：openspec/changes/add-workflow-recovery-research-policy/specs/skillflow/spec.md
- 任务：openspec/changes/add-workflow-recovery-research-policy/tasks.md

## 实现步骤

### Task 1: 定义恢复核心数据模型
- 目标：新增 run index、run state、pending task、artifact ref、handoff ref、event、loaded-context manifest 等类型，并明确状态枚举。
- 改动文件：`src/core/types.ts`、`src/core/schema.ts`
- 验证方式：新增或更新 schema/type 单元测试，覆盖合法状态、非法状态、缺字段和未知字段。

### Task 2: 增加恢复状态校验工具
- 目标：实现 run status、task status、recovery budget、workflow hash metadata、artifact refs 的校验函数。
- 改动文件：`src/core/schema.ts`，必要时新增 `src/core/workflow-recovery.ts`
- 验证方式：测试校验函数对有效/无效 recovery state、run index、pending task 的返回结果。

### Task 3: 实现恢复文件路径和存储入口
- 目标：封装 `.skillflow/runs/index.json`、`.skillflow/runs/<runId>/state.json`、events、handoffs、artifacts 的路径生成逻辑。
- 改动文件：`src/core/storage.ts`，必要时新增 `src/core/workflow-recovery.ts`
- 验证方式：用临时目录测试全局/project scope 下路径生成稳定且不依赖真实用户目录。

### Task 4: 实现安全 JSON 写入
- 目标：为 recovery JSON 文件实现 temp-file then rename 写入策略，避免半写入状态。
- 改动文件：`src/core/storage.ts` 或 `src/core/workflow-recovery.ts`
- 验证方式：单元测试写入成功后目标文件存在且内容完整；模拟覆盖写入时旧内容不会被拼接。

### Task 5: 实现 recovery 事件追加
- 目标：实现 `events.jsonl` append，并为事件分配单调递增 sequence number。
- 改动文件：`src/core/workflow-recovery.ts`
- 验证方式：连续追加多个事件后，JSONL 可逐行解析，sequence 递增。

### Task 6: 实现 run index 读写和重建
- 目标：读取、写入 `.skillflow/runs/index.json`，并在 index 缺失或 stale 时从各 run 的 `state.json` 重建。
- 改动文件：`src/core/workflow-recovery.ts`
- 验证方式：测试单 run、多 run、缺失 index、包含不存在 runId 的 stale index 场景。

### Task 7: 实现 active/terminal run 分类
- 目标：将 `running | paused | blocked | needs_input | recovering` 识别为 active，将 `completed | failed | cancelled` 识别为 terminal。
- 改动文件：`src/core/workflow-recovery.ts`、`src/core/types.ts`
- 验证方式：表驱动测试每个 run status 的分类结果。

### Task 8: 实现 pending task 权威队列逻辑
- 目标：读取 run state 时以 `pending.tasks` 为恢复权威队列，`currentNodeId` 仅作为展示/快捷字段。
- 改动文件：`src/core/workflow-recovery.ts`
- 验证方式：构造 `currentNodeId` 与 pending task 不一致的 state，验证选择 pending task 并生成 repair event。

### Task 9: 实现 run 选择逻辑
- 目标：一个 active run 自动选择；多个 active run 返回 compact candidate list，等待用户选择。
- 改动文件：`src/core/workflow-recovery.ts`，必要时 `src/server/routes.ts`
- 验证方式：测试单 active run 自动选择，多 active run 不加载 artifacts 且返回候选列表。

### Task 10: 实现 task 选择逻辑
- 目标：一个 ready task 自动选择；多个 ready task 根据 deterministic ordering 排序；无法确定时返回候选 task list。
- 改动文件：`src/core/workflow-recovery.ts`
- 验证方式：测试 priority、dependency depth、workflow node order、createdAt、task id 的排序优先级。

### Task 11: 实现 bounded context hydration
- 目标：选定 task 后只加载声明依赖、直接 handoff 和必要 artifact summary，并应用预算限制。
- 改动文件：`src/core/workflow-recovery.ts`
- 验证方式：测试不会加载未声明 artifact、不会加载所有 run、超过 `maxArtifactsLoaded` 或 `maxTotalRecoveryTokens` 时停止并返回需要用户确认。

### Task 12: 生成 loaded-context manifest
- 目标：每次 hydration 生成 loaded-context manifest，记录 ref、reason、tokensEstimate、hash 和 totalTokensEstimate。
- 改动文件：`src/core/workflow-recovery.ts`、`src/core/types.ts`
- 验证方式：测试 manifest 内容与实际加载的 handoff/artifact summary 一致。

### Task 13: 实现缺失输入的精确提示
- 目标：当 required handoff、artifact 或 dependency 缺失时，返回具体 missing item，而不是要求用户提供完整历史上下文。
- 改动文件：`src/core/workflow-recovery.ts`，必要时 `src/core/skill-generator.ts`
- 验证方式：测试缺 artifact、缺 handoff、缺 dependency 时的错误结构和用户提示文本。

### Task 14: 实现 workflow hash 兼容检查
- 目标：保存 run 创建时的 workflow hash/version；恢复时与当前 `workflow.json` 对比。
- 改动文件：`src/core/workflow-recovery.ts`、`src/core/workflow.ts`、`src/core/types.ts`
- 验证方式：测试 hash 匹配正常恢复，hash 不同但节点存在进入 `recovering`，节点缺失进入 `blocked`。

### Task 15: 更新生成 workflow skill 的恢复指引
- 目标：让生成的 `SKILL.md` 在存在 recovery state 时优先读取 run index/state，并按规则恢复；缺失上下文时问具体 item。
- 改动文件：`src/core/skill-generator.ts`、`templates/workflow-SKILL.md`
- 验证方式：更新 workflow generation 测试，断言生成说明包含 run index、pending task、bounded context、missing item 行为。

### Task 16: 暴露恢复状态接口
- 目标：如当前 UI/API 需要展示恢复状态，提供读取 active run list、pending task list、loaded-context manifest 的只读接口。
- 改动文件：`src/server/routes.ts`、`src/server/request-validation.ts`，必要时 `src/web/api.js`
- 验证方式：server tests 覆盖 active run list、pending task list、缺失/损坏 state 的结构化错误。

### Task 17: 更新 UI 展示恢复候选
- 目标：在浏览器 UI 中展示 compact active run list、pending task list、repair warning、loaded-context manifest summary。
- 改动文件：`src/web/app.js`、`src/web/render-workflow.js`、`src/web/state.js`、`src/web/styles.css`
- 验证方式：web asset tests 或浏览器 QA 验证列表展示、空状态、repair warning 文案。

### Task 18: 补齐端到端测试
- 目标：覆盖从多个 run 中恢复、从多个 pending task 中恢复、workflow hash mismatch、预算超限、index rebuild 的完整路径。
- 改动文件：`test/workflow-generation.test.js`、`test/server.test.js`，必要时新增 recovery 测试文件
- 验证方式：运行相关 npm test；如有 UI 改动，启动本地服务并用浏览器验证恢复候选展示。

### Task 19: 更新文档说明
- 目标：在项目文档中说明长上下文丢失时的恢复规则、run/task 选择、预算限制和非目标范围。
- 改动文件：`README.md`
- 验证方式：人工检查 README 中不把 subagent/network research 描述成 runtime V1 功能。
