-- audit-pack: 001_audit_init.up.sql

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE audit_log (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID NOT NULL REFERENCES users(id),
  action        TEXT NOT NULL,
  target_type   TEXT,
  target_id     TEXT,
  before        JSONB,
  after         JSONB,
  request_id    TEXT,
  ip            INET,
  user_agent    TEXT,
  occurred_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_actor    ON audit_log (actor_user_id, occurred_at DESC);
CREATE INDEX idx_audit_action   ON audit_log (action, occurred_at DESC);
CREATE INDEX idx_audit_target   ON audit_log (target_type, target_id, occurred_at DESC);
CREATE INDEX idx_audit_recent   ON audit_log (occurred_at DESC);

-- Append-only enforcement is at the role level, not the table level. Run once after
-- migrations under a DB superuser:
--
--   REVOKE UPDATE, DELETE ON audit_log FROM <app_role>;
--
-- This file does not run that REVOKE because the migration role is typically the
-- same role the app uses; revoking would block migration rollback. The README and
-- CLAUDE.md.snippet make the post-migration step explicit.
