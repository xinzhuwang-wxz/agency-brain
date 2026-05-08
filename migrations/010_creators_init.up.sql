-- agency-brain: 010_creators_init.up.sql
-- Project entity: creators (Douyin influencers managed by an org).
-- Aligns with contracts/creators.yaml.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE creator_status AS ENUM ('active', 'paused', 'churned');
CREATE TYPE creator_source AS ENUM ('real', 'public_kol', 'synthetic');
CREATE TYPE risk_tier AS ENUM ('green', 'yellow', 'red');

CREATE TABLE creators (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id                UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  handle                TEXT NOT NULL,
  douyin_uid            TEXT NOT NULL,
  douyin_url            TEXT,
  category              TEXT,
  notes                 TEXT,
  followers             INTEGER,
  avg_engagement_rate   REAL,
  tier                  risk_tier,
  status                creator_status NOT NULL DEFAULT 'active',
  source                creator_source NOT NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ,
  UNIQUE (org_id, douyin_uid)
);

CREATE INDEX idx_creators_org_status   ON creators (org_id, status);
CREATE INDEX idx_creators_org_tier     ON creators (org_id, tier) WHERE tier IS NOT NULL;
CREATE INDEX idx_creators_org_category ON creators (org_id, category);

CREATE TABLE creator_metrics (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id               UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  captured_at              TIMESTAMPTZ NOT NULL,
  followers                INTEGER NOT NULL,
  followers_delta_7d       INTEGER,
  posts_30d                INTEGER NOT NULL,
  ad_posts_30d             INTEGER,
  engagement_rate          REAL NOT NULL,
  avg_views                INTEGER,
  avg_likes                INTEGER,
  avg_comments             INTEGER,
  topic_distribution       JSONB,
  UNIQUE (creator_id, captured_at)
);

CREATE INDEX idx_creator_metrics_creator_time
  ON creator_metrics (creator_id, captured_at DESC);

-- pgvector embeddings for creators (audience + style).
-- Doubao embedding-large is 4096 dims; HNSW max is 2000 — store as halfvec
-- to allow indexing, OR use ivfflat without dim cap. We pick ivfflat (cosine).
CREATE TABLE creator_embeddings (
  creator_id    UUID PRIMARY KEY REFERENCES creators(id) ON DELETE CASCADE,
  audience_emb  vector(1024),
  style_emb     vector(1024),
  model         TEXT NOT NULL,
  generated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_creator_embeddings_audience
  ON creator_embeddings USING ivfflat (audience_emb vector_cosine_ops) WITH (lists = 50);
CREATE INDEX idx_creator_embeddings_style
  ON creator_embeddings USING ivfflat (style_emb vector_cosine_ops) WITH (lists = 50);
