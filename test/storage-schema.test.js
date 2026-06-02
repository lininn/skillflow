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
  const validWorkflow = {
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
