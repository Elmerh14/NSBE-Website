import { MediaListResponseSchema, type MediaType } from '@nsbe/shared';
import { useInfiniteQuery } from '@tanstack/react-query';

import { apiFetch } from '../../lib/api';
import { mediaListQueryKey } from './query-keys';

const PAGE_SIZE = 12;

export function useMediaList(type: MediaType | undefined) {
  return useInfiniteQuery({
    queryKey: mediaListQueryKey(type),
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ page: String(pageParam), pageSize: String(PAGE_SIZE) });
      if (type) params.set('type', type);
      return apiFetch(`/api/admin/media?${params.toString()}`, {
        schema: MediaListResponseSchema,
      });
    },
    initialPageParam: 1,
    getNextPageParam: ({ page, pageSize, total }) =>
      page * pageSize < total ? page + 1 : undefined,
    // Each fetch signs new links, which makes the browser download every image again, so don't
    // refetch without a reason. The links last 7 days; an upload refreshes the list itself.
    staleTime: 60 * 60 * 1000,
  });
}
