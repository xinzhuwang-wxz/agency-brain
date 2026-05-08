// observability-pack reference: browser error reporter wrapper.
// Same API as the backend reporter so handler code reads the same on both sides.

type ErrorContext = Record<string, unknown>;

interface SentryBrowser {
  init(opts: { dsn: string }): void;
  captureException(err: unknown, hint?: { extra?: ErrorContext }): void;
}

let backend: SentryBrowser | null = null;

export async function initErrorReporter(dsn: string | undefined) {
  if (!dsn) return;
  try {
    const Sentry = (await import('@sentry/browser')) as unknown as SentryBrowser;
    Sentry.init({ dsn });
    backend = Sentry;
  } catch {
    // optional dependency, fall through to console
  }
}

export const errorReporter = {
  capture(err: unknown, ctx?: ErrorContext) {
    if (backend) backend.captureException(err, { extra: ctx });
    else console.error('[errorReporter]', err, ctx);
  },
};

// Wire global handlers once at app boot.
export function installGlobalHandlers() {
  window.addEventListener('error', (e) => errorReporter.capture(e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => errorReporter.capture(e.reason));
}
