import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

function tmp() {
  return mkdtempSync(path.join(os.tmpdir(), 'skillflow-workflow-'));
}

function sampleWorkflow(overrides = {}) {
  return {
    schemaVersion: 1,
    name: 'aaa',
    displayName: 'AAA',
    description: 'Demo workflow',
    scope: 'project',
    targetTools: ['codex'],
    entry: { default: ['requirements'], allowExplicitNode: true },
    nodes: [
      {
        id: 'requirements',
        layer: 1,
        label: 'Requirements',
        skillRef: 'codex-global-openflow',
        subcommand: 'proposal',
        entryAlias: 'a1',
        prompt: 'Keep requirements concise.',
      },
      {
        id: 'spec',
        layer: 2,
        label: 'Spec',
        skillRef: 'codex-global-openflow',
        subcommand: 'spec',
        prompt: '',
      },
      {
        id: 'review',
        layer: 3,
        label: 'Review',
        skillRef: 'codex-global-code-review',
        prompt: '',
      },
    ],
    edges: [
      {
        id: 'requirements-to-spec',
        from: 'requirements',
        to: 'spec',
        mode: 'auto',
        prompt: 'Convert requirements into spec input.',
      },
      {
        id: 'spec-to-review',
        from: 'spec',
        to: 'review',
        mode: 'ask',
        prompt: '',
      },
    ],
    ...overrides,
  };
}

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

test('workflow validation accepts forward layered DAG and rejects invalid edges', async () => {
  const { validateWorkflowGraph } = await import('../dist/core/workflow-validation.js');

  assert.deepEqual(validateWorkflowGraph(sampleWorkflow()), []);

  assert.match(
    validateWorkflowGraph(sampleWorkflow({
      edges: [{ id: 'bad', from: 'requirements', to: 'requirements', mode: 'auto', prompt: '' }],
    }))[0],
    /same layer/,
  );
  assert.match(
    validateWorkflowGraph(sampleWorkflow({
      edges: [{ id: 'bad', from: 'spec', to: 'requirements', mode: 'auto', prompt: '' }],
    }))[0],
    /backward/,
  );
  assert.match(
    validateWorkflowGraph(sampleWorkflow({
      edges: [{ id: 'bad', from: 'missing', to: 'spec', mode: 'auto', prompt: '' }],
    }))[0],
    /unknown node/,
  );
  assert.match(
    validateWorkflowGraph(sampleWorkflow({
      edges: [
        { id: 'requirements-to-spec', from: 'requirements', to: 'spec', mode: 'auto', prompt: '' },
        { id: 'requirements-to-spec-copy', from: 'requirements', to: 'spec', mode: 'ask', prompt: '' },
      ],
    })).join('\n'),
    /duplicate edge from requirements to spec/,
  );
});

test('workflow validation rejects cycles even when layers are inconsistent', async () => {
  const { validateWorkflowGraph } = await import('../dist/core/workflow-validation.js');
  const workflow = sampleWorkflow({
    nodes: [
      { id: 'a', layer: 1, label: 'A', skillRef: 'a', prompt: '' },
      { id: 'b', layer: 2, label: 'B', skillRef: 'b', prompt: '' },
      { id: 'c', layer: 3, label: 'C', skillRef: 'c', prompt: '' },
    ],
    edges: [
      { id: 'a-b', from: 'a', to: 'b', mode: 'auto', prompt: '' },
      { id: 'b-c', from: 'b', to: 'c', mode: 'auto', prompt: '' },
      { id: 'c-a', from: 'c', to: 'a', mode: 'manual', prompt: '' },
    ],
  });

  assert.ok(validateWorkflowGraph(workflow).some((error) => /cycle|backward/.test(error)));
});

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

test('generated workflow skill includes runtime semantics and workflow json', async () => {
  const { generateWorkflowSkill } = await import('../dist/core/skill-generator.js');
  const dir = tmp();

  try {
    const result = generateWorkflowSkill({
      workflow: sampleWorkflow(),
      projectDir: dir,
      scope: 'project',
      tool: 'codex',
      overwrite: false,
    });

    assert.equal(result.status, 'generated');
    assert.equal(result.skillDir, path.join(dir, '.codex/skills/aaa'));
    assert.equal(existsSync(path.join(result.skillDir, 'SKILL.md')), true);
    assert.equal(existsSync(path.join(result.skillDir, 'workflow.json')), true);

    const skill = readFileSync(path.join(result.skillDir, 'SKILL.md'), 'utf8');
    assert.match(skill, /Read the adjacent `workflow\.json`/);
    assert.match(skill, /\/aaa a1/);
    assert.match(skill, /auto/);
    assert.match(skill, /ask/);
    assert.match(skill, /manual/);
    assert.match(skill, /outer Skillflow workflow is the controlling authority/);
    assert.match(skill, /higher priority than any downstream step/i);
    assert.match(skill, /Do not continue into that resource's own recommended next skill/i);
    assert.match(skill, /return to this workflow contract/i);
    assert.match(skill, /Edge modes are evaluated only by this outer workflow/i);
    assert.match(skill, /auto`: after the current node completes, return to `workflow\.json`/i);
    assert.match(skill, /manual`: stop after the current node/i);
    assert.match(skill, /Host Boundary/);
    assert.match(skill, /current host can automatically follow only compatible resources/i);
    assert.match(skill, /manual handoff/i);
    assert.match(skill, /paste the result back/i);
    assert.match(skill, /Context Recovery/);
    assert.match(skill, /\.skillflow\/runs\/index\.json/);
    assert.match(skill, /pending\.tasks/);
    assert.match(skill, /specific missing input/i);
    assert.match(skill, /Never load all runs, all checkpoints, all artifacts/i);
    assert.match(skill, /not part of the Skillflow runtime contract/i);
    const crossToolAutoInvokeRisk = new RegExp(
      ['programmatically', 'invoke', 'another', 'tool'].join('\\s+'),
      'i',
    );
    assert.doesNotMatch(skill, crossToolAutoInvokeRisk);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('generated workflow skill requires user choice when multiple default entries exist', async () => {
  const { generateWorkflowSkill } = await import('../dist/core/skill-generator.js');
  const dir = tmp();

  try {
    const result = generateWorkflowSkill({
      workflow: sampleWorkflow({ entry: { default: ['requirements', 'spec'], allowExplicitNode: true } }),
      projectDir: dir,
      scope: 'project',
      tool: 'codex',
      overwrite: false,
    });

    const skill = readFileSync(path.join(result.skillDir, 'SKILL.md'), 'utf8');
    assert.match(skill, /If `workflow\.entry\.default` contains multiple nodes, stop before running any node/i);
    assert.match(skill, /ask the user to choose one entry/i);
    assert.match(skill, /Do not choose the first default node automatically/i);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('generator protects existing target directory unless overwrite is explicit', async () => {
  const { generateWorkflowSkill } = await import('../dist/core/skill-generator.js');
  const dir = tmp();
  const skillDir = path.join(dir, '.codex/skills/aaa');

  try {
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(path.join(skillDir, 'SKILL.md'), 'existing');

    const blocked = generateWorkflowSkill({
      workflow: sampleWorkflow(),
      projectDir: dir,
      scope: 'project',
      tool: 'codex',
      overwrite: false,
    });
    assert.equal(blocked.status, 'exists');

    const overwritten = generateWorkflowSkill({
      workflow: sampleWorkflow(),
      projectDir: dir,
      scope: 'project',
      tool: 'codex',
      overwrite: true,
    });
    assert.equal(overwritten.status, 'generated');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
