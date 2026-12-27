import { describe, expect, it } from 'vitest';

import { BucketOriginsSchema, buildCorsRules } from './bucket-cors';

const WEB = 'https://nsbe.example.com';
const ADMIN = 'https://admin.example.com';

describe('bucket CORS', () => {
  it('lets only the admin app upload, and both sites read', () => {
    const rules = buildCorsRules({ web: [WEB], admin: [ADMIN] });

    const originsFor = (method: string) =>
      rules
        .filter((rule) => rule.AllowedMethods?.includes(method))
        .flatMap((rule) => rule.AllowedOrigins ?? []);
    expect(originsFor('PUT')).toEqual([ADMIN]);
    expect(originsFor('GET')).toEqual([WEB, ADMIN]);
    expect(originsFor('DELETE')).toEqual([]);
  });

  it.each(['*', 'https://admin.example.com/', 'https://admin.example.com/login', 'admin'])(
    'rejects %s as an origin',
    (origin) => {
      expect(BucketOriginsSchema.safeParse({ web: [WEB], admin: [origin] }).success).toBe(false);
    },
  );
});
