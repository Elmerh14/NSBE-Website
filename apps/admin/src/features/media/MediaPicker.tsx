import type { Media, MediaType } from '@nsbe/shared';
import { Button } from '@nsbe/ui/components/button';
import { useState } from 'react';

import { MediaPickerDialog } from './MediaPickerDialog';
import { MediaPreview } from './MediaPreview';

export type PickedMedia = Pick<Media, 'id' | 'url' | 'type' | 'alt'>;

const NOUNS = { IMAGE: 'image', VIDEO: 'video' } as const;

type MediaPickerProps = {
  /** Only offer this kind of file. Leave out to allow both. */
  type?: MediaType;
  value: PickedMedia | null;
  /** Hide the Remove button, for a field that can't be empty. */
  required?: boolean;
  onChange: (media: PickedMedia | null) => void;
};

// The form field for a photo or video: a preview plus buttons to choose, change or remove it.
// Removing only clears the field; the file stays in the library.
export function MediaPicker({ type, value, required = false, onChange }: MediaPickerProps) {
  const [open, setOpen] = useState(false);
  const noun = type ? NOUNS[type] : 'file';

  return (
    <div className="flex flex-col items-start gap-3">
      {value && (
        <MediaPreview media={value} className="max-h-48 max-w-full rounded-lg object-contain" />
      )}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setOpen(true);
          }}
        >
          {value ? `Change ${noun}` : `Choose ${noun}`}
        </Button>
        {value && !required && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              onChange(null);
            }}
          >
            Remove
          </Button>
        )}
      </div>

      {open && (
        <MediaPickerDialog
          type={type}
          onSelect={(media) => {
            onChange(media);
            setOpen(false);
          }}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
