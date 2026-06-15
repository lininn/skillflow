# Design: Workflow Recovery Core

## Overview

Skillflow generated workflows currently rely on the active AI conversation plus adjacent `workflow.json`. That works for short flows, but it fails when a workflow spans long conversations, manual handoffs, generated artifacts, or multiple unfinished workflow runs.

This change adds a file-based recovery core under `.skillflow/runs/`. The goal is not to implement an autonomous Skillflow runtime or subagent orchestration. The goal is to give the current AI agent enough durable, bounded state to resume the correct workflow run and task after context loss.

## Key Decisions

### Keep Recovery Tool-Agnostic

Recovery must not depend on Claude, Codex, subagents, web search, MCP tools, or any specific executor. Those tools may help an AI agent investigate, but the durable recovery contract is:

```text
workflow.json + runs/index.json + selected state.json + declared handoffs/artifact summaries
```

This keeps recovery portable across generated workflow targets.

### Use a Run Index Before Loading Runs

`.skillflow/runs/index.json` is the first recovery file. It contains compact records for active and recent runs so the agent or UI can select a run without loading every run directory.

The index is intentionally redundant. It may be rebuilt from per-run `state.json` files if missing or stale.

### Make Pending Tasks Authoritative

A single `currentNodeId` is not enough for branching workflows, paused handoffs, or multiple ready tasks. `state.json` keeps `currentNodeId` for display and linear flows, but `pending.tasks` is authoritative for recovery.

If `currentNodeId` conflicts with `pending.tasks`, the runtime should prefer `pending.tasks` and append a repair event.

### Bound Recovery Context

Recovery must never load all artifacts, all runs, or all prior output. Each recovery hydration produces a loaded-context manifest containing loaded refs, reasons, token estimates, and hashes.

Default budgets should be conservative:

- `maxSummaryTokensPerArtifact`: 600
- `maxTotalRecoveryTokens`: 3000
- `maxArtifactsLoaded`: 5
- `maxDependencyDepth`: 2

Loading beyond budget requires explicit user approval.

### Detect Workflow Drift

`state.json` stores the workflow version/hash used when the run started. Recovery compares this with the current `workflow.json`.

- Matching hash: resume normally.
- Different hash but required nodes still exist: enter `recovering` mode and warn.
- Missing required nodes: block and ask the user whether to migrate, restart, or abandon the run.

### File Safety Is Required

The recovery state is file-based, so writes must be safe:

- temp-file then rename for JSON writes
- lock file or single-writer protocol around mutable run files
- monotonically increasing event sequence numbers
- index rebuild from `state.json`
- repair events for stale indexes and inconsistent pointers

## Data Model

### Run Status

Active statuses:

- `running`
- `paused`
- `blocked`
- `needs_input`
- `recovering`

Terminal statuses:

- `completed`
- `failed`
- `cancelled`

### Task Status

- `ready`
- `running`
- `waiting`
- `blocked`
- `completed`
- `failed`
- `skipped`

### Deterministic Task Ordering

When multiple tasks are ready and no user choice has been made, deterministic ordering uses:

1. explicit task priority, descending
2. dependency depth, shallowest first
3. workflow node order
4. task `createdAt`, oldest first
5. task id, lexical order

## Non-Goals

- No network research runtime.
- No subagent orchestration runtime.
- No MCP/tool/subagent executor policy.
- No raw transcript persistence.
- No loading all historical artifacts during recovery.
- No replacement for existing generated `SKILL.md` plus `workflow.json` execution.
