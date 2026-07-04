import {
  BadRequestError,
  NotFoundError,
} from '../../../../shared-kernel/errors/domain-errors'
import type { User, UserRole } from '../../domain/entities/auth.entities'
import type { UserRepository } from '../../domain/repositories/auth.repository'

interface Input {
  targetUserId: string
  newRole: UserRole
  /** Id de quem está fazendo a chamada — vem de request.user (populado pelo preHandler authenticate), nunca do body. */
  actingUserId: string
}

/**
 * PATCH /admin/users/:id/role (ver specs/cadastro-usuario-google-oauth.md).
 * A rota já exige requireRole('super_admin') no preHandler — quem chega até
 * aqui é garantidamente super_admin — mas a regra de "não pode se
 * auto-rebaixar" é regra de domínio, não de guard de rota, e por isso vive
 * aqui (ver apps/api/CLAUDE.md, "regra de negócio nunca vaza pro
 * controller"): sem ela, o único super_admin do sistema poderia se trancar
 * fora da UsersPage sem ter como reverter.
 */
export class UpdateUserRoleUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute({ targetUserId, newRole, actingUserId }: Input): Promise<User> {
    if (targetUserId === actingUserId && newRole !== 'super_admin') {
      throw new BadRequestError(
        'Você não pode alterar o próprio papel de super_admin',
      )
    }

    const target = await this.users.findById(targetUserId)
    if (!target) {
      throw new NotFoundError(`Usuário ${targetUserId} não encontrado`)
    }

    return this.users.updateRole(targetUserId, newRole)
  }
}
