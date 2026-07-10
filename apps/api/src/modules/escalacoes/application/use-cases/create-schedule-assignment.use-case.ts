import type { CreateScheduleAssignmentDto } from '@imw/shared'

import type { ScheduleAssignment } from '../../domain/entities/escalacoes.entities'
import type { ScheduleAssignmentRepository } from '../../domain/repositories/schedule-assignment.repository'

interface Input extends CreateScheduleAssignmentDto {
  createdById: string
}

/**
 * Único ponto de entrada pro lançamento manual — mesmo formato de
 * persistência da geração automática (ver
 * GenerateMonthlyScheduleUseCase), só muda `source: 'manual'` e
 * `roundFridayDate` sempre igual a `serviceDate` (um lançamento manual não
 * "gera" o par sexta+domingo automaticamente).
 */
export class CreateScheduleAssignmentUseCase {
  constructor(private readonly repository: ScheduleAssignmentRepository) {}

  async execute(input: Input): Promise<ScheduleAssignment> {
    return this.repository.create({
      serviceDate: input.serviceDate,
      roundFridayDate: input.serviceDate,
      function: input.function,
      userId: input.userId,
      source: 'manual',
      createdById: input.createdById,
    })
  }
}
