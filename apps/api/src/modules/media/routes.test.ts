import { ApiErrorSchema, UploadUrlResponseSchema } from '@nsbe/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildApp } from '../../app';
import type { User } from '../../generated/prisma/client';
import { TEST_CONFIG } from '../../test-config';
import { installFakeDb } from '../../test-fake-db';
import { ACCESS_TOKEN_COOKIE } from '../auth/cookies';
import { UPLOAD_URL_EXPIRES_IN_SECONDS } from './service';

const OFFICER: User = {
  id: 2,
  email: 'officer@example.com',
  name: 'Officer',
  passwordHash: '$argon2id$not-used-here',
  role: 'USER',
  mustChangePassword: false,
  isActive: true,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

const MIB = 1024 * 1024;
const KEY_PATTERN = /^media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(\w+)$/;

describe('POST /api/admin/media/upload-url', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeEach(async () => {
    app = await buildApp(TEST_CONFIG);
    await app.ready();
    installFakeDb(app.prisma, [OFFICER]);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  function requestUploadUrl(payload: object, user: User | null = OFFICER) {
    return app.inject({
      method: 'POST',
      url: '/api/admin/media/upload-url',
      payload,
      cookies: user
        ? { [ACCESS_TOKEN_COOKIE]: app.jwt.sign({ sub: String(user.id), role: user.role }) }
        : {},
    });
  }

  function errorCode(res: { json: () => unknown }) {
    return ApiErrorSchema.parse(res.json()).error.code;
  }

  it('rejects a caller who is not logged in', async () => {
    const res = await requestUploadUrl({ mime: 'image/jpeg', size: 1000 }, null);

    expect(res.statusCode).toBe(401);
  });

  it('signs a short-lived PUT for a new key in the bucket', async () => {
    const res = await requestUploadUrl({ mime: 'image/jpeg', size: 1234 });

    expect(res.statusCode).toBe(200);
    const body = UploadUrlResponseSchema.parse(res.json());
    expect(body.s3Key).toMatch(KEY_PATTERN);
    expect(body.s3Key.endsWith('.jpg')).toBe(true);
    expect(body.expiresInSeconds).toBe(UPLOAD_URL_EXPIRES_IN_SECONDS);

    const url = new URL(body.uploadUrl);
    expect(url.origin).toBe(TEST_CONFIG.S3_ENDPOINT);
    expect(url.pathname).toBe(`/${TEST_CONFIG.S3_BUCKET}/${body.s3Key}`);
    expect(url.searchParams.get('X-Amz-Expires')).toBe(String(UPLOAD_URL_EXPIRES_IN_SECONDS));
    expect(url.searchParams.get('x-id')).toBe('PutObject');
  });

  it('signs the content type and size, so the upload must match what was asked for', async () => {
    const res = await requestUploadUrl({ mime: 'video/mp4', size: 50 * MIB });

    const url = new URL(UploadUrlResponseSchema.parse(res.json()).uploadUrl);
    const signed = url.searchParams.get('X-Amz-SignedHeaders')?.split(';');
    expect(signed).toEqual(expect.arrayContaining(['content-type', 'content-length']));
  });

  it('never leaks the secret key into the URL', async () => {
    const res = await requestUploadUrl({ mime: 'image/png', size: 1000 });

    expect(res.body).not.toContain(TEST_CONFIG.S3_SECRET_ACCESS_KEY);
  });

  it('gives every request a different key', async () => {
    const first = await requestUploadUrl({ mime: 'image/webp', size: 1000 });
    const second = await requestUploadUrl({ mime: 'image/webp', size: 1000 });

    const keys = [first, second].map((res) => UploadUrlResponseSchema.parse(res.json()).s3Key);
    expect(keys[0]).not.toBe(keys[1]);
  });

  it('ignores a key chosen by the client', async () => {
    const res = await requestUploadUrl({
      mime: 'image/png',
      size: 1000,
      s3Key: 'media/hero.png',
    });

    expect(res.statusCode).toBe(200);
    const { s3Key } = UploadUrlResponseSchema.parse(res.json());
    expect(s3Key).toMatch(KEY_PATTERN);
    expect(s3Key.endsWith('.png')).toBe(true);
  });

  it.each(['image/gif', 'image/svg+xml', 'text/html', 'application/pdf', 'toString'])(
    'rejects a file type outside the allow-list (%s)',
    async (mime) => {
      const res = await requestUploadUrl({ mime, size: 1000 });

      expect(res.statusCode).toBe(400);
      expect(errorCode(res)).toBe('UNSUPPORTED_MEDIA_TYPE');
    },
  );

  it('accepts an image at exactly its size limit', async () => {
    const res = await requestUploadUrl({ mime: 'image/jpeg', size: 10 * MIB });

    expect(res.statusCode).toBe(200);
  });

  it('rejects an image over its size limit', async () => {
    const res = await requestUploadUrl({ mime: 'image/jpeg', size: 10 * MIB + 1 });

    expect(res.statusCode).toBe(400);
    expect(errorCode(res)).toBe('FILE_TOO_LARGE');
  });

  it('allows a video larger than the image limit, up to its own limit', async () => {
    const ok = await requestUploadUrl({ mime: 'video/mp4', size: 100 * MIB });
    const tooBig = await requestUploadUrl({ mime: 'video/mp4', size: 100 * MIB + 1 });

    expect(ok.statusCode).toBe(200);
    expect(tooBig.statusCode).toBe(400);
    expect(errorCode(tooBig)).toBe('FILE_TOO_LARGE');
  });

  it.each([
    { mime: 'image/jpeg', size: 0 },
    { mime: 'image/jpeg', size: 1.5 },
    { mime: 'image/jpeg' },
    { size: 1000 },
  ])('rejects a malformed body (%o)', async (payload) => {
    const res = await requestUploadUrl(payload);

    expect(res.statusCode).toBe(400);
    expect(errorCode(res)).toBe('VALIDATION_ERROR');
  });
});
