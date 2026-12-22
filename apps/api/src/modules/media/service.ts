import { randomUUID } from 'node:crypto';

import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  ALLOWED_MEDIA_MIMES,
  isAllowedMediaMime,
  MEDIA_RULES,
  type UploadUrlRequest,
  type UploadUrlResponse,
} from '@nsbe/shared';

import { AppError } from '../../lib/errors';
import type { S3Storage } from '../../lib/s3';

// Long enough to start an upload, short enough that a leaked URL is soon useless.
export const UPLOAD_URL_EXPIRES_IN_SECONDS = 5 * 60;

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

  const s3Key = `media/${randomUUID()}.${rule.extension}`;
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
