import { state } from './state.js';
import { api } from './api.js';
import { isResourceCompatible as isResourceCompatibleWithTarget, shouldForceManualEdge as shouldForceManualEdgeForRegistry, resolveWorkflowScope as resolveWorkflowScopeForRegistry } from './workflow.js';

export function init({ setStatus, renderDesigner, renderDashboard, saveWorkflow }) {
  const canvas = state.els.workflowCanvas;
  if (!canvas) return;

  canvas.addEventListener('pointerdown', handlePointerDown);
  window.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('pointerup', handlePointerUp);
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', endSpacePan);
  canvas.addEventListener('wheel', handleWheel, { passive: false });
}

let pointerDownPos = null;
const CLICK_THRESHOLD = 4;

function handlePointerDown(event) {
  if (state.isSpacePanning) {
    event.preventDefault();
    state.panDrag = {
      x: event.clientX,
      y: event.clientY,
      panX: state.panX,
      panY: state.panY,
    };
    state.els.workflowCanvas.classList.add('panning');
    return;
  }

  const port = event.target.closest('.port');
  const nodeEl = event.target.closest('.node[data-node-id]');
  if (!nodeEl || !state.els.workflowCanvas.contains(nodeEl)) return;

  pointerDownPos = { x: event.clientX, y: event.clientY };

  if (port && port.dataset.port === 'output') {
    startEdgeDrag(event, nodeEl.dataset.nodeId);
  }
}

function handlePointerMove(event) {
  if (state.panDrag) {
    event.preventDefault();
    state.panX = state.panDrag.panX + event.clientX - state.panDrag.x;
    state.panY = state.panDrag.panY + event.clientY - state.panDrag.y;
    if (state._renderDesigner) state._renderDesigner();
    return;
  }

  if (state.dragEdge) {
    event.preventDefault();
    state.dragEdge.wasDragging = true;
    updateDragPoint(event);
    if (state._drawEdges) state._drawEdges();
  }
}

function handlePointerUp(event) {
  if (state.panDrag) {
    event.preventDefault();
    state.panDrag = null;
    state.els.workflowCanvas.classList.toggle('panning', state.isSpacePanning);
    pointerDownPos = null;
    return;
  }

  if (state.dragEdge) {
    finishEdgeDrag(event);
    pointerDownPos = null;
    return;
  }

  if (pointerDownPos) {
    const dx = event.clientX - pointerDownPos.x;
    const dy = event.clientY - pointerDownPos.y;
    if (dx * dx + dy * dy < CLICK_THRESHOLD * CLICK_THRESHOLD) {
      const port = event.target.closest('.port');
      const nodeEl = event.target.closest('.node[data-node-id]');
      if (nodeEl && state.els.workflowCanvas.contains(nodeEl)) {
        handleNodeClick(nodeEl.dataset.nodeId, port?.dataset.port);
      }
    }
  }
  pointerDownPos = null;
}

function handleKeyDown(event) {
  if (event.code === 'Space' && !isEditableTarget(event.target)) {
    event.preventDefault();
    state.isSpacePanning = true;
    state.els.workflowCanvas.classList.add('space-panning');
    return;
  }

  if (event.key === 'Delete' || event.key === 'Backspace') {
    if (isEditableTarget(event.target)) return;
    handleDeleteKey();
  }
}

function handleKeyUp(event) {
  if (event.code === 'Space') {
    event.preventDefault();
    endSpacePan();
  }
}

function endSpacePan() {
  state.isSpacePanning = false;
  state.panDrag = null;
  state.els.workflowCanvas.classList.remove('space-panning', 'panning');
}

function isEditableTarget(target) {
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName) || target?.isContentEditable;
}

function handleWheel(event) {
  if (!state.els.workflowCanvas.contains(event.target) && event.target !== state.els.workflowCanvas) return;
  event.preventDefault();
  const oldZoom = state.zoom;
  const delta = event.deltaY > 0 ? -0.1 : 0.1;
  const newZoom = Math.max(0.5, Math.min(2.0, oldZoom + delta));

  const canvasRect = state.els.workflowCanvas.getBoundingClientRect();
  const mouseX = event.clientX - canvasRect.left;
  const mouseY = event.clientY - canvasRect.top;

  state.panX = mouseX - (mouseX - state.panX) * (newZoom / oldZoom);
  state.panY = mouseY - (mouseY - state.panY) * (newZoom / oldZoom);
  state.zoom = newZoom;

  if (state._renderDesigner) state._renderDesigner();
  if (state._syncZoom) state._syncZoom();
}

function startEdgeDrag(event, fromId) {
  event.preventDefault();
  state.selectedNodeId = fromId;
  state.pendingEdgeFrom = fromId;
  state.dragEdge = { from: fromId, x: 0, y: 0, wasDragging: false };
  const nodeEl = state.els.workflowCanvas.querySelector(`[data-node-id="${fromId}"]`);
  if (nodeEl) nodeEl.classList.add('selected');
  if (state._syncConnectionState) state._syncConnectionState();
  updateDragPoint(event);
  if (state._drawEdges) state._drawEdges();
  if (state._setStatus) state._setStatus('拖出连线，松到后续层节点上完成连接');
}

function updateDragPoint(event) {
  if (!state.dragEdge) return;
  const canvasBox = state.els.workflowCanvas.getBoundingClientRect();
  state.dragEdge.x = event.clientX - canvasBox.left + state.els.workflowCanvas.scrollLeft;
  state.dragEdge.y = event.clientY - canvasBox.top + state.els.workflowCanvas.scrollTop;
}

function getTargetAtPoint(clientX, clientY) {
  const canvas = state.els.workflowCanvas;
  if (!canvas) return null;

  const ports = canvas.querySelectorAll('.port');
  for (const port of ports) {
    const rect = port.getBoundingClientRect();
    if (clientX >= rect.left - 4 && clientX <= rect.right + 4 &&
        clientY >= rect.top - 4 && clientY <= rect.bottom + 4) {
      return port.dataset.nodeId;
    }
  }

  const nodes = canvas.querySelectorAll('.node[data-node-id]');
  for (const node of nodes) {
    const rect = node.getBoundingClientRect();
    if (clientX >= rect.left && clientX <= rect.right &&
        clientY >= rect.top && clientY <= rect.bottom) {
      return node.dataset.nodeId;
    }
  }

  return null;
}

function finishEdgeDrag(event) {
  if (!state.dragEdge) return;
  event.preventDefault();
  const fromId = state.dragEdge.from;
  const wasDragging = state.dragEdge.wasDragging;
  state.dragEdge = null;

  const toId = getTargetAtPoint(event.clientX, event.clientY);

  if (toId && toId !== fromId) {
    connectNodes(fromId, toId);
    return;
  }

  state.pendingEdgeFrom = fromId;
  if (state._renderDesigner) state._renderDesigner();
  if (state._setStatus) state._setStatus(wasDragging ? '没有落到目标节点。起点已保留，可以继续点击或重新拖拽目标节点。' : '已选择起点。拖到后续层节点，或点击后续层节点完成连线。');
}

function handleNodeClick(nodeId, port) {
  if (!state.workflow) { if (state._setStatus) state._setStatus('请先创建工作流'); return; }
  const node = state.workflow.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) return;

  if (port === 'input' && state.pendingEdgeFrom && state.pendingEdgeFrom !== nodeId) {
    connectNodes(state.pendingEdgeFrom, nodeId);
    return;
  }

  state.selectedNodeId = nodeId;
  state.selectedEdgeId = null;
  state.inspectorCollapsed = false;
  if (port === 'output') {
    state.pendingEdgeFrom = nodeId;
  } else {
    state.pendingEdgeFrom = null;
  }
  if (state._syncSelectedNode) state._syncSelectedNode();
  if (state._syncConnectionState) state._syncConnectionState();
  if (state._syncInspectorVisibility) state._syncInspectorVisibility();
  if (state._renderDesigner) state._renderDesigner();
  if (state._setStatus) {
    state._setStatus(port === 'output'
      ? `已选连线起点：${node.label}。拖到或点击后续节点的输入点完成连线。`
      : `已选择节点：${node.label}`);
  }
}

export function handleEdgeClick(edgeId) {
  if (!state.workflow) return;
  const edge = state.workflow.edges.find((candidate) => candidate.id === edgeId);
  if (!edge) return;

  state.selectedEdgeId = edgeId;
  state.selectedNodeId = null;
  if (state._renderDesigner) state._renderDesigner();
  if (state._setStatus) state._setStatus(`已选择连线：${edge.from} -> ${edge.to}`);
}

function handleDeleteKey() {
  if (!state.workflow) return;

  if (state.selectedEdgeId) {
    const index = state.workflow.edges.findIndex((e) => e.id === state.selectedEdgeId);
    if (index >= 0) {
      state.workflow.edges.splice(index, 1);
      state.selectedEdgeId = null;
      if (state._renderDesigner) state._renderDesigner();
      if (state._renderDashboard) state._renderDashboard();
      if (state._setStatus) state._setStatus('连线已删除，正在保存...');
      if (state._saveWorkflow) state._saveWorkflow({ quiet: true });
    }
    return;
  }

  if (state.selectedNodeId) {
    const nodeId = state.selectedNodeId;
    state.workflow.edges = state.workflow.edges.filter((e) => e.from !== nodeId && e.to !== nodeId);
    state.workflow.nodes = state.workflow.nodes.filter((n) => n.id !== nodeId);
    state.selectedNodeId = null;
    if (state._renderDesigner) state._renderDesigner();
    if (state._renderDashboard) state._renderDashboard();
    if (state._setStatus) state._setStatus('节点已删除，正在保存...');
    if (state._saveWorkflow) state._saveWorkflow({ quiet: true });
  }
}

function connectNodes(fromId, toId) {
  if (!state.workflow) return;
  const from = state.workflow.nodes.find((candidate) => candidate.id === fromId);
  const to = state.workflow.nodes.find((candidate) => candidate.id === toId);
  if (!from) {
    state.pendingEdgeFrom = toId;
    if (state._renderDesigner) state._renderDesigner();
    if (state._setStatus) state._setStatus(`起点丢失，已改选：${to?.label || toId}`);
    return;
  }
  if (!to) return;

  if (to.layer <= from.layer) {
    if (state._setStatus) state._setStatus(`不能连接：${from.label}（第 ${from.layer} 层） -> ${to.label}（第 ${to.layer} 层）。只能连接到后续层。`);
    if (state._syncConnectionState) state._syncConnectionState();
    return;
  }

  const edgeId = `${from.id}-to-${to.id}`;
  if (state.workflow.edges.some((edge) => edge.from === from.id && edge.to === to.id)) {
    state.pendingEdgeFrom = null;
    if (state._renderDesigner) state._renderDesigner();
    if (state._setStatus) state._setStatus(`这条连线已经存在：${from.label} -> ${to.label}`);
    return;
  }

  const forcedManual = shouldForceManualEdge(from, to);
  const edgeMode = document.querySelector('#edgeMode');
  if (forcedManual && edgeMode.value !== 'manual') {
    edgeMode.value = 'manual';
    if (state._setStatus) state._setStatus('跨工具节点只能手动交接。已将连线模式改为 manual。');
  }

  const edge = {
    id: edgeId,
    from: from.id,
    to: to.id,
    mode: forcedManual ? 'manual' : edgeMode.value,
    prompt: document.querySelector('#edgePrompt').value,
  };
  state.workflow.edges.push(edge);
  if (state._renderDashboard) state._renderDashboard();
  state.pendingEdgeFrom = null;
  document.querySelector('#edgePrompt').value = '';
  if (state._renderDesigner) state._renderDesigner();
  if (state._setStatus) state._setStatus(`${from.label} 已连接到 ${to.label}，正在保存...`);
  if (state._saveWorkflow) state._saveWorkflow({ quiet: true });
}

function shouldForceManualEdge(from, to) {
  return shouldForceManualEdgeForRegistry(from, to, state.registry, selectedTargetTool());
}

function selectedTargetTool() {
  return document.querySelector('#targetTool')?.value || 'codex';
}

export function isResourceCompatible(skill, targetTool) {
  return isResourceCompatibleWithTarget(skill, targetTool || selectedTargetTool());
}

export function setZoom(value) {
  state.zoom = Math.max(0.5, Math.min(2.0, Number(value.toFixed(2))));
  if (state._renderDesigner) state._renderDesigner();
  if (state._syncZoom) state._syncZoom();
}
