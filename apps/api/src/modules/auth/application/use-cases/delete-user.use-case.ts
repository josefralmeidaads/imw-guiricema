import {
  BadRequestError,
  NotFoundError,
} from '../../../../shared-kernel/errors/domain-errors'
import type { User } from '../../domain/entities/auth.entities'
import type {
  RefreshTokenRepository,
  UserRepository,
} from '../../domain/repositories/auth.repository'

interface Input {
  targetUserId: string
  /** Id de quem está fazendo a chamada — vem de request.user (populado pelo preHandler authenticate), nunca do body. */
  actingUserId: string
}

/**
 * DELETE /admin/users/:id (ver specs/exclusao-usuario-admin.md) — "excluir" é
 * sempre soft delete: `isActive: false` + revogação de todos os refresh
 * tokens do usuário, a linha nunca é removida (integridade referencial com
 * `schedule_assignment.user_id`/`financial_audit_log.user_id`, que não têm
 * ON DELETE CASCADE).
 *
 * A rota já exige requireRole('super_admin') no preHandler, mas os guards
 * abaixo são regra de domínio, mesma filosofia de UpdateUserRoleUseCase: sem
 * eles, um super_admin poderia se autoexcluir ou remover o último
 * administrador capaz de reverter qualquer coisa no sistema.
 */
export class DeleteUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly refreshTokens: RefreshTokenRepository,
  ) {}

  async execute({ targetUserId, actingUserId }: Input): Promise<User> {
    if (targetUserId === actingUserId) {
      throw new BadRequestError('Você não pode excluir a própria conta')
    }

    const target = await this.users.findById(targetUserId)
    if (!target) {
      throw new NotFoundError(`Usuário ${targetUserId} não encontrado`)
    }

    // Idempotente — duplo-clique ou nova tentativa sobre alguém já excluído
    // não é erro, só não faz nada de novo.
    if (!target.isActive) {
      return target
    }

    if (target.role === 'super_admin') {
      const allUsers = await this.users.findAll()
      const activeSuperAdmins = allUsers.filter(
        (user) => user.role === 'super_admin' && user.isActive,
      )
      if (activeSuperAdmins.length <= 1) {
        throw new BadRequestError(
          'Não é possível excluir o último super_admin ativo do sistema',
        )
      }
    }

    const updated = await this.users.setActive(targetUserId, false)
    await this.refreshTokens.revokeAllForUser(targetUserId)
    return updated
  }
}
