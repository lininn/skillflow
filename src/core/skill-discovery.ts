import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { CLAUDE_COMMANDS_DIR, SUPPORTED_TOOLS, TOOL_SKILL_DIRS } from './constants.js';
import type { ResourceKind, Scope, ToolName } from './types.js';

export interface SkillRoot {
  tool: ToolName;
  scope: Scope;
  path: string;
  kind: ResourceKind;
}

export interface DiscoveredSkill {
  sourcePath: string;
  tool: ToolName | 'manual';
  scope: Scope;
  kind: ResourceKind;
  rootPath?: string;
}

export interface KnownSkillRootOptions {
  homeDir?: string;
  projectDir: string;
}

export function getKnownSkillRoots(options: KnownSkillRootOptions): SkillRoot[] {
  const homeDir = options.homeDir ?? os.homedir();
  const roots: SkillRoot[] = [];

  for (const tool of SUPPORTED_TOOLS) {
    roots.push({ tool, scope: 'global', path: path.join(homeDir, TOOL_SKILL_DIRS[tool]), kind: 'skill' });
  }
  roots.push({ tool: 'codex', scope: 'global', path: path.join(homeDir, '.codex', 'superpowers', 'skills'), kind: 'skill' });
  roots.push({ tool: 'claude', scope: 'global', path: path.join(homeDir, CLAUDE_COMMANDS_DIR), kind: 'command' });
  roots.push(...getClaudePluginSkillRoots(homeDir));
  for (const tool of SUPPORTED_TOOLS) {
    roots.push({ tool, scope: 'project', path: path.join(options.projectDir, TOOL_SKILL_DIRS[tool]), kind: 'skill' });
  }
  roots.push({ tool: 'codex', scope: 'project', path: path.join(options.projectDir, '.codex', 'superpowers', 'skills'), kind: 'skill' });
  roots.push({ tool: 'claude', scope: 'project', path: path.join(options.projectDir, CLAUDE_COMMANDS_DIR), kind: 'command' });

  return roots;
}

function getClaudePluginSkillRoots(homeDir: string): SkillRoot[] {
  const cacheRoot = path.join(homeDir, '.claude', 'plugins', 'cache');
  if (!fs.existsSync(cacheRoot)) return [];

  const roots: SkillRoot[] = [];
  for (const marketplace of fs.readdirSync(cacheRoot, { withFileTypes: true })) {
    if (!marketplace.isDirectory()) continue;
    const marketplaceDir = path.join(cacheRoot, marketplace.name);

    for (const plugin of fs.readdirSync(marketplaceDir, { withFileTypes: true })) {
      if (!plugin.isDirectory()) continue;
      const pluginDir = path.join(marketplaceDir, plugin.name);
      const versionDirs = fs.readdirSync(pluginDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort(compareVersionLike);
      const latestVersion = versionDirs.at(-1);
      if (!latestVersion) continue;

      const skillsPath = path.join(pluginDir, latestVersion, 'skills');
      if (fs.existsSync(skillsPath)) {
        roots.push({ tool: 'claude', scope: 'global', path: skillsPath, kind: 'skill' });
      }
    }
  }

  return roots;
}

function compareVersionLike(a: string, b: string): number {
  const aParts = a.split('.').map((part) => Number(part));
  const bParts = b.split('.').map((part) => Number(part));
  for (let i = 0; i < Math.max(aParts.length, bParts.length); i += 1) {
    const aPart = Number.isFinite(aParts[i]) ? aParts[i] : 0;
    const bPart = Number.isFinite(bParts[i]) ? bParts[i] : 0;
    if (aPart !== bPart) return aPart - bPart;
  }
  return a.localeCompare(b);
}

export async function discoverSkillsInRoot(root: SkillRoot): Promise<DiscoveredSkill[]> {
  if (!(await pathExists(root.path))) return [];

  if (root.kind === 'command') {
    return (await findCommandFiles(root.path))
      .map((sourcePath) => ({ sourcePath, tool: root.tool, scope: root.scope, kind: 'command', rootPath: root.path }));
  }

  return (await findSkillDirs(root.path))
    .map((sourcePath) => ({ sourcePath, tool: root.tool, scope: root.scope, kind: 'skill', rootPath: root.path }));
}

export async function discoverManualPath(sourcePath: string): Promise<DiscoveredSkill[]> {
  if (!(await pathExists(sourcePath))) return [];
  const stat = await fsp.stat(sourcePath);
  if (!stat.isDirectory()) return [];

  if (await pathExists(path.join(sourcePath, 'SKILL.md'))) {
    return [{ sourcePath, tool: 'manual', scope: 'project', kind: 'skill' }];
  }

  return (await findSkillDirs(sourcePath))
    .map((candidate) => ({ sourcePath: candidate, tool: 'manual', scope: 'project', kind: 'skill' }));
}

async function findSkillDirs(root: string): Promise<string[]> {
  const found: string[] = [];
  const queue = [root];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || !(await pathExists(current))) continue;

    for (const entry of await fsp.readdir(current, { withFileTypes: true })) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      const child = path.join(current, entry.name);
      if (await pathExists(path.join(child, 'SKILL.md'))) {
        found.push(child);
      } else {
        queue.push(child);
      }
    }
  }

  return found.sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
}

async function findCommandFiles(root: string): Promise<string[]> {
  const found: string[] = [];
  const queue = [root];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || !(await pathExists(current))) continue;

    for (const entry of await fsp.readdir(current, { withFileTypes: true })) {
      const child = path.join(current, entry.name);
      if (entry.isDirectory()) {
        queue.push(child);
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        found.push(child);
      }
    }
  }

  return found.sort((a, b) => a.localeCompare(b));
}

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await fsp.access(filePath);
    return true;
  } catch {
    return false;
  }
}
