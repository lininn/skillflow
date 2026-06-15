import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

function makeTempDir() {
  return mkdtempSync(path.join(os.tmpdir(), 'skillflow-recovery-'));
}

function runState(overrides = {}) {
  return {
    schemaVersion: 1,
    workflowId: 'workflow-1',
    workflowVersion: '1',
    workflowHash: 'sha256:workflow',
    runId: 'run-1',
    status: 'needs_input',
    completedNodeIds: [],
    currentNodeId: 'node-a',
    nextNodeId: null,
    pending: {
      nodes: ['node-a'],
      tasks: [
        {
          id: 'task-a',
          nodeId: 'node-a',
          status: 'ready',
          priority: 1,
          createdAt: '2026-06-09T00:00:00.000Z',
          summary: 'Resume node A',
        },
      ],
    },
    dependencyRefs: [],
    artifactRefs: [],
    lastHandoff: null,
    failure: null,
    recovery: {
      loadPolicy: 'declared_dependencies_only',
      maxSummaryTokensPerArtifact: 600,
      maxTotalRecoveryTokens: 3000,
      maxArtifactsLoaded: 5,
      maxDependencyDepth: 2,
    },
    ...overrides,
  };
}

test('recovery schema validates run state and rejects invalid statuses', async () => {
  const { validateWorkflowRunState } = await import('../dist/core/schema.js');

  assert.deepEqual(validateWorkflowRunState(runState()), []);
  assert.match(validateWorkflowRunState(runState({ status: 'unknown' })).join('\n'), /status is invalid/);
  assert.match(
    validateWorkflowRunState(
      runState({ pending: { nodes: ['node-a'], tasks: [{ id: 'task-a', nodeId: 'node-a', status: 'unknown', summary: 'Bad' }] } }),
    ).join('\n'),
    /pending\.tasks\[0\]\.status is invalid/,
  );
});

test('recovery storage paths and run index rebuild use compact state only', async () => {
  const { recoveryPaths, writeWorkflowRunState, rebuildWorkflowRunIndex } = await import('../dist/core/workflow-recovery.js');
  const root = makeTempDir();

  try {
    const paths = recoveryPaths(root, 'run-1');
    assert.equal(paths.runState, path.join(root, 'runs', 'run-1', 'state.json'));
    assert.equal(paths.runIndex, path.join(root, 'runs', 'index.json'));

    writeWorkflowRunState(root, runState());
    writeWorkflowRunState(root, runState({ runId: 'run-2', status: 'completed', currentNodeId: 'node-b' }));

    const index = rebuildWorkflowRunIndex(root);
    assert.deepEqual(index.activeRunIds, ['run-1']);
    assert.deepEqual(index.runs.map((run) => run.runId), ['run-1', 'run-2']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('run selection auto-selects one active run and returns candidates for many', async () => {
  const { selectRecoverableRun } = await import('../dist/core/workflow-recovery.js');

  assert.deepEqual(
    selectRecoverableRun({ activeRunIds: ['run-1'], runs: [{ runId: 'run-1', workflowId: 'workflow-1', status: 'paused', updatedAt: '2026-06-09T00:00:00.000Z' }] }),
    { kind: 'selected', runId: 'run-1' },
  );

  const selection = selectRecoverableRun({
    activeRunIds: ['run-1', 'run-2'],
    runs: [
      { runId: 'run-1', workflowId: 'workflow-1', status: 'paused', updatedAt: '2026-06-09T00:00:00.000Z' },
      { runId: 'run-2', workflowId: 'workflow-2', status: 'needs_input', updatedAt: '2026-06-09T00:00:01.000Z' },
    ],
  });

  assert.equal(selection.kind, 'needs_user_choice');
  assert.deepEqual(selection.candidates.map((candidate) => candidate.runId), ['run-1', 'run-2']);
});

test('task selection uses deterministic ordering and reports current node repairs', async () => {
  const { detectCurrentNodeRepair, selectPendingTask } = await import('../dist/core/workflow-recovery.js');
  const state = runState({
    currentNodeId: 'display-only',
    pending: {
      nodes: ['node-a', 'node-b'],
      tasks: [
        { id: 'task-low', nodeId: 'node-b', status: 'ready', priority: 1, dependencyDepth: 0, createdAt: '2026-06-09T00:00:00.000Z', summary: 'Low' },
        { id: 'task-high', nodeId: 'node-a', status: 'ready', priority: 5, dependencyDepth: 2, createdAt: '2026-06-09T00:00:01.000Z', summary: 'High' },
      ],
    },
  });

  assert.deepEqual(detectCurrentNodeRepair(state), { expectedNodeIds: ['node-a', 'node-b'], actualNodeId: 'display-only' });
  assert.deepEqual(selectPendingTask(state, ['node-b', 'node-a']), { kind: 'selected', taskId: 'task-high' });
});

test('context hydration loads declared artifact summaries within budget', async () => {
  const { hydrateRecoveryContext } = await import('../dist/core/workflow-recovery.js');
  const root = makeTempDir();

  try {
    const summaryPath = path.join(root, 'runs', 'run-1', 'artifacts', 'artifact-1.summary.md');
    mkdirSync(path.dirname(summaryPath), { recursive: true });
    writeFileSync(summaryPath, 'Short summary for recovery.\n');

    const result = hydrateRecoveryContext(root, runState({
      artifactRefs: [{ id: 'artifact-1', kind: 'summary', summaryPath: 'artifacts/artifact-1.summary.md', hash: 'sha256:artifact' }],
    }), 'task-a');

    assert.equal(result.kind, 'hydrated');
    assert.equal(result.manifest.totalTokensEstimate > 0, true);
    assert.deepEqual(result.manifest.loaded.map((entry) => entry.ref), ['artifact:artifact-1']);
    assert.match(readFileSync(summaryPath, 'utf8'), /Short summary/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('context hydration refuses to exceed artifact count budget', async () => {
  const { hydrateRecoveryContext } = await import('../dist/core/workflow-recovery.js');
  const root = makeTempDir();

  try {
    const state = runState({
      recovery: { loadPolicy: 'declared_dependencies_only', maxSummaryTokensPerArtifact: 600, maxTotalRecoveryTokens: 3000, maxArtifactsLoaded: 0, maxDependencyDepth: 2 },
      artifactRefs: [{ id: 'artifact-1', kind: 'summary', summaryPath: 'artifacts/artifact-1.summary.md' }],
    });

    assert.deepEqual(hydrateRecoveryContext(root, state, 'task-a'), {
      kind: 'budget_exceeded',
      reason: 'artifact count exceeds recovery budget',
      requiredApproval: true,
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('workflow compatibility detects matching, recovering, and blocked states', async () => {
  const { checkWorkflowCompatibility } = await import('../dist/core/workflow-recovery.js');
  const state = runState({ workflowHash: 'sha256:old', pending: { nodes: ['node-a'], tasks: [{ id: 'task-a', nodeId: 'node-a', status: 'ready', summary: 'A' }] } });

  assert.deepEqual(checkWorkflowCompatibility({ ...state, workflowHash: 'sha256:current' }, 'sha256:current', ['node-a']), { kind: 'compatible' });
  assert.deepEqual(checkWorkflowCompatibility(state, 'sha256:new', ['node-a']), { kind: 'recovering' });
  assert.deepEqual(checkWorkflowCompatibility(state, 'sha256:new', ['node-b']), { kind: 'blocked', missingNodeIds: ['node-a'] });
});
