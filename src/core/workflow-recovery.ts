import fs from 'node:fs';
import path from 'node:path';
import { readJsonFile } from './json.js';
import type {
  LoadedRecoveryContextManifest,
  WorkflowArtifactRef,
  WorkflowPendingTask,
  WorkflowRecoveryEvent,
  WorkflowRunIndex,
  WorkflowRunIndexEntry,
  WorkflowRunState,
  WorkflowRunStatus,
} from './types.js';

const activeRunStatuses: WorkflowRunStatus[] = ['running', 'paused', 'blocked', 'needs_input', 'recovering'];
const terminalRunStatuses: WorkflowRunStatus[] = ['completed', 'failed', 'cancelled'];

export interface RecoveryPaths {
  runIndex: string;
  runDir: string;
  runState: string;
  events: string;
  handoffsDir: string;
  artifactsDir: string;
  nodesDir: string;
}

export type RecoverableRunSelection =
  | { kind: 'none' }
  | { kind: 'selected'; runId: string }
  | { kind: 'needs_user_choice'; candidates: WorkflowRunIndexEntry[] };

export type PendingTaskSelection =
  | { kind: 'none' }
  | { kind: 'selected'; taskId: string }
  | { kind: 'needs_user_choice'; candidates: WorkflowPendingTask[] };

export type HydrationResult =
  | { kind: 'hydrated'; manifest: LoadedRecoveryContextManifest; content: string }
  | { kind: 'budget_exceeded'; reason: string; requiredApproval: true }
  | { kind: 'missing_input'; missing: { kind: string; ref: string } };

export type WorkflowCompatibility =
  | { kind: 'compatible' }
  | { kind: 'recovering' }
  | { kind: 'blocked'; missingNodeIds: string[] };

export function recoveryPaths(root: string, runId?: string): RecoveryPaths {
  const runsDir = path.join(root, 'runs');
  const runDir = runId ? path.join(runsDir, runId) : runsDir;
  return {
    runIndex: path.join(runsDir, 'index.json'),
    runDir,
    runState: path.join(runDir, 'state.json'),
    events: path.join(runDir, 'events.jsonl'),
    handoffsDir: path.join(runDir, 'handoffs'),
    artifactsDir: path.join(runDir, 'artifacts'),
    nodesDir: path.join(runDir, 'nodes'),
  };
}

export function isActiveRunStatus(status: WorkflowRunStatus): boolean {
  return activeRunStatuses.includes(status);
}

export function isTerminalRunStatus(status: WorkflowRunStatus): boolean {
  return terminalRunStatuses.includes(status);
}

export function readWorkflowRunState(root: string, runId: string): WorkflowRunState | null {
  return readJsonFile<WorkflowRunState | null>(recoveryPaths(root, runId).runState, null);
}

export function writeWorkflowRunState(root: string, state: WorkflowRunState): void {
  safeWriteJson(recoveryPaths(root, state.runId).runState, state);
}

export function readWorkflowRunIndex(root: string): WorkflowRunIndex {
  return readJsonFile<WorkflowRunIndex>(recoveryPaths(root).runIndex, { activeRunIds: [], runs: [] });
}

export function writeWorkflowRunIndex(root: string, index: WorkflowRunIndex): void {
  safeWriteJson(recoveryPaths(root).runIndex, index);
}

export function rebuildWorkflowRunIndex(root: string): WorkflowRunIndex {
  const runsDir = path.join(root, 'runs');
  const runs: WorkflowRunIndexEntry[] = [];
  if (!fs.existsSync(runsDir)) return { activeRunIds: [], runs: [] };

  for (const entry of fs.readdirSync(runsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const state = readWorkflowRunState(root, entry.name);
    if (!state) continue;
    runs.push({
      runId: state.runId,
      workflowId: state.workflowId,
      status: state.status,
      currentNodeId: state.currentNodeId ?? null,
      updatedAt: latestEventTimestamp(root, state.runId) ?? new Date(0).toISOString(),
      summary: state.pending.tasks.find((task) => task.status === 'ready')?.summary,
    });
  }

  runs.sort((a, b) => a.runId.localeCompare(b.runId));
  const index = { activeRunIds: runs.filter((run) => isActiveRunStatus(run.status)).map((run) => run.runId), runs };
  writeWorkflowRunIndex(root, index);
  return index;
}

export function selectRecoverableRun(index: WorkflowRunIndex): RecoverableRunSelection {
  const activeRuns = index.runs.filter((run) => index.activeRunIds.includes(run.runId) && isActiveRunStatus(run.status));
  if (activeRuns.length === 0) return { kind: 'none' };
  if (activeRuns.length === 1) return { kind: 'selected', runId: activeRuns[0].runId };
  return { kind: 'needs_user_choice', candidates: activeRuns };
}

export function detectCurrentNodeRepair(state: WorkflowRunState): { expectedNodeIds: string[]; actualNodeId: string } | null {
  if (!state.currentNodeId) return null;
  const pendingTaskNodeIds = new Set(
    state.pending.tasks.filter((task) => task.status !== 'completed' && task.status !== 'skipped').map((task) => task.nodeId),
  );
  const expectedNodeIds = state.pending.nodes.filter((nodeId) => pendingTaskNodeIds.has(nodeId));
  if (expectedNodeIds.length === 0 || expectedNodeIds.includes(state.currentNodeId)) return null;
  return { expectedNodeIds, actualNodeId: state.currentNodeId };
}

export function selectPendingTask(state: WorkflowRunState, workflowNodeOrder: string[] = []): PendingTaskSelection {
  const readyTasks = state.pending.tasks.filter((task) => task.status === 'ready');
  if (readyTasks.length === 0) return { kind: 'none' };
  if (readyTasks.length === 1) return { kind: 'selected', taskId: readyTasks[0].id };
  const sorted = [...readyTasks].sort((a, b) => compareTasks(a, b, workflowNodeOrder));
  return { kind: 'selected', taskId: sorted[0].id };
}

export function hydrateRecoveryContext(root: string, state: WorkflowRunState, taskId: string): HydrationResult {
  const task = state.pending.tasks.find((candidate) => candidate.id === taskId);
  if (!task) return { kind: 'missing_input', missing: { kind: 'task', ref: taskId } };
  if (state.artifactRefs.length > state.recovery.maxArtifactsLoaded) {
    return { kind: 'budget_exceeded', reason: 'artifact count exceeds recovery budget', requiredApproval: true };
  }

  const loaded: LoadedRecoveryContextManifest['loaded'] = [];
  const content: string[] = [];
  let totalTokensEstimate = 0;

  for (const artifact of state.artifactRefs) {
    if (!artifact.summaryPath) continue;
    const artifactPath = path.join(recoveryPaths(root, state.runId).runDir, artifact.summaryPath);
    if (!fs.existsSync(artifactPath)) return { kind: 'missing_input', missing: { kind: 'artifact', ref: artifact.id } };
    const text = fs.readFileSync(artifactPath, 'utf8');
    const tokensEstimate = estimateTokens(text);
    if (tokensEstimate > state.recovery.maxSummaryTokensPerArtifact || totalTokensEstimate + tokensEstimate > state.recovery.maxTotalRecoveryTokens) {
      return { kind: 'budget_exceeded', reason: 'token estimate exceeds recovery budget', requiredApproval: true };
    }
    totalTokensEstimate += tokensEstimate;
    loaded.push({ ref: `artifact:${artifact.id}`, reason: 'declared dependency', tokensEstimate, hash: artifact.hash });
    content.push(text);
  }

  return { kind: 'hydrated', manifest: { runId: state.runId, taskId, loaded, totalTokensEstimate }, content: content.join('\n') };
}

export function checkWorkflowCompatibility(state: WorkflowRunState, currentWorkflowHash: string, currentNodeIds: string[]): WorkflowCompatibility {
  if (state.workflowHash === currentWorkflowHash) return { kind: 'compatible' };
  const missingNodeIds = [...new Set(state.pending.tasks.map((task) => task.nodeId).filter((nodeId) => !currentNodeIds.includes(nodeId)))];
  if (missingNodeIds.length > 0) return { kind: 'blocked', missingNodeIds };
  return { kind: 'recovering' };
}

export function appendRecoveryEvent(root: string, runId: string, event: Omit<WorkflowRecoveryEvent, 'seq'>): WorkflowRecoveryEvent {
  const eventsPath = recoveryPaths(root, runId).events;
  fs.mkdirSync(path.dirname(eventsPath), { recursive: true });
  const seq = readLastEventSeq(eventsPath) + 1;
  const nextEvent = { ...event, seq };
  fs.appendFileSync(eventsPath, `${JSON.stringify(nextEvent)}\n`);
  return nextEvent;
}

function safeWriteJson(filePath: string, value: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(value, null, 2)}\n`);
  fs.renameSync(tempPath, filePath);
}

function latestEventTimestamp(root: string, runId: string): string | null {
  const eventsPath = recoveryPaths(root, runId).events;
  if (!fs.existsSync(eventsPath)) return null;
  const lines = fs.readFileSync(eventsPath, 'utf8').trim().split('\n').filter(Boolean);
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const parsed = JSON.parse(lines[index]) as Partial<WorkflowRecoveryEvent>;
    if (typeof parsed.timestamp === 'string') return parsed.timestamp;
  }
  return null;
}

function readLastEventSeq(eventsPath: string): number {
  if (!fs.existsSync(eventsPath)) return 0;
  const lines = fs.readFileSync(eventsPath, 'utf8').trim().split('\n').filter(Boolean);
  if (lines.length === 0) return 0;
  const lastEvent = JSON.parse(lines[lines.length - 1]) as Partial<WorkflowRecoveryEvent>;
  return typeof lastEvent.seq === 'number' ? lastEvent.seq : 0;
}

function compareTasks(a: WorkflowPendingTask, b: WorkflowPendingTask, workflowNodeOrder: string[]): number {
  return byNumberDesc(a.priority ?? 0, b.priority ?? 0)
    || byNumberAsc(a.dependencyDepth ?? Number.MAX_SAFE_INTEGER, b.dependencyDepth ?? Number.MAX_SAFE_INTEGER)
    || byNumberAsc(nodeOrder(a.nodeId, workflowNodeOrder), nodeOrder(b.nodeId, workflowNodeOrder))
    || String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? ''))
    || a.id.localeCompare(b.id);
}

function byNumberDesc(a: number, b: number): number {
  return b - a;
}

function byNumberAsc(a: number, b: number): number {
  return a - b;
}

function nodeOrder(nodeId: string, workflowNodeOrder: string[]): number {
  const index = workflowNodeOrder.indexOf(nodeId);
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
