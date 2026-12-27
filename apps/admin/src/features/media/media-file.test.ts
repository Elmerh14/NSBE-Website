import { describe, expect, it } from 'vitest';

import { acceptFor, altFormSchema, checkFile, describeLimits } from './media-file';

const MIB = 1024 * 1024;

describe('media file rules', () => {
  it('offers only the wanted kind of file', () => {
    expect(acceptFor('VIDEO')).toBe('video/mp4');
    expect(acceptFor('IMAGE')).toBe('image/jpeg,image/png,image/webp');
    expect(acceptFor(undefined)).toContain('video/mp4');
  });

  it('describes the limits in words', () => {
    expect(describeLimits('IMAGE')).toBe('JPG, PNG or WEBP up to 10 MB');
    expect(describeLimits(undefined)).toBe('JPG, PNG or WEBP up to 10 MB; MP4 up to 100 MB');
  });

  it('accepts a file up to its size limit', () => {
    expect(checkFile({ type: 'image/png', size: 10 * MIB }, 'IMAGE')).toEqual({
      ok: true,
      type: 'IMAGE',
    });
    expect(checkFile({ type: 'image/png', size: 10 * MIB + 1 }, 'IMAGE').ok).toBe(false);
    expect(checkFile({ type: 'video/mp4', size: 50 * MIB }, undefined).ok).toBe(true);
  });

  it('refuses the wrong kind of file, unknown types and empty files', () => {
    expect(checkFile({ type: 'video/mp4', size: 100 }, 'IMAGE').ok).toBe(false);
    expect(checkFile({ type: 'image/gif', size: 100 }, undefined).ok).toBe(false);
    expect(checkFile({ type: '', size: 100 }, undefined).ok).toBe(false);
    expect(checkFile({ type: 'image/png', size: 0 }, undefined).ok).toBe(false);
  });

  it('requires alt text for images only', () => {
    expect(altFormSchema('IMAGE').safeParse({ alt: '  ' }).success).toBe(false);
    expect(altFormSchema('IMAGE').safeParse({ alt: 'Members' }).success).toBe(true);
    expect(altFormSchema('VIDEO').safeParse({ alt: '' }).success).toBe(true);
  });
});
