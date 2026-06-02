import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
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

test('health endpoint returns ok', async () => {
  await withServer(async ({ baseUrl }) => {
    const { response, body } = await jsonFetch(baseUrl, '/api/health');

    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.name, 'Skillflow');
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
  await withServer(async ({ baseUrl }) => {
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

test('generate endpoint writes target skill files', async () => {
  await withServer(async ({ baseUrl }) => {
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
