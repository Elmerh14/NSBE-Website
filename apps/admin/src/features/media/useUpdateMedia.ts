import { type MediaListResponse, MediaResponseSchema, type UpdateMediaRequest } from '@nsbe/shared';
import { type InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';

import { apiFetch, isApiError } from '../../lib/api';
import { withUpdatedAlt } from './media-cache';
import { MEDIA_LIST_QUERY_KEY, MEDIA_QUERY_KEY } from './query-keys';

export function useUpdateMedia(mediaId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdateMediaRequest) =>
      apiFetch(`/api/admin/media/${String(mediaId)}`, {
        method: 'PATCH',
        body,
        schema: MediaResponseSchema,
      }),
    onSuccess: ({ media }) => {
      queryClient.setQueriesData<InfiniteData<MediaListResponse>>(
        { queryKey: MEDIA_LIST_QUERY_KEY },
        (list) => withUpdatedAlt(list, media),
      );
    },
    onError: (error) => {
      // Someone else deleted it, so the list is out of date.
      if (isApiError(error, 'MEDIA_NOT_FOUND')) {
        void queryClient.invalidateQueries({ queryKey: MEDIA_QUERY_KEY });
      }
    },
  });
}
