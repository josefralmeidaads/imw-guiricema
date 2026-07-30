import {
  type CreateGceuLetterDto,
  createGceuLetterSchema,
  type SendGceuLetterWhatsAppDto,
  sendGceuLetterWhatsAppSchema,
  type UpdateGceuLetterDto,
  updateGceuLetterSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { GceuLetterController } from '../controllers/gceu-letter.controller'

const idParamSchema = z.object({ id: z.string().uuid() })

/**
 * Rota pública de leitura (sem preHandler de auth, consumida por
 * apps/site — card "Cartas Gceu") e rotas de administração protegidas por
 * requireRole('content_admin', 'super_admin') — mesmo padrão de
 * registerFeaturedSlidesRoutes (ver specs/site-v2-content-expansion.md,
 * Fase 5b). Envio de WhatsApp sempre pelo canal alternativo
 * (whatsapp-web.js) — nunca Twilio, não pedido pra este fluxo.
 */
export function registerGceuRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  controller: GceuLetterController,
): void {
  const adminPreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin'),
  ]

  // --- Pública ------------------------------------------------------------
  app.get('/gceu/letters', (request, reply) =>
    controller.listPublic(request, reply),
  )

  // --- Admin (content_admin / super_admin) --------------------------------
  app.get(
    '/admin/gceu/letters',
    { preHandler: adminPreHandler },
    (request, reply) => controller.listAdmin(request, reply),
  )
  app.post<{ Body: CreateGceuLetterDto }>(
    '/gceu/letters',
    { preHandler: adminPreHandler, schema: { body: createGceuLetterSchema } },
    (request, reply) => controller.create(request, reply),
  )
  app.patch<{ Params: { id: string }; Body: UpdateGceuLetterDto }>(
    '/gceu/letters/:id',
    {
      preHandler: adminPreHandler,
      schema: { params: idParamSchema, body: updateGceuLetterSchema },
    },
    (request, reply) => controller.update(request, reply),
  )
  app.delete<{ Params: { id: string } }>(
    '/gceu/letters/:id',
    { preHandler: adminPreHandler, schema: { params: idParamSchema } },
    (request, reply) => controller.delete(request, reply),
  )
  app.post('/gceu/upload', { preHandler: adminPreHandler }, (request, reply) =>
    controller.upload(request, reply),
  )
  app.get(
    '/admin/gceu/recipients',
    { preHandler: adminPreHandler },
    (request, reply) => controller.listRecipients(request, reply),
  )
  app.post<{ Params: { id: string }; Body: SendGceuLetterWhatsAppDto }>(
    '/gceu/letters/:id/notify-whatsapp-web',
    {
      preHandler: adminPreHandler,
      schema: { params: idParamSchema, body: sendGceuLetterWhatsAppSchema },
    },
    (request, reply) => controller.sendWhatsApp(request, reply),
  )
}
