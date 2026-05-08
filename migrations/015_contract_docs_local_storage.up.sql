-- agency-brain: 015_contract_docs_local_storage.up.sql
-- M4: hackathon scope keeps PDFs locally; full S3 presign via files-pack
-- is M5+. Make file_id nullable so contract docs can land before files-pack
-- is wired, and add a column for the extracted text (so we don't need to
-- re-run pdf-parse on every scan).

ALTER TABLE contract_docs ALTER COLUMN file_id DROP NOT NULL;
ALTER TABLE contract_docs ADD COLUMN IF NOT EXISTS extracted_text TEXT;
ALTER TABLE contract_docs ADD COLUMN IF NOT EXISTS local_path TEXT;
ALTER TABLE contract_docs ADD COLUMN IF NOT EXISTS file_size_bytes INTEGER;
