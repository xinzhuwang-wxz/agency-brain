-- multitenancy-pack: 001_multitenancy_init.up.sql
-- Depends on auth-pack: references users(id).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE organizations (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL,
  slug       TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_orgs_active ON organizations (slug) WHERE deleted_at IS NULL;

CREATE TABLE memberships (
  org_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL,                       -- intentionally not constrained; role hierarchy lives in code
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, user_id)
);

CREATE INDEX idx_memberships_user ON memberships (user_id);

-- Every org has at least one owner. Enforced at app level — see assertNotLastOwner().
-- A partial unique index would be too strict (multiple owners are fine).

CREATE TABLE invitations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email       CITEXT NOT NULL,
  role        TEXT NOT NULL,
  token_hash  TEXT NOT NULL UNIQUE,               -- sha256(random 32 bytes)
  invited_by  UUID NOT NULL REFERENCES users(id),
  expires_at  TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_invitations_org_pending
  ON invitations (org_id)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE UNIQUE INDEX idx_invitations_email_per_org_pending
  ON invitations (org_id, email)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;
