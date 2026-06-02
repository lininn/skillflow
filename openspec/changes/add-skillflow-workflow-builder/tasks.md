# Tasks: Skillflow Workflow Builder

## 1. Package and CLI foundation

- [x] 1.1 Initialize the TypeScript package structure, package metadata, build script, and CLI entrypoint.
- [x] 1.2 Add the `skillflow` command with a default `ui` action that starts the local web server.
- [x] 1.3 Add shared constants for supported tools, global/project skill directories, and Skillflow storage paths.

## 2. Storage and schema layer

- [x] 2.1 Define TypeScript types for imported skills, subcommands, workflow nodes, workflow edges, and workflow documents.
- [x] 2.2 Implement global and project storage root resolution.
- [x] 2.3 Implement JSON read/write helpers for `skills/index.json` and `workflows/<name>/workflow.json`.
- [ ] 2.4 Add schema validation for imported skill records and workflow documents.

## 3. Skill import and metadata management

- [x] 3.1 Implement known tool skill directory discovery for Claude, Codex, and Cursor in global and project scopes.
- [x] 3.2 Implement manual skill path import for single skill directories and parent directories containing multiple skills.
- [x] 3.3 Implement metadata loading priority: `skillflow.json`, then `SKILL.md`, then sibling markdown files, then manual defaults.
- [x] 3.4 Implement subcommand detection from sibling markdown files.
- [x] 3.5 Implement editable OpenFlow-style alias detection and grouping metadata.
- [x] 3.6 Implement saving normalized metadata to Skillflow registry and optional `skillflow.json`.
- [x] 3.7 Implement Claude command discovery for global and project `.claude/commands/**/*.md` resources.
- [x] 3.8 Normalize command metadata separately from skill metadata, preserving command path, scope, source file, and invocation name.
- [x] 3.9 Persist global resources to the global registry and project resources only to the active project's registry, while showing a merged registry view.

## 4. Workflow model and validation

- [x] 4.1 Implement workflow creation with display name, English command name, scope, and target tools.
- [x] 4.2 Implement node creation from imported skill/subcommand selections and layer assignments.
- [x] 4.3 Implement edge creation with `auto`, `ask`, and `manual` modes plus optional edge prompts.
- [x] 4.4 Implement optional node prompts as advanced node configuration.
- [x] 4.5 Implement graph validation for unique ids, valid references, no same-layer edges, no backward edges, and no cycles.
- [ ] 4.6 Implement duplicate command/output path detection before generation.
- [x] 4.7 Implement effective workflow scope derivation from selected skill and command resources.
- [x] 4.8 Reject or force project-scoped generation when any selected resource is project-scoped.

## 5. Workflow skill generation

- [x] 5.1 Create a generated `SKILL.md` template for Skillflow workflow skills.
- [x] 5.2 Generate `workflow.json` next to each generated `SKILL.md`.
- [x] 5.3 Generate target tool output directories for selected Claude, Codex, and Cursor scopes.
- [ ] 5.4 Implement overwrite protection and explicit confirmation for existing generated directories.
- [x] 5.5 Ensure generated skills support `/workflow` and `/workflow entryAlias` invocation semantics.
- [x] 5.6 Ensure generated skills can execute nodes that reference command markdown resources as well as skill directories.

## 6. Local web server API

- [x] 6.1 Implement the local HTTP server and static frontend serving.
- [x] 6.2 Add API endpoints for scanning skills, importing manual paths, reading registry, and saving registry edits.
- [ ] 6.3 Add API endpoints for workflow create/read/update/delete.
- [x] 6.4 Add API endpoint for workflow validation.
- [x] 6.5 Add API endpoint for generating selected target-tool workflow skills.

## 7. Web UI

- [x] 7.1 Build the All Skills tab with filters, scan/import controls, metadata table, and edit/save flows.
- [x] 7.2 Build the workflow creation wizard for name, command name, target scope/tools, and layered skill selection.
- [x] 7.3 Build the visual designer with layer-based nodes and constrained edge creation.
- [x] 7.4 Add edge configuration UI for mode and edge prompt.
- [x] 7.5 Add node details UI for skill/subcommand reference and optional node prompt.
- [x] 7.6 Add validation and generation result feedback in the UI.

## 8. Verification

- [x] 8.1 Add automated tests for storage root resolution and JSON persistence.
- [x] 8.2 Add automated tests for skill import, subcommand detection, and alias grouping.
- [x] 8.3 Add automated tests for workflow graph validation.
- [x] 8.4 Add automated tests for generated `SKILL.md` and `workflow.json` output.
- [ ] 8.5 Run build, lint/typecheck, tests, and a manual local UI smoke test.

## 9. Tool compatibility and host boundary

- [x] 9.1 Strengthen workflow schema validation.
- [x] 9.2 Add target-specific compatibility validation.
- [x] 9.3 Reject cross-tool `auto` and `ask` edges.
- [x] 9.4 Allow cross-tool `manual` handoff.
- [x] 9.5 Update generated `SKILL.md` host boundary instructions.
- [x] 9.6 Update UI filtering and incompatible-resource messaging.
- [x] 9.7 Add tests for compatibility validation and generated handoff semantics.
