import type {
  LouvorBaseFunction,
  LouvorInstrument,
} from '../../domain/entities/louvor.entities'
import type { LouvorPersonCapabilityRepository } from '../../domain/repositories/louvor-person-capability.repository'
import type { LouvorUserDirectoryPort } from '../../domain/services/louvor-user-directory.port'

export interface EligibleLouvorUser {
  id: string
  name: string
  functions: LouvorBaseFunction[]
  instruments: LouvorInstrument[]
  isMinistrante: boolean
  ministranteFirstSundayOfMonth: boolean
}

/**
 * Alimenta o Select de "Nome" do formulario manual/edicao e o passo de
 * confirmacao de capacidade antes de gerar -- mesmo papel de
 * ListEligibleUsersUseCase (Midia), nunca `GET /admin/users`.
 */
export class ListEligibleLouvorUsersUseCase {
  constructor(
    private readonly userDirectory: LouvorUserDirectoryPort,
    private readonly capabilityRepository: LouvorPersonCapabilityRepository,
  ) {}

  async execute(): Promise<EligibleLouvorUser[]> {
    const [activeMembers, capabilities] = await Promise.all([
      this.userDirectory.listActiveLouvorMembers(),
      this.capabilityRepository.listAll(),
    ])
    const capabilityByUser = new Map(
      capabilities.map((entry) => [entry.userId, entry]),
    )

    return activeMembers.map((member) => {
      const capability = capabilityByUser.get(member.id)
      return {
        id: member.id,
        name: member.name,
        functions: capability?.functions ?? [],
        instruments: capability?.instruments ?? [],
        isMinistrante: capability?.isMinistrante ?? false,
        ministranteFirstSundayOfMonth:
          capability?.ministranteFirstSundayOfMonth ?? false,
      }
    })
  }
}
