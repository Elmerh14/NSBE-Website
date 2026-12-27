import type { CORSRule } from '@aws-sdk/client-s3';
import { z } from 'zod';

// Exactly what a browser sends as Origin: scheme + host + port, no path or trailing slash.
const OriginSchema = z
  .url({ protocol: /^https?$/ })
  .refine((value) => URL.canParse(value) && new URL(value).origin === value, {
    error: 'Must be an origin like https://admin.example.com, with no path or trailing slash',
  });

export const BucketOriginsSchema = z.object({
  web: z.array(OriginSchema).min(1),
  admin: z.array(OriginSchema).min(1),
});
export type BucketOrigins = z.infer<typeof BucketOriginsSchema>;

// Only the admin app may upload; both sites may read. A signed URL is still needed for either.
export function buildCorsRules({ web, admin }: BucketOrigins): CORSRule[] {
  return [
    {
      AllowedOrigins: admin,
      AllowedMethods: ['PUT'],
      AllowedHeaders: ['content-type'],
      MaxAgeSeconds: 3600,
    },
    {
      AllowedOrigins: [...new Set([...web, ...admin])],
      AllowedMethods: ['GET'],
      MaxAgeSeconds: 3600,
    },
  ];
}
