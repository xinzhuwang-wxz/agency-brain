-- agency-brain: 015_contract_docs_local_storage.down.sql

ALTER TABLE contract_docs DROP COLUMN IF EXISTS file_size_bytes;
ALTER TABLE contract_docs DROP COLUMN IF EXISTS local_path;
ALTER TABLE contract_docs DROP COLUMN IF EXISTS extracted_text;
-- Cannot safely re-add NOT NULL on file_id without backfill; leave nullable.
