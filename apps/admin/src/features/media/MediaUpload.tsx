import type { Media, MediaType } from '@nsbe/shared';
import { useEffect, useRef, useState } from 'react';

import { FileDropZone } from './FileDropZone';
import { checkFile } from './media-file';
import { readDimensions } from './read-dimensions';
import { type ChosenFile, UploadForm } from './UploadForm';
import type { useUploadMedia } from './useUploadMedia';

type MediaUploadProps = {
  type?: MediaType;
  uploader: ReturnType<typeof useUploadMedia>;
  submitLabel: string;
  onUploaded: (media: Media) => void;
};

// Choose a file, then describe and upload it.
export function MediaUpload({ type, uploader, submitLabel, onUploaded }: MediaUploadProps) {
  const [chosen, setChosen] = useState<ChosenFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Counts choices, so a slow file can't replace one chosen after it.
  const latestChoice = useRef(0);

  // A preview link keeps the file in memory until it's released.
  useEffect(() => {
    if (!chosen) return;
    return () => {
      URL.revokeObjectURL(chosen.previewUrl);
    };
  }, [chosen]);

  async function chooseFile(file: File) {
    const choice = ++latestChoice.current;
    setError(null);
    const check = checkFile(file, type);
    if (!check.ok) {
      setError(check.message);
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    try {
      const { width, height } = await readDimensions(previewUrl, check.type);
      if (choice === latestChoice.current) {
        setChosen({ file, type: check.type, previewUrl, width, height });
        return;
      }
    } catch {
      if (choice === latestChoice.current) {
        setError("That file can't be opened. It may be damaged or in an unsupported format.");
      }
    }
    URL.revokeObjectURL(previewUrl);
  }

  if (chosen) {
    return (
      <UploadForm
        chosen={chosen}
        uploader={uploader}
        submitLabel={submitLabel}
        onUploaded={onUploaded}
        onChangeFile={() => {
          uploader.reset();
          setChosen(null);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <FileDropZone type={type} onFile={(file) => void chooseFile(file)} />
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
