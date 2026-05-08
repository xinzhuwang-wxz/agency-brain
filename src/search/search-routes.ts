// search-pack reference: dispatcher route. Per-resource SQL lives in each indexer.

import { Hono } from 'hono';
import { getIndexer } from './registry';
import type { SearchHit } from '../generated/search-types';

export interface SearchTx {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export function searchRoutes(deps: {
  tx: SearchTx;
  /** Wires the user + (optional) org from request context to a SearchScope. */
  resolveScope: (c: import('hono').Context) => { userId: string; orgId: string | null };
}) {
  const app = new Hono();

  app.get('/search', async (c) => {
    const resource = c.req.query('resource') ?? '';
    const q = (c.req.query('q') ?? '').trim();
    const limit = Math.min(100, Math.max(1, Number(c.req.query('limit') ?? 20)));
    const cursorRaw = c.req.query('cursor');
    const rankCursor = cursorRaw ? Number(cursorRaw) : null;

    const indexer = getIndexer(resource);
    if (!indexer) return c.json({ error: 'unknown_resource' }, 400);
    if (!q) return c.json({ items: [], nextCursor: null });

    // Build the tsquery via websearch_to_tsquery so user input is parsed safely.
    // The indexer receives the *string* form to embed; we don't pre-execute it.
    const tsquery = "websearch_to_tsquery('english', $X)";

    const scope = deps.resolveScope(c);
    const items = await indexer.query({ tx: deps.tx, scope, tsquery, limit, rankCursor });

    const nextCursor = items.length === limit ? items[items.length - 1].rank : null;
    return c.json({ items, nextCursor });
  });

  return app;
}

/** Reference helper: build a SQL fragment + params for a typical (search_vector, public-fields) query. */
export function buildIndexerSQL(args: {
  table: string;
  tenantColumn: 'org_id' | 'owner_user_id';
  selectFields: string;        // e.g. "id, title"
  snippetField: string;        // e.g. "body"
}): {
  sql: (rankCursor: number | null) => string;
} {
  return {
    sql: (rankCursor) => `
      SELECT
        ${args.selectFields},
        ts_rank_cd(search_vector, websearch_to_tsquery('english', $1)) AS rank,
        ts_headline('english', ${args.snippetField}, websearch_to_tsquery('english', $1),
                    'StartSel=<b>, StopSel=</b>, MaxFragments=2, MaxWords=20, MinWords=5') AS snippet
        FROM ${args.table}
       WHERE ${args.tenantColumn} = $2
         AND search_vector @@ websearch_to_tsquery('english', $1)
         ${rankCursor !== null ? 'AND ts_rank_cd(search_vector, websearch_to_tsquery(\'english\', $1)) < $3' : ''}
       ORDER BY rank DESC
       LIMIT ${rankCursor !== null ? '$4' : '$3'}`,
  };
}

// Re-export for handler callers.
export type { SearchHit };
