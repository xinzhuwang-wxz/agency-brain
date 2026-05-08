#!/usr/bin/env tsx
/**
 * Minimal forward-only migration runner.
 * Reads migrations/*.up.sql in lex order, applies any not yet recorded in
 * the schema_migrations table. No down support — rollback by writing a new
 * migration. Idempotent: running twice is a no-op.
 */
import { Client } from "pg";
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, "..", "..");
const MIGRATIONS_DIR = join(REPO_ROOT, "migrations");

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://postgres:dev@localhost:5433/agency_brain";

async function main() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();

  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name        TEXT PRIMARY KEY,
      applied_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const applied = new Set(
    (await client.query<{ name: string }>(`SELECT name FROM schema_migrations`))
      .rows.map((r) => r.name),
  );

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".up.sql"))
    .sort();

  let applied_count = 0;
  for (const file of files) {
    if (applied.has(file)) {
      console.log(`✓ ${file}  (already applied)`);
      continue;
    }
    const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf8");
    process.stdout.write(`→ ${file} ...`);
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (name) VALUES ($1)",
        [file],
      );
      await client.query("COMMIT");
      console.log(" applied");
      applied_count++;
    } catch (err) {
      await client.query("ROLLBACK");
      console.log(" FAILED");
      console.error(err);
      process.exit(1);
    }
  }

  await client.end();
  console.log(`\n${applied_count} new migration(s) applied, ${files.length} total.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
