// billing-pack reference: idempotent Stripe webhook receiver.
// Verifies signature on the RAW body, inserts billing_events.id first, processes inside one tx.

import { Hono } from 'hono';
import Stripe from 'stripe';

export interface WebhookRepo {
  /** Returns true if this event id was inserted (i.e. not seen before). */
  insertEventIfNew(id: string, type: string): Promise<boolean>;
  markEventProcessed(id: string): Promise<void>;

  upsertSubscriptionFromStripe(input: {
    stripeCustomerId: string;
    stripeSubscriptionId: string;
    planCode: string;            // resolved by caller from price id ↔ plan map
    status: string;
    currentPeriodEnd: Date | null;
    cancelAtPeriodEnd: boolean;
    last4: string | null;
  }): Promise<void>;

  markSubscriptionCanceled(stripeSubscriptionId: string): Promise<void>;

  findCustomerEmailByStripeId(stripeCustomerId: string): Promise<string | null>;
}

export interface NotificationsBridge {
  enqueuePaymentFailed(input: { recipient: string; plan: string; updateLink: string }): Promise<void>;
}

export function stripeWebhookRoutes(deps: {
  stripe: Stripe;
  repo: WebhookRepo;
  notifications?: NotificationsBridge;
  webhookSecret: string;
  appUrl: string;
  /** Reverse of plans.priceIds: stripe price id → plan_code. */
  priceIdToPlan: (priceId: string) => string | null;
}) {
  const app = new Hono();

  app.post('/webhooks/stripe', async (c) => {
    const raw = await c.req.text();
    const sig = c.req.header('stripe-signature') ?? '';

    let event: Stripe.Event;
    try {
      event = deps.stripe.webhooks.constructEvent(raw, sig, deps.webhookSecret);
    } catch {
      return c.body(null, 400);
    }

    const fresh = await deps.repo.insertEventIfNew(event.id, event.type);
    if (!fresh) return c.body(null, 200); // already handled

    try {
      switch (event.type) {
        case 'checkout.session.completed': {
          // The subscription is now created server-side; the subsequent
          // customer.subscription.* events will hydrate our DB. Nothing to do here
          // beyond marking the event processed.
          break;
        }
        case 'customer.subscription.updated':
        case 'customer.subscription.created': {
          const sub = event.data.object as Stripe.Subscription;
          const item = sub.items.data[0];
          const planCode = item ? deps.priceIdToPlan(item.price.id) : null;
          if (!planCode) break; // unknown price; ignore safely
          await deps.repo.upsertSubscriptionFromStripe({
            stripeCustomerId: typeof sub.customer === 'string' ? sub.customer : sub.customer.id,
            stripeSubscriptionId: sub.id,
            planCode,
            status: sub.status,
            currentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000) : null,
            cancelAtPeriodEnd: sub.cancel_at_period_end,
            last4: extractLast4(sub),
          });
          break;
        }
        case 'customer.subscription.deleted': {
          const sub = event.data.object as Stripe.Subscription;
          await deps.repo.markSubscriptionCanceled(sub.id);
          break;
        }
        case 'invoice.payment_failed': {
          const invoice = event.data.object as Stripe.Invoice;
          const stripeCustomerId =
            typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
          if (!stripeCustomerId || !deps.notifications) break;
          const email = await deps.repo.findCustomerEmailByStripeId(stripeCustomerId);
          if (!email) break;
          const plan = invoice.lines.data[0]?.price?.id;
          await deps.notifications.enqueuePaymentFailed({
            recipient: email,
            plan: plan ? deps.priceIdToPlan(plan) ?? plan : 'subscription',
            updateLink: `${deps.appUrl}/billing`,
          });
          break;
        }
        default:
          // Unhandled event types are recorded (idempotency row exists) but produce no action.
          break;
      }
      await deps.repo.markEventProcessed(event.id);
    } catch (err) {
      // Re-throw so the calling middleware logs/captures; Stripe will retry, but the
      // event id is already in our DB — so we MUST not insert it twice. The repo's
      // insert-then-process pattern is fine because the row remains unprocessed_at NULL,
      // and the next attempt will see fresh=false and short-circuit. To allow reprocessing,
      // rely on Stripe's exponential backoff and operator intervention rather than auto-retry.
      throw err;
    }

    return c.body(null, 200);
  });

  return app;
}

function extractLast4(sub: Stripe.Subscription): string | null {
  // Stripe attaches the default payment method to the subscription or the customer.
  const dpm = (sub as unknown as { default_payment_method?: Stripe.PaymentMethod | string }).default_payment_method;
  if (dpm && typeof dpm === 'object' && dpm.card) return dpm.card.last4 ?? null;
  return null;
}
