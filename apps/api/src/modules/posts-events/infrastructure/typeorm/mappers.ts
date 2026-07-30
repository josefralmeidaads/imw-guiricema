import type { CarouselImageEntity } from '../../../../database/entities/carousel-image.entity'
import type { PostEntity } from '../../../../database/entities/post.entity'
import type {
  CarouselImage,
  Post,
} from '../../domain/entities/posts-events.entities'

export function toDomainPost(entity: PostEntity): Post {
  return {
    id: entity.id,
    type: entity.type,
    title: entity.title,
    subtitle: entity.subtitle,
    description: entity.description,
    coverImageUrl: entity.coverImageUrl,
    eventDate: entity.eventDate,
    eventLocation: entity.eventLocation,
    eventCategory: entity.eventCategory,
    status: entity.status,
    featured: entity.featured,
    publishedAt: entity.publishedAt,
    authorId: entity.authorId,
    deletedAt: entity.deletedAt,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  }
}

export function toDomainCarouselImage(
  entity: CarouselImageEntity,
): CarouselImage {
  return {
    id: entity.id,
    imageUrl: entity.imageUrl,
    caption: entity.caption,
    linkedPostId: entity.linkedPostId,
    order: entity.order,
    isActive: entity.isActive,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  }
}
