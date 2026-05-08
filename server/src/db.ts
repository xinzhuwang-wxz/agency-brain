import { Pool } from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://postgres:dev@localhost:5433/agency_brain";

export const db = new Pool({
  connectionString: DATABASE_URL,
  max: 10,
});

export type SqlValue = string | number | boolean | Date | null | object;

export async function query<R extends Record<string, unknown> = Record<string, unknown>>(
  sql: string,
  params: SqlValue[] = [],
): Promise<R[]> {
  const res = await db.query<R>(sql, params as unknown[]);
  return res.rows;
}

export async function queryOne<R extends Record<string, unknown> = Record<string, unknown>>(
  sql: string,
  params: SqlValue[] = [],
): Promise<R | null> {
  const rows = await query<R>(sql, params);
  return rows[0] ?? null;
}
