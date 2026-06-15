# Tasks — Incremental Refactor of Designer Interaction Layer

## Task 1: Split app.js into modules

**File**: `src/web/app.js`, `src/web/interaction.js`, `src/web/renderer.js`, `src/web/state.js`

**Steps**:
1. 扩展 `state.js`：新增 `els` 字段（由 app.js 初始化时赋值）
2. 创建 `src/web/interaction.js`，从 `app.js` 提取：
    - `startEdgeDrag`, `updateEdgeDrag`, `finishEdgeDrag`
    - `handleNodeClick`, `handleCanvasClick`
    - `handleDeleteKey`
    - `connectNodes`
    - `shouldForceManualEdge`, `isResourceCompatible`, `selectedTargetTool`
3. 创建 `src/web/renderer.js`，从 `app.js` + `designer.js` + `render-workflow.js` 提取：
    - `renderCanvas` (替代 `renderDesignerContent` + `drawEdges`)
    - `renderNodes`
    - `renderEdges`
    - `drawDragPath`
4. 简化 `app.js`：
    - 移除上述函数
    - 保留 `runAction`, `setStatus`, `switchTab`, `loadRegistry`, `scanSkills`, `importTextPath`, `importPickedFolder`, `saveRegistry`, `mergeSkills`, `renderSkills`, `addLayer`, `renderLayerBuilder`, `createWorkflow`, `validateWorkflow`, `saveWorkflow`, `generateWorkflow`
    - 保留模块初始化：`state.els = els; interaction.init(); renderer.init();`

**Acceptance**:
- `app.js` < 200 行
- `interaction.js` 和 `renderer.js` 通过 `state.els` 获取 DOM 引用，无循环依赖
- `npm test` 全部通过
- 现有功能不变（拖拽、连线、渲染正常）

---

## Task 2: Replace elementFromPoint with explicit hit boxes

**File**: `src/web/interaction.js`, `src/web/renderer.js`, `src/web/styles.css`

**Steps**:
1. 在 `renderer.js` 的 `renderNodes` 中为每个节点添加 `.port-input` 和 `.port-output` 元素
2. 在 `styles.css` 中添加 `.port` 样式（默认隐藏，hover/selected 时显示）
3. 修改 `interaction.js` 的 `startEdgeDrag`：检测 `.port-output` 命中，开始拖拽连线
4. 修改 `interaction.js` 的 `finishEdgeDrag`：检测 `.port-input` 命中，完成连线
5. 添加 `getPortAtPoint(x, y)` 辅助函数（用 `getBoundingClientRect`）
6. 区分点击 vs 拖拽：pointerdown + pointerup 的移动距离 < 4px 视为点击
7. 保留 `.node` 非 `.port` 区域的点击选中能力

**Acceptance**:
- hover 节点时显示端口
- 从输出端口拖拽到输入端口创建连线
- 点击节点非端口区域选中节点
- 端口有 12px 命中区域
- 不再使用 `elementFromPoint`

---

## Task 3: Add edge selection and deletion

**File**: `src/web/interaction.js`, `src/web/renderer.js`, `src/web/styles.css`

**Steps**:
1. 在 `renderer.js` 的 `renderEdges` 中为 SVG path 添加 `data-edge-id` 属性
2. 在 `styles.css` 中添加 `.edge-path.selected` 和 `.edge-path:hover` 样式
3. 在 `interaction.js` 中使用 **SVG 事件委托**：在 `.edge-svg` 容器上监听 click，通过 `event.target.closest('[data-edge-id]')` 检测目标边
4. 在 `state.js` 中新增 `selectedEdgeId` 字段
5. 在 `interaction.js` 中添加 `handleEdgeClick(edgeId)`：
    - 设置 `state.selectedEdgeId`
    - 高亮选中连线
    - 显示连线属性面板
6. 在 `interaction.js` 中添加 `handleDeleteKey()`：
    - 如果 `state.selectedEdgeId` 存在，删除该边
    - 如果 `state.selectedNodeId` 存在，删除该节点（级联删除关联边）
7. 删除节点时从 `state.workflow.edges` 中移除所有包含该节点的边

**Acceptance**:
- 点击连线选中，高亮显示
- 按 Delete 删除选中连线
- 删除节点时级联删除关联连线
- 选中状态同步到右侧面板
- SVG 内容重建后点击事件仍生效（事件委托）

---

## Task 4: Persist node positions and add auto-layout

**必须在缩放修复之前完成，因为内容缩放依赖节点绝对坐标。**

**File**: `src/web/renderer.js`, `src/core/types.ts`, `src/core/schema.ts`

**Steps**:
1. 在 `types.ts` 的 `WorkflowNode` 中添加可选 `x?: number` 和 `y?: number`
2. 在 `schema.ts` 中 `validateNodes` 函数里添加：如果 x/y 存在则必须是 number（不强制要求）
3. 在 `renderer.js` 中添加 `computeInitialLayout(nodes)`：
    - 按 layer 分组
    - 每层宽度 280px，节点间距 100px
    - 计算每个节点的 x/y
4. 修改 `renderCanvas`：
    - 如果节点没有 x/y，调用 `computeInitialLayout` 计算并赋值
    - 使用 x/y 定位节点（`el.style.transform = translate(x, y)`）
5. 在 `interaction.js` 中添加节点拖拽移动：
    - pointerdown on `.node` → 开始拖拽
    - pointermove → 更新 `node.x` 和 `node.y`
    - pointerup → 结束拖拽，触发 `saveWorkflow`
6. 修改 `saveWorkflow`：
    - 保存时包含 x/y 字段

**Acceptance**:
- 首次加载无位置节点时自动布局
- 拖拽节点后位置保存到 workflow.json
- 刷新后恢复用户布局
- 向后兼容：旧 workflow.json 无 x/y 时自动布局
- `npm test` 全部通过

---

## Task 5: Fix zoom to only affect canvas content

**依赖 Task 4 的 x/y 字段。**

**File**: `src/web/interaction.js`, `src/web/renderer.js`, `src/web/styles.css`, `src/web/state.js`

**Steps**:
1. 在 `state.js` 中添加 `zoom`（已有，保留）、`panX` 和 `panY`
2. 移除 `styles.css` 中对 `.workflow-layers` 的 `transform: scale()`
3. 移除 `renderer.js` 中的 `.workflow-layers` CSS grid 布局，改为基于 x/y 的 `transform: translate()`
4. 修改 `renderer.js` 的 `renderNodes`：
    - `x = node.x * zoom + panX`
    - `y = node.y * zoom + panY`
5. 修改 `renderer.js` 的 `renderEdges`：
    - 使用缩放后的节点位置计算连线端点
6. 在 `interaction.js` 中添加：
    - `handleZoom(event)` — 滚轮缩放，以鼠标位置为中心
    - `handlePan(dx, dy)` — 空白处拖拽平移画布
    - `setZoom(value)` — 工具栏按钮（更新 app.js 中的 zoom 按钮绑定）
7. 以鼠标位置为中心缩放公式：
    ```
    mouseX = event.clientX - canvasRect.left
    mouseY = event.clientY - canvasRect.top
    panX = mouseX - (mouseX - panX) * (newZoom / oldZoom)
    panY = mouseY - (mouseY - panY) * (newZoom / oldZoom)
    ```

**Acceptance**:
- 缩放时节点和连线同步缩放，UI 元素（工具栏、inspector）保持固定大小
- 滚轮缩放以鼠标位置为中心
- 拖拽空白处平移画布
- 缩放范围 0.5 - 2.0

---

## Task 6: Update tests

**File**: `test/web-assets.test.js`, `test/workflow-generation.test.js`, `test/designer-interaction.test.js`

**Steps**:
1. 更新 `web-assets.test.js`：
    - 将 `designer.js` 的读取改为 `renderer.js`
    - 将 `app.js` 的 import 断言从 `designer.js` 改为 `interaction.js` + `renderer.js`
    - 将 `drawEdges` 断言改为检查 `renderer.js`
    - 新增 `interaction.js` 和 `renderer.js` 文件读取
2. 更新 `workflow-generation.test.js`：
    - `sampleWorkflow` 中节点添加可选 x/y 字段
    - 验证生成的 workflow.json 包含 x/y 字段（如果存在）
3. 新增 `test/designer-interaction.test.js`：
    - `computeInitialLayout` 单元测试
    - `isPointNearPath` 单元测试
    - `getPortAtPoint` 单元测试
    - 缩放数学计算测试（zoom + pan 坐标转换）
    - 以鼠标位置为中心缩放公式测试

**Acceptance**:
- 所有现有测试通过
- 新增测试覆盖核心交互逻辑
- `npm test` 无失败

---

## Task 7: QA and regression testing

**Manual QA Checklist**:
- [ ] 扫描资源、导入 skill 正常工作
- [ ] 创建工作流、选择层级正常工作
- [ ] 节点 hover 显示端口
- [ ] 从输出端口拖拽到输入端口创建连线
- [ ] 点击节点非端口区域选中节点
- [ ] 点击连线选中，高亮显示
- [ ] 按 Delete 删除选中连线
- [ ] 删除节点时级联删除关联连线
- [ ] 拖拽节点移动位置
- [ ] 缩放时节点和连线同步缩放，UI 元素不变
- [ ] 滚轮缩放以鼠标位置为中心
- [ ] 拖拽空白处平移画布
- [ ] 刷新后节点位置恢复
- [ ] 跨工具连线显示为虚线
- [ ] 保存 workflow.json 后 x/y 字段存在
- [ ] 校验工作流通过
- [ ] 生成 Skill 正常工作