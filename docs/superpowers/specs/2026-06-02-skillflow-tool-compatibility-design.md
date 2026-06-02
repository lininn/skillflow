# Skillflow Tool Compatibility Design

Date: 2026-06-02

## Goal

Fix Skillflow's workflow semantics so generated workflows do not imply impossible cross-tool automation.

Skillflow currently models two separate ideas but does not make the boundary explicit enough:

1. Resource source tool: where a skill or command comes from, such as Claude, Codex, Cursor, or manual import.
2. Workflow target tool: where the generated workflow skill is installed and executed.

The target tool is the execution host. A workflow generated for Claude is executed by Claude. A workflow generated for Codex is executed by Codex. Without a `skillflow run` runtime, one host cannot automatically invoke another host's skills.

## Decision

Adopt strict compatibility with manual cross-tool handoff.

```text
Same-tool node or manual resource -> auto / ask / manual are allowed
Cross-tool node                  -> manual only
Cross-tool auto or ask edge       -> validation error
```

Manual cross-tool handoff is allowed because it is honest: the generated skill stops, tells the user which external tool step to run, asks the user to paste the result back, and then continues.

## Host Boundary

Every generated workflow skill must include an explicit host boundary section.

```text
This workflow is generated for <target tool>.
The current host can automatically follow only compatible resources.
Resources from other tools are manual handoff steps.
```

When a manual edge reaches an incompatible node, the generated skill must instruct the host to:

1. Stop.
2. Tell the user which external tool/resource to run.
3. Ask the user to paste the result back.
4. Continue only after receiving that result.

The generated skill must not claim it can programmatically invoke another tool's skill.

## Compatibility Rules

A resource is compatible with a workflow target when:

```text
resource.tool === workflow target tool
resource.tool === "manual"
```

Examples:

```text
Claude workflow:
  Claude resource -> compatible
  manual resource -> compatible
  Codex resource  -> incompatible
  Cursor resource -> incompatible

Codex workflow:
  Codex resource  -> compatible
  manual resource -> compatible
  Claude resource -> incompatible
  Cursor resource -> incompatible

Cursor workflow:
  Cursor resource -> compatible
  manual resource -> compatible
  Claude resource -> incompatible
  Codex resource  -> incompatible
```

For workflows with multiple `targetTools`, validation is target-specific. A workflow may be generated for multiple targets only if each target version passes compatibility validation for that target. A resource that is compatible with Claude may still be incompatible with Codex.

## Graph Validation

Validation must reject any auto or ask edge that touches an incompatible node for the target being generated.

```text
if edge.mode in ["auto", "ask"]:
  edge.from and edge.to must both be compatible with the generation target

if edge.mode === "manual":
  cross-tool edges are allowed
```

The existing layered DAG rules remain:

- Node ids are unique.
- Edges reference existing nodes.
- Same-layer edges are invalid.
- Backward edges are invalid.
- Cycles are invalid.
- Duplicate edges are invalid.
- Project-scoped resources force project-scoped generation.

## Schema Validation

Strengthen schema validation at the file/API boundary. Runtime validation should reject malformed workflow documents before they reach generation or UI rendering.

Required checks:

- `schemaVersion` must be `1`.
- `name` must be a safe command name: lowercase letters, numbers, underscores, and hyphens only.
- `displayName` must be non-empty.
- `scope` must be `global` or `project`.
- `targetTools` must contain at least one supported tool.
- `entry.default` must be an array of node ids and every id must exist.
- `entry.allowExplicitNode` must be boolean.
- Every node must have:
  - non-empty `id`
  - positive integer `layer`
  - non-empty `label`
  - non-empty `skillRef`
  - string `prompt`
- Every edge must have:
  - non-empty `id`
  - non-empty `from`
  - non-empty `to`
  - valid `mode`: `auto`, `ask`, or `manual`
  - string `prompt`

## UI Design

Workflow creation should make target host selection explicit before resource selection.

```text
Step 1: Define workflow name and target tool
Step 2: Select resources by layer
Step 3: Connect nodes
Step 4: Validate and generate
```

Default resource filtering:

```text
Claude target -> show Claude + manual resources
Codex target  -> show Codex + manual resources
Cursor target -> show Cursor + manual resources
```

Add an advanced toggle:

```text
Show incompatible resources
```

When enabled, incompatible resources appear with a clear badge:

```text
Manual handoff required
```

If the user selects incompatible resources, the designer must:

- Make cross-tool edges default to `manual`.
- Prevent cross-tool edges from being saved as `auto` or `ask`.
- Show a clear error when validation fails.

Suggested Chinese UI copy:

```text
跨工具节点只能手动交接。当前宿主无法自动执行另一个工具的 Skill。
```

## Layer Semantics

Layers remain part of the design. A layer represents an execution phase, not a tool boundary.

```text
Layer 1: input or requirement shaping
Layer 2: spec or plan generation
Layer 3: review or verification
Layer 4: output or handoff
```

A layer may contain multiple compatible nodes. Incompatible nodes may appear only when the advanced toggle is enabled and must be reached through manual handoff.

## API Behavior

The validation endpoint should return compatibility errors along with graph/schema errors.

The generation endpoint should validate against the requested generation target before writing files.

If a workflow contains a target-incompatible auto or ask edge, generation must fail with a 400 response and a specific error message.

If target directory exists and `overwrite` is false, keep the existing `exists` response behavior.

## Generated Skill Behavior

Generated `SKILL.md` must include:

1. Runtime contract.
2. Host boundary.
3. Compatibility rules.
4. Manual handoff behavior.
5. Existing invocation parsing rules.
6. Existing edge mode behavior.

For manual cross-tool handoff, generated instructions should read like:

```text
If the next node belongs to a different tool, stop and ask the user to run that external tool step manually. Tell them the tool, resource name, subcommand if any, and the context to pass. Continue only after the user pastes the result back.
```

## Testing Plan

Automated tests should cover:

- Schema rejects malformed workflows.
- Schema rejects unsafe workflow names.
- Schema rejects empty `targetTools`.
- Schema rejects entry defaults pointing to missing nodes.
- Validation allows same-tool auto and ask edges.
- Validation allows manual cross-tool edges.
- Validation rejects auto and ask cross-tool edges.
- Generation includes host boundary instructions.
- Generation includes manual handoff instructions.
- Generation rejects incompatible auto/ask edges before writing files.
- UI assets expose incompatible-resource toggle and manual handoff copy.
- UI JavaScript defaults incompatible edges to manual.

Browser smoke test should cover:

```text
Import resources -> choose Claude target -> select Claude + manual resources -> create workflow -> connect auto edge -> save -> generate
```

A second smoke test should cover manual handoff:

```text
Choose Claude target -> enable incompatible resources -> select Codex node -> connect manual edge -> validate -> generated skill includes handoff instructions
```

## P1 Scope

- Strengthen schema validation.
- Add compatibility validation.
- Update generated skill semantics.
- Update UI filtering and manual handoff behavior.
- Add automated tests for the new semantics.

## P2 Scope

- Split `src/web/app.js` into focused files while keeping zero frontend dependencies.
- Add workflow delete support, or remove it from planning docs if intentionally out of scope.
- Add README with install, run, and generation examples.
- Add browser-level smoke tests.
- Sync OpenSpec task checkboxes with actual implementation state.
- Add duplicate workflow command/output path detection.

## Not In Scope

- `skillflow run` runtime.
- Programmatic cross-tool invocation.
- Electron packaging.
- Cloud sync or marketplace.
- Real-time collaboration.
- Automatic Claude/Codex/Cursor process orchestration.

## Data Flow

```text
User selects target tool
        |
        v
Resource picker filters compatible resources
        |
        v
User builds layered workflow
        |
        v
Designer validates graph + compatibility
        |
        v
Generation validates target-specific compatibility
        |
        v
SKILL.md + workflow.json written to target tool directory
        |
        v
Target host executes compatible nodes automatically
        |
        v
Manual cross-tool node reached?
        |
        +-- no  -> continue normally
        |
        +-- yes -> stop, ask user to run external tool, wait for pasted result
```

## Success Criteria

- Users cannot accidentally create an auto-running workflow that crosses tool hosts.
- Same-tool workflows remain simple and fast to create.
- Advanced users can still model cross-tool processes through explicit manual handoff.
- Generated skills describe what the host can and cannot do.
- API validation and UI validation agree.
- Tests prove the compatibility rules and generation behavior.
