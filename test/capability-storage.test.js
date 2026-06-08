import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

test('capability storage reads empty registry and persists versioned registry', async () => {
  const { capabilityRegistryPath, readCapabilityRegistry, writeCapabilityRegistry } = await import('../dist/core/capability-storage.js');
  const root = makeTempDir();

  try {
    assert.deepEqual(readCapabilityRegistry(root), { schemaVersion: 2, resources: [] });

    const registry = { schemaVersion: 2, resources: [capabilityResource()] };
    writeCapabilityRegistry(root, registry);

    assert.equal(capabilityRegistryPath(root), path.join(root, 'capabilities', 'index.json'));
    assert.deepEqual(readCapabilityRegistry(root), registry);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('legacy skill registry normalizes to capability registry without deleting legacy file', async () => {
  const { registryPath, writeSkillRegistry } = await import('../dist/core/storage.js');
  const { migrateSkillRegistryToCapabilities } = await import('../dist/core/capability-storage.js');
  const root = makeTempDir();
  const legacy = {
    skills: [
      {
        id: 'manual-project-openflow',
        kind: 'skill',
        name: 'openflow',
        displayName: 'OpenFlow',
        alias: 'openflow',
        tool: 'manual',
        scope: 'project',
        sourcePath: '/repo/.claude/skills/openflow',
        mainSkill: 'openflow',
        subcommands: [{ name: 'spec', displayName: 'Spec', prompt: 'Write specs.' }],
        aliasOf: null,
        promptOverrides: { spec: 'Use OpenSpec.' },
      },
      {
        id: 'claude-project-command-opsx-propose',
        kind: 'command',
        name: 'opsx/propose',
        displayName: 'OPSX Propose',
        alias: 'opsx/propose',
        tool: 'claude',
        scope: 'project',
        sourcePath: '/repo/.claude/commands/opsx/propose.md',
        commandName: 'opsx/propose',
        mainSkill: 'opsx/propose',
        subcommands: [],
        aliasOf: null,
        promptOverrides: {},
      },
    ],
  };

  try {
    writeSkillRegistry(root, legacy);
    const registry = migrateSkillRegistryToCapabilities(root);

    assert.equal(existsSync(registryPath(root)), true);
    assert.match(readFileSync(registryPath(root), 'utf8'), /manual-project-openflow/);
    assert.deepEqual(registry.resources.map((resource) => resource.id), ['legacy.claude-project-command-opsx-propose', 'legacy.manual-project-openflow']);
    assert.equal(registry.resources[0].kind, 'assistant-slash-command');
    assert.equal(registry.resources[0].entrypoints[0].kind, 'assistant-command');
    assert.equal(registry.resources[1].kind, 'skill');
    assert.equal(registry.resources[1].entrypoints[0].kind, 'skill');
    assert.equal(registry.resources[1].entrypoints[0].subcommand, 'spec');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function makeTempDir() {
  return mkdtempSync(path.join(os.tmpdir(), 'skillflow-capability-storage-'));
}

function capabilityResource() {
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
  };
}
