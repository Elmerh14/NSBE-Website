import { describe, expect, it } from 'vitest';

import { UpdateHeroRequestSchema } from './hero';

function parse(overrides: Record<string, unknown> = {}) {
  return UpdateHeroRequestSchema.safeParse({
    mediaId: 1,
    headline: 'Welcome',
    subheadline: null,
    ctaText: null,
    ctaLink: null,
    ...overrides,
  });
}

function firstIssue(result: ReturnType<typeof parse>) {
  const issue = result.error?.issues[0];
  return { path: issue?.path[0], message: issue?.message };
}

describe('UpdateHeroRequestSchema', () => {
  it('needs only a file and a headline', () => {
    expect(parse().success).toBe(true);
  });

  it('trims text and turns blank optional fields into null', () => {
    const result = parse({ headline: '  Hi ', subheadline: '  ', ctaText: '', ctaLink: '' });
    expect(result.data).toEqual({
      mediaId: 1,
      headline: 'Hi',
      subheadline: null,
      ctaText: null,
      ctaLink: null,
    });
  });

  it('asks for a file and a headline when they are missing', () => {
    expect(firstIssue(parse({ mediaId: undefined }))).toEqual({
      path: 'mediaId',
      message: 'Choose a photo or video',
    });
    expect(firstIssue(parse({ headline: '  ' })).message).toBe('Enter a headline');
  });

  it.each(['https://forms.gle/abc', '/contact', '/events?past=1', '/'])(
    'accepts the button link %s',
    (ctaLink) => {
      expect(parse({ ctaText: 'Go', ctaLink }).success).toBe(true);
    },
  );

  it.each([
    'javascript:alert(1)',
    'http://example.com',
    '//example.com',
    '/\\example.com',
    'contact',
    '/a b',
  ])('rejects the button link %s', (ctaLink) => {
    expect(firstIssue(parse({ ctaText: 'Go', ctaLink })).path).toBe('ctaLink');
  });

  it('requires the button text and link together', () => {
    expect(firstIssue(parse({ ctaText: 'Go' })).path).toBe('ctaLink');
    expect(firstIssue(parse({ ctaLink: '/contact' })).path).toBe('ctaText');
  });

  it('rejects text that is too long', () => {
    expect(parse({ headline: 'a'.repeat(81) }).success).toBe(false);
    expect(parse({ subheadline: 'a'.repeat(201) }).success).toBe(false);
    expect(parse({ ctaText: 'a'.repeat(31), ctaLink: '/' }).success).toBe(false);
  });
});
