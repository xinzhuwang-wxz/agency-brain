// billing-pack reference: checkout, portal, current subscription, plans catalog.

import { Hono } from 'hono';
import Stripe from 'stripe';
import { ALL_PLANS, findPlan, loadPriceIdMap } from './plans';
import type { SubscriptionState } from '../generated/billing-types';

export interface BillingRepo {
  findCustomerByScope(scope: { kind: 'user' | 'org'; id: string }): Promise<{
    id: string;
    stripeCustomerId: string;
    email: string;
  } | null>;
  upsertCustomer(input: {
    scope: { kind: 'user' | 'org'; id: string };
    stripeCustomerId: string;
    email: string;
  }): Promise<{ id: string; stripeCustomerId: string }>;
  findActiveSubscription(customerId: string): Promise<{
    planCode: string;
    status: string;
    currentPeriodEnd: Date | null;
    cancelAtPeriodEnd: boolean;
    last4: string | null;
  } | null>;
}

export type BillingScope = { kind: 'user' | 'org'; id: string; email: string };

export function billingRoutes(deps: {
  repo: BillingRepo;
  stripe: Stripe;
  appUrl: string;
  /** read either the JWT user or the current org from the request */
  resolveScope: (c: import('hono').Context) => BillingScope;
}) {
  const app = new Hono();
  const priceIds = loadPriceIdMap(process.env);

  app.get('/billing/plans', (c) => c.json(ALL_PLANS));

  app.post('/billing/checkout', async (c) => {
    const { plan } = await c.req.json<{ plan: string }>();
    const planDef = findPlan(plan);
    if (!planDef || planDef.code === 'free') return c.json({ error: 'unknown_plan' }, 400);
    const priceId = priceIds[planDef.code];
    if (!priceId) return c.json({ error: 'plan_not_purchasable' }, 400);

    const scope = deps.resolveScope(c);
    let customer = await deps.repo.findCustomerByScope({ kind: scope.kind, id: scope.id });
    if (!customer) {
      const stripeCust = await deps.stripe.customers.create({
        email: scope.email,
        metadata: { scope_kind: scope.kind, scope_id: scope.id },
      });
      const inserted = await deps.repo.upsertCustomer({
        scope: { kind: scope.kind, id: scope.id },
        stripeCustomerId: stripeCust.id,
        email: scope.email,
      });
      customer = { ...inserted, email: scope.email };
    }

    const session = await deps.stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customer.stripeCustomerId,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${deps.appUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${deps.appUrl}/billing`,
      allow_promotion_codes: true,
    });
    return c.json({ url: session.url });
  });

  app.post('/billing/portal', async (c) => {
    const scope = deps.resolveScope(c);
    const customer = await deps.repo.findCustomerByScope({ kind: scope.kind, id: scope.id });
    if (!customer) return c.json({ error: 'no_customer' }, 404);
    const session = await deps.stripe.billingPortal.sessions.create({
      customer: customer.stripeCustomerId,
      return_url: `${deps.appUrl}/billing`,
    });
    return c.json({ url: session.url });
  });

  app.get('/billing/subscription', async (c) => {
    const scope = deps.resolveScope(c);
    const customer = await deps.repo.findCustomerByScope({ kind: scope.kind, id: scope.id });
    const sub = customer ? await deps.repo.findActiveSubscription(customer.id) : null;

    const state: SubscriptionState = sub
      ? {
          planCode: sub.planCode,
          status: sub.status as SubscriptionState['status'],
          currentPeriodEnd: sub.currentPeriodEnd?.toISOString() ?? null,
          cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
          last4: sub.last4,
        }
      : { planCode: 'free', status: 'free', currentPeriodEnd: null, cancelAtPeriodEnd: false, last4: null };

    return c.json(state);
  });

  return app;
}
