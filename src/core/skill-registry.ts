import path from 'node:path';
import { writeJsonFile } from './json.js';
import { readSkillRegistry, writeSkillRegistry } from './storage.js';
import type { ImportedSkill, SkillRegistry } from './types.js';

export function upsertSkill(root: string, skill: ImportedSkill): SkillRegistry {
  const registry = readSkillRegistry(root);
  const existingIndex = registry.skills.findIndex((candidate) => candidate.id === skill.id);
  if (existingIndex >= 0) {
    registry.skills[existingIndex] = skill;
  } else {
    registry.skills.push(skill);
  }
  writeSkillRegistry(root, registry);
  return registry;
}

export function writeSourceSkillflowMetadata(skill: ImportedSkill): void {
  writeJsonFile(path.join(skill.sourcePath, 'skillflow.json'), skill);
}
