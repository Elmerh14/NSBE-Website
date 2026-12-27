import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { uploadMedia } from './upload-media';

const MEDIA = {
  id: 1,
  s3Key: 'media/a.png',
  url: 'https://storage.test/media/a.png?signed',
  type: 'IMAGE',
  mime: 'image/png',
  width: 2,
  height: 3,
  alt: 'Members',
  uploadedById: 1,
  createdAt: '2026-12-26T00:00:00.000Z',
  updatedAt: '2026-12-26T00:00:00.000Z',
};
const INPUT = {
  file: new File(['abc'], 'a.png', { type: 'image/png' }),
  width: 2,
  height: 3,
  alt: 'Members',
};

// Stands in for the browser's XMLHttpRequest, which Node doesn't have.
class FakeXhr {
  static last: FakeXhr;
  static status = 200;
  static hang = false;
  upload: { onprogress?: (e: object) => void } = {};
  status = 0;
  onload?: () => void;
  onabort?: () => void;
  onloadend?: () => void;
  open = vi.fn();
  setRequestHeader = vi.fn();
  send = vi.fn(() => {
    if (FakeXhr.hang) return;
    this.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 2 });
    this.status = FakeXhr.status;
    this.onload?.();
    this.onloadend?.();
  });
  abort = vi.fn(() => {
    this.onabort?.();
    this.onloadend?.();
  });
  constructor() {
    FakeXhr.last = this;
  }
}

describe('uploadMedia', () => {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

  beforeEach(() => {
    FakeXhr.status = 200;
    FakeXhr.hang = false;
    fetchMock.mockReset().mockImplementation((url) =>
      Promise.resolve(
        url.endsWith('/upload-url')
          ? Response.json({
              uploadUrl: 'https://storage.test/put',
              s3Key: MEDIA.s3Key,
              expiresInSeconds: 300,
            })
          : Response.json({ media: MEDIA }, { status: 201 }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('gets a URL, sends the file to storage with its type, then saves the record', async () => {
    const onProgress = vi.fn();

    const media = await uploadMedia(INPUT, { signal: new AbortController().signal, onProgress });

    expect(media).toEqual(MEDIA);
    expect(FakeXhr.last.open).toHaveBeenCalledWith('PUT', 'https://storage.test/put');
    expect(FakeXhr.last.setRequestHeader).toHaveBeenCalledWith('Content-Type', 'image/png');
    expect(FakeXhr.last.send).toHaveBeenCalledWith(INPUT.file);
    expect(onProgress).toHaveBeenCalledWith(50);
    const bodies = fetchMock.mock.calls.map(
      ([, init]) => JSON.parse(init.body as string) as unknown,
    );
    expect(bodies).toEqual([
      { mime: 'image/png', size: 3 },
      { s3Key: MEDIA.s3Key, width: 2, height: 3, alt: 'Members' },
    ]);
  });

  it('saves nothing if storage refuses the file', async () => {
    FakeXhr.status = 403;

    const upload = uploadMedia(INPUT, {
      signal: new AbortController().signal,
      onProgress: vi.fn(),
    });

    await expect(upload).rejects.toThrow('403');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('saves nothing if the upload is cancelled', async () => {
    FakeXhr.hang = true;
    const controller = new AbortController();

    const upload = uploadMedia(INPUT, { signal: controller.signal, onProgress: vi.fn() });
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(FakeXhr.last.send).toHaveBeenCalled();
    });
    controller.abort();

    await expect(upload).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
