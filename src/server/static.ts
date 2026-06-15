import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_ROOTS = [
  path.resolve(__dirname, '..', '..', 'src', 'web'),
  path.resolve(__dirname, '..', 'web'),
];

const assetCache = new Map<string, { status: number; headers: Record<string, string>; body: Buffer }>();
let cacheHits = 0;
let cacheMisses = 0;

export interface StaticResponse {
  status: number;
  headers: Record<string, string>;
  body: string | Buffer;
}

export function readStaticAsset(urlPath: string): StaticResponse | null {
  const cached = assetCache.get(urlPath);
  if (cached) {
    cacheHits += 1;
    return cached;
  }

  const relative = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');

  for (const webRoot of WEB_ROOTS) {
    const assetPath = path.resolve(webRoot, relative);
    if (!assetPath.startsWith(webRoot) || !fs.existsSync(assetPath) || !fs.statSync(assetPath).isFile()) {
      continue;
    }

    const body = fs.readFileSync(assetPath);
    const entry = {
      status: 200,
      headers: { 'content-type': contentType(assetPath) },
      body,
    };
    assetCache.set(urlPath, entry);
    cacheMisses += 1;
    return entry;
  }

  return null;
}

export function clearStaticAssetCache(): void {
  assetCache.clear();
  cacheHits = 0;
  cacheMisses = 0;
}

export function getStaticAssetCacheStats(): { entries: number; hits: number; misses: number } {
  return {
    entries: assetCache.size,
    hits: cacheHits,
    misses: cacheMisses,
  };
}

function contentType(filePath: string): string {
  if (filePath.endsWith('.html')) return 'text/html; charset=utf-8';
  if (filePath.endsWith('.css')) return 'text/css; charset=utf-8';
  if (filePath.endsWith('.js')) return 'text/javascript; charset=utf-8';
  return 'application/octet-stream';
}
