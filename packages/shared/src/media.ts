import { z } from 'zod';

/**
 * Shared media contract used by the API and both frontends.
 *
 * Flow:
 * 1. Admin asks for a presigned upload URL (mime + size).
 * 2. Browser PUTs the file straight to Filebase.
 * 3. Admin saves a Media row so the rest of the app can reference it.
 */

export const MediaTypeSchema = z.enum(['IMAGE', 'VIDEO']);
export type MediaType = z.infer<typeof MediaTypeSchema>;

const MIB = 1024 * 1024;

/**
 * The only file types the admin may upload, with each one's media type, file extension and
 * size limit. The API checks these before it signs an upload URL; the admin app can use them
 * to reject a file before asking.
 */
export const MEDIA_RULES = {
  'image/jpeg': { type: 'IMAGE', extension: 'jpg', maxBytes: 10 * MIB },
  'image/png': { type: 'IMAGE', extension: 'png', maxBytes: 10 * MIB },
  'image/webp': { type: 'IMAGE', extension: 'webp', maxBytes: 10 * MIB },
  // Filebase's free plan refuses larger videos (403 AccountProblem). Raise this if the plan changes.
  'video/mp4': { type: 'VIDEO', extension: 'mp4', maxBytes: 25 * MIB },
} as const satisfies Record<string, { type: MediaType; extension: string; maxBytes: number }>;

export type AllowedMediaMime = keyof typeof MEDIA_RULES;

export const ALLOWED_MEDIA_MIMES = Object.keys(MEDIA_RULES) as AllowedMediaMime[];

export function isAllowedMediaMime(mime: string): mime is AllowedMediaMime {
  return Object.hasOwn(MEDIA_RULES, mime);
}

/** One stored file in Filebase, tracked in the database. */
export const MediaSchema = z.object({
  id: z.number().int(),
  s3Key: z.string().min(1),
  /** Presigned link to the private file. Expires, so never store it. */
  url: z.url(),
  type: MediaTypeSchema,
  mime: z.string().min(1),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
  alt: z.string().nullable(),
  uploadedById: z.number().int().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Media = z.infer<typeof MediaSchema>;

/** Body for POST /api/admin/media/upload-url */
export const UploadUrlRequestSchema = z.object({
  mime: z.string().min(1),
  size: z.number().int().positive(),
});
export type UploadUrlRequest = z.infer<typeof UploadUrlRequestSchema>;

/** Response from POST /api/admin/media/upload-url */
export const UploadUrlResponseSchema = z.object({
  uploadUrl: z.url(),
  s3Key: z.string().min(1),
  expiresInSeconds: z.number().int().positive(),
});
export type UploadUrlResponse = z.infer<typeof UploadUrlResponseSchema>;

/**
 * Body for POST /api/admin/media (save the record after a successful upload).
 * No type or mime: the API reads those from the stored file, not from the browser.
 * Width and height come from the browser, which reads them while uploading.
 * Alt text is required for images; the API checks that once it knows the file's type.
 */
export const AltTextSchema = z.string().trim().max(500, 'Use 500 characters or fewer');

export const CreateMediaRequestSchema = z.strictObject({
  s3Key: z.string().min(1),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  alt: AltTextSchema.optional(),
});
export type CreateMediaRequest = z.infer<typeof CreateMediaRequestSchema>;

/**
 * Body for PATCH /api/admin/media/:id. Alt text is the only thing that can change; a different
 * file is a new upload. '' clears it, which the API allows for videos only.
 */
export const UpdateMediaRequestSchema = z.strictObject({ alt: AltTextSchema });
export type UpdateMediaRequest = z.infer<typeof UpdateMediaRequestSchema>;

/** Response from POST /api/admin/media and PATCH /api/admin/media/:id */
export const MediaResponseSchema = z.object({ media: MediaSchema });
export type MediaResponse = z.infer<typeof MediaResponseSchema>;

/** Query for GET /api/admin/media */
export const MediaListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  type: MediaTypeSchema.optional(),
});
export type MediaListQuery = z.infer<typeof MediaListQuerySchema>;

export const MediaListResponseSchema = z.object({
  items: z.array(MediaSchema),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  total: z.number().int().nonnegative(),
});
export type MediaListResponse = z.infer<typeof MediaListResponseSchema>;

/** Params for PATCH and DELETE /api/admin/media/:id. Route params arrive as strings. */
export const MediaIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});
export type MediaIdParams = z.infer<typeof MediaIdParamsSchema>;
