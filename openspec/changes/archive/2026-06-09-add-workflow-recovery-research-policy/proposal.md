# Add Workflow Recovery Core

## Why

Skillflow workflows can span long conversations, manual handoffs, generated artifacts, and multiple unfinished workflow runs. When conversation context is lost, the agent should not rely on memory or ask the user to paste everything again.

The runtime needs a durable recovery contract that can answer:

- Which workflow runs are unfinished?
- Which task inside a selected run should resume next?
- What minimal state, handoff, and artifact summaries must be loaded?
- What required inputs are missing and should be requested from the user?

This change focuses on workflow recovery only. Network research and subagent orchestration may be used by an AI agent as external help, but they are not runtime features for this change.

## What Changes

- Define a durable run layout under `.skillflow/runs/`.
- Add `runs/index.json` so recovery can handle multiple unfinished runs, similar to OpenSpec active changes.
- Add a compact per-run `state.json` recovery contract.
- Add explicit pending task queues so branching or paused workflows do not depend on a single `currentNodeId`.
- Add append-only `events.jsonl` for audit and repair.
- Store handoff payloads and artifact summaries outside `state.json`.
- Define deterministic run and task selection rules.
- Define bounded recovery loading rules so restoration does not cause context explosion.
- Record workflow version/hash so recovery can detect changed workflow definitions.
- Require atomic writes and an index rebuild path for file-based state.

## Proposed Runtime Shape

```text
.skillflow/
  runs/
    index.json
    <runId>/
      state.json
      events.jsonl
      handoffs/
        <handoffId>.json
      artifacts/
        <artifactId>.summary.md
        <artifactId>.json
      nodes/
        <nodeId>/
          status.json
```

Raw/full artifacts are not retained by default in this change. If future work needs raw payload retention, it should define explicit TTL, privacy, and loading policy.

## Run Index

`runs/index.json` lists unfinished and recent runs without loading every run payload:

```json
{
  "activeRunIds": ["run-a", "run-b"],
  "runs": [
    {
      "runId": "run-a",
      "workflowId": "workflow-id",
      "workflowName": "Example Workflow",
      "status": "needs_input",
      "currentNodeId": "review-plan",
      "updatedAt": "2026-06-09T00:00:00.000Z",
      "summary": "Waiting for user to choose the next pending task"
    }
  ]
}
```

Active run statuses:

- `running`
- `paused`
- `blocked`
- `needs_input`
- `recovering`

Terminal run statuses:

- `completed`
- `failed`
- `cancelled`

If `runs/index.json` is missing or stale, the runtime should be able to rebuild it by scanning `.skillflow/runs/<runId>/state.json` files.

## Run State

`state.json` should stay compact:

```json
{
  "schemaVersion": 1,
  "workflowId": "workflow-id",
  "workflowVersion": "1",
  "workflowHash": "sha256:...",
  "runId": "run-id",
  "status": "needs_input",
  "completedNodeIds": [],
  "currentNodeId": "review-plan",
  "nextNodeId": null,
  "pending": {
    "nodes": ["review-plan"],
    "tasks": [
      {
        "id": "task-001",
        "nodeId": "review-plan",
        "status": "ready",
        "priority": 10,
        "createdAt": "2026-06-09T00:00:00.000Z",
        "summary": "Resume plan review from artifact summaries"
      }
    ]
  },
  "dependencyRefs": [],
  "artifactRefs": [
    {
      "id": "artifact-001",
      "kind": "summary",
      "summaryPath": "artifacts/artifact-001.summary.md",
      "dataPath": "artifacts/artifact-001.json",
      "hash": "sha256:..."
    }
  ],
  "lastHandoff": "handoff-003",
  "failure": null,
  "recovery": {
    "loadPolicy": "declared_dependencies_only",
    "maxSummaryTokensPerArtifact": 600,
    "maxTotalRecoveryTokens": 3000,
    "maxArtifactsLoaded": 5,
    "maxDependencyDepth": 2
  }
}
```

`pending.nodes` and `pending.tasks` are authoritative. `currentNodeId` is a convenience pointer for display and simple linear workflows. If `currentNodeId` conflicts with the pending queue, recovery should prefer `pending.tasks` and log a repair event.

## Task Statuses

Pending task status values:

- `ready`: can resume now
- `running`: currently executing
- `waiting`: waiting for user or external input
- `blocked`: cannot proceed until a dependency is resolved
- `completed`: finished
- `failed`: attempted and failed
- `skipped`: intentionally not executed

## Recovery Selection Rules

1. Read `.skillflow/runs/index.json` first.
2. If exactly one active run exists, select it automatically.
3. If multiple active runs exist, show a compact list with `runId`, `workflowName`, `status`, `currentNodeId`, `updatedAt`, and `summary`, then ask the user which run to resume.
4. Read only the selected run's `state.json`.
5. If the selected run has exactly one `ready` pending task, select it automatically.
6. If multiple pending tasks are ready, use workflow-declared deterministic ordering if available.
7. If no deterministic ordering exists, show a compact task list and ask the user which task to continue.
8. Never load all active runs or all pending task artifacts just to decide.
9. After task selection, load only declared dependencies, immediate handoff, and required artifact summaries within the recovery budget.
10. If required inputs are missing, ask the user for the specific missing item instead of asking for broad context.

Deterministic ordering should use stable fields in this order:

1. explicit task priority, descending
2. dependency depth, shallowest first
3. workflow node order
4. task `createdAt`, oldest first
5. task id, lexical order

## Bounded Recovery Context

Recovery must produce a loaded-context manifest whenever it hydrates context:

```json
{
  "runId": "run-id",
  "taskId": "task-001",
  "loaded": [
    {
      "ref": "artifact:artifact-001",
      "reason": "declared dependency",
      "tokensEstimate": 420,
      "hash": "sha256:..."
    }
  ],
  "totalTokensEstimate": 980
}
```

The runtime should refuse to load more than the configured recovery budget unless the user explicitly approves a larger load.

## Workflow Compatibility

`state.json` records the workflow version/hash used when the run started. On recovery:

- If the current `workflow.json` hash matches, resume normally.
- If the hash differs but the current node and pending tasks still exist, enter `recovering` mode and warn the user.
- If required nodes no longer exist, mark the run `blocked` and ask the user whether to migrate, restart, or abandon the run.

## File Safety

The file-based runtime must avoid corrupting recovery state:

- Write JSON files with temp-file then rename.
- Use a lock file or single-writer protocol for `state.json`, `events.jsonl`, and `runs/index.json`.
- Append events with monotonically increasing sequence numbers.
- Provide an index rebuild path that reconstructs `runs/index.json` from per-run `state.json` files.
- Log repair events when stale index entries or inconsistent pointers are fixed.

## Non-Goals

- Do not implement network research as a Skillflow runtime feature in this change.
- Do not implement subagent orchestration as a Skillflow runtime feature in this change.
- Do not add MCP/tool/subagent executor selection policy in this change.
- Do not store raw conversation history or subagent transcripts in `state.json`.
- Do not load all checkpoints, all artifacts, all web pages, or all prior agent outputs during recovery.
- Do not make recovery depend on subagents.
- Do not build a full agent orchestration framework into the recovery layer.
- Do not remove existing `workflow.json` runtime behavior.

AI agents may still use subagents, web search, Codex, or other external tools while helping the user recover context. That is an execution strategy outside the Skillflow runtime contract. The durable runtime contract should remain tool-agnostic.

## Amendments

### 2026-06-09: Multiple unfinished runs and tasks

- Reason: recovery must handle OpenSpec-like situations where more than one workflow run or task is unfinished.
- Change: added `runs/index.json`, explicit pending task queues, and recovery selection rules for multiple active runs or ready tasks.
- Decision: `currentNodeId` remains a convenience pointer, but `pending.nodes` and `pending.tasks` are the authoritative recovery queue for branching or parallel workflows.

### 2026-06-09: Scope narrowed to recovery core

- Reason: network search and subagent discussion was used to research better designs, but this project change should not implement network research or subagent orchestration as runtime features.
- Change: removed Query/subagent executor policy from the V1 scope and kept only workflow recovery core behavior.
- Decision: subagents remain valid AI assistance tools outside the runtime contract; Skillflow recovery must work without them.

## Open Questions

- Should this runtime policy live only in generated `workflow.json`, or also in `skillflow.json` metadata?
- What exact JSON schema should be used for `state.json`, `events.jsonl`, handoffs, run index, pending tasks, and loaded-context manifests?
- Should stale or terminal runs be retained indefinitely, or cleaned up after a configurable TTL?
- How should the UI expose active run selection, pending task selection, loaded recovery context, and repair warnings?
- Should workflow hash mismatch support migration hooks, or only block and ask the user?
