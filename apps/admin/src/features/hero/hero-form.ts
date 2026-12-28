import type { Hero } from '@nsbe/shared';

import { isApiError } from '../../lib/api';

// Inputs hold strings, so a field that isn't set (null) starts as an empty box. On save the
// schema turns empty boxes back into null. mediaId is undefined until a file is chosen.
export function toFormValues(hero: Hero | null) {
  return {
    mediaId: hero?.media.id,
    headline: hero?.headline ?? '',
    subheadline: hero?.subheadline ?? '',
    ctaText: hero?.ctaText ?? '',
    ctaLink: hero?.ctaLink ?? '',
  };
}

export function heroErrorMessage(error: Error): string {
  // Someone deleted the chosen file from the library.
  if (isApiError(error, 'MEDIA_NOT_FOUND')) return error.message;
  return "Couldn't save. Please try again.";
}
