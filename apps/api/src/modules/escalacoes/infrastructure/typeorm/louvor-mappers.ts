import type { LouvorScheduleAssignmentEntity } from '../../../../database/entities/louvor-schedule-assignment.entity'
import type {
  LouvorScheduleAssignment,
  LouvorScheduleAssignmentSource,
  LouvorScheduleFunction,
} from '../../domain/entities/louvor.entities'
import { fromDateOnlyString } from './date-only'

export function toDomainLouvorScheduleAssignment(
  entity: LouvorScheduleAssignmentEntity,
  userName: string,
): LouvorScheduleAssignment {
  return {
    id: entity.id,
    serviceDate: fromDateOnlyString(entity.serviceDate),
    function: entity.function as LouvorScheduleFunction,
    userId: entity.userId,
    userName,
    source: entity.source as LouvorScheduleAssignmentSource,
    createdById: entity.createdById,
    deletedAt: entity.deletedAt,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  }
}
