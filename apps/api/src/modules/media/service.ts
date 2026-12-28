import { randomUUID } from 'node:crypto';

import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  ALLOWED_MEDIA_MIMES,
  type CreateMediaRequest,
  isAllowedMediaMime,
  type Media,
  MEDIA_RULES,
  type MediaListQuery,
  type MediaListResponse,
  type MediaType,
  type UpdateMediaRequest,
  type UploadUrlRequest,
  type UploadUrlResponse,
} from '@nsbe/shared';
import type { FastifyBaseLogger } from 'fastify';

import type { Media as MediaRow, PrismaClient } from '../../generated/prisma/client';
import { Prisma } from '../../generated/prisma/client';
import { AppError } from '../../lib/errors';
import type { S3Storage } from '../../lib/s3';
import { signMediaUrl } from './media-url';

// Long enough to start an upload, short enough that a leaked URL is soon useless.
export const UPLOAD_URL_EXPIRES_IN_SECONDS = 5 * 60;

const KEY_PREFIX = 'media/';

// Only keys createUploadUrl makes: media/<uuid>.<allowed extension>.
const EXTENSIONS = Object.values(MEDIA_RULES)
  .map((rule) => rule.extension)
  .join('|');
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const KEY_PATTERN = new RegExp(`^${KEY_PREFIX}${UUID}\\.(?:${EXTENSIONS})$`);

function formatMegabytes(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

// Checks the file against the allow-list, then signs a PUT for one new, server-chosen key.
// The signature covers Content-Type and Content-Length, so the browser must upload exactly
// the type and size it asked for, or Filebase rejects the request.
export async function createUploadUrl(
  s3: S3Storage,
  { mime, size }: UploadUrlRequest,
): Promise<UploadUrlResponse> {
  if (!isAllowedMediaMime(mime)) {
    throw new AppError(
      400,
      'UNSUPPORTED_MEDIA_TYPE',
      `Files of type ${mime} can't be uploaded. Allowed: ${ALLOWED_MEDIA_MIMES.join(', ')}`,
    );
  }
  const rule = MEDIA_RULES[mime];
  if (size > rule.maxBytes) {
    throw new AppError(
      400,
      'FILE_TOO_LARGE',
      `${mime} files can be at most ${formatMegabytes(rule.maxBytes)}`,
    );
  }

  const s3Key = `${KEY_PREFIX}${randomUUID()}.${rule.extension}`;
  const uploadUrl = await getSignedUrl(
    s3.client,
    new PutObjectCommand({
      Bucket: s3.bucket,
      Key: s3Key,
      ContentType: mime,
      ContentLength: size,
    }),
    {
      expiresIn: UPLOAD_URL_EXPIRES_IN_SECONDS,
      // content-length is signed by default; this adds content-type.
      signableHeaders: new Set(['content-type']),
    },
  );

  return { uploadUrl, s3Key, expiresInSeconds: UPLOAD_URL_EXPIRES_IN_SECONDS };
}

async function toMedia(s3: S3Storage, row: MediaRow): Promise<Media> {
  return {
    ...row,
    url: await signMediaUrl(s3, row.s3Key),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function isNotFound(error: unknown): boolean {
  return error instanceof S3ServiceException && error.$metadata.httpStatusCode === 404;
}

// Screen readers need it, so an image can't be left without a description.
function requireAltForImage(type: MediaType, alt: string | undefined): void {
  if (type === 'IMAGE' && !alt) {
    throw new AppError(400, 'ALT_TEXT_REQUIRED', 'Images need alt text describing them');
  }
}

// Step 3 of an upload: record a file the browser has put in the bucket.
// The type and mime come from Filebase's copy of the file, never from the browser,
// so a record can't claim a file is something it isn't, or point at nothing.
export async function saveMedia(
  client: PrismaClient,
  s3: S3Storage,
  uploadedById: number,
  { s3Key, width, height, alt }: CreateMediaRequest,
): Promise<Media> {
  if (!KEY_PATTERN.test(s3Key)) {
    throw new AppError(400, 'INVALID_MEDIA_KEY', 'That key was not issued by the upload route');
  }
  const existing = await client.media.findUnique({ where: { s3Key }, select: { id: true } });
  if (existing) {
    throw new AppError(409, 'MEDIA_ALREADY_SAVED', 'This upload has already been saved');
  }

  let mime: string;
  let size: number;
  try {
    const head = await s3.client.send(new HeadObjectCommand({ Bucket: s3.bucket, Key: s3Key }));
    mime = head.ContentType ?? '';
    size = head.ContentLength ?? 0;
  } catch (error) {
    if (isNotFound(error)) {
      throw new AppError(400, 'UPLOAD_NOT_FOUND', 'No uploaded file was found for that key');
    }
    throw error;
  }

  // The presigned URL already forces both, so failing here means something bypassed it.
  if (!isAllowedMediaMime(mime) || size > MEDIA_RULES[mime].maxBytes) {
    throw new AppError(400, 'UNSUPPORTED_MEDIA_TYPE', 'The uploaded file is not an allowed type');
  }

  requireAltForImage(MEDIA_RULES[mime].type, alt);

  let row: MediaRow;
  try {
    row = await client.media.create({
      data: {
        s3Key,
        type: MEDIA_RULES[mime].type,
        mime,
        width: width ?? null,
        height: height ?? null,
        alt: alt === undefined || alt === '' ? null : alt,
        uploadedById,
      },
    });
  } catch (error) {
    // Two saves of the same key at once: the unique index stops the second.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'MEDIA_ALREADY_SAVED', 'This upload has already been saved');
    }
    throw error;
  }
  return toMedia(s3, row);
}

// One page of the media library, newest first.
export async function listMedia(
  client: PrismaClient,
  s3: S3Storage,
  { page, pageSize, type }: MediaListQuery,
): Promise<MediaListResponse> {
  const where = type ? { type } : {};
  const [rows, total] = await Promise.all([
    client.media.findMany({
      where,
      // id breaks ties, so an item can't appear on two pages.
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    client.media.count({ where }),
  ]);
  const items = await Promise.all(rows.map((row) => toMedia(s3, row)));
  return { items, page, pageSize, total };
}

export async function updateMedia(
  client: PrismaClient,
  s3: S3Storage,
  id: number,
  { alt }: UpdateMediaRequest,
): Promise<Media> {
  const media = await client.media.findUnique({ where: { id }, select: { type: true } });
  if (!media) {
    throw new AppError(404, 'MEDIA_NOT_FOUND', 'Media not found');
  }
  requireAltForImage(media.type, alt);

  try {
    const row = await client.media.update({
      where: { id },
      data: { alt: alt === '' ? null : alt },
    });
    return await toMedia(s3, row);
  } catch (error) {
    // Someone deleted it between the check and the update.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      throw new AppError(404, 'MEDIA_NOT_FOUND', 'Media not found');
    }
    throw error;
  }
}

// Deletes the record, then the file. A file still in use is refused (409), so no page is
// left with a missing image. Add each new relation to Media (events, sponsors,
// gallery) to the _count below, or deleting would silently clear it.
export async function deleteMedia(
  client: PrismaClient,
  s3: S3Storage,
  id: number,
  log: FastifyBaseLogger,
): Promise<void> {
  const media = await client.media.findUnique({
    where: { id },
    select: { s3Key: true, _count: { select: { leadershipMembers: true, heroes: true } } },
  });
  if (!media) {
    throw new AppError(404, 'MEDIA_NOT_FOUND', 'Media not found');
  }
  const uses = Object.values(media._count).reduce((sum, count) => sum + count, 0);
  if (uses > 0) {
    throw new AppError(
      409,
      'MEDIA_IN_USE',
      `This file is used in ${String(uses)} place${uses === 1 ? '' : 's'}. Remove it there first.`,
    );
  }

  // Record first: if removing the file then fails, all that's left is an unused file in the
  // bucket, not a record pointing at nothing.
  try {
    await client.media.delete({ where: { id } });
  } catch (error) {
    // Put to use between the check and the delete, and the database refused.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw new AppError(409, 'MEDIA_IN_USE', 'This file is in use. Remove it there first.');
    }
    throw error;
  }
  try {
    await s3.client.send(new DeleteObjectCommand({ Bucket: s3.bucket, Key: media.s3Key }));
  } catch (error) {
    log.warn({ err: error, s3Key: media.s3Key }, 'Media record deleted but the file was not');
  }
}
