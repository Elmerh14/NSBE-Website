import { type Media, MediaTypeSchema } from '@nsbe/shared';
import { Button } from '@nsbe/ui/components/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@nsbe/ui/components/tabs';
import { Upload } from 'lucide-react';
import { useState } from 'react';

import { MediaDetailsDialog } from './MediaDetailsDialog';
import { MediaLibrary } from './MediaLibrary';
import { MediaUploadDialog } from './MediaUploadDialog';

const FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'IMAGE', label: 'Images' },
  { value: 'VIDEO', label: 'Videos' },
] as const;

export function MediaPage() {
  const [filter, setFilter] = useState<string>('ALL');
  const [selected, setSelected] = useState<Media | null>(null);
  const [uploading, setUploading] = useState(false);
  // 'ALL' isn't a media type, so it means no filter.
  const type = MediaTypeSchema.safeParse(filter).data;

  function openUpload() {
    setUploading(true);
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Media</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Every photo and video uploaded for the website.
          </p>
        </div>
        <Button onClick={openUpload}>
          <Upload />
          Upload
        </Button>
      </div>

      <Tabs value={filter} onValueChange={setFilter} className="gap-4">
        <TabsList aria-label="Filter by type">
          {FILTERS.map(({ value, label }) => (
            <TabsTrigger key={value} value={value} className="px-3">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={filter}>
          <MediaLibrary
            type={type}
            actionLabel="Open"
            gridClassName="sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"
            onSelect={setSelected}
            onUploadClick={openUpload}
          />
        </TabsContent>
      </Tabs>

      {selected && (
        <MediaDetailsDialog
          media={selected}
          onClose={() => {
            setSelected(null);
          }}
        />
      )}

      {uploading && (
        <MediaUploadDialog
          onUploaded={(media) => {
            setUploading(false);
            // Don't leave the new file hidden behind the other filter.
            if (type && type !== media.type) setFilter('ALL');
          }}
          onClose={() => {
            setUploading(false);
          }}
        />
      )}
    </div>
  );
}
