import os from 'node:os';
import path from 'node:path';
import { TOOL_SKILL_DIRS } from './constants.js';
import type { Scope, ToolName } from './types.js';

export interface ResolveToolSkillDirOptions {
  tool: ToolName;
  scope: Scope;
  projectDir: string;
  workflowName: string;
}

export function resolveToolSkillDir(options: ResolveToolSkillDirOptions): string {
  const base = options.scope === 'global' ? os.homedir() : options.projectDir;
  return path.join(base, TOOL_SKILL_DIRS[options.tool], options.workflowName);
}
