## MODIFIED Requirements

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

## ADDED Requirements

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
