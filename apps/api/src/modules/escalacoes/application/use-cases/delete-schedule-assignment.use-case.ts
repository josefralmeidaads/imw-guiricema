import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { ScheduleAssignmentRepository } from '../../domain/repositories/schedule-assignment.repository'

interface Input {
  id: string
}

export class DeleteScheduleAssignmentUseCase {
  constructor(private readonly repository: ScheduleAssignmentRepository) {}

  async execute({ id }: Input): Promise<void> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Escalação não encontrada')

    await this.repository.softDelete(id)
  }
}
