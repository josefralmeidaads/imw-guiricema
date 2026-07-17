import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { AgendaApprovedSender } from '../../domain/entities/agenda-ia.entities'
import type {
  AgendaApprovedSenderRepository,
  UpdateAgendaApprovedSenderInput,
} from '../../domain/repositories/agenda-ia.repository'

interface Input {
  id: string
  changes: UpdateAgendaApprovedSenderInput
}

export class UpdateAgendaApprovedSenderUseCase {
  constructor(private readonly repository: AgendaApprovedSenderRepository) {}

  async execute({ id, changes }: Input): Promise<AgendaApprovedSender> {
    const existing = await this.repository.findById(id)
    if (!existing) {
      throw new NotFoundError('Remetente autorizado não encontrado')
    }
    return this.repository.update(id, changes)
  }
}
