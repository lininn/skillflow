import path from 'node:path';

export interface AliasDetection {
  aliasOf: string;
  aliasCommand: string;
  subcommand: string;
  aliasOnly: true;
}

const invocationPattern = /[`'"]?\/([a-zA-Z0-9_-]+)\s+([a-zA-Z0-9_-]+)(?:\s+\$ARGUMENTS)?[`'"]?/;

export function detectOpenFlowStyleAlias(skillDir: string, content: string): AliasDetection | null {
  const skillDirName = path.basename(skillDir);
  const invocationMatch = content.match(invocationPattern);
  if (!invocationMatch) return null;

  const [, primary, subcommand] = invocationMatch;
  if (skillDirName === primary) return null;
  if (!skillDirName.startsWith(`${primary}-`)) return null;

  return {
    aliasOf: primary,
    aliasCommand: skillDirName,
    subcommand,
    aliasOnly: true,
  };
}
