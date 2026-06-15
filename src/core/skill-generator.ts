import fs from 'node:fs';
import path from 'node:path';
import { writeJsonFile } from './json.js';
import { resolveToolSkillDir } from './tool-targets.js';
import type { Scope, ToolName, WorkflowDocument } from './types.js';

export interface GenerateWorkflowSkillOptions {
  workflow: WorkflowDocument;
  projectDir: string;
  scope: Scope;
  tool: ToolName;
  overwrite: boolean;
}

export interface GenerateWorkflowSkillResult {
  status: 'generated' | 'exists';
  skillDir: string;
}

export function generateWorkflowSkill(options: GenerateWorkflowSkillOptions): GenerateWorkflowSkillResult {
  const skillDir = resolveToolSkillDir({
    tool: options.tool,
    scope: options.scope,
    projectDir: options.projectDir,
    workflowName: options.workflow.name,
  });

  if (fs.existsSync(skillDir) && !options.overwrite) {
    return { status: 'exists', skillDir };
  }

  fs.mkdirSync(skillDir, { recursive: true });
  fs.writeFileSync(path.join(skillDir, 'SKILL.md'), renderWorkflowSkill(options.workflow));
  writeJsonFile(path.join(skillDir, 'workflow.json'), options.workflow);

  return { status: 'generated', skillDir };
}

export function renderWorkflowSkill(workflow: WorkflowDocument): string {
  const aliases = workflow.nodes
    .filter((node) => node.entryAlias)
    .map((node) => `- \`/${workflow.name} ${node.entryAlias}\` starts at node \`${node.id}\`.`)
    .join('\n');
  const entrySelectionRule = workflow.entry.default.length > 1
    ? '   - If `workflow.entry.default` contains multiple nodes, stop before running any node and ask the user to choose one entry. Do not choose the first default node automatically.\n'
    : '';

  return `---
name: ${workflow.name}
description: "${escapeDescription(workflow.description || `${workflow.displayName} Skillflow workflow`)}"
argument-hint: "[entryAlias] [context]"
---

# ${workflow.displayName}

This is a Skillflow-generated workflow skill.

## Workflow Priority

The outer Skillflow workflow is the controlling authority for this run.

- Always follow \`workflow.json\` first. It has higher priority than any downstream step suggested by an individual node's skill, command, subcommand, or referenced document.
- A node may use its referenced resource only to complete that node's assigned work. Do not continue into that resource's own recommended next skill, command, phase, workflow, or implementation path unless the next node selected by \`workflow.json\` says to do so.
- After each node completes, return to this workflow contract, inspect outgoing edges from the completed node, and choose the next action strictly from those edges.
- Edge modes are evaluated only by this outer workflow after the current node completes. A node's internal "auto-continue" or "next step" instructions never decide the next workflow node.
- If a node's internal instructions conflict with \`workflow.json\`, obey \`workflow.json\` and report the conflict briefly.

## Runtime Contract

1. Read the adjacent \`workflow.json\` before executing.
2. Parse the invocation:
   - \`/${workflow.name}\` starts from the workflow default entry.
${entrySelectionRule}   - \`/${workflow.name} <entryAlias>\` starts from the matching entry alias, node id, or subcommand.
${aliases ? `${aliases}\n` : ''}3. Preserve any remaining user text as initial workflow context.
4. Execute nodes by following the referenced skill, command, or subcommand instructions from \`workflow.json\`.
   - Skill resources point at skill directories and may include subcommands.
   - Command resources point at markdown command files; read and follow the referenced command markdown.
5. Before a downstream node runs, apply the edge prompt if present, then the downstream node prompt if present.
6. Edge modes:
   - \`auto\`: after the current node completes, return to \`workflow.json\` and run the single unambiguous downstream workflow node automatically.
   - \`ask\`: ask the user before continuing.
   - \`manual\`: stop after the current node. Do not run the downstream node until the user explicitly selects or invokes that path.
7. If multiple next edges are possible and no unambiguous policy exists, ask the user which path to take.
8. Do not require or call \`skillflow run\`; this workflow is executed by the current AI agent using these instructions and \`workflow.json\`.

## Context Recovery

If conversation context is missing or this workflow is resumed after a long interruption:

1. Re-read the adjacent \`workflow.json\` first.
2. Check for recovery state under \`.skillflow/runs/index.json\` in the active project.
3. If one active run exists, resume that run. If multiple active runs exist, show their compact summaries and ask the user which run to resume.
4. For the selected run, read only \`.skillflow/runs/<runId>/state.json\` before selecting a task.
5. Treat \`pending.tasks\` as the authoritative recovery queue; \`currentNodeId\` is only a convenience pointer.
6. If one ready task exists, resume it. If multiple ready tasks exist, use declared deterministic ordering or ask the user which task to continue.
7. Load only declared dependencies, the immediate handoff, and required artifact summaries within the recovery budget.
8. If required context is missing, ask for the specific missing input, handoff, or artifact. Do not ask the user to paste broad prior conversation history.
9. Never load all runs, all checkpoints, all artifacts, raw conversation history, or subagent transcripts during recovery.

Subagents, web search, Codex, or other external tools may help investigate missing context, but they are not part of the Skillflow runtime contract and recovery must not depend on them.

## Host Boundary

This workflow is generated for: ${workflow.targetTools.join(', ')}.

The current host can automatically follow only compatible resources from this workflow. Resources that belong to another tool are manual handoff steps, even when they appear in the workflow graph.

For every manual cross-tool handoff:

1. Stop before the external tool/resource/subcommand runs.
2. Tell the user which external tool, resource, or subcommand to use.
3. Tell the user what context or result to pass into that external step.
4. Ask the user to paste the result back into this chat.
5. Continue the workflow only after the user provides that result.

Do not claim this generated skill can directly call resources outside the current host boundary.
`;
}

function escapeDescription(value: string): string {
  return value.replace(/"/g, '\\"');
}
