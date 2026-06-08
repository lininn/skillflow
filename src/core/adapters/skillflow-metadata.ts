import fsp from 'node:fs/promises';
import path from 'node:path';
import type { CapabilityAdapter, DiscoveryContext } from '../capability-adapter.js';
import { SKILLFLOW_DIR } from '../constants.js';
import type { CapabilityRegistry, CapabilityResource } from '../types.js';

export const skillflowMetadataAdapter: CapabilityAdapter = {
  id: 'skillflow-metadata',
  async discover(context: DiscoveryContext): Promise<CapabilityResource[]> {
    const roots = [path.join(context.projectDir, SKILLFLOW_DIR, 'imported-skills')];
    if (context.includeUserHomeSources) roots.push(path.join(context.homeDir, SKILLFLOW_DIR, 'imported-skills'));

    const discovered = await Promise.all(roots.map(readMetadataRoot));
    return discovered.flat();
  },
};

async function readMetadataRoot(root: string): Promise<CapabilityResource[]> {
  const entries = await safeReadDir(root);
  const resources = await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => readMetadataFile(path.join(root, entry.name, 'skillflow.json'))),
  );
  return resources.flat();
}

async function readMetadataFile(filePath: string): Promise<CapabilityResource[]> {
  try {
    const content = await fsp.readFile(filePath, 'utf8');
    const parsed = JSON.parse(content) as Partial<CapabilityRegistry>;
    return Array.isArray(parsed.resources) ? parsed.resources : [];
  } catch (error) {
    if (isMissingFile(error)) return [];
    throw error;
  }
}

async function safeReadDir(dir: string): Promise<import('node:fs').Dirent[]> {
  try {
    return await fsp.readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (isMissingFile(error)) return [];
    throw error;
  }
}

function isMissingFile(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT');
}
