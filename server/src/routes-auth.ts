/**
 * Auth routes (M5b — full lifecycle).
 *
 *   POST /auth/register            email+password+org_name → user/org/JWT/refresh
 *   POST /auth/login               email+password → JWT/refresh
 *   POST /auth/refresh             refresh_token → new JWT + rotated refresh
 *   POST /auth/logout              revokes the refresh token
 *   GET  /auth/me                  session info (requires bearer)
 *   POST /auth/forgot-password     email → magic link logged to server console (no SMTP in demo)
 *   POST /auth/reset-password      token+new_password → updated password
 *   POST /auth/request-verify      requires bearer; creates verify token and prints magic link
 *   GET  /auth/verify-email?token  consume → mark users.email_verified = true
 */
import { Hono } from "hono";
import { z } from "zod";
import { query, queryOne } from "./db.js";
import {
  hashPassword,
  verifyPassword,
  issueAccessToken,
  issueRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  issuePasswordResetToken,
  consumePasswordResetToken,
  issueEmailVerifyToken,
  consumeEmailVerifyToken,
  requireAuth,
  authContext,
} from "./auth.js";

export const authApi = new Hono();

const APP_URL = process.env.APP_URL ?? "http://localhost:5173";

function logMagicLink(label: string, url: string, email?: string) {
  console.log("");
  console.log("┌─────────────────────────────────────────────────────────────────────┐");
  console.log(`│ 📨 ${label}${email ? ` (→ ${email})` : ""}`);
  console.log(`│   ${url}`);
  console.log("│   (demo mode: no SMTP configured — copy this link manually)");
  console.log("└─────────────────────────────────────────────────────────────────────┘");
  console.log("");
}

// --------------------------------------------------------------------- register

const RegisterBody = z.object({
  name: z.string().min(1).max(80),
  email: z.string().email(),
  password: z.string().min(12).max(200),
  org_name: z.string().min(1).max(120),
});

authApi.post("/auth/register", async (c) => {
  const parsed = RegisterBody.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json({ error: "invalid_input", details: parsed.error.flatten() }, 422);
  }
  const { name, email, password, org_name } = parsed.data;

  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM users WHERE email = $1 AND deleted_at IS NULL",
    [email],
  );
  if (existing) return c.json({ error: "email_taken" }, 409);

  const passwordHash = hashPassword(password);
  const userRow = await queryOne<{ id: string }>(
    `INSERT INTO users (email, name, password_hash, email_verified)
       VALUES ($1, $2, $3, FALSE) RETURNING id`,
    [email, name, passwordHash],
  );
  const userId = userRow!.id;

  const slug = `org-${userId.slice(0, 8)}`;
  const orgRow = await queryOne<{ id: string }>(
    `INSERT INTO organizations (name, slug) VALUES ($1, $2) RETURNING id`,
    [org_name, slug],
  );
  const orgId = orgRow!.id;
  await query(
    `INSERT INTO memberships (org_id, user_id, role) VALUES ($1, $2, 'owner')`,
    [orgId, userId],
  );

  const access_token = issueAccessToken({ sub: userId, org_id: orgId, email });
  const refresh_token = await issueRefreshToken(userId);

  // Auto-issue an email verification magic link
  const verifyToken = await issueEmailVerifyToken(userId);
  logMagicLink(
    "Verify email",
    `${APP_URL}/verify-email?token=${verifyToken}`,
    email,
  );

  return c.json(
    {
      access_token,
      refresh_token,
      user: { id: userId, name, email, email_verified: false },
      org: { id: orgId, name: org_name, slug },
    },
    201,
  );
});

// ------------------------------------------------------------------------- login

const LoginBody = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});

authApi.post("/auth/login", async (c) => {
  const parsed = LoginBody.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid_input" }, 422);
  const { email, password } = parsed.data;

  const user = await queryOne<{
    id: string; name: string | null; password_hash: string; email_verified: boolean;
  }>(
    `SELECT id, name, password_hash, email_verified
       FROM users WHERE email = $1 AND deleted_at IS NULL`,
    [email],
  );
  if (!user || !verifyPassword(password, user.password_hash)) {
    return c.json({ error: "invalid_credentials" }, 401);
  }

  const m = await queryOne<{ org_id: string; org_name: string; org_slug: string }>(
    `SELECT m.org_id, o.name AS org_name, o.slug AS org_slug
       FROM memberships m JOIN organizations o ON o.id = m.org_id
       WHERE m.user_id = $1 ORDER BY m.created_at ASC NULLS FIRST LIMIT 1`,
    [user.id],
  );
  if (!m) return c.json({ error: "no_org_membership" }, 403);

  const access_token = issueAccessToken({ sub: user.id, org_id: m.org_id, email });
  const refresh_token = await issueRefreshToken(user.id);

  return c.json({
    access_token,
    refresh_token,
    user: { id: user.id, name: user.name, email, email_verified: user.email_verified },
    org: { id: m.org_id, name: m.org_name, slug: m.org_slug },
  });
});

// ---------------------------------------------------------------------- refresh

authApi.post("/auth/refresh", async (c) => {
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const refresh = String(body?.refresh_token ?? "");
  if (!refresh) return c.json({ error: "refresh_token_required" }, 400);

  const r = await rotateRefreshToken(refresh);
  if (!r) return c.json({ error: "invalid_refresh_token" }, 401);

  // Resolve user + first org for the new access token
  const u = await queryOne<{ id: string; email: string }>(
    `SELECT id, email FROM users WHERE id = $1`,
    [r.userId],
  );
  if (!u) return c.json({ error: "user_missing" }, 401);
  const m = await queryOne<{ org_id: string }>(
    `SELECT org_id FROM memberships WHERE user_id = $1 ORDER BY created_at ASC NULLS FIRST LIMIT 1`,
    [r.userId],
  );
  if (!m) return c.json({ error: "no_org_membership" }, 403);

  const access_token = issueAccessToken({ sub: u.id, org_id: m.org_id, email: u.email });
  return c.json({ access_token, refresh_token: r.newToken });
});

// ----------------------------------------------------------------------- logout

authApi.post("/auth/logout", async (c) => {
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const refresh = body?.refresh_token ? String(body.refresh_token) : null;
  if (refresh) await revokeRefreshToken(refresh);
  return c.json({ ok: true });
});

// --------------------------------------------------------------------------- me

authApi.get("/auth/me", authContext, requireAuth, async (c) => {
  const userId = c.var.userId!;
  const orgId = c.var.orgId;
  const user = await queryOne<{
    id: string; name: string | null; email: string; email_verified: boolean;
  }>(
    `SELECT id, name, email, email_verified FROM users
       WHERE id = $1 AND deleted_at IS NULL`,
    [userId],
  );
  const org = await queryOne<{ id: string; name: string; slug: string }>(
    `SELECT id, name, slug FROM organizations WHERE id = $1`,
    [orgId],
  );
  if (!user || !org) return c.json({ error: "session_invalid" }, 401);
  return c.json({ user, org });
});

// ----------------------------------------------------------- forgot-password

const ForgotBody = z.object({ email: z.string().email() });

authApi.post("/auth/forgot-password", async (c) => {
  const parsed = ForgotBody.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid_input" }, 422);
  const { email } = parsed.data;

  const user = await queryOne<{ id: string }>(
    `SELECT id FROM users WHERE email = $1 AND deleted_at IS NULL`,
    [email],
  );
  // Always return ok to avoid user-enumeration
  if (user) {
    const tok = await issuePasswordResetToken(user.id);
    logMagicLink(
      "Password reset",
      `${APP_URL}/reset-password?token=${tok}`,
      email,
    );
  }
  return c.json({ ok: true, note: "If the email exists, a magic link is logged on the server." });
});

// ----------------------------------------------------------- reset-password

const ResetBody = z.object({
  token: z.string().min(8),
  password: z.string().min(12).max(200),
});

authApi.post("/auth/reset-password", async (c) => {
  const parsed = ResetBody.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "invalid_input" }, 422);
  const { token, password } = parsed.data;

  const r = await consumePasswordResetToken(token);
  if (!r) return c.json({ error: "invalid_or_expired_token" }, 400);

  await query(
    `UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2`,
    [hashPassword(password), r.userId],
  );
  // Revoke all sessions for this user
  await query(
    `UPDATE sessions SET revoked_at = now()
       WHERE user_id = $1 AND revoked_at IS NULL`,
    [r.userId],
  );
  return c.json({ ok: true });
});

// ------------------------------------------------------- request email verify

authApi.post("/auth/request-verify", authContext, requireAuth, async (c) => {
  const userId = c.var.userId!;
  const u = await queryOne<{ email: string; email_verified: boolean }>(
    `SELECT email, email_verified FROM users WHERE id = $1`,
    [userId],
  );
  if (!u) return c.json({ error: "user_missing" }, 401);
  if (u.email_verified) return c.json({ ok: true, already_verified: true });
  const tok = await issueEmailVerifyToken(userId);
  logMagicLink("Verify email (resend)", `${APP_URL}/verify-email?token=${tok}`, u.email);
  return c.json({ ok: true });
});

// ----------------------------------------------------------------- verify email

authApi.get("/auth/verify-email", async (c) => {
  const token = c.req.query("token");
  if (!token) return c.json({ error: "token_required" }, 400);
  const r = await consumeEmailVerifyToken(token);
  if (!r) return c.json({ error: "invalid_or_expired_token" }, 400);
  await query(
    `UPDATE users SET email_verified = TRUE, updated_at = now() WHERE id = $1`,
    [r.userId],
  );
  return c.json({ ok: true, verified: true });
});
