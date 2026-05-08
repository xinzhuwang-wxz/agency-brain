// gdpr-pack reference: pack-pluggable exporter and eraser registry.
// Every pack that owns user data registers here at module load.

export interface DataExporter {
  /** Stable name used as the JSON key in the exported bundle. */
  name: string;
  /** Returns user-owned rows as JSON-serializable values. Strip secrets. */
  export(userId: string): Promise<unknown>;
}

export interface DataEraser {
  /** Stable name. Same as DataExporter usually. */
  name: string;
  /**
   * Delete or anonymize the user's data. Runs inside the caller's DB transaction.
   * Throw if you genuinely cannot comply (e.g. legal hold). Document the carve-out
   * in your eraser's source.
   */
  erase(userId: string, tx: { query: (sql: string, params?: unknown[]) => Promise<unknown> }): Promise<void>;
}

const exporters: DataExporter[] = [];
const erasers: DataEraser[] = [];

export function registerExporter(e: DataExporter) {
  if (exporters.some((x) => x.name === e.name)) {
    throw new Error(`duplicate exporter name: ${e.name}`);
  }
  exporters.push(e);
}

export function registerEraser(e: DataEraser) {
  if (erasers.some((x) => x.name === e.name)) {
    throw new Error(`duplicate eraser name: ${e.name}`);
  }
  erasers.push(e);
}

export function listExporters(): readonly DataExporter[] { return exporters; }
export function listErasers():   readonly DataEraser[]   { return erasers; }

/** Reference exporter for the auth-pack `users` table. Each pack ships its own. */
export function makeAuthUserExporter(deps: {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }>;
}): DataExporter {
  return {
    name: 'auth.user',
    async export(userId) {
      const { rows } = await deps.query(
        'SELECT id, email, name, email_verified, created_at, updated_at FROM users WHERE id = $1',
        [userId],
      );
      // password_hash and deleted_at are intentionally excluded.
      return rows[0] ?? null;
    },
  };
}

export function makeAuthUserEraser(): DataEraser {
  return {
    name: 'auth.user',
    async erase(userId, tx) {
      // Anonymize, do not hard-delete: foreign keys (sessions, audit log, billing) need the row to remain valid.
      await tx.query(
        `UPDATE users
            SET email = 'deleted+' || id || '@example.invalid',
                name = NULL,
                password_hash = '',
                email_verified = FALSE,
                deleted_at = now()
          WHERE id = $1`,
        [userId],
      );
      // Force-revoke sessions.
      await tx.query(`UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`, [userId]);
    },
  };
}
