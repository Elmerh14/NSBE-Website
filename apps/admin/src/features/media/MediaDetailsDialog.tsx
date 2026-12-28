import { zodResolver } from '@hookform/resolvers/zod';
import type { Media } from '@nsbe/shared';
import { Button } from '@nsbe/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@nsbe/ui/components/dialog';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { ConfirmDialog } from '../common/ConfirmDialog';
import { AltTextField } from './AltTextField';
import { altFormSchema, mediaErrorMessage } from './media-file';
import { MediaPreview } from './MediaPreview';
import { useDeleteMedia } from './useDeleteMedia';
import { useUpdateMedia } from './useUpdateMedia';

const NOUNS = { IMAGE: 'image', VIDEO: 'video' } as const;

function describeFile({ width, height, createdAt }: Media): string {
  const uploaded = `Uploaded ${new Date(createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}`;
  return width && height ? `${uploaded} · ${String(width)} × ${String(height)}` : uploaded;
}

type MediaDetailsDialogProps = {
  media: Media;
  onClose: () => void;
};

// One file from the library: a larger preview, its alt text, and delete.
export function MediaDetailsDialog({ media, onClose }: MediaDetailsDialogProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const update = useUpdateMedia(media.id);
  const remove = useDeleteMedia(media.id);
  const noun = NOUNS[media.type];

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(altFormSchema(media.type)),
    defaultValues: { alt: media.alt ?? '' },
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !update.isPending) onClose();
      }}
    >
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{media.type === 'IMAGE' ? 'Image details' : 'Video details'}</DialogTitle>
          <DialogDescription>{describeFile(media)}</DialogDescription>
        </DialogHeader>

        <MediaPreview
          media={media}
          controls
          className="max-h-[45dvh] w-full rounded-lg object-contain"
        />

        <form
          className="flex flex-col gap-4"
          onSubmit={(e) =>
            void handleSubmit((values) => {
              update.mutate(values, { onSuccess: onClose });
            })(e)
          }
          noValidate
        >
          <AltTextField
            type={media.type}
            disabled={update.isPending}
            error={errors.alt?.message}
            {...register('alt')}
          />
          {update.error && (
            <p role="alert" className="text-destructive text-sm">
              {mediaErrorMessage(update.error)}
            </p>
          )}
          <div className="flex justify-between gap-2">
            <Button
              type="button"
              variant="destructive"
              disabled={update.isPending}
              onClick={() => {
                remove.reset();
                setConfirmingDelete(true);
              }}
            >
              Delete
            </Button>
            <Button type="submit" disabled={!isDirty || update.isPending}>
              {update.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>

        {confirmingDelete && (
          <ConfirmDialog
            title={`Delete this ${noun}?`}
            description="It's removed from the library for good. This can't be undone."
            confirmLabel={remove.isPending ? 'Deleting…' : 'Delete'}
            destructive
            isPending={remove.isPending}
            errorMessage={remove.error && mediaErrorMessage(remove.error)}
            onConfirm={() => {
              remove.mutate(undefined, { onSuccess: onClose });
            }}
            onClose={() => {
              setConfirmingDelete(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
