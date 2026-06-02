import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_ROOTS = [
  path.resolve(__dirname, '..', 'web'),
  path.resolve(__dirname, '..', '..', 'src', 'web'),
];

export interface StaticResponse {
  status: number;
  headers: Record<string, string>;
  body: string | Buffer;
}

export function readStaticAsset(urlPath: string): StaticResponse | null {
  const relative = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');

  for (const webRoot of WEB_ROOTS) {
    const assetPath = path.resolve(webRoot, relative);
    if (!assetPath.startsWith(webRoot) || !fs.existsSync(assetPath) || !fs.statSync(assetPath).isFile()) {
      continue;
    }

    return {
      status: 200,
      headers: { 'content-type': contentType(assetPath) },
      body: fs.readFileSync(assetPath),
    };
  }

  return null;
}

function contentType(filePath: string): string {
  if (filePath.endsWith('.html')) return 'text/html; charset=utf-8';
  if (filePath.endsWith('.css')) return 'text/css; charset=utf-8';
  if (filePath.endsWith('.js')) return 'text/javascript; charset=utf-8';
  return 'application/octet-stream';
}
