import type { FastifyInstance } from 'fastify'

import type { ContentFreshnessController } from '../controllers/content-freshness.controller'

/**
 * Rota pública de leitura (sem preHandler de auth), consumida por
 * apps/site via polling (ver specs/site-live-content-notification.md e
 * apps/api/src/modules/posts-events/presentation/routes/posts-events.routes.ts
 * para o mesmo padrão em GET /posts e GET /carousel-images). Nunca vaza dado
 * de post em rascunho — o repositório já filtra status = 'published'.
 */
export function registerContentFreshnessRoutes(
  app: FastifyInstance,
  controller: ContentFreshnessController,
): void {
  app.get('/content/freshness', (request, reply) =>
    controller.getFreshness(request, reply),
  )
}
