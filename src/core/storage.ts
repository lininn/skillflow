import os from 'node:os';
import path from 'node:path';
import { SKILLFLOW_DIR } from './constants.js';
import { readJsonFile, writeJsonFile } from './json.js';
import type { ImportedSkill, Scope, SkillRegistry, WorkflowDocument } from './types.js';

export interface StorageRootOptions {
  scope: Scope;
  projectDir: string;
}

export function resolveStorageRoot(options: StorageRootOptions): string {
  if (options.scope === 'global') return path.join(os.homedir(), SKILLFLOW_DIR);
  return path.join(options.projectDir, SKILLFLOW_DIR);
}

export function registryPath(root: string): string {
  return path.join(root, 'skills', 'index.json');
}

export function workflowPath(root: string, workflowName: string): string {
  return path.join(root, 'workflows', workflowName, 'workflow.json');
}

export function readSkillRegistry(root: string): SkillRegistry {
  return readJsonFile<SkillRegistry>(registryPath(root), { skills: [] });
}

export function writeSkillRegistry(root: string, registry: SkillRegistry): void {
  writeJsonFile(registryPath(root), registry);
}

export function readVisibleSkillRegistry(projectDir: string): SkillRegistry {
  return mergeSkillRegistries(
    readSkillRegistry(resolveStorageRoot({ scope: 'global', projectDir })),
    readSkillRegistry(resolveStorageRoot({ scope: 'project', projectDir })),
  );
}

export function writeVisibleSkillRegistry(projectDir: string, registry: SkillRegistry): void {
  writeSkillRegistry(resolveStorageRoot({ scope: 'global', projectDir }), {
    skills: registry.skills.filter((skill) => skill.scope === 'global'),
  });
  writeSkillRegistry(resolveStorageRoot({ scope: 'project', projectDir }), {
    skills: registry.skills.filter((skill) => skill.scope === 'project'),
  });
}

export function mergeSkillRegistries(globalRegistry: SkillRegistry, projectRegistry: SkillRegistry): SkillRegistry {
  const byId = new Map<string, ImportedSkill>();
  for (const skill of globalRegistry.skills) byId.set(skill.id, skill);
  for (const skill of projectRegistry.skills) byId.set(skill.id, skill);
  return { skills: [...byId.values()].sort((a, b) => a.name.localeCompare(b.name)) };
}

export function readWorkflow(root: string, workflowName: string): WorkflowDocument | null {
  return readJsonFile<WorkflowDocument | null>(workflowPath(root, workflowName), null);
}

export function writeWorkflow(root: string, workflow: WorkflowDocument): void {
  writeJsonFile(workflowPath(root, workflow.name), workflow);
}
