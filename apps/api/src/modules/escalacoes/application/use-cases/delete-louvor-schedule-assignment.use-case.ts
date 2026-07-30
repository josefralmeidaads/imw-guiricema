import type { LouvorScheduleAssignmentRepository } from '../../domain/repositories/louvor-schedule-assignment.repository'

interface Input {
  id: string
}

/**
 * Soft delete simples POR ID -- diferente de Midia, Louvor nao tem
 * conceito de rodada/linhas irmas pra cascatear (cada linha ja e uma data
 * independente, ver domain/entities/louvor.entities.ts).
 */
export class DeleteLouvorScheduleAssignmentUseCase {
  constructor(
    private readonly repository: LouvorScheduleAssignmentRepository,
  ) {}

  async execute({ id }: Input): Promise<void> {
    await this.repository.softDelete(id)
  }
}
