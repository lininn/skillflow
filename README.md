# Skillflow

Skillflow is a local workflow builder for composing existing Claude, Codex, Cursor, and manual skills into generated workflow skills.

## Install

```bash
npm install
npm run build
```

## Run

```bash
node bin/skillflow.js
```

The command starts a local web UI and prints a URL like:

```text
Skillflow UI: http://127.0.0.1:12345
```

## Test

```bash
npm test
```

## Workflow model

Skillflow stores workflow source as `.skillflow/workflows/<name>/workflow.json` and generates target-tool skill directories containing:

- `SKILL.md`
- `workflow.json`

## Tool compatibility

The generated workflow runs inside one target host: Claude, Codex, or Cursor.

Same-tool nodes can use `auto`, `ask`, or `manual` edges. Manual resources can also be used normally. Nodes from another tool require `manual` handoff.

Example: a Claude workflow can automatically follow Claude and manual resources. If it reaches a Codex resource, the generated skill stops and asks the user to run the Codex step manually, then paste the result back.

Skillflow does not include a `skillflow run` runtime in this version and does not programmatically invoke other tools.
