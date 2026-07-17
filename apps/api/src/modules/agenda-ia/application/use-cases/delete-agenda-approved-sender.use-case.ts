import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { AgendaApprovedSenderRepository } from '../../domain/repositories/agenda-ia.repository'

interface Input {
  id: string
}

export class DeleteAgendaApprovedSenderUseCase {
  constructor(private readonly repository: AgendaApprovedSenderRepository) {}

  async execute({ id }: Input): Promise<void> {
    const existing = await this.repository.findById(id)
    if (!existing) {
      throw new NotFoundError('Remetente autorizado não encontrado')
    }
    await this.repository.delete(id)
  }
}
