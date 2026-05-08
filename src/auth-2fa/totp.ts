// auth-2fa-pack reference: TOTP (RFC 6238) + AES-256-GCM secret-at-rest.

import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';

const STEP_SECONDS = 30;
const DIGITS = 6;
const WINDOW = 1; // accept ±1 step

/** RFC 4648 base32. */
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateBase32Secret(bytes = 20): string {
  const buf = randomBytes(bytes);
  let bits = 0, val = 0, out = '';
  for (const b of buf) {
    val = (val << 8) | b;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += ALPHABET[(val >> bits) & 0x1f];
    }
  }
  if (bits > 0) out += ALPHABET[(val << (5 - bits)) & 0x1f];
  return out;
}

export function base32Decode(s: string): Buffer {
  const cleaned = s.replace(/[\s=]/g, '').toUpperCase();
  let bits = 0, val = 0;
  const out: number[] = [];
  for (const c of cleaned) {
    const idx = ALPHABET.indexOf(c);
    if (idx < 0) throw new Error('invalid_base32');
    val = (val << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((val >> bits) & 0xff);
    }
  }
  return Buffer.from(out);
}

export function totpCode(secretBase32: string, atSeconds = Date.now() / 1000): string {
  const counter = Math.floor(atSeconds / STEP_SECONDS);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac('sha1', base32Decode(secretBase32)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 10 ** DIGITS).padStart(DIGITS, '0');
}

export function verifyTotp(secretBase32: string, code: string): boolean {
  const now = Date.now() / 1000;
  for (let w = -WINDOW; w <= WINDOW; w++) {
    if (totpCode(secretBase32, now + w * STEP_SECONDS) === code) return true;
  }
  return false;
}

export function otpauthUri(args: { issuer: string; account: string; secret: string }): string {
  const label = encodeURIComponent(`${args.issuer}:${args.account}`);
  const params = new URLSearchParams({
    secret: args.secret,
    issuer: args.issuer,
    algorithm: 'SHA1',
    digits: String(DIGITS),
    period: String(STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

// ---- secret-at-rest encryption ---------------------------------------------

export function encryptSecret(plain: string, keyBase64Url: string): { ciphertext: Buffer; iv: Buffer; authTag: Buffer } {
  const key = Buffer.from(keyBase64Url, 'base64url');
  if (key.length !== 32) throw new Error('TOTP_ENCRYPTION_KEY must be 32 bytes (base64url)');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return { ciphertext, iv, authTag: cipher.getAuthTag() };
}

export function decryptSecret(parts: { ciphertext: Buffer; iv: Buffer; authTag: Buffer }, keyBase64Url: string): string {
  const key = Buffer.from(keyBase64Url, 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', key, parts.iv);
  decipher.setAuthTag(parts.authTag);
  return Buffer.concat([decipher.update(parts.ciphertext), decipher.final()]).toString('utf8');
}

// ---- recovery codes --------------------------------------------------------

export function generateRecoveryCodes(n = 10): string[] {
  return Array.from({ length: n }, () => randomBytes(5).toString('hex')); // 10 hex chars
}

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
