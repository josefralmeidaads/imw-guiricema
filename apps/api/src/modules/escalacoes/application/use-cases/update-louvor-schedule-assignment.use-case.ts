import type { LouvorScheduleAssignment } from '../../domain/entities/louvor.entities'
import type {
  LouvorScheduleAssignmentRepository,
  UpdateLouvorScheduleAssignmentInput,
} from '../../domain/repositories/louvor-schedule-assignment.repository'

interface Input {
  id: string
  changes: UpdateLouvorScheduleAssignmentInput
}

/** Preserva o `source` original (ver CreateLouvorScheduleAssignmentUseCase). */
export class UpdateLouvorScheduleAssignmentUseCase {
  constructor(
    private readonly repository: LouvorScheduleAssignmentRepository,
  ) {}

  async execute({ id, changes }: Input): Promise<LouvorScheduleAssignment> {
    return this.repository.update(id, changes)
  }
}
