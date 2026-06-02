import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

test('storage roots resolve global and project scopes', async () => {
  const { resolveStorageRoot } = await import('../dist/core/storage.js');
  const projectDir = '/tmp/skillflow-project';

  assert.equal(resolveStorageRoot({ scope: 'project', projectDir }), path.join(projectDir, '.skillflow'));
  assert.equal(resolveStorageRoot({ scope: 'global', projectDir }), path.join(os.homedir(), '.skillflow'));
});

test('JSON helpers roundtrip data and return defaults for missing files', async () => {
  const { readJsonFile, writeJsonFile } = await import('../dist/core/json.js');
  const dir = mkdtempSync(path.join(os.tmpdir(), 'skillflow-json-'));
  const file = path.join(dir, 'nested', 'data.json');

  try {
    assert.deepEqual(readJsonFile(file, { empty: true }), { empty: true });

    writeJsonFile(file, { name: 'aaa', count: 2 });

    assert.deepEqual(readJsonFile(file, {}), { name: 'aaa', count: 2 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('workflow schema rejects invalid edge modes and missing required fields', async () => {
  const { validateWorkflowDocument } = await import('../dist/core/schema.js');
  const validWorkflow = validWorkflowFixture();

  assert.deepEqual(validateWorkflowDocument(validWorkflow), []);
  assert.match(validateWorkflowDocument({ ...validWorkflow, name: '' })[0], /name/);
  assert.match(
    validateWorkflowDocument({
      ...validWorkflow,
      edges: [{ id: 'bad', from: 'requirements', to: 'spec', mode: 'sometimes', prompt: '' }],
    })[0],
    /edge mode/,
  );
});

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
