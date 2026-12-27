import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import type { S3Storage } from '../../lib/s3';

// 7 days, the longest S3 allows. Keep any cache of a response holding these links well under it.
export const MEDIA_URL_EXPIRES_IN_SECONDS = 7 * 24 * 60 * 60;

// The bucket is private, so every route that returns media signs a temporary link to the file.
// Signing is local work (no call to Filebase), so signing a whole list is cheap.
export function signMediaUrl(s3: S3Storage, s3Key: string): Promise<string> {
  return getSignedUrl(s3.client, new GetObjectCommand({ Bucket: s3.bucket, Key: s3Key }), {
    expiresIn: MEDIA_URL_EXPIRES_IN_SECONDS,
  });
}
