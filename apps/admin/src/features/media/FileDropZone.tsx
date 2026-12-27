import type { MediaType } from '@nsbe/shared';
import { cn } from '@nsbe/ui/lib/utils';
import { Upload } from 'lucide-react';
import { useState } from 'react';

import { acceptFor, describeLimits } from './media-file';

type FileDropZoneProps = {
  type?: MediaType;
  onFile: (file: File) => void;
};

// Custom because shadcn has no drop zone. It's a <label> around a real file input, so clicking
// anywhere on it opens the file chooser, and it works from the keyboard.
export function FileDropZone({ type, onFile }: FileDropZoneProps) {
  const [dragging, setDragging] = useState(false);

  return (
    <label
      className={cn(
        'border-input hover:bg-muted/50 has-focus-visible:border-ring has-focus-visible:ring-ring/50 flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-12 text-center has-focus-visible:ring-3',
        dragging && 'border-primary bg-muted',
      )}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => {
        setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files.item(0);
        if (file) onFile(file);
      }}
    >
      <Upload className="text-muted-foreground size-6" aria-hidden />
      <span className="font-medium">Drag a file here, or click to choose one</span>
      <span className="text-muted-foreground text-sm">{describeLimits(type)}</span>
      <input
        type="file"
        className="sr-only"
        accept={acceptFor(type)}
        onChange={(e) => {
          const file = e.target.files?.item(0);
          // Cleared so choosing the same file again still counts as a change.
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
    </label>
  );
}
