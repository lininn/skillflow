# Design: Optimize Project Architecture

## Overview

Skillflow already has a working TypeScript CLI, local HTTP server, core workflow model, and browser UI. This change hardens the current architecture without changing the product shape: no framework adoption, no database, no UI component library, and no endpoint path changes.

The optimization is a staged refactor across four surfaces:

- Server request handling: bounded request bodies, structured validation, consistent JSON errors, and lightweight middleware-style route utilities.
- Static asset delivery: cached HTML/CSS/JS responses with a clear test seam.
- Core module boundaries: shared parsing and workflow derivation helpers used by both server and UI where possible.
- Frontend maintainability: split `src/web/app.js` into focused modules while preserving the DOM contract in `src/web/index.html`.

## Current Shape

Current relevant files:

- `src/server/index.ts` creates the HTTP server and delegates API handling to `src/server/routes.ts`.
- `src/server/routes.ts` owns route matching, request body parsing, workflow validation, JSON response writing, and endpoint behavior.
- `src/server/static.ts` serves frontend assets and already keeps an in-memory cache keyed by URL path.
- `src/core/frontmatter.ts` parses frontmatter for the backend.
- `src/core/workflow-validation.ts` derives workflow scope and validates graph/resource compatibility.
- `src/core/skill-discovery.ts` still uses synchronous `fs` traversal.
- `src/web/app.js` owns state, API calls, rendering, workflow editing, graph drawing, utility functions, and browser-side frontmatter parsing.
- Tests are under `test/*.test.js` and run through `npm test`, which builds first.

## Architecture Decisions

### Keep Native Node HTTP

The server should keep using Node's `http` module. A small internal route utility is enough for the current API surface and respects the no-new-dependencies constraint.

Introduce `src/server/http.ts` for:

- `readJsonBody(req, options)` with byte limit and JSON parse errors mapped to typed failures.
- `sendJson(res, status, value, headers?)`.
- `sendError(res, status, code, message, details?)`.
- Method/path guard helpers where they reduce duplication.

`src/server/routes.ts` should continue owning endpoint behavior but stop owning low-level body parsing and response formatting.

### Validation Without New Dependencies

Runtime validation should use small TypeScript guard functions in `src/server/request-validation.ts` and existing core validators.

The goal is to reject malformed API input before it reaches core functions, not to create a full schema framework. Validation should cover all current request bodies:

- `POST /api/registry`
- `POST /api/skills/scan`
- `POST /api/skills/import`
- `POST /api/skills/write-metadata`
- `PUT /api/workflows/:name`
- `POST /api/workflows/:name/validate`
- `POST /api/workflows/:name/generate`

### Preserve Endpoint Paths And Response Shape Where Practical

Existing UI calls should keep working. Success responses should preserve current top-level fields. Error responses may become more structured, but should still include `error` as a human-readable message for compatibility with existing UI code.

### Static Cache Is Explicit And Testable

`src/server/static.ts` already caches assets. The change should make cache behavior explicit by exporting cache management or stats functions for tests, and by ensuring repeated reads of the same URL path do not hit disk again after the first successful load.

### Shared Frontend Utilities Use Native ES Modules

The browser app should be split into ES modules served from `src/web/`. `src/web/index.html` should load `app.js` as `type="module"`.

Suggested modules:

- `src/web/api.js`: API client and JSON error handling.
- `src/web/state.js`: initial state and state helpers.
- `src/web/utils.js`: escaping, path shortening, display names, frontmatter parsing only if still needed for folder-picker import.
- `src/web/workflow.js`: workflow construction, compatibility checks, scope derivation.
- `src/web/render-skills.js`: All Skills table/list rendering.
- `src/web/render-workflow.js`: layer builder and workflow draft rendering.
- `src/web/designer.js`: canvas rendering, edge drawing, zoom, inspector behavior.
- `src/web/app.js`: event wiring and high-level orchestration only.

Keep `src/web/styles.css` and `src/web/index.html` structurally compatible. Do not redesign the UI in this change.

### Remove Frontend/Backend Duplication By Moving Ownership

The backend already derives workflow scope authoritatively during save, validate, and generate. The UI should keep a lightweight preview of effective scope for user feedback, but final behavior must remain server-owned.

Frontmatter parsing duplication should be reduced by avoiding browser-side inference when importing from real paths. Browser folder-picker import may still need local parsing because the browser cannot send real source paths. If it remains, isolate it in `src/web/utils.js` and keep backend parsing as canonical for server-side imports.

### Async Discovery Boundary

`src/core/skill-discovery.ts` uses synchronous traversal. Convert public discovery APIs to async variants and update route callers. Keep implementation simple with `fs.promises` and bounded recursion through the existing directory traversal logic.

Because this touches many call sites and tests, do it after server request validation is covered.

### Test Strategy

Do not add dependencies. Use Node's built-in `node:test` and temp directories.

Add focused regression tests for:

- Request body size limit and malformed JSON.
- Endpoint body validation for representative invalid payloads.
- Static cache repeated lookup behavior.
- Async discovery parity for fixture directories.
- Frontend module asset references and expected exported functions.
- Existing graph validation edge cases that are not currently covered.

## Risks And Mitigations

- Frontend split can break event wiring silently. Mitigate with existing `test/web-assets.test.js` updates plus a manual UI smoke after build.
- API error shape changes can break UI status messages. Keep an `error` string on all error responses.
- Async discovery can change ordering. Preserve sorted output order in discovery functions and tests.
- Server validation can reject currently tolerated loose input. Keep validation to documented endpoint contracts and return clear 400 messages.

## Non-Goals

- No React/Vue/Svelte migration.
- No Express/Fastify middleware framework.
- No database or storage layout migration.
- No visual redesign.
- No production-grade observability stack.
