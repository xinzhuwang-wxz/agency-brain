// files-pack reference: presigned upload + download via @aws-sdk/client-s3.

import { Hono } from 'hono';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import type { FileMeta, PresignedUpload } from '../generated/files-types';

const ALLOWED_CONTENT_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

const PRESIGN_TTL_SECONDS = 300; // 5 min

export interface FilesRepo {
  insertPending(input: {
    ownerUserId: string;
    orgId: string | null;
    key: string;
    filename: string;
    contentType: string;
    sizeBytes: number;
  }): Promise<FileMeta>;
  markUploaded(id: string, ownerUserId: string): Promise<FileMeta | null>;
  findById(id: string): Promise<(FileMeta & { key: string; ownerUserId: string; orgId: string | null }) | null>;
  softDelete(id: string, ownerUserId: string): Promise<boolean>;
}

export function filesRoutes(deps: {
  repo: FilesRepo;
  bucket: string;
  s3: S3Client;
  maxSizeBytes: number;
  /** Returns true if the caller is allowed to access the file. */
  canAccess: (
    caller: { userId: string; orgId: string | null },
    file: { ownerUserId: string; orgId: string | null },
  ) => boolean;
}) {
  const app = new Hono<{ Variables: { user: { id: string }; org?: { id: string } } }>();

  app.post('/files/uploads', async (c) => {
    const body = await c.req.json<{ filename: string; contentType: string; sizeBytes: number }>();
    if (!ALLOWED_CONTENT_TYPES.has(body.contentType)) {
      return c.json({ error: 'content_type_not_allowed' }, 415);
    }
    if (body.sizeBytes > deps.maxSizeBytes) {
      return c.json({ error: 'too_large' }, 413);
    }

    const user = c.get('user');
    const org = c.get('org');
    const id = randomUUID();
    const key = buildKey(id, body.filename);
    const meta = await deps.repo.insertPending({
      ownerUserId: user.id,
      orgId: org?.id ?? null,
      key,
      filename: body.filename,
      contentType: body.contentType,
      sizeBytes: body.sizeBytes,
    });

    const cmd = new PutObjectCommand({
      Bucket: deps.bucket,
      Key: key,
      ContentType: body.contentType,
      ContentLength: body.sizeBytes,
    });
    const uploadUrl = await getSignedUrl(deps.s3, cmd, { expiresIn: PRESIGN_TTL_SECONDS });
    const expiresAt = new Date(Date.now() + PRESIGN_TTL_SECONDS * 1000).toISOString();

    const res: PresignedUpload = {
      id: meta.id,
      uploadUrl,
      headers: { 'Content-Type': body.contentType },
      expiresAt,
    };
    return c.json(res);
  });

  app.post('/files/uploads/:id/complete', async (c) => {
    const id = c.req.param('id');
    const user = c.get('user');
    const meta = await deps.repo.markUploaded(id, user.id);
    if (!meta) return c.json({ error: 'not_found_or_not_pending' }, 404);
    return c.json(meta);
  });

  app.get('/files/:id', async (c) => {
    const id = c.req.param('id');
    const file = await deps.repo.findById(id);
    if (!file) return c.json({ error: 'not_found' }, 404);

    const user = c.get('user');
    const org = c.get('org');
    if (!deps.canAccess({ userId: user.id, orgId: org?.id ?? null }, file)) {
      return c.json({ error: 'forbidden' }, 403);
    }

    const cmd = new GetObjectCommand({ Bucket: deps.bucket, Key: file.key });
    const downloadUrl = await getSignedUrl(deps.s3, cmd, { expiresIn: PRESIGN_TTL_SECONDS });
    return c.json({ ...stripInternal(file), downloadUrl });
  });

  app.delete('/files/:id', async (c) => {
    const id = c.req.param('id');
    const user = c.get('user');
    const file = await deps.repo.findById(id);
    if (!file) return c.json({ error: 'not_found' }, 404);
    if (file.ownerUserId !== user.id) return c.json({ error: 'forbidden' }, 403);

    await deps.s3.send(new DeleteObjectCommand({ Bucket: deps.bucket, Key: file.key }));
    await deps.repo.softDelete(id, user.id);
    return c.body(null, 204);
  });

  return app;
}

function buildKey(id: string, filename: string): string {
  // The id is the basename; user-supplied filename is metadata only.
  const ext = filename.split('.').pop()?.replace(/[^a-z0-9]/gi, '').slice(0, 8) ?? '';
  return ext ? `uploads/${id}.${ext}` : `uploads/${id}`;
}

function stripInternal<T extends { key?: string; ownerUserId?: string; orgId?: string | null }>(f: T): Omit<T, 'key' | 'ownerUserId' | 'orgId'> {
  const { key, ownerUserId, orgId, ...rest } = f;
  void key; void ownerUserId; void orgId;
  return rest;
}
