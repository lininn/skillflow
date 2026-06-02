import http, { type Server } from 'node:http';
import { handleApi } from './routes.js';
import { readStaticAsset } from './static.js';

export interface StartServerOptions {
  host: string;
  port: number;
  projectDir: string;
}

export interface RunningServer {
  url: string;
  server: Server;
  close: () => Promise<void>;
}

export async function startServer(options: StartServerOptions): Promise<RunningServer> {
  const server = http.createServer(async (req, res) => {
    const handled = await handleApi(req, res, { projectDir: options.projectDir });
    if (handled) return;

    const asset = readStaticAsset(req.url ?? '/');
    if (asset) {
      res.writeHead(asset.status, asset.headers);
      res.end(asset.body);
      return;
    }

    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  });

  await new Promise<void>((resolve) => {
    server.listen(options.port, options.host, resolve);
  });

  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Unable to resolve server address');
  const url = `http://${options.host}:${address.port}`;

  return {
    url,
    server,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    }),
  };
}
