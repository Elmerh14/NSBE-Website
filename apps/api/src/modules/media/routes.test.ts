import { DeleteObjectCommand, HeadObjectCommand, S3ServiceException } from '@aws-sdk/client-s3';
import {
  ApiErrorSchema,
  MediaListResponseSchema,
  MediaResponseSchema,
  UploadUrlResponseSchema,
} from '@nsbe/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildApp } from '../../app';
import type { Media, User } from '../../generated/prisma/client';
import { Prisma } from '../../generated/prisma/client';
import { TEST_CONFIG } from '../../test-config';
import { installFakeDb } from '../../test-fake-db';
import { ACCESS_TOKEN_COOKIE } from '../auth/cookies';
import { MEDIA_URL_EXPIRES_IN_SECONDS } from './media-url';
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
    const res = await requestUploadUrl({ mime: 'video/mp4', size: 20 * MIB });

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
    const ok = await requestUploadUrl({ mime: 'video/mp4', size: 25 * MIB });
    const tooBig = await requestUploadUrl({ mime: 'video/mp4', size: 25 * MIB + 1 });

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

// In-memory stand-ins for the media table and the bucket, for the save and delete routes.
type FakeStorage = {
  rows: (Media & { uses: number; heroUses?: number })[];
  // Files in the bucket, by key.
  files: Map<string, { ContentType: string; ContentLength: number }>;
  deletedKeys: string[];
  failFileDelete: boolean;
  failCreateAsDuplicate: boolean;
  failUpdateAsMissing: boolean;
  failDeleteAsInUse: boolean;
};

function installFakeStorage(app: Awaited<ReturnType<typeof buildApp>>): FakeStorage {
  const store: FakeStorage = {
    rows: [],
    files: new Map(),
    deletedKeys: [],
    failFileDelete: false,
    failCreateAsDuplicate: false,
    failUpdateAsMissing: false,
    failDeleteAsInUse: false,
  };
  let nextId = 1;

  vi.spyOn(app.prisma.media, 'findUnique').mockImplementation((({
    where,
    select,
  }: {
    where: { id?: number; s3Key?: string };
    select?: { _count?: unknown };
  }) => {
    const row = store.rows.find((r) =>
      where.id === undefined ? r.s3Key === where.s3Key : r.id === where.id,
    );
    if (!row) return Promise.resolve(null);
    return Promise.resolve(
      select?._count
        ? { ...row, _count: { leadershipMembers: row.uses, heroes: row.heroUses ?? 0 } }
        : { ...row },
    );
  }) as never);

  vi.spyOn(app.prisma.media, 'create').mockImplementation((({
    data,
  }: {
    data: Omit<Media, 'id' | 'createdAt' | 'updatedAt'>;
  }) => {
    if (store.failCreateAsDuplicate) {
      return Promise.reject(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
    }
    const now = new Date('2026-12-21T12:00:00Z');
    const media: Media = { id: nextId++, createdAt: now, updatedAt: now, ...data };
    store.rows.push({ ...media, uses: 0 });
    return Promise.resolve(media);
  }) as never);

  vi.spyOn(app.prisma.media, 'findMany').mockImplementation((({
    where,
    skip,
    take,
  }: {
    where: { type?: string };
    skip: number;
    take: number;
  }) => {
    const rows = store.rows
      .filter((r) => !where.type || r.type === where.type)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);
    return Promise.resolve(rows.slice(skip, skip + take));
  }) as never);

  vi.spyOn(app.prisma.media, 'count').mockImplementation((({
    where,
  }: {
    where: { type?: string };
  }) =>
    Promise.resolve(
      store.rows.filter((r) => !where.type || r.type === where.type).length,
    )) as never);

  vi.spyOn(app.prisma.media, 'update').mockImplementation((({
    where,
    data,
  }: {
    where: { id: number };
    data: Partial<Media>;
  }) => {
    const row = store.rows.find((r) => r.id === where.id);
    if (!row || store.failUpdateAsMissing) {
      return Promise.reject(
        new Prisma.PrismaClientKnownRequestError('Record not found', {
          code: 'P2025',
          clientVersion: 'test',
        }),
      );
    }
    Object.assign(row, data);
    return Promise.resolve({ ...row });
  }) as never);

  vi.spyOn(app.prisma.media, 'delete').mockImplementation((({
    where,
  }: {
    where: { id: number };
  }) => {
    if (store.failDeleteAsInUse) {
      return Promise.reject(
        new Prisma.PrismaClientKnownRequestError('Foreign key constraint failed', {
          code: 'P2003',
          clientVersion: 'test',
        }),
      );
    }
    store.rows = store.rows.filter((r) => r.id !== where.id);
    return Promise.resolve({});
  }) as never);

  vi.spyOn(app.s3.client, 'send').mockImplementation(((command: unknown) => {
    if (command instanceof HeadObjectCommand) {
      const file = store.files.get(command.input.Key ?? '');
      if (!file) {
        return Promise.reject(
          new S3ServiceException({
            name: 'NotFound',
            $fault: 'client',
            $metadata: { httpStatusCode: 404 },
          }),
        );
      }
      return Promise.resolve({ ...file });
    }
    if (command instanceof DeleteObjectCommand) {
      if (store.failFileDelete) return Promise.reject(new Error('Filebase is down'));
      store.deletedKeys.push(command.input.Key ?? '');
      return Promise.resolve({});
    }
    return Promise.reject(new Error('Unexpected S3 command'));
  }) as never);

  return store;
}

const KEY = 'media/0b7c6f0e-8d0a-4c49-9a52-3f1b7d2e9c11.jpg';

describe('saving and deleting media', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let store: FakeStorage;

  beforeEach(async () => {
    app = await buildApp(TEST_CONFIG);
    await app.ready();
    installFakeDb(app.prisma, [OFFICER]);
    store = installFakeStorage(app);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  function auth(user: User | null): Record<string, string> {
    return user
      ? { [ACCESS_TOKEN_COOKIE]: app.jwt.sign({ sub: String(user.id), role: user.role }) }
      : {};
  }

  function save(payload: object, user: User | null = OFFICER) {
    return app.inject({ method: 'POST', url: '/api/admin/media', payload, cookies: auth(user) });
  }

  function remove(id: number | string, user: User | null = OFFICER) {
    return app.inject({
      method: 'DELETE',
      url: `/api/admin/media/${String(id)}`,
      cookies: auth(user),
    });
  }

  function errorCode(res: { json: () => unknown }) {
    return ApiErrorSchema.parse(res.json()).error.code;
  }

  function addRow(overrides: Partial<FakeStorage['rows'][number]> = {}) {
    const now = new Date('2026-12-01T00:00:00Z');
    const row = {
      id: 7,
      s3Key: KEY,
      type: 'IMAGE' as const,
      mime: 'image/jpeg',
      width: null,
      height: null,
      alt: null,
      uploadedById: OFFICER.id,
      createdAt: now,
      updatedAt: now,
      uses: 0,
      ...overrides,
    };
    store.rows.push(row);
    return row;
  }

  describe('POST /api/admin/media', () => {
    it('rejects a caller who is not logged in', async () => {
      const res = await save({ s3Key: KEY }, null);

      expect(res.statusCode).toBe(401);
    });

    it('saves an uploaded file, taking its type from Filebase, not the browser', async () => {
      store.files.set(KEY, { ContentType: 'image/jpeg', ContentLength: 1234 });

      const res = await save({ s3Key: KEY, width: 800, height: 600, alt: '  Spring gala  ' });

      expect(res.statusCode).toBe(201);
      const { media } = MediaResponseSchema.parse(res.json());
      expect(media).toMatchObject({
        s3Key: KEY,
        type: 'IMAGE',
        mime: 'image/jpeg',
        width: 800,
        height: 600,
        alt: 'Spring gala',
        uploadedById: OFFICER.id,
        createdAt: '2026-12-21T12:00:00.000Z',
      });
      expect(store.rows).toHaveLength(1);

      const url = new URL(media.url);
      expect(url.origin).toBe(TEST_CONFIG.S3_ENDPOINT);
      expect(url.pathname).toBe(`/${TEST_CONFIG.S3_BUCKET}/${KEY}`);
      expect(url.searchParams.get('x-id')).toBe('GetObject');
      expect(url.searchParams.get('X-Amz-Expires')).toBe(String(MEDIA_URL_EXPIRES_IN_SECONDS));
      expect(res.body).not.toContain(TEST_CONFIG.S3_SECRET_ACCESS_KEY);
    });

    it('records a video as VIDEO', async () => {
      const key = 'media/0b7c6f0e-8d0a-4c49-9a52-3f1b7d2e9c11.mp4';
      store.files.set(key, { ContentType: 'video/mp4', ContentLength: 5_000_000 });

      const res = await save({ s3Key: key });

      expect(MediaResponseSchema.parse(res.json()).media.type).toBe('VIDEO');
    });

    it.each([undefined, '   '])('refuses an image without alt text (%j)', async (alt) => {
      store.files.set(KEY, { ContentType: 'image/jpeg', ContentLength: 1234 });

      const res = await save({ s3Key: KEY, alt });

      expect(res.statusCode).toBe(400);
      expect(errorCode(res)).toBe('ALT_TEXT_REQUIRED');
      expect(store.rows).toHaveLength(0);
    });

    it('stores blank alt text on a video, and missing width and height, as null', async () => {
      const key = KEY.replace('.jpg', '.mp4');
      store.files.set(key, { ContentType: 'video/mp4', ContentLength: 1234 });

      const res = await save({ s3Key: key, alt: '   ' });

      expect(MediaResponseSchema.parse(res.json()).media).toMatchObject({
        alt: null,
        width: null,
        height: null,
      });
    });

    it('refuses a key the upload route did not make', async () => {
      for (const s3Key of ['hero.jpg', 'media/../secrets.jpg', `${KEY}.exe`, 'media/abc.gif']) {
        const res = await save({ s3Key });

        expect(res.statusCode).toBe(400);
        expect(errorCode(res)).toBe('INVALID_MEDIA_KEY');
      }
      expect(store.rows).toHaveLength(0);
    });

    it('refuses a key with nothing uploaded to it', async () => {
      const res = await save({ s3Key: KEY });

      expect(res.statusCode).toBe(400);
      expect(errorCode(res)).toBe('UPLOAD_NOT_FOUND');
      expect(store.rows).toHaveLength(0);
    });

    it('refuses a stored file that is not an allowed type', async () => {
      store.files.set(KEY, { ContentType: 'text/html', ContentLength: 100 });

      const res = await save({ s3Key: KEY });

      expect(res.statusCode).toBe(400);
      expect(errorCode(res)).toBe('UNSUPPORTED_MEDIA_TYPE');
    });

    it('refuses a stored file over its size limit', async () => {
      store.files.set(KEY, { ContentType: 'image/jpeg', ContentLength: 10 * MIB + 1 });

      const res = await save({ s3Key: KEY });

      expect(res.statusCode).toBe(400);
      expect(errorCode(res)).toBe('UNSUPPORTED_MEDIA_TYPE');
    });

    it('refuses to save the same upload twice', async () => {
      store.files.set(KEY, { ContentType: 'image/jpeg', ContentLength: 1234 });
      addRow();

      const res = await save({ s3Key: KEY });

      expect(res.statusCode).toBe(409);
      expect(errorCode(res)).toBe('MEDIA_ALREADY_SAVED');
    });

    it('turns a duplicate caught by the database into the same 409', async () => {
      store.files.set(KEY, { ContentType: 'image/jpeg', ContentLength: 1234 });
      store.failCreateAsDuplicate = true;

      const res = await save({ s3Key: KEY, alt: 'Team photo' });

      expect(res.statusCode).toBe(409);
      expect(errorCode(res)).toBe('MEDIA_ALREADY_SAVED');
    });

    it('rejects a body that sends the type itself', async () => {
      const res = await save({ s3Key: KEY, type: 'IMAGE', mime: 'image/jpeg' });

      expect(res.statusCode).toBe(400);
      expect(errorCode(res)).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/admin/media', () => {
    function list(query = '', user: User | null = OFFICER) {
      return app.inject({ method: 'GET', url: `/api/admin/media${query}`, cookies: auth(user) });
    }

    function addThree() {
      addRow({ id: 1, s3Key: 'media/one.jpg' });
      addRow({ id: 2, s3Key: 'media/two.mp4', type: 'VIDEO', mime: 'video/mp4' });
      addRow({ id: 3, s3Key: 'media/three.jpg' });
    }

    it('rejects a caller who is not logged in', async () => {
      const res = await list('', null);

      expect(res.statusCode).toBe(401);
    });

    it('lists media newest first, each with its own signed link', async () => {
      addThree();

      const res = await list();

      expect(res.statusCode).toBe(200);
      const body = MediaListResponseSchema.parse(res.json());
      expect(body).toMatchObject({ page: 1, pageSize: 20, total: 3 });
      expect(body.items.map((item) => item.id)).toEqual([3, 2, 1]);
      for (const item of body.items) {
        const url = new URL(item.url);
        expect(url.pathname).toBe(`/${TEST_CONFIG.S3_BUCKET}/${item.s3Key}`);
        expect(url.searchParams.has('X-Amz-Signature')).toBe(true);
      }
    });

    it('returns one page at a time, with the full total', async () => {
      addThree();

      const body = MediaListResponseSchema.parse((await list('?page=2&pageSize=2')).json());

      expect(body.items.map((item) => item.id)).toEqual([1]);
      expect(body.total).toBe(3);
    });

    it('filters by type', async () => {
      addThree();

      const body = MediaListResponseSchema.parse((await list('?type=VIDEO')).json());

      expect(body.items.map((item) => item.id)).toEqual([2]);
      expect(body.total).toBe(1);
    });

    it.each(['?page=0', '?pageSize=101', '?type=AUDIO'])('rejects a bad query (%s)', async (q) => {
      const res = await list(q);

      expect(res.statusCode).toBe(400);
      expect(errorCode(res)).toBe('VALIDATION_ERROR');
    });
  });

  describe('PATCH /api/admin/media/:id', () => {
    function update(id: number | string, payload: object, user: User | null = OFFICER) {
      return app.inject({
        method: 'PATCH',
        url: `/api/admin/media/${String(id)}`,
        payload,
        cookies: auth(user),
      });
    }

    it('rejects a caller who is not logged in', async () => {
      addRow({ alt: 'Old' });

      const res = await update(7, { alt: 'New' }, null);

      expect(res.statusCode).toBe(401);
      expect(store.rows[0]?.alt).toBe('Old');
    });

    it('changes the alt text, trimmed, and returns the media with a link', async () => {
      addRow({ alt: 'Old' });

      const res = await update(7, { alt: '  Members at the career fair ' });

      expect(res.statusCode).toBe(200);
      const { media } = MediaResponseSchema.parse(res.json());
      expect(media).toMatchObject({ id: 7, alt: 'Members at the career fair' });
      expect(media.url).toContain(KEY);
      expect(store.rows[0]?.alt).toBe('Members at the career fair');
    });

    it('refuses to clear the alt text of an image', async () => {
      addRow({ alt: 'Old' });

      const res = await update(7, { alt: '   ' });

      expect(res.statusCode).toBe(400);
      expect(errorCode(res)).toBe('ALT_TEXT_REQUIRED');
      expect(store.rows[0]?.alt).toBe('Old');
    });

    it('lets a video have its description cleared, stored as null', async () => {
      addRow({ type: 'VIDEO', mime: 'video/mp4', alt: 'Old' });

      const res = await update(7, { alt: '' });

      expect(res.statusCode).toBe(200);
      expect(store.rows[0]?.alt).toBeNull();
    });

    it('returns 404 for media that does not exist', async () => {
      const res = await update(99, { alt: 'New' });

      expect(res.statusCode).toBe(404);
      expect(errorCode(res)).toBe('MEDIA_NOT_FOUND');
    });

    it('returns 404 if the media is deleted while it is being updated', async () => {
      addRow({ alt: 'Old' });
      store.failUpdateAsMissing = true;

      const res = await update(7, { alt: 'New' });

      expect(res.statusCode).toBe(404);
      expect(errorCode(res)).toBe('MEDIA_NOT_FOUND');
    });

    it.each([{}, { alt: 'New', type: 'VIDEO' }, { alt: 'a'.repeat(501) }])(
      'rejects a malformed body (%#)',
      async (payload) => {
        addRow({ alt: 'Old' });

        const res = await update(7, payload);

        expect(res.statusCode).toBe(400);
        expect(errorCode(res)).toBe('VALIDATION_ERROR');
        expect(store.rows[0]?.alt).toBe('Old');
      },
    );
  });

  describe('DELETE /api/admin/media/:id', () => {
    it('rejects a caller who is not logged in', async () => {
      addRow();

      const res = await remove(7, null);

      expect(res.statusCode).toBe(401);
      expect(store.rows).toHaveLength(1);
    });

    it('deletes the record and the file', async () => {
      addRow();

      const res = await remove(7);

      expect(res.statusCode).toBe(204);
      expect(res.body).toBe('');
      expect(store.rows).toHaveLength(0);
      expect(store.deletedKeys).toEqual([KEY]);
    });

    it('returns 404 for media that does not exist', async () => {
      const res = await remove(99);

      expect(res.statusCode).toBe(404);
      expect(errorCode(res)).toBe('MEDIA_NOT_FOUND');
    });

    it('refuses to delete a file that a page still uses', async () => {
      addRow({ uses: 2 });

      const res = await remove(7);

      expect(res.statusCode).toBe(409);
      expect(errorCode(res)).toBe('MEDIA_IN_USE');
      expect(ApiErrorSchema.parse(res.json()).error.message).toContain('2 places');
      expect(store.rows).toHaveLength(1);
      expect(store.deletedKeys).toEqual([]);
    });

    it('refuses to delete the file shown in the hero', async () => {
      addRow({ heroUses: 1 });

      const res = await remove(7);

      expect(res.statusCode).toBe(409);
      expect(errorCode(res)).toBe('MEDIA_IN_USE');
      expect(store.rows).toHaveLength(1);
    });

    it('gives the same 409, and keeps the file, if it is put to use during the delete', async () => {
      addRow();
      store.failDeleteAsInUse = true;

      const res = await remove(7);

      expect(res.statusCode).toBe(409);
      expect(errorCode(res)).toBe('MEDIA_IN_USE');
      expect(store.deletedKeys).toEqual([]);
    });

    it('still succeeds if the record is gone but Filebase fails to delete the file', async () => {
      addRow();
      store.failFileDelete = true;

      const res = await remove(7);

      expect(res.statusCode).toBe(204);
      expect(store.rows).toHaveLength(0);
    });

    it('rejects an id that is not a number', async () => {
      const res = await remove('abc');

      expect(res.statusCode).toBe(400);
      expect(errorCode(res)).toBe('VALIDATION_ERROR');
    });
  });
});
