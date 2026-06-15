# Optimize Project Architecture

## Summary

对 Skillflow 项目进行全量架构优化，覆盖后端质量、前端重构、API 架构、测试基础设施四个维度。

## Motivation

当前项目结构清晰但存在几个关键问题：前端 800 行单体 JS 难维护、前后端重复逻辑、API 缺少输入校验和缓存、测试缺少 mock 策略。随着项目增长，这些问题会成为扩展瓶颈。

## Scope

### 后端质量（高优先级）

- API 请求体缺乏运行时校验，`readJson` 直接 `JSON.parse`，不可信输入可能 throw
- 静态资源（CSS/JS/HTML）每次请求读磁盘，无缓存
- `readJson` 无 body 大小限制，存在 OOM 风险
- API 无 CORS、日志、错误处理中间件
- 无大 registry 的分页 API

### 前端重构（高优先级）

- `app.js` 约 800 行单体 JS，状态管理、DOM 渲染、API 调用、工具函数全部混在一起
- 每次渲染全量重建 DOM（`innerHTML`），工作流节点 > 20 时性能下降
- `deriveWorkflowScope` 在前后端重复实现
- 前端重复实现了 frontmatter 解析
- 无前端错误边界（fetch 仅检查 `response.ok`）

### API 架构（中优先级）

- 路由分发用 if/else 链，无中间件机制
- 缺少异步 I/O 统一风格（`skill-discovery.ts` 用同步 fs）

### 测试基础设施（低-中优先级）

- Core 层直接调用 `fs`，无 mock 策略，难以隔离测试
- 缺少前端 E2E 测试
- 图校验的边界条件覆盖不足

## Success Criteria

1. API 所有端点有输入校验，返回明确错误信息
2. 静态资源有内存缓存，重复请求不进磁盘 I/O
3. 前端 JS 拆分为模块化的文件结构（状态管理 / 渲染 / API / 工具函数）
4. 前后端重复逻辑消除
5. 测试覆盖核心模块（validation、schema、storage、discovery），含 I/O mock
6. 所有现有测试通过

## Out of Scope

- 引入前端框架（React/Vue/Svelte）
- 引入后端框架（Express/Fastify）
- 引入数据库（仍用 JSON 文件）
- 引入 UI 组件库
- 重写前端 CSS

## Constraints

- 零外部依赖增加（只用现有 `commander` + DevDep `typescript`）
- 向后兼容前端页面结构（HTML DOM 结构不变）
- 向后兼容 API 端点路径
- Node.js >= 18

## Amendments

### 2026-06-04: 明确禁止重复连线并补充验收测试

- 原因：close 阶段确认“同一 from/to 的重复连线”不允许存在；代码已有拒绝逻辑，但缺少显式回归测试。
- 摘要：保持“不允许重复连线”的行为要求，并追加 duplicate edge 回归测试作为归档前验收条件。
