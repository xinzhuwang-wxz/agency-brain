-- gdpr-pack: 001_gdpr_init.up.sql

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE data_export_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id),
  status        TEXT NOT NULL CHECK (status IN ('pending','ready','failed','expired')) DEFAULT 'pending',
  requested_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  ready_at      TIMESTAMPTZ,
  expires_at    TIMESTAMPTZ,
  file_id       UUID,                                        -- references files(id) when files-pack present
  error         TEXT
);

CREATE INDEX idx_export_pending ON data_export_requests (status, requested_at) WHERE status = 'pending';
CREATE INDEX idx_export_user    ON data_export_requests (user_id, requested_at DESC);

CREATE TABLE erasure_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id),
  status        TEXT NOT NULL CHECK (status IN ('scheduled','canceled','completed')) DEFAULT 'scheduled',
  requested_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  scheduled_for TIMESTAMPTZ NOT NULL,
  canceled_at   TIMESTAMPTZ,
  completed_at  TIMESTAMPTZ
);

CREATE INDEX idx_erasure_due ON erasure_requests (scheduled_for) WHERE status = 'scheduled';

-- A single row per user; consent state.
CREATE TABLE consents (
  user_id    UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  analytics  BOOLEAN NOT NULL DEFAULT FALSE,
  marketing  BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
