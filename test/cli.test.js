import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

test('CLI help describes Skillflow and ui command', () => {
  const result = spawnSync(process.execPath, ['bin/skillflow.js', '--help'], {
    cwd: process.cwd(),
    encoding: 'utf8',
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /Skillflow/);
  assert.match(result.stdout, /--web/);
  assert.match(result.stdout, /ui/);
});

test('CLI exposes supported tool path constants', async () => {
  const constants = await import('../dist/core/constants.js');

  assert.deepEqual(constants.SUPPORTED_TOOLS, ['claude', 'codex', 'cursor']);
  assert.equal(constants.TOOL_SKILL_DIRS.codex, '.codex/skills');
  assert.equal(constants.SKILLFLOW_DIR, '.skillflow');
});
