import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

function sampleWorkflow() {
  return {
    schemaVersion: 1,
    name: 'aaa',
    displayName: 'AAA',
    description: 'Demo workflow',
    scope: 'project',
    targetTools: ['codex'],
    entry: { default: ['requirements'], allowExplicitNode: true },
    nodes: [
      { id: 'requirements', layer: 1, label: 'Requirements', skillRef: 'skill-1', entryAlias: 'a1', prompt: '' },
      { id: 'spec', layer: 2, label: 'Spec', skillRef: 'skill-2', prompt: '' },
    ],
    edges: [{ id: 'requirements-to-spec', from: 'requirements', to: 'spec', mode: 'auto', prompt: '' }],
  };
}

function sampleRegistry(projectDir) {
  return {
    skills: [
      { id: 'skill-1', name: 'requirements', displayName: 'Requirements', alias: 'requirements', tool: 'codex', scope: 'project', sourcePath: projectDir, mainSkill: 'requirements', subcommands: [], aliasOf: null, promptOverrides: {} },
      { id: 'skill-2', name: 'spec', displayName: 'Spec', alias: 'spec', tool: 'codex', scope: 'project', sourcePath: projectDir, mainSkill: 'spec', subcommands: [], aliasOf: null, promptOverrides: {} },
    ],
  };
}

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

async function withServer(fn) {
  const projectDir = mkdtempSync(path.join(os.tmpdir(), 'skillflow-server-'));
  const { startServer } = await import('../dist/server/index.js');
  const server = await startServer({ host: '127.0.0.1', port: 0, projectDir });
  try {
    await fn({ baseUrl: server.url, projectDir });
  } finally {
    await server.close();
    rmSync(projectDir, { recursive: true, force: true });
  }
}

async function jsonFetch(baseUrl, pathname, options = {}) {
  const url = new URL(pathname, baseUrl);
  const body = typeof options.body === 'string'
    ? options.body
    : options.body
      ? JSON.stringify(options.body)
      : undefined;

  return await new Promise((resolve, reject) => {
    const request = http.request({
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: options.method || 'GET',
      headers: {
        'content-type': 'application/json',
        ...(body ? { 'content-length': Buffer.byteLength(body) } : {}),
      },
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({
          response: { status: response.statusCode },
          body: text ? JSON.parse(text) : {},
        });
      });
    });

    request.on('error', reject);
    if (body) request.write(body);
    request.end();
  });
}

async function rawRequest(baseUrl, pathname, options = {}) {
  const url = new URL(pathname, baseUrl);
  const body = options.body ?? '';

  return await new Promise((resolve, reject) => {
    const request = http.request({
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: options.method || 'POST',
      headers: {
        'content-type': options.contentType || 'application/json',
        'content-length': Buffer.byteLength(body),
      },
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({
          response: {
            status: response.statusCode,
            headers: response.headers,
          },
          body: text ? JSON.parse(text) : {},
        });
      });
    });

    request.on('error', reject);
    request.write(body);
    request.end();
  });
}

test('health endpoint returns ok', async () => {
  await withServer(async ({ baseUrl }) => {
    const { response, body } = await jsonFetch(baseUrl, '/api/health');

    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.name, 'Skillflow');
  });
});

test('api returns structured 400 for malformed json', async () => {
  await withServer(async ({ baseUrl }) => {
    const { response, body } = await rawRequest(baseUrl, '/api/registry', {
      method: 'POST',
      body: '{"skills":',
    });

    assert.equal(response.status, 400);
    assert.equal(response.headers['content-type'], 'application/json; charset=utf-8');
    assert.equal(response.headers['access-control-allow-origin'], '*');
    assert.match(body.error, /invalid json/i);
    assert.equal(body.code, 'invalid_json');
  });
});

test('api returns structured 413 for oversized json body', async () => {
  await withServer(async ({ baseUrl }) => {
    const { response, body } = await rawRequest(baseUrl, '/api/registry', {
      method: 'POST',
      body: JSON.stringify({ skills: [], padding: 'x'.repeat(1024 * 1024 + 1) }),
    });

    assert.equal(response.status, 413);
    assert.match(body.error, /too large/i);
    assert.equal(body.code, 'body_too_large');
  });
});

test('api validates request bodies before using them', async () => {
  await withServer(async ({ baseUrl, projectDir }) => {
    const invalidRegistry = await jsonFetch(baseUrl, '/api/registry', {
      method: 'POST',
      body: { skills: 'not-an-array' },
    });
    assert.equal(invalidRegistry.response.status, 400);
    assert.match(invalidRegistry.body.error, /invalid registry/i);

    const invalidImport = await jsonFetch(baseUrl, '/api/skills/import', {
      method: 'POST',
      body: { sourcePath: 123 },
    });
    assert.equal(invalidImport.response.status, 400);
    assert.match(invalidImport.body.error, /sourcePath/i);

    const invalidWorkflow = await jsonFetch(baseUrl, '/api/workflows/aaa', {
      method: 'PUT',
      body: { name: 'aaa' },
    });
    assert.equal(invalidWorkflow.response.status, 400);
    assert.match(invalidWorkflow.body.error, /invalid workflow/i);

    await jsonFetch(baseUrl, '/api/registry', { method: 'POST', body: sampleRegistry(projectDir) });
    await jsonFetch(baseUrl, '/api/workflows/aaa', { method: 'PUT', body: sampleWorkflow() });

    const invalidGenerate = await jsonFetch(baseUrl, '/api/workflows/aaa/generate', {
      method: 'POST',
      body: { tool: 'unknown', scope: 'project' },
    });
    assert.equal(invalidGenerate.response.status, 400);
    assert.match(invalidGenerate.body.error, /tool/i);
    assert.equal(existsSync(path.join(projectDir, '.codex/skills/aaa')), false);
  });
});

test('registry endpoint reads and saves skills', async () => {
  await withServer(async ({ baseUrl, projectDir }) => {
    const registry = {
      skills: [
        {
          id: 'manual-project-alpha',
          name: 'alpha',
          displayName: 'Alpha',
          alias: 'alpha',
          tool: 'manual',
          scope: 'project',
          sourcePath: projectDir,
          mainSkill: 'alpha',
          subcommands: [],
          aliasOf: null,
          promptOverrides: {},
        },
      ],
    };

    const save = await jsonFetch(baseUrl, '/api/registry', {
      method: 'POST',
      body: registry,
    });
    assert.equal(save.response.status, 200);
    assert.equal(save.body.registry.skills[0].name, 'alpha');

    const read = await jsonFetch(baseUrl, '/api/registry');
    assert.equal(read.response.status, 200);
    assert.equal(read.body.registry.skills[0].alias, 'alpha');
  });
});

test('workflow save and validate endpoints persist valid workflow', async () => {
  await withServer(async ({ baseUrl, projectDir }) => {
    await jsonFetch(baseUrl, '/api/registry', { method: 'POST', body: sampleRegistry(projectDir) });

    const save = await jsonFetch(baseUrl, '/api/workflows/aaa', {
      method: 'PUT',
      body: sampleWorkflow(),
    });
    assert.equal(save.response.status, 200);
    assert.deepEqual(save.body.errors, []);

    const validate = await jsonFetch(baseUrl, '/api/workflows/aaa/validate', {
      method: 'POST',
      body: sampleWorkflow(),
    });
    assert.equal(validate.response.status, 200);
    assert.deepEqual(validate.body.errors, []);
  });
});

test('workflow save hydrates registry when a draft references known but unregistered resources', async () => {
  await withServer(async ({ baseUrl, projectDir }) => {
    const skillDir = path.join(projectDir, '.codex', 'skills', 'brainstorming');
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(path.join(skillDir, 'SKILL.md'), '---\nname: brainstorming\n---\n# Brainstorming\n');
    await jsonFetch(baseUrl, '/api/registry', { method: 'POST', body: { skills: [] } });

    const workflow = {
      ...sampleWorkflow(),
      nodes: [
        { id: 'brainstorming-1-1', layer: 1, label: 'brainstorming', skillRef: 'codex-project-brainstorming', entryAlias: 'a1', prompt: '' },
      ],
      edges: [],
      entry: { default: ['brainstorming-1-1'], allowExplicitNode: true },
    };

    const save = await jsonFetch(baseUrl, '/api/workflows/aaa', {
      method: 'PUT',
      body: workflow,
    });

    assert.equal(save.response.status, 200);
    assert.deepEqual(save.body.errors, []);

    const registry = await jsonFetch(baseUrl, '/api/registry');
    assert.equal(registry.body.registry.skills.some((skill) => skill.id === 'codex-project-brainstorming'), true);
  });
});

test('generate endpoint writes target skill files', async () => {
  await withServer(async ({ baseUrl, projectDir }) => {
    await jsonFetch(baseUrl, '/api/registry', { method: 'POST', body: sampleRegistry(projectDir) });

    await jsonFetch(baseUrl, '/api/workflows/aaa', {
      method: 'PUT',
      body: sampleWorkflow(),
    });

    const generate = await jsonFetch(baseUrl, '/api/workflows/aaa/generate', {
      method: 'POST',
      body: { tool: 'codex', scope: 'project', overwrite: true },
    });

    assert.equal(generate.response.status, 200);
    assert.equal(generate.body.status, 'generated');
    assert.match(generate.body.skillDir, /\.codex\/skills\/aaa$/);
  });
});

test('generate endpoint renders artifacts for requested tool without changing saved workflow targets', async () => {
  await withServer(async ({ baseUrl, projectDir }) => {
    await jsonFetch(baseUrl, '/api/registry', { method: 'POST', body: sampleRegistry(projectDir) });

    await jsonFetch(baseUrl, '/api/workflows/aaa', {
      method: 'PUT',
      body: sampleWorkflow(),
    });

    const sourceWorkflowPath = path.join(projectDir, '.skillflow/workflows/aaa/workflow.json');
    const savedWorkflow = { ...sampleWorkflow(), targetTools: ['claude'] };
    writeFileSync(sourceWorkflowPath, JSON.stringify(savedWorkflow));

    const generate = await jsonFetch(baseUrl, '/api/workflows/aaa/generate', {
      method: 'POST',
      body: { tool: 'codex', scope: 'project', overwrite: true },
    });

    assert.equal(generate.response.status, 200);
    assert.equal(generate.body.status, 'generated');

    const skillText = readFileSync(path.join(projectDir, '.codex/skills/aaa/SKILL.md'), 'utf8');
    assert.match(skillText, /This workflow is generated for: codex/);
    assert.doesNotMatch(skillText, /This workflow is generated for: claude/);

    const generatedWorkflow = JSON.parse(readFileSync(path.join(projectDir, '.codex/skills/aaa/workflow.json'), 'utf8'));
    assert.deepEqual(generatedWorkflow.targetTools, ['codex']);

    const sourceWorkflow = JSON.parse(readFileSync(sourceWorkflowPath, 'utf8'));
    assert.deepEqual(sourceWorkflow.targetTools, ['claude']);
  });
});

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
    writeFileSync(path.join(projectDir, '.skillflow/workflows/mixed/workflow.json'), JSON.stringify(mixedWorkflow('auto')));

    const generate = await jsonFetch(baseUrl, '/api/workflows/mixed/generate', {
      method: 'POST',
      body: { tool: 'claude', scope: 'project', overwrite: true },
    });

    assert.equal(generate.response.status, 400);
    assert.match(generate.body.error || generate.body.errors.join('\n'), /manual handoff/);
    assert.equal(existsSync(path.join(projectDir, '.claude/skills/mixed')), false);
  });
});
