import type { Hero, UpdateHeroRequest } from '@nsbe/shared';

import type { PrismaClient } from '../../generated/prisma/client';
import { Prisma } from '../../generated/prisma/client';
import { AppError } from '../../lib/errors';
import type { S3Storage } from '../../lib/s3';
import { signMediaUrl } from '../media/media-url';

// The table is a singleton: this is the only id it may hold (a CHECK constraint enforces it).
const HERO_ID = 1;

const HERO_SELECT = {
  headline: true,
  subheadline: true,
  ctaText: true,
  ctaLink: true,
  media: { select: { id: true, s3Key: true, type: true, alt: true } },
} as const satisfies Prisma.HeroSelect;

type HeroRow = Prisma.HeroGetPayload<{ select: typeof HERO_SELECT }>;

async function toHero(s3: S3Storage, { media, ...text }: HeroRow): Promise<Hero> {
  const { s3Key, ...file } = media;
  return { ...text, media: { ...file, url: await signMediaUrl(s3, s3Key) } };
}

// null until an admin first saves a hero; the home page then shows its welcome text instead.
export async function getHero(client: PrismaClient, s3: S3Storage): Promise<Hero | null> {
  const row = await client.hero.findUnique({ where: { id: HERO_ID }, select: HERO_SELECT });
  return row && toHero(s3, row);
}

// Replaces every field. upsert creates the row on the first save.
export async function updateHero(
  client: PrismaClient,
  s3: S3Storage,
  input: UpdateHeroRequest,
): Promise<Hero> {
  let row: HeroRow;
  try {
    row = await client.hero.upsert({
      where: { id: HERO_ID },
      create: { id: HERO_ID, ...input },
      update: input,
      select: HERO_SELECT,
    });
  } catch (error) {
    // Foreign key: the chosen file was deleted from the library in the meantime.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw new AppError(400, 'MEDIA_NOT_FOUND', 'That file no longer exists. Choose another one.');
    }
    throw error;
  }
  return toHero(s3, row);
}
