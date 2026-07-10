import type { ScheduleAssignment } from '../../domain/entities/escalacoes.entities'

export function scheduleAssignmentToHttp(assignment: ScheduleAssignment) {
  return {
    id: assignment.id,
    serviceDate: assignment.serviceDate,
    roundFridayDate: assignment.roundFridayDate,
    function: assignment.function,
    userId: assignment.userId,
    userName: assignment.userName,
    source: assignment.source,
    createdById: assignment.createdById,
    createdAt: assignment.createdAt,
    updatedAt: assignment.updatedAt,
  }
}
