// gdpr-pack reference: minimal cookie consent banner.
// The analytics SDK reads consent.analytics before initializing.

import { useEffect, useState } from 'react';
import type { Consent } from '../generated/gdpr-types';

export function CookieBanner({
  apiBase,
  fetcher,
  onConsent,
}: {
  apiBase: string;
  fetcher: typeof fetch;
  onConsent: (c: Consent) => void;
}) {
  const [consent, setConsent] = useState<Consent | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    fetcher(`${apiBase}/privacy/consent`)
      .then((r) => (r.ok ? (r.json() as Promise<Consent>) : null))
      .then((c) => {
        if (!c) {
          setOpen(true);
        } else {
          setConsent(c);
          onConsent(c);
          // Open the banner only if the user has never updated consent (analytics === false default could be either).
          if (!c.updatedAt) setOpen(true);
        }
      });
  }, [apiBase, fetcher, onConsent]);

  const save = async (next: Partial<Pick<Consent, 'analytics' | 'marketing'>>) => {
    const res = await fetcher(`${apiBase}/privacy/consent`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(next),
    });
    if (res.ok) {
      const c = (await res.json()) as Consent;
      setConsent(c);
      onConsent(c);
      setOpen(false);
    }
  };

  if (!open) return null;

  return (
    <div role="dialog" aria-label="Cookie consent" style={{
      position: 'fixed', bottom: 0, left: 0, right: 0,
      padding: 16, background: '#222', color: '#fff', zIndex: 9999,
      display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center',
    }}>
      <span style={{ flex: 1 }}>
        We use essential cookies to run this site. With your consent, we also use analytics and marketing cookies.
      </span>
      <button onClick={() => save({ analytics: false, marketing: false })}>Essential only</button>
      <button onClick={() => save({ analytics: true, marketing: false })}>Allow analytics</button>
      <button onClick={() => save({ analytics: true, marketing: true })}>Allow all</button>
    </div>
  );
}
