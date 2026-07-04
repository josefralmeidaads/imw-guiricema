import '../types'

import type { FastifyReply, FastifyRequest } from 'fastify'

import type { UserRole } from '../../../modules/auth/domain/entities/auth.entities'
import { ForbiddenError, UnauthorizedError } from '../../errors/domain-errors'

/**
 * Sempre usado depois de `authenticate` no preHandler chain. Rota
 * financeira exige requireRole('financial_manager', 'super_admin') —
 * ver apps/api/CLAUDE.md e apps/api/src/modules/financeiro/CLAUDE.md.
 */
export function requireRole(...roles: UserRole[]) {
  return async function requireRoleHandler(
    request: FastifyRequest,
    _reply: FastifyReply,
  ): Promise<void> {
    if (!request.user) {
      throw new UnauthorizedError('Token de acesso ausente')
    }
    if (!request.user.role || !roles.includes(request.user.role)) {
      throw new ForbiddenError(
        'Você não tem permissão para acessar este recurso',
      )
    }
  }
}
