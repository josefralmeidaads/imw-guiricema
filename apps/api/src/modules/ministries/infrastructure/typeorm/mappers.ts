import type { MinistryEntity } from '../../../../database/entities/ministry.entity'
import type { Ministry } from '../../domain/entities/ministry.entities'

export function toDomainMinistry(entity: MinistryEntity): Ministry {
  return {
    id: entity.id,
    slug: entity.slug,
    name: entity.name,
    shortDescription: entity.shortDescription,
    longDescription: entity.longDescription,
    coverImageUrl: entity.coverImageUrl,
    icon: entity.icon,
    order: entity.order,
    isActive: entity.isActive,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  }
}
