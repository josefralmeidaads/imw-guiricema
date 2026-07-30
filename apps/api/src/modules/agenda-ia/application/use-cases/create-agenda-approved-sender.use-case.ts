import { ConflictError } from '../../../../shared-kernel/errors/domain-errors'
import type { AgendaApprovedSender } from '../../domain/entities/agenda-ia.entities'
import type {
  AgendaApprovedSenderRepository,
  CreateAgendaApprovedSenderInput,
} from '../../domain/repositories/agenda-ia.repository'

export class CreateAgendaApprovedSenderUseCase {
  constructor(private readonly repository: AgendaApprovedSenderRepository) {}

  async execute(
    input: CreateAgendaApprovedSenderInput,
  ): Promise<AgendaApprovedSender> {
    const existing = await this.repository.findActiveByPhone(input.phone)
    if (existing) {
      throw new ConflictError(
        `Já existe um remetente autorizado ativo com o telefone ${input.phone}`,
      )
    }
    return this.repository.create(input)
  }
}
