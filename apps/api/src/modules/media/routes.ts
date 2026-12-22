import { UploadUrlRequestSchema, UploadUrlResponseSchema } from '@nsbe/shared';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';

import { createUploadUrl } from './service';

// Registered through ADMIN_PLUGINS, so requireAuth + checkAccount already ran.
// Any admin may upload media, not just super admins.
export const mediaAdminRoutes: FastifyPluginCallbackZod = (app, _opts, done) => {
  // Step 1 of an upload: the browser then PUTs the file straight to Filebase with this URL.
  app.post(
    '/api/admin/media/upload-url',
    {
      schema: {
        body: UploadUrlRequestSchema,
        response: { 200: UploadUrlResponseSchema },
      },
    },
    (request) => createUploadUrl(app.s3, request.body),
  );
  done();
};
