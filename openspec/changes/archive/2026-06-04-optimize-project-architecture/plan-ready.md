# 实现计划：optimize-project-architecture

## 来源

- 提案：`openspec/changes/optimize-project-architecture/proposal.md`
- 设计：`openspec/changes/optimize-project-architecture/design.md`
- 规格：`openspec/changes/optimize-project-architecture/specs/skillflow/spec.md`
- 任务：`openspec/changes/optimize-project-architecture/tasks.md`

## 实现步骤

### Task 1: 添加服务器 HTTP 基础工具

- 目标：把 JSON 响应、结构化错误、请求体读取从路由业务逻辑中拆出，并加入 body 大小限制。
- 改动文件：`src/server/http.ts`、`src/server/routes.ts`、`test/server.test.js`
- 执行步骤：
  1. 新建 `src/server/http.ts`，实现 `sendJson`、`sendError`、`readJsonBody` 和 typed error。
  2. 在 `readJsonBody` 中按字节累计请求体，超过限制时抛出 413 类型错误。
  3. 捕获 JSON parse 失败并映射为 400 类型错误。
  4. 在 `src/server/routes.ts` 顶层 catch 中区分已知 HTTP 错误和未知错误。
  5. 给 JSON 响应补充本地 UI 可用的 CORS headers。
- 验证方式：运行新增 server tests，覆盖 malformed JSON 返回 400、超大 body 返回 413、错误响应包含 `error` 字符串。

### Task 2: 为 API 请求体增加运行时校验

- 目标：所有 API endpoint 在调用 core/storage/generator 前先验证 body shape。
- 改动文件：`src/server/request-validation.ts`、`src/server/routes.ts`、`test/server.test.js`
- 执行步骤：
  1. 新建 `src/server/request-validation.ts`，提供 `parseRegistryRequest`、`parseSkillScanRequest`、`parseSkillImportRequest`、`parseWriteMetadataRequest`、`parseWorkflowRequest`、`parseGenerateRequest`。
  2. 复用 `validateSkillRegistry` 和 `validateWorkflowDocument` 处理 registry/workflow 结构。
  3. 校验 `sourcePath`、`tool`、`scope`、`overwrite` 等 endpoint 专属字段。
  4. 在 `src/server/routes.ts` 替换直接 `as Type` 的不安全转换。
  5. 保持成功响应字段与现有 UI 兼容。
- 验证方式：运行 `npm test`；新增测试断言 registry/workflow/generate/import 的非法 payload 返回 400 且不写文件。

### Task 3: 加固静态资源缓存并补测试

- 目标：让静态资源缓存行为可证明，重复请求不再触发磁盘读取。
- 改动文件：`src/server/static.ts`、`test/web-assets.test.js` 或 `test/server.test.js`
- 执行步骤：
  1. 在 `src/server/static.ts` 导出 `clearStaticAssetCache` 和只读 cache stats，或注入可测试的文件读取函数。
  2. 确保 cache 命中在检查磁盘路径前返回。
  3. 保留 path traversal 防护和 `.html`/`.css`/`.js` content-type。
  4. 添加测试：第一次读取后修改或监控 fixture，第二次相同 URL 返回缓存结果。
- 验证方式：运行 `npm test`，确认静态资源测试覆盖 cache hit。

### Task 4: 将 skill discovery 改为 async I/O

- 目标：避免扫描目录时同步阻塞 server，并保持扫描结果顺序稳定。
- 改动文件：`src/core/skill-discovery.ts`、`src/server/routes.ts`、`test/skill-import.test.js`、`test/server.test.js`
- 执行步骤：
  1. 将 `discoverSkillsInRoot` 和 `discoverManualPath` 改为返回 `Promise<DiscoveredSkill[]>`。
  2. 用 `fs.promises` 实现目录存在、stat、readdir、文件存在检查。
  3. 保持 skill 目录和 command markdown 文件结果按名称/路径排序。
  4. 更新 scan/import route handlers 使用 `await Promise.all(...)`。
  5. 更新现有 tests 的调用方式。
- 验证方式：运行 `npm test`，确认 skill import、server scan/import 测试全部通过。

### Task 5: 拆分前端 API、状态和通用工具模块

- 目标：先抽离无 DOM 或低 DOM 依赖逻辑，降低 `src/web/app.js` 体积和风险。
- 改动文件：`src/web/index.html`、`src/web/app.js`、`src/web/api.js`、`src/web/state.js`、`src/web/utils.js`、`test/web-assets.test.js`
- 执行步骤：
  1. 将 `index.html` 的 app script 改为 `type="module"`。
  2. 新建 `api.js`，封装 `api()`，对非 2xx 和 network error 抛出带 message 的错误。
  3. 新建 `state.js`，导出初始 state factory 或 singleton state。
  4. 新建 `utils.js`，移动 `escapeHtml`、`shortPath`、`toDisplayName`、folder-picker 用 frontmatter parser 等工具。
  5. 更新 `app.js` import 并保持现有初始化行为。
  6. 更新 web asset tests 断言模块文件和 `type="module"` 存在。
- 验证方式：运行 `npm test`；手动检查浏览器控制台无 module import 404。

### Task 6: 拆分 workflow 和渲染模块

- 目标：把 workflow 规则、资源渲染、设计器渲染从 `app.js` 中分离。
- 改动文件：`src/web/app.js`、`src/web/workflow.js`、`src/web/render-skills.js`、`src/web/render-workflow.js`、`src/web/designer.js`、`test/web-assets.test.js`
- 执行步骤：
  1. 在 `workflow.js` 中移动 `resolveWorkflowScope`、resource compatibility、manual edge forcing、workflow draft construction helper。
  2. 在 `render-skills.js` 中移动 All Skills table 渲染和 inline alias edit 绑定。
  3. 在 `render-workflow.js` 中移动 layer builder 和 workflow summary rendering。
  4. 在 `designer.js` 中移动 canvas edge drawing、zoom、inspector、edge drag 逻辑。
  5. 让 `app.js` 只负责查询 DOM、注册事件、调用模块函数和更新状态。
  6. 保持现有 element IDs、CSS classes、用户可见中文文案兼容。
- 验证方式：运行 `npm test`；手动打开 UI，验证切换 tab、扫描、创建层级、连线、校验按钮仍可用。

### Task 7: 补齐 workflow 图校验边界

- 目标：确保核心图校验覆盖提案中的边界条件，特别是重复 edge。
- 改动文件：`src/core/workflow-validation.ts`、`test/workflow-generation.test.js` 或新增 `test/workflow-validation.test.js`
- 执行步骤：
  1. 审查现有 `validateWorkflowGraph` 的 node id、edge reference、same-layer、backward、cycle 逻辑。
  2. 如果缺失，增加重复 edge between same from/to 的校验。
  3. 添加单元测试覆盖 duplicate edge、missing node、invalid edge mode、cycle、same-layer、backward edge。
  4. 确认 validation API 返回这些错误。
- 验证方式：运行 `npm test`，确认新增边界测试通过。

### Task 8: 前端错误边界和 UI smoke

- 目标：避免 fetch/API 失败时 UI 显示误导性成功状态。
- 改动文件：`src/web/app.js`、`src/web/api.js`、相关 frontend modules、`test/web-assets.test.js`
- 执行步骤：
  1. 给 scan/import/save/validate/generate 等高层 async flow 加统一 try/catch。
  2. catch 中调用现有 status 区域展示失败原因。
  3. 生成、保存等动作只有在 API 成功后显示成功状态。
  4. 保持 `error` 字段兼容 server structured errors。
- 验证方式：运行 `npm test`；手动 UI smoke 中用无效手动路径/非法状态验证错误提示可见。

### Task 9: 最终验证

- 目标：确认架构优化没有破坏构建、测试和本地 UI。
- 改动文件：无固定文件；只更新必要测试 fixture 或文档记录。
- 执行步骤：
  1. 运行 `npm test`。
  2. 启动本地 UI：`npm run build` 后运行 `node bin/skillflow.js ui --host 127.0.0.1 --port 0` 或等价命令。
  3. 手动 smoke：加载首页、扫描资源、创建 workflow draft、进入 designer、校验 workflow。
  4. 记录未覆盖风险，尤其是浏览器 folder-picker 和真实全局目录扫描。
- 验证方式：`npm test` 通过；手动 UI smoke 无控制台错误和明显功能回归。

## Amendments

### 2026-06-04: 禁止重复连线的回归测试

- 原因：close 阶段确认同一 `from`/`to` 的重复连线不允许存在；实现已有拒绝逻辑，但缺少显式回归测试。
- 影响规格：`openspec/changes/optimize-project-architecture/specs/skillflow/spec.md`
- 影响任务：`openspec/changes/optimize-project-architecture/tasks.md` 的 8.1-8.3

## 追加实现步骤

### Task 10: 补充重复连线回归测试

- 目标：用自动化测试锁定“不允许重复连线”的行为。
- 改动文件：`test/workflow-generation.test.js`
- 执行步骤：
  1. 在 workflow graph validation 测试中构造两条 `from: 'requirements'`、`to: 'spec'` 的边。
  2. 调用 `validateWorkflowGraph`。
  3. 断言错误信息包含 `duplicate edge from requirements to spec`。
  4. 运行 `npm test`。
- 验证方式：`npm test` 通过，并能证明重复连线场景被测试覆盖。
