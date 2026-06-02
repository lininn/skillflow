import fs from 'node:fs';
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

export function discoverSkillsInRoot(root: SkillRoot): DiscoveredSkill[] {
  if (!fs.existsSync(root.path)) return [];

  if (root.kind === 'command') {
    return findCommandFiles(root.path)
      .map((sourcePath) => ({ sourcePath, tool: root.tool, scope: root.scope, kind: 'command', rootPath: root.path }));
  }

  return findSkillDirs(root.path)
    .map((sourcePath) => ({ sourcePath, tool: root.tool, scope: root.scope, kind: 'skill', rootPath: root.path }));
}

export function discoverManualPath(sourcePath: string): DiscoveredSkill[] {
  if (!fs.existsSync(sourcePath)) return [];
  const stat = fs.statSync(sourcePath);
  if (!stat.isDirectory()) return [];

  if (fs.existsSync(path.join(sourcePath, 'SKILL.md'))) {
    return [{ sourcePath, tool: 'manual', scope: 'project', kind: 'skill' }];
  }

  return findSkillDirs(sourcePath)
    .map((candidate) => ({ sourcePath: candidate, tool: 'manual', scope: 'project', kind: 'skill' }));
}

function findSkillDirs(root: string): string[] {
  const found: string[] = [];
  const queue = [root];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || !fs.existsSync(current)) continue;

    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const child = path.join(current, entry.name);
      if (fs.existsSync(path.join(child, 'SKILL.md'))) {
        found.push(child);
      } else {
        queue.push(child);
      }
    }
  }

  return found.sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
}

function findCommandFiles(root: string): string[] {
  const found: string[] = [];
  const queue = [root];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || !fs.existsSync(current)) continue;

    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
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
