import type { MediaType } from '@nsbe/shared';

export type Dimensions = { width: number; height: number };

// Loads the file in the browser to learn its size in pixels.
// Rejects if the browser can't open it, e.g. a damaged file or an unsupported video format.
export function readDimensions(url: string, type: MediaType): Promise<Dimensions> {
  return new Promise((resolve, reject) => {
    function fail() {
      reject(new Error('The browser could not open this file'));
    }

    if (type === 'IMAGE') {
      const image = new Image();
      image.onload = () => {
        resolve({ width: image.naturalWidth, height: image.naturalHeight });
      };
      image.onerror = fail;
      image.src = url;
      return;
    }

    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      // An mp4 with only sound, or a format this browser can't show, has no picture size.
      if (video.videoWidth === 0) fail();
      else resolve({ width: video.videoWidth, height: video.videoHeight });
    };
    video.onerror = fail;
    video.src = url;
  });
}
