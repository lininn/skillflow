# Skillflow UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the local Skillflow web UI into a polished Linear/Notion-style workspace with a dashboard home, resource library, and improved workflow designer.

**Architecture:** Keep the existing framework-free frontend and API contracts. Update `index.html` for the new information architecture, update `app.js` render logic for dashboard metrics and renamed panels, and replace `styles.css` with a cohesive visual system.

**Tech Stack:** TypeScript server, Node built-in test runner, static HTML/CSS/JavaScript frontend, no frontend framework.

---

## File Structure

- Modify `src/web/index.html`: restructure navigation and panels into Workspace, Resource Library, Workflow Builder, and Designer while preserving existing control IDs needed by `app.js`.
- Modify `src/web/app.js`: update tab routing, dashboard metric rendering, status text behavior, workflow step state, resource table badges, and empty states.
- Modify `src/web/styles.css`: replace the current rough styling with a Linear/Notion-inspired visual system, dashboard cards, badges, stepper, refined table, and improved designer surface.
- Modify `test/web-assets.test.js`: update static asset assertions to cover new labels and dashboard elements while preserving behavior-critical controls.

## Implementation Notes

- Do not change API routes in `src/server/routes.ts`.
- Do not change workflow JSON shape.
- Do not add React, Vue, Tailwind, or build tooling.
- Preserve these IDs: `scanSkills`, `importManual`, `importTextPath`, `folderPicker`, `manualPath`, `saveRegistry`, `toolFilter`, `scopeFilter`, `workflowDisplayName`, `workflowName`, `workflowScope`, `targetTool`, `addLayer`, `createWorkflow`, `workflowResourceSearch`, `workflowToolFilter`, `workflowScopeFilter`, `layerBuilder`, `validateWorkflow`, `saveWorkflow`, `generateWorkflow`, `designerGrid`, `workflowCanvas`, `selectedNodeState`, `connectionState`, `edgeMode`, `edgePrompt`, `nodePromptTarget`, `nodePrompt`, `saveNodePrompt`, `zoomIn`, `zoomOut`, `zoomReset`, `toggleInspector`, `hideInspector`.

---

### Task 1: Update Static Asset Tests for the New Product Surface

**Files:**
- Modify: `test/web-assets.test.js`

- [ ] **Step 1: Replace the first test with assertions for the redesigned surface**

Replace the first test in `test/web-assets.test.js` with:

```js
test('web UI assets expose the redesigned Skillflow workspace surface', () => {
  const html = readFileSync('src/web/index.html', 'utf8');
  const js = readFileSync('src/web/app.js', 'utf8');
  const css = readFileSync('src/web/styles.css', 'utf8');
  const combined = `${html}\n${js}\n${css}`;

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
});
```

- [ ] **Step 2: Run the asset test to verify it fails before implementation**

Run:

```bash
node --test test/web-assets.test.js
```

Expected: FAIL because `工作台`, `资源库`, `资源总数`, `metric-card`, or `workspaceDashboard` is not present yet.

- [ ] **Step 3: Keep the second controls test unchanged**

Verify the second test still asserts behavior-critical IDs:

```js
test('web UI has controls for scan, import, layer creation, validation and generation', () => {
  const html = readFileSync('src/web/index.html', 'utf8');

  assert.match(html, /id="scanSkills"/);
  assert.match(html, /id="manualPath"/);
  assert.match(html, /id="folderPicker"/);
  assert.match(html, /id="importManual"/);
  assert.match(html, /id="importTextPath"/);
  assert.match(html, /id="toolFilter"/);
  assert.match(html, /id="addLayer"/);
  assert.match(html, /id="validateWorkflow"/);
  assert.match(html, /id="generateWorkflow"/);
  assert.doesNotMatch(html, /id="edgeFrom"/);
  assert.doesNotMatch(html, /id="edgeTo"/);
});
```

- [ ] **Step 4: Commit the failing test**

Run:

```bash
git add test/web-assets.test.js
git commit -m "test: describe redesigned Skillflow UI surface"
```

Expected: commit succeeds if hooks pass. If hooks run tests, this commit may fail because this is a red TDD commit; in that case do not bypass hooks and continue without committing until the implementation makes the test pass.

---

### Task 2: Restructure HTML into Workspace, Resource Library, Builder, and Designer

**Files:**
- Modify: `src/web/index.html`

- [ ] **Step 1: Replace the body shell with the redesigned static structure**

Replace the entire `<body>...</body>` content in `src/web/index.html` with:

```html
  <body>
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand">
          <div class="brand-mark">Sf</div>
          <div>
            <h1>Skillflow</h1>
            <p>本地 Skill 工作流构建器</p>
          </div>
        </div>

        <nav class="nav-tabs" aria-label="主导航">
          <button class="nav-tab active" data-tab="workspace" type="button">
            <span>工作台</span>
            <small>概览与下一步</small>
          </button>
          <button class="nav-tab" data-tab="resources" type="button">
            <span>资源库</span>
            <small>Skills / Commands</small>
          </button>
          <button class="nav-tab" data-tab="workflow" type="button">
            <span>工作流构建</span>
            <small>层级与节点</small>
          </button>
          <button class="nav-tab" data-tab="designer" type="button">
            <span>设计器</span>
            <small>连线与提示词</small>
          </button>
        </nav>

        <div class="sidebar-note">
          <span>运行模型</span>
          <strong>workflow.json + SKILL.md</strong>
          <p>本地 UI 负责导入、设计、校验和生成，不直接执行工作流。</p>
        </div>
      </aside>

      <main class="workspace">
        <header class="topbar">
          <div>
            <p class="eyebrow">Local workspace</p>
            <h2 id="pageTitle">工作台</h2>
          </div>
          <div class="status-strip">
            <span class="status-dot" aria-hidden="true"></span>
            <span id="statusText">准备就绪</span>
          </div>
        </header>

        <section id="workspacePanel" class="panel active" aria-labelledby="workspaceTitle">
          <div class="hero-card">
            <div>
              <p class="eyebrow">Skillflow</p>
              <h3 id="workspaceTitle">把分散的 Skills 编排成本地工作流</h3>
              <p>先导入 Claude / Codex / Cursor 资源，再按层级选择节点、连接上下文，最后生成可调用的 Skill。</p>
            </div>
            <div class="hero-actions">
              <button class="primary-button" data-jump-tab="resources" type="button">导入资源</button>
              <button class="secondary-button" data-jump-tab="workflow" type="button">创建工作流</button>
            </div>
          </div>

          <div id="workspaceDashboard" class="metric-grid" aria-label="工作台指标">
            <article class="metric-card">
              <span>资源总数</span>
              <strong id="metricTotalResources">0</strong>
              <p>已导入的 skills 和 commands</p>
            </article>
            <article class="metric-card">
              <span>Global</span>
              <strong id="metricGlobalResources">0</strong>
              <p>可跨项目复用的资源</p>
            </article>
            <article class="metric-card">
              <span>Project</span>
              <strong id="metricProjectResources">0</strong>
              <p>当前项目专属资源</p>
            </article>
            <article class="metric-card">
              <span>当前草稿</span>
              <strong id="metricWorkflowDraft">无</strong>
              <p id="metricWorkflowDetail">还没有创建工作流</p>
            </article>
          </div>

          <div class="workspace-grid">
            <section class="card quick-start-card" aria-labelledby="quickStartTitle">
              <div class="card-head">
                <div>
                  <p class="eyebrow">Quick start</p>
                  <h3 id="quickStartTitle">快速开始</h3>
                </div>
              </div>
              <div class="quick-actions">
                <button class="quick-action" id="scanSkills" type="button">
                  <strong>扫描已知目录</strong>
                  <span>自动发现 Claude / Codex / Cursor 资源</span>
                </button>
                <button class="quick-action" data-jump-tab="resources" type="button">
                  <strong>管理资源库</strong>
                  <span>编辑简称、筛选 scope、保存 registry</span>
                </button>
                <button class="quick-action" data-jump-tab="workflow" type="button">
                  <strong>创建工作流</strong>
                  <span>选择层级并进入可视化设计器</span>
                </button>
              </div>
            </section>

            <section class="card flow-card" aria-labelledby="flowTitle">
              <div class="card-head">
                <div>
                  <p class="eyebrow">Flow</p>
                  <h3 id="flowTitle">推荐流程</h3>
                </div>
              </div>
              <ol class="flow-steps">
                <li><span>1</span><strong>导入资源</strong><p>扫描或选择文件夹，把已有 skill 放入资源库。</p></li>
                <li><span>2</span><strong>选择层级</strong><p>把资源按执行顺序组织成多个层级。</p></li>
                <li><span>3</span><strong>连接节点</strong><p>在设计器中配置上下文流转和节点提示词。</p></li>
                <li><span>4</span><strong>生成 Skill</strong><p>校验通过后写出 workflow.json 和 SKILL.md。</p></li>
              </ol>
            </section>
          </div>
        </section>

        <section id="resourcesPanel" class="panel" aria-labelledby="resourcesTitle">
          <div class="section-head card section-card">
            <div>
              <p class="eyebrow">Library</p>
              <h3 id="resourcesTitle">资源库</h3>
              <p>扫描 Claude / Codex / Cursor，或像上传文件一样选择文件夹导入；保存后可用于工作流节点。</p>
            </div>
            <div class="actions">
              <button data-scan-proxy class="primary-button" type="button">扫描已知目录</button>
            </div>
          </div>

          <div class="toolbar card">
            <label>
              工具筛选
              <select id="toolFilter">
                <option value="all">全部</option>
                <option value="claude">Claude</option>
                <option value="codex">Codex</option>
                <option value="cursor">Cursor</option>
                <option value="manual">人工导入</option>
              </select>
            </label>
            <label>
              Scope 筛选
              <select id="scopeFilter">
                <option value="all">全部</option>
                <option value="global">global</option>
                <option value="project">project</option>
              </select>
            </label>
            <input id="folderPicker" type="file" webkitdirectory directory multiple hidden>
            <button id="importManual" class="secondary-button" type="button">选择文件夹导入</button>
            <details class="path-fallback">
              <summary>高级：输入真实路径</summary>
              <div class="path-fallback-body">
                <label>
                  真实路径
                  <input id="manualPath" type="text" placeholder="/path/to/skills 或 /path/to/skill">
                </label>
                <button id="importTextPath" class="secondary-button" type="button">按路径扫描</button>
              </div>
            </details>
            <button id="saveRegistry" class="secondary-button" type="button">保存 Registry</button>
          </div>

          <div class="table-wrap card">
            <table>
              <thead>
                <tr>
                  <th>Skill</th>
                  <th>来源</th>
                  <th>简称</th>
                  <th>子命令</th>
                  <th>别名</th>
                  <th>路径</th>
                </tr>
              </thead>
              <tbody id="skillsTable">
                <tr><td colspan="6" class="empty">还没有导入资源。先从工作台扫描已知目录，或选择文件夹导入。</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section id="workflowPanel" class="panel" aria-labelledby="workflowTitle">
          <div class="section-head card section-card">
            <div>
              <p class="eyebrow">Builder</p>
              <h3 id="workflowTitle">工作流构建</h3>
              <p>先定义名称和层级，再进入设计器配置连线提示词、节点提示词和分支模式。</p>
            </div>
            <div class="actions">
              <button id="createWorkflow" class="primary-button" type="button">进入设计器</button>
            </div>
          </div>

          <ol class="stepper" aria-label="工作流构建步骤">
            <li class="active"><span>1</span>定义</li>
            <li><span>2</span>选择层级</li>
            <li><span>3</span>设计连线</li>
            <li><span>4</span>生成</li>
          </ol>

          <div class="form-grid card">
            <label>
              工作流名称
              <input id="workflowDisplayName" type="text" value="AAA 工作流">
            </label>
            <label>
              英文命令名
              <input id="workflowName" type="text" value="aaa">
            </label>
            <label>
              Scope
              <select id="workflowScope">
                <option value="project">project</option>
                <option value="global">global</option>
              </select>
            </label>
            <label>
              目标工具
              <select id="targetTool">
                <option value="codex">codex</option>
                <option value="claude">claude</option>
                <option value="cursor">cursor</option>
              </select>
            </label>
          </div>

          <div class="layer-toolbar card">
            <div>
              <h4>层级选择</h4>
              <p>每次只配置一层。选完当前层后点击下一步，上一层会收起。</p>
            </div>
            <div class="actions">
              <button id="addLayer" class="secondary-button" type="button">下一步</button>
            </div>
          </div>
          <div class="resource-filters card">
            <label>
              搜索
              <input id="workflowResourceSearch" type="search" placeholder="搜索 skill / command">
            </label>
            <label>
              工具
              <select id="workflowToolFilter">
                <option value="all">全部工具</option>
                <option value="claude">Claude</option>
                <option value="codex">Codex</option>
                <option value="cursor">Cursor</option>
                <option value="manual">人工导入</option>
              </select>
            </label>
            <label>
              Scope
              <select id="workflowScopeFilter">
                <option value="all">全部 scope</option>
                <option value="global">global</option>
                <option value="project">project</option>
              </select>
            </label>
          </div>
          <div class="resource-tabs" role="tablist" aria-label="资源类型">
            <button class="resource-tab active" data-kind="all" type="button">全部</button>
            <button class="resource-tab" data-kind="skill" type="button">Skills</button>
            <button class="resource-tab" data-kind="command" type="button">Commands</button>
          </div>
          <div id="layerBuilder" class="layer-builder"></div>
        </section>

        <section id="designerPanel" class="panel" aria-labelledby="designerTitle">
          <div class="section-head card section-card">
            <div>
              <p class="eyebrow">Canvas</p>
              <h3 id="designerTitle">设计器</h3>
              <p>节点执行 skill/subcommand；连线表达上下文转换。禁止同层连线和回连。</p>
            </div>
            <div class="actions">
              <button id="validateWorkflow" class="secondary-button" type="button">校验</button>
              <button id="saveWorkflow" class="secondary-button" type="button">保存 workflow.json</button>
              <button id="generateWorkflow" class="primary-button" type="button">生成 Skill</button>
            </div>
          </div>

          <div class="designer-grid" id="designerGrid">
            <div class="canvas-shell">
              <div class="canvas-toolbar">
                <div class="zoom-controls">
                  <button id="zoomOut" class="secondary-button compact" type="button">-</button>
                  <span id="zoomValue">100%</span>
                  <button id="zoomIn" class="secondary-button compact" type="button">+</button>
                  <button id="zoomReset" class="secondary-button compact" type="button">重置</button>
                </div>
                <button id="toggleInspector" class="secondary-button compact" type="button">隐藏右侧</button>
              </div>
              <div class="canvas" id="workflowCanvas"></div>
            </div>
            <aside class="inspector" id="inspector">
              <div class="inspector-title">
                <h4>节点详情</h4>
                <button id="hideInspector" class="secondary-button compact" type="button">隐藏</button>
              </div>
              <div class="connection-state" id="selectedNodeState">未选择节点</div>
              <h4>连线配置</h4>
              <p class="inspector-hint">从节点按住鼠标拖出连线，松到后续层节点完成连接。</p>
              <div class="connection-state" id="connectionState">未选择起点</div>
              <label>
                分支模式
                <select id="edgeMode">
                  <option value="auto">auto</option>
                  <option value="ask">ask</option>
                  <option value="manual">manual</option>
                </select>
              </label>
              <label>
                连线提示词
                <textarea id="edgePrompt" rows="4" placeholder="描述上游输出如何进入下游节点"></textarea>
              </label>

              <h4>节点提示词</h4>
              <label>
                节点
                <select id="nodePromptTarget"></select>
              </label>
              <label>
                节点提示词
                <textarea id="nodePrompt" rows="4" placeholder="约束该节点如何执行，可为空"></textarea>
              </label>
              <button id="saveNodePrompt" class="secondary-button full" type="button">保存节点提示词</button>
            </aside>
          </div>
        </section>
      </main>
    </div>

    <script src="/app.js"></script>
  </body>
```

- [ ] **Step 2: Verify behavior-critical IDs are still present**

Run:

```bash
node --test test/web-assets.test.js
```

Expected: FAIL only because JS/CSS support is not complete yet, not because the second test is missing behavior-critical IDs.

---

### Task 3: Update JavaScript for Dashboard Metrics, New Tabs, and Resource Badges

**Files:**
- Modify: `src/web/app.js`

- [ ] **Step 1: Extend cached element selectors**

Update the `els` object near the top of `src/web/app.js` to include dashboard metrics:

```js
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
```

- [ ] **Step 2: Add proxy event handlers for dashboard and resource scan controls**

After the existing nav tab listener block, add:

```js
document.querySelectorAll('[data-jump-tab]').forEach((button) => {
  button.addEventListener('click', () => switchTab(button.dataset.jumpTab));
});
document.querySelectorAll('[data-scan-proxy]').forEach((button) => {
  button.addEventListener('click', scanSkills);
});
```

Keep the existing `document.querySelector('#scanSkills').addEventListener('click', scanSkills);` line because the dashboard quick action owns that ID.

- [ ] **Step 3: Replace `switchTab` to support new panel names and titles**

Replace the current `switchTab` function with:

```js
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
```

- [ ] **Step 4: Render dashboard metrics whenever registry or workflow state changes**

Add this function after `loadRegistry`:

```js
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
```

Then update `loadRegistry` to call it:

```js
async function loadRegistry() {
  const result = await api('/api/registry');
  state.registry = result.registry ?? { skills: [] };
  renderSkills();
  renderLayerBuilder();
  renderDashboard();
}
```

- [ ] **Step 5: Call dashboard render after registry mutations**

In `scanSkills`, `importTextPath`, `importPickedFolder`, and `saveRegistry`, add `renderDashboard();` after state changes.

For `saveRegistry`, use:

```js
async function saveRegistry() {
  const result = await api('/api/registry', { method: 'POST', body: state.registry });
  state.registry = result.registry;
  renderDashboard();
  setStatus('Registry 已保存');
}
```

- [ ] **Step 6: Replace `renderSkills` row markup with badges and better empty state**

Inside `renderSkills`, replace the empty-state assignment with:

```js
    els.skillsTable.innerHTML = '<tr><td colspan="6" class="empty"><strong>还没有导入资源</strong><br><span>先从工作台扫描已知目录，或选择文件夹导入。</span></td></tr>';
```

Replace the row template in `visibleSkills.map` with:

```js
    <tr>
      <td><strong>${escapeHtml(skill.displayName || skill.name)}</strong><br><span>${escapeHtml(skill.name)}</span></td>
      <td><span class="badge">${escapeHtml(skill.tool)}</span> <span class="badge muted-badge">${escapeHtml(skill.scope)}</span></td>
      <td><input data-skill="${escapeHtml(skill.id)}" data-field="alias" value="${escapeHtml(skill.alias || '')}"></td>
      <td>${escapeHtml((skill.subcommands || []).map((item) => item.name).join(', ') || '默认')}</td>
      <td>${skill.aliasOnly ? `<span class="badge warn-badge">alias-only</span> ${escapeHtml(skill.aliasOf || '')}` : '<span class="badge success-badge">主 skill</span>'}</td>
      <td title="${escapeHtml(skill.sourcePath)}">${escapeHtml(shortPath(skill.sourcePath))}</td>
    </tr>
```

- [ ] **Step 7: Update workflow creation and designer rendering to refresh dashboard metrics**

In `createWorkflow`, add `renderDashboard();` after assigning `state.workflow` and before `renderDesigner();`:

```js
  state.workflow = {
    schemaVersion: 1,
    name,
    displayName,
    description: '',
    scope: deriveWorkflowScope(nodes),
    targetTools: [targetTool],
    entry: { default: nodes.filter((node) => node.layer === 1).map((node) => node.id), allowExplicitNode: true },
    nodes,
    edges: [],
  };
  renderDashboard();
  renderDesigner();
```

In `connectNodes`, after `state.workflow.edges.push(edge);`, add:

```js
  renderDashboard();
```

In `saveWorkflow`, after `if (result.workflow) state.workflow = result.workflow;`, add:

```js
  renderDashboard();
```

- [ ] **Step 8: Improve no-workflow designer empty state**

In `renderDesigner`, replace:

```js
els.workflowCanvas.innerHTML = '<p class="empty">还没有工作流草稿。请先在“创建工作流”中生成草稿。</p>';
```

with:

```js
els.workflowCanvas.innerHTML = '<div class="empty-state"><strong>还没有工作流草稿</strong><p>先到“工作流构建”选择资源层级，再进入设计器连接节点。</p><button class="secondary-button" data-empty-jump="workflow" type="button">去创建工作流</button></div>';
els.workflowCanvas.querySelector('[data-empty-jump]')?.addEventListener('click', () => switchTab('workflow'));
```

- [ ] **Step 9: Run the asset test**

Run:

```bash
node --test test/web-assets.test.js
```

Expected: still FAIL until CSS contains `metric-card` and the HTML/JS assertions all match; if it fails for a JavaScript syntax error, fix the syntax before continuing.

---

### Task 4: Replace CSS with the New Visual System

**Files:**
- Modify: `src/web/styles.css`

- [ ] **Step 1: Replace the entire stylesheet with the new visual system**

Replace `src/web/styles.css` with:

```css
:root {
  color-scheme: light;
  --ink: #171717;
  --muted: #6b7280;
  --subtle: #9ca3af;
  --line: #e5e7eb;
  --strong-line: #d1d5db;
  --panel: #ffffff;
  --paper: #f7f5f0;
  --paper-2: #fbfaf7;
  --accent: #0f766e;
  --accent-strong: #0b5e59;
  --accent-soft: #e6fffb;
  --warn: #92400e;
  --warn-soft: #fff7ed;
  --success: #166534;
  --success-soft: #ecfdf3;
  --focus: #14b8a6;
  --shadow-sm: 0 1px 2px rgb(15 23 42 / 6%);
  --shadow-md: 0 18px 45px rgb(15 23 42 / 8%);
  --radius-sm: 8px;
  --radius-md: 14px;
  --radius-lg: 22px;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  color: var(--ink);
  background:
    radial-gradient(circle at top left, rgb(20 184 166 / 10%), transparent 30rem),
    linear-gradient(135deg, var(--paper), #f3f4f6 58%, #eef2f7);
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

button,
input,
select,
textarea {
  font: inherit;
}

button {
  border: 0;
}

.app-shell {
  display: grid;
  grid-template-columns: 272px minmax(0, 1fr);
  min-height: 100vh;
}

.sidebar {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: 24px;
  height: 100vh;
  padding: 22px;
  background: rgb(255 255 255 / 72%);
  border-right: 1px solid rgb(229 231 235 / 88%);
  backdrop-filter: blur(24px);
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 2px 14px;
  border-bottom: 1px solid var(--line);
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  color: #ffffff;
  background: linear-gradient(135deg, #0f766e, #111827);
  border-radius: 13px;
  box-shadow: var(--shadow-sm);
  font-weight: 900;
  letter-spacing: -0.04em;
}

.brand h1,
.brand p,
.section-head h3,
.section-head p,
.topbar h2,
.topbar p,
.card-head h3,
.card-head p {
  margin: 0;
}

.brand h1 {
  font-size: 18px;
  letter-spacing: -0.03em;
}

.brand p,
.sidebar-note p {
  color: var(--muted);
  font-size: 13px;
}

.nav-tabs {
  display: grid;
  gap: 6px;
}

.nav-tab {
  display: grid;
  gap: 2px;
  min-height: 58px;
  padding: 10px 12px;
  text-align: left;
  color: #374151;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: background 160ms ease, border-color 160ms ease, transform 160ms ease;
}

.nav-tab span {
  font-weight: 850;
}

.nav-tab small {
  color: var(--muted);
}

.nav-tab.active,
.nav-tab:hover {
  background: #ffffff;
  border-color: var(--line);
  box-shadow: var(--shadow-sm);
}

.nav-tab:hover {
  transform: translateY(-1px);
}

.sidebar-note {
  margin-top: auto;
  padding: 14px;
  background: #ffffff;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.sidebar-note span {
  display: block;
  color: var(--muted);
  font-size: 12px;
}

.sidebar-note strong {
  display: block;
  margin: 4px 0 6px;
  font-size: 13px;
}

.workspace {
  min-width: 0;
  padding: 28px;
}

.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  margin-bottom: 22px;
}

.eyebrow {
  color: var(--muted);
  font-size: 11px;
  font-weight: 850;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.topbar h2 {
  margin-top: 3px;
  font-size: 30px;
  line-height: 1.1;
  letter-spacing: -0.05em;
}

.status-strip {
  display: flex;
  align-items: center;
  gap: 9px;
  max-width: 460px;
  min-height: 40px;
  padding: 9px 13px;
  color: #374151;
  background: rgb(255 255 255 / 84%);
  border: 1px solid var(--line);
  border-radius: 999px;
  box-shadow: var(--shadow-sm);
}

.status-dot {
  width: 8px;
  height: 8px;
  background: var(--accent);
  border-radius: 999px;
  box-shadow: 0 0 0 4px rgb(15 118 110 / 12%);
}

.panel {
  display: none;
}

.panel.active {
  display: block;
}

.card,
.hero-card {
  background: rgb(255 255 255 / 88%);
  border: 1px solid rgb(229 231 235 / 92%);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.hero-card {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  align-items: end;
  margin-bottom: 16px;
  padding: 28px;
  overflow: hidden;
  position: relative;
}

.hero-card::after {
  position: absolute;
  inset: auto -80px -110px auto;
  width: 260px;
  height: 260px;
  content: "";
  background: radial-gradient(circle, rgb(20 184 166 / 16%), transparent 70%);
  pointer-events: none;
}

.hero-card h3 {
  max-width: 720px;
  margin: 5px 0 10px;
  font-size: 34px;
  line-height: 1.05;
  letter-spacing: -0.06em;
}

.hero-card p:not(.eyebrow) {
  max-width: 680px;
  margin: 0;
  color: var(--muted);
  font-size: 15px;
  line-height: 1.7;
}

.hero-actions,
.actions,
.toolbar,
.layer-toolbar {
  display: flex;
  gap: 10px;
  align-items: end;
  flex-wrap: wrap;
}

.primary-button,
.secondary-button {
  min-height: 40px;
  padding: 0 15px;
  border-radius: 999px;
  cursor: pointer;
  font-weight: 850;
  transition: transform 150ms ease, box-shadow 150ms ease, background 150ms ease;
}

.primary-button {
  color: #ffffff;
  background: var(--accent);
  box-shadow: 0 10px 22px rgb(15 118 110 / 20%);
}

.primary-button:hover {
  background: var(--accent-strong);
  transform: translateY(-1px);
}

.secondary-button {
  color: #374151;
  background: #ffffff;
  border: 1px solid var(--strong-line);
}

.secondary-button:hover {
  box-shadow: var(--shadow-sm);
  transform: translateY(-1px);
}

.compact {
  min-height: 32px;
  padding: 0 10px;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.metric-card {
  display: grid;
  gap: 7px;
  min-height: 132px;
  padding: 18px;
  background: #ffffff;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}

.metric-card span {
  color: var(--muted);
  font-size: 12px;
  font-weight: 850;
}

.metric-card strong {
  font-size: 30px;
  line-height: 1;
  letter-spacing: -0.05em;
}

.metric-card p {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.45;
}

.workspace-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(320px, 0.9fr);
  gap: 16px;
}

.quick-start-card,
.flow-card,
.section-card,
.toolbar,
.form-grid,
.layer-toolbar,
.resource-filters,
.table-wrap {
  padding: 18px;
}

.card-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.quick-actions {
  display: grid;
  gap: 10px;
}

.quick-action {
  display: grid;
  gap: 4px;
  width: 100%;
  padding: 16px;
  text-align: left;
  color: var(--ink);
  background: var(--paper-2);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  cursor: pointer;
}

.quick-action span {
  color: var(--muted);
  font-size: 13px;
}

.flow-steps {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.flow-steps li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 2px 10px;
  align-items: start;
}

.flow-steps li > span {
  display: grid;
  grid-row: span 2;
  place-items: center;
  width: 28px;
  height: 28px;
  color: var(--accent);
  background: var(--accent-soft);
  border-radius: 999px;
  font-size: 12px;
  font-weight: 900;
}

.flow-steps p {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}

.section-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 14px;
}

.section-head h3 {
  margin-top: 3px;
  font-size: 22px;
  letter-spacing: -0.04em;
}

.section-head p:not(.eyebrow) {
  margin-top: 7px;
  color: var(--muted);
  line-height: 1.55;
}

.toolbar,
.form-grid,
.layer-builder,
.designer-grid,
.table-wrap,
.resource-filters,
.resource-tabs,
.stepper {
  margin-bottom: 16px;
}

label {
  display: grid;
  gap: 7px;
  color: #374151;
  font-size: 13px;
  font-weight: 800;
}

input,
select,
textarea {
  width: 100%;
  min-height: 40px;
  padding: 9px 11px;
  color: var(--ink);
  background: #ffffff;
  border: 1px solid var(--strong-line);
  border-radius: var(--radius-sm);
}

textarea {
  resize: vertical;
}

input:focus,
select:focus,
textarea:focus,
button:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.path-fallback {
  min-width: 280px;
  padding: 9px 11px;
  background: #ffffff;
  border: 1px solid var(--strong-line);
  border-radius: var(--radius-sm);
}

.path-fallback summary {
  min-height: 20px;
  color: #374151;
  cursor: pointer;
  font-size: 13px;
  font-weight: 850;
}

.path-fallback-body {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) auto;
  gap: 10px;
  align-items: end;
  margin-top: 10px;
}

.full {
  width: 100%;
}

.table-wrap {
  overflow: auto;
}

table {
  width: 100%;
  min-width: 920px;
  border-collapse: separate;
  border-spacing: 0;
}

th,
td {
  padding: 13px 12px;
  border-bottom: 1px solid var(--line);
  text-align: left;
  vertical-align: middle;
}

th {
  color: var(--muted);
  background: var(--paper-2);
  font-size: 12px;
  font-weight: 900;
}

td span,
.empty span {
  color: var(--muted);
  font-size: 12px;
}

.badge {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 0 8px;
  color: var(--accent);
  background: var(--accent-soft);
  border: 1px solid rgb(15 118 110 / 14%);
  border-radius: 999px;
  font-size: 12px;
  font-weight: 850;
}

.muted-badge {
  color: #4b5563;
  background: #f3f4f6;
  border-color: var(--line);
}

.warn-badge {
  color: var(--warn);
  background: var(--warn-soft);
  border-color: #fed7aa;
}

.success-badge {
  color: var(--success);
  background: var(--success-soft);
  border-color: #bbf7d0;
}

.empty,
.empty-state {
  color: var(--muted);
  text-align: center;
}

.empty-state {
  display: grid;
  place-items: center;
  gap: 9px;
  min-height: 260px;
  padding: 32px;
}

.empty-state strong {
  color: var(--ink);
  font-size: 18px;
}

.empty-state p {
  max-width: 420px;
  margin: 0;
  line-height: 1.6;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(140px, 1fr));
  gap: 14px;
}

.stepper {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding: 0;
  list-style: none;
}

.stepper li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 42px;
  padding: 0 12px;
  color: var(--muted);
  background: rgb(255 255 255 / 70%);
  border: 1px solid var(--line);
  border-radius: 999px;
  font-weight: 850;
}

.stepper span {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  color: inherit;
  background: #f3f4f6;
  border-radius: 999px;
  font-size: 12px;
}

.stepper .active {
  color: var(--accent);
  background: #ffffff;
  border-color: rgb(15 118 110 / 22%);
}

.layer-toolbar {
  justify-content: space-between;
}

.layer-toolbar h4,
.layer-toolbar p {
  margin: 0;
}

.layer-toolbar p {
  margin-top: 4px;
  color: var(--muted);
}

.resource-filters {
  display: grid;
  grid-template-columns: minmax(220px, 1fr) 180px 180px;
  gap: 12px;
}

.resource-tabs {
  display: flex;
  gap: 8px;
}

.resource-tab {
  min-height: 36px;
  padding: 0 13px;
  color: #374151;
  background: rgb(255 255 255 / 76%);
  border: 1px solid var(--line);
  border-radius: 999px;
  cursor: pointer;
  font-weight: 850;
}

.resource-tab.active {
  color: #ffffff;
  background: var(--accent);
  border-color: var(--accent);
}

.layer-builder {
  display: grid;
  gap: 12px;
}

.layer-progress {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.layer-pill {
  min-height: 34px;
  padding: 0 12px;
  color: #374151;
  background: #ffffff;
  border: 1px solid var(--line);
  border-radius: 999px;
  font-weight: 850;
}

.layer-pill.active {
  color: #ffffff;
  background: #111827;
  border-color: #111827;
}

.layer-select-panel {
  background: #ffffff;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}

.layer-select-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line);
}

.layer-select-head span {
  color: var(--muted);
}

.resource-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
  max-height: 420px;
  overflow: auto;
  padding: 14px;
}

.resource-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 6px 10px;
  align-items: start;
  min-height: 86px;
  padding: 12px;
  background: var(--paper-2);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.resource-card.selected {
  background: var(--accent-soft);
  border-color: rgb(15 118 110 / 35%);
}

.resource-card input {
  width: 18px;
  min-height: 18px;
  margin-top: 2px;
}

.resource-card-title,
.resource-card-meta {
  min-width: 0;
}

.resource-card-title {
  color: #1f2937;
  font-weight: 900;
  overflow-wrap: anywhere;
}

.resource-card-meta {
  grid-column: 2;
  color: var(--muted);
  font-size: 12px;
}

.resource-empty {
  grid-column: 1 / -1;
  padding: 20px;
}

.designer-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 16px;
}

.designer-grid.inspector-collapsed {
  grid-template-columns: minmax(0, 1fr);
}

.designer-grid.inspector-collapsed .inspector {
  display: none;
}

.canvas-shell,
.inspector {
  background: #ffffff;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}

.canvas-shell {
  min-width: 0;
  overflow: hidden;
}

.canvas-toolbar {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px;
  border-bottom: 1px solid var(--line);
}

.zoom-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

#zoomValue {
  min-width: 48px;
  text-align: center;
  color: #374151;
  font-weight: 900;
}

.canvas {
  position: relative;
  min-height: 560px;
  padding: 18px;
  overflow: auto;
  background-image: radial-gradient(circle, #d7dde5 1px, transparent 1px);
  background-size: 22px 22px;
}

.edge-svg {
  position: absolute;
  top: 0;
  left: 0;
  min-height: 560px;
  pointer-events: none;
  overflow: visible;
  z-index: 1;
}

.edge-svg marker path {
  fill: var(--accent);
}

.edge-path {
  fill: none;
  stroke: var(--accent);
  stroke-width: 2.5;
}

.edge-path-preview {
  stroke: #2563eb;
  stroke-dasharray: 8 6;
}

.workflow-layers {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 16px;
  transform-origin: top left;
}

.workflow-layer {
  display: grid;
  gap: 10px;
  align-content: start;
}

.workflow-layer h4 {
  margin: 0;
  color: #4b5563;
}

.node {
  display: grid;
  gap: 5px;
  width: 100%;
  min-height: 82px;
  padding: 13px;
  text-align: left;
  background: rgb(255 255 255 / 94%);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
  cursor: grab;
  user-select: none;
  touch-action: none;
}

.node:hover,
.node.selected {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

.node:active {
  cursor: grabbing;
}

.node.selected {
  background: var(--accent-soft);
}

.node strong {
  display: block;
}

.node span,
.edge-list li {
  color: var(--muted);
  font-size: 12px;
}

.node-action {
  justify-self: start;
  margin-top: 6px;
  padding: 4px 8px;
  color: var(--accent);
  background: var(--accent-soft);
  border: 1px solid rgb(15 118 110 / 20%);
  border-radius: 999px;
  font-size: 11px;
  font-weight: 900;
}

.edge-list {
  position: relative;
  z-index: 2;
  margin: 18px 0 0;
  padding: 12px 12px 12px 30px;
  background: rgb(255 255 255 / 84%);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.inspector {
  display: grid;
  gap: 12px;
  align-content: start;
  padding: 16px;
}

.inspector-title {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  align-items: center;
}

.inspector-title h4 {
  margin: 0;
}

.inspector h4 {
  margin: 8px 0 0;
}

.inspector-hint {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.55;
}

.connection-state {
  min-height: 40px;
  padding: 10px 11px;
  color: #374151;
  background: var(--paper-2);
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  font-weight: 850;
}

@media (max-width: 1120px) {
  .metric-grid,
  .form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .workspace-grid,
  .designer-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 840px) {
  .app-shell {
    grid-template-columns: 1fr;
  }

  .sidebar {
    position: static;
    height: auto;
  }

  .nav-tabs,
  .metric-grid,
  .form-grid,
  .path-fallback-body,
  .resource-filters,
  .stepper {
    grid-template-columns: 1fr;
  }

  .topbar,
  .hero-card,
  .section-head {
    align-items: stretch;
    flex-direction: column;
  }

  .workspace {
    padding: 18px;
  }

  .hero-card h3 {
    font-size: 28px;
  }
}
```

- [ ] **Step 2: Run the asset test**

Run:

```bash
node --test test/web-assets.test.js
```

Expected: PASS.

- [ ] **Step 3: Run the full test suite**

Run:

```bash
npm test
```

Expected: PASS.

- [ ] **Step 4: Commit the passing UI implementation**

Run:

```bash
git add src/web/index.html src/web/app.js src/web/styles.css test/web-assets.test.js
git commit -m "feat: redesign Skillflow web workspace"
```

Expected: commit succeeds. If Task 1 red-test commit did not happen because hooks blocked it, this commit includes both the test and implementation.

---

### Task 5: Manual Browser Verification

**Files:**
- No source changes expected.

- [ ] **Step 1: Build the project**

Run:

```bash
npm run build
```

Expected: TypeScript compilation exits successfully.

- [ ] **Step 2: Start the local UI server**

Run:

```bash
node dist/cli/index.js ui --host 127.0.0.1 --port 4173 --project /Users/lininn/soft/designflow
```

Expected output includes:

```text
Skillflow UI: http://127.0.0.1:4173
```

Keep this process running while verifying the UI.

- [ ] **Step 3: Open the UI in a browser**

Navigate to:

```text
http://127.0.0.1:4173
```

Expected:

- The first screen is `工作台`.
- It shows the hero card, four metric cards, quick-start actions, and recommended flow.
- No browser console errors appear during initial load.

- [ ] **Step 4: Verify the resource library path**

In the browser:

1. Click `资源库`.
2. Verify filters, import controls, path fallback, save button, and empty table state are visible.
3. Click `工作台`.
4. Click `扫描已知目录`.

Expected:

- Status changes to a scanning message and then a completion message.
- Metric cards update after the registry is saved.
- The resource library table uses badges for tool and scope.

- [ ] **Step 5: Verify workflow creation**

In the browser:

1. Click `工作流构建`.
2. Select at least one resource in layer 1 if resources are available.
3. Click `下一步`.
4. Select at least one resource in layer 2 if resources are available.
5. Click `进入设计器`.

Expected:

- Designer opens.
- Canvas shows grouped workflow layers and node cards.
- Dashboard metric for current draft shows node count.

If no resources are available, verify the resource empty state appears and the workflow builder does not crash.

- [ ] **Step 6: Verify designer interactions**

In the browser with a workflow draft containing at least two layers:

1. Click a node.
2. Verify the right inspector updates selected node details.
3. Drag from a first-layer node to a later-layer node.
4. Verify an edge appears.
5. Enter text in `节点提示词` and click `保存节点提示词`.
6. Click `校验`.

Expected:

- Node selection outline appears.
- Edge preview appears while dragging.
- Completed edge renders as a curved line.
- Status messages update.
- No console errors appear.

- [ ] **Step 7: Verify responsive behavior**

Resize browser width below 840px.

Expected:

- Sidebar stacks above content.
- Metric cards stack into one column.
- Designer inspector stacks below the canvas.
- Controls remain visible and usable.

- [ ] **Step 8: Stop the local UI server**

Stop the server process with Ctrl-C.

Expected: process exits cleanly.

---

### Task 6: Final Verification and Summary

**Files:**
- No source changes expected unless verification finds defects.

- [ ] **Step 1: Check working tree status**

Run:

```bash
git status --short
```

Expected: only intentional files are modified or committed. Do not add unrelated untracked directories such as `node_modules`, `.gstack`, `.superpowers`, `dist`, or existing project scaffolding unless the user explicitly asks.

- [ ] **Step 2: Run final tests**

Run:

```bash
npm test
```

Expected: PASS.

- [ ] **Step 3: Report verification evidence**

Final response should include:

- Files changed.
- `npm test` result.
- Browser verification result.
- Any known limitations, especially if no imported resources were available for a full edge-creation test.
