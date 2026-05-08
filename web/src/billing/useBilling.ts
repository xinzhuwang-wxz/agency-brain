// billing-pack reference: thin hook over /billing/* endpoints.
// Uses the orgFetch from multitenancy if available, else authedFetch from auth.

import { useCallback, useEffect, useState } from 'react';
import type { Plan, SubscriptionState } from '../generated/billing-types';

export function useBilling(deps: { apiBase: string; fetcher: typeof fetch }) {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionState | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, sRes] = await Promise.all([
        fetch(`${deps.apiBase}/billing/plans`),
        deps.fetcher(`${deps.apiBase}/billing/subscription`),
      ]);
      if (pRes.ok) setPlans((await pRes.json()) as Plan[]);
      if (sRes.ok) setSubscription((await sRes.json()) as SubscriptionState);
    } finally {
      setLoading(false);
    }
  }, [deps.apiBase, deps.fetcher]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const checkout = useCallback(
    async (plan: string) => {
      const res = await deps.fetcher(`${deps.apiBase}/billing/checkout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      if (!res.ok) throw new Error('checkout_failed');
      const { url } = (await res.json()) as { url: string };
      window.location.href = url;
    },
    [deps.apiBase, deps.fetcher],
  );

  const openPortal = useCallback(async () => {
    const res = await deps.fetcher(`${deps.apiBase}/billing/portal`, { method: 'POST' });
    if (!res.ok) throw new Error('portal_failed');
    const { url } = (await res.json()) as { url: string };
    window.location.href = url;
  }, [deps.apiBase, deps.fetcher]);

  return { plans, subscription, loading, refresh, checkout, openPortal };
}
