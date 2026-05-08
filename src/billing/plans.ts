// billing-pack reference: plan catalog in code, price IDs in env.

import type { Plan } from '../generated/billing-types';

export const FREE_PLAN: Plan = {
  code: 'free',
  name: 'Free',
  priceCents: 0,
  currency: 'usd',
  interval: 'month',
  features: ['core features', 'community support'],
};

export const PAID_PLANS: Plan[] = [
  {
    code: 'starter',
    name: 'Starter',
    priceCents: 1900,
    currency: 'usd',
    interval: 'month',
    features: ['everything in Free', 'priority email support', 'higher rate limits'],
  },
  {
    code: 'pro',
    name: 'Pro',
    priceCents: 4900,
    currency: 'usd',
    interval: 'month',
    features: ['everything in Starter', 'team seats', 'audit log export'],
  },
];

export const ALL_PLANS = [FREE_PLAN, ...PAID_PLANS];

export function findPlan(code: string): Plan | undefined {
  return ALL_PLANS.find((p) => p.code === code);
}

/** Reads STRIPE_PRICE_IDS_JSON, an env value of shape `{"starter":"price_X","pro":"price_Y"}`. */
export function loadPriceIdMap(env: NodeJS.ProcessEnv): Record<string, string> {
  const raw = env.STRIPE_PRICE_IDS_JSON;
  if (!raw) throw new Error('STRIPE_PRICE_IDS_JSON not set');
  const map = JSON.parse(raw) as Record<string, string>;
  for (const p of PAID_PLANS) {
    if (!map[p.code]) throw new Error(`STRIPE_PRICE_IDS_JSON missing entry for plan '${p.code}'`);
  }
  return map;
}
