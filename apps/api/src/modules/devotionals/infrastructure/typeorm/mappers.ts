import type { DevotionalEntity } from '../../../../database/entities/devotional.entity'
import type { Devotional } from '../../domain/entities/devotional.entities'

export function toDomainDevotional(entity: DevotionalEntity): Devotional {
  return {
    id: entity.id,
    verseReference: entity.verseReference,
    verseText: entity.verseText,
    message: entity.message,
    isActive: entity.isActive,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  }
}
