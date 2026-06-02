import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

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

test('web UI uses selected global workflow scope unless project resources force project scope', () => {
  const js = readFileSync('src/web/app.js', 'utf8');

  assert.match(js, /resolveWorkflowScope/);
  assert.match(js, /document\.querySelector\('#workflowScope'\)\.value/);
  assert.match(js, /selectedScope === 'global'/);
  assert.match(js, /scope: resolveWorkflowScope\(nodes\)/);
});

test('web UI exposes tool compatibility and manual handoff controls', () => {
  const html = readFileSync('src/web/index.html', 'utf8');
  const js = readFileSync('src/web/app.js', 'utf8');
  const css = readFileSync('src/web/styles.css', 'utf8');
  const combined = `${html}\n${js}\n${css}`;

  assert.match(html, /id="showIncompatibleResources"/);
  assert.match(combined, /跨工具节点只能手动交接/);
  assert.match(combined, /需要手动交接/);
  assert.match(js, /isResourceCompatible/);
  assert.match(js, /shouldForceManualEdge/);
  assert.match(js, /edgeMode\.value = 'manual'/);
  assert.match(css, /incompatible-badge/);
});
