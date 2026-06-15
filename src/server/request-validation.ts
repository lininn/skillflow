import { SUPPORTED_TOOLS } from '../core/constants.js';
import { validateSkillRegistry, validateWorkflowDocument } from '../core/schema.js';
import type { ImportedSkill, Scope, SkillRegistry, ToolName, WorkflowDocument } from '../core/types.js';
import { HttpError } from './http.js';

const scopes: Scope[] = ['global', 'project'];

export function parseRegistryRequest(value: unknown): SkillRegistry {
  const errors = validateSkillRegistry(value);
  if (errors.length) throw badRequest('invalid_registry', 'Invalid registry request body.', errors);
  return value as SkillRegistry;
}

export function parseSkillScanRequest(value: unknown): { homeDir?: string } {
  if (!isRecord(value)) throw badRequest('invalid_request', 'Skill scan request body must be an object.');
  if (value.homeDir !== undefined && typeof value.homeDir !== 'string') {
    throw badRequest('invalid_request', 'homeDir must be a string when provided.');
  }
  return { homeDir: value.homeDir };
}

export function parseSkillImportRequest(value: unknown): { sourcePath: string } {
  if (!isRecord(value) || typeof value.sourcePath !== 'string' || !value.sourcePath.trim()) {
    throw badRequest('invalid_request', 'sourcePath must be a non-empty string.');
  }
  return { sourcePath: value.sourcePath };
}

export function parseWriteMetadataRequest(value: unknown): { skill: ImportedSkill } {
  if (!isRecord(value) || !isImportedSkill(value.skill)) {
    throw badRequest('invalid_request', 'skill must be a valid imported skill record.');
  }
  return { skill: value.skill };
}

export function parseWorkflowRequest(value: unknown): WorkflowDocument {
  const errors = validateWorkflowDocument(value);
  if (errors.length) throw badRequest('invalid_workflow', 'Invalid workflow request body.', errors);
  return value as WorkflowDocument;
}

export function parseGenerateRequest(value: unknown): { tool: ToolName; scope: Scope; overwrite?: boolean } {
  if (!isRecord(value)) throw badRequest('invalid_request', 'Generate request body must be an object.');
  if (!isToolName(value.tool)) throw badRequest('invalid_request', 'tool must be one of claude, codex, or cursor.');
  if (!isScope(value.scope)) throw badRequest('invalid_request', 'scope must be global or project.');
  if (value.overwrite !== undefined && typeof value.overwrite !== 'boolean') {
    throw badRequest('invalid_request', 'overwrite must be a boolean when provided.');
  }
  return { tool: value.tool, scope: value.scope, overwrite: value.overwrite };
}

function isImportedSkill(value: unknown): value is ImportedSkill {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.displayName === 'string' &&
    typeof value.alias === 'string' &&
    (isToolName(value.tool) || value.tool === 'manual') &&
    isScope(value.scope) &&
    typeof value.sourcePath === 'string' &&
    typeof value.mainSkill === 'string' &&
    Array.isArray(value.subcommands) &&
    (typeof value.aliasOf === 'string' || value.aliasOf === null) &&
    isRecord(value.promptOverrides)
  );
}

function badRequest(code: string, message: string, details?: unknown): HttpError {
  return new HttpError(400, code, message, details);
}

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isToolName(value: unknown): value is ToolName {
  return typeof value === 'string' && (SUPPORTED_TOOLS as readonly string[]).includes(value);
}

function isScope(value: unknown): value is Scope {
  return typeof value === 'string' && scopes.includes(value as Scope);
}
