# Add Skillflow Workflow Builder

## Summary

Build **Skillflow**, a local CLI-launched web application for composing existing AI-agent skills into reusable workflow skills.

The first version focuses on authoring and generation:

- `skillflow` starts a local web management UI.
- The UI imports and manages Claude, Codex, and Cursor skills.
- Users design layered workflows visually with nodes and edges.
- Skillflow saves a machine-readable workflow definition.
- Skillflow generates standard workflow skills that can be invoked directly from Claude/Codex/Cursor, such as `/aaa` or `/aaa a1`.

The first version does **not** include a separate local runtime such as `skillflow run`. Workflow execution is prompt-driven by the generated skill and the current AI agent.

## Background

Existing skill systems are useful but mostly single-skill oriented. OpenFlow shows a useful pattern: a generated skill can coordinate multiple phases, keep state in project files, and expose visible aliases for tool command pickers.

Skillflow generalizes that idea:

- Import arbitrary existing skills.
- Normalize their metadata.
- Let users visually compose those skills into a workflow.
- Generate a new workflow skill that explains how the AI agent should execute the composed flow.

The user-facing discussion and visual planning screens should use Chinese. Code, file names, JSON fields, and generated machine schemas should use English.

## Goals

1. Provide a `skillflow` command that launches a local web UI.
2. Support both global and project-scoped workflows.
3. Provide an **All Skills** tab for importing, naming, editing, and saving skill metadata.
4. Support skill import from manual paths and known tool directories:
   - Claude global/project skills
   - Codex global/project skills
   - Cursor global/project skills
5. Detect skill subcommands using a layered strategy:
   - Prefer explicit `skillflow.json`.
   - Fall back to parsing `SKILL.md` and sibling markdown files.
   - Allow manual editing in the UI and save back to `skillflow.json`.
6. Provide a workflow creation flow:
   - Workflow display name.
   - Workflow English name / command name.
   - Layer-based skill selection.
   - Ability to add second and additional layers.
   - Each layer selects from remaining imported skills.
7. Provide a visual workflow designer:
   - Nodes represent skill or skill subcommand execution.
   - Edges represent transitions and context transformation.
   - First-layer nodes can connect to second-layer nodes.
   - Same-layer connections are disallowed.
   - Backward connections are disallowed in the first version.
8. Support optional prompts:
   - `node.prompt` constrains how a node's skill/subcommand runs.
   - `edge.prompt` describes how upstream output is transformed or passed into the downstream node.
   - The UI should emphasize edge prompts because they make flows such as "user prompt -> requirements -> spec" clearer.
9. Support hybrid workflow invocation:
   - `/aaa` starts from the workflow default entry behavior.
   - `/aaa a1` starts from a specific node or subcommand path.
   - The generated skill continues automatically when the graph and edge modes are unambiguous.
   - The generated skill asks the user when a branch is ambiguous or marked interactive.
10. Generate workflow skills for target tools:
    - `.codex/skills/<workflow>/SKILL.md`
    - `.claude/skills/<workflow>/SKILL.md`
    - `.cursor/skills/<workflow>/SKILL.md`

## Non-Goals

1. Do not implement `skillflow run` in the first version.
2. Do not build an Electron desktop app in the first version.
3. Do not support cyclic workflow graphs in the first version.
4. Do not require modifying imported skills' original `SKILL.md`.
5. Do not add new external workflow engines.

## Proposed Approach

Use a Node/TypeScript CLI and local web application, aligned with the existing OpenFlow project style.

### CLI

The `skillflow` command starts a local web server and opens or prints the local URL.

Initial command surface:

- `skillflow` or `skillflow ui`: start the web UI.
- Optional later commands can support status, export, or update, but they are not required for the first design.

### Storage

Skillflow supports both global and project-scoped state:

- Global state: `~/.skillflow/`
- Project state: `./.skillflow/`

Suggested files:

- `skills/index.json`: registry of imported skills.
- `workflows/<workflow>/workflow.json`: machine-readable workflow source.
- Generated skill directory per selected tool.

Imported skills may receive a `skillflow.json` metadata file in their own directory when the user saves metadata.

### Skill Metadata

Each imported skill should have normalized metadata:

- Stable id.
- Display name.
- Alias / short name.
- Tool source (`claude`, `codex`, `cursor`, or `manual`).
- Scope (`global` or `project`).
- Original path.
- Main skill name.
- Subcommands.
- Optional prompt overrides.
- Alias relationship if the skill is a visible alias for another skill.

OpenFlow-style phase aliases such as `openflow-build` should not be blindly treated as independent primary skills. Skillflow should detect or allow marking them as alias-only and group them under the main skill when appropriate.

### Workflow Model

`workflow.json` is the canonical machine-readable source. Generated `SKILL.md` files are derived artifacts.

Core workflow concepts:

- Workflow metadata:
  - display name
  - command name
  - description
  - scope
  - target tools
- Nodes:
  - id
  - layer
  - skill reference
  - optional subcommand
  - optional prompt
  - optional entry alias
- Edges:
  - from node
  - to node
  - optional prompt
  - mode: `auto`, `ask`, or `manual`
  - optional label
- Runtime policy:
  - default entry behavior
  - behavior for explicit entry, such as `/aaa a1`
  - ambiguity handling

### Edge Modes

Edges define how execution proceeds:

- `auto`: continue automatically.
- `ask`: ask the user before taking this edge.
- `manual`: only run when the user explicitly selects or invokes that path.

When a node has multiple outgoing edges:

- If there is one unambiguous `auto` edge, continue automatically.
- If there are multiple possible edges, ask the user unless the workflow defines an explicit policy.
- Manual edges are skipped unless explicitly requested.

### Generated Workflow Skill

Generated `SKILL.md` should instruct the AI agent to:

1. Read the adjacent `workflow.json`.
2. Parse the user's invocation:
   - `/aaa`
   - `/aaa a1`
   - Any free-form arguments after the command.
3. Select the start node(s).
4. For each transition:
   - Apply the edge prompt if present.
   - Apply the downstream node prompt if present.
   - Invoke or follow the referenced skill/subcommand instructions.
5. Continue according to edge mode and graph rules.
6. Ask the user when the graph is ambiguous or requires an `ask` decision.

### Web UI

The UI has at least two primary tabs:

1. **All Skills**
   - Import skill paths manually.
   - Scan known Claude/Codex/Cursor skill directories.
   - Show tool, scope, source path, alias, subcommands, and status.
   - Edit normalized metadata.
   - Save metadata back to Skillflow state and optional per-skill `skillflow.json`.

2. **Create Workflow**
   - Enter workflow display name and English command name.
   - Select first-layer skills from All Skills.
   - Add second and additional layers.
   - Select remaining skills per layer.
   - Finish into a visual workflow designer.
   - Connect nodes across layers.
   - Edit edge prompts and node prompts.
   - Save `workflow.json`.
   - Generate workflow skill files for selected tools.

## Design Decisions

- Product name: **Skillflow**.
- UI and visual brainstorming language: Chinese.
- Code and schema language: English.
- Use Node/TypeScript CLI plus a local web app.
- Support both global and project modes.
- Use JSON as the canonical workflow source.
- Generate Markdown `SKILL.md` files for agent execution.
- First version relies on generated skill instructions, not a separate local execution runtime.
- Prefer edge prompts as the primary visual expression of context flow.
- Keep node prompts as optional advanced configuration.

## Open Questions

1. Should generated workflow skills include visible alias skill directories for each entry node, similar to OpenFlow phase aliases?

## Amendments

### 2026-06-01: Claude Commands And Scope Derivation

Skillflow must treat Claude slash commands as composable workflow resources, not only `SKILL.md` directories. This is required for project-level OpenSpec commands such as `.claude/commands/openspec/proposal.md`, `.claude/commands/openspec/apply.md`, and `.claude/commands/openspec/archive.md` to appear as workflow nodes.

Workflow scope should be derived from the selected resources: if any selected node references a project-scoped skill or command, the generated workflow must be project-scoped; only workflows composed entirely from global resources should default to global generation.
2. Should global workflows be installable into project-local tool directories with one click?
3. Should Skillflow overwrite existing generated workflow skill directories automatically, or require confirmation when files already exist?
4. How much validation should the designer enforce before save:
   - no orphan nodes
   - every non-terminal node has an outgoing edge
   - no same-layer edges
   - no backward edges
   - no duplicate command names

## Risks

- Different tools may interpret skills and command discovery differently.
- AI-agent-driven workflow execution is less deterministic than a true runtime.
- Imported skills may not expose reliable subcommand structure.
- Alias detection can be imperfect and must remain editable by the user.
- Writing `skillflow.json` into imported skill directories may touch global skill folders; the UI should make this explicit.

## Success Criteria

- A user can launch `skillflow` and see a local web UI.
- A user can import skills from Claude, Codex, Cursor, and manual paths.
- A user can edit aliases and subcommands and save normalized metadata.
- A user can create a layered workflow and visually connect allowed nodes.
- The designer blocks same-layer and backward edges in the first version.
- A user can add prompts to edges and optionally to nodes.
- Skillflow saves a canonical `workflow.json`.
- Skillflow generates a valid workflow `SKILL.md`.
- The generated workflow skill supports `/aaa` and `/aaa a1` style invocation.
- The generated workflow skill can guide the AI agent through the configured workflow without `skillflow run`.
