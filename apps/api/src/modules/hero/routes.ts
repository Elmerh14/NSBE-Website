import { HeroResponseSchema, UpdateHeroRequestSchema } from '@nsbe/shared';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';

import { getHero, updateHero } from './service';

// Public: the home page reads this.
export const heroRoutes: FastifyPluginCallbackZod = (app, _opts, done) => {
  app.get('/api/hero', { schema: { response: { 200: HeroResponseSchema } } }, async () => ({
    hero: await getHero(app.prisma, app.s3),
  }));
  done();
};

// Registered through ADMIN_PLUGINS, so requireAuth + checkAccount already ran.
// Any admin may edit the hero, not just super admins.
export const heroAdminRoutes: FastifyPluginCallbackZod = (app, _opts, done) => {
  app.put(
    '/api/admin/hero',
    { schema: { body: UpdateHeroRequestSchema, response: { 200: HeroResponseSchema } } },
    async (request) => ({ hero: await updateHero(app.prisma, app.s3, request.body) }),
  );
  done();
};
