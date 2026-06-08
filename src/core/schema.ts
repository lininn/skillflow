import { EDGE_MODES, SUPPORTED_TOOLS } from './constants.js';
import type {
  AutomationPolicy,
  CapabilityConfidence,
  CapabilityKind,
  EdgeMode,
  ExecutionHost,
  ExecutionSurface,
  Scope,
  SideEffect,
  ToolName,
  WorkflowDocument,
} from './types.js';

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

export function validateCapabilityRegistry(value: unknown): string[] {
  if (!isRecord(value)) return ['capability registry must be an object'];
  const errors: string[] = [];

  if (value.schemaVersion !== 2) errors.push('schemaVersion must be 2');
  if (!Array.isArray(value.resources)) {
    errors.push('resources must be an array');
    return errors;
  }

  value.resources.forEach((resource, index) => validateCapabilityResourceRecord(resource, `resources[${index}]`, errors));
  return errors;
}

export function validateCapabilityResource(value: unknown, pathPrefix = 'resource'): string[] {
  const errors: string[] = [];
  validateCapabilityResourceRecord(value, pathPrefix, errors);
  return errors;
}

function validateCapabilityResourceRecord(value: unknown, pathPrefix: string, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push(`${pathPrefix} must be an object`);
    return;
  }

  if (!isNonEmptyString(value.id)) errors.push(`${pathPrefix} resource id is required`);
  if (!isCapabilityKind(value.kind)) errors.push(`${pathPrefix}.kind is invalid`);
  if (!isNonEmptyString(value.displayName)) errors.push(`${pathPrefix}.displayName is required`);
  if (!isNonEmptyString(value.description)) errors.push(`${pathPrefix}.description is required`);
  validateCapabilitySource(value.source, `${pathPrefix}.source`, errors);
  validateCapabilityEntrypoints(value.entrypoints, `${pathPrefix}.entrypoints`, errors);
  validateCapabilityArtifacts(value.artifacts, `${pathPrefix}.artifacts`, errors);
  validateCapabilityPolicy(value.policy, `${pathPrefix}.policy`, errors);
  if (!isCapabilityConfidence(value.confidence)) errors.push(`${pathPrefix}.confidence is invalid`);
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

function validateCapabilitySource(value: unknown, pathPrefix: string, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push(`${pathPrefix}.type is required`);
    return;
  }
  if (!['skillflow-json', 'profile', 'declared-command', 'declared-skill', 'project-file', 'cli-help', 'manual'].includes(String(value.type))) {
    errors.push(`${pathPrefix}.type is invalid`);
  }
  if (!isNonEmptyString(value.adapter)) errors.push(`${pathPrefix}.adapter is required`);
  if (!Number.isInteger(value.precedence)) errors.push(`${pathPrefix}.precedence must be an integer`);
}

function validateCapabilityEntrypoints(value: unknown, pathPrefix: string, errors: string[]): void {
  if (!Array.isArray(value) || value.length === 0) {
    errors.push(`${pathPrefix} must contain at least one entrypoint`);
    return;
  }
  value.forEach((entrypoint, index) => validateCapabilityEntrypoint(entrypoint, `${pathPrefix}[${index}]`, errors));
}

function validateCapabilityEntrypoint(value: unknown, pathPrefix: string, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push(`${pathPrefix} must be an object`);
    return;
  }
  if (!isNonEmptyString(value.id)) errors.push(`${pathPrefix}.id is required`);
  const kind = value.kind;
  if (!['assistant-command', 'cli', 'skill', 'mcp-tool', 'browser-action', 'manual'].includes(String(kind))) {
    errors.push(`${pathPrefix}.kind is invalid`);
    return;
  }

  validateEntrypointAllowedFields(value, pathPrefix, errors);

  if (kind === 'assistant-command' && !isNonEmptyString(value.commandName)) errors.push(`${pathPrefix}.commandName is required`);
  if (kind === 'cli' && !isNonEmptyString(value.commandTemplate)) errors.push(`${pathPrefix}.commandTemplate is required`);
  if (kind === 'skill' && !isNonEmptyString(value.skillName)) errors.push(`${pathPrefix}.skillName is required`);
  if (kind === 'mcp-tool') {
    if (!isNonEmptyString(value.server)) errors.push(`${pathPrefix}.server is required`);
    if (!isNonEmptyString(value.toolName)) errors.push(`${pathPrefix}.toolName is required`);
  }
  if (kind === 'browser-action' && !isNonEmptyString(value.actionName)) errors.push(`${pathPrefix}.actionName is required`);
  if (kind === 'manual') {
    if (!isNonEmptyString(value.instructions)) errors.push(`${pathPrefix}.instructions is required`);
    if (!isNonEmptyString(value.expectedResult)) errors.push(`${pathPrefix}.expectedResult is required`);
  }
}

function validateEntrypointAllowedFields(value: Record<string, unknown>, pathPrefix: string, errors: string[]): void {
  const allowedByKind: Record<string, string[]> = {
    'assistant-command': ['id', 'kind', 'displayName', 'commandName', 'prompt'],
    cli: ['id', 'kind', 'displayName', 'commandTemplate', 'timeoutMs'],
    skill: ['id', 'kind', 'displayName', 'skillName', 'subcommand', 'prompt'],
    'mcp-tool': ['id', 'kind', 'displayName', 'server', 'toolName'],
    'browser-action': ['id', 'kind', 'displayName', 'actionName'],
    manual: ['id', 'kind', 'displayName', 'instructions', 'expectedResult'],
  };
  const allowed = new Set(allowedByKind[String(value.kind)] ?? []);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) errors.push(`${pathPrefix}.${key} is not allowed for ${String(value.kind)}`);
  }
}

function validateCapabilityArtifacts(value: unknown, pathPrefix: string, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push(`${pathPrefix} must be an object`);
    return;
  }
  validateArtifactList(value.consumes, `${pathPrefix}.consumes`, errors);
  validateArtifactList(value.produces, `${pathPrefix}.produces`, errors);
}

function validateArtifactList(value: unknown, pathPrefix: string, errors: string[]): void {
  if (!Array.isArray(value)) {
    errors.push(`${pathPrefix} must be an array`);
    return;
  }
  value.forEach((artifact, index) => {
    const artifactPath = `${pathPrefix}[${index}]`;
    if (!isRecord(artifact)) {
      errors.push(`${artifactPath} must be an object`);
      return;
    }
    if (!isNonEmptyString(artifact.id)) errors.push(`${artifactPath}.id is required`);
    if (!['text', 'json', 'markdown', 'path', 'directory', 'diff', 'test-result', 'url', 'screenshot', 'opaque'].includes(String(artifact.type))) {
      errors.push(`${artifactPath}.type is invalid`);
    }
    if (typeof artifact.required !== 'boolean') errors.push(`${artifactPath}.required must be boolean`);
  });
}

function validateCapabilityPolicy(value: unknown, pathPrefix: string, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push(`${pathPrefix} must be an object`);
    return;
  }
  if (!isAutomationPolicy(value.automation)) errors.push(`${pathPrefix}.automation is invalid`);
  if (!isSideEffect(value.sideEffect)) errors.push(`${pathPrefix}.sideEffect is invalid`);
  if (typeof value.approvalRequired !== 'boolean') errors.push(`${pathPrefix}.approvalRequired must be boolean`);
  if (typeof value.requiresHumanInput !== 'boolean') errors.push(`${pathPrefix}.requiresHumanInput must be boolean`);
  validateHostSurfaceRequirements(value.requiresHosts, `${pathPrefix}.requiresHosts`, errors);
  validateToolRequirements(value.requiresTools, `${pathPrefix}.requiresTools`, errors);
}

function validateHostSurfaceRequirements(value: unknown, pathPrefix: string, errors: string[]): void {
  if (!Array.isArray(value) || value.length === 0) {
    errors.push(`${pathPrefix} must contain at least one host`);
    return;
  }
  value.forEach((hostSurface, index) => {
    const hostPath = `${pathPrefix}[${index}]`;
    if (!isRecord(hostSurface)) {
      errors.push(`${hostPath} must be an object`);
      return;
    }
    if (!isExecutionHost(hostSurface.host)) errors.push(`${hostPath}.host is invalid`);
    if (!isExecutionSurface(hostSurface.surface)) errors.push(`${hostPath}.surface is invalid`);
  });
}

function validateToolRequirements(value: unknown, pathPrefix: string, errors: string[]): void {
  if (!Array.isArray(value)) {
    errors.push(`${pathPrefix} must be an array`);
    return;
  }
  value.forEach((tool, index) => {
    const toolPath = `${pathPrefix}[${index}]`;
    if (!isRecord(tool)) {
      errors.push(`${toolPath} must be an object`);
      return;
    }
    if (!isNonEmptyString(tool.name)) errors.push(`${toolPath}.name is required`);
    if (!['required', 'optional', 'unknown'].includes(String(tool.availability))) errors.push(`${toolPath}.availability is invalid`);
  });
}

function isCapabilityKind(value: unknown): value is CapabilityKind {
  return typeof value === 'string' && [
    'skill',
    'assistant-slash-command',
    'assistant-workflow',
    'local-cli-command',
    'external-cli-command',
    'mcp-tool',
    'browser-action',
    'file-template',
    'human-approval',
    'manual-external-step',
    'documentation-reference',
    'workflow',
  ].includes(value);
}

function isAutomationPolicy(value: unknown): value is AutomationPolicy {
  return typeof value === 'string' && ['auto', 'ask', 'manual'].includes(value);
}

function isSideEffect(value: unknown): value is SideEffect {
  return typeof value === 'string' && ['none', 'filesystem-read', 'filesystem-write', 'destructive', 'network', 'external-service', 'credentialed'].includes(value);
}

function isCapabilityConfidence(value: unknown): value is CapabilityConfidence {
  return typeof value === 'string' && ['high', 'source', 'docs', 'cli-help', 'manual', 'low'].includes(value);
}

function isExecutionHost(value: unknown): value is ExecutionHost {
  return typeof value === 'string' && ['claude-code', 'codex', 'cursor', 'local', 'browser', 'mcp', 'human', 'manual'].includes(value);
}

function isExecutionSurface(value: unknown): value is ExecutionSurface {
  return typeof value === 'string' && ['skill', 'slash-command', 'shell', 'mcp-tool', 'browser', 'human', 'document'].includes(value);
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
