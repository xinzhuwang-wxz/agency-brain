-- agency-brain: 013_contract_docs_init.up.sql
-- Project entity: contract documents (legal PDFs scanned for risk).
-- Aligns with contracts/contracts-doc.yaml. Uses files-pack for blob storage.

CREATE TYPE contract_doc_status AS ENUM ('uploaded', 'scanning', 'scanned', 'failed');
CREATE TYPE risk_level AS ENUM ('low', 'medium', 'high');

CREATE TABLE contract_docs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  creator_id   UUID REFERENCES creators(id) ON DELETE SET NULL,
  brand_id     UUID REFERENCES brands(id) ON DELETE SET NULL,
  file_id      UUID NOT NULL REFERENCES files(id) ON DELETE RESTRICT,
  title        TEXT,
  page_count   INTEGER,
  status       contract_doc_status NOT NULL DEFAULT 'uploaded',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  scanned_at   TIMESTAMPTZ
);

CREATE INDEX idx_contract_docs_org           ON contract_docs (org_id);
CREATE INDEX idx_contract_docs_org_status    ON contract_docs (org_id, status);
CREATE INDEX idx_contract_docs_creator       ON contract_docs (creator_id) WHERE creator_id IS NOT NULL;

CREATE TABLE contract_scans (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_id        UUID NOT NULL REFERENCES contract_docs(id) ON DELETE CASCADE,
  scanned_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  model         TEXT NOT NULL,
  overall_risk  risk_level NOT NULL,
  clauses       JSONB NOT NULL,
  UNIQUE (doc_id, scanned_at)
);
