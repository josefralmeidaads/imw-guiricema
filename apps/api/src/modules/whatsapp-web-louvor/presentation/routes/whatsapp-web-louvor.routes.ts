import type { FastifyInstance } from 'fastify'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { WhatsAppWebStatusSource } from '../../../whatsapp-web/infrastructure/client/whatsapp-web-client.service'
import type { WhatsAppWebStatusController } from '../../../whatsapp-web/presentation/controllers/whatsapp-web-status.controller'
import type { WhatsAppWebStatusBroadcaster } from '../../../whatsapp-web/presentation/websocket/whatsapp-web-status-broadcaster'
import { registerWhatsAppWebLouvorStatusSocket } from '../websocket/whatsapp-web-louvor-status.socket'

/**
 * Sibling de registerWhatsAppWebRoutes (Midia) -- MESMO controller generico
 * (WhatsAppWebStatusController), instanciado de novo no composition-root
 * com um client/broadcaster/groupSender TOTALMENTE SEPARADOS (sessao
 * propria, WHATSAPP_WEB_LOUVOR_SESSION_DIR). RBAC de escrita:
 * content_admin_louvor/super_admin -- NUNCA content_admin.
 */
export function registerWhatsAppWebLouvorRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  statusController: WhatsAppWebStatusController,
  client: WhatsAppWebStatusSource,
  broadcaster: WhatsAppWebStatusBroadcaster,
): void {
  const writePreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin_louvor', 'super_admin'),
  ]

  app.get(
    '/whatsapp-web-louvor/status',
    { preHandler: writePreHandler },
    (request, reply) => statusController.getStatus(request, reply),
  )

  app.post(
    '/whatsapp-web-louvor/reconnect',
    { preHandler: writePreHandler },
    (request, reply) => statusController.reconnect(request, reply),
  )

  app.post(
    '/whatsapp-web-louvor/disconnect',
    { preHandler: writePreHandler },
    (request, reply) => statusController.disconnect(request, reply),
  )

  app.get(
    '/whatsapp-web-louvor/send-progress',
    { preHandler: writePreHandler },
    (request, reply) => statusController.getSendProgress(request, reply),
  )

  app.get(
    '/whatsapp-web-louvor/groups',
    { preHandler: writePreHandler },
    (request, reply) => statusController.listGroups(request, reply),
  )

  registerWhatsAppWebLouvorStatusSocket(app, tokenService, client, broadcaster)
}
