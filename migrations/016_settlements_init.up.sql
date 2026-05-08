-- agency-brain: 016_settlements_init.up.sql
-- M5 module 5: monthly commission settlement rows + anomaly detection.
-- One row per (creator, month). amount_yuan is integer for simplicity
-- (demo amounts are whole-Yuan).

CREATE TABLE settlements (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id             UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  creator_id         UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  month              DATE NOT NULL,                        -- first day of the month
  amount_yuan        INTEGER NOT NULL CHECK (amount_yuan >= 0),
  anomaly_score      REAL,                                  -- |z| over creator's history (NULL if not computed)
  anomaly_explanation TEXT,                                 -- short Chinese rationale
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, creator_id, month)
);

CREATE INDEX idx_settlements_org_month
  ON settlements (org_id, month DESC);
CREATE INDEX idx_settlements_org_anomaly
  ON settlements (org_id, anomaly_score DESC NULLS LAST)
  WHERE anomaly_score IS NOT NULL;
