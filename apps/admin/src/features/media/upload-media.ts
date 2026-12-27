import { type Media, MediaResponseSchema, UploadUrlResponseSchema } from '@nsbe/shared';

import { apiFetch } from '../../lib/api';

export type UploadInput = {
  file: File;
  width: number;
  height: number;
  alt: string;
};

type UploadOptions = {
  signal: AbortSignal;
  /** Called with 0 to 100. */
  onProgress: (percent: number) => void;
};

// Sends the file straight to Filebase. Uses XMLHttpRequest because fetch can't report upload
// progress. The type must match the one the URL was signed for, or Filebase refuses it.
function putFile(url: string, file: File, { signal, onProgress }: UploadOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    function abort() {
      xhr.abort();
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Storage refused the upload (${String(xhr.status)})`));
    };
    xhr.onerror = () => {
      reject(new Error('The upload was interrupted'));
    };
    xhr.onabort = () => {
      reject(new DOMException('Upload cancelled', 'AbortError'));
    };
    xhr.onloadend = () => {
      signal.removeEventListener('abort', abort);
    };

    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', file.type);
    signal.addEventListener('abort', abort);
    xhr.send(file);
  });
}

// The three steps of an upload: get a signed URL, send the file to storage, save the record.
// Cancelling before the last step leaves nothing in the media library.
export async function uploadMedia(
  { file, width, height, alt }: UploadInput,
  options: UploadOptions,
): Promise<Media> {
  const { uploadUrl, s3Key } = await apiFetch('/api/admin/media/upload-url', {
    method: 'POST',
    body: { mime: file.type, size: file.size },
    schema: UploadUrlResponseSchema,
  });
  options.signal.throwIfAborted();

  await putFile(uploadUrl, file, options);
  options.signal.throwIfAborted();

  const { media } = await apiFetch('/api/admin/media', {
    method: 'POST',
    body: { s3Key, width, height, alt },
    schema: MediaResponseSchema,
  });
  return media;
}
