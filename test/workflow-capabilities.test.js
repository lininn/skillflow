import assert from 'node:assert/strict';
import { test } from 'node:test';

test('workflow capability validation rejects missing resource and entrypoint references', async () => {
  const { validateWorkflowCapabilities } = await import('../dist/core/workflow-validation.js');
  const workflow = capabilityWorkflow({ nodes: [{ ...node('proposal'), resourceRef: 'missing.resource' }] });

  const errors = validateWorkflowCapabilities(workflow, capabilityRegistry(), { host: 'claude-code', surface: 'slash-command' }).join('\n');

  assert.match(errors, /node proposal references unknown capability: missing.resource/);
  assert.match(validateWorkflowCapabilities(capabilityWorkflow({ nodes: [{ ...node('proposal'), entrypointRef: 'missing' }] }), capabilityRegistry(), { host: 'claude-code', surface: 'slash-command' }).join('\n'), /unknown entrypoint: missing/);
});

test('workflow capability validation rejects unsafe automatic edges', async () => {
  const { validateWorkflowCapabilities } = await import('../dist/core/workflow-validation.js');

  assert.match(
    validateWorkflowCapabilities(
      capabilityWorkflow({ nodes: [node('proposal'), node('manual')], edges: [{ id: 'proposal-to-manual', from: 'proposal', to: 'manual', mode: 'auto', prompt: '' }] }),
      capabilityRegistry(),
      { host: 'claude-code', surface: 'slash-command' },
    ).join('\n'),
    /cannot auto-enter manual capability: manual.resource/,
  );

  assert.match(
    validateWorkflowCapabilities(
      capabilityWorkflow({ nodes: [node('proposal'), node('archive')], edges: [{ id: 'proposal-to-archive', from: 'proposal', to: 'archive', mode: 'auto', prompt: '' }] }),
      capabilityRegistry(),
      { host: 'claude-code', surface: 'slash-command' },
    ).join('\n'),
    /requires ask or manual edge for side effect: filesystem-write/,
  );
});

test('workflow capability validation checks host surface and artifact flow', async () => {
  const { validateWorkflowCapabilities } = await import('../dist/core/workflow-validation.js');
  const registry = capabilityRegistry();

  assert.match(
    validateWorkflowCapabilities(capabilityWorkflow(), registry, { host: 'codex', surface: 'skill' }).join('\n'),
    /not compatible with target host codex\/skill/,
  );

  const brokenArtifactWorkflow = capabilityWorkflow({ nodes: [node('validate')] });
  assert.match(
    validateWorkflowCapabilities(brokenArtifactWorkflow, registry, { host: 'local', surface: 'shell' }).join('\n'),
    /requires missing artifact: openspec-change/,
  );
});

test('neutral workflow runtime describes capability entrypoint semantics', async () => {
  const { renderWorkflowRuntime } = await import('../dist/core/workflow-runtime.js');
  const runtime = renderWorkflowRuntime(capabilityWorkflow(), capabilityRegistry());

  assert.match(runtime, /assistant-command entrypoints are instructions for assistant slash-command surfaces/);
  assert.match(runtime, /cli entrypoints are command templates and not automatic permission/);
  assert.match(runtime, /manual entrypoints stop and require a result matching expectedResult/);
  assert.match(runtime, /workflow edge mode owns next-step selection/);
});

function capabilityWorkflow(overrides = {}) {
  return {
    schemaVersion: 1,
    name: 'capability-flow',
    displayName: 'Capability Flow',
    description: 'Capability workflow',
    scope: 'project',
    targetTools: ['claude'],
    entry: { default: ['proposal'], allowExplicitNode: true },
    nodes: [node('proposal'), node('validate')],
    edges: [{ id: 'proposal-to-validate', from: 'proposal', to: 'validate', mode: 'ask', prompt: '' }],
    ...overrides,
  };
}

function node(kind) {
  const map = {
    proposal: { id: 'proposal', layer: 1, label: 'Proposal', skillRef: 'legacy-proposal', resourceRef: 'opsx.assistant.propose', entrypointRef: 'default', prompt: '' },
    validate: { id: 'validate', layer: 2, label: 'Validate', skillRef: 'legacy-validate', resourceRef: 'openspec.cli.validate', entrypointRef: 'strict', prompt: '' },
    manual: { id: 'manual', layer: 2, label: 'Manual', skillRef: 'legacy-manual', resourceRef: 'manual.resource', entrypointRef: 'default', prompt: '' },
    archive: { id: 'archive', layer: 2, label: 'Archive', skillRef: 'legacy-archive', resourceRef: 'openspec.cli.archive', entrypointRef: 'yes', prompt: '' },
  };
  return map[kind];
}

function capabilityRegistry() {
  return {
    schemaVersion: 2,
    resources: [
      resource({
        id: 'opsx.assistant.propose',
        kind: 'assistant-workflow',
        entrypoints: [{ id: 'default', kind: 'assistant-command', commandName: '/opsx:propose' }],
        artifacts: { consumes: [{ id: 'idea', type: 'text', required: true }], produces: [{ id: 'openspec-change', type: 'directory', required: true }] },
        policy: { automation: 'ask', sideEffect: 'filesystem-write', approvalRequired: true, requiresHumanInput: true, requiresHosts: [{ host: 'claude-code', surface: 'slash-command' }], requiresTools: [] },
      }),
      resource({
        id: 'openspec.cli.validate',
        kind: 'local-cli-command',
        entrypoints: [{ id: 'strict', kind: 'cli', commandTemplate: 'openspec validate <item> --strict' }],
        artifacts: { consumes: [{ id: 'openspec-change', type: 'directory', required: true }], produces: [{ id: 'validation-result', type: 'text', required: true }] },
        policy: { automation: 'auto', sideEffect: 'none', approvalRequired: false, requiresHumanInput: false, requiresHosts: [{ host: 'local', surface: 'shell' }, { host: 'claude-code', surface: 'slash-command' }], requiresTools: [{ name: 'openspec', availability: 'required' }] },
      }),
      resource({
        id: 'manual.resource',
        kind: 'manual-external-step',
        entrypoints: [{ id: 'default', kind: 'manual', instructions: 'Run external step.', expectedResult: 'Paste the result.' }],
        policy: { automation: 'manual', sideEffect: 'external-service', approvalRequired: true, requiresHumanInput: true, requiresHosts: [{ host: 'manual', surface: 'human' }], requiresTools: [] },
      }),
      resource({
        id: 'openspec.cli.archive',
        kind: 'local-cli-command',
        entrypoints: [{ id: 'yes', kind: 'cli', commandTemplate: 'openspec archive <change> --yes' }],
        artifacts: { consumes: [{ id: 'openspec-change', type: 'directory', required: true }], produces: [{ id: 'archived-change', type: 'directory', required: true }] },
        policy: { automation: 'ask', sideEffect: 'filesystem-write', approvalRequired: true, requiresHumanInput: false, requiresHosts: [{ host: 'local', surface: 'shell' }, { host: 'claude-code', surface: 'slash-command' }], requiresTools: [{ name: 'openspec', availability: 'required' }] },
      }),
    ],
  };
}

function resource(overrides = {}) {
  return {
    id: 'example.resource',
    kind: 'local-cli-command',
    displayName: 'Example',
    description: 'Example resource.',
    source: { type: 'manual', adapter: 'test', precedence: 90 },
    entrypoints: [{ id: 'default', kind: 'cli', commandTemplate: 'example' }],
    artifacts: { consumes: [], produces: [{ id: 'result', type: 'opaque', required: false }] },
    policy: { automation: 'ask', sideEffect: 'none', approvalRequired: false, requiresHumanInput: false, requiresHosts: [{ host: 'local', surface: 'shell' }], requiresTools: [] },
    confidence: 'manual',
    ...overrides,
  };
}
