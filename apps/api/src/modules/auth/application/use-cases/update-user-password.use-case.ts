import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { User } from '../../domain/entities/auth.entities'
import type { UserRepository } from '../../domain/repositories/auth.repository'
import type { PasswordHasher } from '../../domain/services/password-hasher'

interface Input {
  targetUserId: string
  /** Id de quem está fazendo a chamada — vem de request.user, nunca do body. */
  actingUserId: string
  newPassword: string
}

/**
 * PATCH /admin/users/:id/password (ver specs/exclusao-completa-usuario.md) —
 * super_admin define a senha nova de OUTRO usuário. Sem geração automática
 * nem e-mail: o super_admin digita a senha e repassa por fora do sistema.
 *
 * Mesmo guard de auto-alteração de DeleteUserUseCase — não existe (e não é
 * pedido aqui) um fluxo de "trocar a própria senha" por este endpoint.
 */
export class UpdateUserPasswordUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute({
    targetUserId,
    actingUserId,
    newPassword,
  }: Input): Promise<User> {
    if (targetUserId === actingUserId) {
      throw new BadRequestError(
        'Use este recurso apenas para trocar a senha de outro usuário',
      )
    }

    const passwordHash = await this.passwordHasher.hash(newPassword)
    return this.users.updatePassword(targetUserId, passwordHash)
  }
}
