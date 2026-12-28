import type { Media } from '@nsbe/shared';
import { cn } from '@nsbe/ui/lib/utils';

type MediaPreviewProps = {
  media: Pick<Media, 'url' | 'type' | 'alt'>;
  className?: string;
  /** Let a video be played. */
  controls?: boolean;
};

// An image or video. Without `controls`, a video just shows its first frame.
export function MediaPreview({ media, className, controls = false }: MediaPreviewProps) {
  if (media.type === 'VIDEO') {
    return (
      <video
        src={media.url}
        aria-label={media.alt ?? 'Video'}
        className={cn('bg-muted', className)}
        preload="metadata"
        controls={controls}
        muted={!controls}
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
