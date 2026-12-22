import { describe, expect, it } from 'vitest';

import { loadConfig } from './config';

const SECRET = 'a'.repeat(32);
const DATABASE_URL = 'postgresql://user:pass@host.neon.tech/neondb?sslmode=require';
const S3 = {
  S3_ENDPOINT: 'https://s3.filebase.io',
  S3_BUCKET: 'nsbe-media',
  S3_ACCESS_KEY_ID: 'key',
  S3_SECRET_ACCESS_KEY: 'secret',
};
const REQUIRED = { DATABASE_URL, JWT_SECRET: SECRET, ...S3 };

describe('loadConfig', () => {
  it('applies defaults', () => {
    expect(loadConfig(REQUIRED)).toEqual({
      NODE_ENV: 'development',
      HOST: '0.0.0.0',
      PORT: 3000,
      LOG_LEVEL: 'info',
      DATABASE_URL,
      JWT_SECRET: SECRET,
      ...S3,
      S3_REGION: 'auto',
    });
  });

  it('coerces PORT to a number', () => {
    expect(loadConfig({ ...REQUIRED, PORT: '8080' }).PORT).toBe(8080);
  });

  it('rejects a missing or short JWT_SECRET', () => {
    expect(() => loadConfig({ DATABASE_URL, ...S3 })).toThrow(/JWT_SECRET/);
    expect(() => loadConfig({ DATABASE_URL, ...S3, JWT_SECRET: 'short' })).toThrow(
      /at least 32 characters/,
    );
  });

  it('rejects a missing or non-postgres DATABASE_URL', () => {
    expect(() => loadConfig({ JWT_SECRET: SECRET, ...S3 })).toThrow(/DATABASE_URL/);
    expect(() => loadConfig({ ...REQUIRED, DATABASE_URL: 'https://example.com' })).toThrow(
      /postgres/,
    );
  });

  it('requires the S3 settings', () => {
    expect(() => loadConfig({ DATABASE_URL, JWT_SECRET: SECRET })).toThrow(/S3_BUCKET/);
    expect(() => loadConfig({ ...REQUIRED, S3_ENDPOINT: 'not a url' })).toThrow(/S3_ENDPOINT/);
    expect(() => loadConfig({ ...REQUIRED, S3_SECRET_ACCESS_KEY: '' })).toThrow(
      /S3_SECRET_ACCESS_KEY/,
    );
  });
});
