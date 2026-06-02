const state = {
  registry: { skills: [] },
  layers: [[]],
  activeLayerIndex: 0,
  workflowResourceKind: 'all',
  workflow: null,
  pendingEdgeFrom: null,
  dragEdge: null,
  selectedNodeId: null,
  inspectorCollapsed: false,
  zoom: 1,
};

const els = {
  statusText: document.querySelector('#statusText'),
  pageTitle: document.querySelector('#pageTitle'),
  skillsTable: document.querySelector('#skillsTable'),
  layerBuilder: document.querySelector('#layerBuilder'),
  designerGrid: document.querySelector('#designerGrid'),
  workflowCanvas: document.querySelector('#workflowCanvas'),
  connectionState: document.querySelector('#connectionState'),
  selectedNodeState: document.querySelector('#selectedNodeState'),
  zoomValue: document.querySelector('#zoomValue'),
  toggleInspector: document.querySelector('#toggleInspector'),
  metricTotalResources: document.querySelector('#metricTotalResources'),
  metricGlobalResources: document.querySelector('#metricGlobalResources'),
  metricProjectResources: document.querySelector('#metricProjectResources'),
  metricWorkflowDraft: document.querySelector('#metricWorkflowDraft'),
  metricWorkflowDetail: document.querySelector('#metricWorkflowDetail'),
};

document.querySelectorAll('.nav-tab').forEach((button) => {
  button.addEventListener('click', () => switchTab(button.dataset.tab));
});
document.querySelectorAll('[data-jump-tab]').forEach((button) => {
  button.addEventListener('click', () => switchTab(button.dataset.jumpTab));
});
document.querySelectorAll('[data-scan-proxy]').forEach((button) => {
  button.addEventListener('click', scanSkills);
});

document.querySelector('#scanSkills').addEventListener('click', scanSkills);
document.querySelector('#importManual').addEventListener('click', openFolderPicker);
document.querySelector('#importTextPath').addEventListener('click', importTextPath);
document.querySelector('#folderPicker').addEventListener('change', importPickedFolder);
document.querySelector('#saveRegistry').addEventListener('click', saveRegistry);
document.querySelector('#toolFilter').addEventListener('change', renderSkills);
document.querySelector('#scopeFilter').addEventListener('change', renderSkills);
document.querySelector('#addLayer').addEventListener('click', addLayer);
document.querySelector('#createWorkflow').addEventListener('click', createWorkflow);
document.querySelector('#workflowResourceSearch').addEventListener('input', renderLayerBuilder);
document.querySelector('#workflowToolFilter').addEventListener('change', renderLayerBuilder);
document.querySelector('#workflowScopeFilter').addEventListener('change', renderLayerBuilder);
document.querySelector('#showIncompatibleResources').addEventListener('change', renderLayerBuilder);
document.querySelectorAll('.resource-tab').forEach((button) => {
  button.addEventListener('click', () => {
    state.workflowResourceKind = button.dataset.kind;
    document.querySelectorAll('.resource-tab').forEach((tab) => tab.classList.toggle('active', tab === button));
    renderLayerBuilder();
  });
});
document.querySelector('#saveNodePrompt').addEventListener('click', saveNodePrompt);
document.querySelector('#validateWorkflow').addEventListener('click', validateWorkflow);
document.querySelector('#saveWorkflow').addEventListener('click', saveWorkflow);
document.querySelector('#generateWorkflow').addEventListener('click', generateWorkflow);
document.querySelector('#zoomIn').addEventListener('click', () => setZoom(state.zoom + 0.1));
document.querySelector('#zoomOut').addEventListener('click', () => setZoom(state.zoom - 0.1));
document.querySelector('#zoomReset').addEventListener('click', () => setZoom(1));
document.querySelector('#toggleInspector').addEventListener('click', toggleInspector);
document.querySelector('#hideInspector').addEventListener('click', toggleInspector);
els.workflowCanvas.addEventListener('click', handleCanvasClick);
els.workflowCanvas.addEventListener('pointerdown', startEdgeDrag);
window.addEventListener('pointermove', updateEdgeDrag);
window.addEventListener('pointerup', finishEdgeDrag);
els.workflowCanvas.addEventListener('scroll', () => requestAnimationFrame(drawEdges));
window.addEventListener('resize', () => requestAnimationFrame(drawEdges));

loadRegistry();
renderLayerBuilder();
renderDesigner();

function switchTab(tab) {
  const titles = {
    workspace: '工作台',
    resources: '资源库',
    workflow: '工作流构建',
    designer: '设计器',
  };
  document.querySelectorAll('.nav-tab').forEach((button) => button.classList.toggle('active', button.dataset.tab === tab));
  document.querySelectorAll('.panel').forEach((panel) => panel.classList.remove('active'));
  document.querySelector(`#${tab}Panel`).classList.add('active');
  els.pageTitle.textContent = titles[tab] || 'Skillflow';
  if (tab === 'designer') requestAnimationFrame(drawEdges);
}

async function loadRegistry() {
  const result = await api('/api/registry');
  state.registry = result.registry ?? { skills: [] };
  renderSkills();
  renderLayerBuilder();
  renderDashboard();
}

function renderDashboard() {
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

async function scanSkills() {
  setStatus('正在扫描已知目录...');
  const result = await api('/api/skills/scan', { method: 'POST', body: {} });
  mergeSkills(result.skills ?? []);
  await saveRegistry();
  renderSkills();
  renderLayerBuilder();
  renderDashboard();
  setStatus(`扫描完成：${result.skills?.length ?? 0} 个资源，global 已保存到全局，project 已保存到当前项目`);
}

function openFolderPicker() {
  document.querySelector('#folderPicker').click();
}

async function importTextPath() {
  const sourcePath = document.querySelector('#manualPath').value.trim();
  if (!sourcePath) return setStatus('请输入真实路径，或直接点击“选择文件夹导入”');
  const result = await api('/api/skills/import', { method: 'POST', body: { sourcePath } });
  mergeSkills(result.skills ?? []);
  await saveRegistry();
  renderSkills();
  renderLayerBuilder();
  renderDashboard();
  setStatus(`按真实路径导入完成：${result.skills?.length ?? 0} 个资源`);
}

async function importPickedFolder(event) {
  const files = [...event.target.files];
  const skillFiles = files.filter((file) => file.name === 'SKILL.md');

  if (!skillFiles.length) {
    setStatus('选择的文件夹里没有找到 SKILL.md；如果要扫描真实路径，请展开高级输入路径');
    return;
  }

  const skills = [];
  for (const file of skillFiles) {
    const relativePath = file.webkitRelativePath || file.name;
    const parts = relativePath.split('/').filter(Boolean);
    const skillName = parts.length >= 2 ? parts[parts.length - 2] : file.name.replace(/\.md$/, '');
    const content = await file.text();
    const frontmatter = parseFrontmatter(content);
    const name = frontmatter.name || skillName;
    const skillRoot = parts.length >= 2 ? parts.slice(0, -1).join('/') : skillName;
    const subcommands = files
      .filter((candidate) => {
        const candidatePath = candidate.webkitRelativePath || candidate.name;
        return candidatePath.startsWith(`${skillRoot}/`) && candidate.name.endsWith('.md') && candidate.name !== 'SKILL.md';
      })
      .map((candidate) => candidate.name.replace(/\.md$/, ''))
      .sort()
      .map((subcommand) => ({ name: subcommand, displayName: toDisplayName(subcommand), prompt: '' }));

    skills.push({
      id: `manual-project-${name}`.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase(),
      name,
      displayName: name,
      alias: name,
      tool: 'manual',
      scope: 'project',
      sourcePath: skillRoot,
      kind: 'skill',
      mainSkill: name,
      subcommands,
      aliasOf: null,
      aliasOnly: false,
      promptOverrides: {},
    });
  }

  mergeSkills(skills);
  await saveRegistry();
  renderSkills();
  renderLayerBuilder();
  renderDashboard();
  const folderName = getPickedFolderName(skillFiles[0]);
  setStatus(`文件夹导入完成：${folderName}，${skills.length} 个 skill`);
  event.target.value = '';
}

async function saveRegistry() {
  const result = await api('/api/registry', { method: 'POST', body: state.registry });
  state.registry = result.registry;
  renderDashboard();
  setStatus('Registry 已保存');
}

function mergeSkills(skills) {
  const byId = new Map(state.registry.skills.map((skill) => [skill.id, skill]));
  skills.forEach((skill) => byId.set(skill.id, skill));
  state.registry.skills = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function renderSkills() {
  const toolFilter = document.querySelector('#toolFilter').value;
  const scopeFilter = document.querySelector('#scopeFilter').value;
  const visibleSkills = state.registry.skills.filter((skill) => {
    const toolMatch = toolFilter === 'all' || skill.tool === toolFilter;
    const scopeMatch = scopeFilter === 'all' || skill.scope === scopeFilter;
    return toolMatch && scopeMatch;
  });

  if (!visibleSkills.length) {
    els.skillsTable.innerHTML = '<tr><td colspan="6" class="empty"><strong>还没有导入资源</strong><br><span>先从工作台扫描已知目录，或选择文件夹导入。</span></td></tr>';
    return;
  }

  els.skillsTable.innerHTML = visibleSkills.map((skill) => `
    <tr>
      <td><strong>${escapeHtml(skill.displayName || skill.name)}</strong><br><span>${escapeHtml(skill.name)}</span></td>
      <td><span class="badge">${escapeHtml(skill.tool)}</span> <span class="badge muted-badge">${escapeHtml(skill.scope)}</span></td>
      <td><input data-skill="${escapeHtml(skill.id)}" data-field="alias" value="${escapeHtml(skill.alias || '')}"></td>
      <td>${escapeHtml((skill.subcommands || []).map((item) => item.name).join(', ') || '默认')}</td>
      <td>${skill.aliasOnly ? `<span class="badge warn-badge">alias-only</span> ${escapeHtml(skill.aliasOf || '')}` : '<span class="badge success-badge">主 skill</span>'}</td>
      <td title="${escapeHtml(skill.sourcePath)}">${escapeHtml(shortPath(skill.sourcePath))}</td>
    </tr>
  `).join('');

  els.skillsTable.querySelectorAll('input[data-skill]').forEach((input) => {
    input.addEventListener('change', () => {
      const skill = state.registry.skills.find((candidate) => candidate.id === input.dataset.skill);
      if (skill) skill[input.dataset.field] = input.value;
    });
  });
}

function addLayer() {
  if (!state.layers[state.activeLayerIndex]?.length) {
    setStatus(`第 ${state.activeLayerIndex + 1} 层还没有选择节点`);
    return;
  }
  state.activeLayerIndex += 1;
  if (!state.layers[state.activeLayerIndex]) state.layers.push([]);
  renderLayerBuilder();
  setStatus(`正在配置第 ${state.activeLayerIndex + 1} 层`);
}

function renderLayerBuilder() {
  const activeLayer = state.layers[state.activeLayerIndex] ?? [];
  const skills = getWorkflowResourceOptions();
  const selectedCount = activeLayer.length;
  const completedLayers = state.layers
    .map((layer, index) => ({ layer, index }))
    .filter((item) => item.index !== state.activeLayerIndex && item.layer.length > 0);

  els.layerBuilder.innerHTML = `
    <div class="layer-progress">
      ${completedLayers.map(({ layer, index }) => `
        <button class="layer-pill" data-layer-jump="${index}" type="button">第 ${index + 1} 层 · ${layer.length} 个节点</button>
      `).join('')}
      <span class="layer-pill active">第 ${state.activeLayerIndex + 1} 层 · ${selectedCount} 个节点</span>
    </div>
    <div class="layer-select-panel">
      <div class="layer-select-head">
        <div>
          <strong>第 ${state.activeLayerIndex + 1} 层</strong>
          <span>选择这一层要执行的资源</span>
        </div>
        <span>${skills.length} 个可选</span>
      </div>
      <div class="resource-grid">
        ${skills.map((skill) => `
          <label class="resource-card ${activeLayer.includes(skill.id) ? 'selected' : ''}">
            <input type="checkbox" data-layer="${state.activeLayerIndex}" data-skill-id="${escapeHtml(skill.id)}" ${activeLayer.includes(skill.id) ? 'checked' : ''}>
            <span class="resource-card-title">${escapeHtml(skill.alias || skill.name)}</span>
            <span class="resource-card-meta">${escapeHtml(skill.tool)} · ${escapeHtml(skill.scope)} · ${escapeHtml(skill.kind || 'skill')}</span>
            ${!isResourceCompatible(skill) ? '<span class="badge incompatible-badge">需要手动交接</span>' : ''}
          </label>
        `).join('') || '<div class="empty resource-empty">没有匹配资源。调整筛选或先扫描导入。</div>'}
      </div>
    </div>
  `;

  els.layerBuilder.querySelectorAll('[data-layer-jump]').forEach((button) => {
    button.addEventListener('click', () => {
      state.activeLayerIndex = Number(button.dataset.layerJump);
      renderLayerBuilder();
    });
  });

  els.layerBuilder.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
    checkbox.addEventListener('change', () => {
      const layer = state.layers[Number(checkbox.dataset.layer)];
      if (checkbox.checked) {
        if (!layer.includes(checkbox.dataset.skillId)) layer.push(checkbox.dataset.skillId);
      } else {
        const idx = layer.indexOf(checkbox.dataset.skillId);
        if (idx >= 0) layer.splice(idx, 1);
      }
      renderLayerBuilder();
    });
  });
}

function getWorkflowResourceOptions() {
  const search = document.querySelector('#workflowResourceSearch').value.trim().toLowerCase();
  const tool = document.querySelector('#workflowToolFilter').value;
  const scope = document.querySelector('#workflowScopeFilter').value;
  const showIncompatible = document.querySelector('#showIncompatibleResources')?.checked ?? false;
  const kind = state.workflowResourceKind;
  const selectedElsewhere = new Set(
    state.layers.flatMap((layer, index) => (index === state.activeLayerIndex ? [] : layer)),
  );

  return state.registry.skills
    .filter((skill) => !skill.aliasOnly)
    .filter((skill) => !selectedElsewhere.has(skill.id))
    .filter((skill) => tool === 'all' || skill.tool === tool)
    .filter((skill) => scope === 'all' || skill.scope === scope)
    .filter((skill) => kind === 'all' || (skill.kind || 'skill') === kind)
    .filter((skill) => showIncompatible || isResourceCompatible(skill))
    .filter((skill) => {
      if (!search) return true;
      return [skill.name, skill.displayName, skill.alias, skill.commandName, skill.sourcePath]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search));
    });
}

function createWorkflow() {
  const name = document.querySelector('#workflowName').value.trim();
  const displayName = document.querySelector('#workflowDisplayName').value.trim();
  const scope = document.querySelector('#workflowScope').value;
  const targetTool = document.querySelector('#targetTool').value;
  const nodes = [];

  state.layers.forEach((layer, layerIndex) => {
    layer.forEach((skillId, nodeIndex) => {
      const skill = state.registry.skills.find((candidate) => candidate.id === skillId);
      if (!skill) return;
      nodes.push({
        id: `${skill.alias || skill.name}-${layerIndex + 1}-${nodeIndex + 1}`.replace(/[^a-zA-Z0-9_-]+/g, '-'),
        layer: layerIndex + 1,
        label: skill.displayName || skill.name,
        skillRef: skill.id,
        subcommand: skill.subcommands?.[0]?.name,
        entryAlias: layerIndex === 0 ? skill.alias || `a${nodeIndex + 1}` : undefined,
        prompt: '',
      });
    });
  });

  state.workflow = {
    schemaVersion: 1,
    name,
    displayName,
    description: '',
    scope: resolveWorkflowScope(nodes),
    targetTools: [targetTool],
    entry: { default: nodes.filter((node) => node.layer === 1).map((node) => node.id), allowExplicitNode: true },
    nodes,
    edges: [],
  };
  renderDashboard();
  renderDesigner();
  switchTab('designer');
  setStatus('工作流草稿已创建，正在保存...');
  void saveWorkflow({ quiet: true });
}

function renderDesigner() {
  const workflow = state.workflow;
  if (!workflow) {
    els.workflowCanvas.innerHTML = '<div class="empty-state"><strong>还没有工作流草稿</strong><p>先到“工作流构建”选择资源层级，再进入设计器连接节点。</p><button class="secondary-button" data-empty-jump="workflow" type="button">去创建工作流</button></div>';
    els.workflowCanvas.querySelector('[data-empty-jump]')?.addEventListener('click', () => switchTab('workflow'));
    syncInspectorOptions([]);
    syncConnectionState();
    return;
  }

  const layers = groupBy(workflow.nodes, (node) => node.layer);
  els.workflowCanvas.innerHTML = `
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
  syncInspectorOptions(workflow.nodes);
  syncConnectionState();
  syncSelectedNode();
  syncZoom();
  syncInspectorVisibility();
  requestAnimationFrame(drawEdges);
}

function syncInspectorOptions(nodes) {
  const options = nodes.map((node) => `<option value="${escapeHtml(node.id)}">${escapeHtml(node.label)} (${escapeHtml(node.id)})</option>`).join('');
  document.querySelector('#nodePromptTarget').innerHTML = options;
}

function handleNodeClick(nodeId) {
  if (!state.workflow) return setStatus('请先创建工作流');
  const node = state.workflow.nodes.find((candidate) => candidate.id === nodeId);
  if (!node) return;

  state.selectedNodeId = nodeId;
  state.inspectorCollapsed = false;
  syncSelectedNode();
  syncInspectorVisibility();
  renderDesigner();
  setStatus(`已选择节点：${node.label}`);
}

function handleCanvasClick(event) {
  if (state.dragEdge?.wasDragging) return;
  const nodeEl = event.target.closest('.node[data-node-id]');
  if (!nodeEl || !els.workflowCanvas.contains(nodeEl)) return;
  event.preventDefault();
  handleNodeClick(nodeEl.dataset.nodeId);
}

function startEdgeDrag(event) {
  const nodeEl = event.target.closest('.node[data-node-id]');
  if (!nodeEl || !els.workflowCanvas.contains(nodeEl)) return;
  event.preventDefault();
  const fromId = nodeEl.dataset.nodeId;
  state.selectedNodeId = fromId;
  state.pendingEdgeFrom = fromId;
  state.dragEdge = {
    from: fromId,
    x: 0,
    y: 0,
    wasDragging: false,
  };
  nodeEl.classList.add('selected');
  syncConnectionState();
  updateDragPoint(event);
  drawEdges();
  setStatus('拖出连线，松到后续层节点上完成连接');
}

function updateEdgeDrag(event) {
  if (!state.dragEdge) return;
  event.preventDefault();
  state.dragEdge.wasDragging = true;
  updateDragPoint(event);
  drawEdges();
}

function finishEdgeDrag(event) {
  if (!state.dragEdge) return;
  event.preventDefault();
  const fromId = state.dragEdge.from;
  const wasDragging = state.dragEdge.wasDragging;
  state.dragEdge = null;

  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.node[data-node-id]');
  const toId = target && els.workflowCanvas.contains(target) ? target.dataset.nodeId : null;

  if (toId && toId !== fromId) {
    connectNodes(fromId, toId);
    return;
  }

  state.pendingEdgeFrom = fromId;
  renderDesigner();
  setStatus(wasDragging ? '没有落到目标节点。起点已保留，可以继续点击或重新拖拽目标节点。' : '已选择起点。拖到后续层节点，或点击后续层节点完成连线。');
}

function updateDragPoint(event) {
  if (!state.dragEdge) return;
  const canvasBox = els.workflowCanvas.getBoundingClientRect();
  state.dragEdge.x = (event.clientX - canvasBox.left + els.workflowCanvas.scrollLeft) / state.zoom;
  state.dragEdge.y = (event.clientY - canvasBox.top + els.workflowCanvas.scrollTop) / state.zoom;
}

function connectNodes(fromId, toId) {
  if (!state.workflow) return;
  const from = state.workflow.nodes.find((candidate) => candidate.id === fromId);
  const to = state.workflow.nodes.find((candidate) => candidate.id === toId);
  if (!from) {
    state.pendingEdgeFrom = toId;
    renderDesigner();
    setStatus(`起点丢失，已改选：${to?.label || toId}`);
    return;
  }
  if (!to) return;

  if (to.layer <= from.layer) {
    setStatus(`不能连接：${from.label}（第 ${from.layer} 层） -> ${to.label}（第 ${to.layer} 层）。只能连接到后续层。`);
    syncConnectionState();
    return;
  }

  const edgeId = `${from.id}-to-${to.id}`;
  if (state.workflow.edges.some((edge) => edge.from === from.id && edge.to === to.id)) {
    state.pendingEdgeFrom = null;
    renderDesigner();
    setStatus(`这条连线已经存在：${from.label} -> ${to.label}`);
    return;
  }

  const forcedManual = shouldForceManualEdge(from, to);
  const edgeMode = document.querySelector('#edgeMode');
  if (forcedManual && edgeMode.value !== 'manual') {
    edgeMode.value = 'manual';
    setStatus('跨工具节点只能手动交接。已将连线模式改为 manual。');
  }

  const edge = {
    id: edgeId,
    from: from.id,
    to: to.id,
    mode: forcedManual ? 'manual' : edgeMode.value,
    prompt: document.querySelector('#edgePrompt').value,
  };
  state.workflow.edges.push(edge);
  renderDashboard();
  state.pendingEdgeFrom = null;
  document.querySelector('#edgePrompt').value = '';
  renderDesigner();
  setStatus(`${from.label} 已连接到 ${to.label}，正在保存...`);
  void saveWorkflow({ quiet: true });
}

function saveNodePrompt() {
  if (!state.workflow) return setStatus('请先创建工作流');
  const node = state.workflow.nodes.find((candidate) => candidate.id === document.querySelector('#nodePromptTarget').value);
  if (!node) return;
  node.prompt = document.querySelector('#nodePrompt').value;
  renderDesigner();
  setStatus('节点提示词已保存到草稿，正在写入 workflow.json...');
  void saveWorkflow({ quiet: true });
}

async function validateWorkflow() {
  if (!state.workflow) return setStatus('请先创建工作流');
  state.workflow.scope = deriveWorkflowScope(state.workflow.nodes);
  const result = await api(`/api/workflows/${state.workflow.name}/validate`, { method: 'POST', body: state.workflow });
  if (result.workflow) state.workflow = result.workflow;
  setStatus(result.errors.length ? `校验失败：${result.errors.join('；')}` : '校验通过');
}

async function saveWorkflow(options = {}) {
  if (!state.workflow) return setStatus('请先创建工作流');
  state.workflow.scope = deriveWorkflowScope(state.workflow.nodes);
  const result = await api(`/api/workflows/${state.workflow.name}`, { method: 'PUT', body: state.workflow }, true);
  if (result.workflow) state.workflow = result.workflow;
  renderDashboard();
  if (result.errors?.length) {
    setStatus(`保存失败：${result.errors.join('；')}`);
  } else if (!options.quiet) {
    setStatus('workflow.json 已保存');
  } else {
    setStatus('workflow.json 已自动保存');
  }
  return result;
}

async function generateWorkflow() {
  if (!state.workflow) return setStatus('请先创建工作流');
  await saveWorkflow();
  const tool = document.querySelector('#targetTool').value;
  const scope = state.workflow.scope;
  const result = await api(`/api/workflows/${state.workflow.name}/generate`, {
    method: 'POST',
    body: { tool, scope, overwrite: false },
  }, true);
  if (result.status === 'exists') {
    setStatus('目标目录已存在，请确认后再覆盖');
  } else {
    setStatus(`生成 Skill 完成：${result.skillDir}，可调用 /${state.workflow.name} 或 /${state.workflow.name} a1`);
  }
}

async function api(path, options = {}, allowError = false) {
  const response = await fetch(path, {
    method: options.method || 'GET',
    headers: { 'content-type': 'application/json' },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const payload = await response.json();
  if (!allowError && !response.ok) throw new Error(payload.error || response.statusText);
  return payload;
}

function setStatus(message) {
  els.statusText.textContent = message;
}

function syncConnectionState() {
  if (!els.connectionState) return;
  if (!state.workflow) {
    els.connectionState.textContent = '未创建工作流';
    return;
  }
  if (!state.pendingEdgeFrom) {
    els.connectionState.textContent = '未选择起点';
    return;
  }
  const node = state.workflow.nodes.find((candidate) => candidate.id === state.pendingEdgeFrom);
  els.connectionState.textContent = node ? `起点：${node.label}` : '未选择起点';
}

function syncSelectedNode() {
  if (!els.selectedNodeState) return;
  const node = state.workflow?.nodes.find((candidate) => candidate.id === state.selectedNodeId);
  if (!node) {
    els.selectedNodeState.textContent = '未选择节点';
    return;
  }
  const resource = state.registry.skills.find((skill) => skill.id === node.skillRef);
  els.selectedNodeState.textContent = `${node.label} · 第 ${node.layer} 层 · ${resource?.tool || ''}/${resource?.scope || ''}`;
  const promptTarget = document.querySelector('#nodePromptTarget');
  if (promptTarget) promptTarget.value = node.id;
  const nodePrompt = document.querySelector('#nodePrompt');
  if (nodePrompt) nodePrompt.value = node.prompt || '';
}

function setZoom(value) {
  state.zoom = Math.max(0.5, Math.min(1.8, Number(value.toFixed(2))));
  renderDesigner();
}

function syncZoom() {
  if (els.zoomValue) els.zoomValue.textContent = `${Math.round(state.zoom * 100)}%`;
}

function toggleInspector() {
  state.inspectorCollapsed = !state.inspectorCollapsed;
  syncInspectorVisibility();
}

function syncInspectorVisibility() {
  if (!els.designerGrid) return;
  els.designerGrid.classList.toggle('inspector-collapsed', state.inspectorCollapsed);
  if (els.toggleInspector) els.toggleInspector.textContent = state.inspectorCollapsed ? '显示右侧' : '隐藏右侧';
}

function drawEdges() {
  const svg = els.workflowCanvas.querySelector('.edge-svg');
  if (!svg || !state.workflow) return;
  svg.setAttribute('width', String(Math.max(els.workflowCanvas.scrollWidth, els.workflowCanvas.clientWidth)));
  svg.setAttribute('height', String(Math.max(els.workflowCanvas.scrollHeight, els.workflowCanvas.clientHeight)));
  svg.setAttribute('viewBox', `0 0 ${Math.max(els.workflowCanvas.scrollWidth, els.workflowCanvas.clientWidth)} ${Math.max(els.workflowCanvas.scrollHeight, els.workflowCanvas.clientHeight)}`);
  const canvasBox = els.workflowCanvas.getBoundingClientRect();
  const edgePaths = state.workflow.edges.map((edge) => {
    const fromEl = els.workflowCanvas.querySelector(`[data-node-id="${cssEscape(edge.from)}"]`);
    const toEl = els.workflowCanvas.querySelector(`[data-node-id="${cssEscape(edge.to)}"]`);
    if (!fromEl || !toEl) return '';
    const fromBox = fromEl.getBoundingClientRect();
    const toBox = toEl.getBoundingClientRect();
    const x1 = (fromBox.right - canvasBox.left + els.workflowCanvas.scrollLeft) / state.zoom;
    const y1 = (fromBox.top + fromBox.height / 2 - canvasBox.top + els.workflowCanvas.scrollTop) / state.zoom;
    const x2 = (toBox.left - canvasBox.left + els.workflowCanvas.scrollLeft) / state.zoom;
    const y2 = (toBox.top + toBox.height / 2 - canvasBox.top + els.workflowCanvas.scrollTop) / state.zoom;
    const bend = Math.max(48, (x2 - x1) / 2);
    return `<path class="edge-path" d="M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}" marker-end="url(#arrowHead)"></path>`;
  });
  const dragPath = state.dragEdge ? renderDragPath(state.dragEdge) : '';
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

function renderDragPath(dragEdge) {
  const fromEl = els.workflowCanvas.querySelector(`[data-node-id="${cssEscape(dragEdge.from)}"]`);
  if (!fromEl) return '';
  const canvasBox = els.workflowCanvas.getBoundingClientRect();
  const fromBox = fromEl.getBoundingClientRect();
  const x1 = (fromBox.right - canvasBox.left + els.workflowCanvas.scrollLeft) / state.zoom;
  const y1 = (fromBox.top + fromBox.height / 2 - canvasBox.top + els.workflowCanvas.scrollTop) / state.zoom;
  const x2 = dragEdge.x;
  const y2 = dragEdge.y;
  const bend = Math.max(48, Math.abs(x2 - x1) / 2);
  return `<path class="edge-path edge-path-preview" d="M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}" marker-end="url(#arrowHead)"></path>`;
}

function resolveWorkflowScope(nodes) {
  const selectedScope = document.querySelector('#workflowScope').value;
  const derivedScope = deriveWorkflowScope(nodes);
  return selectedScope === 'global' && derivedScope === 'global' ? 'global' : 'project';
}

function deriveWorkflowScope(nodes) {
  return nodes.some((node) => state.registry.skills.find((skill) => skill.id === node.skillRef)?.scope === 'project')
    ? 'project'
    : 'global';
}

function selectedTargetTool() {
  return document.querySelector('#targetTool').value;
}

function isResourceCompatible(skill, targetTool = selectedTargetTool()) {
  return skill.tool === targetTool || skill.tool === 'manual';
}

function shouldForceManualEdge(from, to) {
  const targetTool = selectedTargetTool();
  const fromSkill = state.registry.skills.find((skill) => skill.id === from.skillRef);
  const toSkill = state.registry.skills.find((skill) => skill.id === to.skillRef);
  return Boolean(fromSkill && toSkill && (!isResourceCompatible(fromSkill, targetTool) || !isResourceCompatible(toSkill, targetTool)));
}

function groupBy(items, getKey) {
  return items.reduce((groups, item) => {
    const key = getKey(item);
    groups[key] = groups[key] || [];
    groups[key].push(item);
    return groups;
  }, {});
}

function shortPath(value) {
  if (!value) return '';
  const parts = value.split('/');
  return parts.length > 4 ? `.../${parts.slice(-3).join('/')}` : value;
}

function getPickedFolderName(file) {
  const relativePath = file?.webkitRelativePath || file?.name || '';
  const parts = relativePath.split('/').filter(Boolean);
  return parts[0] || '已选择文件夹';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cssEscape(value) {
  if (window.CSS?.escape) return CSS.escape(value);
  return String(value).replace(/"/g, '\\"');
}

function parseFrontmatter(content) {
  if (!content.startsWith('---\n')) return {};
  const end = content.indexOf('\n---', 4);
  if (end < 0) return {};
  return content.slice(4, end).split('\n').reduce((data, line) => {
    const idx = line.indexOf(':');
    if (idx < 0) return data;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    if (key) data[key] = value;
    return data;
  }, {});
}

function toDisplayName(name) {
  return name
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() || ''}${part.slice(1)}`)
    .join(' ');
}
