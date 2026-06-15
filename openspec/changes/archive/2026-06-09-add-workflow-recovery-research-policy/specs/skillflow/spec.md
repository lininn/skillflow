# skillflow Specification

## ADDED Requirements

### Requirement: Workflow Runs Are Indexed For Recovery

The system SHALL maintain a compact workflow run index that allows an agent or UI to discover unfinished workflow runs without loading every run payload.

#### Scenario: one active run exists
- **WHEN** recovery starts and `.skillflow/runs/index.json` contains exactly one active run
- **THEN** the system SHALL select that run automatically
- **AND** the system SHALL load only that run's `state.json` before selecting a task

#### Scenario: multiple active runs exist
- **WHEN** recovery starts and `.skillflow/runs/index.json` contains multiple active runs
- **THEN** the system SHALL present a compact list of active runs
- **AND** each list item SHALL include run id, workflow name or id, status, current node id, updated time, and summary
- **AND** the system SHALL ask the user which run to resume before loading run-specific artifacts

#### Scenario: run index is missing or stale
- **WHEN** `.skillflow/runs/index.json` is missing or contains entries that do not match available run state files
- **THEN** the system SHALL be able to rebuild the index from `.skillflow/runs/<runId>/state.json` files
- **AND** the system SHALL log a repair event for stale or repaired index entries

### Requirement: Workflow Run State Tracks Pending Tasks

The system SHALL persist compact per-run recovery state in `.skillflow/runs/<runId>/state.json`.

#### Scenario: run state is persisted
- **WHEN** a workflow run is paused, blocked, waiting for input, or otherwise recoverable
- **THEN** `state.json` SHALL include schema version, workflow id, workflow version or hash, run id, run status, completed node ids, pending nodes, pending tasks, dependency refs, artifact refs, last handoff ref, and recovery budget settings

#### Scenario: pending tasks exist
- **WHEN** a workflow run contains one or more unfinished tasks
- **THEN** `pending.tasks` SHALL be the authoritative recovery queue
- **AND** `currentNodeId` SHALL be treated as a display or convenience pointer

#### Scenario: current node conflicts with pending queue
- **WHEN** `currentNodeId` conflicts with `pending.tasks`
- **THEN** the system SHALL prefer `pending.tasks` for recovery
- **AND** the system SHALL append a repair event describing the inconsistency

### Requirement: Recovery Selects A Pending Task Deterministically

The system SHALL select the pending task to resume without loading unrelated artifacts.

#### Scenario: one ready task exists
- **WHEN** a selected run contains exactly one pending task with status `ready`
- **THEN** the system SHALL select that task automatically

#### Scenario: multiple ready tasks have deterministic order
- **WHEN** a selected run contains multiple ready tasks and deterministic ordering can be applied
- **THEN** the system SHALL select the next task using explicit priority, dependency depth, workflow node order, task creation time, and task id as stable tie-breakers
- **AND** the system SHALL log the automatic selection decision

#### Scenario: multiple ready tasks require user choice
- **WHEN** a selected run contains multiple ready tasks and no deterministic ordering is available
- **THEN** the system SHALL present a compact task list
- **AND** the system SHALL ask the user which task to continue

### Requirement: Recovery Loads Bounded Context

The system SHALL load only the selected task's required recovery context within configured budgets.

#### Scenario: selected task is hydrated
- **WHEN** a task is selected for recovery
- **THEN** the system SHALL load only declared dependencies, the immediate handoff when present, and required artifact summaries
- **AND** the system SHALL NOT load all runs, all checkpoints, all artifacts, raw conversation history, or subagent transcripts

#### Scenario: recovery context is loaded
- **WHEN** the system hydrates recovery context
- **THEN** it SHALL produce a loaded-context manifest listing each loaded ref, reason, token estimate, and content hash
- **AND** it SHALL include a total token estimate

#### Scenario: recovery budget would be exceeded
- **WHEN** required context would exceed the configured recovery budget
- **THEN** the system SHALL refuse automatic loading beyond the budget
- **AND** the system SHALL ask the user whether to approve a larger load or provide the missing context manually

#### Scenario: required input is missing
- **WHEN** a selected task requires an input, handoff, or artifact that is unavailable
- **THEN** the system SHALL ask the user for that specific missing item
- **AND** the system SHALL NOT ask for broad prior conversation context

### Requirement: Workflow Hash Guards Recovery

The system SHALL detect workflow definition drift before resuming a run.

#### Scenario: workflow hash matches
- **WHEN** a run's stored workflow hash matches the current `workflow.json` hash
- **THEN** the system SHALL resume using normal recovery rules

#### Scenario: workflow hash differs but nodes still exist
- **WHEN** a run's stored workflow hash differs from the current `workflow.json` hash but the pending nodes and dependencies still exist
- **THEN** the system SHALL mark the run as `recovering`
- **AND** the system SHALL warn the user before continuing

#### Scenario: workflow hash differs and required nodes are missing
- **WHEN** a run's stored workflow hash differs and a required pending node no longer exists
- **THEN** the system SHALL mark the run as `blocked`
- **AND** the system SHALL ask the user whether to migrate, restart, or abandon the run

### Requirement: Recovery State Writes Are Safe

The system SHALL protect file-based recovery state from partial writes and stale indexes.

#### Scenario: JSON recovery file is written
- **WHEN** the system writes `state.json`, `runs/index.json`, handoff metadata, or artifact metadata
- **THEN** it SHALL write to a temporary file and rename it into place

#### Scenario: mutable recovery files are updated
- **WHEN** the system updates `state.json`, `events.jsonl`, or `runs/index.json`
- **THEN** it SHALL use a lock file or single-writer protocol

#### Scenario: event is appended
- **WHEN** the system appends to `events.jsonl`
- **THEN** the event SHALL include a monotonically increasing sequence number

#### Scenario: recovery state is repaired
- **WHEN** the system rebuilds an index or repairs inconsistent pointers
- **THEN** it SHALL append a repair event to the affected run's event log
