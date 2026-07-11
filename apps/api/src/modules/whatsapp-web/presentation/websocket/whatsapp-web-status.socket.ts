import type { FastifyInstance } from 'fastify'

import {
  ForbiddenError,
  UnauthorizedError,
} from '../../../../shared-kernel/errors/domain-errors'
import type { UserRole } from '../../../auth/domain/entities/auth.entities'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { WhatsAppWebStatusSource } from '../../infrastructure/client/whatsapp-web-client.service'
import type { WhatsAppWebStatusBroadcaster } from './whatsapp-web-status-broadcaster'

const ALLOWED_ROLES: UserRole[] = ['content_admin', 'super_admin']

interface SubscribeMessage {
  type: 'subscribe'
  token: string
}

/**
 * Autentica a inscrição em `/whatsapp-web/status/ws` pela PRIMEIRA MENSAGEM
 * — nunca por query string (mesmo padrão de
 * `modules/financeiro/presentation/middlewares/authenticate-import-socket.ts`
 * e a skill `websocket-progress-pattern`). Diferente daquele, não existe
 * `jobId` aqui — só uma sessão WhatsApp-Web por instância da API, então a
 * mensagem de inscrição só carrega o token.
 */
function parseAndAuthenticateSubscribe(
  raw: string,
  tokenService: TokenService,
): SubscribeMessage {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new UnauthorizedError(
      'Mensagem de inscrição inválida — esperado JSON',
    )
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    (parsed as Record<string, unknown>).type !== 'subscribe' ||
    typeof (parsed as Record<string, unknown>).token !== 'string'
  ) {
    throw new UnauthorizedError(
      'Mensagem de inscrição inválida — esperado { type: "subscribe", token }',
    )
  }

  const message = parsed as SubscribeMessage
  const payload = tokenService.verifyAccessToken(message.token)
  if (!payload.role || !ALLOWED_ROLES.includes(payload.role)) {
    throw new ForbiddenError(
      'Você não tem permissão para acompanhar o status do WhatsApp Web',
    )
  }

  return message
}

/**
 * Registra `GET /whatsapp-web/status/ws` — igual ao WS de import de
 * planilha, o handshake de upgrade em si fica aberto (sem preHandler HTTP),
 * autenticação só na primeira mensagem. Ao se inscrever com sucesso, manda
 * o snapshot atual imediatamente (mesma garantia de "fallback de
 * confiabilidade" do WS de import — corrida entre handshake e um evento
 * `ready`/`qr` que já passou).
 */
export function registerWhatsAppWebStatusSocket(
  app: FastifyInstance,
  tokenService: TokenService,
  client: WhatsAppWebStatusSource,
  broadcaster: WhatsAppWebStatusBroadcaster,
): void {
  app.get('/whatsapp-web/status/ws', { websocket: true }, (socket) => {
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
            : 'Erro ao autenticar inscrição'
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
