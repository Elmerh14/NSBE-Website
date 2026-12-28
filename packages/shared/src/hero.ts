import { z } from 'zod';

import { MediaSchema } from './media';

// The big photo or video at the top of the home page. The button is optional, but its text and
// link always come as a pair.
export const HeroSchema = z.object({
  // Only what a page needs to show the file; no storage key or uploader.
  media: MediaSchema.pick({ id: true, url: true, type: true, alt: true }),
  headline: z.string(),
  subheadline: z.string().nullable(),
  ctaText: z.string().nullable(),
  ctaLink: z.string().nullable(),
});
export type Hero = z.infer<typeof HeroSchema>;

// 200 response of GET /api/hero and PUT /api/admin/hero. null until an admin first saves one.
export const HeroResponseSchema = z.object({ hero: HeroSchema.nullable() });
export type HeroResponse = z.infer<typeof HeroResponseSchema>;

// A blank or whitespace-only value becomes null (cleared).
function optionalText(maxLength: number) {
  return z
    .string()
    .trim()
    .max(maxLength, `Use ${String(maxLength)} characters or fewer`)
    .transform((value) => (value === '' ? null : value))
    .nullable();
}

// A page on this site: one leading slash. Browsers read "//example.com" and "/\\example.com" as
// links to another site, so those are refused.
const SITE_PATH = /^\/(?![/\\])\S*$/;

// The link is rendered as <a href>, so besides site pages only https is allowed (no javascript:).
function isAllowedLink(link: string): boolean {
  return SITE_PATH.test(link) || z.url({ protocol: /^https$/ }).safeParse(link).success;
}

// Body of PUT /api/admin/hero, and the admin hero form. It replaces every field.
export const UpdateHeroRequestSchema = z
  .strictObject({
    mediaId: z.number('Choose a photo or video').int().positive(),
    headline: z.string().trim().min(1, 'Enter a headline').max(80, 'Use 80 characters or fewer'),
    subheadline: optionalText(200),
    ctaText: optionalText(30),
    ctaLink: optionalText(2048).refine((link) => link === null || isAllowedLink(link), {
      message: 'Enter a link starting with https://, or a page on this site like /contact',
    }),
  })
  .refine((hero) => hero.ctaText !== null || hero.ctaLink === null, {
    message: 'Enter the button text, or clear the link',
    path: ['ctaText'],
  })
  .refine((hero) => hero.ctaLink !== null || hero.ctaText === null, {
    message: 'Enter where the button goes, or clear the text',
    path: ['ctaLink'],
  });
export type UpdateHeroRequest = z.infer<typeof UpdateHeroRequestSchema>;
