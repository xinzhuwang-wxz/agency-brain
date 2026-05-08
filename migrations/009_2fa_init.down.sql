-- auth-2fa-pack: 001_2fa_init.down.sql

DROP TABLE IF EXISTS recovery_codes;
DROP TABLE IF EXISTS totp_secrets;
ALTER TABLE users DROP COLUMN IF EXISTS totp_enabled;
