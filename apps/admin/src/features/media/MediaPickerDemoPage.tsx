import { useState } from 'react';

import { MediaPicker, type PickedMedia } from './MediaPicker';

// Temporary, local dev only (see router.tsx). Delete once the hero editor uses the picker.
export function MediaPickerDemoPage() {
  const [image, setImage] = useState<PickedMedia | null>(null);
  const [either, setEither] = useState<PickedMedia | null>(null);

  return (
    <div className="flex flex-col gap-8 p-4 md:p-8">
      <h1 className="text-2xl font-bold">Media picker test page</h1>
      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Images only</h2>
        <MediaPicker type="IMAGE" value={image} onChange={setImage} />
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Image or video</h2>
        <MediaPicker value={either} onChange={setEither} />
      </section>
    </div>
  );
}
