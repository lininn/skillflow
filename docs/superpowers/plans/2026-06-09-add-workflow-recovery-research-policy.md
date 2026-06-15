# Workflow Recovery Core Implementation Plan

Source: `openspec/changes/add-workflow-recovery-research-policy/plan-ready.md`

## Status

- [x] Task 1: Define recovery core data model
- [x] Task 2: Add recovery state validation helpers
- [x] Task 3: Implement recovery storage paths
- [x] Task 4: Implement safe JSON writes
- [x] Task 5: Implement recovery event appends
- [x] Task 6: Implement run index read/write/rebuild
- [x] Task 7: Implement run status classification
- [x] Task 8: Implement authoritative pending task queue handling
- [x] Task 9: Implement run selection
- [x] Task 10: Implement task selection
- [x] Task 11: Implement bounded context hydration
- [x] Task 12: Generate loaded-context manifests
- [x] Task 13: Return precise missing-input prompts
- [x] Task 14: Implement workflow hash compatibility checks
- [x] Task 15: Update generated workflow skill recovery guidance
- [x] Task 16: Expose recovery status APIs if needed (not needed for V1 core helper + generated-skill contract)
- [x] Task 17: Show recovery candidates in UI if needed (not needed without API/UI entrypoint)
- [x] Task 18: Add end-to-end tests
- [x] Task 19: Update README

## Detailed Steps

### Task 1: Define recovery core data model

- [x] Add run status and task status union types in `src/core/types.ts`.
- [x] Add interfaces for run index, run index entry, run state, pending task, dependency ref, artifact ref, handoff ref, recovery event, recovery budget, and loaded-context manifest in `src/core/types.ts`.
- [x] Export these types from existing core type entry points if needed.
- [x] Validate with `npm test` or targeted type/test command.

### Task 2: Add recovery state validation helpers

- [x] Add validation helpers in `src/core/schema.ts` or a new `src/core/workflow-recovery.ts` for run status, task status, recovery budget, run index, and run state.
- [x] Ensure validation rejects unknown statuses, missing run ids, missing pending task ids, and invalid budget values.
- [x] Add unit tests for valid and invalid recovery state documents.
- [x] Run targeted tests.

### Task 3: Implement recovery storage paths

- [x] Add helper functions that resolve `.skillflow/runs/index.json` and per-run paths from an existing Skillflow storage root.
- [x] Add helpers for `state.json`, `events.jsonl`, handoff files, artifact summary/data files, and node status files.
- [x] Add path tests with temporary directories for global and project-like roots.

### Task 4: Implement safe JSON writes

- [x] Add temp-file then rename JSON write helper for recovery files.
- [x] Use deterministic pretty JSON formatting where existing project conventions allow.
- [x] Add tests proving repeated writes replace complete content.

### Task 5: Implement recovery event appends

- [x] Add event type and append helper that reads the last sequence number or maintains sequence during append.
- [x] Append JSONL events for run created, state updated, repair, selection, and hydration where needed.
- [x] Add tests for parseable JSONL and increasing sequence values.

### Task 6: Implement run index read/write/rebuild

- [x] Implement reading `runs/index.json` with validation.
- [x] Implement writing index through safe write helper.
- [x] Implement rebuild by scanning `.skillflow/runs/<runId>/state.json`.
- [x] Add tests for missing index, stale run ids, one active run, and multiple active runs.

### Task 7: Implement run status classification

- [x] Add `isActiveRunStatus` and `isTerminalRunStatus` helpers.
- [x] Add table-driven tests for all statuses.

### Task 8: Implement authoritative pending task queue handling

- [x] Add helper that extracts pending tasks from run state and treats them as authoritative.
- [x] Detect `currentNodeId` conflicts with pending tasks.
- [x] Log repair event when conflicts are found.
- [x] Add tests for matching and conflicting current-node cases.

### Task 9: Implement run selection

- [x] Add `selectRecoverableRun` or equivalent helper.
- [x] Auto-select exactly one active run.
- [x] Return compact candidates for multiple active runs without reading artifacts.
- [x] Add tests for zero, one, and multiple active runs.

### Task 10: Implement task selection

- [x] Add `selectPendingTask` or equivalent helper.
- [x] Auto-select exactly one ready task.
- [x] Sort multiple ready tasks by priority, dependency depth, workflow node order, createdAt, and id.
- [x] Return task candidates when ordering cannot decide.
- [x] Add ordering tests.

### Task 11: Implement bounded context hydration

- [x] Add hydration helper that loads declared dependencies, immediate handoff, and artifact summaries.
- [x] Enforce max artifact count, max dependency depth, max per-artifact summary estimate, and max total estimate.
- [x] Return a budget-exceeded result instead of loading beyond limits.
- [x] Add tests proving unrelated artifacts and runs are not loaded.

### Task 12: Generate loaded-context manifests

- [x] Create manifest entries for each loaded dependency/handoff/artifact summary.
- [x] Include ref, reason, token estimate, and hash.
- [x] Add tests comparing manifest entries with loaded files.

### Task 13: Return precise missing-input prompts

- [x] Define missing input result shape.
- [x] Return missing item details for absent dependency, handoff, or artifact summary.
- [x] Update generated workflow guidance if needed so agents ask for the specific missing item.
- [x] Add tests for missing dependency, handoff, and artifact paths.

### Task 14: Implement workflow hash compatibility checks

- [x] Add helper to hash canonical workflow JSON.
- [x] Store workflow hash/version in run state creation helpers.
- [x] Compare stored and current workflow hash during recovery.
- [x] Return normal, recovering, or blocked compatibility status.
- [x] Add tests for matching hash, compatible mismatch, and missing required node.

### Task 15: Update generated workflow skill recovery guidance

- [x] Update `templates/workflow-SKILL.md` to describe recovery state usage.
- [x] Update `src/core/skill-generator.ts` generated instructions if template is not the only source.
- [x] Add or update workflow generation tests to assert recovery guidance is present.

### Task 16: Expose recovery status APIs if needed

- [x] Inspect existing UI/server flow to decide whether a read-only API is needed for active runs and pending tasks.
- [x] If needed, add route validation and route handlers.
- [x] Add server tests for active run list and malformed recovery state.

### Task 17: Show recovery candidates in UI if needed

- [x] If API/UI scope is needed, add UI rendering for active runs, pending tasks, repair warnings, and loaded-context manifests.
- [x] Keep UI compact and avoid loading artifacts just to show lists.
- [x] Add web tests or browser QA for visible recovery state.

### Task 18: Add end-to-end tests

- [x] Add tests for multiple active runs.
- [x] Add tests for multiple pending tasks.
- [x] Add tests for workflow hash mismatch.
- [x] Add tests for hydration budget exceeded.
- [x] Add tests for index rebuild and repair events.

### Task 19: Update README

- [x] Document long-context recovery behavior.
- [x] Document run/task selection and recovery budget.
- [x] Document that subagent/network research are not runtime V1 features.
- [x] Review README for consistency with proposal/spec.

## Verification Commands

- `npm test`
- `npm run build` if available
- `openspec validate add-workflow-recovery-research-policy --strict`
