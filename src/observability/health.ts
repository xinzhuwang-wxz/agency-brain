// observability-pack reference: /healthz (liveness) + /readyz (readiness).

import { Hono } from 'hono';

export type ReadinessCheck = {
  name: string;
  run: () => Promise<void>;
};

export const healthRoutes = (checks: ReadinessCheck[] = []) => {
  const app = new Hono();

  app.get('/healthz', (c) => c.json({ status: 'ok' }));

  app.get('/readyz', async (c) => {
    const results = await Promise.all(
      checks.map(async ({ name, run }) => {
        const start = Date.now();
        try {
          await run();
          return { name, ok: true, latencyMs: Date.now() - start, error: null };
        } catch (err) {
          return {
            name,
            ok: false,
            latencyMs: Date.now() - start,
            error: err instanceof Error ? err.message : String(err),
          };
        }
      }),
    );
    const ok = results.every((r) => r.ok);
    return c.json({ status: ok ? 'ok' : 'degraded', checks: results }, ok ? 200 : 503);
  });

  return app;
};
