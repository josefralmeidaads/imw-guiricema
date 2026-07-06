import {
  ForbiddenError,
  UnauthorizedError,
} from '../../../../shared-kernel/errors/domain-errors'
import type { UserRole } from '../../../auth/domain/entities/auth.entities'
import type { TokenService } from '../../../auth/domain/services/token.service'

export interface SubscribeMessage {
  type: 'subscribe'
  jobId: string
  token: string
}

/**
 * Autentica a conexão WebSocket de acompanhamento de import pela PRIMEIRA
 * MENSAGEM — NUNCA por query string (token na URL vaza em logs de
 * proxy/servidor, ver skill websocket-progress-pattern). Reaproveita o
 * mesmo TokenService usado pelo preHandler HTTP (`authenticate.ts`), já que
 * o handshake do WebSocket em si não passa pelo preHandler de rota comum.
 */
export function parseAndAuthenticateSubscribe(
  raw: string,
  tokenService: TokenService,
  allowedRoles: UserRole[],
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
    typeof (parsed as Record<string, unknown>).jobId !== 'string' ||
    typeof (parsed as Record<string, unknown>).token !== 'string'
  ) {
    throw new UnauthorizedError(
      'Mensagem de inscrição inválida — esperado { type: "subscribe", jobId, token }',
    )
  }

  const message = parsed as SubscribeMessage
  const payload = tokenService.verifyAccessToken(message.token)
  if (!payload.role || !allowedRoles.includes(payload.role)) {
    throw new ForbiddenError(
      'Você não tem permissão para acompanhar esta importação',
    )
  }

  return message
}
