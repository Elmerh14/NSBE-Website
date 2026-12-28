import type { Media, MediaListResponse } from '@nsbe/shared';
import type { InfiniteData } from '@tanstack/react-query';

// Puts new alt text into a cached list without refetching it. Each file keeps its current link:
// a new one would make the browser download the image again.
export function withUpdatedAlt(
  list: InfiniteData<MediaListResponse> | undefined,
  { id, alt, updatedAt }: Pick<Media, 'id' | 'alt' | 'updatedAt'>,
): InfiniteData<MediaListResponse> | undefined {
  if (!list) return undefined;
  return {
    ...list,
    pages: list.pages.map((page) => ({
      ...page,
      items: page.items.map((item) => (item.id === id ? { ...item, alt, updatedAt } : item)),
    })),
  };
}
