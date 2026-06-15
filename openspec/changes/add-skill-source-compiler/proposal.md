# Add Skill Source Compiler

## Why

Skillflow can already scan local skills and infer some command resources, but tools such as OpenSpec and Superpowers expose richer command surfaces than the current scanner can reliably discover. Making Skillflow deeply understand every external repository, CLI, and documentation format would make the core scanner brittle and hard to maintain.

We need a separate conversion path that turns external tool source, docs, and CLI help into Skillflow-ready skills with explicit metadata. This keeps Skillflow focused on scanning stable skill artifacts while still allowing workflows to use complete OpenSpec, Superpowers, and similar command sets.

## What Changes

- Add a new `skill-source-compiler` skill concept that converts external repositories, local source directories, and CLI help output into Skillflow-ready skill directories.
- Standardize the open-source skill location as `my-skills/skills/skill-source-compiler/` for `https://github.com/lininn/my-skills`.
- Extend Skillflow's import model to prioritize converted `skillflow.json` metadata over inferred `SKILL.md` and command markdown metadata.
- Add `~/.skillflow/imported-skills` as a default scan root for converted skills.
- Keep existing scans for regular `SKILL.md`, OpenFlow-style aliases, Claude command markdown, and known tool skill directories as compatibility paths.
- Define a richer `skillflow.json` metadata shape for converted tool skills:
  - source repository/path/commit/fingerprint
  - converter version and generation time
  - command list and subcommands
  - command templates
  - risk level
  - execution policy
  - confirmation requirement
  - CLI availability/help capture status
  - install hints
  - confidence level per command
- Make CLI help capture optional. GitHub URL or local source analysis must still produce a usable converted skill when the CLI is not installed locally.
- Treat generated command templates as auditable metadata, not automatic execution permission.

## Impact

- Affected specs: `skillflow`
- Affected code:
  - Skill discovery roots and metadata normalization
  - `skillflow.json` schema validation
  - registry display and resource status metadata
  - generated workflow skill instructions for converted command resources
  - tests for converted skill discovery and missing CLI degradation
- External/open-source artifact:
  - `https://github.com/lininn/my-skills`
  - target directory: `skills/skill-source-compiler/`

## Requirements Summary

The new compiler skill should accept:

- GitHub repository URL, such as an OpenSpec or Superpowers repository.
- Local source directory.
- Optional CLI command names and `--help` output collection.

The compiler should output:

- `SKILL.md` for human/agent instruction.
- `skillflow.json` for stable Skillflow import.
- Optional supporting command docs if useful.

If the local CLI is missing, conversion must continue:

- Mark `cliAvailable: false`.
- Mark `helpCaptured: false`.
- Record `missingCommand`.
- Include install hints when known or inferable.
- Lower command confidence when commands are inferred only from source/docs.

Converted skills should default to:

```text
~/.skillflow/imported-skills/<tool-name>/
```

The reusable compiler skill should be authored under:

```text
my-skills/skills/skill-source-compiler/
```

and should follow a directory structure that Skillflow can scan as a parent directory.

## Non-Goals

- Do not make Skillflow core deeply parse arbitrary external source repositories.
- Do not automatically execute generated command templates.
- Do not require target CLIs to be installed before conversion can succeed.
- Do not build a full publish UI in the first version; publishing converted skills to Codex/Claude/Cursor can be explicit and later enhanced.
- Do not remove existing inferred scanning paths.

## Open Questions

- Should converted command resources be represented as `kind: "skill"` with rich subcommands, or should Skillflow add a new `kind: "tool-command"` resource type?
- Should `skill-source-compiler` live only in `my-skills`, or should designflow also include a generated fixture/copy for tests?
- How strict should `skillflow.json` validation be for command templates and argument placeholders in the first version?
