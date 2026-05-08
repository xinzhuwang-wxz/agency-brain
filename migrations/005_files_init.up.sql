-- files-pack: 001_files_init.up.sql

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE files (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  org_id          UUID,                                     -- nullable so this pack can be used without multitenancy
  key             TEXT NOT NULL UNIQUE,                     -- opaque S3 path; do NOT expose externally
  filename        TEXT NOT NULL,
  content_type    TEXT NOT NULL,
  size_bytes      BIGINT NOT NULL,
  status          TEXT NOT NULL CHECK (status IN
                    ('pending','uploaded','scanned_clean','scanned_quarantined','deleted'))
                  DEFAULT 'pending',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  uploaded_at     TIMESTAMPTZ,
  scanned_at      TIMESTAMPTZ,
  deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_files_owner ON files (owner_user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_files_org   ON files (org_id)        WHERE org_id IS NOT NULL AND deleted_at IS NULL;

-- Reaper helper: pending uploads older than 1h
CREATE INDEX idx_files_pending_reap
  ON files (created_at)
  WHERE status = 'pending';
