import type { LouvorScheduleAssignment } from '../../domain/entities/louvor.entities'
import type { LouvorScheduleAssignmentRepository } from '../../domain/repositories/louvor-schedule-assignment.repository'
import type { LouvorUserDirectoryPort } from '../../domain/services/louvor-user-directory.port'

interface Input {
  month: number
  year: number
}

export interface LouvorScheduleAssignmentWithRemovalFlag {
  assignment: LouvorScheduleAssignment
  userRemoved: boolean
}

export class ListLouvorScheduleAssignmentsUseCase {
  constructor(
    private readonly repository: LouvorScheduleAssignmentRepository,
    private readonly userDirectory: LouvorUserDirectoryPort,
  ) {}

  async execute({
    month,
    year,
  }: Input): Promise<LouvorScheduleAssignmentWithRemovalFlag[]> {
    const assignments = await this.repository.listByMonth(month, year)
    const userIds = [...new Set(assignments.map((a) => a.userId))]
    const removedUserIds = await this.userDirectory.findRemovedUserIds(userIds)

    return assignments.map((assignment) => ({
      assignment,
      userRemoved: removedUserIds.has(assignment.userId),
    }))
  }
}
