import path from 'node:path';
import { normalizeImportedSkillToCapability } from './capability-resources.js';
import { readJsonFile, writeJsonFile } from './json.js';
import { readSkillRegistry } from './storage.js';
import type { CapabilityRegistry } from './types.js';

export function capabilityRegistryPath(root: string): string {
  return path.join(root, 'capabilities', 'index.json');
}

export function readCapabilityRegistry(root: string): CapabilityRegistry {
  return readJsonFile<CapabilityRegistry>(capabilityRegistryPath(root), { schemaVersion: 2, resources: [] });
}

export function writeCapabilityRegistry(root: string, registry: CapabilityRegistry): void {
  writeJsonFile(capabilityRegistryPath(root), registry);
}

export function migrateSkillRegistryToCapabilities(root: string): CapabilityRegistry {
  const registry = {
    schemaVersion: 2 as const,
    resources: readSkillRegistry(root).skills.map(normalizeImportedSkillToCapability).sort((a, b) => a.id.localeCompare(b.id)),
  };
  writeCapabilityRegistry(root, registry);
  return registry;
}
