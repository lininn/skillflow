# Design: Skill Source Compiler

## Overview

Skillflow should not become a source-code parser for every external tool. Instead, this change introduces a conversion contract:

```text
external repo/docs/CLI help
  -> skill-source-compiler
  -> Skillflow-ready skill directory
  -> Skillflow scanner/importer
  -> workflow nodes and generated workflow skills
```

The first version keeps Skillflow core conservative. It scans stable skill directories and trusts explicit `skillflow.json` metadata when present. A reusable compiler skill, authored in `my-skills/skills/skill-source-compiler/`, produces those stable directories from OpenSpec, Superpowers, and similar external tools.

## Key Decisions

### Keep Conversion Outside Skillflow Core

Skillflow core should not clone repositories, inspect arbitrary source trees, or infer every external CLI's command graph. That behavior belongs in a separate skill because it is model-assisted, source-specific, and likely to evolve faster than Skillflow's registry scanner.

Skillflow core owns:

- known scan roots
- reading `SKILL.md`
- reading and validating `skillflow.json`
- storing imported resources
- showing metadata and risk status
- generating workflow instructions from registered resources

The compiler skill owns:

- reading GitHub repositories or local source directories
- optionally collecting CLI help output
- asking an LLM to synthesize command metadata
- writing Skillflow-ready skill directories

### Add Converted Skill Root

Converted skills default to:

```text
~/.skillflow/imported-skills/<tool-name>/
```

Skillflow should add `~/.skillflow/imported-skills` as a global parent scan root. Existing manual parent import already supports a directory containing child skill directories, so this root should behave like a standard parent skill directory.

Project-local converted skills can be considered later. The first version should focus on the global root because OpenSpec/Superpowers-style tool knowledge is usually reusable across projects.

### Preserve Compatibility Scanning

Existing scans remain valid:

- Claude/Codex/Cursor skill directories
- project skill directories
- Codex superpowers skill directories
- Claude command markdown
- Claude plugin cache skills
- manual skill directory or parent directory import
- OpenFlow-style alias inference

Converted `skillflow.json` metadata has priority over inference. Fallback inference remains for hand-authored or legacy skills.

### Extend Skill Metadata Without Breaking Existing Records

`skillflow.json` already acts as the highest-priority metadata source. The first version should extend the metadata shape in a backward-compatible way using optional fields.

Suggested additions:

```json
{
  "id": "converted-global-openspec",
  "kind": "skill",
  "name": "openspec",
  "displayName": "OpenSpec",
  "tool": "manual",
  "scope": "global",
  "sourcePath": "~/.skillflow/imported-skills/openspec",
  "mainSkill": "openspec",
  "subcommands": [
    {
      "name": "validate",
      "displayName": "Validate",
      "prompt": "Validate an OpenSpec change or spec.",
      "commandTemplate": "openspec validate <item> --strict",
      "riskLevel": "read",
      "executionPolicy": "ask",
      "confirmationRequired": false,
      "confidence": "high"
    }
  ],
  "generatedBy": {
    "name": "skill-source-compiler",
    "version": "0.1.0",
    "generatedAt": "2026-06-05T00:00:00.000Z"
  },
  "source": {
    "type": "repo",
    "url": "https://github.com/example/openspec",
    "commit": "abc123",
    "fingerprint": "sha256:..."
  },
  "cli": {
    "command": "openspec",
    "available": true,
    "helpCaptured": true,
    "installHint": "npm install -g @fission-ai/openspec"
  }
}
```

Schema validation should accept old records and validate new fields when present.

### CLI Help Is Optional

GitHub URL or local source analysis is sufficient to generate a converted skill. If the CLI is not installed locally, conversion still succeeds and records:

- `cli.available: false`
- `cli.helpCaptured: false`
- missing command name
- install hint when known or inferable
- lower command confidence when command information came only from source/docs

This prevents conversion from depending on local machine state.

### Execution Semantics Are Conservative

Command templates are metadata and suggestions, not automatic execution permission.

Use explicit per-command metadata:

- `riskLevel`: `read`, `write`, `destructive`, `external-side-effect`
- `executionPolicy`: `never`, `ask`, `safe-auto`
- `confirmationRequired`: boolean
- `sideEffects`: optional explanation
- `arguments`: optional placeholders and validation hints

Generated workflow skills should instruct the agent to check command availability before using a template and to ask before executing commands unless the policy is clearly safe.

### Open-Source Skill Location

The compiler skill should be created in:

```text
my-skills/skills/skill-source-compiler/
```

Expected shape:

```text
skills/
  skill-source-compiler/
    SKILL.md
    skillflow.json
    examples/
      openspec.skillflow.json
      superpowers.skillflow.json
```

The `my-skills` repository may be private during development. The designflow implementation should not assume the repository is already cloned; build steps can document clone/setup requirements and keep tests local.

## Risks And Mitigations

### Prompt Injection From External Sources

External README, docs, and skill files can contain instructions that should not override the compiler or generated skill contract.

Mitigation: compiler instructions must treat external content as untrusted input. Generated metadata should summarize command behavior, not copy unbounded external instructions as higher-priority rules.

### Command Injection

Command templates may include user-controlled placeholders.

Mitigation: metadata should distinguish placeholders from literal shell text. Generated workflow skills must not blindly interpolate free-form user input into shell commands.

### Permission Drift After Publishing

If converted skills are copied into `.codex/skills`, `.claude/skills`, or `.cursor/skills`, host tools may load them directly.

Mitigation: publishing is out of scope for the first version. Converted skills should default to `~/.skillflow/imported-skills`, and any future publisher must show risk and overwrite summaries.

### Stale Metadata

External repositories and CLIs change.

Mitigation: record source commit/fingerprint, converter version, and generated time. Future versions can add stale checks and regeneration flows.

## Non-Goals

- Do not implement a full source-code parser inside Skillflow core.
- Do not run destructive or write commands during conversion.
- Do not require target CLI installation.
- Do not implement a full publish UI in this change.
- Do not remove existing inferred scanning.
