import type { CreateLouvorScheduleAssignmentDto } from '@imw/shared'

import type {
  LouvorScheduleAssignment,
  LouvorScheduleFunction,
} from '../../domain/entities/louvor.entities'
import type { LouvorScheduleAssignmentRepository } from '../../domain/repositories/louvor-schedule-assignment.repository'

interface Input extends CreateLouvorScheduleAssignmentDto {
  createdById: string
}

/**
 * Unico ponto de entrada pro lancamento manual de Louvor -- mesmo formato
 * de persistencia da geracao automatica, so muda `source: 'manual'`.
 */
export class CreateLouvorScheduleAssignmentUseCase {
  constructor(
    private readonly repository: LouvorScheduleAssignmentRepository,
  ) {}

  async execute(input: Input): Promise<LouvorScheduleAssignment> {
    return this.repository.create({
      serviceDate: input.serviceDate,
      // Zod valida a forma via regex (ver louvorScheduleFunctionSchema em
      // packages/shared), mas o tipo inferido e' `string` (nao da' pra
      // template-literal-narrow um z.string().refine()) -- cast seguro,
      // mesmo padrao de UpdateScheduleAssignmentInput em
      // schedule-assignment.controller.ts (Midia).
      function: input.function as LouvorScheduleFunction,
      userId: input.userId,
      source: 'manual',
      createdById: input.createdById,
    })
  }
}
