import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

function makeTempDir() {
  return mkdtempSync(path.join(os.tmpdir(), 'skillflow-import-'));
}

function writeSkill(dir, skillName, content) {
  const skillDir = path.join(dir, skillName);
  mkdirSync(skillDir, { recursive: true });
  writeFileSync(path.join(skillDir, 'SKILL.md'), content);
  return skillDir;
}

test('discovers known global and project skill roots', async () => {
  const { getKnownSkillRoots } = await import('../dist/core/skill-discovery.js');
  const roots = getKnownSkillRoots({ homeDir: '/home/user', projectDir: '/repo' });

  assert.ok(roots.some((root) => `${root.tool}:${root.scope}:${root.path}` === 'codex:global:/home/user/.codex/superpowers/skills'));
  assert.ok(roots.some((root) => `${root.tool}:${root.scope}:${root.path}` === 'codex:project:/repo/.codex/superpowers/skills'));
  assert.ok(roots.some((root) => `${root.tool}:${root.scope}:${root.path}` === 'claude:global:/home/user/.claude/skills'));
  assert.ok(roots.some((root) => `${root.tool}:${root.scope}:${root.path}` === 'cursor:project:/repo/.cursor/skills'));
});

test('discovers only latest Claude plugin cache skill roots', async () => {
  const { getKnownSkillRoots } = await import('../dist/core/skill-discovery.js');
  const home = makeTempDir();

  try {
    mkdirSync(path.join(home, '.claude/plugins/cache/superpowers-marketplace/superpowers/5.0.7/skills'), { recursive: true });
    mkdirSync(path.join(home, '.claude/plugins/cache/superpowers-marketplace/superpowers/5.1.0/skills'), { recursive: true });
    mkdirSync(path.join(home, '.claude/plugins/cache/superpowers-marketplace/superpowers-lab/0.4.0/skills'), { recursive: true });

    const roots = getKnownSkillRoots({ homeDir: home, projectDir: '/repo' });
    const pluginRoots = roots
      .filter((root) => root.tool === 'claude' && root.scope === 'global' && root.kind === 'skill' && root.path.includes('/plugins/cache/'))
      .map((root) => root.path);

    assert.ok(pluginRoots.some((root) => root.endsWith('superpowers/5.1.0/skills')));
    assert.ok(pluginRoots.some((root) => root.endsWith('superpowers-lab/0.4.0/skills')));
    assert.equal(pluginRoots.some((root) => root.endsWith('superpowers/5.0.7/skills')), false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('root and manual scans return nested child skill directories with SKILL.md', async () => {
  const { discoverManualPath, discoverSkillsInRoot } = await import('../dist/core/skill-discovery.js');
  const dir = makeTempDir();

  try {
    writeSkill(dir, 'alpha', '---\nname: alpha\n---\n# Alpha\n');
    writeSkill(path.join(dir, '.system'), 'skill-creator', '---\nname: skill-creator\n---\n# Skill Creator\n');
    mkdirSync(path.join(dir, 'not-a-skill'), { recursive: true });

    assert.deepEqual((await discoverManualPath(dir)).map((item) => path.basename(item.sourcePath)), ['alpha', 'skill-creator']);
    assert.deepEqual(
      (await discoverSkillsInRoot({ tool: 'codex', scope: 'global', path: dir })).map((item) => path.basename(item.sourcePath)),
      ['alpha', 'skill-creator'],
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('skillflow.json metadata takes priority over SKILL.md inference', async () => {
  const { normalizeSkill } = await import('../dist/core/skill-metadata.js');
  const dir = makeTempDir();

  try {
    const skillDir = writeSkill(dir, 'alpha', '---\nname: wrong\n---\n# Wrong\n');
    writeFileSync(
      path.join(skillDir, 'skillflow.json'),
      JSON.stringify({
        id: 'custom-id',
        name: 'alpha',
        displayName: 'Alpha Custom',
        alias: 'ac',
        tool: 'manual',
        scope: 'project',
        sourcePath: skillDir,
        mainSkill: 'alpha',
        subcommands: [{ name: 'run', displayName: 'Run', prompt: 'go' }],
        aliasOf: null,
        promptOverrides: {},
      }),
    );

    const skill = normalizeSkill({ sourcePath: skillDir, tool: 'manual', scope: 'project' });

    assert.equal(skill.id, 'custom-id');
    assert.equal(skill.displayName, 'Alpha Custom');
    assert.equal(skill.subcommands[0].name, 'run');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('SKILL.md frontmatter and sibling markdown files infer metadata and subcommands', async () => {
  const { normalizeSkill } = await import('../dist/core/skill-metadata.js');
  const dir = makeTempDir();

  try {
    const skillDir = writeSkill(
      dir,
      'openflow',
      '---\nname: openflow\ndescription: Workflow orchestrator\nargument-hint: "proposal | build"\n---\n# OpenFlow\n',
    );
    writeFileSync(path.join(skillDir, 'proposal.md'), '# Proposal\n');
    writeFileSync(path.join(skillDir, 'build.md'), '# Build\n');

    const skill = normalizeSkill({ sourcePath: skillDir, tool: 'codex', scope: 'global' });

    assert.equal(skill.name, 'openflow');
    assert.equal(skill.displayName, 'openflow');
    assert.equal(skill.alias, 'openflow');
    assert.deepEqual(skill.subcommands.map((subcommand) => subcommand.name), ['build', 'proposal']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('OpenFlow-style alias is detected as alias-only metadata', async () => {
  const { normalizeSkill } = await import('../dist/core/skill-metadata.js');
  const dir = makeTempDir();

  try {
    const skillDir = writeSkill(
      dir,
      'openflow-build',
      [
        '---',
        'name: openflow-build',
        'description: "OpenFlow build alias"',
        '---',
        '# openflow-build',
        '1. 将本次调用视为用户调用了 `/openflow build $ARGUMENTS`',
        '2. 读取同级 skills 目录中的 `openflow/SKILL.md`',
      ].join('\n'),
    );

    const skill = normalizeSkill({ sourcePath: skillDir, tool: 'codex', scope: 'global' });

    assert.equal(skill.aliasOnly, true);
    assert.equal(skill.aliasOf, 'openflow');
    assert.equal(skill.subcommands[0].name, 'build');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
