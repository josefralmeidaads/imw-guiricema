import type { ScheduleAssignmentEntity } from '../../../../database/entities/schedule-assignment.entity'
import type {
  ScheduleAssignment,
  ScheduleAssignmentSource,
  ScheduleFunction,
} from '../../domain/entities/escalacoes.entities'
import { fromDateOnlyString } from './date-only'

export function toDomainScheduleAssignment(
  entity: ScheduleAssignmentEntity,
  userName: string,
): ScheduleAssignment {
  return {
    id: entity.id,
    serviceDate: fromDateOnlyString(entity.serviceDate),
    roundFridayDate: fromDateOnlyString(entity.roundFridayDate),
    function: entity.function as ScheduleFunction,
    userId: entity.userId,
    userName,
    source: entity.source as ScheduleAssignmentSource,
    createdById: entity.createdById,
    deletedAt: entity.deletedAt,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  }
}
