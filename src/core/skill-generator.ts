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

  return `---
name: ${workflow.name}
description: "${escapeDescription(workflow.description || `${workflow.displayName} Skillflow workflow`)}"
argument-hint: "[entryAlias] [context]"
---

# ${workflow.displayName}

This is a Skillflow-generated workflow skill.

## Runtime Contract

1. Read the adjacent \`workflow.json\` before executing.
2. Parse the invocation:
   - \`/${workflow.name}\` starts from the workflow default entry.
   - \`/${workflow.name} <entryAlias>\` starts from the matching entry alias, node id, or subcommand.
${aliases ? `${aliases}\n` : ''}3. Preserve any remaining user text as initial workflow context.
4. Execute nodes by following the referenced skill, command, or subcommand instructions from \`workflow.json\`.
   - Skill resources point at skill directories and may include subcommands.
   - Command resources point at markdown command files; read and follow the referenced command markdown.
5. Before a downstream node runs, apply the edge prompt if present, then the downstream node prompt if present.
6. Edge modes:
   - \`auto\`: continue automatically when it is the only unambiguous next edge.
   - \`ask\`: ask the user before continuing.
   - \`manual\`: skip unless the user explicitly selected or invoked that path.
7. If multiple next edges are possible and no unambiguous policy exists, ask the user which path to take.
8. Do not require or call \`skillflow run\`; this workflow is executed by the current AI agent using these instructions and \`workflow.json\`.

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
