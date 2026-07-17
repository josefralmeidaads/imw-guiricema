import type { LouvorScheduleAssignment } from '../../domain/entities/louvor.entities'

/** Sibling de scheduleAssignmentToHttp (Midia) -- ver comentario la sobre
 *  `userRemoved`. */
export function louvorScheduleAssignmentToHttp(
  assignment: LouvorScheduleAssignment,
  userRemoved = false,
) {
  return {
    id: assignment.id,
    serviceDate: assignment.serviceDate,
    function: assignment.function,
    userId: assignment.userId,
    userName: assignment.userName,
    source: assignment.source,
    createdById: assignment.createdById,
    createdAt: assignment.createdAt,
    updatedAt: assignment.updatedAt,
    userRemoved,
  }
}
