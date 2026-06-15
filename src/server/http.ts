import type { IncomingMessage, ServerResponse } from 'node:http';

export const DEFAULT_JSON_BODY_LIMIT = 1024 * 1024;

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function readJsonBody(req: IncomingMessage, options: { limit?: number } = {}): Promise<unknown> {
  const limit = options.limit ?? DEFAULT_JSON_BODY_LIMIT;
  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.byteLength;
    if (total > limit) {
      throw new HttpError(413, 'body_too_large', `Request body too large. Maximum size is ${limit} bytes.`);
    }
    chunks.push(buffer);
  }

  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};

  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'invalid_json', 'Invalid JSON request body.');
  }
}

export function sendJson(res: ServerResponse, status: number, value: unknown): void {
  const body = JSON.stringify(value);
  res.writeHead(status, jsonHeaders(body));
  res.end(body);
}

export function sendError(
  res: ServerResponse,
  status: number,
  code: string,
  message: string,
  details?: unknown,
): void {
  sendJson(res, status, {
    error: message,
    code,
    ...(details === undefined ? {} : { details }),
  });
}

export function sendHttpError(res: ServerResponse, error: HttpError): void {
  sendError(res, error.status, error.code, error.message, error.details);
}

export function jsonHeaders(body: string): Record<string, string | number> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
    'access-control-allow-headers': 'content-type',
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
  };
}

export function isHttpError(error: unknown): error is HttpError {
  return error instanceof HttpError;
}
