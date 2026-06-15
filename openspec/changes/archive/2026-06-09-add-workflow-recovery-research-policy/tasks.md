# Tasks: Workflow Recovery Core

## 1. Schema and Type Definitions

- [ ] 1.1 Define run index, run state, pending task, artifact ref, dependency ref, handoff ref, event, and loaded-context manifest types.
- [ ] 1.2 Add validation helpers for run status, task status, recovery budget, artifact refs, and workflow hash metadata.
- [ ] 1.3 Add tests for valid and invalid recovery state documents.

## 2. Recovery Storage Layer

- [ ] 2.1 Add file path helpers for `.skillflow/runs/index.json` and `.skillflow/runs/<runId>/` contents.
- [ ] 2.2 Implement temp-file then rename writes for recovery JSON files.
- [ ] 2.3 Implement a lock file or single-writer protocol for mutable recovery files.
- [ ] 2.4 Implement event append with monotonically increasing sequence numbers.
- [ ] 2.5 Add tests for atomic write behavior, stale index rebuild, and repair event logging.

## 3. Run Index and State Management

- [ ] 3.1 Implement run index read/write and rebuild from per-run `state.json` files.
- [ ] 3.2 Implement active and terminal run status classification.
- [ ] 3.3 Implement run state read/write with pending tasks as the authoritative recovery queue.
- [ ] 3.4 Detect `currentNodeId` and pending queue conflicts and log repair events.
- [ ] 3.5 Add tests for single active run, multiple active runs, missing index, and stale index scenarios.

## 4. Recovery Selection

- [ ] 4.1 Implement run selection logic that auto-selects one active run and requests user choice for multiple active runs.
- [ ] 4.2 Implement task selection logic that auto-selects one ready task.
- [ ] 4.3 Implement deterministic task ordering for multiple ready tasks.
- [ ] 4.4 Implement fallback user-choice behavior when deterministic ordering is unavailable.
- [ ] 4.5 Add tests for run and task selection without loading unrelated artifacts.

## 5. Bounded Context Hydration

- [ ] 5.1 Implement declared dependency, immediate handoff, and artifact summary loading for a selected task.
- [ ] 5.2 Implement recovery budget enforcement for max summary tokens, total tokens, artifact count, and dependency depth.
- [ ] 5.3 Generate loaded-context manifests with refs, reasons, token estimates, hashes, and totals.
- [ ] 5.4 Ask for specific missing inputs when required state, handoffs, or artifacts are unavailable.
- [ ] 5.5 Add tests proving recovery does not load all runs, all artifacts, raw history, or unrelated outputs.

## 6. Workflow Compatibility

- [ ] 6.1 Store workflow version/hash in run state when recovery state is created.
- [ ] 6.2 Compare stored workflow hash with current `workflow.json` during recovery.
- [ ] 6.3 Enter `recovering` mode when the hash differs but required nodes still exist.
- [ ] 6.4 Mark the run `blocked` and ask for migrate/restart/abandon when required nodes are missing.
- [ ] 6.5 Add tests for matching hash, compatible mismatch, and incompatible mismatch.

## 7. UI and Generated Skill Integration

- [ ] 7.1 Surface compact active run lists without loading run payloads.
- [ ] 7.2 Surface compact pending task lists for selected runs.
- [ ] 7.3 Show loaded-context manifest summaries and repair warnings.
- [ ] 7.4 Update generated workflow skill instructions to use recovery state when available and ask for specific missing inputs.
- [ ] 7.5 Add tests for generated workflow guidance and browser-visible recovery status where applicable.
