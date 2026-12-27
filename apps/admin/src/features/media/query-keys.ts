import type { MediaType } from '@nsbe/shared';

// Invalidate MEDIA_QUERY_KEY to refresh every media list, whatever its filter.
export const MEDIA_QUERY_KEY = ['media'] as const;

export function mediaListQueryKey(type: MediaType | undefined) {
  return [...MEDIA_QUERY_KEY, 'list', type ?? 'ALL'] as const;
}
