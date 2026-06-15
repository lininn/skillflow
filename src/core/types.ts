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

export type CapabilityKind =
  | 'skill'
  | 'assistant-slash-command'
  | 'assistant-workflow'
  | 'local-cli-command'
  | 'external-cli-command'
  | 'mcp-tool'
  | 'browser-action'
  | 'file-template'
  | 'human-approval'
  | 'manual-external-step'
  | 'documentation-reference'
  | 'workflow';

export type ExecutionHost = 'claude-code' | 'codex' | 'cursor' | 'local' | 'browser' | 'mcp' | 'human' | 'manual';
export type ExecutionSurface = 'skill' | 'slash-command' | 'shell' | 'mcp-tool' | 'browser' | 'human' | 'document';
export type AutomationPolicy = 'auto' | 'ask' | 'manual';
export type SideEffect = 'none' | 'filesystem-read' | 'filesystem-write' | 'destructive' | 'network' | 'external-service' | 'credentialed';
export type CapabilityConfidence = 'high' | 'source' | 'docs' | 'cli-help' | 'manual' | 'low';

export interface HostSurfaceRequirement {
  host: ExecutionHost;
  surface: ExecutionSurface;
}

export interface ToolRequirement {
  name: string;
  version?: string;
  availability: 'required' | 'optional' | 'unknown';
}

export interface CapabilityPolicy {
  automation: AutomationPolicy;
  sideEffect: SideEffect;
  approvalRequired: boolean;
  requiresHumanInput: boolean;
  requiresHosts: HostSurfaceRequirement[];
  requiresTools: ToolRequirement[];
}

export type CapabilityEntrypoint =
  | { id: string; kind: 'assistant-command'; displayName?: string; commandName: string; prompt?: string }
  | { id: string; kind: 'cli'; displayName?: string; commandTemplate: string; timeoutMs?: number }
  | { id: string; kind: 'skill'; displayName?: string; skillName: string; subcommand?: string; prompt?: string }
  | { id: string; kind: 'mcp-tool'; displayName?: string; server: string; toolName: string }
  | { id: string; kind: 'browser-action'; displayName?: string; actionName: string }
  | { id: string; kind: 'manual'; displayName?: string; instructions: string; expectedResult: string };

export interface CapabilityArtifact {
  id: string;
  type: 'text' | 'json' | 'markdown' | 'path' | 'directory' | 'diff' | 'test-result' | 'url' | 'screenshot' | 'opaque';
  required: boolean;
  schemaRef?: string;
  description?: string;
}

export interface CapabilityArtifacts {
  consumes: CapabilityArtifact[];
  produces: CapabilityArtifact[];
}

export interface CapabilitySourceEvidence {
  type: 'skillflow-json' | 'profile' | 'declared-command' | 'declared-skill' | 'project-file' | 'cli-help' | 'manual';
  adapter: string;
  path?: string;
  command?: string;
  profile?: string;
  precedence: number;
}

export interface CapabilityResource {
  id: string;
  kind: CapabilityKind;
  displayName: string;
  description: string;
  source: CapabilitySourceEvidence;
  entrypoints: CapabilityEntrypoint[];
  artifacts: CapabilityArtifacts;
  policy: CapabilityPolicy;
  confidence: CapabilityConfidence;
}

export interface CapabilityRegistry {
  schemaVersion: 2;
  resources: CapabilityResource[];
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
  resourceRef?: string;
  entrypointRef?: string;
  subcommand?: string;
  entryAlias?: string;
  prompt: string;
  x?: number;
  y?: number;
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

export type WorkflowRunStatus = 'running' | 'paused' | 'blocked' | 'needs_input' | 'recovering' | 'completed' | 'failed' | 'cancelled';
export type WorkflowTaskStatus = 'ready' | 'running' | 'waiting' | 'blocked' | 'completed' | 'failed' | 'skipped';
export type WorkflowArtifactKind = 'summary' | 'json' | 'markdown' | 'handoff' | 'opaque';
export type RecoveryLoadPolicy = 'declared_dependencies_only';

export interface WorkflowRunIndexEntry {
  runId: string;
  workflowId: string;
  workflowName?: string;
  status: WorkflowRunStatus;
  currentNodeId?: string | null;
  updatedAt: string;
  summary?: string;
}

export interface WorkflowRunIndex {
  activeRunIds: string[];
  runs: WorkflowRunIndexEntry[];
}

export interface WorkflowPendingTask {
  id: string;
  nodeId: string;
  status: WorkflowTaskStatus;
  priority?: number;
  dependencyDepth?: number;
  createdAt?: string;
  summary: string;
}

export interface WorkflowPendingState {
  nodes: string[];
  tasks: WorkflowPendingTask[];
}

export interface WorkflowDependencyRef {
  id: string;
  kind: string;
  ref: string;
  required?: boolean;
}

export interface WorkflowArtifactRef {
  id: string;
  kind: WorkflowArtifactKind;
  summaryPath?: string;
  dataPath?: string;
  hash?: string;
}

export interface WorkflowRecoveryBudget {
  loadPolicy: RecoveryLoadPolicy;
  maxSummaryTokensPerArtifact: number;
  maxTotalRecoveryTokens: number;
  maxArtifactsLoaded: number;
  maxDependencyDepth: number;
}

export interface WorkflowFailureState {
  attempts?: number;
  lastError?: string;
  retryable?: boolean;
  blockedReason?: string;
}

export interface WorkflowRunState {
  schemaVersion: 1;
  workflowId: string;
  workflowVersion?: string;
  workflowHash: string;
  runId: string;
  status: WorkflowRunStatus;
  completedNodeIds: string[];
  currentNodeId?: string | null;
  nextNodeId?: string | null;
  pending: WorkflowPendingState;
  dependencyRefs: WorkflowDependencyRef[];
  artifactRefs: WorkflowArtifactRef[];
  lastHandoff?: string | null;
  failure?: WorkflowFailureState | null;
  recovery: WorkflowRecoveryBudget;
}

export interface WorkflowHandoffRef {
  id: string;
  path: string;
  hash?: string;
}

export interface WorkflowRecoveryEvent {
  seq: number;
  type: string;
  timestamp: string;
  runId: string;
  message?: string;
  data?: Record<string, unknown>;
}

export interface LoadedRecoveryContextEntry {
  ref: string;
  reason: string;
  tokensEstimate: number;
  hash?: string;
}

export interface LoadedRecoveryContextManifest {
  runId: string;
  taskId: string;
  loaded: LoadedRecoveryContextEntry[];
  totalTokensEstimate: number;
}
