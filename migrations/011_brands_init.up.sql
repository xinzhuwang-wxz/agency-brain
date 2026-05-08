-- agency-brain: 011_brands_init.up.sql
-- Project entity: brands. Aligns with contracts/brands.yaml.

CREATE TYPE budget_band AS ENUM ('low', 'mid', 'high', 'premium');

CREATE TABLE brands (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  industry         TEXT,
  target_audience  TEXT,
  budget_band      budget_band,
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ,
  UNIQUE (org_id, name)
);

CREATE INDEX idx_brands_org ON brands (org_id);
