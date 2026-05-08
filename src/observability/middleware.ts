// observability-pack reference: Hono middleware that wires request_id, logging, metrics, and error capture.

import type { MiddlewareHandler } from 'hono';
import { log, newRequestId, withRequestContext } from './logger';
import { httpRequests, httpRequestDuration } from './metrics';
import { errorReporter } from './error-reporter';

export const observability: MiddlewareHandler = async (c, next) => {
  const requestId = newRequestId(c.req.header('x-request-id'));
  c.header('x-request-id', requestId);
  c.set('requestId', requestId);

  const route = c.req.routePath ?? c.req.path; // route template, NOT raw path with IDs
  const method = c.req.method;
  const start = process.hrtime.bigint();

  await withRequestContext({ requestId }, async () => {
    try {
      await next();
    } catch (err) {
      errorReporter.capture(err, { route, method, requestId });
      log.error('unhandled_error', { route, method, err: serializeError(err) });
      c.status(500);
      c.json({ error: 'internal' });
      return;
    } finally {
      const seconds = Number(process.hrtime.bigint() - start) / 1e9;
      const status = c.res.status.toString();
      httpRequests.inc({ method, route, status });
      httpRequestDuration.observe({ method, route, status }, seconds);
      log.info('http_request', { route, method, status, duration_s: seconds });
    }
  });
};

function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return { name: err.name, message: err.message, stack: err.stack };
  }
  return { value: String(err) };
}
