import type { Media, MediaType } from '@nsbe/shared';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@nsbe/ui/components/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@nsbe/ui/components/tabs';
import { useState } from 'react';

import { MediaLibrary } from './MediaLibrary';
import { MediaUpload } from './MediaUpload';
import { useUploadMedia } from './useUploadMedia';

const TITLES = { IMAGE: 'Choose an image', VIDEO: 'Choose a video' } as const;

type MediaPickerDialogProps = {
  /** Only offer this kind of file. Leave out to allow both. */
  type?: MediaType;
  onSelect: (media: Media) => void;
  onClose: () => void;
};

export function MediaPickerDialog({ type, onSelect, onClose }: MediaPickerDialogProps) {
  const [tab, setTab] = useState('library');
  // Held here rather than in the Upload tab, so the dialog knows when an upload is running.
  const uploader = useUploadMedia();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !uploader.isUploading) onClose();
      }}
    >
      <DialogContent
        className="flex max-h-[85dvh] flex-col sm:max-w-2xl"
        // A file dropped beside the drop zone would otherwise open in the browser, losing the page.
        onDragOver={(e) => {
          e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{type ? TITLES[type] : 'Choose an image or video'}</DialogTitle>
          <DialogDescription>Pick a file you already have, or upload a new one.</DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab} className="min-h-0">
          <TabsList>
            <TabsTrigger value="library" disabled={uploader.isUploading}>
              Library
            </TabsTrigger>
            <TabsTrigger value="upload">Upload</TabsTrigger>
          </TabsList>
          <TabsContent value="library" className="min-h-0 overflow-y-auto">
            <MediaLibrary
              type={type}
              actionLabel="Use"
              onSelect={onSelect}
              onUploadClick={() => {
                setTab('upload');
              }}
            />
          </TabsContent>
          <TabsContent value="upload" className="min-h-0 overflow-y-auto p-1">
            <MediaUpload
              type={type}
              uploader={uploader}
              submitLabel="Upload and use"
              onUploaded={onSelect}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
