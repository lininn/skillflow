import { startServer } from '../server/index.js';

export interface StartUiOptions {
  host?: string;
  port?: string;
  project?: string;
}

export async function startUi(options: StartUiOptions = {}): Promise<void> {
  const host = options.host ?? '127.0.0.1';
  const port = Number(options.port ?? '0');
  const projectDir = options.project ?? process.cwd();
  const server = await startServer({ host, port, projectDir });
  console.log(`Skillflow UI: ${server.url}`);
}
