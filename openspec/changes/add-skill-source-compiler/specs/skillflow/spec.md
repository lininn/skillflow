## ADDED Requirements

### Requirement: Converted Skill Roots Are Scanned

The system SHALL scan Skillflow-managed converted skill roots as first-class skill import sources.

#### Scenario: global converted skill root is scanned
- **WHEN** the user scans known global Skillflow resources
- **THEN** the system SHALL inspect `~/.skillflow/imported-skills`
- **AND** list child directories containing `SKILL.md` as importable skills

#### Scenario: converted skill contains explicit metadata
- **WHEN** a converted skill directory contains `skillflow.json`
- **THEN** the system SHALL use that explicit metadata before inferring metadata from `SKILL.md`

#### Scenario: converted skill root does not exist
- **WHEN** `~/.skillflow/imported-skills` has not been created
- **THEN** scanning SHALL continue without error

### Requirement: Converted Skill Metadata Describes Tool Commands

The system SHALL support explicit metadata for converted tool skills without breaking existing imported skill records.

#### Scenario: converted metadata includes command templates
- **WHEN** `skillflow.json` includes subcommand command templates
- **THEN** the system SHALL preserve command template metadata for display and generated workflow instructions
- **AND** SHALL NOT treat the template as automatic execution permission

#### Scenario: converted metadata includes risk policy
- **WHEN** `skillflow.json` includes command risk and execution policy metadata
- **THEN** the system SHALL preserve risk level, execution policy, and confirmation requirement for each command

#### Scenario: legacy metadata is imported
- **WHEN** an existing `skillflow.json` does not include converted command metadata
- **THEN** the system SHALL continue importing it as a valid skill record

### Requirement: Skill Source Compiler Produces Skillflow-Ready Skills

The system SHALL define a reusable `skill-source-compiler` skill that converts external tool sources into Skillflow-ready skill directories.

#### Scenario: compiler analyzes a GitHub repository
- **WHEN** the compiler is given a GitHub repository URL
- **THEN** it SHALL produce a skill directory containing `SKILL.md`
- **AND** it SHALL produce `skillflow.json` with source repository metadata

#### Scenario: compiler analyzes a local source directory
- **WHEN** the compiler is given a local source directory
- **THEN** it SHALL inspect source, docs, and available metadata from that directory
- **AND** produce a Skillflow-ready skill directory

#### Scenario: compiler captures CLI help
- **WHEN** the target CLI is installed and a help command is provided
- **THEN** the compiler SHALL capture read-only help output
- **AND** record that help was captured in `skillflow.json`

#### Scenario: target CLI is missing
- **WHEN** the target CLI is not installed locally
- **THEN** the compiler SHALL still generate the converted skill from source or docs
- **AND** mark CLI availability and help capture as false
- **AND** include install guidance when available

#### Scenario: compiler skill is published for reuse
- **WHEN** the compiler skill is authored for the reusable skills repository
- **THEN** it SHALL be placed under `my-skills/skills/skill-source-compiler/`
- **AND** follow a parent-directory structure that Skillflow can scan

### Requirement: Generated Workflows Respect Converted Command Safety

Generated workflow skills SHALL preserve the safety boundary of converted command metadata.

#### Scenario: workflow references a converted command
- **WHEN** a workflow node references a converted tool command
- **THEN** the generated workflow skill SHALL describe the command template as guidance
- **AND** require command availability checks before use

#### Scenario: command requires confirmation
- **WHEN** converted metadata marks a command as requiring confirmation
- **THEN** the generated workflow skill SHALL ask before using that command template

#### Scenario: command is unverified locally
- **WHEN** converted metadata indicates CLI help was not captured locally
- **THEN** the generated workflow skill SHALL disclose that the command came from source or docs analysis
- **AND** avoid presenting it as verified on the current machine

## MODIFIED Requirements

### Requirement: All Skills Registry Imports Skills

The system SHALL provide an All Skills registry for importing and managing skills from known tool directories, Skillflow converted skill directories, and manual paths.

#### Scenario: scan known global skill directories
- **WHEN** the user scans known global tool directories
- **THEN** the system SHALL inspect Claude, Codex, and Cursor global skill directories
- **AND** inspect Skillflow converted skill directories
- **AND** list discovered skill directories that contain `SKILL.md`

#### Scenario: scan project skill directories
- **WHEN** the user scans a project
- **THEN** the system SHALL inspect Claude, Codex, and Cursor project skill directories under that project
- **AND** list discovered skill directories that contain `SKILL.md`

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

The system SHALL normalize imported skill metadata using explicit metadata first and inference second, including converted tool metadata when present.

#### Scenario: skillflow metadata exists
- **WHEN** an imported skill directory contains `skillflow.json`
- **THEN** the system SHALL use that file as the primary metadata source
- **AND** preserve converted command metadata when present

#### Scenario: skillflow metadata does not exist
- **WHEN** an imported skill directory does not contain `skillflow.json`
- **THEN** the system SHALL parse `SKILL.md` frontmatter for name, description, and argument hint
- **AND** the system SHALL detect sibling markdown files as candidate subcommands

#### Scenario: metadata is manually edited
- **WHEN** the user edits aliases, subcommands, prompts, alias grouping, or converted command metadata in the UI
- **THEN** the system SHALL save the normalized result to the Skillflow registry

#### Scenario: user saves metadata to source skill
- **WHEN** the user explicitly chooses to write metadata into the imported skill directory
- **THEN** the system SHALL write a `skillflow.json` file to that skill directory
- **AND** the UI SHALL make the write target visible before saving

#### Scenario: browser imports files from a folder picker
- **WHEN** the browser imports local folder-picker files without a real filesystem path
- **THEN** any browser-side frontmatter parsing SHALL be isolated in a frontend utility module
- **AND** server-side imports from real paths SHALL use the backend parser as the canonical metadata path

### Requirement: Workflow Nodes Represent Skill Execution

Workflow nodes SHALL represent execution of an imported skill, skill subcommand, command resource, or converted tool command.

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

#### Scenario: node references a converted tool command
- **WHEN** the user creates a workflow node from converted command metadata
- **THEN** the node SHALL preserve the command identity and safety metadata needed for generated workflow instructions
