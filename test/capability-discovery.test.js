import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

function makeTempDir() {
  return mkdtempSync(path.join(os.tmpdir(), 'skillflow-capabilities-'));
}

test('capability discovery runs only enabled adapters and chooses highest precedence resource', async () => {
  const { discoverCapabilityResources } = await import('../dist/core/resource-discovery.js');
  const low = adapter('low', [resource({ id: 'example.tool.run', source: { type: 'cli-help', adapter: 'low', precedence: 20 }, confidence: 'cli-help' })]);
  const high = adapter('high', [resource({ id: 'example.tool.run', source: { type: 'manual', adapter: 'high', precedence: 90 }, confidence: 'manual' })]);
  const disabled = adapter('disabled', [resource({ id: 'disabled.tool.run', source: { type: 'manual', adapter: 'disabled', precedence: 100 } })]);

  const registry = await discoverCapabilityResources(
    { homeDir: '/home/user', projectDir: '/repo', enabledAdapters: ['low', 'high'], cliAllowlist: [], includeUserHomeSources: false },
    [low, high, disabled],
  );

  assert.equal(registry.schemaVersion, 2);
  assert.deepEqual(registry.resources.map((item) => item.id), ['example.tool.run']);
  assert.equal(registry.resources[0].source.adapter, 'high');
});

test('capability discovery breaks precedence ties by confidence', async () => {
  const { discoverCapabilityResources } = await import('../dist/core/resource-discovery.js');
  const docs = adapter('docs', [resource({ id: 'example.tie', source: { type: 'profile', adapter: 'docs', precedence: 70 }, confidence: 'docs' })]);
  const source = adapter('source', [resource({ id: 'example.tie', source: { type: 'declared-command', adapter: 'source', precedence: 70 }, confidence: 'source' })]);

  const registry = await discoverCapabilityResources(
    { homeDir: '/home/user', projectDir: '/repo', enabledAdapters: ['docs', 'source'], cliAllowlist: [], includeUserHomeSources: false },
    [docs, source],
  );

  assert.equal(registry.resources[0].source.adapter, 'source');
});

test('skillflow metadata adapter reads project imports by default and home imports only when enabled', async () => {
  const { discoverCapabilityResources } = await import('../dist/core/resource-discovery.js');
  const { skillflowMetadataAdapter } = await import('../dist/core/adapters/skillflow-metadata.js');
  const projectDir = makeTempDir();
  const homeDir = makeTempDir();

  try {
    writeCapability(projectDir, 'project-resource', 'project.cli.run');
    writeCapability(homeDir, 'home-resource', 'home.cli.run');

    const projectOnly = await discoverCapabilityResources(
      { homeDir, projectDir, enabledAdapters: ['skillflow-metadata'], cliAllowlist: [], includeUserHomeSources: false },
      [skillflowMetadataAdapter],
    );
    assert.deepEqual(projectOnly.resources.map((item) => item.id), ['project.cli.run']);

    const withHome = await discoverCapabilityResources(
      { homeDir, projectDir, enabledAdapters: ['skillflow-metadata'], cliAllowlist: [], includeUserHomeSources: true },
      [skillflowMetadataAdapter],
    );
    assert.deepEqual(withHome.resources.map((item) => item.id).sort(), ['home.cli.run', 'project.cli.run']);
  } finally {
    rmSync(projectDir, { recursive: true, force: true });
    rmSync(homeDir, { recursive: true, force: true });
  }
});

function adapter(id, resources) {
  return {
    id,
    async discover() {
      return resources;
    },
  };
}

function writeCapability(root, folder, id) {
  const dir = path.join(root, '.skillflow/imported-skills', folder);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'skillflow.json'), JSON.stringify({ schemaVersion: 2, resources: [resource({ id })] }));
}

function resource(overrides = {}) {
  return {
    id: 'example.cli.run',
    kind: 'local-cli-command',
    displayName: 'Example Run',
    description: 'Run an example command.',
    source: { type: 'skillflow-json', adapter: 'test', precedence: 100 },
    entrypoints: [{ id: 'default', kind: 'cli', commandTemplate: 'example run' }],
    artifacts: { consumes: [], produces: [{ id: 'result', type: 'text', required: true }] },
    policy: {
      automation: 'ask',
      sideEffect: 'none',
      approvalRequired: false,
      requiresHumanInput: false,
      requiresHosts: [{ host: 'local', surface: 'shell' }],
      requiresTools: [],
    },
    confidence: 'source',
    ...overrides,
  };
}
