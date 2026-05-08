// audit-pack reference: query routes. Authorization is the consumer's responsibility —
// wrap with admin-pack's superAdminOnly middleware (or your own).

import { Hono } from 'hono';
import type { AuditEntry } from '../generated/audit-types';

export interface AuditRepo {
  list(filter: {
    cursor?: string;
    limit: number;
    actorUserId?: string;
    action?: string;
    targetType?: string;
    targetId?: string;
  }): Promise<{ items: AuditEntry[]; nextCursor: string | null }>;

  getById(id: string): Promise<AuditEntry | null>;
}

export function auditRoutes(deps: { repo: AuditRepo }) {
  const app = new Hono();

  app.get('/audit/log', async (c) => {
    const limit = Math.min(100, Math.max(1, Number(c.req.query('limit') ?? 50)));
    return c.json(
      await deps.repo.list({
        cursor: c.req.query('cursor') ?? undefined,
        limit,
        actorUserId: c.req.query('actorUserId') ?? undefined,
        action: c.req.query('action') ?? undefined,
        targetType: c.req.query('targetType') ?? undefined,
        targetId: c.req.query('targetId') ?? undefined,
      }),
    );
  });

  app.get('/audit/log/:id', async (c) => {
    const e = await deps.repo.getById(c.req.param('id'));
    return e ? c.json(e) : c.json({ error: 'not_found' }, 404);
  });

  return app;
}
