/**
 * Lean auth primitives for the M5 milestone.
 *
 * Password hashing: Node-builtin scrypt (no native deps; sufficient for
 * hackathon scope). Production would prefer argon2id; the pack reference
 * impl uses @node-rs/argon2 — swap in when the pack lands fully.
 *
 * Sessions: signed JWT access tokens (~7 days). Refresh-token flow is
 * deferred — fine for demo, the access token is long enough.
 *
 * Org context: every authenticated request carries a (user_id, org_id)
 * tuple. New users get a fresh org during register; their JWT pins them
 * to that org. Multi-org membership is supported by the schema; UI is M5+.
 */

import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import type { MiddlewareHandler } from "hono";
import { query, queryOne } from "./db.js";

const JWT_SECRET =
  process.env.JWT_SECRET ?? "dev-jwt-secret-change-in-prod-32+-chars-please";
const ACCESS_TTL_SECONDS = 60 * 60; // 1 hour with refresh
const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const RESET_TTL_SECONDS = 60 * 60; // password reset link valid 1 hour
const VERIFY_TTL_SECONDS = 24 * 60 * 60; // verify email link 24 hours
const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };

// ---------------------------------------------------------------------------
// Password hashing
// ---------------------------------------------------------------------------

export function hashPassword(plain: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(plain, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(plain: string, stored: string): boolean {
  if (!stored) return false;
  if (stored.startsWith("$argon2")) {
    // Pack reference impl wrote argon2id strings before we shipped scrypt.
    // The first such password is treated as never-set (placeholder). The
    // demo seed uses "$argon2id$placeholder$seed-no-login" as a sentinel.
    return false;
  }
  if (!stored.startsWith("scrypt$")) return false;
  const [, saltHex, hashHex] = stored.split("$");
  if (!saltHex || !hashHex) return false;
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  const got = scryptSync(plain, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  if (got.length !== expected.length) return false;
  return timingSafeEqual(got, expected);
}

// ---------------------------------------------------------------------------
// JWT
// ---------------------------------------------------------------------------

export type AccessClaims = { sub: string; org_id: string; email: string };

export function issueAccessToken(claims: AccessClaims): string {
  return jwt.sign(claims, JWT_SECRET, { expiresIn: ACCESS_TTL_SECONDS });
}

export function verifyAccessToken(tok: string): AccessClaims | null {
  try {
    const payload = jwt.verify(tok, JWT_SECRET) as AccessClaims & jwt.JwtPayload;
    if (!payload.sub || !payload.org_id) return null;
    return { sub: payload.sub, org_id: payload.org_id, email: payload.email };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Opaque refresh / reset / verify tokens — stored hashed in DB.
// ---------------------------------------------------------------------------

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

const newOpaqueToken = () => randomBytes(32).toString("base64url");

/** Issue a fresh refresh token persisted in `sessions`. Returns the raw token. */
export async function issueRefreshToken(
  userId: string,
  meta: { ip?: string; userAgent?: string } = {},
): Promise<string> {
  const raw = newOpaqueToken();
  const hash = sha256(raw);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_SECONDS * 1000);
  await query(
    `INSERT INTO sessions (user_id, token_hash, expires_at, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, hash, expiresAt, meta.ip ?? null, meta.userAgent ?? null],
  );
  return raw;
}

/** Validate a refresh token; if valid, rotate it (revoke old + issue new). */
export async function rotateRefreshToken(
  raw: string,
): Promise<{ userId: string; newToken: string } | null> {
  const hash = sha256(raw);
  const session = await queryOne<{ id: string; user_id: string; expires_at: Date; revoked_at: Date | null }>(
    `SELECT id, user_id, expires_at, revoked_at
       FROM sessions WHERE token_hash = $1`,
    [hash],
  );
  if (!session) return null;
  if (session.revoked_at) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) return null;
  // Revoke old session
  await query(`UPDATE sessions SET revoked_at = now() WHERE id = $1`, [session.id]);
  const newToken = await issueRefreshToken(session.user_id);
  return { userId: session.user_id, newToken };
}

export async function revokeRefreshToken(raw: string): Promise<void> {
  await query(
    `UPDATE sessions SET revoked_at = now() WHERE token_hash = $1`,
    [sha256(raw)],
  );
}

// Password-reset tokens
export async function issuePasswordResetToken(userId: string): Promise<string> {
  const raw = newOpaqueToken();
  await query(
    `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
    [userId, sha256(raw), new Date(Date.now() + RESET_TTL_SECONDS * 1000)],
  );
  return raw;
}

export async function consumePasswordResetToken(
  raw: string,
): Promise<{ userId: string } | null> {
  const hash = sha256(raw);
  const row = await queryOne<{ id: string; user_id: string; expires_at: Date; used_at: Date | null }>(
    `SELECT id, user_id, expires_at, used_at
       FROM password_reset_tokens WHERE token_hash = $1`,
    [hash],
  );
  if (!row) return null;
  if (row.used_at) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  await query(`UPDATE password_reset_tokens SET used_at = now() WHERE id = $1`, [row.id]);
  return { userId: row.user_id };
}

// Email-verification tokens
export async function issueEmailVerifyToken(userId: string): Promise<string> {
  const raw = newOpaqueToken();
  await query(
    `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
    [userId, sha256(raw), new Date(Date.now() + VERIFY_TTL_SECONDS * 1000)],
  );
  return raw;
}

export async function consumeEmailVerifyToken(
  raw: string,
): Promise<{ userId: string } | null> {
  const hash = sha256(raw);
  const row = await queryOne<{ id: string; user_id: string; expires_at: Date; used_at: Date | null }>(
    `SELECT id, user_id, expires_at, used_at
       FROM email_verification_tokens WHERE token_hash = $1`,
    [hash],
  );
  if (!row) return null;
  if (row.used_at) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  await query(`UPDATE email_verification_tokens SET used_at = now() WHERE id = $1`, [row.id]);
  return { userId: row.user_id };
}

// ---------------------------------------------------------------------------
// Hono middleware: resolve auth context
// ---------------------------------------------------------------------------
//
// Policy: bearer token wins; absent → fall back to the demo-mcn org so the
// "看 Demo Dashboard" CTA on the landing page works without an account.
// Real users sign in and get JWT-pinned to their own org. Both flows hit
// the same /api/* endpoints; resolveContext() is the single source of org_id.

const DEMO_ORG_SLUG = process.env.SEED_ORG_SLUG ?? "demo-mcn";

declare module "hono" {
  interface ContextVariableMap {
    userId: string | null;
    orgId: string;
    isDemo: boolean;
  }
}

let _demoOrgIdCache: string | null = null;
async function getDemoOrgId(): Promise<string> {
  if (_demoOrgIdCache) return _demoOrgIdCache;
  const row = await queryOne<{ id: string }>(
    "SELECT id FROM organizations WHERE slug = $1",
    [DEMO_ORG_SLUG],
  );
  if (!row) throw new Error(`demo org missing (slug=${DEMO_ORG_SLUG})`);
  _demoOrgIdCache = row.id;
  return _demoOrgIdCache;
}

export const authContext: MiddlewareHandler = async (c, next) => {
  const header = c.req.header("Authorization") ?? "";
  if (header.startsWith("Bearer ")) {
    const tok = header.slice(7).trim();
    const claims = verifyAccessToken(tok);
    if (!claims) {
      return c.json({ error: "invalid_token" }, 401);
    }
    c.set("userId", claims.sub);
    c.set("orgId", claims.org_id);
    c.set("isDemo", false);
    return next();
  }
  // No bearer → demo fallback (read+write demo data)
  c.set("userId", null);
  c.set("orgId", await getDemoOrgId());
  c.set("isDemo", true);
  return next();
};

/**
 * Strict auth — require a real (non-demo) user. Use sparingly; M5 keeps
 * most endpoints demo-friendly so judges can poke around without signing in.
 */
export const requireAuth: MiddlewareHandler = async (c, next) => {
  if (!c.var.userId) return c.json({ error: "auth_required" }, 401);
  return next();
};
