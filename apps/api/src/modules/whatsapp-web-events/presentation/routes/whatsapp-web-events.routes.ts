import type { FastifyInstance } from 'fastify'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { WhatsAppWebStatusSource } from '../../../whatsapp-web/infrastructure/client/whatsapp-web-client.service'
import type { WhatsAppWebStatusController } from '../../../whatsapp-web/presentation/controllers/whatsapp-web-status.controller'
import type { WhatsAppWebStatusBroadcaster } from '../../../whatsapp-web/presentation/websocket/whatsapp-web-status-broadcaster'
import { registerWhatsAppWebEventsStatusSocket } from '../websocket/whatsapp-web-events-status.socket'

/**
 * Sibling de registerWhatsAppWebLouvorRoutes -- MESMO controller generico
 * (WhatsAppWebStatusController), instanciado de novo no composition-root
 * com um client/broadcaster TOTALMENTE SEPARADOS (sessao propria,
 * WHATSAPP_WEB_EVENTS_SESSION_DIR, nunca compartilha com Midia/Louvor). RBAC:
 * content_admin/super_admin (ver specs/agenda-whatsapp-ia-eventos.md).
 */
export function registerWhatsAppWebEventsRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  statusController: WhatsAppWebStatusController,
  client: WhatsAppWebStatusSource,
  broadcaster: WhatsAppWebStatusBroadcaster,
): void {
  const writePreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin'),
  ]

  app.get(
    '/whatsapp-web-events/status',
    { preHandler: writePreHandler },
    (request, reply) => statusController.getStatus(request, reply),
  )

  app.post(
    '/whatsapp-web-events/reconnect',
    { preHandler: writePreHandler },
    (request, reply) => statusController.reconnect(request, reply),
  )

  app.post(
    '/whatsapp-web-events/disconnect',
    { preHandler: writePreHandler },
    (request, reply) => statusController.disconnect(request, reply),
  )

  app.get(
    '/whatsapp-web-events/send-progress',
    { preHandler: writePreHandler },
    (request, reply) => statusController.getSendProgress(request, reply),
  )

  app.get(
    '/whatsapp-web-events/groups',
    { preHandler: writePreHandler },
    (request, reply) => statusController.listGroups(request, reply),
  )

  registerWhatsAppWebEventsStatusSocket(app, tokenService, client, broadcaster)
}
