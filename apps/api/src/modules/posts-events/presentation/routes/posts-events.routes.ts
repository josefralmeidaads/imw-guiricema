import {
  type CreateCarouselImageDto,
  createCarouselImageSchema,
  type CreatePostDto,
  createPostSchema,
  type PostStatus,
  postStatusSchema,
  type PostType,
  postTypeSchema,
  type PublishPostDto,
  publishPostSchema,
  type ReorderCarouselDto,
  reorderCarouselSchema,
  type UpdateCarouselImageDto,
  updateCarouselImageSchema,
  type UpdatePostDto,
  updatePostSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { CarouselImageController } from '../controllers/carousel-image.controller'
import type { EventGalleryController } from '../controllers/event-gallery.controller'
import type { PostController } from '../controllers/post.controller'

const idParamSchema = z.object({ id: z.string().uuid() })
const listPublicPostsQuerySchema = z.object({
  type: postTypeSchema.optional(),
  // Card "Agenda hoje" (ver specs/site-v2-content-expansion.md, Fase 5c) —
  // único valor aceito hoje, sem uso pra outro filtro de data ainda.
  date: z.enum(['today']).optional(),
})
const listAdminPostsQuerySchema = z.object({
  type: postTypeSchema.optional(),
  status: postStatusSchema.optional(),
})

/**
 * Rotas públicas de leitura (sem preHandler de auth, consumidas por
 * apps/site) e rotas de administração protegidas por
 * requireRole('content_admin', 'super_admin') (consumidas futuramente por
 * apps/admin) — ver apps/api/src/modules/posts-events e
 * specs/posts-eventos-crud.md. Nunca usar 'content_admin' em rota
 * financeira nem 'financial_manager' aqui — perfis não se misturam.
 */
export function registerPostsEventsRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  postController: PostController,
  carouselImageController: CarouselImageController,
  eventGalleryController: EventGalleryController,
): void {
  const adminPreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin'),
  ]

  // --- Públicas ---------------------------------------------------------
  app.get<{ Querystring: { type?: PostType; date?: 'today' } }>(
    '/posts',
    { schema: { querystring: listPublicPostsQuerySchema } },
    (request, reply) => postController.listPublic(request, reply),
  )
  app.get<{ Params: { id: string } }>(
    '/posts/:id',
    { schema: { params: idParamSchema } },
    (request, reply) => postController.getPublic(request, reply),
  )
  app.get('/carousel-images', (request, reply) =>
    carouselImageController.listPublic(request, reply),
  )
  app.get('/event-gallery', (request, reply) =>
    eventGalleryController.get(request, reply),
  )

  // --- Admin (content_admin / super_admin) -------------------------------
  app.get<{ Querystring: { type?: PostType; status?: PostStatus } }>(
    '/admin/posts',
    {
      preHandler: adminPreHandler,
      schema: { querystring: listAdminPostsQuerySchema },
    },
    (request, reply) => postController.listAdmin(request, reply),
  )
  app.post<{ Body: CreatePostDto }>(
    '/posts',
    { preHandler: adminPreHandler, schema: { body: createPostSchema } },
    (request, reply) => postController.create(request, reply),
  )
  app.patch<{ Params: { id: string }; Body: UpdatePostDto }>(
    '/posts/:id',
    {
      preHandler: adminPreHandler,
      schema: { params: idParamSchema, body: updatePostSchema },
    },
    (request, reply) => postController.update(request, reply),
  )
  app.patch<{ Params: { id: string }; Body: PublishPostDto }>(
    '/posts/:id/publish',
    {
      preHandler: adminPreHandler,
      schema: { params: idParamSchema, body: publishPostSchema },
    },
    (request, reply) => postController.publish(request, reply),
  )
  app.delete<{ Params: { id: string } }>(
    '/posts/:id',
    { preHandler: adminPreHandler, schema: { params: idParamSchema } },
    (request, reply) => postController.delete(request, reply),
  )

  app.get(
    '/admin/carousel-images',
    { preHandler: adminPreHandler },
    (request, reply) => carouselImageController.listAdmin(request, reply),
  )
  app.post<{ Body: CreateCarouselImageDto }>(
    '/carousel-images',
    {
      preHandler: adminPreHandler,
      schema: { body: createCarouselImageSchema },
    },
    (request, reply) => carouselImageController.create(request, reply),
  )
  // Registrada antes de '/carousel-images/:id' — rota estática, precisa
  // "vencer" a rota parametrizada (find-my-way do Fastify já prioriza
  // estática sobre parametrizada independente da ordem, mas mantemos a
  // ordem explícita aqui por clareza).
  app.patch<{ Body: ReorderCarouselDto }>(
    '/carousel-images/reorder',
    { preHandler: adminPreHandler, schema: { body: reorderCarouselSchema } },
    (request, reply) => carouselImageController.reorder(request, reply),
  )
  app.patch<{ Params: { id: string }; Body: UpdateCarouselImageDto }>(
    '/carousel-images/:id',
    {
      preHandler: adminPreHandler,
      schema: { params: idParamSchema, body: updateCarouselImageSchema },
    },
    (request, reply) => carouselImageController.update(request, reply),
  )
  app.delete<{ Params: { id: string } }>(
    '/carousel-images/:id',
    { preHandler: adminPreHandler, schema: { params: idParamSchema } },
    (request, reply) => carouselImageController.delete(request, reply),
  )
}
