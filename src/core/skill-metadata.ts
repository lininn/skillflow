import fs from 'node:fs';
import path from 'node:path';
import { readJsonFile } from './json.js';
import { parseFrontmatter } from './frontmatter.js';
import { detectOpenFlowStyleAlias } from './alias-detection.js';
import type { ImportedSkill, Scope, SkillSubcommand, ToolName } from './types.js';

export interface NormalizeSkillOptions {
  sourcePath: string;
  tool: ToolName | 'manual';
  scope: Scope;
  kind?: 'skill' | 'command';
  rootPath?: string;
}

export function normalizeSkill(options: NormalizeSkillOptions): ImportedSkill {
  if (options.kind === 'command') return normalizeCommand(options);

  const metadataPath = path.join(options.sourcePath, 'skillflow.json');
  if (fs.existsSync(metadataPath)) {
    return { kind: 'skill', ...readJsonFile<ImportedSkill>(metadataPath, makeFallbackSkill(options)) };
  }

  const skillPath = path.join(options.sourcePath, 'SKILL.md');
  const content = fs.existsSync(skillPath) ? fs.readFileSync(skillPath, 'utf8') : '';
  const frontmatter = parseFrontmatter(content);
  const dirName = path.basename(options.sourcePath);
  const name = frontmatter.data.name || dirName;
  const alias = name;
  const aliasDetection = detectOpenFlowStyleAlias(options.sourcePath, content);
  const subcommands = aliasDetection
    ? [{ name: aliasDetection.subcommand, displayName: toDisplayName(aliasDetection.subcommand), prompt: '' }]
    : inferSubcommands(options.sourcePath);

  return {
    id: makeSkillId(options.tool, options.scope, name),
    kind: 'skill',
    name,
    displayName: name,
    alias,
    tool: options.tool,
    scope: options.scope,
    sourcePath: options.sourcePath,
    mainSkill: aliasDetection?.aliasOf ?? name,
    subcommands,
    aliasOf: aliasDetection?.aliasOf ?? null,
    aliasCommand: aliasDetection?.aliasCommand,
    aliasOnly: aliasDetection?.aliasOnly ?? false,
    promptOverrides: {},
  };
}

function normalizeCommand(options: NormalizeSkillOptions): ImportedSkill {
  const content = fs.existsSync(options.sourcePath) ? fs.readFileSync(options.sourcePath, 'utf8') : '';
  const frontmatter = parseFrontmatter(content);
  const commandName = commandNameFromPath(options.sourcePath, options.rootPath);
  const name = commandName;

  return {
    id: makeSkillId(options.tool, options.scope, `command-${commandName}`),
    kind: 'command',
    name,
    displayName: frontmatter.data.name || commandName,
    alias: commandName,
    tool: options.tool,
    scope: options.scope,
    sourcePath: options.sourcePath,
    commandName,
    mainSkill: commandName,
    subcommands: [],
    aliasOf: null,
    aliasOnly: false,
    promptOverrides: {},
  };
}

export function inferSubcommands(skillDir: string): SkillSubcommand[] {
  if (!fs.existsSync(skillDir)) return [];

  return fs.readdirSync(skillDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((filename) => filename.endsWith('.md') && filename !== 'SKILL.md')
    .map((filename) => path.basename(filename, '.md'))
    .sort()
    .map((name) => ({ name, displayName: toDisplayName(name), prompt: '' }));
}

function makeFallbackSkill(options: NormalizeSkillOptions): ImportedSkill {
  const name = path.basename(options.sourcePath);
  return {
    id: makeSkillId(options.tool, options.scope, name),
    kind: 'skill',
    name,
    displayName: name,
    alias: name,
    tool: options.tool,
    scope: options.scope,
    sourcePath: options.sourcePath,
    mainSkill: name,
    subcommands: [],
    aliasOf: null,
    aliasOnly: false,
    promptOverrides: {},
  };
}

function commandNameFromPath(sourcePath: string, rootPath?: string): string {
  const relative = rootPath ? path.relative(rootPath, sourcePath) : path.basename(sourcePath);
  return relative
    .replace(/\\/g, '/')
    .replace(/\.md$/, '')
    .split('/')
    .filter(Boolean)
    .join('/');
}

function makeSkillId(tool: ToolName | 'manual', scope: Scope, name: string): string {
  return `${tool}-${scope}-${name}`.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase();
}

function toDisplayName(name: string): string {
  return name
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() ?? ''}${part.slice(1)}`)
    .join(' ');
}
