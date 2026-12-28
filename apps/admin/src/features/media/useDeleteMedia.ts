import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiFetch, isApiError } from '../../lib/api';
import { MEDIA_QUERY_KEY } from './query-keys';

export function useDeleteMedia(mediaId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiFetch(`/api/admin/media/${String(mediaId)}`, { method: 'DELETE' }),
    // Refetched rather than edited in the cache: removing a file shifts every later page by one.
    onSettled: (_data, error) => {
      if (!error || isApiError(error, 'MEDIA_NOT_FOUND')) {
        void queryClient.invalidateQueries({ queryKey: MEDIA_QUERY_KEY });
      }
    },
  });
}
