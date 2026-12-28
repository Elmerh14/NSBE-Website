import { cn } from 'cn';
import * as React from 'react';

import { HeroVideo } from './hero-video';

type HeroBannerProps = {
  media: { url: string; type: 'IMAGE' | 'VIDEO'; alt: string | null } | null;
  headline: string;
  subheadline?: string | null;
  /** The button, usually <Button asChild size="xl" variant="secondary">. */
  action?: React.ReactNode;
  /** 'p' for the admin preview, so that page keeps a single h1. */
  headlineAs?: 'h1' | 'p';
  /** Sets the height, e.g. min-h-96. */
  className?: string;
};

// Not from shadcn (it has no equivalent). The home page hero, shared so the admin preview looks
// exactly like the real page. Text sizes follow the banner's own width (container queries), not
// the screen's, and the banner grows if the text needs more room.
function HeroBanner({
  media,
  headline,
  subheadline,
  action,
  headlineAs: Headline = 'h1',
  className,
}: HeroBannerProps) {
  return (
    <section className="@container relative isolate overflow-hidden bg-neutral-900 text-white">
      {media?.type === 'IMAGE' && (
        <img
          src={media.url}
          alt={media.alt ?? ''}
          className="absolute inset-0 size-full object-cover"
          fetchPriority="high"
        />
      )}
      {media?.type === 'VIDEO' && (
        // A fresh player for each file, so a new video starts by itself.
        <HeroVideo key={media.url} src={media.url} label={media.alt ?? undefined} />
      )}
      {/* The tint keeps white text readable even on a white photo. */}
      <div className="pointer-events-none absolute inset-0 z-10 bg-black/55" />
      <div
        className={cn(
          'pointer-events-none relative z-10 flex flex-col items-center justify-center gap-4 px-6 py-20 text-center @3xl:gap-6',
          className,
        )}
      >
        <Headline className="max-w-4xl text-4xl font-bold text-balance wrap-anywhere @3xl:text-6xl">
          {headline}
        </Headline>
        {subheadline && (
          <p className="max-w-2xl text-lg text-pretty wrap-anywhere @3xl:text-xl">{subheadline}</p>
        )}
        {action && <div className="pointer-events-auto mt-2">{action}</div>}
      </div>
    </section>
  );
}

export { HeroBanner };
