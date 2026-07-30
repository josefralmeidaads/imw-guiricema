import type { FeaturedSlide } from '../../domain/entities/featured-slide.entities'

export function featuredSlideToHttp(slide: FeaturedSlide) {
  return {
    id: slide.id,
    eyebrow: slide.eyebrow,
    title: slide.title,
    description: slide.description,
    imageUrl: slide.imageUrl,
    tags: slide.tags,
    icon: slide.icon,
    order: slide.order,
    isActive: slide.isActive,
    createdAt: slide.createdAt,
    updatedAt: slide.updatedAt,
  }
}
