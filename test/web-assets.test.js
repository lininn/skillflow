import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('web UI assets expose the redesigned Skillflow workspace surface', () => {
  const html = readFileSync('src/web/index.html', 'utf8');
  const js = readFileSync('src/web/app.js', 'utf8');
  const api = readFileSync('src/web/api.js', 'utf8');
  const state = readFileSync('src/web/state.js', 'utf8');
  const utils = readFileSync('src/web/utils.js', 'utf8');
  const workflow = readFileSync('src/web/workflow.js', 'utf8');
  const renderSkills = readFileSync('src/web/render-skills.js', 'utf8');
  const renderWorkflow = readFileSync('src/web/render-workflow.js', 'utf8');
  const interaction = readFileSync('src/web/interaction.js', 'utf8');
  const renderer = readFileSync('src/web/renderer.js', 'utf8');
  const css = readFileSync('src/web/styles.css', 'utf8');
  const combined = `${html}\n${js}\n${api}\n${state}\n${utils}\n${workflow}\n${renderSkills}\n${renderWorkflow}\n${interaction}\n${renderer}\n${css}`;

  assert.match(combined, /Skillflow/);
  assert.match(combined, /工作台/);
  assert.match(combined, /资源库/);
  assert.match(combined, /工作流构建/);
  assert.match(combined, /设计器/);
  assert.match(combined, /资源总数/);
  assert.match(combined, /快速开始/);
  assert.match(combined, /导入资源/);
  assert.match(combined, /选择层级/);
  assert.match(combined, /连接节点/);
  assert.match(combined, /生成 Skill/);
  assert.match(combined, /连线提示词/);
  assert.match(combined, /点击后续层节点完成连线/);
  assert.match(combined, /connectNodes\(state\.pendingEdgeFrom, nodeId\)/);
  assert.match(combined, /edge-svg/);
  assert.match(combined, /pointerdown/);
  assert.match(combined, /edge-path-preview/);
  assert.match(combined, /zoomIn/);
  assert.match(combined, /隐藏右侧/);
  assert.match(combined, /selectedNodeState/);
  assert.match(combined, /节点提示词/);
  assert.match(combined, /auto/);
  assert.match(combined, /ask/);
  assert.match(combined, /manual/);
  assert.match(combined, /Claude/);
  assert.match(combined, /Codex/);
  assert.match(combined, /Cursor/);
  assert.match(combined, /选择文件夹导入/);
  assert.match(combined, /高级：输入真实路径/);
  assert.match(combined, /webkitdirectory/);
  assert.match(combined, /下一步/);
  assert.match(combined, /resource-tab/);
  assert.match(combined, /workflowResourceSearch/);
  assert.match(combined, /metric-card/);
  assert.match(combined, /workspaceDashboard/);
  assert.match(html, /type="module" src="\/app\.js"/);
  assert.match(js, /from '\.\/api\.js'/);
  assert.match(js, /from '\.\/state\.js'/);
  assert.match(js, /from '\.\/utils\.js'/);
  assert.match(js, /from '\.\/workflow\.js'/);
  assert.match(js, /from '\.\/render-skills\.js'/);
  assert.match(js, /from '\.\/render-workflow\.js'/);
  assert.match(js, /from '\.\/interaction\.js'/);
  assert.match(js, /from '\.\/renderer\.js'/);
  assert.match(api, /response\.ok/);
  assert.match(api, /network|网络|fetch/i);
  assert.match(state, /workflowResourceKind/);
  assert.match(utils, /parseFrontmatter/);
  assert.match(workflow, /resolveWorkflowScope/);
  assert.match(renderSkills, /renderSkillsTable/);
  assert.match(renderWorkflow, /renderLayerBuilderContent/);
  assert.match(renderer, /drawEdges/);
});

test('web UI has controls for scan, import, layer creation, validation and generation', () => {
  const html = readFileSync('src/web/index.html', 'utf8');
  const js = readFileSync('src/web/app.js', 'utf8');
  const renderWorkflow = readFileSync('src/web/render-workflow.js', 'utf8');

  assert.match(html, /id="scanSkills"/);
  assert.match(html, /id="manualPath"/);
  assert.match(html, /id="folderPicker"/);
  assert.match(html, /id="importManual"/);
  assert.match(html, /id="importTextPath"/);
  assert.match(html, /id="toolFilter"/);
  assert.match(renderWorkflow, /id="addLayer"/);
  assert.match(js, /closest\('#addLayer'\)/);
  assert.match(html, /id="validateWorkflow"/);
  assert.match(html, /id="generateWorkflow"/);
  assert.doesNotMatch(html, /id="edgeFrom"/);
  assert.doesNotMatch(html, /id="edgeTo"/);
});

test('web UI gives workflow building clear entry points without oversized setup cards', () => {
  const html = readFileSync('src/web/index.html', 'utf8');
  const css = readFileSync('src/web/styles.css', 'utf8');
  const renderWorkflow = readFileSync('src/web/render-workflow.js', 'utf8');

  assert.match(html, /data-jump-tab="workflow" class="secondary-button"[^>]*>进入工作流构建/);
  assert.match(html, /class="workflow-command card"/);
  assert.match(html, /class="workflow-steps"/);
  assert.match(html, /class="resource-filter-meta"/);
  assert.match(renderWorkflow, /id="addLayer"[\s\S]*id="createWorkflow"/);
  assert.match(css, /\.workflow-command/);
  assert.match(css, /\.compact-form input/);
  assert.match(css, /\.layer-select-head[\s\S]*position: sticky/);
});


test('web UI uses selected global workflow scope unless project resources force project scope', () => {
  const js = readFileSync('src/web/app.js', 'utf8');

  assert.match(js, /resolveWorkflowScope/);
  assert.match(js, /document\.querySelector\('#workflowScope'\)\.value/);
  assert.match(readFileSync('src/web/workflow.js', 'utf8'), /selectedScope === 'global'/);
  assert.match(js, /scope: resolveWorkflowScope\(nodes\)/);
});

test('web UI exposes tool compatibility and manual handoff controls', () => {
  const html = readFileSync('src/web/index.html', 'utf8');
  const js = readFileSync('src/web/app.js', 'utf8');
  const interaction = readFileSync('src/web/interaction.js', 'utf8');
  const renderWorkflow = readFileSync('src/web/render-workflow.js', 'utf8');
  const css = readFileSync('src/web/styles.css', 'utf8');
  const combined = `${html}\n${js}\n${interaction}\n${renderWorkflow}\n${css}`;

  assert.match(html, /id="showIncompatibleResources"/);
  assert.match(combined, /跨工具节点需手动交接/);
  assert.match(combined, /需要手动交接/);
  assert.match(combined, /isResourceCompatible/);
  assert.match(combined, /shouldForceManualEdge/);
  assert.match(combined, /edgeMode\.value = 'manual'/);
  assert.match(css, /incompatible-badge/);
});

test('web UI keeps node inspection separate from edge connection state', () => {
  const interaction = readFileSync('src/web/interaction.js', 'utf8');

  assert.match(interaction, /port === 'input' && state\.pendingEdgeFrom/);
  assert.match(interaction, /port === 'output'/);
  assert.match(interaction, /state\.pendingEdgeFrom = null/);
  assert.match(interaction, /已选择节点/);
  assert.match(interaction, /已选连线起点/);
});

test('web UI supports space-drag panning without stealing editable input', () => {
  const state = readFileSync('src/web/state.js', 'utf8');
  const interaction = readFileSync('src/web/interaction.js', 'utf8');
  const css = readFileSync('src/web/styles.css', 'utf8');

  assert.match(state, /isSpacePanning/);
  assert.match(state, /panDrag/);
  assert.match(interaction, /event\.code === 'Space'/);
  assert.match(interaction, /!isEditableTarget\(event\.target\)/);
  assert.match(interaction, /state\.panX = state\.panDrag\.panX/);
  assert.match(interaction, /state\.panY = state\.panDrag\.panY/);
  assert.match(css, /\.canvas\.space-panning/);
  assert.match(css, /\.canvas\.panning/);
});

test('web UI wraps high-level async actions with status error handling', () => {
  const js = readFileSync('src/web/app.js', 'utf8');

  assert.match(js, /function runAction/);
  assert.match(js, /操作失败/);
  assert.match(js, /scanSkills\(\)[\s\S]*runAction/);
  assert.match(js, /generateWorkflow\(\)[\s\S]*runAction/);
});

test('web UI stops generation when workflow save fails', () => {
  const js = readFileSync('src/web/app.js', 'utf8');

  assert.match(js, /const saved = await saveWorkflow\(\{ quiet: true \}\)/);
  assert.match(js, /saved\.errors\?\.length/);
  assert.match(js, /生成前保存失败/);
});

test('web UI keeps edge paths aligned with zoomed nodes', () => {
  const js = readFileSync('src/web/renderer.js', 'utf8');
  const drawEdgesStart = js.indexOf('export function drawEdges');
  const drawEdgesEnd = js.indexOf('function renderDragPath');
  const drawEdgesSource = drawEdgesStart >= 0 && drawEdgesEnd >= 0 ? js.slice(drawEdgesStart, drawEdgesEnd) : '';

  assert.doesNotMatch(drawEdgesSource, /getBoundingClientRect\(\)[\s\S]*\/ state\.zoom/);
});

test('static asset cache exposes clearable hit and miss stats', async () => {
  const {
    clearStaticAssetCache,
    getStaticAssetCacheStats,
    readStaticAsset,
  } = await import('../dist/server/static.js');

  clearStaticAssetCache();
  assert.deepEqual(getStaticAssetCacheStats(), { entries: 0, hits: 0, misses: 0 });

  const first = readStaticAsset('/index.html');
  assert.equal(first?.status, 200);
  assert.deepEqual(getStaticAssetCacheStats(), { entries: 1, hits: 0, misses: 1 });

  const second = readStaticAsset('/index.html');
  assert.equal(second?.status, 200);
  assert.deepEqual(getStaticAssetCacheStats(), { entries: 1, hits: 1, misses: 1 });
  assert.equal(second?.body, first?.body);
});
