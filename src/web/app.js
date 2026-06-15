import { api } from './api.js';
import { init as initInteraction, isResourceCompatible as isResourceCompatibleWithTarget, setZoom as interactionSetZoom } from './interaction.js';
import { renderCanvas, drawEdges, syncConnectionState, syncSelectedNode, syncInspectorVisibility } from './renderer.js';
import { renderSkillsTable } from './render-skills.js';
import { renderDashboardMetrics, renderLayerBuilderContent, renderNodeOptions } from './render-workflow.js';
import { state } from './state.js';
import { getPickedFolderName, parseFrontmatter, toDisplayName } from './utils.js';
import { resolveWorkflowScope as resolveWorkflowScopeForRegistry, shouldForceManualEdge as shouldForceManualEdgeForRegistry } from './workflow.js';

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

state.els = els;
state._setStatus = setStatus;
state._renderDesigner = renderDesigner;
state._renderDashboard = renderDashboard;
state._saveWorkflow = saveWorkflow;
state._syncConnectionState = syncConnectionStateWrapper;
state._syncSelectedNode = syncSelectedNodeWrapper;
state._syncInspectorVisibility = syncInspectorVisibilityWrapper;
state._syncZoom = syncZoom;
state._drawEdges = drawEdgesWrapper;
state._switchTab = switchTab;
state._handleEdgeClick = handleEdgeClickFromRenderer;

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
document.addEventListener('click', (event) => {
  if (event.target.closest('#addLayer')) addLayer();
  if (event.target.closest('#createWorkflow')) createWorkflow();
});
document.querySelector('#workflowResourceSearch').addEventListener('input', renderLayerBuilder);
document.querySelector('#workflowToolFilter').addEventListener('change', renderLayerBuilder);
document.querySelector('#workflowScopeFilter').addEventListener('change', renderLayerBuilder);
document.querySelector('#workflowScope').addEventListener('change', () => {
  syncResourceScopeFilterWithWorkflow();
  renderLayerBuilder();
});
document.querySelector('#targetTool').addEventListener('change', renderLayerBuilder);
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
document.querySelector('#zoomIn').addEventListener('click', () => interactionSetZoom(state.zoom + 0.1));
document.querySelector('#zoomOut').addEventListener('click', () => interactionSetZoom(state.zoom - 0.1));
document.querySelector('#zoomReset').addEventListener('click', () => interactionSetZoom(1));
document.querySelector('#toggleInspector').addEventListener('click', toggleInspector);
document.querySelector('#hideInspector').addEventListener('click', toggleInspector);

initInteraction({ setStatus, renderDesigner, renderDashboard, saveWorkflow });

loadRegistry();
syncResourceScopeFilterWithWorkflow();
renderLayerBuilder();
renderDesigner();

function switchTab(tab) {
  const titles = { workspace: '工作台', resources: '资源库', workflow: '工作流构建', designer: '设计器' };
  document.querySelectorAll('.nav-tab').forEach((button) => button.classList.toggle('active', button.dataset.tab === tab));
  document.querySelectorAll('.panel').forEach((panel) => panel.classList.remove('active'));
  document.querySelector(`#${tab}Panel`).classList.add('active');
  els.pageTitle.textContent = titles[tab] || 'Skillflow';
  if (tab === 'designer') requestAnimationFrame(drawEdgesWrapper);
}

function handleEdgeClickFromRenderer(edgeId) {
  import('./interaction.js').then(({ handleEdgeClick }) => handleEdgeClick(edgeId));
}

async function loadRegistry() {
  return runAction(async () => {
    const result = await api('/api/registry');
    state.registry = result.registry ?? { skills: [] };
    renderSkills();
    renderLayerBuilder();
    renderDashboard();
  });
}

function renderDashboard() {
  renderDashboardMetrics(els, state);
}

async function scanSkills() {
  return runAction(async () => {
    setStatus('正在扫描已知目录...');
    const result = await api('/api/skills/scan', { method: 'POST', body: {} });
    mergeSkills(result.skills ?? []);
    await saveRegistry({ quiet: true });
    renderSkills();
    renderLayerBuilder();
    renderDashboard();
    setStatus(`扫描完成：${result.skills?.length ?? 0} 个资源，global 已保存到全局，project 已保存到当前项目`);
  });
}

function openFolderPicker() { document.querySelector('#folderPicker').click(); }

async function importTextPath() {
  return runAction(async () => {
    const sourcePath = document.querySelector('#manualPath').value.trim();
    if (!sourcePath) return setStatus('请输入真实路径，或直接点击"选择文件夹导入"');
    const result = await api('/api/skills/import', { method: 'POST', body: { sourcePath } });
    mergeSkills(result.skills ?? []);
    await saveRegistry({ quiet: true });
    renderSkills();
    renderLayerBuilder();
    renderDashboard();
    setStatus(`按真实路径导入完成：${result.skills?.length ?? 0} 个资源`);
  });
}

async function importPickedFolder(event) {
  return runAction(async () => {
    const files = [...event.target.files];
    const skillFiles = files.filter((file) => file.name === 'SKILL.md');
    if (!skillFiles.length) { setStatus('选择的文件夹里没有找到 SKILL.md'); return; }
    const skills = [];
    for (const file of skillFiles) {
      const relativePath = file.webkitRelativePath || file.name;
      const parts = relativePath.split('/').filter(Boolean);
      const skillName = parts.length >= 2 ? parts[parts.length - 2] : file.name.replace(/\.md$/, '');
      const content = await file.text();
      const frontmatter = parseFrontmatter(content);
      const name = frontmatter.name || skillName;
      const skillRoot = parts.length >= 2 ? parts.slice(0, -1).join('/') : skillName;
      const subcommands = files.filter((candidate) => {
        const candidatePath = candidate.webkitRelativePath || candidate.name;
        return candidatePath.startsWith(`${skillRoot}/`) && candidate.name.endsWith('.md') && candidate.name !== 'SKILL.md';
      }).map((candidate) => candidate.name.replace(/\.md$/, '')).sort().map((subcommand) => ({ name: subcommand, displayName: toDisplayName(subcommand), prompt: '' }));
      skills.push({ id: `manual-project-${name}`.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase(), name, displayName: name, alias: name, tool: 'manual', scope: 'project', sourcePath: skillRoot, kind: 'skill', mainSkill: name, subcommands, aliasOf: null, aliasOnly: false, promptOverrides: {} });
    }
    mergeSkills(skills);
    await saveRegistry({ quiet: true });
    renderSkills();
    renderLayerBuilder();
    renderDashboard();
    const folderName = getPickedFolderName(skillFiles[0]);
    setStatus(`文件夹导入完成：${folderName}，${skills.length} 个 skill`);
    event.target.value = '';
  });
}

async function saveRegistry(options = {}) {
  return runAction(async () => {
    const result = await api('/api/registry', { method: 'POST', body: state.registry });
    state.registry = result.registry;
    renderDashboard();
    if (!options.quiet) setStatus('Registry 已保存');
    return result;
  });
}

function mergeSkills(skills) {
  const byId = new Map(state.registry.skills.map((skill) => [skill.id, skill]));
  skills.forEach((skill) => byId.set(skill.id, skill));
  state.registry.skills = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function renderSkills() {
  const toolFilter = document.querySelector('#toolFilter').value;
  const scopeFilter = document.querySelector('#scopeFilter').value;
  renderSkillsTable(els.skillsTable, state.registry.skills, { tool: toolFilter, scope: scopeFilter }, (skillId, field, value) => {
    const skill = state.registry.skills.find((candidate) => candidate.id === skillId);
    if (skill) skill[field] = value;
  });
}

function addLayer() {
  if (!state.layers[state.activeLayerIndex]?.length) { setStatus(`第 ${state.activeLayerIndex + 1} 层还没有选择节点`); return; }
  state.activeLayerIndex += 1;
  if (!state.layers[state.activeLayerIndex]) state.layers.push([]);
  renderLayerBuilder();
  setStatus(`正在配置第 ${state.activeLayerIndex + 1} 层`);
}

function renderLayerBuilder() {
  const options = getWorkflowResourceOptions();
  renderLayerBuilderContent(els.layerBuilder, state, options.skills, options.filterSummary, isResourceCompatible, (layerIndex) => { state.activeLayerIndex = layerIndex; renderLayerBuilder(); }, (layerIndex, skillId, checked) => {
    const layer = state.layers[layerIndex];
    if (checked) { if (!layer.includes(skillId)) layer.push(skillId); } else { const idx = layer.indexOf(skillId); if (idx >= 0) layer.splice(idx, 1); }
    renderLayerBuilder();
  });
}

function getWorkflowResourceOptions() {
  const search = document.querySelector('#workflowResourceSearch').value.trim().toLowerCase();
  const tool = document.querySelector('#workflowToolFilter').value;
  const scope = document.querySelector('#workflowScopeFilter').value;
  const showIncompatible = document.querySelector('#showIncompatibleResources')?.checked ?? false;
  const kind = state.workflowResourceKind;
  const selectedElsewhere = new Set(state.layers.flatMap((layer, index) => (index === state.activeLayerIndex ? [] : layer)));
  const skills = state.registry.skills.filter((skill) => !skill.aliasOnly).filter((skill) => !selectedElsewhere.has(skill.id)).filter((skill) => tool === 'all' || skill.tool === tool).filter((skill) => scope === 'all' || skill.scope === scope).filter((skill) => kind === 'all' || (skill.kind || 'skill') === kind).filter((skill) => showIncompatible || isResourceCompatible(skill)).filter((skill) => { if (!search) return true; return [skill.name, skill.displayName, skill.alias, skill.commandName, skill.sourcePath].filter(Boolean).some((value) => String(value).toLowerCase().includes(search)); });
  return { skills, filterSummary: describeWorkflowFilters({ search, tool, scope, kind, showIncompatible }) };
}

function describeWorkflowFilters({ search, tool, scope, kind, showIncompatible }) {
  return [
    search ? `搜索 "${search}"` : null,
    tool === 'all' ? '全部工具' : `工具 ${tool}`,
    scope === 'all' ? '全部 scope' : `资源 scope ${scope}`,
    kind === 'all' ? '全部类型' : `类型 ${kind}`,
    showIncompatible ? '包含不兼容资源' : `兼容 ${document.querySelector('#targetTool').value}`,
  ].filter(Boolean).join(' · ');
}

function syncResourceScopeFilterWithWorkflow() {
  const workflowScope = document.querySelector('#workflowScope')?.value;
  const resourceScopeFilter = document.querySelector('#workflowScopeFilter');
  if (workflowScope && resourceScopeFilter) resourceScopeFilter.value = workflowScope;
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
      nodes.push({ id: `${skill.alias || skill.name}-${layerIndex + 1}-${nodeIndex + 1}`.replace(/[^a-zA-Z0-9_-]+/g, '-'), layer: layerIndex + 1, label: skill.displayName || skill.name, skillRef: skill.id, subcommand: skill.subcommands?.[0]?.name, entryAlias: layerIndex === 0 ? skill.alias || `a${nodeIndex + 1}` : undefined, prompt: '' });
    });
  });
  state.workflow = { schemaVersion: 1, name, displayName, description: '', scope: resolveWorkflowScope(nodes), targetTools: [targetTool], entry: { default: nodes.filter((node) => node.layer === 1).map((node) => node.id), allowExplicitNode: true }, nodes, edges: [] };
  renderDashboard();
  renderDesigner();
  switchTab('designer');
  setStatus('工作流草稿已创建，正在保存...');
  void saveWorkflow({ quiet: true });
}

function renderDesigner() {
  if (!state.workflow) {
    renderCanvas();
    syncInspectorOptions([]);
    syncConnectionStateWrapper();
    return;
  }
  renderCanvas();
  syncInspectorOptions(state.workflow.nodes);
  syncConnectionStateWrapper();
  syncSelectedNodeWrapper();
  syncZoom();
  syncInspectorVisibilityWrapper();
  requestAnimationFrame(drawEdgesWrapper);
}

function syncInspectorOptions(nodes) { document.querySelector('#nodePromptTarget').innerHTML = renderNodeOptions(nodes); }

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
  return runAction(async () => {
    if (!state.workflow) return setStatus('请先创建工作流');
    state.workflow.scope = deriveWorkflowScope(state.workflow.nodes);
    const result = await api(`/api/workflows/${state.workflow.name}/validate`, { method: 'POST', body: state.workflow });
    if (result.workflow) state.workflow = result.workflow;
    setStatus(result.errors.length ? `校验失败：${result.errors.join('；')}` : '校验通过');
  });
}

async function saveWorkflow(options = {}) {
  return runAction(async () => {
    if (!state.workflow) return setStatus('请先创建工作流');
    state.workflow.scope = deriveWorkflowScope(state.workflow.nodes);
    const result = await api(`/api/workflows/${state.workflow.name}`, { method: 'PUT', body: state.workflow }, true);
    if (result.workflow) state.workflow = result.workflow;
    renderDashboard();
    if (result.errors?.length) { setStatus(`保存失败：${result.errors.join('；')}`); } else if (!options.quiet) { setStatus('workflow.json 已保存'); } else { setStatus('workflow.json 已自动保存'); }
    return result;
  });
}

async function generateWorkflow() {
  return runAction(async () => {
    if (!state.workflow) return setStatus('请先创建工作流');
    const saved = await saveWorkflow({ quiet: true });
    if (!saved || saved.errors?.length) {
      return setStatus(`生成前保存失败：${saved?.errors?.join('；') || 'workflow.json 未写入'}`);
    }
    const tool = document.querySelector('#targetTool').value;
    const scope = state.workflow.scope;
    const result = await api(`/api/workflows/${state.workflow.name}/generate`, { method: 'POST', body: { tool, scope, overwrite: false } }, true);
    if (result.status === 'exists') { setStatus('目标目录已存在，请确认后再覆盖'); } else if (result.error) { setStatus(`生成失败：${result.error}`); } else { setStatus(`生成 Skill 完成：${result.skillDir}，可调用 /${state.workflow.name} 或 /${state.workflow.name} a1`); }
  });
}

async function runAction(action) { try { return await action(); } catch (error) { setStatus(`操作失败：${error instanceof Error ? error.message : String(error)}`); return null; } }

function setStatus(message) { els.statusText.textContent = message; }
function syncConnectionStateWrapper() { syncConnectionState(els.connectionState, state.workflow, state.pendingEdgeFrom); }
function syncSelectedNodeWrapper() { syncSelectedNode(els.selectedNodeState, state.workflow, state.selectedNodeId, state.registry); }
function syncInspectorVisibilityWrapper() { syncInspectorVisibility(els.designerGrid, els.toggleInspector, state.inspectorCollapsed); }
function drawEdgesWrapper() { drawEdges(els.workflowCanvas, state.workflow); }
function syncZoom() { if (els.zoomValue) els.zoomValue.textContent = `${Math.round(state.zoom * 100)}%`; }
function toggleInspector() { state.inspectorCollapsed = !state.inspectorCollapsed; syncInspectorVisibilityWrapper(); }

function resolveWorkflowScope(nodes) { const selectedScope = document.querySelector('#workflowScope').value; return resolveWorkflowScopeForRegistry(nodes, state.registry, selectedScope); }
function deriveWorkflowScope(nodes) { return resolveWorkflowScopeForRegistry(nodes, state.registry, 'global'); }
function isResourceCompatible(skill) { return isResourceCompatibleWithTarget(skill); }
