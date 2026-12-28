import { UpdateHeroRequestSchema } from '@nsbe/shared';
import { describe, expect, it } from 'vitest';

import { ApiRequestError } from '../../lib/api';
import { heroErrorMessage, toFormValues } from './hero-form';

describe('toFormValues', () => {
  it('starts empty when nothing is saved, and that cannot be submitted', () => {
    const values = toFormValues(null);
    expect(values).toEqual({
      mediaId: undefined,
      headline: '',
      subheadline: '',
      ctaText: '',
      ctaLink: '',
    });
    expect(UpdateHeroRequestSchema.safeParse(values).success).toBe(false);
  });

  it('gives a saved hero back unchanged when it is submitted again', () => {
    const text = { headline: 'Hi', subheadline: null, ctaText: null, ctaLink: null };
    const media = { id: 7, url: 'https://files.example.com/7', type: 'IMAGE', alt: 'x' } as const;

    expect(UpdateHeroRequestSchema.parse(toFormValues({ ...text, media }))).toEqual({
      ...text,
      mediaId: 7,
    });
  });
});

describe('heroErrorMessage', () => {
  it('explains a deleted file, and hides unexpected errors', () => {
    expect(heroErrorMessage(new ApiRequestError(400, 'MEDIA_NOT_FOUND', 'Choose another'))).toBe(
      'Choose another',
    );
    expect(heroErrorMessage(new Error('secret detail'))).not.toContain('secret');
  });
});
