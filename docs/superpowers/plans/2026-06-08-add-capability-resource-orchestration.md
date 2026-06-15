# Capability Resource Orchestration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. This plan designs Skillflow as a neutral orchestrator; the implementation runner is not part of the product model.

**Goal:** Upgrade Skillflow from skill-directory orchestration to a neutral capability graph, workflow graph, and execution policy system that can compose skills, assistant slash commands, CLI commands, MCP tools, browser actions, document references, workflows, approval gates, and manual handoffs.

**Architecture:** Capability resources describe stable identities, metadata, artifacts, and policies. Entrypoints describe concrete invocation surfaces. Workflow nodes reference a resource plus one entrypoint. Execution policy is separate from capability identity, so Skillflow can decide what can run automatically, what must ask, and what must stop for a manual result.

**Tech Stack:** TypeScript ES modules, Node.js built-in test runner, browser ES modules, native filesystem APIs, existing `.skillflow/` storage, optional host adapters for Claude Code/OpenSpec/Superpowers/gstack/CLI sources.

---

## Design Corrections from Codex Review

Codex review changed the plan in these ways:

- `.claude/**` and `~/.claude/**` discovery is no longer default. Claude-specific sources are opt-in adapters.
- `CapabilityEntrypoint` is now a discriminated union, not a bag of optional fields.
- Execution policy is split into automation policy, side effect, approval, human input, required host, and required tools.
- Host and execution surface are separate concepts.
- Manual metadata can be authoritative. It is no longer last by definition.
- OPSX is modeled separately from OpenSpec CLI. `opsx.assistant.propose` and `openspec.cli.validate` are different capabilities.
- Capability registry is versioned from the first node.
- Storage migration, artifact contracts, and neutral runtime output are explicit delivery nodes.
- Static UI string checks are not enough. UI tests must verify disabled states and validation behavior.

---

## Engineering Review Decision

Scope reduced for first implementation pass. Phase 1 will ship the capability orchestration kernel only:

1. Versioned capability schema and validators.
2. Adapter interface and precedence-based discovery coordinator.
3. Capability storage plus legacy skill registry migration.
4. Explicit `skillflow.json` metadata adapter.
5. Workflow capability validation for resource, entrypoint, host/surface, policy, and artifact flow.
6. Neutral workflow runtime renderer plus existing Claude skill renderer bridge.

Deferred from Phase 1:

- Concrete OPSX/OpenSpec/Superpowers profile adapters.
- Allowlisted CLI help capture.
- Capability API and UI migration.
- Mixed workflow template.

This keeps the diff small enough to verify while preserving the architecture Codex pushed for.

---

## File Structure

- `src/core/types.ts`: Define versioned capability registry, discriminated entrypoints, workflow edges, artifacts, policy, host, and execution surface types.
- `src/core/schema.ts`: Validate capability records, entrypoint unions, policy records, artifact contracts, and registry versions.
- `src/core/capability-adapter.ts`: Define the `CapabilityAdapter` interface and shared discovery context.
- `src/core/capability-resources.ts`: Normalize legacy imported skills into capability resources and expose lookup/migration helpers.
- `src/core/capability-storage.ts`: Read/write v2 capability registry, migrate legacy skill registry, and preserve rollback behavior.
- `src/core/resource-discovery.ts`: Coordinate opt-in adapters, apply precedence, capture evidence, and deduplicate resources.
- `src/core/adapters/skillflow-metadata.ts`: Read explicit `skillflow.json` v2 resource metadata.
- `src/core/adapters/opsx.ts`: Discover OPSX assistant workflow capabilities from explicit profile metadata or opt-in command roots.
- `src/core/adapters/openspec-cli.ts`: Discover OpenSpec CLI support capabilities, separate from OPSX assistant commands.
- `src/core/adapters/superpowers.ts`: Map Superpowers phase skills only when the adapter is explicitly enabled.
- `src/core/adapters/claude-skills.ts`: Optional Claude Code skill directory adapter.
- `src/core/adapters/claude-commands.ts`: Optional Claude Code slash command adapter.
- `src/core/adapters/cli-help.ts`: Allowlisted CLI help adapter with timeout, version capture, and environment-specific evidence.
- `src/core/workflow-validation.ts`: Validate capability references, entrypoint references, edge policy, artifacts, host/surface compatibility, and side-effect gates.
- `src/core/workflow-runtime.ts`: Render neutral workflow runtime instructions independent of Claude `SKILL.md`.
- `src/core/skill-generator.ts`: Render Claude-compatible workflow skill from the neutral runtime document.
- `src/server/routes.ts`: Add capability scan and registry endpoints while preserving existing skill endpoints during migration.
- `src/server/request-validation.ts`: Validate capability scan, registry, and workflow payloads.
- `src/web/api.js`: Add capability scan/registry client calls.
- `src/web/state.js`: Store capability registry beside legacy skill registry during migration.
- `src/web/render-skills.js`: Present resources/capabilities with kind, surface, policy, confidence, and evidence.
- `src/web/render-workflow.js`: Show capability compatibility and disabled states on cards.
- `src/web/workflow.js`: Build workflow nodes from capability id and entrypoint id.
- `docs/capability-resource-model.md`: Document model, adapter precedence, policies, artifacts, and host/surface boundaries.
- `docs/skill-source-compiler.md`: Update compiler contract so it emits v2 capability resources, not CLI-only subcommands.
- `docs/workflows/idea-to-implementation.md`: First mixed workflow template.
- Tests:
  - `test/capability-schema.test.js`
  - `test/capability-discovery.test.js`
  - `test/capability-storage.test.js`
  - `test/adapters-opsx.test.js`
  - `test/adapters-openspec-cli.test.js`
  - `test/adapters-superpowers.test.js`
  - `test/workflow-capabilities.test.js`
  - `test/server.test.js`
  - `test/web-assets.test.js`
  - existing legacy tests remain until migration completes.

---

## Delivery Nodes

### Node 1: Define Versioned Capability Schema

**Files:**
- Modify: `src/core/types.ts`
- Modify: `src/core/schema.ts`
- Create: `test/capability-schema.test.js`
- Create: `docs/capability-resource-model.md`

- [ ] **Step 1: Add failing schema tests for a versioned registry**

Create `test/capability-schema.test.js` with fixtures for `schemaVersion: 2`:

```js
const registry = {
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
        produces: [{ id: 'openspec-change', type: 'directory', required: true }],
        consumes: [{ id: 'idea', type: 'text', required: true }]
      },
      policy: {
        automation: 'ask',
        sideEffect: 'filesystem-write',
        approvalRequired: true,
        requiresHumanInput: true,
        requiresHosts: [{ host: 'claude-code', surface: 'slash-command' }],
        requiresTools: []
      },
      confidence: 'docs'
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
        produces: [{ id: 'validation-result', type: 'text', required: true }]
      },
      policy: {
        automation: 'auto',
        sideEffect: 'none',
        approvalRequired: false,
        requiresHumanInput: false,
        requiresHosts: [{ host: 'local', surface: 'shell' }],
        requiresTools: [{ name: 'openspec', availability: 'required' }]
      },
      confidence: 'cli-help'
    }
  ]
};
```

Expected failure before implementation: `validateCapabilityRegistry()` does not exist.

- [ ] **Step 2: Add discriminated types**

Add these core types in `src/core/types.ts`:

```ts
export type CapabilityKind =
  | 'skill'
  | 'assistant-slash-command'
  | 'assistant-workflow'
  | 'local-cli-command'
  | 'external-cli-command'
  | 'mcp-tool'
  | 'browser-action'
  | 'file-template'
  | 'human-approval'
  | 'manual-external-step'
  | 'documentation-reference'
  | 'workflow';

export type ExecutionHost = 'claude-code' | 'codex' | 'cursor' | 'local' | 'browser' | 'mcp' | 'human' | 'manual';
export type ExecutionSurface = 'skill' | 'slash-command' | 'shell' | 'mcp-tool' | 'browser' | 'human' | 'document';
export type AutomationPolicy = 'auto' | 'ask' | 'manual';
export type SideEffect = 'none' | 'filesystem-read' | 'filesystem-write' | 'destructive' | 'network' | 'external-service' | 'credentialed';
export type CapabilityConfidence = 'high' | 'source' | 'docs' | 'cli-help' | 'manual' | 'low';

export interface HostSurfaceRequirement {
  host: ExecutionHost;
  surface: ExecutionSurface;
}

export interface ToolRequirement {
  name: string;
  version?: string;
  availability: 'required' | 'optional' | 'unknown';
}

export interface CapabilityPolicy {
  automation: AutomationPolicy;
  sideEffect: SideEffect;
  approvalRequired: boolean;
  requiresHumanInput: boolean;
  requiresHosts: HostSurfaceRequirement[];
  requiresTools: ToolRequirement[];
}

export type CapabilityEntrypoint =
  | { id: string; kind: 'assistant-command'; displayName?: string; commandName: string; prompt?: string }
  | { id: string; kind: 'cli'; displayName?: string; commandTemplate: string; timeoutMs?: number }
  | { id: string; kind: 'skill'; displayName?: string; skillName: string; subcommand?: string }
  | { id: string; kind: 'mcp-tool'; displayName?: string; server: string; toolName: string }
  | { id: string; kind: 'browser-action'; displayName?: string; actionName: string }
  | { id: string; kind: 'manual'; displayName?: string; instructions: string; expectedResult: string };

export interface CapabilityArtifact {
  id: string;
  type: 'text' | 'json' | 'markdown' | 'path' | 'directory' | 'diff' | 'test-result' | 'url' | 'screenshot' | 'opaque';
  required: boolean;
  schemaRef?: string;
  description?: string;
}

export interface CapabilityArtifacts {
  consumes: CapabilityArtifact[];
  produces: CapabilityArtifact[];
}

export interface CapabilitySourceEvidence {
  type: 'skillflow-json' | 'profile' | 'declared-command' | 'declared-skill' | 'project-file' | 'cli-help' | 'manual';
  adapter: string;
  path?: string;
  command?: string;
  profile?: string;
  precedence: number;
}

export interface CapabilityResource {
  id: string;
  kind: CapabilityKind;
  displayName: string;
  description: string;
  source: CapabilitySourceEvidence;
  entrypoints: CapabilityEntrypoint[];
  artifacts: CapabilityArtifacts;
  policy: CapabilityPolicy;
  confidence: CapabilityConfidence;
}

export interface CapabilityRegistry {
  schemaVersion: 2;
  resources: CapabilityResource[];
}
```

- [ ] **Step 3: Implement schema validation**

In `src/core/schema.ts`, add `validateCapabilityRegistry()` and `validateCapabilityResource()` with checks for:

```text
- registry.schemaVersion === 2
- resource id is non-empty and stable
- entrypoints use exactly one discriminated shape
- policy.requiresHosts is non-empty
- policy.sideEffect and policy.automation are valid
- source.precedence is an integer
- artifact ids are non-empty
```

- [ ] **Step 4: Document the protocol**

Create `docs/capability-resource-model.md` with sections:

```md
# Capability Resource Model

## Capability Graph
## Entrypoints
## Artifact Contracts
## Workflow Graph
## Execution Policy
## Host and Surface Boundaries
## Adapter Precedence
## CLI Is Evidence, Not Assistant Workflow Semantics
```

- [ ] **Step 5: Verify Node 1**

Run:

```bash
npm test -- test/capability-schema.test.js
rg -n "Artifact Contracts|Host and Surface Boundaries|CLI Is Evidence" docs/capability-resource-model.md
```

Expected: tests pass and documentation contains the required sections.

---

### Node 2: Define Adapter Interface and Precedence

**Files:**
- Create: `src/core/capability-adapter.ts`
- Create: `src/core/resource-discovery.ts`
- Create: `test/capability-discovery.test.js`
- Modify: `docs/capability-resource-model.md`

- [ ] **Step 1: Add failing adapter precedence tests**

Create tests where three adapters emit the same id:

```js
const manual = resource({ id: 'example.tool.run', source: { type: 'manual', adapter: 'manual', precedence: 90 } });
const profile = resource({ id: 'example.tool.run', source: { type: 'profile', adapter: 'example', precedence: 80 } });
const cli = resource({ id: 'example.tool.run', source: { type: 'cli-help', adapter: 'cli-help', precedence: 20 } });
```

Expected winner: highest `source.precedence`, not hardcoded source type.

- [ ] **Step 2: Add adapter interface**

Create `src/core/capability-adapter.ts`:

```ts
import type { CapabilityResource } from './types.js';

export interface DiscoveryContext {
  homeDir: string;
  projectDir: string;
  enabledAdapters: string[];
  cliAllowlist: string[];
  includeUserHomeSources: boolean;
}

export interface CapabilityAdapter {
  id: string;
  discover(context: DiscoveryContext): Promise<CapabilityResource[]>;
}
```

- [ ] **Step 3: Implement coordinator**

`resource-discovery.ts` exports:

```ts
export async function discoverCapabilityResources(context: DiscoveryContext, adapters: CapabilityAdapter[]): Promise<CapabilityRegistry>;
```

Rules:

```text
- run only adapters listed in enabledAdapters
- never read user-home host files unless includeUserHomeSources is true
- dedupe by id using highest source.precedence
- if precedence ties, prefer higher confidence in order high > source > docs > manual > cli-help > low
```

- [ ] **Step 4: Document precedence**

Document this default precedence:

```text
100 explicit project `skillflow.json`
90 explicit manual metadata
80 tool profile adapters
70 declared assistant command metadata
70 declared skill metadata
50 project-local discovered files
20 CLI help
10 fallback inference
```

- [ ] **Step 5: Verify Node 2**

Run:

```bash
npm test -- test/capability-discovery.test.js
```

Expected: adapter interface and precedence tests pass.

---

### Node 3: Add Capability Storage and Legacy Migration

**Files:**
- Create: `src/core/capability-storage.ts`
- Modify: `src/core/storage.ts`
- Create: `test/capability-storage.test.js`
- Modify: `docs/capability-resource-model.md`

- [ ] **Step 1: Add failing storage tests**

Test these cases:

```text
- missing v2 registry returns { schemaVersion: 2, resources: [] }
- writing v2 registry persists schemaVersion
- legacy skill registry can be normalized into capability registry
- legacy registry file is not deleted during migration
```

- [ ] **Step 2: Implement paths**

Add storage helpers:

```ts
export function capabilityRegistryPath(root: string): string {
  return path.join(root, 'capabilities', 'index.json');
}
```

- [ ] **Step 3: Implement legacy normalization**

Create `normalizeImportedSkillToCapability(skill: ImportedSkill): CapabilityResource` in `src/core/capability-resources.ts`.

Rules:

```text
- legacy skill kind `skill` -> capability kind `skill`
- legacy command kind `command` -> capability kind `assistant-slash-command`
- subcommands become skill entrypoints
- promptOverrides are carried as entrypoint prompts
- source.precedence = 50 for project-local discovered files
```

- [ ] **Step 4: Preserve rollback**

Migration must write v2 capability registry without modifying the legacy `skills/index.json` file.

- [ ] **Step 5: Verify Node 3**

Run:

```bash
npm test -- test/capability-storage.test.js
```

Expected: v2 storage and legacy migration tests pass.

---

### Node 4: Implement Explicit Metadata Adapter First

**Files:**
- Create: `src/core/adapters/skillflow-metadata.ts`
- Create: `test/capability-discovery.test.js`
- Modify: `docs/skill-source-compiler.md`

- [ ] **Step 1: Add failing metadata adapter tests**

Fixture:

```text
<project>/.skillflow/imported-skills/example/skillflow.json
```

with:

```json
{
  "schemaVersion": 2,
  "resources": [
    {
      "id": "example.cli.run",
      "kind": "local-cli-command",
      "entrypoints": [{ "id": "default", "kind": "cli", "commandTemplate": "example run" }]
    }
  ]
}
```

Expected: metadata adapter returns the resource and sets missing defaults only where schema permits.

- [ ] **Step 2: Implement adapter**

Read explicit metadata roots from:

```text
<project>/.skillflow/imported-skills/**/skillflow.json
<home>/.skillflow/imported-skills/**/skillflow.json only when includeUserHomeSources is true
```

- [ ] **Step 3: Convert legacy metadata carefully**

When `skillflow.json` lacks `schemaVersion: 2`, convert legacy `subcommands[]` to capability resources with `confidence: 'manual'` and `source.precedence: 60`.

- [ ] **Step 4: Verify Node 4**

Run:

```bash
npm test -- test/capability-discovery.test.js
```

Expected: explicit metadata adapter passes.

---

### Node 5: Implement OPSX and OpenSpec CLI as Separate Adapters

**Files:**
- Create: `src/core/adapters/opsx.ts`
- Create: `src/core/adapters/openspec-cli.ts`
- Create: `test/adapters-opsx.test.js`
- Create: `test/adapters-openspec-cli.test.js`
- Modify: `docs/capability-resource-model.md`

- [ ] **Step 1: Add failing OPSX tests**

Expected ids:

```js
assertResource('opsx.assistant.propose', 'assistant-workflow', '/opsx:propose');
assertResource('opsx.assistant.explore', 'assistant-workflow', '/opsx:explore');
assertResource('opsx.assistant.apply', 'assistant-workflow', '/opsx:apply');
assertResource('opsx.assistant.sync', 'assistant-workflow', '/opsx:sync');
assertResource('opsx.assistant.archive', 'assistant-workflow', '/opsx:archive');
```

- [ ] **Step 2: Add failing OpenSpec CLI tests**

Expected ids:

```js
assertResource('openspec.cli.list', 'local-cli-command', 'openspec list');
assertResource('openspec.cli.list-specs', 'local-cli-command', 'openspec list --specs');
assertResource('openspec.cli.show-json', 'local-cli-command', 'openspec show <item> --json');
assertResource('openspec.cli.validate-strict', 'local-cli-command', 'openspec validate <item> --strict');
assertResource('openspec.cli.archive-yes', 'local-cli-command', 'openspec archive <change> --yes');
```

- [ ] **Step 3: Implement OPSX profile adapter**

This adapter emits profile-derived assistant capabilities. It must not shell out to OpenSpec.

- [ ] **Step 4: Implement OpenSpec CLI adapter**

This adapter emits CLI support capabilities. Mark:

```text
openspec init -> setup, filesystem-write, ask
openspec update -> setup, filesystem-write, ask
openspec validate -> none, auto allowed only when command is available
openspec archive --yes -> filesystem-write, ask
```

- [ ] **Step 5: Document the layer boundary**

Add:

```md
OPSX assistant workflows and OpenSpec CLI commands are different layers. `/opsx:propose` is an assistant workflow entry. `openspec validate <item> --strict` is a local CLI validation capability. Skillflow must never infer OPSX workflows from `openspec --help` alone.
```

- [ ] **Step 6: Verify Node 5**

Run:

```bash
npm test -- test/adapters-opsx.test.js test/adapters-openspec-cli.test.js
rg -n "OPSX assistant workflows and OpenSpec CLI commands are different layers" docs/capability-resource-model.md
```

Expected: adapters and docs pass.

---

### Node 6: Implement Superpowers as an Optional Profile Adapter

**Files:**
- Create: `src/core/adapters/superpowers.ts`
- Create: `test/adapters-superpowers.test.js`
- Modify: `docs/capability-resource-model.md`

- [ ] **Step 1: Add failing Superpowers adapter tests**

Expected ids:

```js
assertResource('superpowers.skill.brainstorming', 'skill');
assertResource('superpowers.skill.writing-plans', 'skill');
assertResource('superpowers.skill.executing-plans', 'skill');
assertResource('superpowers.skill.test-driven-development', 'skill');
assertResource('superpowers.skill.systematic-debugging', 'skill');
assertResource('superpowers.skill.verification-before-completion', 'skill');
assertResource('superpowers.skill.requesting-code-review', 'skill');
```

Policy assertions:

```js
assert.equal(resource('superpowers.skill.brainstorming').policy.sideEffect, 'filesystem-write');
assert.equal(resource('superpowers.skill.brainstorming').policy.approvalRequired, true);
assert.equal(resource('superpowers.skill.writing-plans').policy.approvalRequired, true);
assert.equal(resource('superpowers.skill.executing-plans').policy.sideEffect, 'filesystem-write');
assert.equal(resource('superpowers.skill.verification-before-completion').policy.sideEffect, 'none');
```

- [ ] **Step 2: Implement conservative phase mapping**

Do not parse `~/.claude/skills` by default. The adapter emits known profile resources when `enabledAdapters` includes `superpowers`.

- [ ] **Step 3: Add optional local evidence**

If `includeUserHomeSources` is true and a local skill file exists, attach evidence path and raise confidence from `manual` to `source`.

- [ ] **Step 4: Document optional source behavior**

Add:

```md
Superpowers profile resources can exist without reading user-home skill files. Local `~/.claude/skills` evidence may improve confidence only when user-home source discovery is explicitly enabled.
```

- [ ] **Step 5: Verify Node 6**

Run:

```bash
npm test -- test/adapters-superpowers.test.js
```

Expected: optional adapter tests pass.

---

### Node 7: Implement Allowlisted CLI Help Adapter

**Files:**
- Create: `src/core/adapters/cli-help.ts`
- Create: `test/capability-discovery.test.js`
- Modify: `docs/capability-resource-model.md`

- [ ] **Step 1: Add failing CLI safety tests**

Test cases:

```text
- adapter refuses commands not in cliAllowlist
- adapter uses spawn/execFile, not shell interpolation
- adapter times out help capture
- adapter records command version when available
- adapter marks evidence as environment-specific
```

- [ ] **Step 2: Implement allowlisted capture**

Rules:

```text
- only run exact binary names passed in cliAllowlist
- use `--help` and `--version` only
- timeout each capture at 3000ms
- do not execute generated command templates
- source.precedence = 20
- confidence = cli-help
```

- [ ] **Step 3: Verify Node 7**

Run:

```bash
npm test -- test/capability-discovery.test.js
```

Expected: CLI safety tests pass.

---

### Node 8: Upgrade Workflow Graph and Validation

**Files:**
- Modify: `src/core/types.ts`
- Modify: `src/core/workflow-validation.ts`
- Create: `test/workflow-capabilities.test.js`

- [ ] **Step 1: Add failing workflow graph tests**

Test cases:

```text
- missing resourceRef fails
- missing entrypointRef fails
- auto edge into manual automation fails
- destructive side effect without ask/manual edge fails
- required artifact not produced by any prior node fails
- unsupported host/surface target fails
- legacy skillRef requires explicit migration before validation
```

- [ ] **Step 2: Define explicit workflow edges**

Extend workflow edge model:

```ts
export interface WorkflowEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  mode: EdgeMode;
  prompt: string;
  condition?: string;
}
```

Keep existing fields, add `condition` only.

- [ ] **Step 3: Require explicit capability references**

New v2 workflow nodes must use:

```ts
resourceRef: string;
entrypointRef: string;
```

Legacy `skillRef` is supported only through a migration helper, not `resourceRef ?? skillRef` fallback.

- [ ] **Step 4: Validate artifact flow**

Validation must ensure required `consumes` artifacts are produced by earlier nodes or supplied by workflow entry context.

- [ ] **Step 5: Verify Node 8**

Run:

```bash
npm test -- test/workflow-capabilities.test.js
```

Expected: workflow capability validation passes.

---

### Node 9: Add Neutral Runtime Renderer and Claude Skill Renderer

**Files:**
- Create: `src/core/workflow-runtime.ts`
- Modify: `src/core/skill-generator.ts`
- Test: `test/workflow-generation.test.js`

- [ ] **Step 1: Add failing neutral runtime tests**

Expected generated runtime document says:

```text
assistant-command entrypoints are instructions for assistant slash-command surfaces
cli entrypoints are command templates and not automatic permission
manual entrypoints stop and require a result matching expectedResult
workflow edge mode owns next-step selection
```

- [ ] **Step 2: Implement neutral renderer**

`renderWorkflowRuntime(workflow, capabilityRegistry)` returns markdown independent of Claude `SKILL.md` frontmatter.

- [ ] **Step 3: Keep Claude skill generation as a target renderer**

`renderWorkflowSkill()` wraps the neutral runtime in Claude-compatible skill frontmatter and host-boundary text.

- [ ] **Step 4: Verify Node 9**

Run:

```bash
npm test -- test/workflow-generation.test.js
```

Expected: neutral and Claude-target generation tests pass.

---

### Node 10: Add Capability API and Persistence

**Files:**
- Modify: `src/server/routes.ts`
- Modify: `src/server/request-validation.ts`
- Test: `test/server.test.js`

- [ ] **Step 1: Add failing API tests**

Endpoints:

```text
GET /api/capabilities
PUT /api/capabilities
POST /api/capabilities/scan
```

- [ ] **Step 2: Implement scan request parser**

Accept:

```ts
{
  enabledAdapters?: string[];
  includeUserHomeSources?: boolean;
  cliAllowlist?: string[];
}
```

Reject unknown types. Default `includeUserHomeSources` to false.

- [ ] **Step 3: Implement persistence endpoints**

`GET` reads v2 capability registry. `PUT` validates and writes v2 capability registry.

- [ ] **Step 4: Preserve legacy endpoints**

Do not remove:

```text
POST /api/skills/scan
POST /api/skills/import
POST /api/skills/write-metadata
```

- [ ] **Step 5: Verify Node 10**

Run:

```bash
npm test -- test/server.test.js
```

Expected: new capability endpoints pass and legacy endpoints still pass.

---

### Node 11: Surface Capability Compatibility in UI

**Files:**
- Modify: `src/web/api.js`
- Modify: `src/web/state.js`
- Modify: `src/web/render-skills.js`
- Modify: `src/web/render-workflow.js`
- Modify: `src/web/workflow.js`
- Modify: `src/web/styles.css`
- Test: `test/web-assets.test.js`

- [ ] **Step 1: Add failing UI behavior tests**

Static assertions must cover labels:

```text
Capability
assistant-workflow
local-cli-command
manual-external-step
automation
sideEffect
confidence
requiresHosts
requiresTools
artifact
```

Behavior assertions must cover source strings for:

```text
- incompatible capabilities render disabled state
- manual automation shows stop-before-run warning
- CLI capabilities show “CLI template, not assistant command”
- missing required tools show “tool unavailable” warning
```

- [ ] **Step 2: Add capability API client**

In `src/web/api.js`, add `scanCapabilities()`, `readCapabilities()`, and `saveCapabilities()`.

- [ ] **Step 3: Add capability registry state**

In `src/web/state.js`, store:

```js
capabilityRegistry: { schemaVersion: 2, resources: [] }
```

- [ ] **Step 4: Render policy and compatibility badges**

Resource cards must show:

```text
kind · automation · side effect · confidence · host/surface · required tools
```

- [ ] **Step 5: Disable invalid workflow selections**

UI must prevent selecting a capability/entrypoint that fails current target host or required tool checks.

- [ ] **Step 6: Verify Node 11**

Run:

```bash
npm test -- test/web-assets.test.js
```

Expected: UI asset tests pass.

---

### Node 12: Update Skill Source Compiler Contract

**Files:**
- Modify: `docs/skill-source-compiler.md`
- Modify: `docs/capability-resource-model.md`

- [ ] **Step 1: Update compiler output contract**

`skill-source-compiler` must generate v2 metadata:

```json
{
  "schemaVersion": 2,
  "resources": [
    {
      "id": "opsx.assistant.propose",
      "kind": "assistant-workflow",
      "entrypoints": [{ "id": "default", "kind": "assistant-command", "commandName": "/opsx:propose" }]
    },
    {
      "id": "openspec.cli.validate-strict",
      "kind": "local-cli-command",
      "entrypoints": [{ "id": "strict", "kind": "cli", "commandTemplate": "openspec validate <item> --strict" }]
    }
  ]
}
```

- [ ] **Step 2: Document source-kind behavior**

Supported source kinds:

```text
skillflow-json
opsx-profile
openspec-cli
superpowers-profile
claude-skills
claude-commands
cli-help
manual
```

- [ ] **Step 3: Document CLI boundary**

Add:

```md
The compiler must not infer assistant workflow commands from CLI help. CLI help can create CLI capabilities only. Assistant workflows require command files, skill files, tool profile metadata, or explicit manual metadata.
```

- [ ] **Step 4: Verify Node 12**

Run:

```bash
rg -n "schemaVersion.*2|opsx-profile|must not infer assistant workflow commands from CLI help" docs/skill-source-compiler.md docs/capability-resource-model.md
```

Expected: required contract language exists.

---

### Node 13: Create the First Mixed Workflow Template

**Files:**
- Create: `docs/workflows/idea-to-implementation.md`
- Test: `test/workflow-generation.test.js`

- [ ] **Step 1: Document canonical mixed workflow**

Create `docs/workflows/idea-to-implementation.md`:

```md
# Idea to Implementation Workflow

## Nodes

1. `opsx.assistant.propose` captures the idea and produces change artifacts.
2. `openspec.cli.validate-strict` validates the change or spec artifacts.
3. `superpowers.skill.writing-plans` turns approved artifacts into an implementation plan.
4. `superpowers.skill.executing-plans` implements the approved plan.
5. `superpowers.skill.verification-before-completion` collects verification evidence.
6. `superpowers.skill.requesting-code-review` runs a separate review pass.
7. `opsx.assistant.archive` or `openspec.cli.archive-yes` archives the completed change after approval.

## Boundary Rule

OpenSpec CLI owns local validation and archive commands. OPSX owns assistant workflow entries. Superpowers owns one possible implementation discipline. Skillflow owns routing, compatibility, artifact flow, and execution policy.
```

- [ ] **Step 2: Add generation fixture for mixed entrypoints**

Create a test workflow containing:

```text
assistant-command → cli → skill → mcp-tool → browser-action → human-approval → manual
```

Expected generated runtime mentions every entrypoint kind and stops before manual handoff.

- [ ] **Step 3: Verify Node 13**

Run:

```bash
npm test -- test/workflow-generation.test.js
rg -n "Skillflow owns routing, compatibility, artifact flow" docs/workflows/idea-to-implementation.md
```

Expected: generation test and template documentation pass.

---

### Node 14: Full Verification and Migration Gate

**Files:**
- No fixed file edits.

- [ ] **Step 1: Run focused test suites**

Run:

```bash
npm test -- test/capability-schema.test.js test/capability-discovery.test.js test/capability-storage.test.js test/adapters-opsx.test.js test/adapters-openspec-cli.test.js test/adapters-superpowers.test.js test/workflow-capabilities.test.js
```

Expected: PASS.

- [ ] **Step 2: Run full test suite**

Run:

```bash
npm test
```

Expected: PASS.

- [ ] **Step 3: Validate OpenSpec state**

Run:

```bash
openspec validate --strict --no-interactive
```

Expected: PASS for active changes and specs, or an explicit report of unrelated existing OpenSpec issues.

- [ ] **Step 4: Verify docs have no unresolved placeholders**

Run:

```bash
rg -n "T[B]D|implement[ -]later|fill[ -]in[ -]details" docs/capability-resource-model.md docs/skill-source-compiler.md docs/workflows/idea-to-implementation.md
```

Expected: no matches. The bracketed pattern avoids matching this command text itself.

- [ ] **Step 5: Verify the reviewed architectural boundaries**

Run:

```bash
rg -n "discriminated|OPSX assistant workflows and OpenSpec CLI commands are different layers|includeUserHomeSources|artifact flow|neutral workflow runtime" docs/capability-resource-model.md docs/skill-source-compiler.md docs/workflows/idea-to-implementation.md
```

Expected: all reviewed boundaries are documented.

- [ ] **Step 6: Check working tree**

Run:

```bash
git status --short
```

Expected: only intentional changes remain.

---

## Self-Review

- Spec coverage: The revised plan covers capability graph, workflow graph, execution policy, discriminated entrypoints, host/surface separation, adapter precedence, explicit metadata, CLI safety, storage migration, artifact contracts, neutral runtime generation, UI compatibility, OpenSpec CLI versus OPSX distinction, optional Superpowers profile mapping, and full verification.
- Placeholder scan: The plan avoids unresolved placeholders and gives exact files, expected tests, and verification commands.
- Type consistency: Resource fields are consistent across types, schema validation, adapters, storage, workflow validation, UI, generated runtime text, and docs: `schemaVersion`, `id`, `kind`, `entrypoints`, `source`, `artifacts`, `policy`, and `confidence`.
- Codex review coverage: Addressed Codex items on `.claude` opt-in discovery, discriminated entrypoints, policy depth, host/surface split, adapter precedence, manual metadata precedence, OPSX/OpenSpec separation, id collision risk, CLI allowlist, explicit workflow edges, migration, artifact contracts, manual handoff semantics, neutral runtime, and generic adapter contract.

## Execution Options

1. **Subagent-Driven:** Dispatch one fresh implementation agent per node, review between nodes, and keep adapter/storage/UI work isolated.
2. **Inline Execution:** Execute nodes sequentially in this session using an implementation-plan runner with checkpoints after each node.

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 0 | NO REVIEWS YET | run if product scope changes |
| Codex Review | `/codex` | Independent 2nd opinion | 1 | issues_found, fixed in plan | 20 findings, 20/20 addressed in revised plan |
| Eng Review | `/plan-eng-review` | Architecture & tests | 1 | scope_reduced | Phase 1 kernel approved; defer adapters/API/UI/template |
| Design Review | `/plan-design-review` | UI/UX gaps | 0 | NO REVIEWS YET | optional unless UI flow changes expand |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | NO REVIEWS YET | recommended before UI/API migration |

- **CODEX:** Required deeper modeling: discriminated entrypoints, split policy, host/surface separation, opt-in host-file scanning, storage migration, artifact contracts, and neutral runtime output.
- **UNRESOLVED:** Full product rollout remains deferred until Phase 1 kernel lands and passes tests.
- **VERDICT:** Codex concerns incorporated. Eng review scope-reduced the implementation to the kernel, ready to implement Phase 1.
