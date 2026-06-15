# Incremental Refactor of Designer — Technical Design

## Architecture

### Module Split

```
src/web/
├── app.js              # 入口：事件绑定、模块协调、状态同步
├── state.js            # 全局状态（已有，扩展 x/y）
├── api.js              # API 客户端（已有）
├── interaction.js      # 新增：拖拽、连线、选中、删除、键盘
├── renderer.js         # 新增：DOM 渲染、SVG 绘制、端口管理
├── render-workflow.js  # 保留：layer builder、dashboard（移除 designer）
├── utils.js            # 工具函数（已有）
└── styles.css          # 样式更新
```

### State Flow

```
User Action → interaction.js → state.js → renderer.js → DOM Update
                                    ↓
                              api.js → Server
```

### DOM Element References

`app.js` 中的 `els` 对象需要在模块间共享。方案：扩展 `state.js`：

```javascript
export const state = {
  // 现有字段
  registry: { skills: [] },
  layers: [[]],
  // ...

  // 新增：DOM 引用，由 app.js 初始化时赋值
  els: {},
};
```

`app.js` 在初始化时：

```javascript
import { state } from './state.js';

state.els = {
  workflowCanvas: document.querySelector('#workflowCanvas'),
  connectionState: document.querySelector('#connectionState'),
  // ...
};
```

`interaction.js` 和 `renderer.js` 通过 `state.els` 访问。`state.js` 不导入任何其他模块，避免循环依赖。

### SVG Event Delegation

当前 `drawEdges` 每次调用重写 `svg.innerHTML`，导致 DOM 事件丢失。改用事件委托：

```javascript
// interaction.js — 只绑定一次
function initCanvasEvents(canvas) {
  const svg = canvas.querySelector('.edge-svg');
  svg.addEventListener('click', (event) => {
    const edgePath = event.target.closest('[data-edge-id]');
    if (edgePath) {
      handleEdgeClick(edgePath.dataset.edgeId);
    }
  });
}
```

这样即使 SVG 内容被 `innerHTML` 重建，点击事件仍然生效。

### Click vs Drag Disambiguation

端口替换 `elementFromPoint` 后，需要区分点击和拖拽：

```javascript
// interaction.js
let pointerDownPos = null;
const CLICK_THRESHOLD = 4; // 移动距离小于 4px 视为点击

function handlePointerDown(event) {
  const port = event.target.closest('.port');
  const node = event.target.closest('.node[data-node-id]');

  pointerDownPos = { x: event.clientX, y: event.clientY };

  if (port && port.dataset.port === 'output') {
    // 从输出端口开始拖拽连线
    startEdgeDrag(event, port.dataset.nodeId);
  }
}

function handlePointerUp(event) {
  if (state.dragEdge) {
    finishEdgeDrag(event);
    return;
  }

  // 移动距离小于阈值 → 视为点击
  if (pointerDownPos) {
    const dx = event.clientX - pointerDownPos.x;
    const dy = event.clientY - pointerDownPos.y;
    if (dx * dx + dy * dy < CLICK_THRESHOLD * CLICK_THRESHOLD) {
      const node = event.target.closest('.node[data-node-id]');
      if (node) handleNodeClick(node.dataset.nodeId);
    }
  }
  pointerDownPos = null;
}
```

## Step-by-Step Implementation

### Step 1: Split app.js

**Before**: `app.js` 585 lines，内联所有逻辑
**After**: `app.js` ~150 行，仅负责模块初始化和事件委托

**app.js 保留职责**:
- 模块初始化（`init()`）
- Tab 切换
- 全局事件委托（`runAction` 包装）
- 调用 `interaction.init()` 和 `renderer.init()`

**interaction.js 职责**:
- `startEdgeDrag(event)` — 从端口开始拖拽
- `updateEdgeDrag(event)` — 更新拖拽位置
- `finishEdgeDrag(event)` — 完成连接或取消
- `handleNodeClick(nodeId)` — 点击节点
- `handleEdgeClick(edgeId)` — 点击连线
- `handleDeleteKey()` — Delete 键删除选中
- `handleZoom(delta)` — 缩放
- `handlePan(dx, dy)` — 平移

**renderer.js 职责**:
- `renderCanvas(workflow)` — 渲染画布（节点 + SVG 连线）
- `renderNodes(nodes)` — 渲染节点卡片
- `renderEdges(edges)` — 渲染 SVG 连线
- `renderPorts(nodeId)` — 渲染连接端口（hover 时显示）
- `updateNodePosition(nodeId, x, y)` — 更新节点位置
- `highlightEdge(edgeId)` — 高亮选中连线
- `drawDragPath(fromId, x, y)` — 绘制拖拽预览线

### Step 2: Explicit Hit Boxes

**端口设计**:

```html
<div class="node" data-node-id="node-1">
  <div class="port port-input" data-port="input" data-node-id="node-1"></div>
  <div class="node-content">...</div>
  <div class="port port-output" data-port="output" data-node-id="node-1"></div>
  <span class="layer-badge">L1</span>
</div>
```

```css
.port {
  position: absolute;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--accent);
  opacity: 0; /* 默认隐藏 */
  transition: opacity 150ms ease;
}
.node:hover .port,
.node.selected .port {
  opacity: 1;
}
.port-input { left: -6px; top: 50%; transform: translateY(-50%); }
.port-output { right: -6px; top: 50%; transform: translateY(-50%); }
```

**拖拽检测**:

```javascript
function getPortAtPoint(x, y) {
  const ports = document.querySelectorAll('.port');
  for (const port of ports) {
    const rect = port.getBoundingClientRect();
    if (x >= rect.left - 4 && x <= rect.right + 4 &&
        y >= rect.top - 4 && y <= rect.bottom + 4) {
      return port;
    }
  }
  return null;
}
```

### Step 3: Edge Selection

**SVG 连线结构**:

```html
<svg class="edge-svg">
  <path class="edge-path" data-edge-id="edge-1" d="M 100 50 C ..."></path>
  <path class="edge-path selected" data-edge-id="edge-2" d="M 200 80 C ..."></path>
</svg>
```

**选中样式**:

```css
.edge-path {
  fill: none;
  stroke: var(--accent);
  stroke-width: 2.5;
  cursor: pointer;
}
.edge-path:hover {
  stroke-width: 4;
}
.edge-path.selected {
  stroke: var(--focus);
  stroke-width: 4;
}
```

**点击检测**:

```javascript
// 使用 SVG 的 getPointAtLength 做更精确的点击检测
function getEdgeAtPoint(svg, x, y) {
  const paths = svg.querySelectorAll('.edge-path');
  for (const path of paths) {
    if (isPointNearPath(path, x, y, threshold = 8)) {
      return path.dataset.edgeId;
    }
  }
  return null;
}

function isPointNearPath(path, x, y, threshold) {
  const len = path.getTotalLength();
  const step = Math.max(4, len / 50); // 采样步长
  for (let i = 0; i <= len; i += step) {
    const pt = path.getPointAtLength(i);
    const dx = pt.x - x;
    const dy = pt.y - y;
    if (dx * dx + dy * dy < threshold * threshold) return true;
  }
  return false;
}
```

### Step 4: Persist node positions and add auto-layout

必须在缩放修复之前完成，因为内容缩放依赖节点绝对坐标。

**数据模型**:

```typescript
interface WorkflowNode {
  id: string;
  layer: number;
  label: string;
  skillRef: string;
  subcommand?: string;
  entryAlias?: string;
  prompt: string;
  x?: number;  // 可选，首次加载时自动计算
  y?: number;  // 可选
}
```

**首次布局算法**:

```javascript
function computeInitialLayout(nodes) {
  const layers = groupBy(nodes, n => n.layer);
  const layerWidth = 280; // 每层宽度
  const nodeHeight = 100; // 节点高度 + 间距

  for (const [layerNum, layerNodes] of Object.entries(layers)) {
    const x = (Number(layerNum) - 1) * layerWidth + 20;
    layerNodes.forEach((node, index) => {
      node.x = x;
      node.y = index * nodeHeight + 20;
    });
  }
}
```

**保存**:

```javascript
function saveWorkflow(options = {}) {
  // 保存时包含 x/y
  const workflow = {
    ...state.workflow,
    nodes: state.workflow.nodes.map(n => ({
      ...n,
      x: n.x,
      y: n.y,
    })),
  };
  // PUT to API
}
```

### Step 5: Fix zoom to only affect canvas content

依赖 Step 4 的 x/y 字段。采用**"内容缩放"**而非**"容器缩放"**。

```javascript
// state.js 新增
let zoom = 1;
let panX = 0;
let panY = 0;
```

**渲染时应用**:

```javascript
function renderNode(node) {
  const x = (node.x || defaultX) * zoom + panX;
  const y = (node.y || defaultY) * zoom + panY;
  el.style.transform = `translate(${x}px, ${y}px)`;
}

function renderEdge(edge) {
  const fromNode = getNode(edge.from);
  const toNode = getNode(edge.to);
  const x1 = (fromNode.x + nodeWidth) * zoom + panX;
  const y1 = (fromNode.y + nodeHeight / 2) * zoom + panY;
  const x2 = toNode.x * zoom + panX;
  const y2 = (toNode.y + nodeHeight / 2) * zoom + panY;
  // ...
}
```

**以鼠标位置为中心缩放**:

```javascript
function handleZoom(event) {
  const oldZoom = zoom;
  const delta = event.deltaY > 0 ? -0.1 : 0.1;
  const newZoom = Math.max(0.5, Math.min(2.0, zoom + delta));

  // 以鼠标位置为中心
  const canvasRect = state.els.workflowCanvas.getBoundingClientRect();
  const mouseX = event.clientX - canvasRect.left;
  const mouseY = event.clientY - canvasRect.top;

  panX = mouseX - (mouseX - panX) * (newZoom / oldZoom);
  panY = mouseY - (mouseY - panY) * (newZoom / oldZoom);

  zoom = newZoom;
  renderCanvas();
}
```

**Zoom 控制**:

```javascript
function setZoom(newZoom) {
  zoom = Math.max(0.5, Math.min(2.0, newZoom));
  renderCanvas();
}

function setPan(dx, dy) {
  panX += dx;
  panY += dy;
  renderCanvas();
}
```

## API Changes

后端 API 无需改动，因为 x/y 是 workflow.json 中节点的可选字段，PUT `/api/workflows/:name` 已经接受完整的 workflow 对象。

前端需要更新 schema 校验，允许 x/y 为可选的 number。

## Testing Strategy

1. **单元测试**（新增 `test/designer-interaction.test.js`）:
   - `computeInitialLayout` 返回正确坐标
   - `isPointNearPath` 正确检测点击
   - `getPortAtPoint` 正确命中端口
   - Zoom/pan 数学计算正确

2. **集成测试**（更新现有测试）:
   - 创建连线后 workflow.json 包含正确边
   - 删除连线后 workflow.json 不包含该边
   - 保存后 x/y 字段存在

3. **手动 QA 清单**:
   - [ ] 节点 hover 显示端口
   - [ ] 从输出端口拖拽到输入端口创建连线
   - [ ] 点击连线选中，高亮显示
   - [ ] 按 Delete 删除选中连线
   - [ ] 缩放时节点和连线同步缩放，UI 元素不变
   - [ ] 拖拽空白处平移画布
   - [ ] 刷新后节点位置恢复
   - [ ] 跨工具连线显示为虚线

## Risk Mitigation

| 风险 | 缓解措施 |
|------|----------|
| 重构引入回归 | 每步完成后运行现有测试 |
| 新交互与旧代码冲突 | 使用 feature flag 或独立文件 |
| 性能下降 | 避免频繁 DOM 重建，使用 transform |
| 数据模型不兼容 | x/y 为可选字段，向后兼容 |

## Performance Considerations

- 节点位置变化时使用 `transform` 而非重排
- SVG 连线使用 `requestAnimationFrame` 批量更新
- 避免在 mousemove 中查询 DOM，缓存节点位置
