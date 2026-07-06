import type { FastifyInstance } from 'fastify'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { UploadController } from '../controllers/upload.controller'

/**
 * Rota de upload de imagem (posts/carousel — ver specs/upload-imagens-posts.md).
 * Protegida por requireRole('content_admin', 'super_admin') — NUNCA
 * 'financial_manager' aqui, upload de imagem é só do módulo de conteúdo
 * (mesma regra de não misturar perfis que posts-events.routes.ts segue).
 *
 * O arquivo em si é servido de volta via @fastify/static, registrado em
 * shared-kernel/http/build-app.ts no prefixo /uploads — sem preHandler de
 * auth, porque é conteúdo público (mesma lógica de coverImageUrl já ser
 * hoje uma URL pública).
 */
export function registerUploadRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  uploadController: UploadController,
): void {
  const preHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin'),
  ]

  app.post('/uploads/images', { preHandler }, (request, reply) =>
    uploadController.upload(request, reply),
  )
}
