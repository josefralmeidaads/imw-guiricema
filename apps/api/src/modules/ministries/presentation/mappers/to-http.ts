import type { Ministry } from '../../domain/entities/ministry.entities'

export function ministryToHttp(ministry: Ministry) {
  return {
    id: ministry.id,
    slug: ministry.slug,
    name: ministry.name,
    shortDescription: ministry.shortDescription,
    longDescription: ministry.longDescription,
    coverImageUrl: ministry.coverImageUrl,
    icon: ministry.icon,
    order: ministry.order,
    isActive: ministry.isActive,
    createdAt: ministry.createdAt,
    updatedAt: ministry.updatedAt,
  }
}
