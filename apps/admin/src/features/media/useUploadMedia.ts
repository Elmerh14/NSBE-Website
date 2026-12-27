import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { MEDIA_QUERY_KEY } from './query-keys';
import { type UploadInput, uploadMedia } from './upload-media';

export function useUploadMedia() {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState(0);
  const controller = useRef<AbortController | null>(null);

  const mutation = useMutation({
    mutationFn: (input: UploadInput) => {
      const current = new AbortController();
      controller.current = current;
      setProgress(0);
      return uploadMedia(input, { signal: current.signal, onProgress: setProgress });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MEDIA_QUERY_KEY }),
  });

  // Cancelling is the admin's own choice, so it isn't shown as an error.
  const cancelled = mutation.error instanceof DOMException && mutation.error.name === 'AbortError';

  return {
    upload: mutation.mutate,
    reset: mutation.reset,
    cancel: () => {
      controller.current?.abort();
    },
    isUploading: mutation.isPending,
    error: cancelled ? null : mutation.error,
    progress,
  };
}
