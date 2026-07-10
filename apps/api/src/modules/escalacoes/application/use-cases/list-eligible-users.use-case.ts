import type { ScheduleFunctionCapability } from '../../domain/entities/escalacoes.entities'
import type { SchedulePersonCapabilityRepository } from '../../domain/repositories/schedule-person-capability.repository'
import type { UserDirectoryPort } from '../../domain/services/user-directory.port'

export interface EligibleScheduleUser {
  id: string
  name: string
  capability: ScheduleFunctionCapability
}

/**
 * Alimenta o Select de "Nome" do formulário manual/edição e o passo de
 * confirmação de capacidade antes de gerar (ver
 * ListEligibleUsersUseCase) — a mesma lista que
 * `GenerateMonthlyScheduleUseCase` usa como pool do rodízio, com a
 * capacidade atual (default `both`). Não reaproveita `GET /admin/users` de
 * propósito: aquela rota é `super_admin`-only e devolve todos os usuários
 * do sistema, não só os `user_music` ativos.
 */
export class ListEligibleUsersUseCase {
  constructor(
    private readonly userDirectory: UserDirectoryPort,
    private readonly capabilityRepository: SchedulePersonCapabilityRepository,
  ) {}

  async execute(): Promise<EligibleScheduleUser[]> {
    const [activeUsers, capabilities] = await Promise.all([
      this.userDirectory.listActiveUserMusic(),
      this.capabilityRepository.listAll(),
    ])
    const capabilityByUser = new Map(
      capabilities.map((entry) => [entry.userId, entry.capability]),
    )

    return activeUsers.map((user) => ({
      id: user.id,
      name: user.name,
      capability: capabilityByUser.get(user.id) ?? 'both',
    }))
  }
}
