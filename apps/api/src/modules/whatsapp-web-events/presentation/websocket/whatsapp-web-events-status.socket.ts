import type { FastifyInstance } from 'fastify'

import {
  ForbiddenError,
  UnauthorizedError,
} from '../../../../shared-kernel/errors/domain-errors'
import type { UserRole } from '../../../auth/domain/entities/auth.entities'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { WhatsAppWebStatusSource } from '../../../whatsapp-web/infrastructure/client/whatsapp-web-client.service'
import type { WhatsAppWebStatusBroadcaster } from '../../../whatsapp-web/presentation/websocket/whatsapp-web-status-broadcaster'

/**
 * Sibling de whatsapp-web-louvor-status.socket.ts -- MESMA classe
 * WhatsAppWebStatusBroadcaster (generica), so' o path (registrado por quem
 * chama) e o RBAC mudam: sessao de Agenda IA e' gerida por
 * content_admin/super_admin (ver specs/agenda-whatsapp-ia-eventos.md).
 */
const ALLOWED_ROLES: UserRole[] = ['content_admin', 'super_admin']

interface SubscribeMessage {
  type: 'subscribe'
  token: string
}

function parseAndAuthenticateSubscribe(
  raw: string,
  tokenService: TokenService,
): SubscribeMessage {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new UnauthorizedError(
      'Mensagem de inscricao invalida -- esperado JSON',
    )
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    (parsed as Record<string, unknown>).type !== 'subscribe' ||
    typeof (parsed as Record<string, unknown>).token !== 'string'
  ) {
    throw new UnauthorizedError(
      'Mensagem de inscricao invalida -- esperado { type: "subscribe", token }',
    )
  }

  const message = parsed as SubscribeMessage
  const payload = tokenService.verifyAccessToken(message.token)
  if (!payload.role || !ALLOWED_ROLES.includes(payload.role)) {
    throw new ForbiddenError(
      'Voce nao tem permissao para acompanhar o status do WhatsApp Web (Agenda IA)',
    )
  }

  return message
}

export function registerWhatsAppWebEventsStatusSocket(
  app: FastifyInstance,
  tokenService: TokenService,
  client: WhatsAppWebStatusSource,
  broadcaster: WhatsAppWebStatusBroadcaster,
): void {
  app.get('/whatsapp-web-events/status/ws', { websocket: true }, (socket) => {
    let subscribed = false

    socket.once('message', (raw: Buffer) => {
      try {
        parseAndAuthenticateSubscribe(raw.toString(), tokenService)
        subscribed = true
        broadcaster.subscribe(socket)
        socket.send(JSON.stringify({ type: 'status', ...client.getSnapshot() }))
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Erro ao autenticar inscricao'
        socket.send(JSON.stringify({ type: 'error', message }))
        socket.close()
      }
    })

    socket.on('close', () => {
      if (subscribed) {
        broadcaster.unsubscribe(socket)
      }
    })
  })
}
