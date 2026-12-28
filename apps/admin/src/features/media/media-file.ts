import {
  ALLOWED_MEDIA_MIMES,
  AltTextSchema,
  isAllowedMediaMime,
  MEDIA_RULES,
  type MediaType,
} from '@nsbe/shared';
import { z } from 'zod';

import { isApiError } from '../../lib/api';

const MIB = 1024 * 1024;

function allowedMimes(type: MediaType | undefined) {
  return ALLOWED_MEDIA_MIMES.filter((mime) => !type || MEDIA_RULES[mime].type === type);
}

// For <input type="file" accept>, so the file chooser only offers files we take.
export function acceptFor(type: MediaType | undefined): string {
  return allowedMimes(type).join(',');
}

// e.g. "JPG, PNG or WEBP up to 10 MB"
export function describeLimits(type: MediaType | undefined): string {
  const groups = new Map<number, string[]>();
  for (const mime of allowedMimes(type)) {
    const { extension, maxBytes } = MEDIA_RULES[mime];
    groups.set(maxBytes, [...(groups.get(maxBytes) ?? []), extension.toUpperCase()]);
  }
  return [...groups]
    .map(([maxBytes, names]) => {
      const last = names.at(-1) ?? '';
      const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${last}` : last;
      return `${list} up to ${String(maxBytes / MIB)} MB`;
    })
    .join('; ');
}

type FileCheck = { ok: true; type: MediaType } | { ok: false; message: string };

// The same rules the API applies, checked first so a bad file is refused immediately.
export function checkFile(
  file: Pick<File, 'type' | 'size'>,
  type: MediaType | undefined,
): FileCheck {
  if (!isAllowedMediaMime(file.type) || (type && MEDIA_RULES[file.type].type !== type)) {
    return { ok: false, message: `That file type can't be used. Choose ${describeLimits(type)}.` };
  }
  if (file.size === 0) {
    return { ok: false, message: 'That file is empty.' };
  }
  const rule = MEDIA_RULES[file.type];
  if (file.size > rule.maxBytes) {
    return {
      ok: false,
      message: `That file is too big. The limit is ${String(rule.maxBytes / MIB)} MB.`,
    };
  }
  return { ok: true, type: rule.type };
}

// Images must be described for people using screen readers; for videos it's optional.
export function altFormSchema(type: MediaType) {
  return z.object({
    alt: type === 'IMAGE' ? AltTextSchema.min(1, 'Describe the image') : AltTextSchema,
  });
}

// For saving alt text or deleting a file from the library.
export function mediaErrorMessage(error: Error): string {
  if (isApiError(error, 'MEDIA_NOT_FOUND')) return 'This file has already been deleted.';
  if (isApiError(error, 'MEDIA_IN_USE') || isApiError(error, 'ALT_TEXT_REQUIRED')) {
    return error.message;
  }
  return 'Something went wrong. Check your connection and try again.';
}

export function uploadErrorMessage(error: Error): string {
  if (
    isApiError(error, 'FILE_TOO_LARGE') ||
    isApiError(error, 'UNSUPPORTED_MEDIA_TYPE') ||
    isApiError(error, 'ALT_TEXT_REQUIRED')
  ) {
    return error.message;
  }
  return "Couldn't upload the file. Check your connection and try again.";
}
