# Skillflow Workflow Builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Build the first version of Skillflow: a TypeScript CLI that starts a local Chinese Web UI for importing skills, designing layered workflows, saving `workflow.json`, and generating workflow `SKILL.md` files for Claude, Codex, and Cursor.

**Architecture:** A Node/TypeScript CLI starts a local HTTP server that serves a static Web UI and JSON APIs. Core modules handle skill discovery, metadata normalization, workflow validation, storage, and generated skill output. The generated skills execute through AI-agent instructions and adjacent `workflow.json`; there is no `skillflow run` runtime in this version.

**Tech Stack:** Node >= 18, TypeScript, `commander`, native `node:test`, native `http`, native `fs/path`, browser HTML/CSS/JS.

---

## File Map

- `package.json`: npm metadata, CLI bin, scripts, dependencies.
- `tsconfig.json`: TypeScript build settings.
- `bin/skillflow.js`: executable Node wrapper for compiled CLI.
- `src/cli/index.ts`: CLI command registration.
- `src/cli/ui.ts`: `skillflow` / `skillflow ui` server startup.
- `src/core/constants.ts`: supported tools, path constants, edge modes.
- `src/core/types.ts`: core Skillflow TypeScript types.
- `src/core/json.ts`: JSON read/write helpers.
- `src/core/storage.ts`: global/project storage root and registry/workflow persistence.
- `src/core/schema.ts`: runtime schema validation for registry and workflows.
- `src/core/frontmatter.ts`: simple frontmatter parser for `SKILL.md`.
- `src/core/skill-discovery.ts`: known root and manual path discovery.
- `src/core/skill-metadata.ts`: metadata normalization from `skillflow.json`, `SKILL.md`, sibling markdown files.
- `src/core/alias-detection.ts`: OpenFlow-style alias-only detection.
- `src/core/skill-registry.ts`: registry loading/saving and explicit `skillflow.json` writeback.
- `src/core/workflow.ts`: workflow constructors and helpers.
- `src/core/workflow-validation.ts`: layered DAG and command/output validation.
- `src/core/tool-targets.ts`: target tool output path resolution.
- `src/core/skill-generator.ts`: `SKILL.md` + `workflow.json` generation.
- `src/server/index.ts`: HTTP server bootstrap.
- `src/server/routes.ts`: API routing and JSON responses.
- `src/server/static.ts`: static file serving.
- `src/web/index.html`: Chinese Web UI shell.
- `src/web/styles.css`: operational dashboard styling.
- `src/web/app.js`: browser app logic for All Skills, workflow wizard/designer, API calls.
- `templates/workflow-SKILL.md`: generated workflow skill template.
- `test/*.test.js`: native node tests for core modules and server behavior.

## Tasks

### Task 1: Package and CLI foundation

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `bin/skillflow.js`
- Create: `src/cli/index.ts`
- Create: `src/cli/ui.ts`
- Create: `src/core/constants.ts`
- Test: `test/cli.test.js`

- [x] Write failing CLI tests for help output and default command startup wiring.
- [x] Run `npm test -- test/cli.test.js` and verify the tests fail because files do not exist.
- [x] Implement package metadata, TypeScript config, bin wrapper, CLI command registration, and constants.
- [x] Run `npm test -- test/cli.test.js` and verify the tests pass.
- [x] Run `npm run build` and `node bin/skillflow.js --help`.

### Task 2: Core types, JSON, storage, and schema

**Files:**
- Create: `src/core/types.ts`
- Create: `src/core/json.ts`
- Create: `src/core/storage.ts`
- Create: `src/core/schema.ts`
- Test: `test/storage-schema.test.js`

- [x] Write failing tests for storage root resolution, JSON roundtrip, missing defaults, and invalid workflow edge modes.
- [x] Run `npm test -- test/storage-schema.test.js` and verify failure.
- [x] Implement core types, JSON helpers, storage helpers, and validation functions.
- [x] Run `npm test -- test/storage-schema.test.js` and verify pass.

### Task 3: Skill discovery and metadata normalization

**Files:**
- Create: `src/core/frontmatter.ts`
- Create: `src/core/skill-discovery.ts`
- Create: `src/core/skill-metadata.ts`
- Create: `src/core/alias-detection.ts`
- Create: `src/core/skill-registry.ts`
- Test: `test/skill-import.test.js`

- [x] Write failing tests for known root discovery, manual parent import, `skillflow.json` priority, `SKILL.md` fallback, sibling subcommand detection, and OpenFlow alias grouping.
- [x] Run `npm test -- test/skill-import.test.js` and verify failure.
- [x] Implement discovery, parsing, normalization, alias detection, registry persistence, and explicit `skillflow.json` writeback.
- [x] Run `npm test -- test/skill-import.test.js` and verify pass.

### Task 4: Workflow constructors, validation, and generation

**Files:**
- Create: `src/core/workflow.ts`
- Create: `src/core/workflow-validation.ts`
- Create: `src/core/tool-targets.ts`
- Create: `src/core/skill-generator.ts`
- Create: `templates/workflow-SKILL.md`
- Test: `test/workflow-generation.test.js`

- [x] Write failing tests for workflow creation, valid forward edges, same-layer rejection, backward rejection, cycle rejection, invalid references, generation paths, generated content, and overwrite protection.
- [x] Run `npm test -- test/workflow-generation.test.js` and verify failure.
- [x] Implement workflow helpers, validation, target path resolution, and workflow skill generation.
- [x] Run `npm test -- test/workflow-generation.test.js` and verify pass.

### Task 5: Local server APIs

**Files:**
- Create: `src/server/index.ts`
- Create: `src/server/routes.ts`
- Create: `src/server/static.ts`
- Modify: `src/cli/ui.ts`
- Test: `test/server.test.js`

- [x] Write failing tests for health, registry read/save, workflow save/validate, and generation API behavior.
- [x] Run `npm test -- test/server.test.js` and verify failure.
- [x] Implement native HTTP server, static serving, JSON body parsing, and API routes.
- [x] Run `npm test -- test/server.test.js` and verify pass.

### Task 6: Chinese operational Web UI

**Files:**
- Create: `src/web/index.html`
- Create: `src/web/styles.css`
- Create: `src/web/app.js`
- Modify: `src/server/static.ts`
- Test: `test/web-assets.test.js`

- [x] Write failing tests that assert the web assets contain All Skills, workflow creation, designer, Chinese labels, and required form controls.
- [x] Run `npm test -- test/web-assets.test.js` and verify failure.
- [x] Implement the static Chinese UI for All Skills, workflow creation, layered designer, edge/node prompt editing, validation, and generation feedback.
- [x] Run `npm test -- test/web-assets.test.js` and verify pass.

### Task 7: Final verification

**Files:**
- Modify as needed from earlier tasks.

- [x] Run `npm run build`.
- [x] Run `npm test`.
- [x] Run `node bin/skillflow.js --help`.
- [x] Start `node bin/skillflow.js --host 127.0.0.1 --port 0` long enough to confirm it prints a local URL.
- [x] Run `openspec validate add-skillflow-workflow-builder --strict`.
- [x] Update this plan's checkboxes to reflect completed work.

