import type { Media, MediaType } from '@nsbe/shared';
import { Button } from '@nsbe/ui/components/button';
import { Play } from 'lucide-react';

import { MediaPreview } from './MediaPreview';
import { useMediaList } from './useMediaList';

type MediaLibraryProps = {
  type?: MediaType;
  onSelect: (media: Media) => void;
  onUploadClick: () => void;
};

export function MediaLibrary({ type, onSelect, onUploadClick }: MediaLibraryProps) {
  const list = useMediaList(type);
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];

  if (list.isPending) {
    return <p className="text-muted-foreground py-8 text-center text-sm">Loading files…</p>;
  }

  if (!list.data) {
    return (
      <div className="flex flex-col items-center gap-3 py-8">
        <p role="alert" className="text-destructive text-sm">
          Couldn&apos;t load your files.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => void list.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-8">
        <p className="text-muted-foreground text-sm">Nothing uploaded yet.</p>
        <Button type="button" size="sm" onClick={onUploadClick}>
          Upload a file
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid grid-cols-2 gap-3 p-1 sm:grid-cols-4">
        {items.map((media) => (
          <li key={media.id}>
            <button
              type="button"
              aria-label={`Use ${media.alt ?? `file ${String(media.id)}`}`}
              title={media.alt ?? undefined}
              className="focus-visible:ring-ring/50 hover:ring-primary relative block aspect-square w-full cursor-pointer overflow-hidden rounded-lg ring-1 ring-transparent outline-none hover:ring-2 focus-visible:ring-3"
              onClick={() => {
                onSelect(media);
              }}
            >
              <MediaPreview media={media} className="size-full object-cover" />
              {media.type === 'VIDEO' && (
                <span className="absolute bottom-2 left-2 rounded-full bg-black/60 p-1.5 text-white">
                  <Play className="size-3" aria-hidden />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>

      {list.isFetchNextPageError && (
        <p role="alert" className="text-destructive text-center text-sm">
          Couldn&apos;t load more. Please try again.
        </p>
      )}
      {list.hasNextPage && (
        <Button
          type="button"
          variant="outline"
          className="self-center"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </div>
  );
}
