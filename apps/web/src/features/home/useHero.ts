import { HeroResponseSchema } from '@nsbe/shared';
import { useQuery } from '@tanstack/react-query';

import { apiGet } from '../../lib/api';

// The home page's photo or video and text, edited on the admin Hero page. null if never saved.
export function useHero() {
  return useQuery({
    queryKey: ['hero'],
    queryFn: async () => (await apiGet('/api/hero', HeroResponseSchema)).hero,
    // Every fetch signs a new link, which downloads the photo or video again, so keep it for the
    // visit. The link lasts 7 days.
    staleTime: 60 * 60 * 1000,
    // On failure, show the welcome text soon instead of a blank space.
    retry: 1,
  });
}
