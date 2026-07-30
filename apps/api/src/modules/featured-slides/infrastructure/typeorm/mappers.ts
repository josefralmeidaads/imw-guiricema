import type { FeaturedSlideEntity } from '../../../../database/entities/featured-slide.entity'
import type { FeaturedSlide } from '../../domain/entities/featured-slide.entities'

export function toDomainFeaturedSlide(
  entity: FeaturedSlideEntity,
): FeaturedSlide {
  return {
    id: entity.id,
    eyebrow: entity.eyebrow,
    title: entity.title,
    description: entity.description,
    imageUrl: entity.imageUrl,
    tags: entity.tags,
    icon: entity.icon,
    order: entity.order,
    isActive: entity.isActive,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  }
}
