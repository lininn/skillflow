# 实现计划：add-skill-source-compiler

## 来源

- 提案：`openspec/changes/add-skill-source-compiler/proposal.md`
- 设计：`openspec/changes/add-skill-source-compiler/design.md`
- 规格：`openspec/changes/add-skill-source-compiler/specs/skillflow/spec.md`
- 任务：`openspec/changes/add-skill-source-compiler/tasks.md`

## 实现步骤

### Task 1: 扩展 converted metadata 类型

- 目标：让 Skillflow 的 metadata 能表达转换来源、CLI 状态、生成信息和命令安全策略，同时兼容旧记录。
- 改动文件：
  - `src/core/types.ts`
  - `src/core/schema.ts`
  - `test/storage-schema.test.js`
  - `test/skill-import.test.js`
- 步骤：
  1. 在 `SkillSubcommand` 或新辅助类型中增加可选 `commandTemplate`、`riskLevel`、`executionPolicy`、`confirmationRequired`、`confidence`、`sideEffects`、`arguments` 字段。
  2. 在 `ImportedSkill` 中增加可选 `source`、`cli`、`generatedBy` 字段。
  3. 更新 schema 校验：旧 `skillflow.json` 仍有效；新字段存在时校验枚举值和基础 shape。
  4. 添加测试覆盖 converted metadata 有效、非法枚举值失败、旧 metadata 仍通过。
- 验证方式：
  - `npm test -- test/storage-schema.test.js`
  - `npm test -- test/skill-import.test.js`

### Task 2: 新增 converted skill 扫描根

- 目标：让 Skillflow 默认扫描 `~/.skillflow/imported-skills`，并在目录不存在时静默跳过。
- 改动文件：
  - `src/core/constants.ts`
  - `src/core/skill-discovery.ts`
  - `test/skill-import.test.js`
- 步骤：
  1. 定义 converted skill 根路径常量，例如 `.skillflow/imported-skills`。
  2. 在 `getKnownSkillRoots()` 中加入 global converted skill parent root，`tool` 可使用 `manual` 或当前类型允许的最合适表示；如果类型不支持，先扩展类型。
  3. 确保现有 `discoverSkillsInRoot()` 对不存在目录返回空数组，不抛错。
  4. 添加临时 home fixture，创建 `~/.skillflow/imported-skills/openspec/SKILL.md` 和 `skillflow.json`，断言扫描能发现。
  5. 添加 missing root 测试，断言扫描正常返回且不报错。
- 验证方式：
  - `npm test -- test/skill-import.test.js`

### Task 3: 保留 converted metadata 到 registry/API

- 目标：converted metadata 从扫描、normalize、保存、读取、API 返回全链路不丢失。
- 改动文件：
  - `src/core/skill-metadata.ts`
  - `src/core/skill-registry.ts`
  - `src/server/request-validation.ts`
  - `src/server/routes.ts`
  - `test/server.test.js`
  - `test/skill-import.test.js`
- 步骤：
  1. 确认 `skillflow.json` 优先路径会原样保留新增字段；如 fallback 默认值覆盖字段，改为保守 merge。
  2. 更新 request validation，允许 registry 和 write-metadata 请求携带 converted metadata。
  3. 添加 registry roundtrip 测试：包含 converted command metadata 的 skill 保存后再读取，字段不丢。
  4. 添加 server API 测试，覆盖 registry POST/GET 或 write metadata 时 converted metadata 被保留。
- 验证方式：
  - `npm test -- test/skill-import.test.js`
  - `npm test -- test/server.test.js`

### Task 4: UI 展示 converted skill 状态

- 目标：在 All Skills/资源展示中能看出资源来自 converted skill，并显示关键状态，而不是把它当普通推断 skill。
- 改动文件：
  - `src/web/render-skills.js`
  - `src/web/render-workflow.js`
  - `src/web/app.js`
  - `src/web/styles.css`
  - `test/web-assets.test.js`
- 步骤：
  1. 在技能列表中显示来源类型，例如 converted/source-analysis/cli-help。
  2. 显示 CLI availability、help captured、confidence、risk level、execution policy 中最关键的 2-3 项。
  3. 对未本机验证的命令显示“未验证/需检查 CLI”的状态文案。
  4. 保持现有 DOM id、tabs、controls 不破坏。
  5. 更新 web asset 测试，断言 converted metadata 展示文案或字段引用存在。
- 验证方式：
  - `npm test -- test/web-assets.test.js`

### Task 5: 更新 workflow 生成安全说明

- 目标：生成的 workflow skill 在引用 converted command 时，明确命令模板只是 guidance，并要求可用性检查和确认。
- 改动文件：
  - `src/core/skill-generator.ts`
  - `templates/workflow-SKILL.md`
  - `test/workflow-generation.test.js`
- 步骤：
  1. 在模板中增加 converted command safety section。
  2. 当 node/subcommand 带有 `commandTemplate`、`riskLevel`、`executionPolicy` 等 metadata 时，把这些信息写进生成内容或 workflow context。
  3. 对 `confirmationRequired` 或非 read 风险命令，生成说明必须要求先询问用户。
  4. 对 `cli.available=false` 或 `helpCaptured=false` 的命令，生成说明必须提示“来自源码/文档分析，当前机器未验证”。
  5. 添加生成测试覆盖：未验证命令、需要确认命令、只读命令模板。
- 验证方式：
  - `npm test -- test/workflow-generation.test.js`

### Task 6: 定义 skill-source-compiler 开源 skill 形态

- 目标：为 `my-skills/skills/skill-source-compiler/` 产物定义可实现的目录和行为契约，方便后续同步到 `https://github.com/lininn/my-skills`。
- 改动文件：
  - `docs/skill-source-compiler.md` 或 `docs/superpowers/specs/2026-06-05-skill-source-compiler-design.md`
  - `openspec/changes/add-skill-source-compiler/design.md`（如实现中发现需要补充，只能通过 amend 阶段修改）
  - 后续实现阶段可在本仓库测试 fixture 中创建示例，不在 spec 阶段创建实际 `my-skills` 内容。
- 步骤：
  1. 文档化目标目录：`skills/skill-source-compiler/SKILL.md`、`skillflow.json`、`examples/`。
  2. 说明输入：GitHub URL、本地源码目录、CLI command/help。
  3. 说明只读采集限制：clone/read docs/help 可以做；写入、删除、发布、安装不自动执行。
  4. 说明输出：默认写 `~/.skillflow/imported-skills/<tool-name>/`，可后续手动发布到宿主工具目录。
  5. 准备 OpenSpec 和 Superpowers 示例 metadata shape，作为后续实现测试参考。
- 验证方式：
  - 文档自检：无 TODO/TBD，路径与 proposal 一致。
  - `rg -n "skill-source-compiler|imported-skills|cli.available|commandTemplate" docs openspec/changes/add-skill-source-compiler`

### Task 7: 完整验证

- 目标：确认 Skillflow 行为、OpenSpec 规格和转换器设计文档一致。
- 改动文件：
  - 无固定文件，按前面任务实际改动为准。
- 步骤：
  1. 运行完整测试。
  2. 运行 OpenSpec strict 校验。
  3. 确认没有实现依赖本机已 clone 的 `my-skills`。
  4. 确认 `my-skills` 的目录规范只作为输出/同步契约存在，未在本仓库硬编码远程私有结构。
- 验证方式：
  - `npm test`
  - `openspec validate add-skill-source-compiler --strict`
  - `git status --short`
