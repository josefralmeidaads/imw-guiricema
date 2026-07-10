import type { ScheduleAssignment } from '../../domain/entities/escalacoes.entities'
import type { ScheduleAssignmentRepository } from '../../domain/repositories/schedule-assignment.repository'

interface Input {
  month: number
  year: number
}

export class ListScheduleAssignmentsUseCase {
  constructor(private readonly repository: ScheduleAssignmentRepository) {}

  async execute({ month, year }: Input): Promise<ScheduleAssignment[]> {
    return this.repository.listByMonth(month, year)
  }
}
