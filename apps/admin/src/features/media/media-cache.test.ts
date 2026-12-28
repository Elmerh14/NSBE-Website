import type { Media } from '@nsbe/shared';
import { describe, expect, it } from 'vitest';

import { withUpdatedAlt } from './media-cache';

function media(id: number): Media {
  return {
    id,
    s3Key: `media/${String(id)}.jpg`,
    url: `https://files.example.com/${String(id)}?signature=old`,
    type: 'IMAGE',
    mime: 'image/jpeg',
    width: 100,
    height: 100,
    alt: 'Old',
    uploadedById: 1,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
}

describe('withUpdatedAlt', () => {
  const list = {
    pages: [
      { items: [media(3), media(2)], page: 1, pageSize: 2, total: 3 },
      { items: [media(1)], page: 2, pageSize: 2, total: 3 },
    ],
    pageParams: [1, 2],
  };
  const change = { id: 1, alt: 'New', updatedAt: '2026-12-27T00:00:00.000Z' };

  it('changes only that file, on any page, and keeps its link', () => {
    const items = withUpdatedAlt(list, change)?.pages.flatMap((page) => page.items);

    expect(items).toEqual([media(3), media(2), { ...media(1), ...change }]);
  });

  it('leaves a list that is not loaded alone', () => {
    expect(withUpdatedAlt(undefined, change)).toBeUndefined();
  });
});
