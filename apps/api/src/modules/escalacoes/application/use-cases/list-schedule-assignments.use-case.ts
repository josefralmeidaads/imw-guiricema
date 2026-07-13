import type { ScheduleAssignment } from '../../domain/entities/escalacoes.entities'
import type { ScheduleAssignmentRepository } from '../../domain/repositories/schedule-assignment.repository'
import type { UserDirectoryPort } from '../../domain/services/user-directory.port'

interface Input {
  month: number
  year: number
}

export interface ScheduleAssignmentWithRemovalFlag {
  assignment: ScheduleAssignment
  /** Ver specs/exclusao-completa-usuario.md — true quando o `userId` da
   *  linha tem exclusão COMPLETA/irreversível. `userName` continua correto
   *  mesmo assim (é um snapshot histórico em `ScheduleAssignment`, não um
   *  join vivo) — este flag é só o gatilho pro selo "Usuário removido" no
   *  front. */
  userRemoved: boolean
}

export class ListScheduleAssignmentsUseCase {
  constructor(
    private readonly repository: ScheduleAssignmentRepository,
    private readonly userDirectory: UserDirectoryPort,
  ) {}

  async execute({
    month,
    year,
  }: Input): Promise<ScheduleAssignmentWithRemovalFlag[]> {
    const assignments = await this.repository.listByMonth(month, year)
    const userIds = [...new Set(assignments.map((a) => a.userId))]
    const removedUserIds = await this.userDirectory.findRemovedUserIds(userIds)

    return assignments.map((assignment) => ({
      assignment,
      userRemoved: removedUserIds.has(assignment.userId),
    }))
  }
}
