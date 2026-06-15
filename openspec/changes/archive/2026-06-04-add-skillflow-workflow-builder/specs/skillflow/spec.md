## ADDED Requirements

### Requirement: Skillflow CLI Starts Local Web UI

The system SHALL provide a `skillflow` command that starts a local web management UI for Skillflow.

#### Scenario: user starts Skillflow UI
- **WHEN** the user runs `skillflow`
- **THEN** the system SHALL start a local web server
- **AND** the system SHALL provide a local URL for the web UI

#### Scenario: user starts Skillflow UI explicitly
- **WHEN** the user runs `skillflow ui`
- **THEN** the system SHALL start the same local web management UI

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
