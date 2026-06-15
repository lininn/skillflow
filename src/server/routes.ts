import type { IncomingMessage, ServerResponse } from 'node:http';
import { URL } from 'node:url';
import { discoverManualPath, discoverSkillsInRoot, getKnownSkillRoots } from '../core/skill-discovery.js';
import { normalizeSkill } from '../core/skill-metadata.js';
import { generateWorkflowSkill } from '../core/skill-generator.js';
import { readVisibleSkillRegistry, readWorkflow, resolveStorageRoot, writeVisibleSkillRegistry, writeWorkflow } from '../core/storage.js';
import { deriveWorkflowScope, validateWorkflowCompatibility, validateWorkflowGraph, validateWorkflowResourceScope } from '../core/workflow-validation.js';
import { writeSourceSkillflowMetadata } from '../core/skill-registry.js';
import type { ImportedSkill, SkillRegistry, WorkflowDocument } from '../core/types.js';
import { isHttpError, readJsonBody, sendError, sendHttpError, sendJson } from './http.js';
import {
  parseGenerateRequest,
  parseRegistryRequest,
  parseSkillImportRequest,
  parseSkillScanRequest,
  parseWorkflowRequest,
  parseWriteMetadataRequest,
} from './request-validation.js';

export interface RouteContext {
  projectDir: string;
}

export async function handleApi(req: IncomingMessage, res: ServerResponse, context: RouteContext): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (!url.pathname.startsWith('/api/')) return false;

  try {
    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {});
      return true;
    }

    if (req.method === 'GET' && url.pathname === '/api/health') {
      sendJson(res, 200, { ok: true, name: 'Skillflow' });
      return true;
    }

    if (url.pathname === '/api/registry') {
      await handleRegistry(req, res, context);
      return true;
    }

    if (url.pathname === '/api/skills/scan' && req.method === 'POST') {
      await handleSkillScan(req, res, context);
      return true;
    }

    if (url.pathname === '/api/skills/import' && req.method === 'POST') {
      await handleSkillImport(req, res);
      return true;
    }

    if (url.pathname === '/api/skills/write-metadata' && req.method === 'POST') {
      const body = parseWriteMetadataRequest(await readJsonBody(req));
      writeSourceSkillflowMetadata(body.skill);
      sendJson(res, 200, { ok: true });
      return true;
    }

    const workflowMatch = url.pathname.match(/^\/api\/workflows\/([^/]+)(?:\/(validate|generate))?$/);
    if (workflowMatch) {
      await handleWorkflow(req, res, context, workflowMatch[1], workflowMatch[2]);
      return true;
    }

    sendError(res, 404, 'not_found', 'not found');
    return true;
  } catch (error) {
    if (isHttpError(error)) {
      sendHttpError(res, error);
    } else {
      sendError(res, 500, 'internal_error', error instanceof Error ? error.message : String(error));
    }
    return true;
  }
}

async function handleRegistry(req: IncomingMessage, res: ServerResponse, context: RouteContext): Promise<void> {
  if (req.method === 'GET') {
    sendJson(res, 200, { registry: readVisibleSkillRegistry(context.projectDir) });
    return;
  }

  if (req.method === 'POST') {
    const registry = parseRegistryRequest(await readJsonBody(req));
    writeVisibleSkillRegistry(context.projectDir, registry);
    sendJson(res, 200, { registry: readVisibleSkillRegistry(context.projectDir) });
    return;
  }

  sendError(res, 405, 'method_not_allowed', 'method not allowed');
}

async function handleSkillScan(req: IncomingMessage, res: ServerResponse, context: RouteContext): Promise<void> {
  const body = parseSkillScanRequest(await readJsonBody(req));
  const roots = getKnownSkillRoots({ homeDir: body.homeDir, projectDir: context.projectDir });
  const discovered = dedupeSkills((await Promise.all(roots.map(discoverSkillsInRoot))).flat().map(normalizeSkill));
  sendJson(res, 200, { skills: discovered });
}

async function handleSkillImport(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const body = parseSkillImportRequest(await readJsonBody(req));
  const skills = (await discoverManualPath(body.sourcePath)).map(normalizeSkill);
  sendJson(res, 200, { skills });
}

async function handleWorkflow(
  req: IncomingMessage,
  res: ServerResponse,
  context: RouteContext,
  workflowName: string,
  action?: string,
): Promise<void> {
  const root = resolveStorageRoot({ scope: 'project', projectDir: context.projectDir });

  if (!action && req.method === 'GET') {
    sendJson(res, 200, { workflow: readWorkflow(root, workflowName) });
    return;
  }

  if (!action && req.method === 'PUT') {
    const validationWorkflow = parseWorkflowRequest(await readJsonBody(req));
    const registry = await readWorkflowRegistry(context.projectDir, validationWorkflow);
    const workflow = { ...validationWorkflow, scope: deriveWorkflowScope(validationWorkflow, registry) };
    const errors = validateWorkflowForTargets(workflow, registry);
    if (errors.length === 0) writeWorkflow(root, workflow);
    sendJson(res, errors.length ? 400 : 200, { errors, workflow });
    return;
  }

  if (action === 'validate' && req.method === 'POST') {
    const validationWorkflow = parseWorkflowRequest(await readJsonBody(req));
    const registry = await readWorkflowRegistry(context.projectDir, validationWorkflow);
    const workflow = { ...validationWorkflow, scope: deriveWorkflowScope(validationWorkflow, registry) };
    sendJson(res, 200, { errors: validateWorkflowForTargets(workflow, registry), workflow });
    return;
  }

  if (action === 'generate' && req.method === 'POST') {
    const body = parseGenerateRequest(await readJsonBody(req));
    const workflow = readWorkflow(root, workflowName);
    if (!workflow) {
      sendError(res, 404, 'not_found', 'workflow not found');
      return;
    }
    const registry = await readWorkflowRegistry(context.projectDir, workflow);
    const effectiveScope = deriveWorkflowScope(workflow, registry);
    if (body.scope === 'global' && effectiveScope === 'project') {
      sendError(res, 400, 'invalid_scope', 'workflow contains project-scoped resources and must be generated as project scope');
      return;
    }
    workflow.scope = effectiveScope;
    const errors = validateWorkflowForTargets(workflow, registry, [body.tool]);
    if (errors.length) {
      sendJson(res, 400, { errors, error: errors.join('; '), code: 'invalid_workflow' });
      return;
    }
    const artifactWorkflow = { ...workflow, scope: effectiveScope, targetTools: [body.tool] };
    const result = generateWorkflowSkill({
      workflow: artifactWorkflow,
      projectDir: context.projectDir,
      scope: effectiveScope,
      tool: body.tool,
      overwrite: Boolean(body.overwrite),
    });
    sendJson(res, result.status === 'exists' ? 409 : 200, result);
    return;
  }

  sendError(res, 405, 'method_not_allowed', 'method not allowed');
}

function validateWorkflowForTargets(workflow: WorkflowDocument, registry: SkillRegistry, targets = workflow.targetTools): string[] {
  return [
    ...validateWorkflowGraph(workflow),
    ...validateWorkflowResourceScope(workflow, registry),
    ...targets.flatMap((target) => validateWorkflowCompatibility(workflow, registry, target)),
  ];
}

async function readWorkflowRegistry(projectDir: string, workflow: WorkflowDocument): Promise<SkillRegistry> {
  const registry = readVisibleSkillRegistry(projectDir);
  const knownIds = new Set(registry.skills.map((skill) => skill.id));
  const hasMissingRefs = workflow.nodes.some((node) => !knownIds.has(node.skillRef));
  if (!hasMissingRefs) return registry;

  const discovered = await discoverKnownSkills(projectDir);
  const merged = mergeRegistries(registry, { skills: discovered });
  writeVisibleSkillRegistry(projectDir, merged);
  return readVisibleSkillRegistry(projectDir);
}

async function discoverKnownSkills(projectDir: string): Promise<ImportedSkill[]> {
  const roots = getKnownSkillRoots({ projectDir });
  return dedupeSkills((await Promise.all(roots.map(discoverSkillsInRoot))).flat().map(normalizeSkill));
}

function mergeRegistries(...registries: SkillRegistry[]): SkillRegistry {
  const byId = new Map<string, ImportedSkill>();
  for (const registry of registries) {
    for (const skill of registry.skills) byId.set(skill.id, skill);
  }
  return { skills: [...byId.values()].sort((a, b) => a.name.localeCompare(b.name)) };
}

function dedupeSkills(skills: ImportedSkill[]): ImportedSkill[] {
  const byKey = new Map<string, ImportedSkill>();
  for (const skill of skills) {
    const key = `${skill.tool}:${skill.scope}:${skill.kind || 'skill'}:${skill.name}`;
    byKey.set(key, skill);
  }
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name));
}
