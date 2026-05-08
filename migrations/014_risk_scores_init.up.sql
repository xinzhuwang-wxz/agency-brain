-- agency-brain: 014_risk_scores_init.up.sql
-- Project entity: risk scores. Aligns with contracts/risk-scores.yaml.

CREATE TABLE risk_scores (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id        UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  window_days       INTEGER NOT NULL CHECK (window_days IN (30, 90)),
  score             REAL NOT NULL CHECK (score >= 0 AND score <= 1),
  tier              risk_tier NOT NULL,
  feature_snapshot  JSONB,
  reasons           JSONB NOT NULL,
  actions           JSONB NOT NULL,
  model             TEXT,
  computed_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_risk_scores_creator_time
  ON risk_scores (creator_id, computed_at DESC);
CREATE INDEX idx_risk_scores_tier
  ON risk_scores (tier);
