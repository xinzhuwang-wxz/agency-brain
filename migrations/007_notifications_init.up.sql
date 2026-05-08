-- notifications-pack: 001_notifications_init.up.sql

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE email_outbox (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template            TEXT NOT NULL,
  recipient           TEXT NOT NULL,
  vars                JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key     TEXT NOT NULL UNIQUE,

  status              TEXT NOT NULL CHECK (status IN
                        ('pending','sending','sent','delivered','failed','bounced','complained'))
                      DEFAULT 'pending',
  attempts            INTEGER NOT NULL DEFAULT 0,
  next_attempt_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_error          TEXT,

  provider_message_id TEXT,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at             TIMESTAMPTZ,
  delivered_at        TIMESTAMPTZ
);

-- Worker drain query: pending or retry-due, oldest first.
CREATE INDEX idx_email_outbox_drain
  ON email_outbox (next_attempt_at)
  WHERE status IN ('pending','sending');

-- Lookups for "did user X get email Y" — recipient is reasonably selective.
CREATE INDEX idx_email_outbox_recipient ON email_outbox (recipient);

-- Provider webhook lookups by their message ID.
CREATE INDEX idx_email_outbox_provider_msg
  ON email_outbox (provider_message_id)
  WHERE provider_message_id IS NOT NULL;
