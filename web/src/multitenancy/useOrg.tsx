// multitenancy-pack reference: current-org context for the frontend.
// Pairs with auth-pack's useAuth: the access token is in the Authorization header,
// the current org id is in the x-org-id header.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { OrgWithRole } from '../generated/multitenancy-types';

const STORAGE_KEY = 'org.currentId';

type Ctx = {
  orgs: OrgWithRole[];
  currentOrg: OrgWithRole | null;
  setCurrentOrg(orgId: string): void;
  refresh(): Promise<void>;
  orgFetch: typeof fetch;
};

const OrgContext = createContext<Ctx | null>(null);

export function OrgProvider({
  apiBase,
  authedFetch,
  children,
}: {
  apiBase: string;
  authedFetch: typeof fetch;
  children: ReactNode;
}) {
  const [orgs, setOrgs] = useState<OrgWithRole[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(() => localStorage.getItem(STORAGE_KEY));

  const refresh = useCallback(async () => {
    const res = await authedFetch(`${apiBase}/orgs`);
    if (!res.ok) return;
    const list = (await res.json()) as OrgWithRole[];
    setOrgs(list);
    if (list.length && (!currentId || !list.some((o) => o.id === currentId))) {
      setCurrentId(list[0].id);
      localStorage.setItem(STORAGE_KEY, list[0].id);
    }
  }, [apiBase, authedFetch, currentId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const setCurrentOrg = useCallback((orgId: string) => {
    setCurrentId(orgId);
    localStorage.setItem(STORAGE_KEY, orgId);
  }, []);

  const orgFetch = useCallback<typeof fetch>(
    (input, init) => {
      const headers = new Headers(init?.headers);
      if (currentId) headers.set('x-org-id', currentId);
      return authedFetch(input, { ...init, headers });
    },
    [authedFetch, currentId],
  );

  const value = useMemo<Ctx>(
    () => ({
      orgs,
      currentOrg: orgs.find((o) => o.id === currentId) ?? null,
      setCurrentOrg,
      refresh,
      orgFetch,
    }),
    [orgs, currentId, setCurrentOrg, refresh, orgFetch],
  );

  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>;
}

export function useOrg(): Ctx {
  const ctx = useContext(OrgContext);
  if (!ctx) throw new Error('useOrg must be used within <OrgProvider>');
  return ctx;
}
