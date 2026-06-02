import { EDGE_MODES, SUPPORTED_TOOLS } from './constants.js';
import type { EdgeMode, Scope, ToolName, WorkflowDocument } from './types.js';

const scopes: Scope[] = ['global', 'project'];

export function validateWorkflowDocument(value: unknown): string[] {
  const errors: string[] = [];
  const workflow = value as Partial<WorkflowDocument>;

  if (!workflow || typeof workflow !== 'object') return ['workflow must be an object'];
  if (workflow.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  if (!isNonEmptyString(workflow.name)) errors.push('name is required');
  if (!isNonEmptyString(workflow.displayName)) errors.push('displayName is required');
  if (!isScope(workflow.scope)) errors.push('scope must be global or project');
  if (!Array.isArray(workflow.targetTools) || !workflow.targetTools.every(isToolName)) {
    errors.push('targetTools must contain supported tools');
  }
  if (!workflow.entry || !Array.isArray(workflow.entry.default)) {
    errors.push('entry.default is required');
  }
  if (!Array.isArray(workflow.nodes)) errors.push('nodes must be an array');
  if (!Array.isArray(workflow.edges)) errors.push('edges must be an array');

  if (Array.isArray(workflow.edges)) {
    for (const edge of workflow.edges) {
      if (!edge || typeof edge !== 'object') {
        errors.push('edge must be an object');
        continue;
      }
      if (!isEdgeMode(edge.mode)) errors.push(`edge mode is invalid for ${String(edge.id ?? 'unknown')}`);
    }
  }

  return errors;
}

export function validateSkillRegistry(value: unknown): string[] {
  const registry = value as { skills?: unknown };
  if (!registry || typeof registry !== 'object') return ['registry must be an object'];
  if (!Array.isArray(registry.skills)) return ['skills must be an array'];
  return [];
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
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
