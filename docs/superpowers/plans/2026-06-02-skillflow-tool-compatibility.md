# Skillflow Tool Compatibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Skillflow honest about host execution boundaries by allowing same-tool automation and only manual handoff across Claude/Codex/Cursor resources.

**Architecture:** Add target-specific compatibility validation in `src/core`, enforce it in server validation and generation routes, and surface it in the zero-dependency web UI. Generated workflow skills will explicitly explain host boundaries and manual cross-tool handoff instead of implying automatic cross-tool execution.

**Tech Stack:** Node >= 18, TypeScript, native `node:test`, native HTTP server, static HTML/CSS/JavaScript frontend, no new runtime dependencies.

---

## File Structure

- Modify `src/core/schema.ts`: strengthen workflow shape validation at the API/file boundary.
- Modify `src/core/workflow-validation.ts`: add target-specific resource compatibility validation.
- Modify `src/core/skill-generator.ts`: include host boundary and manual handoff instructions in generated `SKILL.md`.
- Modify `src/server/routes.ts`: run compatibility validation for validate and generate API calls before writing files.
- Modify `src/web/index.html`: add incompatible-resource toggle and explanatory copy.
- Modify `src/web/app.js`: filter resources by selected target tool, badge incompatible resources, default cross-tool edges to `manual`, and block cross-tool `auto`/`ask` edges client-side.
- Modify `src/web/styles.css`: add badge/toggle styling for incompatible resources.
- Modify `test/storage-schema.test.js`: add strict schema validation tests.
- Modify `test/workflow-generation.test.js`: add compatibility and generator tests.
- Modify `test/server.test.js`: add API validation/generation rejection tests.
- Modify `test/web-assets.test.js`: assert UI exposes compatibility controls and copy.
- Modify `openspec/changes/add-skillflow-workflow-builder/tasks.md`: sync completed task checkboxes and add compatibility follow-up tasks.
- Create `README.md`: document install, run, workflow target semantics, and manual handoff.

## Scope Check

This spec touches one product subsystem: workflow authoring/generation semantics. P1 is one coherent slice because schema, validation, UI filtering, and generated instructions must agree. P2 includes cleanup and docs that can follow after P1 ships.

---

## Task 1: Strengthen Workflow Schema Validation

**Files:**
- Modify: `test/storage-schema.test.js`
- Modify: `src/core/schema.ts`

- [ ] **Step 1: Add failing schema tests**

Append these tests to `test/storage-schema.test.js`:

```js
test('workflow schema rejects unsafe command names and empty target tools', async () => {
  const { validateWorkflowDocument } = await import('../dist/core/schema.js');
  const workflow = validWorkflowFixture();

  assert.match(validateWorkflowDocument({ ...workflow, name: 'Bad Name' }).join('\n'), /name must use lowercase/);
  assert.match(validateWorkflowDocument({ ...workflow, name: '../bad' }).join('\n'), /name must use lowercase/);
  assert.match(validateWorkflowDocument({ ...workflow, targetTools: [] }).join('\n'), /targetTools must contain at least one supported tool/);
});

test('workflow schema rejects invalid node and edge shapes', async () => {
  const { validateWorkflowDocument } = await import('../dist/core/schema.js');
  const workflow = validWorkflowFixture();

  assert.match(validateWorkflowDocument({ ...workflow, nodes: [{ ...workflow.nodes[0], id: '' }] }).join('\n'), /node id is required/);
  assert.match(validateWorkflowDocument({ ...workflow, nodes: [{ ...workflow.nodes[0], layer: 0 }] }).join('\n'), /node layer must be a positive integer/);
  assert.match(validateWorkflowDocument({ ...workflow, nodes: [{ ...workflow.nodes[0], prompt: 123 }] }).join('\n'), /node prompt must be a string/);
  assert.match(validateWorkflowDocument({ ...workflow, edges: [{ ...workflow.edges[0], from: '' }] }).join('\n'), /edge from is required/);
  assert.match(validateWorkflowDocument({ ...workflow, edges: [{ ...workflow.edges[0], prompt: 123 }] }).join('\n'), /edge prompt must be a string/);
});

test('workflow schema rejects entry defaults that do not point at nodes', async () => {
  const { validateWorkflowDocument } = await import('../dist/core/schema.js');
  const workflow = validWorkflowFixture();

  assert.match(validateWorkflowDocument({
    ...workflow,
    entry: { default: ['missing'], allowExplicitNode: true },
  }).join('\n'), /entry.default references unknown node: missing/);
  assert.match(validateWorkflowDocument({
    ...workflow,
    entry: { default: ['requirements'], allowExplicitNode: 'yes' },
  }).join('\n'), /entry.allowExplicitNode must be boolean/);
});

function validWorkflowFixture() {
  return {
    schemaVersion: 1,
    name: 'aaa',
    displayName: 'AAA',
    description: '',
    scope: 'project',
    targetTools: ['codex'],
    entry: { default: ['requirements'], allowExplicitNode: true },
    nodes: [
      { id: 'requirements', layer: 1, label: 'Requirements', skillRef: 'skill-1', prompt: '' },
      { id: 'spec', layer: 2, label: 'Spec', skillRef: 'skill-2', prompt: '' },
    ],
    edges: [
      { id: 'requirements-to-spec', from: 'requirements', to: 'spec', mode: 'auto', prompt: '' },
    ],
  };
}
```

If `validWorkflow` already exists in the file, replace it with `validWorkflowFixture()` to avoid duplicated fixture drift.

- [ ] **Step 2: Run schema tests and verify failure**

Run:

```bash
npm run build && node --test test/storage-schema.test.js
```

Expected: FAIL with messages about missing schema checks.

- [ ] **Step 3: Implement strict schema validation**

Replace `validateWorkflowDocument` in `src/core/schema.ts` with this implementation pattern:

```ts
export function validateWorkflowDocument(value: unknown): string[] {
  const errors: string[] = [];
  const workflow = value as Partial<WorkflowDocument>;

  if (!workflow || typeof workflow !== 'object') return ['workflow must be an object'];
  if (workflow.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  if (!isSafeCommandName(workflow.name)) errors.push('name must use lowercase letters, numbers, underscores, or hyphens');
  if (!isNonEmptyString(workflow.displayName)) errors.push('displayName is required');
  if (!isScope(workflow.scope)) errors.push('scope must be global or project');
  if (!Array.isArray(workflow.targetTools) || workflow.targetTools.length === 0 || !workflow.targetTools.every(isToolName)) {
    errors.push('targetTools must contain at least one supported tool');
  }
  if (!workflow.entry || !Array.isArray(workflow.entry.default)) {
    errors.push('entry.default is required');
  } else if (typeof workflow.entry.allowExplicitNode !== 'boolean') {
    errors.push('entry.allowExplicitNode must be boolean');
  }
  if (!Array.isArray(workflow.nodes)) errors.push('nodes must be an array');
  if (!Array.isArray(workflow.edges)) errors.push('edges must be an array');

  const nodeIds = new Set<string>();
  if (Array.isArray(workflow.nodes)) {
    for (const node of workflow.nodes) {
      if (!node || typeof node !== 'object') {
        errors.push('node must be an object');
        continue;
      }
      if (!isNonEmptyString(node.id)) errors.push('node id is required');
      if (!Number.isInteger(node.layer) || node.layer < 1) errors.push(`node layer must be a positive integer for ${String(node.id ?? 'unknown')}`);
      if (!isNonEmptyString(node.label)) errors.push(`node label is required for ${String(node.id ?? 'unknown')}`);
      if (!isNonEmptyString(node.skillRef)) errors.push(`node skillRef is required for ${String(node.id ?? 'unknown')}`);
      if (typeof node.prompt !== 'string') errors.push(`node prompt must be a string for ${String(node.id ?? 'unknown')}`);
      if (isNonEmptyString(node.id)) nodeIds.add(node.id);
    }
  }

  if (workflow.entry && Array.isArray(workflow.entry.default)) {
    for (const entryId of workflow.entry.default) {
      if (!nodeIds.has(entryId)) errors.push(`entry.default references unknown node: ${String(entryId)}`);
    }
  }

  if (Array.isArray(workflow.edges)) {
    for (const edge of workflow.edges) {
      if (!edge || typeof edge !== 'object') {
        errors.push('edge must be an object');
        continue;
      }
      if (!isNonEmptyString(edge.id)) errors.push('edge id is required');
      if (!isNonEmptyString(edge.from)) errors.push(`edge from is required for ${String(edge.id ?? 'unknown')}`);
      if (!isNonEmptyString(edge.to)) errors.push(`edge to is required for ${String(edge.id ?? 'unknown')}`);
      if (!isEdgeMode(edge.mode)) errors.push(`edge mode is invalid for ${String(edge.id ?? 'unknown')}`);
      if (typeof edge.prompt !== 'string') errors.push(`edge prompt must be a string for ${String(edge.id ?? 'unknown')}`);
    }
  }

  return errors;
}

function isSafeCommandName(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9_-]+$/.test(value);
}
```

Keep the existing helper functions and imports.

- [ ] **Step 4: Run schema tests and verify pass**

Run:

```bash
npm run build && node --test test/storage-schema.test.js
```

Expected: PASS.

- [ ] **Step 5: Commit schema changes**

```bash
git add src/core/schema.ts test/storage-schema.test.js
git commit -m "fix: strengthen workflow schema validation"
```

---

## Task 2: Add Target-Specific Compatibility Validation

**Files:**
- Modify: `test/workflow-generation.test.js`
- Modify: `src/core/workflow-validation.ts`

- [ ] **Step 1: Add failing compatibility tests**

Append these tests to `test/workflow-generation.test.js`:

```js
function compatibilityRegistry() {
  return {
    skills: [
      { id: 'claude-review', name: 'review', displayName: 'Review', alias: 'review', tool: 'claude', scope: 'global', sourcePath: '/claude/review', mainSkill: 'review', subcommands: [], aliasOf: null, promptOverrides: {} },
      { id: 'codex-plan', name: 'plan', displayName: 'Plan', alias: 'plan', tool: 'codex', scope: 'global', sourcePath: '/codex/plan', mainSkill: 'plan', subcommands: [], aliasOf: null, promptOverrides: {} },
      { id: 'manual-note', name: 'note', displayName: 'Note', alias: 'note', tool: 'manual', scope: 'project', sourcePath: '/manual/note', mainSkill: 'note', subcommands: [], aliasOf: null, promptOverrides: {} },
    ],
  };
}

function compatibilityWorkflow(edgeMode = 'auto') {
  return {
    schemaVersion: 1,
    name: 'mixed',
    displayName: 'Mixed',
    description: '',
    scope: 'project',
    targetTools: ['claude'],
    entry: { default: ['review'], allowExplicitNode: true },
    nodes: [
      { id: 'review', layer: 1, label: 'Review', skillRef: 'claude-review', prompt: '' },
      { id: 'plan', layer: 2, label: 'Plan', skillRef: 'codex-plan', prompt: '' },
    ],
    edges: [{ id: 'review-to-plan', from: 'review', to: 'plan', mode: edgeMode, prompt: '' }],
  };
}

test('workflow compatibility allows same-tool and manual resources for auto edges', async () => {
  const { validateWorkflowCompatibility } = await import('../dist/core/workflow-validation.js');
  const workflow = {
    ...compatibilityWorkflow('auto'),
    nodes: [
      { id: 'review', layer: 1, label: 'Review', skillRef: 'claude-review', prompt: '' },
      { id: 'note', layer: 2, label: 'Note', skillRef: 'manual-note', prompt: '' },
    ],
    edges: [{ id: 'review-to-note', from: 'review', to: 'note', mode: 'auto', prompt: '' }],
  };

  assert.deepEqual(validateWorkflowCompatibility(workflow, compatibilityRegistry(), 'claude'), []);
});

test('workflow compatibility allows manual cross-tool handoff', async () => {
  const { validateWorkflowCompatibility } = await import('../dist/core/workflow-validation.js');

  assert.deepEqual(validateWorkflowCompatibility(compatibilityWorkflow('manual'), compatibilityRegistry(), 'claude'), []);
});

test('workflow compatibility rejects auto and ask cross-tool edges', async () => {
  const { validateWorkflowCompatibility } = await import('../dist/core/workflow-validation.js');

  assert.match(validateWorkflowCompatibility(compatibilityWorkflow('auto'), compatibilityRegistry(), 'claude').join('\n'), /manual handoff/);
  assert.match(validateWorkflowCompatibility(compatibilityWorkflow('ask'), compatibilityRegistry(), 'claude').join('\n'), /manual handoff/);
});
```

- [ ] **Step 2: Run workflow tests and verify failure**

Run:

```bash
npm run build && node --test test/workflow-generation.test.js
```

Expected: FAIL because `validateWorkflowCompatibility` is not exported.

- [ ] **Step 3: Implement compatibility validation**

Add this to `src/core/workflow-validation.ts`:

```ts
import type { ToolName } from './types.js';

export function validateWorkflowCompatibility(workflow: WorkflowDocument, registry: SkillRegistry, targetTool: ToolName): string[] {
  const errors: string[] = [];
  const skillById = new Map<string, ImportedSkill>(registry.skills.map((skill) => [skill.id, skill]));
  const nodeById = new Map<string, WorkflowNode>(workflow.nodes.map((node) => [node.id, node]));

  for (const node of workflow.nodes) {
    if (!skillById.has(node.skillRef)) errors.push(`node ${node.id} references unknown resource: ${node.skillRef}`);
  }

  for (const edge of workflow.edges) {
    if (edge.mode === 'manual') continue;
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);
    if (!from || !to) continue;
    const fromSkill = skillById.get(from.skillRef);
    const toSkill = skillById.get(to.skillRef);
    if (!fromSkill || !toSkill) continue;

    if (!isResourceCompatibleWithTarget(fromSkill, targetTool) || !isResourceCompatibleWithTarget(toSkill, targetTool)) {
      errors.push(`edge ${edge.id} crosses tool boundaries and must use manual handoff for ${targetTool}`);
    }
  }

  return errors;
}

export function isResourceCompatibleWithTarget(resource: ImportedSkill, targetTool: ToolName): boolean {
  return resource.tool === targetTool || resource.tool === 'manual';
}
```

Update the top import line so `ToolName` is included without duplicating imports.

- [ ] **Step 4: Run workflow tests and verify pass**

Run:

```bash
npm run build && node --test test/workflow-generation.test.js
```

Expected: PASS.

- [ ] **Step 5: Commit compatibility validation**

```bash
git add src/core/workflow-validation.ts test/workflow-generation.test.js
git commit -m "feat: validate workflow tool compatibility"
```

---

## Task 3: Enforce Compatibility in API Validation and Generation

**Files:**
- Modify: `test/server.test.js`
- Modify: `src/server/routes.ts`

- [ ] **Step 1: Add failing server tests**

Append this helper and tests to `test/server.test.js`:

```js
function mixedRegistry(projectDir) {
  return {
    skills: [
      { id: 'claude-review', name: 'review', displayName: 'Review', alias: 'review', tool: 'claude', scope: 'project', sourcePath: projectDir, mainSkill: 'review', subcommands: [], aliasOf: null, promptOverrides: {} },
      { id: 'codex-plan', name: 'plan', displayName: 'Plan', alias: 'plan', tool: 'codex', scope: 'project', sourcePath: projectDir, mainSkill: 'plan', subcommands: [], aliasOf: null, promptOverrides: {} },
    ],
  };
}

function mixedWorkflow(edgeMode) {
  return {
    schemaVersion: 1,
    name: 'mixed',
    displayName: 'Mixed',
    description: '',
    scope: 'project',
    targetTools: ['claude'],
    entry: { default: ['review'], allowExplicitNode: true },
    nodes: [
      { id: 'review', layer: 1, label: 'Review', skillRef: 'claude-review', prompt: '' },
      { id: 'plan', layer: 2, label: 'Plan', skillRef: 'codex-plan', prompt: '' },
    ],
    edges: [{ id: 'review-to-plan', from: 'review', to: 'plan', mode: edgeMode, prompt: '' }],
  };
}

test('workflow validate endpoint rejects cross-tool auto edges', async () => {
  await withServer(async ({ baseUrl, projectDir }) => {
    await jsonFetch(baseUrl, '/api/registry', { method: 'POST', body: mixedRegistry(projectDir) });

    const validate = await jsonFetch(baseUrl, '/api/workflows/mixed/validate', {
      method: 'POST',
      body: mixedWorkflow('auto'),
    });

    assert.equal(validate.response.status, 200);
    assert.match(validate.body.errors.join('\n'), /manual handoff/);
  });
});

test('generate endpoint rejects incompatible auto edges before writing files', async () => {
  await withServer(async ({ baseUrl, projectDir }) => {
    await jsonFetch(baseUrl, '/api/registry', { method: 'POST', body: mixedRegistry(projectDir) });
    await jsonFetch(baseUrl, '/api/workflows/mixed', { method: 'PUT', body: mixedWorkflow('manual') });
    await jsonFetch(baseUrl, '/api/workflows/mixed', { method: 'PUT', body: mixedWorkflow('auto') });

    const generate = await jsonFetch(baseUrl, '/api/workflows/mixed/generate', {
      method: 'POST',
      body: { tool: 'claude', scope: 'project', overwrite: true },
    });

    assert.equal(generate.response.status, 400);
    assert.match(generate.body.error || generate.body.errors.join('\n'), /manual handoff/);
  });
});
```

- [ ] **Step 2: Run server tests and verify failure**

Run:

```bash
npm run build && node --test test/server.test.js
```

Expected: FAIL because routes do not yet include compatibility validation.

- [ ] **Step 3: Update route validation helpers**

In `src/server/routes.ts`, update imports:

```ts
import { deriveWorkflowScope, validateWorkflowCompatibility, validateWorkflowGraph, validateWorkflowResourceScope } from '../core/workflow-validation.js';
```

Add this helper near `handleWorkflow`:

```ts
function validateWorkflowForTargets(workflow: WorkflowDocument, registry: SkillRegistry, targets = workflow.targetTools): string[] {
  return [
    ...validateWorkflowGraph(workflow),
    ...validateWorkflowResourceScope(workflow, registry),
    ...targets.flatMap((target) => validateWorkflowCompatibility(workflow, registry, target)),
  ];
}
```

Replace the existing validation arrays in `PUT` and `validate` actions with:

```ts
const errors = validateWorkflowForTargets(workflow, registry);
```

In the `generate` action, before `generateWorkflowSkill`, add:

```ts
const errors = validateWorkflowForTargets(workflow, registry, [body.tool]);
if (errors.length) {
  sendJson(res, 400, { errors, error: errors.join('; ') });
  return;
}
```

- [ ] **Step 4: Run server tests and verify pass**

Run:

```bash
npm run build && node --test test/server.test.js
```

Expected: PASS.

- [ ] **Step 5: Commit API enforcement**

```bash
git add src/server/routes.ts test/server.test.js
git commit -m "fix: enforce workflow compatibility in API"
```

---

## Task 4: Update Generated Workflow Skill Semantics

**Files:**
- Modify: `test/workflow-generation.test.js`
- Modify: `src/core/skill-generator.ts`

- [ ] **Step 1: Add failing generator assertions**

In the existing `generated workflow skill includes runtime semantics and workflow json` test in `test/workflow-generation.test.js`, add these assertions after the current `manual` assertion:

```js
assert.match(skill, /Host Boundary/);
assert.match(skill, /current host can automatically follow only compatible resources/i);
assert.match(skill, /manual handoff/i);
assert.match(skill, /paste the result back/i);
assert.doesNotMatch(skill, /programmatically invoke another tool/i);
```

- [ ] **Step 2: Run generator test and verify failure**

Run:

```bash
npm run build && node --test test/workflow-generation.test.js
```

Expected: FAIL because generated text lacks host boundary language.

- [ ] **Step 3: Update generated skill text**

In `src/core/skill-generator.ts`, replace the runtime section inside `renderWorkflowSkill` with this expanded text:

```ts
## Host Boundary

This workflow is generated for: ${workflow.targetTools.join(', ')}.
The current host can automatically follow only compatible resources for its own tool and manual resources.
Resources from other tools are manual handoff steps. Do not claim you can programmatically invoke another tool's skill.

When a manual edge reaches a node from another tool:

1. Stop.
2. Tell the user which external tool, resource, and subcommand to run.
3. Tell the user what context to pass into that external step.
4. Ask the user to paste the result back.
5. Continue only after the user provides that result.

## Runtime Contract

1. Read the adjacent \`workflow.json\` before executing.
2. Parse the invocation:
   - \`/${workflow.name}\` starts from the workflow default entry.
   - \`/${workflow.name} <entryAlias>\` starts from the matching entry alias, node id, or subcommand.
${aliases ? `${aliases}\n` : ''}3. Preserve any remaining user text as initial workflow context.
4. Execute compatible nodes by following the referenced skill, command, or subcommand instructions from \`workflow.json\`.
   - Skill resources point at skill directories and may include subcommands.
   - Command resources point at markdown command files; read and follow the referenced command markdown.
5. Before a downstream node runs, apply the edge prompt if present, then the downstream node prompt if present.
6. Edge modes:
   - \`auto\`: continue automatically when it is the only unambiguous compatible next edge.
   - \`ask\`: ask the user before continuing.
   - \`manual\`: skip unless the user explicitly selected or invoked that path. Manual cross-tool edges require handoff.
7. If multiple next edges are possible and no unambiguous policy exists, ask the user which path to take.
8. Do not require or call \`skillflow run\`; this workflow is executed by the current AI agent using these instructions and \`workflow.json\`.
```

Keep frontmatter and `escapeDescription` unchanged.

- [ ] **Step 4: Run generator test and verify pass**

Run:

```bash
npm run build && node --test test/workflow-generation.test.js
```

Expected: PASS.

- [ ] **Step 5: Commit generator semantics**

```bash
git add src/core/skill-generator.ts test/workflow-generation.test.js
git commit -m "fix: clarify generated workflow host boundaries"
```

---

## Task 5: Add UI Compatibility Filtering and Manual Handoff Controls

**Files:**
- Modify: `test/web-assets.test.js`
- Modify: `src/web/index.html`
- Modify: `src/web/app.js`
- Modify: `src/web/styles.css`

- [ ] **Step 1: Add failing web asset assertions**

Append this test to `test/web-assets.test.js`:

```js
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
```

- [ ] **Step 2: Run web asset test and verify failure**

Run:

```bash
npm run build && node --test test/web-assets.test.js
```

Expected: FAIL because the UI does not expose compatibility controls yet.

- [ ] **Step 3: Add incompatible-resource toggle in HTML**

In `src/web/index.html`, inside the workflow resource filters near `workflowScopeFilter`, add:

```html
<label class="compat-toggle">
  <input id="showIncompatibleResources" type="checkbox">
  显示不兼容资源
</label>
<p class="compat-note">跨工具节点只能手动交接。当前宿主无法自动执行另一个工具的 Skill。</p>
```

- [ ] **Step 4: Add UI event listener and filtering logic**

In `src/web/app.js`, add this listener next to the other workflow filter listeners:

```js
document.querySelector('#showIncompatibleResources').addEventListener('change', renderLayerBuilder);
```

Add these helpers near `deriveWorkflowScope`:

```js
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
```

Update `getWorkflowResourceOptions()` so incompatible resources are hidden unless the toggle is enabled:

```js
const showIncompatible = document.querySelector('#showIncompatibleResources')?.checked ?? false;
```

Add this filter before the search filter:

```js
.filter((skill) => showIncompatible || isResourceCompatible(skill))
```

Update the resource card markup in `renderLayerBuilder()` to include compatibility badge:

```js
${!isResourceCompatible(skill) ? '<span class="badge incompatible-badge">需要手动交接</span>' : ''}
```

- [ ] **Step 5: Default cross-tool edges to manual and block auto/ask**

In `connectNodes`, before constructing `edge`, add:

```js
const forcedManual = shouldForceManualEdge(from, to);
const edgeMode = document.querySelector('#edgeMode');
if (forcedManual && edgeMode.value !== 'manual') {
  edgeMode.value = 'manual';
  setStatus('跨工具节点只能手动交接。已将连线模式改为 manual。');
}
```

Then set edge mode from the computed value:

```js
mode: forcedManual ? 'manual' : edgeMode.value,
```

- [ ] **Step 6: Add CSS styling**

Add this to `src/web/styles.css`:

```css
.compat-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
}

.compat-toggle input {
  width: auto;
  min-height: auto;
}

.compat-note {
  flex-basis: 100%;
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}

.incompatible-badge {
  color: var(--warn);
  background: var(--warn-soft);
  border: 1px solid rgb(146 64 14 / 18%);
}
```

- [ ] **Step 7: Run web asset tests and verify pass**

Run:

```bash
npm run build && node --test test/web-assets.test.js
```

Expected: PASS.

- [ ] **Step 8: Commit UI compatibility controls**

```bash
git add src/web/index.html src/web/app.js src/web/styles.css test/web-assets.test.js
git commit -m "feat: show workflow tool compatibility in UI"
```

---

## Task 6: Add README and Sync Planning Docs

**Files:**
- Create: `README.md`
- Modify: `openspec/changes/add-skillflow-workflow-builder/tasks.md`

- [ ] **Step 1: Create README**

Create `README.md` with this content:

```markdown
# Skillflow

Skillflow is a local workflow builder for composing existing Claude, Codex, Cursor, and manual skills into generated workflow skills.

## Install

```bash
npm install
npm run build
```

## Run

```bash
node bin/skillflow.js
```

The command starts a local web UI and prints a URL like:

```text
Skillflow UI: http://127.0.0.1:12345
```

## Test

```bash
npm test
```

## Workflow model

Skillflow stores workflow source as `.skillflow/workflows/<name>/workflow.json` and generates target-tool skill directories containing:

- `SKILL.md`
- `workflow.json`

## Tool compatibility

The generated workflow runs inside one target host: Claude, Codex, or Cursor.

Same-tool nodes can use `auto`, `ask`, or `manual` edges. Manual resources can also be used normally. Nodes from another tool require `manual` handoff.

Example: a Claude workflow can automatically follow Claude and manual resources. If it reaches a Codex resource, the generated skill stops and asks the user to run the Codex step manually, then paste the result back.

Skillflow does not include a `skillflow run` runtime in this version and does not programmatically invoke other tools.
```

- [ ] **Step 2: Sync OpenSpec task status**

In `openspec/changes/add-skillflow-workflow-builder/tasks.md`, mark already implemented items `[x]` where the current code and tests cover them. Add a new section:

```markdown
## 9. Tool compatibility and host boundary

- [ ] 9.1 Strengthen workflow schema validation.
- [ ] 9.2 Add target-specific compatibility validation.
- [ ] 9.3 Reject cross-tool `auto` and `ask` edges.
- [ ] 9.4 Allow cross-tool `manual` handoff.
- [ ] 9.5 Update generated `SKILL.md` host boundary instructions.
- [ ] 9.6 Update UI filtering and incompatible-resource messaging.
- [ ] 9.7 Add tests for compatibility validation and generated handoff semantics.
```

- [ ] **Step 3: Run tests**

Run:

```bash
npm test
```

Expected: PASS.

- [ ] **Step 4: Commit docs**

```bash
git add README.md openspec/changes/add-skillflow-workflow-builder/tasks.md
git commit -m "docs: document skillflow compatibility model"
```

---

## Task 7: Final Verification

**Files:**
- No new files unless earlier tasks require fixes.

- [ ] **Step 1: Run full test suite**

```bash
npm test
```

Expected: PASS, 22+ tests depending on added cases.

- [ ] **Step 2: Run CLI help**

```bash
node bin/skillflow.js --help
```

Expected: help output includes `Skillflow local workflow builder` and the `ui` command.

- [ ] **Step 3: Start local UI smoke server**

```bash
node bin/skillflow.js --host 127.0.0.1 --port 0
```

Expected: output prints `Skillflow UI: http://127.0.0.1:<port>`.

Stop the server with Ctrl+C after confirming the URL appears.

- [ ] **Step 4: Optional browser smoke check**

Open the printed URL and verify:

```text
1. 工作台 loads.
2. 工作流构建 has target tool selector.
3. 显示不兼容资源 toggle appears.
4. Compatibility copy says 跨工具节点只能手动交接。
```

- [ ] **Step 5: Commit any verification fixes**

If verification required fixes:

```bash
git add <changed-files>
git commit -m "fix: address compatibility verification issues"
```

If no fixes were needed, do not create an empty commit.

---

## Self-Review

### Spec coverage

- Host boundary: Task 4.
- Compatibility rules: Task 2 and Task 3.
- Schema validation: Task 1.
- UI filtering and manual handoff: Task 5.
- API behavior: Task 3.
- Generated skill behavior: Task 4.
- Tests: Tasks 1-5 and Task 7.
- P2 docs/planning: Task 6.

### Not implemented in this plan

- Splitting `src/web/app.js`: deferred because P1 semantics should land first and the current file already contains the affected logic.
- Workflow delete: deferred because it is independent of tool compatibility.
- Full Playwright/browser automation: listed as optional smoke check; add a separate plan if the project adopts a browser test runner.
- Duplicate command/output path detection: deferred because overwrite protection already exists and this is independent from host-boundary honesty.

### Risk notes

- The UI still has a large `app.js`. Keep Task 5 focused. Do not mix refactoring with compatibility behavior.
- Server validation must run before generation writes files. This is the user-safety gate.
- Generated copy must avoid claiming cross-tool programmatic invocation.
