# Incremental Refactor of Designer Interaction Layer

## Why

当前 Skillflow 设计器的前端拖拽连线实现基于原生 JS + SVG innerHTML 拼接，存在以下问题：

1. **代码耦合严重**：`app.js` 585 行同时承担状态管理、事件绑定、拖拽逻辑、业务逻辑、DOM 操作，难以维护和扩展。
2. **缩放体验差**：CSS `transform: scale()` 缩放整个画布容器，导致节点、连线、文字一起缩放，节点小时看不清连线，缩小时又所有元素都变小。
3. **命中检测不精确**：拖拽目标检测依赖 `elementFromPoint`，容易误触、难以精确命中节点边缘的连接端口。
4. **连线无法管理**：连线创建后无法选中、删除，只能重新创建整个工作流。
5. **布局无持久化**：节点位置无法保存，每次刷新后回到默认布局。

## What Changes (Incremental, 5 Steps)

### Step 1: Split app.js into modules

将 `app.js` 拆分为独立的职责模块：

- `state.js` — 全局状态管理（已有，扩展）
- `interaction.js` — 拖拽、连线、选中、删除等交互逻辑
- `renderer.js` — DOM/SVG 渲染（从 `render-workflow.js` 和 `designer.js` 合并）
- `persistence.js` — 与后端 API 的同步

### Step 2: Replace elementFromPoint with explicit hit boxes

- 每个节点渲染时添加隐式连接端口（左右两侧小圆点）
- 拖拽时检测端口命中，而非整个节点
- 解决误触问题，提升连接精度

### Step 3: Add edge selection and deletion

- 给 SVG path 添加 `data-edge-id` 属性
- 点击 path 时高亮选中
- 按 Delete 键删除选中边
- 更新 `edge-list` 区域同步显示

### Step 4: Persist node positions and add auto-layout

- 在 `workflow.json` 的节点上添加可选的 `x`/`y` 字段
- 首次创建工作流时按层级自动排列（简单网格布局）
- 用户拖拽后保存位置到 workflow.json
- 刷新后恢复用户布局
- 此步骤必须在缩放修复之前完成，因为内容缩放依赖节点绝对坐标

### Step 5: Fix zoom to only affect canvas content

- 移除 CSS `transform: scale()` 对整个容器的缩放
- 改为仅缩放节点和连线的坐标（基于 Step 4 的 x/y 字段 × zoom 系数 + pan 偏移）
- 画布工具栏、inspector 等 UI 元素保持固定大小
- 添加画布平移（pan）支持
- 缩放以鼠标位置为中心（需计算 panX/panY 偏移）

## Design Decisions

### 缩放策略

采用 **"内容缩放"** 而非 **"容器缩放"**：

- 画布容器保持固定大小
- 节点位置 = 基础位置 × zoom 系数
- SVG viewBox 随 zoom 调整
- UI 元素（工具栏、inspector）不受 zoom 影响

### 连接端口设计

```
┌─────────────────┐
●  Node Name      │  ← 左侧输入端口（小圆点，hover 时显示）
│  subcommand     │
│  [L1]           │  ← 右上角层级角标
└─────────────────●  ← 右侧输出端口（小圆点，hover 时显示）
```

- 端口默认隐藏，hover 节点时显示
- 从输出端口拖拽到输入端口创建连线
- 端口有 12px 的命中区域，比视觉上稍大

### 层级视觉

- 节点边框颜色按 layer 区分（layer-1: 青色, layer-2: 绿色, layer-3: 紫色）
- 右上角显示层级角标（如 "L1"）
- 连线从左到右，体现层级方向
- 跨工具连线用虚线标识

### 删除策略

- 选中节点或连线后按 Delete 键直接删除
- 删除节点时级联删除关联的连线
- 无确认对话框（用户可通过保存/撤销恢复）

## Data Model Changes

在 `WorkflowNode` 类型上添加可选字段：

```typescript
interface WorkflowNode {
  id: string;
  layer: number;
  label: string;
  skillRef: string;
  subcommand?: string;
  entryAlias?: string;
  prompt: string;
  x?: number;  // 新增：可选的 X 坐标
  y?: number;  // 新增：可选的 Y 坐标
}
```

向后兼容：旧 workflow.json 没有 x/y 字段时，首次加载时自动计算布局。

## Impact

- Affected code:
  - `src/web/app.js` — 大幅简化，移除内联交互逻辑
  - `src/web/interaction.js` — 新增：拖拽、连线、选中、删除逻辑
  - `src/web/renderer.js` — 新增：DOM/SVG 渲染逻辑
  - `src/web/designer.js` — 移除，功能合并到 renderer.js
  - `src/web/render-workflow.js` — 移除 `renderDesignerContent`
  - `src/web/styles.css` — 更新缩放、端口、选中样式
  - `src/core/types.ts` — 添加 x/y 可选字段
  - `src/core/schema.ts` — 添加 x/y 校验（可选）
- Affected tests:
  - `test/web-assets.test.js` — 更新静态资源检查
  - `test/workflow-generation.test.js` — 更新工作流生成测试

## Non-Goals

- 不引入前端框架（React/Vue/Svelte），保持原生 JS
- 不引入 Cytoscape.js 等外部可视化库
- 不改动后端 API（routes.ts、server 逻辑不变）
- 不改动工作流核心数据模型（仅添加可选 x/y）
- Layer builder（层级选择器）不在本次改造范围

## Module Communication

### DOM 元素引用共享

`app.js` 中的 `els` 对象引用了大量 DOM 元素，拆分后多个模块需要访问。方案：

- `state.js` 扩展，新增 `els` 字段，在 `app.js` 初始化时赋值
- `interaction.js` 和 `renderer.js` 通过 `state.els` 访问需要的 DOM 引用
- 避免循环依赖：`state.js` 不导入其他模块，只存放数据和引用

### SVG 事件委托

当前 `drawEdges` 每次调用重写 `svg.innerHTML`，导致 DOM 事件丢失。方案：

- 在 SVG 容器上使用**事件委托**监听 click，而非给每个 path 绑定事件
- 点击时通过 `event.target.closest('[data-edge-id]')` 检测目标边
- `interaction.js` 只需绑定一次 SVG 容器的 click 事件

### 点击 vs 拖拽区分

端口替换 `elementFromPoint` 后，需保留非端口区域的节点点击选中：

- 点击 `.port-output` → 开始拖拽连线
- 点击 `.node` 非 `.port` 区域 → 选中节点
- 点击 SVG `[data-edge-id]` → 选中连线
- 通过 pointerdown + pointerup 的移动距离区分点击和拖拽

## Open Questions

- 是否需要键盘快捷键（Ctrl+Z 撤销）？
- 节点位置持久化是否应该在保存 workflow.json 时自动包含？
- 多选（Shift+点击）是否在本次范围内？
