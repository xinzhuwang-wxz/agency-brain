// gdpr-pack reference: routes + worker for export and erasure.

import { Hono } from 'hono';
import type { Consent, ErasureRequest, ExportRequest } from '../generated/gdpr-types';
import { listExporters, listErasers } from './registry';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const EXPORT_TTL_DAYS = 7;

export interface GdprRepo {
  recentExportRequest(userId: string, sinceMs: number): Promise<ExportRequest | null>;
  insertExportRequest(userId: string): Promise<ExportRequest>;
  findExportRequest(id: string, userId: string): Promise<ExportRequest | null>;
  markExportReady(id: string, fileId: string, expiresAt: Date): Promise<void>;

  insertErasureRequest(userId: string, scheduledFor: Date): Promise<ErasureRequest>;
  cancelPendingErasure(userId: string): Promise<void>;
  dueErasures(now: Date): Promise<{ id: string; userId: string }[]>;
  markErasureCompleted(id: string): Promise<void>;

  getConsent(userId: string): Promise<Consent>;
  upsertConsent(userId: string, patch: { analytics?: boolean; marketing?: boolean }): Promise<Consent>;
}

export interface FilesBridge {
  /** Upload an in-memory JSON blob; returns a file id usable in /files/{id}. */
  storeJson(args: { userId: string; filename: string; body: string }): Promise<{ id: string }>;
}

export interface NotificationsBridge {
  enqueueExportReady(args: { userId: string; recipient: string; downloadLink: string }): Promise<void>;
}

export function gdprRoutes(deps: {
  repo: GdprRepo;
  files: FilesBridge;
  notifications?: NotificationsBridge;
  appUrl: string;
  graceDays: number;
}) {
  const app = new Hono<{ Variables: { user: { id: string; email: string } } }>();

  app.post('/gdpr/exports', async (c) => {
    const user = c.get('user');
    const recent = await deps.repo.recentExportRequest(user.id, ONE_DAY_MS);
    if (recent) return c.json({ error: 'rate_limited', existingId: recent.id }, 429);
    const req = await deps.repo.insertExportRequest(user.id);
    // The job is fire-and-forget here; in production, push onto a queue.
    runExport(deps, user.id, user.email, req.id).catch((err) => {
      // log via observability pack's logger in real code
      // eslint-disable-next-line no-console
      console.error('export_job_failed', err);
    });
    return c.json(req, 202);
  });

  app.get('/gdpr/exports/:id', async (c) => {
    const user = c.get('user');
    const req = await deps.repo.findExportRequest(c.req.param('id'), user.id);
    if (!req) return c.json({ error: 'not_found' }, 404);
    return c.json(req);
  });

  app.post('/gdpr/erasure', async (c) => {
    const { confirm } = await c.req.json<{ confirm: string }>();
    if (confirm !== 'DELETE_MY_ACCOUNT') return c.json({ error: 'confirmation_missing' }, 400);
    const user = c.get('user');
    const scheduledFor = new Date(Date.now() + deps.graceDays * ONE_DAY_MS);
    const req = await deps.repo.insertErasureRequest(user.id, scheduledFor);
    return c.json(req, 202);
  });

  app.get('/privacy/consent', async (c) => c.json(await deps.repo.getConsent(c.get('user').id)));

  app.put('/privacy/consent', async (c) => {
    const patch = await c.req.json<{ analytics?: boolean; marketing?: boolean }>();
    return c.json(await deps.repo.upsertConsent(c.get('user').id, patch));
  });

  return app;
}

async function runExport(
  deps: { repo: GdprRepo; files: FilesBridge; notifications?: NotificationsBridge; appUrl: string },
  userId: string,
  userEmail: string,
  requestId: string,
) {
  const bundle: Record<string, unknown> = { exportedAt: new Date().toISOString() };
  for (const exporter of listExporters()) {
    bundle[exporter.name] = await exporter.export(userId);
  }
  const { id: fileId } = await deps.files.storeJson({
    userId,
    filename: `export-${userId}.json`,
    body: JSON.stringify(bundle, null, 2),
  });
  const expiresAt = new Date(Date.now() + EXPORT_TTL_DAYS * ONE_DAY_MS);
  await deps.repo.markExportReady(requestId, fileId, expiresAt);
  await deps.notifications?.enqueueExportReady({
    userId,
    recipient: userEmail,
    downloadLink: `${deps.appUrl}/account/exports/${requestId}`,
  });
}

/** Run periodically — drains erasures whose scheduled_for has passed. */
export async function runErasureWorker(deps: {
  repo: GdprRepo;
  tx: { query: (sql: string, params?: unknown[]) => Promise<unknown> };
}): Promise<{ processed: number }> {
  const due = await deps.repo.dueErasures(new Date());
  for (const { id, userId } of due) {
    for (const eraser of listErasers()) {
      await eraser.erase(userId, deps.tx);
    }
    await deps.repo.markErasureCompleted(id);
  }
  return { processed: due.length };
}
