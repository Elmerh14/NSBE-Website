import { describe, expect, it } from 'vitest';

import { ALLOWED_MEDIA_MIMES, isAllowedMediaMime, MEDIA_RULES } from './media';

describe('media allow-list', () => {
  it('allows only the listed types', () => {
    expect(ALLOWED_MEDIA_MIMES).toEqual(['image/jpeg', 'image/png', 'image/webp', 'video/mp4']);
    expect(isAllowedMediaMime('image/png')).toBe(true);
    expect(isAllowedMediaMime('image/svg+xml')).toBe(false);
  });

  it('does not treat built-in object keys as allowed types', () => {
    expect(isAllowedMediaMime('toString')).toBe(false);
    expect(isAllowedMediaMime('__proto__')).toBe(false);
    expect(isAllowedMediaMime('constructor')).toBe(false);
  });

  it('gives videos a larger limit than images', () => {
    expect(MEDIA_RULES['video/mp4'].maxBytes).toBeGreaterThan(MEDIA_RULES['image/jpeg'].maxBytes);
  });
});
