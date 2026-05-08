-- auth-2fa-pack: 001_2fa_init.up.sql

ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE totp_secrets (
  user_id           UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  secret_ciphertext BYTEA NOT NULL,                  -- AES-256-GCM(secret)
  iv                BYTEA NOT NULL,
  auth_tag          BYTEA NOT NULL,
  pending           BOOLEAN NOT NULL DEFAULT TRUE,   -- true until /auth/2fa/verify succeeds
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  enabled_at        TIMESTAMPTZ
);

CREATE TABLE recovery_codes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash   TEXT NOT NULL,                          -- sha256(code)
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_recovery_codes_user_unused
  ON recovery_codes (user_id)
  WHERE used_at IS NULL;
