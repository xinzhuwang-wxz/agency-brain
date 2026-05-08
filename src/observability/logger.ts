// observability-pack reference: structured JSON logger with PII redaction + request_id propagation.
// Replace with pino/winston if desired — keep the redactor list and the AsyncLocalStorage hook.

import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

type Level = 'debug' | 'info' | 'warn' | 'error';
const LEVELS: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

const REDACT_KEYS = new Set([
  'password',
  'password_hash',
  'passwordhash',
  'token',
  'access_token',
  'accesstoken',
  'refresh_token',
  'refreshtoken',
  'secret',
  'authorization',
  'cookie',
  'set-cookie',
  'api_key',
  'apikey',
]);

const ctxStore = new AsyncLocalStorage<{ requestId: string; userId?: string }>();

export function withRequestContext<T>(
  ctx: { requestId: string; userId?: string },
  fn: () => T,
): T {
  return ctxStore.run(ctx, fn);
}

export function getRequestId(): string | undefined {
  return ctxStore.getStore()?.requestId;
}

export function newRequestId(headerValue?: string | null): string {
  if (headerValue && /^[A-Za-z0-9_-]{8,64}$/.test(headerValue)) return headerValue;
  return randomUUID();
}

const SERVICE = process.env.SERVICE_NAME ?? 'app';
const LOG_LEVEL = (process.env.LOG_LEVEL as Level) ?? 'info';
const minLevel = LEVELS[LOG_LEVEL] ?? LEVELS.info;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = REDACT_KEYS.has(k.toLowerCase()) ? '[REDACTED]' : redact(v);
    }
    return out;
  }
  return value;
}

function emit(level: Level, msg: string, fields?: Record<string, unknown>) {
  if (LEVELS[level] < minLevel) return;
  const ctx = ctxStore.getStore();
  const line = {
    ts: new Date().toISOString(),
    level,
    service: SERVICE,
    msg,
    request_id: ctx?.requestId,
    user_id: ctx?.userId,
    ...(fields ? (redact(fields) as Record<string, unknown>) : {}),
  };
  // single-line JSON, write to stdout (errors still go via stdout — pipe to stderr at the runtime level if needed)
  process.stdout.write(JSON.stringify(line) + '\n');
}

export const log = {
  debug: (msg: string, fields?: Record<string, unknown>) => emit('debug', msg, fields),
  info:  (msg: string, fields?: Record<string, unknown>) => emit('info',  msg, fields),
  warn:  (msg: string, fields?: Record<string, unknown>) => emit('warn',  msg, fields),
  error: (msg: string, fields?: Record<string, unknown>) => emit('error', msg, fields),
};
