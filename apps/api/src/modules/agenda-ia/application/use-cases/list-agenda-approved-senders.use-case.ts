import type { AgendaApprovedSender } from '../../domain/entities/agenda-ia.entities'
import type { AgendaApprovedSenderRepository } from '../../domain/repositories/agenda-ia.repository'

export class ListAgendaApprovedSendersUseCase {
  constructor(private readonly repository: AgendaApprovedSenderRepository) {}

  async execute(): Promise<AgendaApprovedSender[]> {
    return this.repository.list()
  }
}
