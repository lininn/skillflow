import { state } from './state.js';
import { escapeHtml, groupBy } from './utils.js';

export function computeInitialLayout(nodes) {
  const layers = groupBy(nodes, (n) => n.layer);
  const layerWidth = 260;
  const nodeHeight = 82;

  for (const [layerNum, layerNodes] of Object.entries(layers)) {
    const x = (Number(layerNum) - 1) * layerWidth + 20;
    layerNodes.forEach((node, index) => {
      if (node.x === undefined || node.y === undefined) {
        node.x = x;
        node.y = index * nodeHeight + 20;
      }
    });
  }
}

function handleEdgeSvgClick(event) {
  const edgePath = event.target.closest('[data-edge-id]');
  if (edgePath && state._handleEdgeClick) {
    state._handleEdgeClick(edgePath.dataset.edgeId);
  }
}

export function renderCanvas() {
  const canvas = state.els.workflowCanvas;
  const workflow = state.workflow;

  if (!workflow) {
    canvas.innerHTML = '<div class="empty-state"><strong>还没有工作流草稿</strong><p>先到"工作流构建"选择资源层级，再进入设计器连接节点。</p><button class="secondary-button" data-empty-jump="workflow" type="button">去创建工作流</button></div>';
    canvas.querySelector('[data-empty-jump]')?.addEventListener('click', () => { if (state._switchTab) state._switchTab('workflow'); });
    return;
  }

  computeInitialLayout(workflow.nodes);

  const zoom = state.zoom;
  const panX = state.panX;
  const panY = state.panY;

  canvas.innerHTML = `
    <svg class="edge-svg" aria-hidden="true">
      <defs>
        <marker id="arrowHead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z"></path>
        </marker>
      </defs>
    </svg>
    <div class="workflow-layers" style="transform-origin: top left;">
      ${workflow.nodes.map((node) => `
        <button class="node ${state.pendingEdgeFrom === node.id || state.selectedNodeId === node.id ? 'selected' : ''}" data-node-id="${escapeHtml(node.id)}" type="button" style="position: absolute; left: ${(node.x || 0) * zoom + panX}px; top: ${(node.y || 0) * zoom + panY}px; transform: scale(${zoom}); transform-origin: top left;">
          <div class="port port-input" data-port="input" data-node-id="${escapeHtml(node.id)}"></div>
          <div class="node-content">
            <strong>${escapeHtml(node.label)}</strong>
            <span>${escapeHtml(node.id)} · ${escapeHtml(node.subcommand || '默认')}</span>
            ${node.prompt ? `<p>${escapeHtml(node.prompt)}</p>` : ''}
          </div>
          <div class="port port-output" data-port="output" data-node-id="${escapeHtml(node.id)}"></div>
          <span class="layer-badge">L${node.layer}</span>
          <small class="node-action">${state.pendingEdgeFrom && state.pendingEdgeFrom !== node.id ? '点击连线' : state.pendingEdgeFrom === node.id ? '起点' : '点击设起点'}</small>
        </button>
      `).join('')}
    </div>
    <ol class="edge-list">
      ${workflow.edges.map((edge) => `<li class="${state.selectedEdgeId === edge.id ? 'selected' : ''}" data-edge-list-id="${escapeHtml(edge.id)}">${escapeHtml(edge.from)} -> ${escapeHtml(edge.to)} · ${escapeHtml(edge.mode)} · ${escapeHtml(edge.prompt || '无连线提示词')}</li>`).join('') || '<li>还没有连线</li>'}
    </ol>
  `;

  const svg = canvas.querySelector('.edge-svg');
  if (svg) {
    svg.addEventListener('click', handleEdgeSvgClick);
  }

  requestAnimationFrame(() => drawEdges(canvas, workflow));
}

export function drawEdges(canvas, workflow) {
  const svg = canvas?.querySelector('.edge-svg');
  if (!svg || !workflow) return;

  const width = Math.max(canvas.scrollWidth, canvas.clientWidth);
  const height = Math.max(canvas.scrollHeight, canvas.clientHeight);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

  const zoom = state.zoom;
  const panX = state.panX;
  const panY = state.panY;

  const edgePaths = workflow.edges.map((edge) => {
    const fromNode = workflow.nodes.find((n) => n.id === edge.from);
    const toNode = workflow.nodes.find((n) => n.id === edge.to);
    if (!fromNode || !toNode) return '';

    const fromPort = canvas.querySelector(`[data-node-id="${cssEscape(fromNode.id)}"][data-port="output"]`);
    const toPort = canvas.querySelector(`[data-node-id="${cssEscape(toNode.id)}"][data-port="input"]`);
    if (!fromPort || !toPort) return '';

    const canvasBox = canvas.getBoundingClientRect();
    const fromBox = fromPort.getBoundingClientRect();
    const toBox = toPort.getBoundingClientRect();
    const x1 = fromBox.left + fromBox.width / 2 - canvasBox.left + canvas.scrollLeft;
    const y1 = fromBox.top + fromBox.height / 2 - canvasBox.top + canvas.scrollTop;
    const x2 = toBox.left + toBox.width / 2 - canvasBox.left + canvas.scrollLeft;
    const y2 = toBox.top + toBox.height / 2 - canvasBox.top + canvas.scrollTop;

    const bend = Math.max(48, (x2 - x1) / 2);
    const isSelected = state.selectedEdgeId === edge.id;
    const classes = `edge-path${isSelected ? ' selected' : ''}${edge.mode === 'manual' ? ' edge-manual' : ''}`;
    return `<path class="${classes}" data-edge-id="${escapeHtml(edge.id)}" d="M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}" marker-end="url(#arrowHead)"></path>`;
  });

  const dragPath = state.dragEdge ? renderDragPath(canvas, state.dragEdge) : '';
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

function renderDragPath(canvas, dragEdge) {
  const fromEl = canvas.querySelector(`[data-node-id="${cssEscape(dragEdge.from)}"]`);
  if (!fromEl) return '';
  const canvasBox = canvas.getBoundingClientRect();
  const fromBox = fromEl.getBoundingClientRect();
  const x1 = fromBox.right - canvasBox.left + canvas.scrollLeft;
  const y1 = fromBox.top + fromBox.height / 2 - canvasBox.top + canvas.scrollTop;
  const x2 = dragEdge.x;
  const y2 = dragEdge.y;
  const bend = Math.max(48, Math.abs(x2 - x1) / 2);
  return `<path class="edge-path edge-path-preview" d="M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}" marker-end="url(#arrowHead)"></path>`;
}

export function syncConnectionState(connectionState, workflow, pendingEdgeFrom) {
  if (!connectionState) return;
  if (!workflow) { connectionState.textContent = '未创建工作流'; return; }
  if (!pendingEdgeFrom) { connectionState.textContent = '未选择起点'; return; }
  const node = workflow.nodes.find((candidate) => candidate.id === pendingEdgeFrom);
  connectionState.textContent = node ? `起点：${node.label}` : '未选择起点';
}

export function syncSelectedNode(selectedNodeState, workflow, selectedNodeId, registry) {
  if (!selectedNodeState) return;
  const node = workflow?.nodes.find((candidate) => candidate.id === selectedNodeId);
  if (!node) { selectedNodeState.textContent = '未选择节点'; return; }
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

function cssEscape(value) {
  return CSS.escape(value);
}
