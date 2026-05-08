// search-pack reference: indexer registry. Searchable resources register here at module load.

import type { SearchHit } from '../generated/search-types';

export interface SearchScope {
  userId: string;
  orgId: string | null;       // when multitenancy is installed
}

export interface Indexer {
  /** Resource name surfaced in `?resource=`. Lowercase, hyphen-free. */
  resource: string;

  /**
   * Run a tsquery against this resource's table and return ranked hits.
   * Implementations MUST scope by the SearchScope (org_id or owner_user_id).
   * The tsquery parameter is already produced via websearch_to_tsquery on the
   * caller's side — do not re-parse user input here.
   */
  query(args: {
    tx: { query<T = unknown>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> };
    scope: SearchScope;
    tsquery: string;          // pre-built websearch_to_tsquery argument
    limit: number;
    rankCursor: number | null; // results with ts_rank_cd strictly less than this
  }): Promise<SearchHit[]>;
}

const indexers: Map<string, Indexer> = new Map();

export function registerIndexer(idx: Indexer) {
  if (indexers.has(idx.resource)) {
    throw new Error(`duplicate indexer for resource: ${idx.resource}`);
  }
  indexers.set(idx.resource, idx);
}

export function getIndexer(resource: string): Indexer | null {
  return indexers.get(resource) ?? null;
}

export function listResources(): readonly string[] {
  return Array.from(indexers.keys()).sort();
}
