# Optimize Project Architecture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden Skillflow's server/API boundaries, static asset cache, filesystem discovery, workflow validation, and frontend module structure without changing product behavior or adding dependencies.

**Architecture:** Keep the native Node HTTP server and add small internal helpers for body parsing, JSON responses, and request validation. Split browser code into native ES modules while preserving the current DOM IDs and CSS contracts. Convert skill discovery to async filesystem I/O and keep server-side workflow validation authoritative.

**Tech Stack:** Node.js >= 18, TypeScript, native `node:http`, native `fs/promises`, browser ES modules, Node `node:test`.

---

## File Structure

- `src/server/http.ts`: typed HTTP errors, bounded JSON body reader, JSON/CORS response helpers.
- `src/server/request-validation.ts`: runtime request body guards for every API endpoint.
- `src/server/routes.ts`: endpoint behavior only; delegates low-level HTTP and validation details.
- `src/server/static.ts`: static asset serving with explicit cache test helpers.
- `src/core/skill-discovery.ts`: async skill and command discovery.
- `src/core/workflow-validation.ts`: graph validation including duplicate edges.
- `src/web/api.js`: browser API client and error handling.
- `src/web/state.js`: shared UI state object.
- `src/web/utils.js`: HTML escaping, path/display helpers, folder-picker frontmatter parser.
- `src/web/workflow.js`: workflow construction, scope preview, resource compatibility, edge helper logic.
- `src/web/render-skills.js`: resource table rendering and alias edit binding.
- `src/web/render-workflow.js`: dashboard, layer builder, and workflow draft/designer markup rendering.
- `src/web/designer.js`: canvas edge drawing, drag state, zoom, inspector helpers.
- `src/web/app.js`: initialization, DOM wiring, high-level async flows.
- `test/server.test.js`: API boundary tests.
- `test/web-assets.test.js`: frontend module/static asset tests.
- `test/skill-import.test.js`: async discovery tests.
- `test/workflow-generation.test.js`: graph/generation validation tests.

## Tasks

### Task 1: Server HTTP Helpers

**Files:**
- Create: `src/server/http.ts`
- Modify: `src/server/routes.ts`
- Test: `test/server.test.js`

- [x] Add failing tests for malformed JSON and oversized API body.
- [x] Implement `HttpError`, `readJsonBody`, `sendJson`, and `sendError`.
- [x] Replace inline `readJson`/`sendJson` in `routes.ts`.
- [x] Verify malformed JSON returns 400 and oversized body returns 413.

### Task 2: API Request Validation

**Files:**
- Create: `src/server/request-validation.ts`
- Modify: `src/server/routes.ts`
- Test: `test/server.test.js`

- [x] Add failing tests for invalid registry, import, workflow, and generate payloads.
- [x] Implement request parsers with existing `validateSkillRegistry` and `validateWorkflowDocument`.
- [x] Replace route-level `as Type` casts with parser calls.
- [x] Verify invalid requests return 400 and do not write output files.

### Task 3: Static Cache Test Seam

**Files:**
- Modify: `src/server/static.ts`
- Test: `test/web-assets.test.js`

- [x] Add failing tests for cache clear/stats and repeated reads.
- [x] Export `clearStaticAssetCache` and `getStaticAssetCacheStats`.
- [x] Ensure cache hits return before filesystem checks.
- [x] Verify static content type/path traversal behavior still passes.

### Task 4: Async Skill Discovery

**Files:**
- Modify: `src/core/skill-discovery.ts`
- Modify: `src/server/routes.ts`
- Test: `test/skill-import.test.js`, `test/server.test.js`

- [x] Add/adjust tests to await `discoverManualPath` and `discoverSkillsInRoot`.
- [x] Convert public discovery functions and internal traversal helpers to async `fs.promises`.
- [x] Update scan/import routes to await async discovery.
- [x] Verify deterministic sorted results remain unchanged.

### Task 5: Frontend Foundation Modules

**Files:**
- Modify: `src/web/index.html`, `src/web/app.js`
- Create: `src/web/api.js`, `src/web/state.js`, `src/web/utils.js`
- Test: `test/web-assets.test.js`

- [x] Change app script to `type="module"` and add tests for module files.
- [x] Move API client to `api.js` with non-2xx/network error handling.
- [x] Move state initialization to `state.js`.
- [x] Move escaping/path/display/frontmatter helpers to `utils.js`.
- [x] Update `app.js` imports and preserve initial render behavior.

### Task 6: Frontend Workflow And Render Modules

**Files:**
- Modify: `src/web/app.js`
- Create: `src/web/workflow.js`, `src/web/render-skills.js`, `src/web/render-workflow.js`, `src/web/designer.js`
- Test: `test/web-assets.test.js`

- [x] Move workflow scope/resource compatibility/edge helper logic to `workflow.js`.
- [x] Move All Skills table rendering to `render-skills.js`.
- [x] Move dashboard/layer/designer markup rendering to `render-workflow.js`.
- [x] Move edge drawing, drag path, zoom, and inspector helpers to `designer.js`.
- [x] Keep existing DOM IDs, text markers, and class names required by tests.

### Task 7: Workflow Validation Edge Cases

**Files:**
- Modify: `src/core/workflow-validation.ts`
- Test: `test/workflow-generation.test.js`

- [x] Add explicit duplicate-edge regression test.
- [x] Confirm missing node, invalid edge mode, cycle, same-layer, and backward edge coverage.
- [x] Keep validation API returning these graph errors through existing server path.

### Task 8: Frontend Error Boundaries

**Files:**
- Modify: `src/web/app.js`, `src/web/api.js`
- Test: `test/web-assets.test.js`

- [x] Add `runAction` or equivalent high-level async wrapper.
- [x] Wrap scan/import/save/validate/generate flows so failed API calls show status errors.
- [x] Ensure success status messages are only shown after successful API responses.

### Task 9: Final Verification

**Files:**
- Modify as needed: tests only if verification exposes regressions.

- [x] Run `npm test`.
- [x] Run a local UI smoke using built server and browser automation or HTTP checks.
- [x] Update implementation status evidence.

### Task 10: Duplicate Edge Regression Test

**Files:**
- Modify: `test/workflow-generation.test.js`

- [x] Add a workflow graph validation assertion that creates two edges with `from: 'requirements'` and `to: 'spec'`.
- [x] Assert `validateWorkflowGraph` reports `duplicate edge from requirements to spec`.
- [x] Run `npm test`.

## Self-Review

- Spec coverage: API bounds/validation, structured errors, CORS, static cache, async discovery, frontend modules, workflow validation, and tests are mapped to tasks.
- Placeholder scan: no TBD/TODO placeholders remain in executable task text.
- Type consistency: planned helpers match existing route/core naming and current `WorkflowDocument`/`SkillRegistry` contracts.
