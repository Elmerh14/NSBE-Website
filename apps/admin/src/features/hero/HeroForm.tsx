import { zodResolver } from '@hookform/resolvers/zod';
import { type Hero, type UpdateHeroRequest, UpdateHeroRequestSchema } from '@nsbe/shared';
import { Button } from '@nsbe/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@nsbe/ui/components/card';
import { Input } from '@nsbe/ui/components/input';
import { Label } from '@nsbe/ui/components/label';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { MediaPicker, type PickedMedia } from '../media/MediaPicker';
import { heroErrorMessage, toFormValues } from './hero-form';
import { HeroPreview } from './HeroPreview';
import { useUpdateHero } from './useUpdateHero';

export type HeroFormValues = z.input<typeof UpdateHeroRequestSchema>;

const TEXT_FIELDS = [
  { name: 'headline', label: 'Headline', placeholder: 'Engineers who lift others' },
  {
    name: 'subheadline',
    label: 'Line under the headline (optional)',
    placeholder: 'One short sentence about the chapter',
  },
  { name: 'ctaText', label: 'Button text (optional)', placeholder: 'Join NSBE' },
  {
    name: 'ctaLink',
    label: 'Button link (optional)',
    placeholder: 'https://forms.gle/… or /contact',
  },
] as const;

type HeroFormProps = {
  /** null if nothing has been saved yet. */
  hero: Hero | null;
};

export function HeroForm({ hero }: HeroFormProps) {
  const updateHero = useUpdateHero();
  // The form holds only the file's id; the preview needs its link and type too.
  const [media, setMedia] = useState<PickedMedia | null>(hero?.media ?? null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isDirty },
  } = useForm<HeroFormValues, unknown, UpdateHeroRequest>({
    resolver: zodResolver(UpdateHeroRequestSchema),
    defaultValues: toFormValues(hero),
  });

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) =>
        void handleSubmit((body) => {
          updateHero.mutate(body, {
            // Start "unsaved changes" tracking again from what was actually saved.
            onSuccess: ({ hero: saved }) => {
              reset(toFormValues(saved));
            },
          });
        })(e)
      }
      noValidate
    >
      <HeroPreview control={control} media={media} />

      {/* Locked while saving, so nothing typed is lost when the saved values come back. */}
      <fieldset disabled={updateHero.isPending} className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Photo or video</CardTitle>
            <CardDescription>
              Wide files work best. Videos play silently; keep them short, ideally under 10 MB.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <MediaPicker
              required
              value={media}
              onChange={(picked) => {
                if (!picked) return;
                setMedia(picked);
                setValue('mediaId', picked.id, { shouldDirty: true, shouldValidate: true });
              }}
            />
            {errors.mediaId?.message && (
              <p role="alert" className="text-destructive text-sm">
                {errors.mediaId.message}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Text</CardTitle>
            <CardDescription>Shown on top of the photo or video.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {TEXT_FIELDS.map(({ name, label, placeholder }) => {
              const message = errors[name]?.message;
              return (
                <div key={name} className="flex flex-col gap-2">
                  <Label htmlFor={name}>{label}</Label>
                  <Input
                    id={name}
                    placeholder={placeholder}
                    autoComplete="off"
                    aria-invalid={message ? true : undefined}
                    {...register(name)}
                  />
                  {message && (
                    <p role="alert" className="text-destructive text-sm">
                      {message}
                    </p>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      </fieldset>

      <div className="flex items-center justify-end gap-4">
        {updateHero.isError && (
          <p role="alert" className="text-destructive text-sm">
            {heroErrorMessage(updateHero.error)}
          </p>
        )}
        {!updateHero.isError && isDirty && (
          <p className="text-muted-foreground text-sm">Unsaved changes</p>
        )}
        {!updateHero.isError && !isDirty && updateHero.isSuccess && (
          <p role="status" className="text-muted-foreground text-sm">
            Saved
          </p>
        )}
        <Button type="submit" disabled={updateHero.isPending}>
          {updateHero.isPending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  );
}
