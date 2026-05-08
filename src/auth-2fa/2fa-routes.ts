// auth-2fa-pack reference: setup, verify, challenge, recovery codes, disable.

import { Hono } from 'hono';
import { sign, verify as verifyJwt } from 'hono/jwt';
import {
  generateBase32Secret, otpauthUri, verifyTotp,
  encryptSecret, decryptSecret,
  generateRecoveryCodes, sha256,
} from './totp';

const CHALLENGE_TTL_SECONDS = 5 * 60;
const MAX_CHALLENGE_ATTEMPTS = 5;

export interface TwoFaRepo {
  hasPending(userId: string): Promise<boolean>;
  isEnabled(userId: string): Promise<boolean>;
  putPendingSecret(userId: string, parts: { ciphertext: Buffer; iv: Buffer; authTag: Buffer }): Promise<void>;
  getSecret(userId: string): Promise<{ ciphertext: Buffer; iv: Buffer; authTag: Buffer; pending: boolean } | null>;
  enable(userId: string): Promise<void>;
  disable(userId: string): Promise<void>;

  replaceRecoveryCodes(userId: string, hashes: string[]): Promise<void>;
  consumeRecoveryCode(userId: string, codeHash: string): Promise<boolean>;
}

export interface AuthRepoSubset {
  findUserById(id: string): Promise<{ id: string; email: string } | null>;
  verifyPassword(userId: string, password: string): Promise<boolean>;
}

export interface SessionIssuer {
  issueSession(userId: string): Promise<{
    accessToken: string;
    refreshToken: string;
    accessTokenExpiresAt: string;
  }>;
}

export function twoFaRoutes(deps: {
  repo: TwoFaRepo;
  authRepo: AuthRepoSubset;
  sessions: SessionIssuer;
  jwtSecret: string;
  encKey: string;
  issuer: string;
}) {
  const app = new Hono<{ Variables: { user: { id: string; email: string } } }>();

  app.post('/auth/2fa/setup', async (c) => {
    const user = c.get('user');
    if (await deps.repo.isEnabled(user.id)) return c.json({ error: 'already_enabled' }, 409);
    const secret = generateBase32Secret();
    await deps.repo.putPendingSecret(user.id, encryptSecret(secret, deps.encKey));
    return c.json({
      secret,
      otpauthUri: otpauthUri({ issuer: deps.issuer, account: user.email, secret }),
    });
  });

  app.post('/auth/2fa/verify', async (c) => {
    const user = c.get('user');
    const { code } = await c.req.json<{ code: string }>();
    const stored = await deps.repo.getSecret(user.id);
    if (!stored || !stored.pending) return c.json({ error: 'no_pending_setup' }, 400);
    const secret = decryptSecret(stored, deps.encKey);
    if (!verifyTotp(secret, code)) return c.json({ error: 'invalid_code' }, 400);
    await deps.repo.enable(user.id);

    const codes = generateRecoveryCodes();
    await deps.repo.replaceRecoveryCodes(user.id, codes.map(sha256));
    return c.json({ codes });
  });

  app.post('/auth/2fa/challenge', async (c) => {
    const { challengeToken, code } = await c.req.json<{ challengeToken: string; code: string }>();
    let payload: { sub: string; purpose: string; attempts?: number };
    try {
      payload = (await verifyJwt(challengeToken, deps.jwtSecret)) as typeof payload;
    } catch {
      return c.json({ error: 'invalid_challenge' }, 401);
    }
    if (payload.purpose !== '2fa') return c.json({ error: 'invalid_challenge' }, 401);

    const stored = await deps.repo.getSecret(payload.sub);
    if (!stored || stored.pending) return c.json({ error: 'invalid_challenge' }, 401);

    let ok = false;
    if (/^\d{6}$/.test(code)) {
      ok = verifyTotp(decryptSecret(stored, deps.encKey), code);
    } else {
      ok = await deps.repo.consumeRecoveryCode(payload.sub, sha256(code));
    }
    if (!ok) {
      // Attempt counter would normally come from a DB row keyed on the challenge token's jti.
      // Reference impl keeps it simple; production should track.
      return c.json({ error: 'invalid_code' }, 401);
    }

    return c.json(await deps.sessions.issueSession(payload.sub));
  });

  app.post('/auth/2fa/recovery-codes', async (c) => {
    const user = c.get('user');
    const { code } = await c.req.json<{ code: string }>();
    const stored = await deps.repo.getSecret(user.id);
    if (!stored || stored.pending) return c.json({ error: 'not_enabled' }, 400);
    if (!verifyTotp(decryptSecret(stored, deps.encKey), code)) return c.json({ error: 'invalid_code' }, 401);
    const codes = generateRecoveryCodes();
    await deps.repo.replaceRecoveryCodes(user.id, codes.map(sha256));
    return c.json({ codes });
  });

  app.delete('/auth/2fa', async (c) => {
    const user = c.get('user');
    const body = await c.req.json<{ password?: string; code?: string }>();
    if (body.code) {
      const stored = await deps.repo.getSecret(user.id);
      if (!stored || stored.pending || !verifyTotp(decryptSecret(stored, deps.encKey), body.code)) {
        return c.json({ error: 'invalid_code' }, 401);
      }
    } else if (body.password) {
      if (!(await deps.authRepo.verifyPassword(user.id, body.password))) {
        return c.json({ error: 'invalid_password' }, 401);
      }
    } else {
      return c.json({ error: 'reauth_required' }, 401);
    }
    await deps.repo.disable(user.id);
    return c.body(null, 204);
  });

  return app;
}

/** Helper for the auth-pack login route to mint a 2FA challenge token instead of a session. */
export async function mintChallengeToken(jwtSecret: string, userId: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return sign(
    { sub: userId, purpose: '2fa', iat: now, exp: now + CHALLENGE_TTL_SECONDS },
    jwtSecret,
  );
}

void MAX_CHALLENGE_ATTEMPTS;
