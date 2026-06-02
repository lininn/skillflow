import { Command } from 'commander';
import { createRequire } from 'node:module';
import { startUi } from './ui.js';

const require = createRequire(import.meta.url);
const pkg = require('../../package.json') as { version: string };

export function createProgram(): Command {
  const program = new Command();

  program
    .name('skillflow')
    .description('Skillflow local workflow builder')
    .version(pkg.version)
    .option('--web', 'Start the Skillflow local web UI')
    .option('--host <host>', 'Host for the local UI server', '127.0.0.1')
    .option('--port <port>', 'Port for the local UI server', '0')
    .option('--project <path>', 'Project directory for project-scoped state', process.cwd())
    .action(async (options: StartUiOptions) => {
      await startUi(options);
    });

  program
    .command('ui')
    .description('Start the Skillflow local web UI')
    .option('--host <host>', 'Host for the local UI server', '127.0.0.1')
    .option('--port <port>', 'Port for the local UI server', '0')
    .option('--project <path>', 'Project directory for project-scoped state', process.cwd())
    .action(async (options: StartUiOptions) => {
      await startUi(options);
    });

  return program;
}

export function run(argv = process.argv): void {
  const program = createProgram();
  program.parse(argv);
}

interface StartUiOptions {
  host?: string;
  port?: string;
  project?: string;
}
