import { zodResolver } from '@hookform/resolvers/zod';
import type { Media, MediaType } from '@nsbe/shared';
import { Button } from '@nsbe/ui/components/button';
import { Label } from '@nsbe/ui/components/label';
import { Progress } from '@nsbe/ui/components/progress';
import { Textarea } from '@nsbe/ui/components/textarea';
import { useForm } from 'react-hook-form';

import { altFormSchema, uploadErrorMessage } from './media-file';
import { MediaPreview } from './MediaPreview';
import type { useUploadMedia } from './useUploadMedia';

export type ChosenFile = {
  file: File;
  type: MediaType;
  previewUrl: string;
  width: number;
  height: number;
};

type UploadFormProps = {
  chosen: ChosenFile;
  uploader: ReturnType<typeof useUploadMedia>;
  onChangeFile: () => void;
  onUploaded: (media: Media) => void;
};

export function UploadForm({ chosen, uploader, onChangeFile, onUploaded }: UploadFormProps) {
  const { file, type, previewUrl, width, height } = chosen;
  const { isUploading, progress, error } = uploader;
  const isImage = type === 'IMAGE';

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(altFormSchema(type)), defaultValues: { alt: '' } });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        // React sends submit events up through dialogs, so without this the editor form that
        // opened the picker would be submitted too.
        e.stopPropagation();
        void handleSubmit(({ alt }) => {
          uploader.upload({ file, width, height, alt }, { onSuccess: onUploaded });
        })(e);
      }}
      noValidate
    >
      <MediaPreview
        media={{ url: previewUrl, type, alt: 'Preview of the chosen file' }}
        className="max-h-64 w-full rounded-lg object-contain"
      />
      <p className="text-muted-foreground truncate text-sm">
        {file.name} ({width} × {height})
      </p>

      <div className="flex flex-col gap-2">
        <Label htmlFor="media-alt">{isImage ? 'Alt text' : 'Description (optional)'}</Label>
        <Textarea
          id="media-alt"
          aria-describedby="media-alt-hint"
          aria-invalid={errors.alt ? true : undefined}
          disabled={isUploading}
          {...register('alt')}
        />
        <p id="media-alt-hint" className="text-muted-foreground text-sm">
          Say what it shows, for people using screen readers. For example: “Members at the fall
          career fair”.
        </p>
        {errors.alt?.message && (
          <p role="alert" className="text-destructive text-sm">
            {errors.alt.message}
          </p>
        )}
      </div>

      {isUploading && (
        <div className="flex items-center gap-3">
          <Progress value={progress} aria-label="Upload progress" />
          <span className="text-muted-foreground w-10 text-right text-sm tabular-nums">
            {progress}%
          </span>
        </div>
      )}
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {uploadErrorMessage(error)}
        </p>
      )}

      <div className="flex justify-end gap-2">
        {isUploading ? (
          <Button type="button" variant="outline" onClick={uploader.cancel}>
            Cancel upload
          </Button>
        ) : (
          <Button type="button" variant="outline" onClick={onChangeFile}>
            Choose a different file
          </Button>
        )}
        <Button type="submit" disabled={isUploading}>
          {isUploading ? 'Uploading…' : 'Upload and use'}
        </Button>
      </div>
    </form>
  );
}
