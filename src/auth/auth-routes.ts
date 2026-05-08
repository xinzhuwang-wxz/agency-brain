// auth-pack reference implementation: TypeScript + Hono + node-postgres + node-rs/argon2
// Replace freely; only the contract (contracts/auth.yaml) is binding.

import { Hono } from 'hono';
import { sign, verify } from 'hono/jwt';
import { argon2id, verify as argonVerify } from '@node-rs/argon2';
import { randomBytes, createHash } from 'node:crypto';
import type {
  RegisterRequest,
  LoginRequest,
  AuthResponse,
  User,
} from '../../generated/auth-types';

type Env = {
  Variables: { user: User };
  Bindings: {
    JWT_SECRET: string;
    JWT_REFRESH_SECRET: string;
    APP_URL: string;
  };
};

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60;
const PASSWORD_RESET_TTL_SECONDS = 60 * 60;
const EMAIL_VERIFY_TTL_SECONDS = 24 * 60 * 60;

const sha256 = (input: string) =>
  createHash('sha256').update(input).digest('hex');

const newOpaqueToken = () => randomBytes(32).toString('base64url');

export function authRoutes(deps: {
  db: AuthRepository;
  mailer: Mailer;
  appUrl: string;
}) {
  const app = new Hono<Env>();

  app.post('/auth/register', async (c) => {
    const body = (await c.req.json()) as RegisterRequest;
    if (!body.email || !body.password || body.password.length < 12) {
      return c.json({ error: 'invalid_input' }, 422);
    }

    const existing = await deps.db.findUserByEmail(body.email);
    if (existing) return c.json({ error: 'email_taken' }, 409);

    const passwordHash = await argon2id(body.password);
    const user = await deps.db.createUser({
      email: body.email,
      name: body.name ?? null,
      passwordHash,
    });

    await sendVerificationEmail(deps, user, c.env.APP_URL);

    return c.json(await issueTokens(c, deps, user), 201);
  });

  app.post('/auth/login', async (c) => {
    const body = (await c.req.json()) as LoginRequest;
    const user = await deps.db.findUserByEmail(body.email);
    // Constant-ish response: always run a verify so timing does not leak existence.
    const ok = user
      ? await argonVerify(user.passwordHash, body.password)
      : await argonVerify(
          '$argon2id$v=19$m=65536,t=3,p=4$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
          body.password,
        ).catch(() => false);

    if (!user || !ok) return c.json({ error: 'invalid_credentials' }, 401);

    return c.json(await issueTokens(c, deps, user), 200);
  });

  app.post('/auth/refresh', async (c) => {
    const { refreshToken } = await c.req.json<{ refreshToken: string }>();
    const session = await deps.db.findActiveSession(sha256(refreshToken));
    if (!session) return c.json({ error: 'invalid_refresh_token' }, 401);

    await deps.db.revokeSession(session.id);
    const user = await deps.db.findUserById(session.userId);
    if (!user) return c.json({ error: 'invalid_refresh_token' }, 401);

    return c.json(await issueTokens(c, deps, user), 200);
  });

  app.post('/auth/logout', requireUser, async (c) => {
    const { refreshToken } = await c.req.json<{ refreshToken: string }>();
    await deps.db.revokeSessionByTokenHash(sha256(refreshToken));
    return c.body(null, 204);
  });

  app.post('/auth/password/reset/request', async (c) => {
    const { email } = await c.req.json<{ email: string }>();
    const user = await deps.db.findUserByEmail(email);
    if (user) {
      const token = newOpaqueToken();
      await deps.db.createPasswordResetToken({
        userId: user.id,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_SECONDS * 1000),
      });
      await deps.mailer.sendPasswordReset(user.email, `${deps.appUrl}/reset?token=${token}`);
    }
    return c.body(null, 202); // always 202 — no enumeration
  });

  app.post('/auth/password/reset/confirm', async (c) => {
    const { token, newPassword } = await c.req.json<{ token: string; newPassword: string }>();
    if (!newPassword || newPassword.length < 12) {
      return c.json({ error: 'invalid_password' }, 400);
    }
    const record = await deps.db.consumePasswordResetToken(sha256(token));
    if (!record) return c.json({ error: 'invalid_or_expired_token' }, 400);

    const passwordHash = await argon2id(newPassword);
    await deps.db.updatePasswordHash(record.userId, passwordHash);
    await deps.db.revokeAllSessions(record.userId);
    return c.body(null, 204);
  });

  app.post('/auth/email/verify/request', requireUser, async (c) => {
    const user = c.get('user');
    await sendVerificationEmail(deps, user, c.env.APP_URL);
    return c.body(null, 202);
  });

  app.post('/auth/email/verify/confirm', async (c) => {
    const { token } = await c.req.json<{ token: string }>();
    const record = await deps.db.consumeEmailVerificationToken(sha256(token));
    if (!record) return c.json({ error: 'invalid_or_expired_token' }, 400);
    await deps.db.markEmailVerified(record.userId);
    return c.body(null, 204);
  });

  app.get('/auth/me', requireUser, (c) => c.json(c.get('user')));

  return app;
}

async function issueTokens(
  c: { env: Env['Bindings'] },
  deps: { db: AuthRepository },
  user: { id: string; email: string; name: string | null; emailVerified: boolean; createdAt: Date },
): Promise<AuthResponse> {
  const now = Math.floor(Date.now() / 1000);
  const accessToken = await sign(
    {
      sub: user.id,
      email: user.email,
      emailVerified: user.emailVerified,
      iat: now,
      exp: now + ACCESS_TTL_SECONDS,
    },
    c.env.JWT_SECRET,
  );

  const refreshToken = newOpaqueToken();
  await deps.db.createSession({
    userId: user.id,
    tokenHash: sha256(refreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000),
  });

  return {
    user: toPublicUser(user),
    accessToken,
    refreshToken,
    accessTokenExpiresAt: new Date((now + ACCESS_TTL_SECONDS) * 1000).toISOString(),
  };
}

async function sendVerificationEmail(
  deps: { db: AuthRepository; mailer: Mailer },
  user: { id: string; email: string },
  appUrl: string,
) {
  const token = newOpaqueToken();
  await deps.db.createEmailVerificationToken({
    userId: user.id,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + EMAIL_VERIFY_TTL_SECONDS * 1000),
  });
  await deps.mailer.sendEmailVerification(user.email, `${appUrl}/verify?token=${token}`);
}

function toPublicUser(u: {
  id: string;
  email: string;
  name: string | null;
  emailVerified: boolean;
  createdAt: Date;
}): User {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    emailVerified: u.emailVerified,
    createdAt: u.createdAt.toISOString(),
  };
}

export const requireUser: import('hono').MiddlewareHandler<Env> = async (c, next) => {
  const header = c.req.header('authorization');
  if (!header?.startsWith('Bearer ')) return c.json({ error: 'unauthorized' }, 401);
  try {
    const payload = (await verify(header.slice(7), c.env.JWT_SECRET)) as {
      sub: string;
      email: string;
      emailVerified: boolean;
    };
    c.set('user', {
      id: payload.sub,
      email: payload.email,
      name: null,
      emailVerified: payload.emailVerified,
      createdAt: '',
    });
    await next();
  } catch {
    return c.json({ error: 'unauthorized' }, 401);
  }
};

export interface AuthRepository {
  findUserByEmail(email: string): Promise<DbUser | null>;
  findUserById(id: string): Promise<DbUser | null>;
  createUser(input: { email: string; name: string | null; passwordHash: string }): Promise<DbUser>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
  markEmailVerified(userId: string): Promise<void>;

  createSession(input: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>;
  findActiveSession(tokenHash: string): Promise<{ id: string; userId: string } | null>;
  revokeSession(id: string): Promise<void>;
  revokeSessionByTokenHash(tokenHash: string): Promise<void>;
  revokeAllSessions(userId: string): Promise<void>;

  createPasswordResetToken(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void>;
  consumePasswordResetToken(tokenHash: string): Promise<{ userId: string } | null>;

  createEmailVerificationToken(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void>;
  consumeEmailVerificationToken(tokenHash: string): Promise<{ userId: string } | null>;
}

export interface Mailer {
  sendPasswordReset(to: string, link: string): Promise<void>;
  sendEmailVerification(to: string, link: string): Promise<void>;
}

interface DbUser {
  id: string;
  email: string;
  name: string | null;
  passwordHash: string;
  emailVerified: boolean;
  createdAt: Date;
}
