import type { ScheduleAssignment } from '../../domain/entities/escalacoes.entities'
import type {
  ScheduleAssignmentRepository,
  UpdateScheduleAssignmentInput,
} from '../../domain/repositories/schedule-assignment.repository'

interface Input {
  id: string
  changes: UpdateScheduleAssignmentInput
}

/**
 * Edita pessoa/data/função de uma linha existente. Preserva o `source`
 * original (gerado continua `generated`, manual continua `manual`) — ver
 * specs/escalacoes-midia-rodizio.md, critério de aceite correspondente.
 */
export class UpdateScheduleAssignmentUseCase {
  constructor(private readonly repository: ScheduleAssignmentRepository) {}

  async execute({ id, changes }: Input): Promise<ScheduleAssignment> {
    return this.repository.update(id, changes)
  }
}
