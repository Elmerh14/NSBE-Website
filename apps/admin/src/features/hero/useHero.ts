import { HeroResponseSchema } from '@nsbe/shared';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '../../lib/api';
import { HERO_QUERY_KEY } from './query-keys';

// Reads the same public endpoint the home page uses. null if never saved.
export function useHero() {
  return useQuery({
    queryKey: HERO_QUERY_KEY,
    queryFn: async () => (await apiFetch('/api/hero', { schema: HeroResponseSchema })).hero,
    // The form copies these values once, when it opens. So load fresh ones on every visit rather
    // than show old ones first, and don't refetch (and re-sign the link) while editing.
    gcTime: 0,
    staleTime: Infinity,
  });
}
