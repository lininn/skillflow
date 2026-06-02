export const SKILLFLOW_DIR = '.skillflow';

export const SUPPORTED_TOOLS = ['claude', 'codex', 'cursor'] as const;

export const TOOL_SKILL_DIRS = {
  claude: '.claude/skills',
  codex: '.codex/skills',
  cursor: '.cursor/skills',
} as const;

export const CLAUDE_COMMANDS_DIR = '.claude/commands';

export const EDGE_MODES = ['auto', 'ask', 'manual'] as const;
