import assert from 'node:assert/strict';
import { test } from 'node:test';

test('capability registry schema accepts versioned resources with discriminated entrypoints', async () => {
  const { validateCapabilityRegistry } = await import('../dist/core/schema.js');

  assert.deepEqual(validateCapabilityRegistry(validCapabilityRegistry()), []);
});

test('capability registry schema rejects invalid resource and entrypoint shapes', async () => {
  const { validateCapabilityRegistry } = await import('../dist/core/schema.js');
  const registry = validCapabilityRegistry();
  const invalid = {
    ...registry,
    schemaVersion: 1,
    resources: [
      {
        ...registry.resources[0],
        id: '',
        entrypoints: [{ id: 'mixed', kind: 'cli', commandTemplate: 'tool --help', commandName: '/bad' }],
        policy: { ...registry.resources[0].policy, automation: 'sometimes', requiresHosts: [] },
      },
    ],
  };

  const errors = validateCapabilityRegistry(invalid).join('\n');

  assert.match(errors, /schemaVersion must be 2/);
  assert.match(errors, /resource id is required/);
  assert.match(errors, /entrypoints\[0\].commandName is not allowed for cli/);
  assert.match(errors, /policy\.automation is invalid/);
  assert.match(errors, /policy\.requiresHosts must contain at least one host/);
});

test('capability registry schema rejects missing artifact identifiers and source evidence', async () => {
  const { validateCapabilityRegistry } = await import('../dist/core/schema.js');
  const registry = validCapabilityRegistry();
  const invalid = {
    ...registry,
    resources: [
      {
        ...registry.resources[1],
        source: { type: 'cli-help', adapter: 'openspec-cli', precedence: 1.5 },
        artifacts: {
          consumes: [{ id: '', type: 'path', required: true }],
          produces: [{ id: 'result', type: 'mystery', required: true }],
        },
      },
    ],
  };

  const errors = validateCapabilityRegistry(invalid).join('\n');

  assert.match(errors, /source\.precedence must be an integer/);
  assert.match(errors, /artifacts\.consumes\[0\]\.id is required/);
  assert.match(errors, /artifacts\.produces\[0\]\.type is invalid/);
});

function validCapabilityRegistry() {
  return {
    schemaVersion: 2,
    resources: [
      {
        id: 'opsx.assistant.propose',
        kind: 'assistant-workflow',
        displayName: 'OPSX Propose',
        description: 'Create an OpenSpec-style proposal using the OPSX assistant workflow.',
        source: { type: 'profile', adapter: 'opsx', profile: 'core', precedence: 80 },
        entrypoints: [{ id: 'default', kind: 'assistant-command', commandName: '/opsx:propose' }],
        artifacts: {
          consumes: [{ id: 'idea', type: 'text', required: true }],
          produces: [{ id: 'openspec-change', type: 'directory', required: true }],
        },
        policy: {
          automation: 'ask',
          sideEffect: 'filesystem-write',
          approvalRequired: true,
          requiresHumanInput: true,
          requiresHosts: [{ host: 'claude-code', surface: 'slash-command' }],
          requiresTools: [],
        },
        confidence: 'docs',
      },
      {
        id: 'openspec.cli.validate',
        kind: 'local-cli-command',
        displayName: 'OpenSpec Validate',
        description: 'Validate OpenSpec artifacts with strict checks.',
        source: { type: 'cli-help', adapter: 'openspec-cli', command: 'openspec --help', precedence: 20 },
        entrypoints: [{ id: 'strict', kind: 'cli', commandTemplate: 'openspec validate <item> --strict' }],
        artifacts: {
          consumes: [{ id: 'openspec-change-or-spec', type: 'path', required: true }],
          produces: [{ id: 'validation-result', type: 'text', required: true }],
        },
        policy: {
          automation: 'auto',
          sideEffect: 'none',
          approvalRequired: false,
          requiresHumanInput: false,
          requiresHosts: [{ host: 'local', surface: 'shell' }],
          requiresTools: [{ name: 'openspec', availability: 'required' }],
        },
        confidence: 'cli-help',
      },
    ],
  };
}
