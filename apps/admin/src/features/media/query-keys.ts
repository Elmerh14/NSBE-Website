import type { MediaType } from '@nsbe/shared';

// Invalidate MEDIA_QUERY_KEY to refresh every media list, whatever its filter.
export const MEDIA_QUERY_KEY = ['media'] as const;

export const MEDIA_LIST_QUERY_KEY = [...MEDIA_QUERY_KEY, 'list'] as const;

export function mediaListQueryKey(type: MediaType | undefined) {
  return [...MEDIA_LIST_QUERY_KEY, type ?? 'ALL'] as const;
}
