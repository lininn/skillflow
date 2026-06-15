import { escapeHtml, groupBy } from './utils.js';

export function renderDashboardMetrics(els, state) {
  const skills = state.registry.skills || [];
  const globalCount = skills.filter((skill) => skill.scope === 'global').length;
  const projectCount = skills.filter((skill) => skill.scope === 'project').length;
  if (els.metricTotalResources) els.metricTotalResources.textContent = String(skills.length);
  if (els.metricGlobalResources) els.metricGlobalResources.textContent = String(globalCount);
  if (els.metricProjectResources) els.metricProjectResources.textContent = String(projectCount);

  if (!state.workflow) {
    if (els.metricWorkflowDraft) els.metricWorkflowDraft.textContent = '无';
    if (els.metricWorkflowDetail) els.metricWorkflowDetail.textContent = '还没有创建工作流';
    return;
  }

  if (els.metricWorkflowDraft) els.metricWorkflowDraft.textContent = state.workflow.displayName || state.workflow.name;
  if (els.metricWorkflowDetail) {
    els.metricWorkflowDetail.textContent = `${state.workflow.nodes.length} 个节点 · ${state.workflow.edges.length} 条连线`;
  }
}

export function renderLayerBuilderContent(container, state, skills, filterSummary, isResourceCompatible, onLayerJump, onSkillToggle) {
  const activeLayer = state.layers[state.activeLayerIndex] ?? [];
  const selectedCount = activeLayer.length;
  const completedLayers = state.layers
    .map((layer, index) => ({ layer, index }))
    .filter((item) => item.index !== state.activeLayerIndex && item.layer.length > 0);

  container.innerHTML = `
    <div class="layer-select-panel">
      <div class="layer-select-head">
        <div class="layer-title-group">
          <div class="layer-progress">
            ${completedLayers.map(({ layer, index }) => `
              <button class="layer-pill" data-layer-jump="${index}" type="button">第 ${index + 1} 层 · ${layer.length}</button>
            `).join('')}
            <span class="layer-pill active">第 ${state.activeLayerIndex + 1} 层 · ${selectedCount}</span>
          </div>
          <div>
            <strong>选择第 ${state.activeLayerIndex + 1} 层资源</strong>
            <span>选完后点“下一步”继续配置下一层。</span>
          </div>
        </div>
        <div class="layer-head-actions">
          <span>${skills.length} 个可选</span>
          <button id="addLayer" class="secondary-button" type="button">下一步</button>
          <button id="createWorkflow" class="primary-button" type="button">进入设计器</button>
        </div>
      </div>
      <div class="resource-grid">
        ${skills.map((skill) => `
          <label class="resource-card ${activeLayer.includes(skill.id) ? 'selected' : ''}">
            <input type="checkbox" data-layer="${state.activeLayerIndex}" data-skill-id="${escapeHtml(skill.id)}" ${activeLayer.includes(skill.id) ? 'checked' : ''}>
            <span class="resource-card-title">${escapeHtml(skill.alias || skill.name)}</span>
            <span class="resource-card-meta">${escapeHtml(skill.tool)} · ${escapeHtml(skill.scope)} · ${escapeHtml(skill.kind || 'skill')}</span>
            ${!isResourceCompatible(skill) ? '<span class="badge incompatible-badge">需要手动交接</span>' : ''}
          </label>
        `).join('') || `<div class="empty resource-empty"><strong>没有匹配资源</strong><br><span>${escapeHtml(filterSummary)}。调整筛选或先扫描导入。</span></div>`}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-layer-jump]').forEach((button) => {
    button.addEventListener('click', () => onLayerJump(Number(button.dataset.layerJump)));
  });

  container.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
    checkbox.addEventListener('change', () => onSkillToggle(Number(checkbox.dataset.layer), checkbox.dataset.skillId, checkbox.checked));
  });
}

export function renderDesignerContent(workflowCanvas, state, onEmptyJump) {
  const workflow = state.workflow;
  if (!workflow) {
    workflowCanvas.innerHTML = '<div class="empty-state"><strong>还没有工作流草稿</strong><p>先到“工作流构建”选择资源层级，再进入设计器连接节点。</p><button class="secondary-button" data-empty-jump="workflow" type="button">去创建工作流</button></div>';
    workflowCanvas.querySelector('[data-empty-jump]')?.addEventListener('click', () => onEmptyJump('workflow'));
    return;
  }

  const layers = groupBy(workflow.nodes, (node) => node.layer);
  workflowCanvas.innerHTML = `
    <svg class="edge-svg" aria-hidden="true">
      <defs>
        <marker id="arrowHead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z"></path>
        </marker>
      </defs>
    </svg>
    <div class="workflow-layers" style="transform: scale(${state.zoom});">
      ${Object.keys(layers).sort((a, b) => Number(a) - Number(b)).map((layer) => `
        <div class="workflow-layer">
          <h4>第 ${layer} 层</h4>
          ${layers[layer].map((node) => `
            <button class="node ${state.pendingEdgeFrom === node.id || state.selectedNodeId === node.id ? 'selected' : ''}" data-node-id="${escapeHtml(node.id)}" type="button">
              <strong>${escapeHtml(node.label)}</strong>
              <span>${escapeHtml(node.id)} · ${escapeHtml(node.subcommand || '默认')}</span>
              ${node.prompt ? `<p>${escapeHtml(node.prompt)}</p>` : ''}
              <small class="node-action">${state.pendingEdgeFrom && state.pendingEdgeFrom !== node.id ? '连接到这里' : state.pendingEdgeFrom === node.id ? '已选为起点' : '设为起点'}</small>
            </button>
          `).join('')}
        </div>
      `).join('')}
    </div>
    <ol class="edge-list">
      ${workflow.edges.map((edge) => `<li>${escapeHtml(edge.from)} -> ${escapeHtml(edge.to)} · ${escapeHtml(edge.mode)} · ${escapeHtml(edge.prompt || '无连线提示词')}</li>`).join('') || '<li>还没有连线</li>'}
    </ol>
  `;
}

export function renderNodeOptions(nodes) {
  return nodes.map((node) => `<option value="${escapeHtml(node.id)}">${escapeHtml(node.label)} (${escapeHtml(node.id)})</option>`).join('');
}
