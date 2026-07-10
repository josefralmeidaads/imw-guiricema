import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { User, UserGender } from '../../domain/entities/auth.entities'
import type { UserRepository } from '../../domain/repositories/auth.repository'

interface Input {
  targetUserId: string
  phone: string | null
  gender: UserGender | null
}

/**
 * PATCH /admin/users/:id/profile (ver
 * specs/escalacoes-whatsapp-notificacao.md) — edita só telefone/gênero de um
 * usuário já existente, super_admin apenas. Diferente de
 * UpdateUserRoleUseCase, não tem regra de self-demote (editar o próprio
 * telefone/gênero não trava ninguém fora do sistema).
 */
export class UpdateUserProfileUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute({ targetUserId, phone, gender }: Input): Promise<User> {
    const target = await this.users.findById(targetUserId)
    if (!target) {
      throw new NotFoundError(`Usuário ${targetUserId} não encontrado`)
    }

    return this.users.updateProfile(targetUserId, { phone, gender })
  }
}
