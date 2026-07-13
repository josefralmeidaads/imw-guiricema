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
  /** Id de quem está fazendo a chamada — vem de request.user, nunca do body. */
  actingUserId: string
}

const REMOVED_NAME = 'Usuário removido'

/**
 * POST /admin/users/:id/hard-delete (ver specs/exclusao-completa-usuario.md)
 * — exclusão COMPLETA e IRREVERSÍVEL, distinta do soft delete de
 * DeleteUserUseCase (`isActive: false`, reversível via "Reativar"). A linha
 * de `user` nunca é removida fisicamente (mesmo motivo de integridade
 * referencial do soft delete — `schedule_assignment.user_id`/
 * `financial_audit_log.user_id` sem ON DELETE CASCADE): em vez disso, apaga
 * PII e marca `deletedAt`.
 *
 * Regra do nome (decisão do usuário, ver spec): `name` só é preservado se o
 * usuário tinha algum tipo de acesso ao financeiro (`financial_manager` ou
 * `super_admin`) — rastreabilidade de quem fez o quê no financeiro pesa mais
 * que a limpeza total de PII nesse caso específico. Qualquer outro role tem
 * `name` também apagado.
 *
 * Ver a skill `exclusao-completa-usuario` antes de alterar este use case ou
 * replicar o padrão em outra entidade.
 */
export class HardDeleteUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly refreshTokens: RefreshTokenRepository,
  ) {}

  async execute({ targetUserId, actingUserId }: Input): Promise<User> {
    if (targetUserId === actingUserId) {
      throw new BadRequestError('Você não pode remover a própria conta')
    }

    const target = await this.users.findById(targetUserId)
    if (!target) {
      throw new NotFoundError(`Usuário ${targetUserId} não encontrado`)
    }

    // Idempotente — duplo-clique ou nova tentativa sobre alguém já removido
    // por completo não é erro, só não faz nada de novo.
    if (target.deletedAt) {
      return target
    }

    if (target.role === 'super_admin') {
      const allUsers = await this.users.findAll()
      const activeSuperAdmins = allUsers.filter(
        (user) =>
          user.role === 'super_admin' && user.isActive && !user.deletedAt,
      )
      if (activeSuperAdmins.length <= 1) {
        throw new BadRequestError(
          'Não é possível remover o último super_admin ativo do sistema',
        )
      }
    }

    const hasFinancialAccess =
      target.role === 'financial_manager' || target.role === 'super_admin'

    const updated = await this.users.hardDelete(targetUserId, {
      name: hasFinancialAccess ? target.name : REMOVED_NAME,
      email: `deleted-${targetUserId}@removido.local`,
      deletedAt: new Date(),
    })
    await this.refreshTokens.revokeAllForUser(targetUserId)
    return updated
  }
}
