import type { UpdateHeroRequest } from '@nsbe/shared';
import { Button } from '@nsbe/ui/components/button';
import { HeroBanner } from '@nsbe/ui/components/hero-banner';
import { type Control, useWatch } from 'react-hook-form';

import type { PickedMedia } from '../media/MediaPicker';
import type { HeroFormValues } from './HeroForm';

type HeroPreviewProps = {
  control: Control<HeroFormValues, unknown, UpdateHeroRequest>;
  media: PickedMedia | null;
};

// The home page hero with whatever is in the form right now, saved or not.
export function HeroPreview({ control, media }: HeroPreviewProps) {
  const [headline, subheadline, ctaText] = useWatch({
    control,
    name: ['headline', 'subheadline', 'ctaText'],
  });

  return (
    <section aria-label="Preview" className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">Preview</h2>
      <div className="overflow-hidden rounded-xl border">
        <HeroBanner
          media={media}
          headline={headline.trim() || 'Your headline'}
          headlineAs="p"
          subheadline={subheadline?.trim()}
          action={
            ctaText?.trim() ? (
              // Looks like the real button but goes nowhere, so a click can't lose unsaved changes.
              <Button asChild size="xl" variant="secondary">
                <span>{ctaText.trim()}</span>
              </Button>
            ) : undefined
          }
          className="min-h-96"
        />
      </div>
    </section>
  );
}
