// audit-pack reference: record() helper. Call inside the same DB transaction
// as the business write you are auditing. Keep payloads small (16 KiB cap per side).

const PII_KEYS = new Set([
  'password',
  'password_hash',
  'passwordhash',
  'token',
  'access_token',
  'accesstoken',
  'refresh_token',
  'refreshtoken',
  'secret',
  'authorization',
  'cookie',
  'set-cookie',
  'api_key',
  'apikey',
]);

const MAX_BYTES_PER_SIDE = 16 * 1024;

export interface AuditTx {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export interface AuditRecordInput {
  actorUserId: string;
  action: string;                // dot-namespaced: "user.suspend", "subscription.cancel"
  targetType?: string | null;
  targetId?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  requestId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
}

export async function record(tx: AuditTx, input: AuditRecordInput): Promise<{ id: string }> {
  const before = capSize(redact(input.before ?? null));
  const after = capSize(redact(input.after ?? null));
  const r = await tx.query<{ id: string }>(
    `INSERT INTO audit_log
       (actor_user_id, action, target_type, target_id, before, after, request_id, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id`,
    [
      input.actorUserId,
      input.action,
      input.targetType ?? null,
      input.targetId ?? null,
      before === null ? null : JSON.stringify(before),
      after === null ? null : JSON.stringify(after),
      input.requestId ?? null,
      input.ip ?? null,
      input.userAgent ?? null,
    ],
  );
  return r.rows[0];
}

function redact(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(redact);
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      out[k] = PII_KEYS.has(k.toLowerCase()) ? '[REDACTED]' : redact(val);
    }
    return out;
  }
  return v;
}

function capSize(v: unknown): unknown {
  if (v === null) return null;
  const s = JSON.stringify(v);
  if (Buffer.byteLength(s, 'utf8') <= MAX_BYTES_PER_SIDE) return v;
  return { __truncated: true, __originalBytes: Buffer.byteLength(s, 'utf8') };
}
