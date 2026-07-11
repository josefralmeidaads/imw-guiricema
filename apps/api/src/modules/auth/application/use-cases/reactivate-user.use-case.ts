import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { User } from '../../domain/entities/auth.entities'
import type { UserRepository } from '../../domain/repositories/auth.repository'

interface Input {
  targetUserId: string
}

/**
 * PATCH /admin/users/:id/reactivate (ver specs/exclusao-usuario-admin.md) —
 * reversão pequena e deliberada de DeleteUserUseCase: sem guard de
 * auto-exclusão nem de "último super_admin" (reativar nunca deixa o sistema
 * numa pior situação de acesso, só amplia).
 */
export class ReactivateUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute({ targetUserId }: Input): Promise<User> {
    const target = await this.users.findById(targetUserId)
    if (!target) {
      throw new NotFoundError(`Usuário ${targetUserId} não encontrado`)
    }

    return this.users.setActive(targetUserId, true)
  }
}
