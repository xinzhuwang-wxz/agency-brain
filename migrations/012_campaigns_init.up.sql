-- agency-brain: 012_campaigns_init.up.sql
-- Project entity: campaigns + match results. Aligns with contracts/campaigns.yaml.

CREATE TYPE campaign_status AS ENUM ('draft', 'matched', 'archived');

CREATE TABLE campaigns (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  brand_id     UUID NOT NULL REFERENCES brands(id) ON DELETE RESTRICT,
  title        TEXT,
  brief_text   TEXT NOT NULL,
  extracted    JSONB,
  status       campaign_status NOT NULL DEFAULT 'draft',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ
);

CREATE INDEX idx_campaigns_org_brand ON campaigns (org_id, brand_id);
CREATE INDEX idx_campaigns_org_status ON campaigns (org_id, status);

CREATE TABLE campaign_matches (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id     UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  generated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  candidates      JSONB NOT NULL
);

CREATE INDEX idx_campaign_matches_campaign_time
  ON campaign_matches (campaign_id, generated_at DESC);
