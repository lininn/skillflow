# skillflow Specification

## Purpose
TBD - created by archiving change add-skillflow-workflow-builder. Update Purpose after archive.
## Requirements
### Requirement: Skillflow CLI Starts Local Web UI

The system SHALL provide a `skillflow` command that starts a local web management UI for Skillflow.

#### Scenario: user starts Skillflow UI
- **WHEN** the user runs `skillflow`
- **THEN** the system SHALL start a local web server
- **AND** the system SHALL provide a local URL for the web UI

#### Scenario: user starts Skillflow UI explicitly
- **WHEN** the user runs `skillflow ui`
- **THEN** the system SHALL start the same local web management UI

#### Scenario: static UI asset is requested repeatedly
- **WHEN** the same static UI asset is requested more than once during a server process lifetime
- **THEN** the system SHALL serve the repeated request from an in-memory cache
- **AND** the repeated request SHALL NOT re-read that asset from disk

### Requirement: Skillflow Supports Global And Project Scopes

The system SHALL support both global Skillflow state and project-scoped Skillflow state.

#### Scenario: global state is used
- **WHEN** the user selects global scope
- **THEN** the system SHALL store Skillflow registry and workflow data under `~/.skillflow/`

#### Scenario: project state is used
- **WHEN** the user selects project scope
- **THEN** the system SHALL store Skillflow registry and workflow data under `<project>/.skillflow/`

#### Scenario: global registry is shared
- **WHEN** a global skill or command resource is registered
- **THEN** the system SHALL store it in the global Skillflow registry
- **AND** the resource SHALL be visible from any project that uses Skillflow on the same machine

#### Scenario: project registry is isolated
- **WHEN** a project-scoped skill or command resource is registered
- **THEN** the system SHALL store it in the current project's Skillflow registry
- **AND** the resource SHALL NOT appear in other projects unless those projects independently register it

#### Scenario: registry view is loaded
- **WHEN** the UI loads the All Skills registry for a project
- **THEN** the system SHALL show the merged view of global resources and that project's project-scoped resources

### Requirement: All Skills Registry Imports Skills

The system SHALL provide an All Skills registry for importing and managing skills from known tool directories and manual paths.

#### Scenario: scan known global skill directories
- **WHEN** the user scans known global tool directories
- **THEN** the system SHALL inspect Claude, Codex, and Cursor global skill directories
- **AND** the system SHALL list discovered skill directories that contain `SKILL.md`

#### Scenario: scan project skill directories
- **WHEN** the user scans a project
- **THEN** the system SHALL inspect Claude, Codex, and Cursor project skill directories under that project
- **AND** the system SHALL list discovered skill directories that contain `SKILL.md`

#### Scenario: import a manual skill directory
- **WHEN** the user imports a directory containing `SKILL.md`
- **THEN** the system SHALL add that skill to the All Skills registry

#### Scenario: import a manual parent directory
- **WHEN** the user imports a directory containing child directories with `SKILL.md`
- **THEN** the system SHALL offer those child skill directories for import

#### Scenario: skill discovery scans large directory trees
- **WHEN** the system scans known skill roots or manual parent directories
- **THEN** the system SHALL use asynchronous file-system operations for discovery
- **AND** the API SHALL preserve deterministic sorted discovery results

### Requirement: Claude Commands Are Importable Workflow Resources

The system SHALL import Claude slash command markdown files as workflow resources alongside skill directories.

#### Scenario: scan global Claude command directories
- **WHEN** the user scans known global tool directories
- **THEN** the system SHALL inspect Claude global command directories
- **AND** the system SHALL list discovered command markdown files as Claude command resources

#### Scenario: scan project Claude command directories
- **WHEN** the user scans a project
- **THEN** the system SHALL inspect `.claude/commands` under that project
- **AND** the system SHALL list discovered command markdown files as project-scoped Claude command resources

#### Scenario: command namespace is nested
- **WHEN** a Claude command is stored under nested directories such as `.claude/commands/openspec/proposal.md`
- **THEN** the system SHALL preserve the command namespace and expose it as an invocable command path such as `openspec/proposal`

#### Scenario: command node is selected
- **WHEN** the user selects a Claude command resource as a workflow node
- **THEN** the workflow node SHALL preserve that it references a command resource instead of a skill resource
- **AND** the generated workflow skill SHALL instruct the agent to follow the referenced command markdown instructions

### Requirement: Skill Metadata Uses Layered Detection

The system SHALL normalize imported skill metadata using explicit metadata first and inference second.

#### Scenario: skillflow metadata exists
- **WHEN** an imported skill directory contains `skillflow.json`
- **THEN** the system SHALL use that file as the primary metadata source

#### Scenario: skillflow metadata does not exist
- **WHEN** an imported skill directory does not contain `skillflow.json`
- **THEN** the system SHALL parse `SKILL.md` frontmatter for name, description, and argument hint
- **AND** the system SHALL detect sibling markdown files as candidate subcommands

#### Scenario: metadata is manually edited
- **WHEN** the user edits aliases, subcommands, prompts, or alias grouping in the UI
- **THEN** the system SHALL save the normalized result to the Skillflow registry

#### Scenario: user saves metadata to source skill
- **WHEN** the user explicitly chooses to write metadata into the imported skill directory
- **THEN** the system SHALL write a `skillflow.json` file to that skill directory
- **AND** the UI SHALL make the write target visible before saving

#### Scenario: browser imports files from a folder picker
- **WHEN** the browser imports local folder-picker files without a real filesystem path
- **THEN** any browser-side frontmatter parsing SHALL be isolated in a frontend utility module
- **AND** server-side imports from real paths SHALL use the backend parser as the canonical metadata path

### Requirement: OpenFlow-Style Aliases Are Groupable

The system SHALL support alias-only skill records so generated command-picker aliases can be grouped under a primary skill.

#### Scenario: visible alias is detected
- **WHEN** a skill appears to be a visible alias for another skill and subcommand
- **THEN** the system SHALL allow that skill record to be marked as alias-only
- **AND** the system SHALL preserve which primary skill and subcommand it points to

#### Scenario: alias detection is wrong
- **WHEN** the user edits the alias grouping in the UI
- **THEN** the system SHALL preserve the user-edited grouping

### Requirement: Workflow JSON Is Canonical

The system SHALL use `workflow.json` as the canonical machine-readable source for generated workflow skills.

#### Scenario: workflow is saved
- **WHEN** the user saves a workflow
- **THEN** the system SHALL write a `workflow.json` document under the selected Skillflow workflow storage path

#### Scenario: workflow skill is generated
- **WHEN** the user generates a workflow skill
- **THEN** the system SHALL copy or write the canonical `workflow.json` next to the generated `SKILL.md`

#### Scenario: malformed workflow payload is submitted
- **WHEN** a workflow save, validation, or generation request contains malformed JSON or an invalid workflow shape
- **THEN** the API SHALL return a 400 response
- **AND** the response SHALL include a human-readable `error` string and validation details when available

### Requirement: Workflow Scope Is Derived From Selected Resources

The system SHALL derive the workflow's effective scope from the selected skills and commands.

#### Scenario: workflow contains a project resource
- **WHEN** any workflow node references a project-scoped skill or command
- **THEN** the workflow's effective scope SHALL be project
- **AND** generated workflow skills SHALL be written to project-scoped target directories

#### Scenario: workflow contains only global resources
- **WHEN** every workflow node references a global skill or command
- **THEN** the workflow's default effective scope SHALL be global

#### Scenario: user attempts global generation with project resources
- **WHEN** the workflow contains a project-scoped resource and the user chooses global output
- **THEN** the system SHALL reject the generation or force project output with a visible explanation

#### Scenario: workflow scope changes after node edits
- **WHEN** the user adds or removes nodes
- **THEN** the system SHALL recalculate the workflow's effective scope before validation and generation

#### Scenario: frontend displays effective scope
- **WHEN** the frontend displays or previews workflow scope
- **THEN** the frontend SHALL use a shared workflow utility module for scope preview logic
- **AND** the server SHALL remain the authoritative source during save, validation, and generation

### Requirement: Workflow Nodes Represent Skill Execution

Workflow nodes SHALL represent execution of an imported skill or skill subcommand.

#### Scenario: node references a skill
- **WHEN** the user creates a workflow node
- **THEN** the node SHALL reference an imported skill from the All Skills registry

#### Scenario: node references a subcommand
- **WHEN** the user selects a subcommand for a node
- **THEN** the node SHALL preserve that subcommand in `workflow.json`

#### Scenario: node prompt is provided
- **WHEN** a node has a prompt
- **THEN** the generated workflow skill SHALL apply that prompt as a constraint before following the node's skill/subcommand instructions

#### Scenario: node references a command
- **WHEN** the user creates a workflow node from an imported command resource
- **THEN** the node SHALL reference the imported command from the All Skills registry
- **AND** the node SHALL preserve enough metadata for generated skills to locate and follow the command markdown file

### Requirement: Workflow Edges Represent Context Transitions

Workflow edges SHALL represent transitions and context transformation between nodes.

#### Scenario: edge prompt is provided
- **WHEN** an edge has a prompt
- **THEN** the generated workflow skill SHALL apply that prompt before executing the downstream node

#### Scenario: edge prompt is empty
- **WHEN** an edge prompt is empty
- **THEN** the generated workflow skill SHALL pass upstream context to the downstream node without an edge-specific transformation prompt

### Requirement: Edge Modes Control Branch Execution

Workflow edges SHALL support `auto`, `ask`, and `manual` execution modes.

#### Scenario: edge mode is auto
- **WHEN** a node has one unambiguous outgoing `auto` edge
- **THEN** the generated workflow skill SHALL continue along that edge automatically

#### Scenario: edge mode is ask
- **WHEN** the next available edge mode is `ask`
- **THEN** the generated workflow skill SHALL ask the user before continuing along that edge

#### Scenario: edge mode is manual
- **WHEN** an outgoing edge mode is `manual`
- **THEN** the generated workflow skill SHALL skip that edge unless the user explicitly selects or invokes that path

#### Scenario: multiple outgoing edges are possible
- **WHEN** multiple outgoing edges are possible and no unambiguous policy exists
- **THEN** the generated workflow skill SHALL ask the user which path to take

### Requirement: Workflow Designer Enforces Layered DAG Rules

The workflow designer SHALL enforce a directed acyclic layered graph in the first version.

#### Scenario: same-layer connection is attempted
- **WHEN** the user attempts to connect two nodes in the same layer
- **THEN** the system SHALL reject the connection

#### Scenario: backward connection is attempted
- **WHEN** the user attempts to connect a node to a node in an earlier layer
- **THEN** the system SHALL reject the connection

#### Scenario: cycle is attempted
- **WHEN** the user attempts to create a cyclic workflow
- **THEN** the system SHALL reject the connection or reject saving the workflow

#### Scenario: valid forward connection is attempted
- **WHEN** the user connects a node to a node in a later layer
- **THEN** the system SHALL allow the connection

#### Scenario: duplicate edge is attempted
- **WHEN** the user attempts to create a duplicate edge between the same source and target nodes
- **THEN** the system SHALL reject the duplicate edge or return a validation error before saving

### Requirement: Workflow Wizard Creates Layered Workflows

The system SHALL provide a workflow creation wizard before entering the visual designer.

#### Scenario: user creates workflow metadata
- **WHEN** the user starts a new workflow
- **THEN** the system SHALL collect a display name, English command name, scope, and target tools

#### Scenario: user selects first layer
- **WHEN** the user configures the first workflow layer
- **THEN** the system SHALL allow selecting imported skills from the All Skills registry

#### Scenario: user adds more layers
- **WHEN** the user adds a second or later layer
- **THEN** the system SHALL allow selecting from remaining imported skills

### Requirement: Generated Workflow Skills Support Hybrid Invocation

Generated workflow skills SHALL support default workflow invocation and explicit entry invocation.

#### Scenario: default invocation
- **WHEN** the user invokes `/aaa`
- **THEN** the generated workflow skill SHALL start from the workflow default entry behavior in `workflow.json`

#### Scenario: explicit entry invocation
- **WHEN** the user invokes `/aaa a1`
- **THEN** the generated workflow skill SHALL start from the matching entry alias, node id, or configured explicit entry target

#### Scenario: invocation includes extra user text
- **WHEN** the user invokes a workflow with additional text after the command
- **THEN** the generated workflow skill SHALL preserve that text as the initial user context for the workflow

### Requirement: Skill Generation Targets Claude Codex And Cursor

The system SHALL generate workflow skill directories for selected Claude, Codex, and Cursor targets.

#### Scenario: generate Codex workflow skill
- **WHEN** Codex is selected as a target
- **THEN** the system SHALL write `.codex/skills/<workflow>/SKILL.md`
- **AND** the system SHALL write `.codex/skills/<workflow>/workflow.json`

#### Scenario: generate Claude workflow skill
- **WHEN** Claude is selected as a target
- **THEN** the system SHALL write `.claude/skills/<workflow>/SKILL.md`
- **AND** the system SHALL write `.claude/skills/<workflow>/workflow.json`

#### Scenario: generate Cursor workflow skill
- **WHEN** Cursor is selected as a target
- **THEN** the system SHALL write `.cursor/skills/<workflow>/SKILL.md`
- **AND** the system SHALL write `.cursor/skills/<workflow>/workflow.json`

#### Scenario: invalid generation request is submitted
- **WHEN** the generation request omits tool, scope, or supplies unsupported values
- **THEN** the API SHALL return a 400 response
- **AND** the response SHALL include a human-readable `error` string

### Requirement: Existing Generated Skills Are Protected

The system SHALL protect existing generated workflow skill directories from accidental overwrite.

#### Scenario: target directory exists
- **WHEN** the selected target workflow skill directory already exists
- **THEN** the system SHALL require explicit user confirmation before overwriting it

### Requirement: First Version Has No Local Workflow Runtime

The first version SHALL NOT require or implement `skillflow run` for workflow execution.

#### Scenario: workflow is executed
- **WHEN** the user invokes a generated workflow skill
- **THEN** the current AI agent SHALL execute the workflow by following generated `SKILL.md` instructions and adjacent `workflow.json`
- **AND** no separate Skillflow runtime process SHALL be required

### Requirement: API Requests Are Bounded And Validated

The system SHALL bound and validate API request bodies before endpoint handlers use them.

#### Scenario: request body exceeds the configured limit
- **WHEN** an API request body exceeds the configured maximum byte size
- **THEN** the API SHALL stop reading the request
- **AND** return a 413 response with a human-readable `error` string

#### Scenario: malformed JSON body is submitted
- **WHEN** an API request body is not valid JSON
- **THEN** the API SHALL return a 400 response with a human-readable `error` string

#### Scenario: endpoint receives invalid body shape
- **WHEN** an endpoint receives JSON that does not match its expected request shape
- **THEN** the API SHALL return a 400 response
- **AND** include validation details when available

#### Scenario: API response is sent to browser clients
- **WHEN** any API endpoint returns JSON
- **THEN** the response SHALL include `content-type: application/json; charset=utf-8`
- **AND** include CORS headers suitable for the local browser UI

### Requirement: Server Errors Are Structured

The system SHALL return structured errors for expected client and server failures.

#### Scenario: expected client error occurs
- **WHEN** validation, missing resource, unsupported method, or conflict errors occur
- **THEN** the API SHALL return an appropriate 4xx status
- **AND** include a stable error code and human-readable `error` string

#### Scenario: unexpected server error occurs
- **WHEN** an unhandled exception reaches the API boundary
- **THEN** the API SHALL return a 500 status
- **AND** include a human-readable `error` string without exposing stack traces

### Requirement: Frontend App Is Modularized

The system SHALL split the browser UI JavaScript into focused ES modules while preserving the current DOM contract.

#### Scenario: frontend assets load
- **WHEN** the browser loads `src/web/index.html`
- **THEN** it SHALL load the application JavaScript as an ES module
- **AND** the app SHALL preserve the existing tabs, controls, and element IDs used by tests

#### Scenario: app code is organized
- **WHEN** frontend behavior is implemented
- **THEN** API calls, state helpers, utility functions, workflow helpers, skill rendering, workflow rendering, and designer behavior SHALL live in focused modules
- **AND** `src/web/app.js` SHALL only coordinate initialization, event wiring, and high-level flows

#### Scenario: fetch request fails
- **WHEN** a frontend API request fails with non-2xx status or network error
- **THEN** the frontend SHALL surface a clear status message
- **AND** avoid leaving the UI in a misleading success state

### Requirement: Core Tests Support Isolated I/O

The system SHALL support isolated tests for core filesystem behavior.

#### Scenario: tests need filesystem fixtures
- **WHEN** storage, discovery, static serving, or generation behavior is tested
- **THEN** tests SHALL use temporary directories or explicit test seams
- **AND** tests SHALL NOT depend on the developer's real global skill directories

#### Scenario: graph validation edge cases are tested
- **WHEN** workflow validation is changed
- **THEN** tests SHALL cover duplicate edges, missing node references, invalid edge modes, cycles, same-layer edges, and backward edges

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

