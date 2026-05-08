// observability-pack reference: Prometheus client + /metrics route.
// Uses prom-client. Replace transport if desired; keep the registry singleton.

import { Hono } from 'hono';
import client, { Counter, Histogram, Registry } from 'prom-client';

export const registry: Registry = new client.Registry();
client.collectDefaultMetrics({ register: registry });

export const httpRequests = new Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests by route + method + status',
  labelNames: ['method', 'route', 'status'] as const,
  registers: [registry],
});

export const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status'] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [registry],
});

// /metrics route — register on a private app, not the public one if at all possible.
export const metricsRoutes = () => {
  const app = new Hono();
  app.get('/metrics', async (c) => {
    const body = await registry.metrics();
    return c.body(body, 200, { 'content-type': registry.contentType });
  });
  return app;
};
