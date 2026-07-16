import type {
  CarouselImage,
  Post,
} from '../../domain/entities/posts-events.entities'

export function postToHttp(post: Post) {
  return {
    id: post.id,
    type: post.type,
    title: post.title,
    subtitle: post.subtitle,
    description: post.description,
    coverImageUrl: post.coverImageUrl,
    eventDate: post.eventDate,
    eventLocation: post.eventLocation,
    eventCategory: post.eventCategory,
    status: post.status,
    featured: post.featured,
    publishedAt: post.publishedAt,
    authorId: post.authorId,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
  }
}

export function carouselImageToHttp(image: CarouselImage) {
  return {
    id: image.id,
    imageUrl: image.imageUrl,
    caption: image.caption,
    linkedPostId: image.linkedPostId,
    order: image.order,
    isActive: image.isActive,
    createdAt: image.createdAt,
    updatedAt: image.updatedAt,
  }
}
