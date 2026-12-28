import { ApiErrorSchema, HeroResponseSchema } from '@nsbe/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildApp } from '../../app';
import type { Hero, User } from '../../generated/prisma/client';
import { Prisma } from '../../generated/prisma/client';
import { TEST_CONFIG } from '../../test-config';
import { installFakeDb } from '../../test-fake-db';
import { ACCESS_TOKEN_COOKIE } from '../auth/cookies';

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

const PHOTO = { id: 7, s3Key: 'media/photo.jpg', type: 'IMAGE' as const, alt: 'Members' };
const VIDEO = { id: 8, s3Key: 'media/clip.mp4', type: 'VIDEO' as const, alt: null };

const TEXT = {
  headline: 'Engineers who lift others',
  subheadline: 'Join us this fall',
  ctaText: 'Join NSBE',
  ctaLink: 'https://forms.gle/abc123',
};
const BODY = { ...TEXT, mediaId: PHOTO.id };

describe('hero routes', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  // The single hero row, or null before the first save.
  let row: Hero | null;

  beforeEach(async () => {
    app = await buildApp(TEST_CONFIG);
    await app.ready();
    installFakeDb(app.prisma, [OFFICER]);
    row = null;

    function withMedia(hero: Hero) {
      return { ...hero, media: [PHOTO, VIDEO].find((media) => media.id === hero.mediaId) };
    }
    vi.spyOn(app.prisma.hero, 'findUnique').mockImplementation((() =>
      Promise.resolve(row && withMedia(row))) as never);
    vi.spyOn(app.prisma.hero, 'upsert').mockImplementation((({
      create,
      update,
    }: {
      create: Hero;
      update: Partial<Hero>;
    }) => {
      const next = row ? { ...row, ...update } : { ...create, updatedAt: new Date() };
      if (![PHOTO.id, VIDEO.id].includes(next.mediaId)) {
        return Promise.reject(
          new Prisma.PrismaClientKnownRequestError('Foreign key constraint failed', {
            code: 'P2003',
            clientVersion: 'test',
          }),
        );
      }
      row = next;
      return Promise.resolve(withMedia(next));
    }) as never);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  function get() {
    return app.inject({ method: 'GET', url: '/api/hero' });
  }

  function put(payload: object, user: User | null = OFFICER) {
    return app.inject({
      method: 'PUT',
      url: '/api/admin/hero',
      payload,
      cookies: user
        ? { [ACCESS_TOKEN_COOKIE]: app.jwt.sign({ sub: String(user.id), role: user.role }) }
        : {},
    });
  }

  function errorCode(res: { json: () => unknown }) {
    return ApiErrorSchema.parse(res.json()).error.code;
  }

  describe('GET /api/hero', () => {
    it('returns null before anything has been saved, without logging in', async () => {
      const res = await get();

      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ hero: null });
    });

    it('returns the saved hero with a signed link, and no storage key', async () => {
      row = { id: 1, ...BODY, updatedAt: new Date() };

      const res = await get();

      expect(res.statusCode).toBe(200);
      const { hero } = HeroResponseSchema.parse(res.json());
      expect(hero).toMatchObject({ ...TEXT, media: { id: 7, type: 'IMAGE', alt: 'Members' } });
      expect(hero?.media.url).toContain('media/photo.jpg');
      expect(hero?.media.url).toContain('X-Amz-Signature=');
      expect(res.body).not.toContain('s3Key');
    });
  });

  describe('PUT /api/admin/hero', () => {
    it('rejects a caller who is not logged in', async () => {
      const res = await put(BODY, null);

      expect(res.statusCode).toBe(401);
      expect(row).toBeNull();
    });

    it('lets any admin, not only a super admin, save the first hero', async () => {
      const res = await put(BODY);

      expect(res.statusCode).toBe(200);
      expect(HeroResponseSchema.parse(res.json()).hero).toMatchObject(TEXT);
      expect(row).toMatchObject({ id: 1, ...BODY });
    });

    it('replaces the photo with a video and clears blank fields', async () => {
      row = { id: 1, ...BODY, updatedAt: new Date() };

      const res = await put({
        mediaId: VIDEO.id,
        headline: 'New',
        subheadline: '',
        ctaText: '',
        ctaLink: '',
      });

      expect(res.statusCode).toBe(200);
      expect(HeroResponseSchema.parse(res.json()).hero?.media.type).toBe('VIDEO');
      expect(row).toMatchObject({
        id: 1,
        mediaId: VIDEO.id,
        headline: 'New',
        subheadline: null,
        ctaText: null,
        ctaLink: null,
      });
    });

    it('explains when the chosen file has been deleted', async () => {
      const res = await put({ ...BODY, mediaId: 99 });

      expect(res.statusCode).toBe(400);
      expect(errorCode(res)).toBe('MEDIA_NOT_FOUND');
      expect(row).toBeNull();
    });

    it.each([
      { ...BODY, headline: ' ' },
      { ...BODY, ctaLink: 'javascript:alert(1)' },
      { ...BODY, ctaLink: null },
      { ...BODY, id: 2 },
      TEXT,
    ])('rejects a malformed body (%#)', async (payload) => {
      const res = await put(payload);

      expect(res.statusCode).toBe(400);
      expect(errorCode(res)).toBe('VALIDATION_ERROR');
      expect(row).toBeNull();
    });
  });
});
