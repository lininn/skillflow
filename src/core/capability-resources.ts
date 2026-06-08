import type { CapabilityResource, ImportedSkill, SkillSubcommand } from './types.js';

export function normalizeImportedSkillToCapability(skill: ImportedSkill): CapabilityResource {
  const isCommand = skill.kind === 'command';
  return {
    id: `legacy.${skill.id}`,
    kind: isCommand ? 'assistant-slash-command' : 'skill',
    displayName: skill.displayName,
    description: `Legacy ${isCommand ? 'command' : 'skill'} resource imported from Skillflow registry.`,
    source: {
      type: 'project-file',
      adapter: 'legacy-skill-registry',
      path: skill.sourcePath,
      precedence: 50,
    },
    entrypoints: isCommand ? [commandEntrypoint(skill)] : skillEntrypoints(skill),
    artifacts: { consumes: [], produces: [{ id: 'result', type: 'opaque', required: false }] },
    policy: {
      automation: 'ask',
      sideEffect: 'filesystem-write',
      approvalRequired: true,
      requiresHumanInput: true,
      requiresHosts: [{ host: legacyHost(skill.tool), surface: isCommand ? 'slash-command' : 'skill' }],
      requiresTools: [],
    },
    confidence: 'source',
  };
}

function commandEntrypoint(skill: ImportedSkill): CapabilityResource['entrypoints'][number] {
  return { id: 'default', kind: 'assistant-command', commandName: `/${skill.commandName ?? skill.name}` };
}

function skillEntrypoints(skill: ImportedSkill): CapabilityResource['entrypoints'] {
  if (skill.subcommands.length === 0) return [{ id: 'default', kind: 'skill', skillName: skill.mainSkill }];
  return skill.subcommands.map((subcommand) => skillSubcommandEntrypoint(skill, subcommand));
}

function skillSubcommandEntrypoint(skill: ImportedSkill, subcommand: SkillSubcommand): CapabilityResource['entrypoints'][number] {
  return {
    id: subcommand.name,
    kind: 'skill',
    skillName: skill.mainSkill,
    subcommand: subcommand.name,
    prompt: skill.promptOverrides[subcommand.name] || subcommand.prompt || undefined,
  };
}

function legacyHost(tool: ImportedSkill['tool']): CapabilityResource['policy']['requiresHosts'][number]['host'] {
  if (tool === 'claude') return 'claude-code';
  if (tool === 'codex') return 'codex';
  if (tool === 'cursor') return 'cursor';
  return 'manual';
}
