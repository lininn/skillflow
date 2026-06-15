# Add Skill Source Compiler Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add first-class support for converted skill metadata, discovery from `~/.skillflow/imported-skills`, UI visibility, workflow safety instructions, and a documented `skill-source-compiler` skill contract.

**Architecture:** Skillflow core remains a scanner/importer of stable skill artifacts; converted metadata is represented as optional fields on existing `ImportedSkill` and `SkillSubcommand` records. The scanner adds one global converted-skill parent root, validation accepts legacy records while checking converted metadata when present, and workflow generation receives registry context only when it needs to render converted-command safety notes.

**Tech Stack:** TypeScript ES modules, Node.js built-in test runner, static browser UI modules, OpenSpec validation.

---

## File Structure

- `src/core/types.ts`: Extend `ImportedSkill` and `SkillSubcommand` with optional converted metadata fields.
- `src/core/schema.ts`: Add reusable imported-skill validation and registry validation for converted metadata.
- `src/server/request-validation.ts`: Use schema-level imported-skill validation for metadata write requests.
- `src/core/constants.ts`: Add `IMPORTED_SKILLS_DIR` for `.skillflow/imported-skills`.
- `src/core/skill-discovery.ts`: Add converted global scan root and allow `manual` roots.
- `src/core/skill-metadata.ts`: Preserve explicit `skillflow.json` fields while filling missing legacy fields conservatively.
- `src/core/skill-generator.ts`: Render converted command safety notes when workflow nodes reference converted metadata.
- `src/server/routes.ts`: Pass registry context into workflow generation.
- `src/web/render-skills.js`: Surface converted source/CLI/risk/confidence metadata in the skills table.
- `src/web/render-workflow.js`: Surface converted status on resource cards.
- `src/web/styles.css`: Add compact metadata badge styling if existing badge classes are insufficient.
- `templates/workflow-SKILL.md`: Mirror the generated workflow safety section for packaged template consistency.
- `docs/skill-source-compiler.md`: Document the external reusable skill contract and example output metadata.
- Tests: `test/storage-schema.test.js`, `test/skill-import.test.js`, `test/server.test.js`, `test/web-assets.test.js`, `test/workflow-generation.test.js`.

---

### Task 1: Converted Metadata Types and Schema

**Files:**
- Modify: `src/core/types.ts`
- Modify: `src/core/schema.ts`
- Test: `test/storage-schema.test.js`

- [ ] **Step 1: Write failing schema tests for converted metadata**

Append these tests to `test/storage-schema.test.js` before `validWorkflowFixture()`:

```js
test('skill registry schema accepts converted metadata and legacy skills', async () => {
  const { validateSkillRegistry } = await import('../dist/core/schema.js');
  const legacySkill = validSkillFixture();
  const convertedSkill = {
    ...legacySkill,
    id: 'manual-global-openspec',
    source: {
      type: 'github',
      url: 'https://github.com/example/openspec',
      commit: 'abc123',
      fingerprint: 'sha256:abc',
    },
    cli: {
      command: 'openspec',
      available: false,
      helpCaptured: false,
      missingCommand: 'openspec',
      installHint: 'npm install -g openspec',
    },
    generatedBy: {
      name: 'skill-source-compiler',
      version: '0.1.0',
      generatedAt: '2026-06-05T00:00:00.000Z',
    },
    subcommands: [{
      name: 'validate',
      displayName: 'Validate',
      prompt: 'Validate OpenSpec changes.',
      commandTemplate: 'openspec validate {changeId} --strict',
      riskLevel: 'read',
      executionPolicy: 'confirm',
      confirmationRequired: true,
      confidence: 'source-analysis',
      sideEffects: ['reads OpenSpec files'],
      arguments: [{ name: 'changeId', required: true, description: 'OpenSpec change id' }],
    }],
  };

  assert.deepEqual(validateSkillRegistry({ skills: [legacySkill, convertedSkill] }), []);
});

test('skill registry schema rejects invalid converted metadata enums', async () => {
  const { validateSkillRegistry } = await import('../dist/core/schema.js');
  const skill = {
    ...validSkillFixture(),
    subcommands: [{
      name: 'bad',
      displayName: 'Bad',
      prompt: '',
      commandTemplate: 'bad',
      riskLevel: 'surprise',
      executionPolicy: 'teleport',
      confidence: 'guess',
    }],
  };

  const errors = validateSkillRegistry({ skills: [skill] }).join('\n');
  assert.match(errors, /riskLevel/);
  assert.match(errors, /executionPolicy/);
  assert.match(errors, /confidence/);
});

function validSkillFixture() {
  return {
    id: 'manual-project-alpha',
    kind: 'skill',
    name: 'alpha',
    displayName: 'Alpha',
    alias: 'alpha',
    tool: 'manual',
    scope: 'project',
    sourcePath: '/tmp/alpha',
    mainSkill: 'alpha',
    subcommands: [],
    aliasOf: null,
    promptOverrides: {},
  };
}
```

- [ ] **Step 2: Run schema tests and verify they fail**

Run: `npm test -- test/storage-schema.test.js`

Expected: FAIL because `validateSkillRegistry()` does not validate imported skill shape or converted metadata yet.

- [ ] **Step 3: Extend TypeScript metadata types**

In `src/core/types.ts`, replace the existing `SkillSubcommand` and `ImportedSkill` declarations with these declarations:

```ts
export type ConvertedSourceType = 'github' | 'local' | 'cli-help' | 'docs';
export type CommandRiskLevel = 'read' | 'write' | 'destructive' | 'network';
export type CommandExecutionPolicy = 'guidance' | 'confirm' | 'manual-only';
export type CommandConfidence = 'cli-help' | 'source-analysis' | 'docs-analysis' | 'manual';

export interface SkillCommandArgument {
  name: string;
  required?: boolean;
  description?: string;
}

export interface SkillSubcommand {
  name: string;
  displayName: string;
  prompt: string;
  commandTemplate?: string;
  riskLevel?: CommandRiskLevel;
  executionPolicy?: CommandExecutionPolicy;
  confirmationRequired?: boolean;
  confidence?: CommandConfidence;
  sideEffects?: string[];
  arguments?: SkillCommandArgument[];
}

export interface ConvertedSkillSource {
  type: ConvertedSourceType;
  url?: string;
  path?: string;
  commit?: string;
  fingerprint?: string;
}

export interface ConvertedSkillCliMetadata {
  command?: string;
  available?: boolean;
  helpCaptured?: boolean;
  missingCommand?: string;
  installHint?: string;
}

export interface ConvertedSkillGeneratorMetadata {
  name: string;
  version?: string;
  generatedAt?: string;
}

export interface ImportedSkill {
  id: string;
  kind?: ResourceKind;
  name: string;
  displayName: string;
  alias: string;
  tool: ToolName | 'manual';
  scope: Scope;
  sourcePath: string;
  commandName?: string;
  mainSkill: string;
  subcommands: SkillSubcommand[];
  aliasOf: string | null;
  aliasCommand?: string;
  aliasOnly?: boolean;
  promptOverrides: Record<string, string>;
  source?: ConvertedSkillSource;
  cli?: ConvertedSkillCliMetadata;
  generatedBy?: ConvertedSkillGeneratorMetadata;
}
```

- [ ] **Step 4: Implement imported skill validation**

In `src/core/schema.ts`, update the import line:

```ts
import type { EdgeMode, ImportedSkill, Scope, ToolName, WorkflowDocument } from './types.js';
```

Then replace `validateSkillRegistry()` with:

```ts
export function validateSkillRegistry(value: unknown): string[] {
  const registry = value as { skills?: unknown };
  if (!registry || typeof registry !== 'object') return ['registry must be an object'];
  if (!Array.isArray(registry.skills)) return ['skills must be an array'];

  return registry.skills.flatMap((skill, index) => validateImportedSkill(skill, `skills[${index}]`));
}

export function validateImportedSkill(value: unknown, pathPrefix = 'skill'): string[] {
  const errors: string[] = [];
  if (!isRecord(value)) return [`${pathPrefix} must be an object`];

  if (!isNonEmptyString(value.id)) errors.push(`${pathPrefix}.id is required`);
  if (value.kind !== undefined && value.kind !== 'skill' && value.kind !== 'command') errors.push(`${pathPrefix}.kind is invalid`);
  if (!isNonEmptyString(value.name)) errors.push(`${pathPrefix}.name is required`);
  if (!isNonEmptyString(value.displayName)) errors.push(`${pathPrefix}.displayName is required`);
  if (typeof value.alias !== 'string') errors.push(`${pathPrefix}.alias must be a string`);
  if (!isToolName(value.tool) && value.tool !== 'manual') errors.push(`${pathPrefix}.tool is invalid`);
  if (!isScope(value.scope)) errors.push(`${pathPrefix}.scope must be global or project`);
  if (!isNonEmptyString(value.sourcePath)) errors.push(`${pathPrefix}.sourcePath is required`);
  if (!isNonEmptyString(value.mainSkill)) errors.push(`${pathPrefix}.mainSkill is required`);
  if (!Array.isArray(value.subcommands)) {
    errors.push(`${pathPrefix}.subcommands must be an array`);
  } else {
    value.subcommands.forEach((subcommand, index) => validateSubcommand(subcommand, `${pathPrefix}.subcommands[${index}]`, errors));
  }
  if (typeof value.aliasOf !== 'string' && value.aliasOf !== null) errors.push(`${pathPrefix}.aliasOf must be a string or null`);
  if (value.promptOverrides !== undefined && !isStringRecord(value.promptOverrides)) errors.push(`${pathPrefix}.promptOverrides must be an object`);
  validateConvertedSource(value.source, `${pathPrefix}.source`, errors);
  validateCliMetadata(value.cli, `${pathPrefix}.cli`, errors);
  validateGeneratedBy(value.generatedBy, `${pathPrefix}.generatedBy`, errors);

  return errors;
}
```

Add these helper functions below `validateEntryDefaults()`:

```ts
function validateSubcommand(value: unknown, pathPrefix: string, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push(`${pathPrefix} must be an object`);
    return;
  }
  if (!isNonEmptyString(value.name)) errors.push(`${pathPrefix}.name is required`);
  if (!isNonEmptyString(value.displayName)) errors.push(`${pathPrefix}.displayName is required`);
  if (typeof value.prompt !== 'string') errors.push(`${pathPrefix}.prompt must be a string`);
  if (value.commandTemplate !== undefined && typeof value.commandTemplate !== 'string') errors.push(`${pathPrefix}.commandTemplate must be a string`);
  if (value.riskLevel !== undefined && !['read', 'write', 'destructive', 'network'].includes(String(value.riskLevel))) errors.push(`${pathPrefix}.riskLevel is invalid`);
  if (value.executionPolicy !== undefined && !['guidance', 'confirm', 'manual-only'].includes(String(value.executionPolicy))) errors.push(`${pathPrefix}.executionPolicy is invalid`);
  if (value.confirmationRequired !== undefined && typeof value.confirmationRequired !== 'boolean') errors.push(`${pathPrefix}.confirmationRequired must be boolean`);
  if (value.confidence !== undefined && !['cli-help', 'source-analysis', 'docs-analysis', 'manual'].includes(String(value.confidence))) errors.push(`${pathPrefix}.confidence is invalid`);
  if (value.sideEffects !== undefined && (!Array.isArray(value.sideEffects) || !value.sideEffects.every((item) => typeof item === 'string'))) errors.push(`${pathPrefix}.sideEffects must be a string array`);
  if (value.arguments !== undefined) validateCommandArguments(value.arguments, `${pathPrefix}.arguments`, errors);
}

function validateCommandArguments(value: unknown, pathPrefix: string, errors: string[]): void {
  if (!Array.isArray(value)) {
    errors.push(`${pathPrefix} must be an array`);
    return;
  }
  value.forEach((argument, index) => {
    const argumentPath = `${pathPrefix}[${index}]`;
    if (!isRecord(argument)) {
      errors.push(`${argumentPath} must be an object`);
      return;
    }
    if (!isNonEmptyString(argument.name)) errors.push(`${argumentPath}.name is required`);
    if (argument.required !== undefined && typeof argument.required !== 'boolean') errors.push(`${argumentPath}.required must be boolean`);
    if (argument.description !== undefined && typeof argument.description !== 'string') errors.push(`${argumentPath}.description must be a string`);
  });
}

function validateConvertedSource(value: unknown, pathPrefix: string, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push(`${pathPrefix} must be an object`);
    return;
  }
  if (!['github', 'local', 'cli-help', 'docs'].includes(String(value.type))) errors.push(`${pathPrefix}.type is invalid`);
  for (const field of ['url', 'path', 'commit', 'fingerprint']) {
    if (value[field] !== undefined && typeof value[field] !== 'string') errors.push(`${pathPrefix}.${field} must be a string`);
  }
}

function validateCliMetadata(value: unknown, pathPrefix: string, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push(`${pathPrefix} must be an object`);
    return;
  }
  for (const field of ['command', 'missingCommand', 'installHint']) {
    if (value[field] !== undefined && typeof value[field] !== 'string') errors.push(`${pathPrefix}.${field} must be a string`);
  }
  for (const field of ['available', 'helpCaptured']) {
    if (value[field] !== undefined && typeof value[field] !== 'boolean') errors.push(`${pathPrefix}.${field} must be boolean`);
  }
}

function validateGeneratedBy(value: unknown, pathPrefix: string, errors: string[]): void {
  if (value === undefined) return;
  if (!isRecord(value)) {
    errors.push(`${pathPrefix} must be an object`);
    return;
  }
  if (!isNonEmptyString(value.name)) errors.push(`${pathPrefix}.name is required`);
  for (const field of ['version', 'generatedAt']) {
    if (value[field] !== undefined && typeof value[field] !== 'string') errors.push(`${pathPrefix}.${field} must be a string`);
  }
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((item) => typeof item === 'string');
}
```

- [ ] **Step 5: Run schema tests and verify they pass**

Run: `npm test -- test/storage-schema.test.js`

Expected: PASS for schema tests.

- [ ] **Step 6: Commit Task 1**

Run:

```bash
git add src/core/types.ts src/core/schema.ts test/storage-schema.test.js
git commit -m "feat: validate converted skill metadata"
```

Expected: commit succeeds after hooks.

---

### Task 2: Converted Skill Discovery Root

**Files:**
- Modify: `src/core/constants.ts`
- Modify: `src/core/skill-discovery.ts`
- Test: `test/skill-import.test.js`

- [ ] **Step 1: Write failing discovery tests**

In `test/skill-import.test.js`, update the first test assertions to include the converted root:

```js
  assert.ok(roots.some((root) => `${root.tool}:${root.scope}:${root.path}` === 'manual:global:/home/user/.skillflow/imported-skills'));
```

Append this test after `root and manual scans return nested child skill directories with SKILL.md`:

```js
test('converted imported-skills root discovers child skill directories and ignores missing root', async () => {
  const { discoverSkillsInRoot, getKnownSkillRoots } = await import('../dist/core/skill-discovery.js');
  const home = makeTempDir();

  try {
    const convertedRoot = path.join(home, '.skillflow/imported-skills');
    writeSkill(convertedRoot, 'openspec', '---\nname: openspec\n---\n# OpenSpec\n');
    writeSkill(convertedRoot, 'superpowers', '---\nname: superpowers\n---\n# Superpowers\n');

    const root = getKnownSkillRoots({ homeDir: home, projectDir: '/repo' })
      .find((candidate) => candidate.tool === 'manual' && candidate.scope === 'global' && candidate.path.endsWith('.skillflow/imported-skills'));

    assert.ok(root);
    assert.deepEqual((await discoverSkillsInRoot(root)).map((item) => path.basename(item.sourcePath)), ['openspec', 'superpowers']);
    assert.deepEqual(await discoverSkillsInRoot({ ...root, path: path.join(home, '.skillflow/missing') }), []);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
```

- [ ] **Step 2: Run import tests and verify they fail**

Run: `npm test -- test/skill-import.test.js`

Expected: FAIL because `manual:global:/home/user/.skillflow/imported-skills` is not in known roots and `SkillRoot.tool` does not allow `manual` yet.

- [ ] **Step 3: Add converted import root constant**

In `src/core/constants.ts`, add below `SKILLFLOW_DIR`:

```ts
export const IMPORTED_SKILLS_DIR = `${SKILLFLOW_DIR}/imported-skills`;
```

- [ ] **Step 4: Allow manual roots and add converted root**

In `src/core/skill-discovery.ts`, update the import line:

```ts
import { CLAUDE_COMMANDS_DIR, IMPORTED_SKILLS_DIR, SUPPORTED_TOOLS, TOOL_SKILL_DIRS } from './constants.js';
```

Update the `SkillRoot` interface:

```ts
export interface SkillRoot {
  tool: ToolName | 'manual';
  scope: Scope;
  path: string;
  kind: ResourceKind;
}
```

In `getKnownSkillRoots()`, add this after `const roots: SkillRoot[] = [];`:

```ts
  roots.push({ tool: 'manual', scope: 'global', path: path.join(homeDir, IMPORTED_SKILLS_DIR), kind: 'skill' });
```

- [ ] **Step 5: Run import tests and verify they pass**

Run: `npm test -- test/skill-import.test.js`

Expected: PASS for discovery tests.

- [ ] **Step 6: Commit Task 2**

Run:

```bash
git add src/core/constants.ts src/core/skill-discovery.ts test/skill-import.test.js
git commit -m "feat: scan converted skill imports"
```

Expected: commit succeeds after hooks.

---

### Task 3: Metadata Preservation Through Import, Registry, and API

**Files:**
- Modify: `src/core/skill-metadata.ts`
- Modify: `src/server/request-validation.ts`
- Test: `test/skill-import.test.js`
- Test: `test/server.test.js`

- [ ] **Step 1: Add failing skillflow.json preservation test**

Append this test to `test/skill-import.test.js` after `skillflow.json metadata takes priority over SKILL.md inference`:

```js
test('converted skillflow.json metadata is preserved with fallback legacy fields', async () => {
  const { normalizeSkill } = await import('../dist/core/skill-metadata.js');
  const dir = makeTempDir();

  try {
    const skillDir = writeSkill(dir, 'openspec', '---\nname: wrong\n---\n# Wrong\n');
    writeFileSync(
      path.join(skillDir, 'skillflow.json'),
      JSON.stringify({
        name: 'openspec',
        displayName: 'OpenSpec',
        alias: 'openspec',
        mainSkill: 'openspec',
        source: { type: 'github', url: 'https://github.com/example/openspec' },
        cli: { command: 'openspec', available: false, helpCaptured: false, missingCommand: 'openspec' },
        generatedBy: { name: 'skill-source-compiler', version: '0.1.0' },
        subcommands: [{
          name: 'validate',
          displayName: 'Validate',
          prompt: 'Validate a change.',
          commandTemplate: 'openspec validate {changeId} --strict',
          riskLevel: 'read',
          executionPolicy: 'guidance',
          confirmationRequired: false,
          confidence: 'source-analysis',
        }],
      }),
    );

    const skill = normalizeSkill({ sourcePath: skillDir, tool: 'manual', scope: 'global' });

    assert.equal(skill.id, 'manual-global-openspec');
    assert.equal(skill.sourcePath, skillDir);
    assert.equal(skill.source.type, 'github');
    assert.equal(skill.cli.available, false);
    assert.equal(skill.generatedBy.name, 'skill-source-compiler');
    assert.equal(skill.subcommands[0].commandTemplate, 'openspec validate {changeId} --strict');
    assert.equal(skill.subcommands[0].riskLevel, 'read');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
```

- [ ] **Step 2: Add failing API roundtrip test**

In `test/server.test.js`, append this test after `registry endpoint reads and saves skills`:

```js
test('registry endpoint preserves converted metadata', async () => {
  await withServer(async ({ baseUrl, projectDir }) => {
    const registry = {
      skills: [
        {
          id: 'manual-project-openspec',
          name: 'openspec',
          displayName: 'OpenSpec',
          alias: 'openspec',
          tool: 'manual',
          scope: 'project',
          sourcePath: projectDir,
          mainSkill: 'openspec',
          subcommands: [{
            name: 'validate',
            displayName: 'Validate',
            prompt: 'Validate a change.',
            commandTemplate: 'openspec validate {changeId} --strict',
            riskLevel: 'read',
            executionPolicy: 'confirm',
            confirmationRequired: true,
            confidence: 'source-analysis',
          }],
          aliasOf: null,
          promptOverrides: {},
          source: { type: 'github', url: 'https://github.com/example/openspec' },
          cli: { command: 'openspec', available: false, helpCaptured: false, missingCommand: 'openspec' },
          generatedBy: { name: 'skill-source-compiler', version: '0.1.0' },
        },
      ],
    };

    const save = await jsonFetch(baseUrl, '/api/registry', { method: 'POST', body: registry });
    assert.equal(save.response.status, 200);
    assert.equal(save.body.registry.skills[0].source.type, 'github');
    assert.equal(save.body.registry.skills[0].subcommands[0].commandTemplate, 'openspec validate {changeId} --strict');

    const read = await jsonFetch(baseUrl, '/api/registry');
    assert.equal(read.body.registry.skills[0].cli.available, false);
    assert.equal(read.body.registry.skills[0].subcommands[0].confirmationRequired, true);
  });
});
```

Also add this assertion inside `api validates request bodies before using them` after the invalid registry check:

```js
    const invalidConvertedRegistry = await jsonFetch(baseUrl, '/api/registry', {
      method: 'POST',
      body: { skills: [{ ...sampleRegistry(projectDir).skills[0], subcommands: [{ name: 'x', displayName: 'X', prompt: '', riskLevel: 'invalid' }] }] },
    });
    assert.equal(invalidConvertedRegistry.response.status, 400);
    assert.match(invalidConvertedRegistry.body.error, /invalid registry/i);
```

- [ ] **Step 3: Run focused tests and verify they fail**

Run:

```bash
npm test -- test/skill-import.test.js
npm test -- test/server.test.js
```

Expected: FAIL until explicit metadata fallback and request validation use schema validation.

- [ ] **Step 4: Merge explicit skillflow metadata with fallback fields**

In `src/core/skill-metadata.ts`, replace lines 19-22 with:

```ts
  const metadataPath = path.join(options.sourcePath, 'skillflow.json');
  if (fs.existsSync(metadataPath)) {
    const fallback = makeFallbackSkill(options);
    const metadata = readJsonFile<Partial<ImportedSkill>>(metadataPath, fallback);
    return {
      ...fallback,
      ...metadata,
      kind: metadata.kind ?? 'skill',
      id: metadata.id ?? fallback.id,
      tool: metadata.tool ?? options.tool,
      scope: metadata.scope ?? options.scope,
      sourcePath: metadata.sourcePath ?? options.sourcePath,
      promptOverrides: metadata.promptOverrides ?? {},
      subcommands: metadata.subcommands ?? [],
      aliasOf: metadata.aliasOf ?? null,
    };
  }
```

- [ ] **Step 5: Use schema validation for write-metadata requests**

In `src/server/request-validation.ts`, update the schema import:

```ts
import { validateImportedSkill, validateSkillRegistry, validateWorkflowDocument } from '../core/schema.js';
```

Replace `parseWriteMetadataRequest()` with:

```ts
export function parseWriteMetadataRequest(value: unknown): { skill: ImportedSkill } {
  if (!isRecord(value)) throw badRequest('invalid_request', 'Skill metadata request body must be an object.');
  const errors = validateImportedSkill(value.skill);
  if (errors.length) throw badRequest('invalid_request', 'skill must be a valid imported skill record.', errors);
  return { skill: value.skill as ImportedSkill };
}
```

Remove the now-unused local `isImportedSkill()` function.

- [ ] **Step 6: Run focused tests and verify they pass**

Run:

```bash
npm test -- test/skill-import.test.js
npm test -- test/server.test.js
```

Expected: PASS for metadata preservation and API roundtrip.

- [ ] **Step 7: Commit Task 3**

Run:

```bash
git add src/core/skill-metadata.ts src/server/request-validation.ts test/skill-import.test.js test/server.test.js
git commit -m "feat: preserve converted metadata in registry"
```

Expected: commit succeeds after hooks.

---

### Task 4: UI Converted Status Display

**Files:**
- Modify: `src/web/render-skills.js`
- Modify: `src/web/render-workflow.js`
- Modify: `src/web/styles.css`
- Test: `test/web-assets.test.js`

- [ ] **Step 1: Write failing web asset assertions**

Append this test to `test/web-assets.test.js` before the static asset cache test:

```js
test('web UI exposes converted skill source and command safety metadata', () => {
  const renderSkills = readFileSync('src/web/render-skills.js', 'utf8');
  const renderWorkflow = readFileSync('src/web/render-workflow.js', 'utf8');
  const css = readFileSync('src/web/styles.css', 'utf8');
  const combined = `${renderSkills}\n${renderWorkflow}\n${css}`;

  assert.match(combined, /converted|转换资源/);
  assert.match(combined, /cli\.available|cliAvailable|CLI/);
  assert.match(combined, /helpCaptured|help captured|帮助/);
  assert.match(combined, /confidence|置信/);
  assert.match(combined, /riskLevel|风险/);
  assert.match(combined, /executionPolicy|执行策略/);
  assert.match(combined, /未验证|需检查 CLI/);
});
```

- [ ] **Step 2: Run web asset tests and verify they fail**

Run: `npm test -- test/web-assets.test.js`

Expected: FAIL because converted metadata labels are absent.

- [ ] **Step 3: Add compact converted metadata rendering in skills table**

In `src/web/render-skills.js`, add this helper before `renderSkillsTable()`:

```js
function renderConvertedMetadata(skill) {
  if (!skill.source && !skill.cli && !skill.generatedBy && !(skill.subcommands || []).some((item) => item.commandTemplate)) return '';
  const firstCommand = (skill.subcommands || []).find((item) => item.commandTemplate || item.riskLevel || item.executionPolicy || item.confidence) || {};
  const sourceType = skill.source?.type ? `converted:${skill.source.type}` : 'converted';
  const cliState = skill.cli
    ? skill.cli.available === false || skill.cli.helpCaptured === false
      ? '未验证/需检查 CLI'
      : 'CLI 已验证'
    : 'CLI 未记录';
  const details = [
    sourceType,
    cliState,
    firstCommand.confidence ? `置信:${firstCommand.confidence}` : '',
    firstCommand.riskLevel ? `风险:${firstCommand.riskLevel}` : '',
    firstCommand.executionPolicy ? `执行策略:${firstCommand.executionPolicy}` : '',
  ].filter(Boolean);

  return `<div class="converted-meta">${details.map((item) => `<span class="badge converted-badge">${escapeHtml(item)}</span>`).join(' ')}</div>`;
}
```

Then update the first `<td>` in the row template to include the metadata block:

```js
      <td><strong>${escapeHtml(skill.displayName || skill.name)}</strong><br><span>${escapeHtml(skill.name)}</span>${renderConvertedMetadata(skill)}</td>
```

- [ ] **Step 4: Add converted metadata to workflow resource cards**

In `src/web/render-workflow.js`, add this helper before `renderDashboardMetrics()`:

```js
function renderResourceConvertedMeta(skill) {
  if (!skill.source && !skill.cli && !(skill.subcommands || []).some((item) => item.commandTemplate)) return '';
  const command = (skill.subcommands || []).find((item) => item.commandTemplate || item.riskLevel || item.executionPolicy || item.confidence) || {};
  const cliText = skill.cli?.available === false || skill.cli?.helpCaptured === false ? '未验证/需检查 CLI' : 'converted';
  const details = [cliText, command.confidence ? `置信:${command.confidence}` : '', command.riskLevel ? `风险:${command.riskLevel}` : ''].filter(Boolean);
  return `<span class="resource-card-meta converted-resource-meta">${details.map(escapeHtml).join(' · ')}</span>`;
}
```

Inside the resource card template after the existing `.resource-card-meta` line, add:

```js
            ${renderResourceConvertedMeta(skill)}
```

- [ ] **Step 5: Add metadata badge styling**

In `src/web/styles.css`, append:

```css
.converted-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}

.converted-badge {
  border-color: rgba(59, 130, 246, 0.25);
  background: rgba(59, 130, 246, 0.08);
  color: #1d4ed8;
}

.converted-resource-meta {
  color: #475569;
}
```

- [ ] **Step 6: Run web asset tests and verify they pass**

Run: `npm test -- test/web-assets.test.js`

Expected: PASS for web asset tests.

- [ ] **Step 7: Commit Task 4**

Run:

```bash
git add src/web/render-skills.js src/web/render-workflow.js src/web/styles.css test/web-assets.test.js
git commit -m "feat: show converted skill status"
```

Expected: commit succeeds after hooks.

---

### Task 5: Workflow Converted Command Safety Notes

**Files:**
- Modify: `src/core/skill-generator.ts`
- Modify: `src/server/routes.ts`
- Modify: `templates/workflow-SKILL.md`
- Test: `test/workflow-generation.test.js`
- Test: `test/server.test.js`

- [ ] **Step 1: Write failing generator test for converted command safety**

Append this test to `test/workflow-generation.test.js` after `generated workflow skill includes runtime semantics and workflow json`:

```js
test('generated workflow skill includes converted command safety metadata', async () => {
  const { renderWorkflowSkill } = await import('../dist/core/skill-generator.js');
  const registry = {
    skills: [{
      id: 'manual-global-openspec',
      name: 'openspec',
      displayName: 'OpenSpec',
      alias: 'openspec',
      tool: 'manual',
      scope: 'global',
      sourcePath: '/converted/openspec',
      mainSkill: 'openspec',
      aliasOf: null,
      promptOverrides: {},
      source: { type: 'github', url: 'https://github.com/example/openspec' },
      cli: { command: 'openspec', available: false, helpCaptured: false, missingCommand: 'openspec' },
      generatedBy: { name: 'skill-source-compiler', version: '0.1.0' },
      subcommands: [{
        name: 'validate',
        displayName: 'Validate',
        prompt: 'Validate a change.',
        commandTemplate: 'openspec validate {changeId} --strict',
        riskLevel: 'read',
        executionPolicy: 'confirm',
        confirmationRequired: true,
        confidence: 'source-analysis',
      }],
    }],
  };
  const workflow = sampleWorkflow({
    nodes: [{ id: 'validate', layer: 1, label: 'Validate', skillRef: 'manual-global-openspec', subcommand: 'validate', prompt: '' }],
    edges: [],
    entry: { default: ['validate'], allowExplicitNode: true },
  });

  const skill = renderWorkflowSkill(workflow, registry);

  assert.match(skill, /Converted Command Safety/i);
  assert.match(skill, /openspec validate \{changeId\} --strict/);
  assert.match(skill, /guidance, not automatic permission/i);
  assert.match(skill, /ask the user/i);
  assert.match(skill, /not verified on this machine|未验证/i);
  assert.match(skill, /risk: read/i);
  assert.match(skill, /confidence: source-analysis/i);
});
```

- [ ] **Step 2: Run workflow generation test and verify it fails**

Run: `npm test -- test/workflow-generation.test.js`

Expected: FAIL because `renderWorkflowSkill()` does not accept registry context or render converted metadata.

- [ ] **Step 3: Accept registry context in generator options**

In `src/core/skill-generator.ts`, update the import:

```ts
import type { ImportedSkill, Scope, SkillRegistry, SkillSubcommand, ToolName, WorkflowDocument, WorkflowNode } from './types.js';
```

Update `GenerateWorkflowSkillOptions`:

```ts
  registry?: SkillRegistry;
```

Update the write call in `generateWorkflowSkill()`:

```ts
  fs.writeFileSync(path.join(skillDir, 'SKILL.md'), renderWorkflowSkill(options.workflow, options.registry));
```

Update the render signature:

```ts
export function renderWorkflowSkill(workflow: WorkflowDocument, registry: SkillRegistry = { skills: [] }): string {
```

- [ ] **Step 4: Render converted command safety section**

In `src/core/skill-generator.ts`, insert this before the closing backtick of the returned template, immediately after the Host Boundary section:

```ts
${renderConvertedCommandSafety(workflow, registry)}
```

Add these helper functions before `escapeDescription()`:

```ts
function renderConvertedCommandSafety(workflow: WorkflowDocument, registry: SkillRegistry): string {
  const entries = workflow.nodes
    .map((node) => convertedCommandEntry(node, registry))
    .filter((entry): entry is string => Boolean(entry));

  if (!entries.length) return '';

  return `
## Converted Command Safety

Converted command templates are guidance, not automatic permission. Before using any command template, verify the command is available locally and ask the user before running commands marked as confirmation-required, non-read, destructive, network, or manual-only.

${entries.join('\n')}
`;
}

function convertedCommandEntry(node: WorkflowNode, registry: SkillRegistry): string | null {
  const skill = registry.skills.find((candidate) => candidate.id === node.skillRef);
  if (!skill) return null;
  const command = findNodeCommand(skill, node);
  if (!command?.commandTemplate && !skill.cli && !skill.source) return null;
  const checks = [
    `template: ${command?.commandTemplate ?? 'not recorded'}`,
    command?.riskLevel ? `risk: ${command.riskLevel}` : '',
    command?.executionPolicy ? `policy: ${command.executionPolicy}` : '',
    command?.confidence ? `confidence: ${command.confidence}` : '',
    command?.confirmationRequired ? 'ask the user before running' : '',
    skill.cli?.available === false || skill.cli?.helpCaptured === false ? 'not verified on this machine; CLI help was not captured locally' : '',
  ].filter(Boolean);

  return `- Node \`${node.id}\` (${skill.displayName}${node.subcommand ? ` / ${node.subcommand}` : ''}): ${checks.join('; ')}.`;
}

function findNodeCommand(skill: ImportedSkill, node: WorkflowNode): SkillSubcommand | undefined {
  if (node.subcommand) return skill.subcommands.find((subcommand) => subcommand.name === node.subcommand);
  return skill.subcommands.find((subcommand) => subcommand.commandTemplate || subcommand.riskLevel || subcommand.executionPolicy || subcommand.confidence);
}
```

- [ ] **Step 5: Pass registry to generator from server route**

In `src/server/routes.ts`, update the generator call near the generate endpoint:

```ts
    const result = generateWorkflowSkill({ workflow: artifactWorkflow, projectDir: context.projectDir, scope: body.scope, tool: body.tool, overwrite: body.overwrite ?? false, registry });
```

- [ ] **Step 6: Mirror safety section in template artifact**

In `templates/workflow-SKILL.md`, add a section named `## Converted Command Safety` with this exact content:

```md
## Converted Command Safety

Converted command templates are guidance, not automatic permission. Before using any command template, verify the command is available locally and ask the user before running commands marked as confirmation-required, non-read, destructive, network, or manual-only.
```

- [ ] **Step 7: Run workflow/server tests and verify they pass**

Run:

```bash
npm test -- test/workflow-generation.test.js
npm test -- test/server.test.js
```

Expected: PASS for generator and server tests.

- [ ] **Step 8: Commit Task 5**

Run:

```bash
git add src/core/skill-generator.ts src/server/routes.ts templates/workflow-SKILL.md test/workflow-generation.test.js test/server.test.js
git commit -m "feat: render converted command safeguards"
```

Expected: commit succeeds after hooks.

---

### Task 6: Skill Source Compiler Contract Documentation

**Files:**
- Create: `docs/skill-source-compiler.md`

- [ ] **Step 1: Write contract document**

Create `docs/skill-source-compiler.md` with:

```md
# Skill Source Compiler Contract

`skill-source-compiler` is a reusable skill intended for `my-skills/skills/skill-source-compiler/`. It converts external tool source, documentation, and optional CLI help into Skillflow-ready skill directories.

## Target Directory

The reusable skill should live at:

```text
skills/skill-source-compiler/
├── SKILL.md
├── skillflow.json
└── examples/
```

Converted output defaults to:

```text
~/.skillflow/imported-skills/<tool-name>/
├── SKILL.md
└── skillflow.json
```

## Supported Inputs

- GitHub repository URL, such as an OpenSpec or Superpowers repository.
- Local source directory containing skill, command, or documentation files.
- Optional CLI command names whose `--help` output can be captured when installed locally.

## Collection Limits

The compiler may clone repositories, read local files, inspect documentation, and capture command help. It must not automatically publish, install packages globally, delete files, write outside the selected output directory, or execute generated command templates.

## Missing CLI Behavior

When a target CLI is unavailable, conversion still produces `SKILL.md` and `skillflow.json`. The output records `cli.available: false`, `cli.helpCaptured: false`, `cli.missingCommand`, install hints when available, and lower command confidence such as `source-analysis` or `docs-analysis`.

## Example OpenSpec Metadata

```json
{
  "name": "openspec",
  "displayName": "OpenSpec",
  "alias": "openspec",
  "mainSkill": "openspec",
  "source": {
    "type": "github",
    "url": "https://github.com/example/openspec",
    "commit": "abc123",
    "fingerprint": "sha256:abc"
  },
  "cli": {
    "command": "openspec",
    "available": false,
    "helpCaptured": false,
    "missingCommand": "openspec",
    "installHint": "Install OpenSpec before running CLI commands."
  },
  "generatedBy": {
    "name": "skill-source-compiler",
    "version": "0.1.0",
    "generatedAt": "2026-06-05T00:00:00.000Z"
  },
  "subcommands": [
    {
      "name": "validate",
      "displayName": "Validate",
      "prompt": "Validate an OpenSpec change.",
      "commandTemplate": "openspec validate {changeId} --strict",
      "riskLevel": "read",
      "executionPolicy": "confirm",
      "confirmationRequired": true,
      "confidence": "source-analysis",
      "arguments": [{ "name": "changeId", "required": true, "description": "OpenSpec change id" }]
    }
  ]
}
```

## Example Superpowers Metadata

```json
{
  "name": "superpowers",
  "displayName": "Superpowers",
  "alias": "superpowers",
  "mainSkill": "superpowers",
  "source": { "type": "local", "path": "/path/to/superpowers" },
  "cli": { "available": false, "helpCaptured": false },
  "generatedBy": { "name": "skill-source-compiler", "version": "0.1.0" },
  "subcommands": [
    {
      "name": "writing-plans",
      "displayName": "Writing Plans",
      "prompt": "Create a Superpowers implementation plan.",
      "riskLevel": "write",
      "executionPolicy": "manual-only",
      "confirmationRequired": true,
      "confidence": "docs-analysis"
    }
  ]
}
```
```

- [ ] **Step 2: Run documentation self-check**

Run:

```bash
rg -n "TODO|TBD" docs/skill-source-compiler.md
rg -n "skill-source-compiler|imported-skills|cli\.available|commandTemplate" docs/skill-source-compiler.md
```

Expected: first command has no matches; second command has multiple matches.

- [ ] **Step 3: Commit Task 6**

Run:

```bash
git add docs/skill-source-compiler.md
git commit -m "docs: define skill source compiler contract"
```

Expected: commit succeeds after hooks.

---

### Task 7: Full Verification

**Files:**
- No fixed file edits.

- [ ] **Step 1: Run full test suite**

Run: `npm test`

Expected: PASS.

- [ ] **Step 2: Run OpenSpec validation**

Run: `openspec validate add-skill-source-compiler --strict`

Expected: PASS.

- [ ] **Step 3: Verify implementation does not depend on local my-skills clone**

Run:

```bash
rg -n "my-skills|github.com/lininn/my-skills" src test docs templates
```

Expected: matches only in `docs/skill-source-compiler.md` or other documentation/plan files, not in runtime source or tests.

- [ ] **Step 4: Check git status**

Run: `git status --short`

Expected: only intentional working-tree changes remain; no generated build artifacts are staged unless expected by the repository.

- [ ] **Step 5: Mark OpenSpec task checklist complete after verification**

After verification confirms every implementation task is done, update `openspec/changes/add-skill-source-compiler/tasks.md` checkboxes from `[ ]` to `[x]`.

- [ ] **Step 6: Commit final checklist update**

Run:

```bash
git add openspec/changes/add-skill-source-compiler/tasks.md
git commit -m "chore: mark skill source compiler tasks complete"
```

Expected: commit succeeds after hooks.

---

## Self-Review

- Spec coverage: Tasks 1-3 cover metadata shape, validation, preservation, and converted scan root. Task 4 covers UI visibility. Task 5 covers generated workflow safety. Task 6 covers the reusable `my-skills/skills/skill-source-compiler/` contract and missing-CLI degradation. Task 7 covers full test/OpenSpec verification and local-clone independence.
- Placeholder scan: The plan contains no `TBD`, unexpanded edge-case instructions, or references to undefined helper names without implementation snippets.
- Type consistency: Converted metadata field names are consistent across TypeScript types, schema validation, tests, UI, generated workflow text, and docs: `source`, `cli`, `generatedBy`, `commandTemplate`, `riskLevel`, `executionPolicy`, `confirmationRequired`, `confidence`, `sideEffects`, `arguments`.
