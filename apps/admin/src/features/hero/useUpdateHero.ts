import { HeroResponseSchema, type UpdateHeroRequest } from '@nsbe/shared';
import { useMutation } from '@tanstack/react-query';

import { apiFetch } from '../../lib/api';

// The form keeps the saved values itself, and useHero loads fresh ones on the next visit, so
// there's no cache to update here.
export function useUpdateHero() {
  return useMutation({
    mutationFn: (body: UpdateHeroRequest) =>
      apiFetch('/api/admin/hero', { method: 'PUT', body, schema: HeroResponseSchema }),
  });
}
