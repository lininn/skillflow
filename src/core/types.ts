import type { EDGE_MODES, SUPPORTED_TOOLS } from './constants.js';

export type ToolName = (typeof SUPPORTED_TOOLS)[number];
export type Scope = 'global' | 'project';
export type EdgeMode = (typeof EDGE_MODES)[number];
export type ResourceKind = 'skill' | 'command';

export interface SkillSubcommand {
  name: string;
  displayName: string;
  prompt: string;
}

export interface ImportedSkill {
  id: string;
  kind?: ResourceKind;
  name: string;
  displayName: string;
  alias: string;
  tool: ToolName | 'manual';
  scope: Scope;
  sourcePath: string;
  commandName?: string;
  mainSkill: string;
  subcommands: SkillSubcommand[];
  aliasOf: string | null;
  aliasCommand?: string;
  aliasOnly?: boolean;
  promptOverrides: Record<string, string>;
}

export interface SkillRegistry {
  skills: ImportedSkill[];
}

export interface WorkflowEntry {
  default: string[];
  allowExplicitNode: boolean;
}

export interface WorkflowNode {
  id: string;
  layer: number;
  label: string;
  skillRef: string;
  subcommand?: string;
  entryAlias?: string;
  prompt: string;
}

export interface WorkflowEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  mode: EdgeMode;
  prompt: string;
}

export interface WorkflowDocument {
  schemaVersion: 1;
  name: string;
  displayName: string;
  description: string;
  scope: Scope;
  targetTools: ToolName[];
  entry: WorkflowEntry;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}
