// Sets which sites' browsers may upload to and read from the Filebase bucket.
// Usage (from the repo root): pnpm --filter api bucket:cors
// It uses WEB_ORIGIN and ADMIN_ORIGIN from .env. This REPLACES the bucket's rules, and dev and
// production share the bucket, so once the site is live pass every origin (flags can repeat):
//   pnpm --filter api bucket:cors --web http://localhost:5173 --web https://nsbe.<domain> \
//     --admin http://localhost:5174 --admin https://admin.<domain>
import { parseArgs } from 'node:util';

import { GetBucketCorsCommand, PutBucketCorsCommand } from '@aws-sdk/client-s3';
import { z } from 'zod';

import { loadConfig } from '../config';
import { createS3Storage } from '../lib/s3';
import { BucketOriginsSchema, buildCorsRules } from './bucket-cors';

const { values } = parseArgs({
  options: {
    web: { type: 'string', multiple: true },
    admin: { type: 'string', multiple: true },
  },
});

const parsed = BucketOriginsSchema.safeParse({
  web: values.web ?? [process.env.WEB_ORIGIN],
  admin: values.admin ?? [process.env.ADMIN_ORIGIN],
});
if (!parsed.success) {
  console.error(`Invalid origins:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

const { client, bucket } = createS3Storage(loadConfig());

try {
  await client.send(
    new PutBucketCorsCommand({
      Bucket: bucket,
      CORSConfiguration: { CORSRules: buildCorsRules(parsed.data) },
    }),
  );
  const { CORSRules } = await client.send(new GetBucketCorsCommand({ Bucket: bucket }));
  console.log('Bucket CORS rules are now:');
  console.log(JSON.stringify(CORSRules, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  client.destroy();
}
