import { cssEscape } from './utils.js';

export function syncConnectionState(connectionState, workflow, pendingEdgeFrom) {
  if (!connectionState) return;
  if (!workflow) {
    connectionState.textContent = '未创建工作流';
    return;
  }
  if (!pendingEdgeFrom) {
    connectionState.textContent = '未选择起点';
    return;
  }
  const node = workflow.nodes.find((candidate) => candidate.id === pendingEdgeFrom);
  connectionState.textContent = node ? `起点：${node.label}` : '未选择起点';
}

export function syncSelectedNode(selectedNodeState, workflow, selectedNodeId, registry) {
  if (!selectedNodeState) return;
  const node = workflow?.nodes.find((candidate) => candidate.id === selectedNodeId);
  if (!node) {
    selectedNodeState.textContent = '未选择节点';
    return;
  }
  const resource = registry.skills.find((skill) => skill.id === node.skillRef);
  selectedNodeState.textContent = `${node.label} · 第 ${node.layer} 层 · ${resource?.tool || ''}/${resource?.scope || ''}`;
  const promptTarget = document.querySelector('#nodePromptTarget');
  if (promptTarget) promptTarget.value = node.id;
  const nodePrompt = document.querySelector('#nodePrompt');
  if (nodePrompt) nodePrompt.value = node.prompt || '';
}

export function syncInspectorVisibility(designerGrid, toggleInspector, inspectorCollapsed) {
  if (!designerGrid) return;
  designerGrid.classList.toggle('inspector-collapsed', inspectorCollapsed);
  if (toggleInspector) toggleInspector.textContent = inspectorCollapsed ? '显示右侧' : '隐藏右侧';
}

export function drawEdges(workflowCanvas, workflow, dragEdge) {
  const svg = workflowCanvas.querySelector('.edge-svg');
  if (!svg || !workflow) return;
  const width = Math.max(workflowCanvas.scrollWidth, workflowCanvas.clientWidth);
  const height = Math.max(workflowCanvas.scrollHeight, workflowCanvas.clientHeight);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const canvasBox = workflowCanvas.getBoundingClientRect();
  const edgePaths = workflow.edges.map((edge) => {
    const fromEl = workflowCanvas.querySelector(`[data-node-id="${cssEscape(edge.from)}"]`);
    const toEl = workflowCanvas.querySelector(`[data-node-id="${cssEscape(edge.to)}"]`);
    if (!fromEl || !toEl) return '';
    const fromBox = fromEl.getBoundingClientRect();
    const toBox = toEl.getBoundingClientRect();
    const x1 = fromBox.right - canvasBox.left + workflowCanvas.scrollLeft;
    const y1 = fromBox.top + fromBox.height / 2 - canvasBox.top + workflowCanvas.scrollTop;
    const x2 = toBox.left - canvasBox.left + workflowCanvas.scrollLeft;
    const y2 = toBox.top + toBox.height / 2 - canvasBox.top + workflowCanvas.scrollTop;
    const bend = Math.max(48, (x2 - x1) / 2);
    return `<path class="edge-path" d="M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}" marker-end="url(#arrowHead)"></path>`;
  });
  const dragPath = dragEdge ? renderDragPath(workflowCanvas, dragEdge) : '';
  svg.innerHTML = `
    <defs>
      <marker id="arrowHead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z"></path>
      </marker>
    </defs>
    ${edgePaths.join('')}
    ${dragPath}
  `;
}

export function renderDragPath(workflowCanvas, dragEdge) {
  const fromEl = workflowCanvas.querySelector(`[data-node-id="${cssEscape(dragEdge.from)}"]`);
  if (!fromEl) return '';
  const canvasBox = workflowCanvas.getBoundingClientRect();
  const fromBox = fromEl.getBoundingClientRect();
  const x1 = fromBox.right - canvasBox.left + workflowCanvas.scrollLeft;
  const y1 = fromBox.top + fromBox.height / 2 - canvasBox.top + workflowCanvas.scrollTop;
  const x2 = dragEdge.x;
  const y2 = dragEdge.y;
  const bend = Math.max(48, Math.abs(x2 - x1) / 2);
  return `<path class="edge-path edge-path-preview" d="M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}" marker-end="url(#arrowHead)"></path>`;
}
