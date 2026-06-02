import { EDGE_MODES, SUPPORTED_TOOLS } from './constants.js';
import type { EdgeMode, Scope, ToolName, WorkflowDocument } from './types.js';

const scopes: Scope[] = ['global', 'project'];
const safeCommandNamePattern = /^[a-z0-9_-]+$/;

export function validateWorkflowDocument(value: unknown): string[] {
  if (!isRecord(value)) return ['workflow must be an object'];

  const errors: string[] = [];
  const workflow = value as Partial<WorkflowDocument>;

  if (workflow.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  if (!isSafeCommandName(workflow.name)) {
    errors.push('name must use lowercase letters, numbers, underscores, or hyphens');
  }
  if (!isNonEmptyString(workflow.displayName)) errors.push('displayName is required');
  if (!isScope(workflow.scope)) errors.push('scope must be global or project');
  validateTargetTools(workflow.targetTools, errors);
  validateEntry(workflow.entry, errors);
  validateNodes(workflow.nodes, errors);
  validateEdges(workflow.edges, errors);
  validateEntryDefaults(workflow.entry, workflow.nodes, errors);

  return errors;
}

export function validateSkillRegistry(value: unknown): string[] {
  const registry = value as { skills?: unknown };
  if (!registry || typeof registry !== 'object') return ['registry must be an object'];
  if (!Array.isArray(registry.skills)) return ['skills must be an array'];
  return [];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isSafeCommandName(value: unknown): value is string {
  return typeof value === 'string' && safeCommandNamePattern.test(value);
}

function validateTargetTools(value: unknown, errors: string[]): void {
  if (!Array.isArray(value) || value.length === 0 || !value.every(isToolName)) {
    errors.push('targetTools must contain at least one supported tool');
  }
}

function validateEntry(value: unknown, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push('entry.default is required');
    errors.push('entry.allowExplicitNode must be boolean');
    return;
  }
  if (!Array.isArray(value.default)) errors.push('entry.default is required');
  if (typeof value.allowExplicitNode !== 'boolean') errors.push('entry.allowExplicitNode must be boolean');
}

function validateNodes(value: unknown, errors: string[]): void {
  if (!Array.isArray(value)) {
    errors.push('nodes must be an array');
    return;
  }

  for (const node of value) {
    if (!isRecord(node)) {
      errors.push('node must be an object');
      continue;
    }
    if (!isNonEmptyString(node.id)) errors.push('node id is required');
    if (!Number.isInteger(node.layer) || (node.layer as number) < 1) {
      errors.push('node layer must be a positive integer');
    }
    if (!isNonEmptyString(node.label)) errors.push('node label is required');
    if (!isNonEmptyString(node.skillRef)) errors.push('node skillRef is required');
    if (typeof node.prompt !== 'string') errors.push('node prompt must be a string');
  }
}

function validateEdges(value: unknown, errors: string[]): void {
  if (!Array.isArray(value)) {
    errors.push('edges must be an array');
    return;
  }

  for (const edge of value) {
    if (!isRecord(edge)) {
      errors.push('edge must be an object');
      continue;
    }
    if (!isNonEmptyString(edge.id)) errors.push('edge id is required');
    if (!isNonEmptyString(edge.from)) errors.push('edge from is required');
    if (!isNonEmptyString(edge.to)) errors.push('edge to is required');
    if (!isEdgeMode(edge.mode)) errors.push(`edge mode is invalid for ${String(edge.id ?? 'unknown')}`);
    if (typeof edge.prompt !== 'string') errors.push('edge prompt must be a string');
  }
}

function validateEntryDefaults(
  entry: Partial<WorkflowDocument>['entry'],
  nodes: Partial<WorkflowDocument>['nodes'],
  errors: string[],
): void {
  if (!isRecord(entry) || !Array.isArray(entry.default) || !Array.isArray(nodes)) return;

  const nodeIds = new Set(
    nodes.filter((node): node is WorkflowDocument['nodes'][number] => isRecord(node) && isNonEmptyString(node.id)).map((node) => node.id),
  );

  for (const nodeId of entry.default) {
    if (typeof nodeId !== 'string' || !nodeIds.has(nodeId)) {
      errors.push(`entry.default references unknown node: ${String(nodeId)}`);
    }
  }
}

function isToolName(value: unknown): value is ToolName {
  return typeof value === 'string' && (SUPPORTED_TOOLS as readonly string[]).includes(value);
}

function isScope(value: unknown): value is Scope {
  return typeof value === 'string' && scopes.includes(value as Scope);
}

function isEdgeMode(value: unknown): value is EdgeMode {
  return typeof value === 'string' && (EDGE_MODES as readonly string[]).includes(value);
}
