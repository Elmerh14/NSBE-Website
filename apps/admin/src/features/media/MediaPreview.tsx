import type { Media } from '@nsbe/shared';
import { cn } from '@nsbe/ui/lib/utils';

type MediaPreviewProps = {
  media: Pick<Media, 'url' | 'type' | 'alt'>;
  className?: string;
};

// A still picture of an image or video. Videos show their first frame and don't play.
export function MediaPreview({ media, className }: MediaPreviewProps) {
  if (media.type === 'VIDEO') {
    return (
      <video
        src={media.url}
        aria-label={media.alt ?? 'Video'}
        className={cn('bg-muted', className)}
        preload="metadata"
        muted
        playsInline
      />
    );
  }
  return (
    <img
      src={media.url}
      alt={media.alt ?? ''}
      className={cn('bg-muted', className)}
      loading="lazy"
      decoding="async"
    />
  );
}
