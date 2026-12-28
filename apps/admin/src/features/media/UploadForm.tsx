import { zodResolver } from '@hookform/resolvers/zod';
import type { Media, MediaType } from '@nsbe/shared';
import { Button } from '@nsbe/ui/components/button';
import { Progress } from '@nsbe/ui/components/progress';
import { useForm } from 'react-hook-form';

import { AltTextField } from './AltTextField';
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
  submitLabel: string;
  onChangeFile: () => void;
  onUploaded: (media: Media) => void;
};

export function UploadForm({
  chosen,
  uploader,
  submitLabel,
  onChangeFile,
  onUploaded,
}: UploadFormProps) {
  const { file, type, previewUrl, width, height } = chosen;
  const { isUploading, progress, error } = uploader;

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

      <AltTextField
        type={type}
        disabled={isUploading}
        error={errors.alt?.message}
        {...register('alt')}
      />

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
          {isUploading ? 'Uploading…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
