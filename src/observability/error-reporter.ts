// observability-pack reference: Sentry-compatible error reporter with stderr fallback.

import { log } from './logger';

type Capture = (err: unknown, ctx?: Record<string, unknown>) => void;

interface SentryLike {
  captureException(err: unknown, hint?: { extra?: Record<string, unknown> }): void;
}

let backend: SentryLike | null = null;

const dsn = process.env.SENTRY_DSN;
if (dsn) {
  // Lazy require so the dependency is optional in dev.
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Sentry = require('@sentry/node') as typeof import('@sentry/node');
    Sentry.init({
      dsn,
      tracesSampleRate: 0,
      // The logger redactor handles PII; do NOT add Sentry's defaultIntegrations that send request bodies.
    });
    backend = Sentry as unknown as SentryLike;
  } catch {
    log.warn('sentry_dsn_set_but_module_missing — install @sentry/node or unset SENTRY_DSN');
  }
}

export const errorReporter: { capture: Capture } = {
  capture(err, ctx) {
    if (backend) backend.captureException(err, { extra: ctx ?? {} });
    else log.error('error_reported', { err: serialize(err), ctx });
  },
};

function serialize(err: unknown) {
  if (err instanceof Error) return { name: err.name, message: err.message, stack: err.stack };
  return { value: String(err) };
}
