# Tasks: Optimize Project Architecture

## 1. Server request utilities and bounded body parsing

- [ ] 1.1 Add `src/server/http.ts` with shared JSON response, structured error response, and bounded JSON body parsing helpers.
- [ ] 1.2 Replace inline `readJson` and `sendJson` logic in `src/server/routes.ts` with the shared helpers.
- [ ] 1.3 Add request body size limiting with a clear 413 response.
- [ ] 1.4 Add malformed JSON handling with a clear 400 response.
- [ ] 1.5 Add CORS headers for local API JSON responses.

## 2. Endpoint request validation

- [ ] 2.1 Add `src/server/request-validation.ts` with small guard functions for supported API body shapes.
- [ ] 2.2 Validate registry save and skill metadata write requests before touching storage or source skill files.
- [ ] 2.3 Validate skill scan/import request bodies before discovery.
- [ ] 2.4 Validate workflow save/validate request bodies before graph/resource validation.
- [ ] 2.5 Validate workflow generation request bodies before reading or writing generated artifacts.
- [ ] 2.6 Ensure all expected client failures return 4xx structured errors with an `error` string.

## 3. Static asset cache hardening

- [ ] 3.1 Expose cache clear/stats or dependency injection in `src/server/static.ts` for tests.
- [ ] 3.2 Ensure cached static asset hits do not perform repeated `existsSync`, `statSync`, or `readFileSync` work.
- [ ] 3.3 Add tests proving repeated asset requests return cached content.
- [ ] 3.4 Keep content types and path traversal protection unchanged.

## 4. Async skill and command discovery

- [ ] 4.1 Convert public discovery functions in `src/core/skill-discovery.ts` to async `fs.promises` flows.
- [ ] 4.2 Preserve deterministic sort order for skill directories and command files.
- [ ] 4.3 Update `src/server/routes.ts` skill scan/import handlers to await async discovery.
- [ ] 4.4 Update tests to cover known root discovery and manual import through temp directories.

## 5. Frontend module split

- [ ] 5.1 Change `src/web/index.html` to load `app.js` with `type="module"`.
- [ ] 5.2 Create `src/web/api.js` for the API client and non-2xx/network error handling.
- [ ] 5.3 Create `src/web/state.js` for initial state and shared state helpers.
- [ ] 5.4 Create `src/web/utils.js` for escaping, display names, path helpers, and isolated folder-picker frontmatter parsing.
- [ ] 5.5 Create `src/web/workflow.js` for workflow construction, compatibility checks, scope preview, and edge helpers.
- [ ] 5.6 Create renderer modules for skills, layer builder/workflow, and designer behavior.
- [ ] 5.7 Reduce `src/web/app.js` to initialization, event wiring, and high-level orchestration.
- [ ] 5.8 Preserve existing UI element IDs, tabs, controls, and CSS class contracts.

## 6. Shared workflow and validation behavior

- [ ] 6.1 Ensure server-side workflow scope derivation remains authoritative on save, validate, and generate.
- [ ] 6.2 Keep frontend scope derivation as preview-only and move it to the frontend workflow module.
- [ ] 6.3 Add duplicate-edge validation if not already present in `src/core/workflow-validation.ts`.
- [ ] 6.4 Add graph validation tests for duplicate edges and any missing proposal edge cases.

## 7. Tests and verification

- [ ] 7.1 Add server API tests for oversized bodies, malformed JSON, invalid body shapes, and structured 4xx errors.
- [ ] 7.2 Add static cache regression tests.
- [ ] 7.3 Add async discovery regression tests with isolated temp fixtures.
- [ ] 7.4 Update web asset tests to verify module loading and expected module files.
- [ ] 7.5 Run `npm test`.
- [ ] 7.6 Run a manual local UI smoke test after build.

## Amendments

### 2026-06-04: Duplicate edge regression coverage

- [ ] 8.1 Add an explicit workflow graph validation test for duplicate edges with the same `from` and `to`.
- [ ] 8.2 Verify the duplicate edge test expects `validateWorkflowGraph` to report `duplicate edge from <from> to <to>`.
- [ ] 8.3 Run `npm test`.
