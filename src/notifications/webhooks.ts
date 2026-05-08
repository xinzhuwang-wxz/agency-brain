// notifications-pack reference: HMAC-verified delivery webhook receiver.

import { Hono } from 'hono';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { DeliveryEventBatch } from '../generated/notifications-types';
import type { Tx } from './outbox';

export function notificationsWebhookRoutes(deps: { tx: Tx; secret: string }) {
  const app = new Hono();

  app.post('/webhooks/email/delivery', async (c) => {
    const raw = await c.req.text();
    const sig = c.req.header('x-signature') ?? '';
    if (!verify(raw, sig, deps.secret)) return c.body(null, 401);

    const batch = JSON.parse(raw) as DeliveryEventBatch;
    for (const ev of batch.events) {
      const next = mapStatus(ev.status);
      await deps.tx.query(
        `UPDATE email_outbox
            SET status = $2,
                delivered_at = CASE WHEN $2 = 'delivered' THEN $3::timestamptz ELSE delivered_at END,
                last_error = $4
          WHERE provider_message_id = $1`,
        [ev.providerMessageId, next, ev.occurredAt, ev.reason ?? null],
      );
    }
    return c.body(null, 204);
  });

  return app;
}

function mapStatus(s: string): string {
  switch (s) {
    case 'delivered':  return 'delivered';
    case 'bounced':    return 'bounced';
    case 'complained': return 'complained';
    case 'deferred':   return 'pending';
    default:           return 'sent';
  }
}

function verify(rawBody: string, signatureHex: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  if (expected.length !== signatureHex.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHex));
}
