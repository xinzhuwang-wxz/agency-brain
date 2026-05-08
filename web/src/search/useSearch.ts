// search-pack reference: client hook. Debounced query + paginated load-more.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { SearchHit } from '../generated/search-types';

const DEBOUNCE_MS = 200;

export function useSearch(deps: {
  apiBase: string;
  fetcher: typeof fetch;
  resource: string;
}) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<SearchHit[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const run = useCallback(
    async (query: string, append: boolean, fromCursor: number | null) => {
      const myId = ++requestId.current;
      setLoading(true);
      setError(null);
      const url = new URL(`${deps.apiBase}/search`);
      url.searchParams.set('resource', deps.resource);
      url.searchParams.set('q', query);
      if (fromCursor !== null) url.searchParams.set('cursor', String(fromCursor));
      try {
        const res = await deps.fetcher(url.toString());
        if (myId !== requestId.current) return; // a newer query superseded us
        if (!res.ok) throw new Error(`http_${res.status}`);
        const body = (await res.json()) as { items: SearchHit[]; nextCursor: number | null };
        setItems((prev) => (append ? [...prev, ...body.items] : body.items));
        setCursor(body.nextCursor);
      } catch (err) {
        if (myId === requestId.current) setError(err instanceof Error ? err.message : 'failed');
      } finally {
        if (myId === requestId.current) setLoading(false);
      }
    },
    [deps.apiBase, deps.fetcher, deps.resource],
  );

  // Debounced reactive search on `q` change
  useEffect(() => {
    const t = setTimeout(() => run(q, false, null), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [q, run]);

  const loadMore = useCallback(() => {
    if (cursor !== null) run(q, true, cursor);
  }, [q, cursor, run]);

  return { q, setQ, items, loading, error, hasMore: cursor !== null, loadMore };
}
