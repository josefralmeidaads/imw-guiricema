import type { GceuLetterEntity } from '../../../../database/entities/gceu-letter.entity'
import type { GceuLetter } from '../../domain/entities/gceu-letter.entities'

export function toDomainGceuLetter(entity: GceuLetterEntity): GceuLetter {
  return {
    id: entity.id,
    title: entity.title,
    fileUrl: entity.fileUrl,
    fileFormat: entity.fileFormat,
    isActive: entity.isActive,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  }
}
