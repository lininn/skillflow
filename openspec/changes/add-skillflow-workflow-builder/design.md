# Design: Skillflow Workflow Builder

## Overview

Skillflow is a Node/TypeScript CLI that launches a local web application for composing existing AI-agent skills into generated workflow skills.

The first version is an authoring and generation tool. It does not provide a separate workflow execution runtime. Generated workflow skills contain enough instructions for Claude, Codex, and Cursor to execute the configured workflow by reading the adjacent `workflow.json`.

## Architecture

```text
skillflow CLI
  -> local HTTP server
     -> Web UI
        -> All Skills registry
        -> Workflow wizard
        -> Visual workflow designer
     -> File API
        -> scan known tool skill directories
        -> import manual skill paths
        -> save Skillflow state
        -> write skillflow.json metadata
        -> write workflow.json
        -> generate target-tool SKILL.md files
```

## Project Shape

The implementation should follow the OpenFlow package style:

- TypeScript package.
- Node >= 18.
- `commander` for CLI command routing.
- Native `fs`/`path` APIs for file operations.
- Templates for generated `SKILL.md` content.

Suggested source areas:

- `src/cli/`: command definitions.
- `src/server/`: local HTTP server and API routing.
- `src/core/`: tool path discovery, skill import, workflow validation, generation.
- `src/web/` or `web/`: frontend assets.
- `templates/`: generated workflow skill templates.

## Storage Model

Skillflow supports global and project scopes:

- Global root: `~/.skillflow/`
- Project root: `<project>/.skillflow/`

Suggested files:

- `skills/index.json`: normalized imported skill registry.
- `workflows/<workflowName>/workflow.json`: canonical workflow source.
- `workflows/<workflowName>/generated/`: optional generated preview artifacts.

Generated tool skills are written to selected tool directories:

- Codex: `.codex/skills/<workflow>/`
- Claude: `.claude/skills/<workflow>/`
- Cursor: `.cursor/skills/<workflow>/`

For global install, use the user's home directory as the base. For project install, use the selected project directory as the base.

## Tool Directory Discovery

Known skill roots:

- Claude global: `~/.claude/skills`
- Codex global: `~/.codex/skills`
- Cursor global: `~/.cursor/skills`
- Claude project: `<project>/.claude/skills`
- Codex project: `<project>/.codex/skills`
- Cursor project: `<project>/.cursor/skills`

Manual paths can point to either:

- A single skill directory containing `SKILL.md`.
- A directory containing multiple child skill directories.

## Imported Skill Metadata

The importer normalizes each skill into a stable record:

```json
{
  "id": "codex-global-openflow",
  "name": "openflow",
  "displayName": "OpenFlow",
  "alias": "of",
  "tool": "codex",
  "scope": "global",
  "sourcePath": "/Users/example/.codex/skills/openflow",
  "mainSkill": "openflow",
  "subcommands": [
    {
      "name": "proposal",
      "displayName": "Proposal",
      "prompt": ""
    }
  ],
  "aliasOf": null,
  "promptOverrides": {}
}
```

### Metadata Source Priority

1. Read explicit `skillflow.json` if present.
2. Parse `SKILL.md` frontmatter for name, description, and argument hint.
3. Detect sibling markdown files as subcommands.
4. Detect OpenFlow-style visible aliases where possible.
5. Let the user manually correct metadata in the All Skills tab.

Saving imported skill metadata updates Skillflow's registry. Writing `skillflow.json` into the imported skill directory should be explicit in the UI because it may touch global skill directories.

## Alias Detection

OpenFlow-style generated aliases, such as `openflow-build`, are useful for tool command pickers but should not always appear as separate primary skills.

Alias detection should look for generated text patterns that reference another skill and phase, but the result must stay user-editable.

Alias metadata should support:

- `aliasOf`: referenced primary skill id or name.
- `aliasCommand`: visible alias command.
- `subcommand`: the target subcommand represented by the alias.
- `aliasOnly`: whether it should be hidden from primary selection by default.

## Workflow Schema

`workflow.json` is the canonical source. Generated `SKILL.md` files are derived artifacts.

Required high-level fields:

```json
{
  "schemaVersion": 1,
  "name": "aaa",
  "displayName": "AAA Workflow",
  "description": "",
  "scope": "project",
  "targetTools": ["codex"],
  "entry": {
    "default": ["requirements"],
    "allowExplicitNode": true
  },
  "nodes": [],
  "edges": []
}
```

### Nodes

Nodes represent skill execution:

```json
{
  "id": "requirements",
  "layer": 1,
  "label": "Requirements",
  "skillRef": "codex-global-openflow",
  "subcommand": "proposal",
  "entryAlias": "a1",
  "prompt": ""
}
```

`prompt` is optional and constrains how the referenced skill/subcommand should run.

### Edges

Edges represent transition and context transformation:

```json
{
  "id": "requirements-to-spec",
  "from": "requirements",
  "to": "spec",
  "label": "Requirements to spec",
  "mode": "auto",
  "prompt": "Convert the requirements output into concise spec input."
}
```

Allowed `mode` values:

- `auto`: continue automatically.
- `ask`: ask the user before taking the edge.
- `manual`: skip unless explicitly selected or invoked.

The UI should visually emphasize edge prompts because they make flows such as "user prompt -> requirements -> spec" clearer.

## Graph Validation

The first version enforces a directed acyclic layered graph:

- Node ids are unique.
- Workflow command names are unique for the selected output scope.
- Edges must connect existing nodes.
- Edge source and target must be in different layers.
- Edge target layer must be greater than source layer.
- Same-layer edges are invalid.
- Backward edges are invalid.
- Cycles are invalid.
- Duplicate edges between the same node pair should be blocked or warned.

Validation should happen before saving and before generating tool skills.

## Runtime Semantics in Generated Skills

Generated workflow skills instruct the AI agent to:

1. Read adjacent `workflow.json`.
2. Parse invocation:
   - `/aaa`
   - `/aaa a1`
   - additional free-form user text
3. Select start node(s):
   - default entry when no explicit node is provided
   - matching `entryAlias`, node id, or subcommand when explicitly provided
4. Execute the selected node(s).
5. For each outgoing edge:
   - skip `manual` edges unless explicitly requested
   - follow a single unambiguous `auto` edge automatically
   - ask the user when multiple possible edges exist or edge mode is `ask`
6. Before executing a downstream node:
   - apply the edge prompt if present
   - apply the downstream node prompt if present
   - then follow the referenced skill/subcommand instructions

The generated skill should not claim that it can programmatically invoke another skill if the host tool does not support that. It should phrase execution as reading/following the referenced skill instructions and applying prompts in order.

## Web UI

The UI should be operational rather than marketing-oriented.

Primary tabs:

1. **All Skills**
   - Scan known tool directories.
   - Import manual paths.
   - Filter by tool and scope.
   - Display name, alias, source path, subcommands, alias status, and save status.
   - Edit normalized metadata.
   - Save to Skillflow registry.
   - Optionally write `skillflow.json` into source skill directory.

2. **Create Workflow**
   - Enter display name and English command name.
   - Select target scope and target tools.
   - Select first layer from imported skills.
   - Add additional layers from remaining skills.
   - Finish into visual designer.

3. **Designer**
   - Show nodes grouped by layer.
   - Create allowed cross-layer connections.
   - Block same-layer and backward connections.
   - Edit edge mode and edge prompt.
   - Edit node prompt as advanced configuration.
   - Validate graph.
   - Save `workflow.json`.
   - Generate selected target-tool skills.

## Generated Files

Each generated workflow skill directory should include:

- `SKILL.md`
- `workflow.json`

The generated `SKILL.md` should be concise and deterministic:

- Explain this is a Skillflow-generated workflow skill.
- Instruct the agent to read `workflow.json`.
- Define invocation parsing rules.
- Define node and edge execution rules.
- Define ambiguity handling.
- Preserve generated-file warnings.

## Error Handling

Expected user-facing errors:

- Imported path does not exist.
- Imported path does not contain `SKILL.md`.
- Skill metadata cannot be parsed.
- Attempted duplicate alias or command name.
- Workflow graph validation failure.
- Target tool skill directory already exists.
- Target output path is not writable.

Where destructive overwrites could occur, require explicit user confirmation in the UI.

## Testing Strategy

Use automated tests for core file and schema behavior:

- Skill path discovery.
- Skill import metadata priority.
- Subcommand detection from sibling markdown files.
- OpenFlow-style alias detection.
- Workflow graph validation.
- Workflow JSON persistence.
- Generated `SKILL.md` content.

Use manual or browser-level checks for the local UI:

- Launch command starts server.
- All Skills tab can import and edit metadata.
- Workflow designer blocks invalid edges.
- Generated skill files appear in selected target directories.

## Deferred Work

- `skillflow run` local runtime.
- Electron packaging.
- Cyclic workflows.
- Real-time collaboration.
- Marketplace or cloud sync.
- Automatic invocation APIs for host tools.
