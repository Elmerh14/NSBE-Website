import { S3Client } from '@aws-sdk/client-s3';

import type { Config } from '../config';

export type S3Storage = {
  client: S3Client;
  bucket: string;
};

// One client for the whole app, pointed at Filebase's S3-compatible API.
export function createS3Storage(config: Config): S3Storage {
  const client = new S3Client({
    endpoint: config.S3_ENDPOINT,
    region: config.S3_REGION,
    // Bucket in the path (s3.filebase.io/<bucket>/<key>), not in the hostname.
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.S3_ACCESS_KEY_ID,
      secretAccessKey: config.S3_SECRET_ACCESS_KEY,
    },
    // Newer SDKs add checksum headers by default; S3-compatible providers don't always accept them.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
  return { client, bucket: config.S3_BUCKET };
}

declare module 'fastify' {
  // Module augmentation only works with an interface: it merges into Fastify's own declaration.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface FastifyInstance {
    s3: S3Storage;
  }
}
