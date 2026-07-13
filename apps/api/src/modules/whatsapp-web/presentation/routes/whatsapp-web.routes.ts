import type { FastifyInstance } from 'fastify'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { WhatsAppWebStatusSource } from '../../infrastructure/client/whatsapp-web-client.service'
import type { WhatsAppWebStatusController } from '../controllers/whatsapp-web-status.controller'
import { registerWhatsAppWebStatusSocket } from '../websocket/whatsapp-web-status.socket'
import type { WhatsAppWebStatusBroadcaster } from '../websocket/whatsapp-web-status-broadcaster'

/**
 * Rotas do bounded context `whatsapp-web` (ver
 * specs/whatsapp-web-notificacao.md) — RBAC igual ao resto da escrita de
 * `escalacoes` (`content_admin`/`super_admin`), quem vê a tela que aciona
 * isso. O disparo de envio em si (`POST
 * /escalacoes/schedule-assignments/notify-whatsapp-web`) mora nas rotas de
 * escalacoes, não aqui — este módulo só expõe status de conexão da sessão
 * (mais `POST /whatsapp-web/reconnect`, recuperação manual de uma sessão
 * travada — ver specs/whatsapp-web-notificacao.md, "reconexão manual").
 */
export function registerWhatsAppWebRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  statusController: WhatsAppWebStatusController,
  client: WhatsAppWebStatusSource,
  broadcaster: WhatsAppWebStatusBroadcaster,
): void {
  app.get(
    '/whatsapp-web/status',
    {
      preHandler: [
        createAuthenticate(tokenService),
        requireRole('content_admin', 'super_admin'),
      ],
    },
    (request, reply) => statusController.getStatus(request, reply),
  )

  app.post(
    '/whatsapp-web/reconnect',
    {
      preHandler: [
        createAuthenticate(tokenService),
        requireRole('content_admin', 'super_admin'),
      ],
    },
    (request, reply) => statusController.reconnect(request, reply),
  )

  // Desconexão explícita (ver specs/whatsapp-web-notificacao.md, "botão
  // desconectar") — mesmo RBAC das rotas irmãs.
  app.post(
    '/whatsapp-web/disconnect',
    {
      preHandler: [
        createAuthenticate(tokenService),
        requireRole('content_admin', 'super_admin'),
      ],
    },
    (request, reply) => statusController.disconnect(request, reply),
  )

  // Fallback REST do progresso do envio pelo canal alternativo (ver
  // specs/whatsapp-web-notificacao.md, "Progresso em tempo real do envio") —
  // mesmo RBAC das rotas irmãs.
  app.get(
    '/whatsapp-web/send-progress',
    {
      preHandler: [
        createAuthenticate(tokenService),
        requireRole('content_admin', 'super_admin'),
      ],
    },
    (request, reply) => statusController.getSendProgress(request, reply),
  )

  // Grupos do canal alternativo (ver specs/whatsapp-web-notificacao.md,
  // "Envio pra grupo do WhatsApp") — mesmo RBAC das rotas irmãs. EXCLUSIVO
  // deste canal, nunca existe equivalente Twilio.
  app.get(
    '/whatsapp-web/groups',
    {
      preHandler: [
        createAuthenticate(tokenService),
        requireRole('content_admin', 'super_admin'),
      ],
    },
    (request, reply) => statusController.listGroups(request, reply),
  )

  registerWhatsAppWebStatusSocket(app, tokenService, client, broadcaster)
}
