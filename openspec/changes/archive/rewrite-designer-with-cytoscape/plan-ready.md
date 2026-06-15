# Plan Ready — Incremental Refactor of Designer Interaction Layer

## Status

- [x] Proposal: `openspec/changes/rewrite-designer-with-cytoscape/proposal.md`
- [x] Design: `openspec/changes/rewrite-designer-with-cytoscape/design.md`
- [x] Tasks: `openspec/changes/rewrite-designer-with-cytoscape/tasks.md`
- [x] Review: 可行性已验证，3 个关键问题已修复

## Goal

渐进式重构 Skillflow 设计器交互层，解决缩放看不清连线、连线无法删除、命中检测不精确等核心痛点。

## Approach

分 5 步实施，每步独立可验证（顺序已调整）：

1. **拆分 app.js** → 降低耦合，为后续改造铺路
2. **显式命中框** → 替换 elementFromPoint，解决误触
3. **连线选中/删除** → 添加 Delete 键删除（SVG 事件委托）
4. **位置持久化** → 保存节点 x/y，添加自动布局（缩放的前置依赖）
5. **修复缩放** → 内容缩放而非容器缩放，以鼠标为中心（依赖 Step 4）

## Key Review Fixes

| 问题 | 修复 |
|------|------|
| Task 4/5 顺序依赖 | 调换：先添加 x/y + 自动布局，再修复缩放 |
| SVG innerHTML 重建导致事件丢失 | 使用事件委托，在 SVG 容器上监听 click |
| `els` DOM 引用跨模块共享 | 扩展 state.els，由 app.js 初始化时赋值 |
| 点击 vs 拖拽区分 | pointerdown/up 移动距离 < 4px 视为点击 |
| 缩放以鼠标为中心 | 补充 panX/panY 偏移计算公式 |

## Files to Change

| File | Action |
|------|--------|
| `src/web/app.js` | 大幅简化，移除内联交互逻辑 |
| `src/web/interaction.js` | **新增**：拖拽、连线、选中、删除、键盘、缩放、平移 |
| `src/web/renderer.js` | **新增**：DOM 渲染、SVG 绘制、端口管理、布局计算 |
| `src/web/designer.js` | **删除**：功能合并到 renderer.js |
| `src/web/render-workflow.js` | 移除 `renderDesignerContent` |
| `src/web/state.js` | 扩展：新增 `els`, `selectedEdgeId`, `panX`, `panY` |
| `src/web/styles.css` | 更新缩放、端口、选中、层级样式 |
| `src/core/types.ts` | 添加 x/y 可选字段 |
| `src/core/schema.ts` | 添加 x/y 校验（可选） |
| `test/web-assets.test.js` | 更新静态资源检查 |
| `test/workflow-generation.test.js` | 更新工作流生成测试 |
| `test/designer-interaction.test.js` | **新增**：交互逻辑单元测试 |

## Non-Goals

- 不引入前端框架
- 不引入 Cytoscape.js 等外部可视化库
- 不改动后端 API
- Layer builder 不在本次范围

## Testing Strategy

- 每步完成后运行 `npm test`
- 手动 QA 清单验证交互
- 向后兼容：旧 workflow.json 无 x/y 时自动布局

## Next Step

执行 Task 1：拆分 app.js → `/openflow build`
