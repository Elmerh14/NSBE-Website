import { HeroBanner } from '@nsbe/ui/components/hero-banner';

import { SITE_MISSION, SITE_NAME } from '../layout/site';
import { HeroAction } from './HeroAction';
import { useHero } from './useHero';

const HEIGHT = 'min-h-[min(80svh,44rem)]';

export function HeroSection() {
  const { data: hero, isPending } = useHero();

  // Hold the space, so the page doesn't jump or flash the welcome text first.
  if (isPending) return <div className={`bg-muted ${HEIGHT}`} aria-busy />;

  // Nothing saved yet, or the API is down.
  if (!hero) {
    return (
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-24">
        <h1 className="text-4xl font-bold md:text-5xl">Welcome to {SITE_NAME}</h1>
        <p className="text-muted-foreground max-w-2xl text-lg">{SITE_MISSION}</p>
      </div>
    );
  }

  return (
    <HeroBanner
      media={hero.media}
      headline={hero.headline}
      subheadline={hero.subheadline}
      action={
        hero.ctaText && hero.ctaLink ? (
          <HeroAction text={hero.ctaText} link={hero.ctaLink} />
        ) : undefined
      }
      className={HEIGHT}
    />
  );
}
