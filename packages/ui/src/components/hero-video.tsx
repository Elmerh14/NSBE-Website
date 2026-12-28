import { cn } from 'cn';
import { Pause, Play } from 'lucide-react';
import * as React from 'react';

import { usePrefersReducedMotion } from '../hooks/use-prefers-reduced-motion';

type HeroVideoProps = {
  src: string;
  /** What the video shows, for screen readers. */
  label?: string;
  className?: string;
};

// Not from shadcn (it has no equivalent). A silent, looping background video with a pause button.
// It fills its positioned parent. Visitors who ask for reduced motion get a still frame until
// they press play.
function HeroVideo({ src, label, className }: HeroVideoProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);

  React.useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (prefersReducedMotion) {
      video.pause();
    } else {
      play(video);
    }
  }, [prefersReducedMotion, src]);

  return (
    <>
      <video
        ref={videoRef}
        // "#t" makes iOS Safari show a frame before the video has played.
        src={`${src}#t=0.001`}
        aria-label={label}
        className={cn('absolute inset-0 size-full object-cover', className)}
        preload="metadata"
        muted
        loop
        playsInline
        onPlay={() => {
          setIsPlaying(true);
        }}
        onPause={() => {
          setIsPlaying(false);
        }}
      />
      <button
        type="button"
        aria-label={isPlaying ? 'Pause video' : 'Play video'}
        className="absolute right-4 bottom-4 z-20 flex size-11 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white outline-none hover:bg-black/80 focus-visible:ring-3 focus-visible:ring-white"
        onClick={() => {
          const video = videoRef.current;
          if (!video) return;
          if (video.paused) play(video);
          else video.pause();
        }}
      >
        {isPlaying ? (
          <Pause className="size-5" aria-hidden />
        ) : (
          <Play className="size-5" aria-hidden />
        )}
      </button>
    </>
  );
}

// The browser may refuse (e.g. low power mode). The still frame and play button remain.
function play(video: HTMLVideoElement) {
  video.play().catch(() => undefined);
}

export { HeroVideo };
