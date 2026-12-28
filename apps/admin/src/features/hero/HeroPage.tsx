import { Button } from '@nsbe/ui/components/button';

import { HeroForm } from './HeroForm';
import { useHero } from './useHero';

export function HeroPage() {
  const hero = useHero();

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-bold">Hero</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          The big photo or video at the top of the home page.
        </p>
      </div>

      {hero.isPending && <p className="text-muted-foreground text-sm">Loading hero…</p>}

      {hero.isError && (
        <div className="flex items-center gap-4">
          <p role="alert" className="text-destructive text-sm">
            Couldn&apos;t load the hero.
          </p>
          <Button variant="outline" size="sm" onClick={() => void hero.refetch()}>
            Try again
          </Button>
        </div>
      )}

      {/* Rendered only once loaded, so the form starts with the saved values. */}
      {hero.data !== undefined && <HeroForm hero={hero.data} />}
    </div>
  );
}
