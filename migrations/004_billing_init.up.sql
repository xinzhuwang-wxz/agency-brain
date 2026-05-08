-- billing-pack: 001_billing_init.up.sql
-- Per-billing-scope (user_id when no multitenancy, org_id when multitenancy installed).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE customers (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_kind         TEXT NOT NULL CHECK (scope_kind IN ('user','org')),
  scope_id           UUID NOT NULL,
  stripe_customer_id TEXT NOT NULL UNIQUE,
  email              TEXT NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (scope_kind, scope_id)
);

CREATE TABLE subscriptions (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id            UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  stripe_subscription_id TEXT NOT NULL UNIQUE,
  plan_code              TEXT NOT NULL,
  status                 TEXT NOT NULL CHECK (status IN
                          ('active','trialing','past_due','canceled','unpaid','incomplete')),
  current_period_end     TIMESTAMPTZ,
  cancel_at_period_end   BOOLEAN NOT NULL DEFAULT false,
  last4                  TEXT,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_subscriptions_customer ON subscriptions (customer_id);
CREATE INDEX idx_subscriptions_active
  ON subscriptions (customer_id)
  WHERE status IN ('active','trialing');

-- Idempotency table: insert event id; on conflict, skip processing.
CREATE TABLE billing_events (
  id            TEXT PRIMARY KEY,             -- Stripe event id (evt_...)
  type          TEXT NOT NULL,
  received_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at  TIMESTAMPTZ
);
