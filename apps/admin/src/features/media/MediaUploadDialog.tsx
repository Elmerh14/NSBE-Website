import type { Media } from '@nsbe/shared';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@nsbe/ui/components/dialog';

import { MediaUpload } from './MediaUpload';
import { useUploadMedia } from './useUploadMedia';

type MediaUploadDialogProps = {
  onUploaded: (media: Media) => void;
  onClose: () => void;
};

export function MediaUploadDialog({ onUploaded, onClose }: MediaUploadDialogProps) {
  const uploader = useUploadMedia();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !uploader.isUploading) onClose();
      }}
    >
      <DialogContent
        className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl"
        // A file dropped beside the drop zone would otherwise open in the browser, losing the page.
        onDragOver={(e) => {
          e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>Upload a file</DialogTitle>
          <DialogDescription>Add an image or video to the library.</DialogDescription>
        </DialogHeader>
        <MediaUpload uploader={uploader} submitLabel="Upload" onUploaded={onUploaded} />
      </DialogContent>
    </Dialog>
  );
}
