# Skillflow

[简体中文](docs/zh-CN/README.md)

Skillflow is a local-first workflow builder for composing Claude, Codex, Cursor, and manual skills into reusable workflow skills.

It scans the skills and commands that already exist on your machine, lets you arrange them in a visual workflow designer, validates the graph, and generates target-tool `SKILL.md` packages with a canonical `workflow.json` next to them.

## Why Skillflow

- **Local-first by default**: project state lives under `.skillflow/`; global state lives under `~/.skillflow/`.
- **Multi-tool skill registry**: import Claude, Codex, Cursor, and manual `SKILL.md` resources from known global and project directories.
- **Visual workflow composition**: arrange imported resources into layers, nodes, and edges in a browser-based designer.
- **Workflow generation**: generate runnable skills for supported target tools while preserving the workflow graph as `workflow.json`.
- **Explicit handoff rules**: same-tool edges can be automatic, confirm-before-continue, or manual; cross-tool edges are forced to manual handoff.
- **Recoverable runtime contract**: generated skills include bounded recovery guidance for active runs, pending tasks, handoffs, and artifact summaries.

## Architecture

![Skillflow architecture](docs/assets/skillflow-architecture.svg)

Skillflow has four main layers:

1. **Entry and local web runtime** — `skillflow ui` starts a local Node HTTP server and opens a browser-based workflow designer.
2. **Core workflow services** — API routes scan/import skills, persist registries, validate workflow graphs, generate target-tool skills, and support recovery metadata.
3. **Local-first storage** — visible state is split between global `~/.skillflow/` and project-local `<project>/.skillflow/` directories.
4. **Generated target-tool packages** — Skillflow writes `SKILL.md` and `workflow.json` into `.claude/skills`, `.codex/skills`, or `.cursor/skills` depending on the selected target.

## Data Flow

![Skillflow data flow](docs/assets/skillflow-data-flow.svg)

The core flow is:

1. **Discover resources** — the UI calls `/api/skills/scan` or imports a manual path; Skillflow normalizes discovered skills and commands into `ImportedSkill[]` metadata.
2. **Persist the registry** — the UI saves the merged registry through `/api/registry`; Skillflow writes global entries to `~/.skillflow/skills/index.json` and project entries to `<project>/.skillflow/skills/index.json`.
3. **Build a workflow** — the designer creates a draft with layers, nodes, edges, target tools, and scope.
4. **Validate and save** — `/api/workflows/:name` and `/api/workflows/:name/validate` check schema, graph shape, resource scope, and target-tool compatibility before persisting `workflow.json`.
5. **Generate a skill** — `/api/workflows/:name/generate` re-validates the stored workflow and writes the generated target package.
6. **Recover generated workflow state** — generated skills treat adjacent `workflow.json` as the source of truth and can hydrate bounded context from `.skillflow/runs/` metadata.

## Install

Skillflow requires Node.js 18 or newer.

```bash
npm install -g @lininn/skillflow
```

Verify the installation:

```bash
skillflow --version
skillflow --help
```

## Quick Start

### 1. Start the local UI

Run Skillflow in the current project:

```bash
skillflow ui
```

Or point Skillflow at another project directory:

```bash
skillflow ui --project /absolute/path/to/project
```

Optional host and port flags are available when you need a stable local address:

```bash
skillflow ui --host 127.0.0.1 --port 3333 --project /absolute/path/to/project
```

Skillflow starts a local web server and prints a URL such as:

```text
Skillflow UI: http://127.0.0.1:3333
```

Open that URL in your browser.

### 2. Scan or import resources

In the UI, scan known directories or import a manual path. Skillflow discovers:

- `~/.claude/skills/`
- `~/.codex/skills/`
- `~/.cursor/skills/`
- `~/.claude/commands/`
- `<project>/.claude/skills/`
- `<project>/.codex/skills/`
- `<project>/.cursor/skills/`
- `<project>/.claude/commands/`
- manual directories that contain `SKILL.md`

Project-scoped imports are stored in:

```text
<project>/.skillflow/skills/index.json
```

Global imports are stored in:

```text
~/.skillflow/skills/index.json
```

### 3. Build a workflow

Create workflow nodes from imported skills, commands, or subcommands. Each workflow is stored as:

```text
<project>/.skillflow/workflows/<workflow-name>/workflow.json
```

A workflow document records:

- target tools such as `claude`, `codex`, or `cursor`
- ordered layers
- nodes that reference imported skills or commands
- edges that describe how context moves between nodes
- scope, metadata, and runtime contract information

### 4. Configure handoff rules

Edges define how context moves from one node to the next:

| Mode | Behavior |
| --- | --- |
| `auto` | Continue automatically when there is one unambiguous next step. |
| `ask` | Ask the user before moving to the downstream node. |
| `manual` | Stop and require a manual handoff before continuing. |

Cross-tool transitions are always manual because Skillflow does not programmatically invoke another host tool on your behalf.

### 5. Validate and generate

Validation checks:

- workflow schema
- duplicate node IDs
- unknown edge endpoints
- same-layer or backward edges
- graph cycles
- resource scope rules
- target-tool compatibility

Generation writes a target-tool skill directory, for example:

```text
<project>/.claude/skills/<workflow-name>/SKILL.md
<project>/.claude/skills/<workflow-name>/workflow.json
```

The generated skill can then be invoked from the target tool's normal skill or command surface.

## Runtime Contract

Generated `SKILL.md` files treat `workflow.json` as the canonical workflow source. The generated instructions enforce these boundaries:

1. The workflow file has priority over prose.
2. Each node executes only the referenced skill or command.
3. Edge modes control whether execution continues automatically, asks first, or stops.
4. Cross-tool boundaries require manual handoff.
5. Recovery loads only the active run, selected pending task, direct handoff payload, and bounded artifact summaries needed for the next step.

Skillflow is a workflow builder and generator. It does not include a `skillflow run` engine in this version.

## Local Data Layout

Project state:

```text
<project>/.skillflow/
├── skills/
│   └── index.json
├── capabilities/
│   └── index.json
├── runs/
│   ├── index.json
│   └── <runId>/
│       ├── state.json
│       ├── events.jsonl
│       ├── handoffs/
│       ├── artifacts/
│       └── nodes/
└── workflows/
    └── <name>/
        └── workflow.json
```

Global state:

```text
~/.skillflow/
├── skills/
│   └── index.json
└── capabilities/
    └── index.json
```

Generated target skills:

```text
# project scope
<project>/.claude/skills/<workflow-name>/
<project>/.codex/skills/<workflow-name>/
<project>/.cursor/skills/<workflow-name>/

# global scope
~/.claude/skills/<workflow-name>/
~/.codex/skills/<workflow-name>/
~/.cursor/skills/<workflow-name>/
```

Each generated directory contains:

```text
SKILL.md
workflow.json
```

## Development

```bash
npm install
npm run build
npm test
```

The test suite covers CLI wiring, server routes, static assets, skill discovery, workflow validation, workflow generation, capability storage, and recovery behavior.

## Project Structure

```text
skillflow/
├── bin/skillflow.js          # npm executable entry
├── src/
│   ├── cli/                  # commander CLI and UI launcher
│   ├── core/                 # discovery, storage, validation, generation, recovery
│   ├── server/               # Node HTTP API and static asset server
│   └── web/                  # browser-based workflow designer
├── templates/                # generated skill templates
├── test/                     # node:test coverage
├── docs/                     # localized docs and diagrams
└── package.json
```

## Publishing

The package is published as:

```bash
npm install -g @lininn/skillflow
```

Repository:

```text
https://github.com/lininn/skillflow
```

## License

MIT
