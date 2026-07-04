import '../types'

import type { FastifyReply, FastifyRequest } from 'fastify'

import type { TokenService } from '../../../modules/auth/domain/services/token.service'
import { UnauthorizedError } from '../../errors/domain-errors'

/**
 * Extrai o JWT do header Authorization (Bearer), verifica e popula
 * request.user. Toda rota protegida usa este preHandler antes de
 * requireRole (ver apps/api/CLAUDE.md — "nunca confiar só no guard do front").
 */
export function createAuthenticate(tokenService: TokenService) {
  return async function authenticate(
    request: FastifyRequest,
    _reply: FastifyReply,
  ): Promise<void> {
    const header = request.headers.authorization
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedError('Token de acesso ausente')
    }

    const token = header.slice('Bearer '.length)
    const payload = tokenService.verifyAccessToken(token)
    request.user = { id: payload.sub, role: payload.role }
  }
}
