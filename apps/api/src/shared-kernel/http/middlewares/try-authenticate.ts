import '../types'

import type { FastifyReply, FastifyRequest } from 'fastify'

import type { TokenService } from '../../../modules/auth/domain/services/token.service'

/**
 * Variante de `authenticate` pra rotas semi-públicas (ver POST
 * /analytics/track, specs/analytics-backend.md): popula `request.user` se
 * vier um Bearer token válido, mas NUNCA rejeita a requisição — token
 * ausente, malformado ou expirado é tratado como visitante anônimo, não
 * como 401. Rastrear tráfego não pode quebrar por causa de uma sessão
 * expirada no cliente.
 */
export function createTryAuthenticate(tokenService: TokenService) {
  return async function tryAuthenticate(
    request: FastifyRequest,
    _reply: FastifyReply,
  ): Promise<void> {
    const header = request.headers.authorization
    if (!header?.startsWith('Bearer ')) return

    try {
      const payload = tokenService.verifyAccessToken(
        header.slice('Bearer '.length),
      )
      request.user = { id: payload.sub, role: payload.role }
    } catch {
      // Token presente mas inválido/expirado — segue como anônimo.
    }
  }
}
