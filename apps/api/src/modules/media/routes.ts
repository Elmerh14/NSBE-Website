import {
  CreateMediaRequestSchema,
  MediaIdParamsSchema,
  MediaListQuerySchema,
  MediaListResponseSchema,
  MediaResponseSchema,
  UpdateMediaRequestSchema,
  UploadUrlRequestSchema,
  UploadUrlResponseSchema,
} from '@nsbe/shared';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';

import { createUploadUrl, deleteMedia, listMedia, saveMedia, updateMedia } from './service';

// Registered through ADMIN_PLUGINS, so requireAuth + checkAccount already ran.
// Any admin may upload and delete media, not just super admins.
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

  // Step 3: once the PUT succeeded, record the file so pages can use it.
  app.post(
    '/api/admin/media',
    {
      schema: {
        body: CreateMediaRequestSchema,
        response: { 201: MediaResponseSchema },
      },
    },
    async (request, reply) => {
      const media = await saveMedia(app.prisma, app.s3, request.user.id, request.body);
      return reply.status(201).send({ media });
    },
  );

  app.get(
    '/api/admin/media',
    {
      schema: {
        querystring: MediaListQuerySchema,
        response: { 200: MediaListResponseSchema },
      },
    },
    (request) => listMedia(app.prisma, app.s3, request.query),
  );

  app.patch(
    '/api/admin/media/:id',
    {
      schema: {
        params: MediaIdParamsSchema,
        body: UpdateMediaRequestSchema,
        response: { 200: MediaResponseSchema },
      },
    },
    async (request) => ({
      media: await updateMedia(app.prisma, app.s3, request.params.id, request.body),
    }),
  );

  app.delete(
    '/api/admin/media/:id',
    { schema: { params: MediaIdParamsSchema } },
    async (request, reply) => {
      await deleteMedia(app.prisma, app.s3, request.params.id, request.log);
      return reply.status(204).send();
    },
  );
  done();
};
