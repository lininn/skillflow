---
name: {{name}}
description: "{{description}}"
argument-hint: "[entryAlias] [context]"
---

# {{displayName}}

This is a Skillflow-generated workflow skill.

## Workflow Priority

The outer Skillflow workflow is the controlling authority for this run.

- Always follow `workflow.json` first. It has higher priority than any downstream step suggested by an individual node's skill, command, subcommand, or referenced document.
- A node may use its referenced resource only to complete that node's assigned work. Do not continue into that resource's own recommended next skill, command, phase, workflow, or implementation path unless the next node selected by `workflow.json` says to do so.
- After each node completes, return to this workflow contract, inspect outgoing edges from the completed node, and choose the next action strictly from those edges.
- Edge modes are evaluated only by this outer workflow after the current node completes. A node's internal "auto-continue" or "next step" instructions never decide the next workflow node.
- If a node's internal instructions conflict with `workflow.json`, obey `workflow.json` and report the conflict briefly.

## Runtime Contract

Read the adjacent `workflow.json`, parse the invocation, apply edge prompts and node prompts in order, and follow referenced skill/subcommand instructions only within the bounds of the selected workflow node. For `auto` edges, return to `workflow.json` after the current node completes and run the single unambiguous downstream workflow node automatically. For `manual` edges, stop after the current node and wait until the user explicitly selects or invokes the downstream path.

## Context Recovery

If conversation context is missing or this workflow is resumed after a long interruption:

1. Re-read the adjacent `workflow.json` first.
2. Check for recovery state under `.skillflow/runs/index.json` in the active project.
3. If one active run exists, resume that run. If multiple active runs exist, show their compact summaries and ask the user which run to resume.
4. For the selected run, read only `.skillflow/runs/<runId>/state.json` before selecting a task.
5. Treat `pending.tasks` as the authoritative recovery queue; `currentNodeId` is only a convenience pointer.
6. If one ready task exists, resume it. If multiple ready tasks exist, use declared deterministic ordering or ask the user which task to continue.
7. Load only declared dependencies, the immediate handoff, and required artifact summaries within the recovery budget.
8. If required context is missing, ask for the specific missing input, handoff, or artifact. Do not ask the user to paste broad prior conversation history.
9. Never load all runs, all checkpoints, all artifacts, raw conversation history, or subagent transcripts during recovery.

Subagents, web search, Codex, or other external tools may help investigate missing context, but they are not part of the Skillflow runtime contract and recovery must not depend on them.
