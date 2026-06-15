# Close Issues: optimize-project-architecture

## Verification Summary

- `npm test` passed: 38/38.
- `openspec validate optimize-project-architecture --strict` passed.
- Implementation plan checkboxes are all complete.
- Previous duplicate-edge test gap is resolved by `test/workflow-generation.test.js`.
- Initial `openspec archive optimize-project-architecture --yes` attempt was blocked because the target `skillflow` spec did not exist yet.
- Prerequisite change `add-skillflow-workflow-builder` has now been archived, creating `openspec/specs/skillflow/spec.md`.

## Design Consistency

| Item | Status | Evidence |
|------|--------|----------|
| Native Node HTTP kept | Consistent | `src/server/index.ts`, `src/server/routes.ts` still use native `node:http`; no Express/Fastify dependency was added. |
| Server HTTP helpers introduced | Consistent | `src/server/http.ts` provides bounded JSON parsing, JSON responses, CORS headers, and structured errors. |
| Runtime request validation without new dependencies | Consistent | `src/server/request-validation.ts` uses local guards plus existing schema validators. |
| Endpoint paths preserved | Consistent | Existing `/api/registry`, `/api/skills/*`, and `/api/workflows/*` paths remain in `src/server/routes.ts`. |
| Static cache is explicit and testable | Consistent | `src/server/static.ts` exposes cache clear/stats helpers; `test/web-assets.test.js` covers cache hits. |
| Frontend ES module split | Consistent | `src/web/index.html` loads `app.js` as a module; API/state/utils/workflow/render/designer modules exist. |
| Server remains authoritative for workflow scope | Consistent | `src/server/routes.ts` recalculates scope on save, validate, and generate. |
| Async discovery boundary | Consistent | Public discovery APIs in `src/core/skill-discovery.ts` are async; route callers await them. |

## Spec Consistency

| Requirement Area | Status | Evidence |
|------------------|--------|----------|
| Static UI asset cache | Implemented | `assetCache` hit path returns before filesystem checks; cache stats test passes. |
| Async skill discovery | Implemented | `discoverSkillsInRoot` and `discoverManualPath` are async and preserve sorted output in tests. |
| Browser folder-picker parser isolation | Implemented | Browser-side `parseFrontmatter` is isolated in `src/web/utils.js`. |
| Malformed/invalid workflow payloads | Implemented | `parseWorkflowRequest`; server tests cover malformed JSON and invalid workflow body. |
| Effective workflow scope preview/server authority | Implemented | Preview logic is in `src/web/workflow.js`; server route derivation remains authoritative. |
| Duplicate edge rejection | Implemented | `src/core/workflow-validation.ts` rejects duplicate edges; `test/workflow-generation.test.js` asserts `duplicate edge from requirements to spec`. |
| Invalid generation request | Implemented | `parseGenerateRequest`; server test covers invalid tool without writing output. |
| API body limit and structured errors | Implemented | `readJsonBody` returns 413 for oversized body and 400 for malformed JSON; tests cover both. |
| Frontend error boundary | Implemented | `runAction` wraps high-level async UI actions and reports failures to status text. |
| Isolated filesystem tests | Implemented | Tests use temp directories and static cache seams. |
| Graph edge-case tests | Implemented | Tests cover duplicate edge, missing node, invalid edge mode, cycle, same-layer edge, and backward edge. |

## Close Decision

No implementation or spec-consistency issues remain in this change. The prerequisite archive has completed, so this change is ready to archive.
