import { describe, expect, it } from 'vitest'

import type { CarouselImageEntity } from '../../../../database/entities/carousel-image.entity'
import type { PostEntity } from '../../../../database/entities/post.entity'
import { toDomainCarouselImage, toDomainPost } from './mappers'

function buildPostEntity(overrides: Partial<PostEntity> = {}): PostEntity {
  return {
    id: 'post-1',
    type: 'news',
    title: 'Reforma do telhado é concluída',
    subtitle: null,
    description:
      'Obra realizada com apoio da comunidade foi finalizada este mês.',
    coverImageUrl: null,
    eventDate: null,
    eventLocation: null,
    eventCategory: null,
    status: 'draft',
    featured: false,
    publishedAt: null,
    authorId: 'user-1',
    deletedAt: null,
    createdAt: new Date('2026-02-01T00:00:00Z'),
    updatedAt: new Date('2026-02-01T00:00:00Z'),
    ...overrides,
  } as PostEntity
}

function buildCarouselImageEntity(
  overrides: Partial<CarouselImageEntity> = {},
): CarouselImageEntity {
  return {
    id: 'carousel-1',
    imageUrl: 'https://picsum.photos/seed/imw-1/1200/600',
    caption: null,
    linkedPostId: null,
    order: 0,
    isActive: true,
    createdAt: new Date('2026-02-01T00:00:00Z'),
    ...overrides,
  } as CarouselImageEntity
}

describe('toDomainPost', () => {
  it('mapeia todos os campos de PostEntity 1:1 para Post', () => {
    const entity = buildPostEntity({
      type: 'event',
      eventDate: new Date('2026-07-28T00:00:00Z'),
      eventLocation: 'Pátio externo',
    })
    const post = toDomainPost(entity)

    expect(post.id).toBe('post-1')
    expect(post.type).toBe('event')
    expect(post.eventDate).toEqual(new Date('2026-07-28T00:00:00Z'))
    expect(post.eventLocation).toBe('Pátio externo')
  })

  it('preserva status draft e publishedAt nulo de um post recem-criado', () => {
    const post = toDomainPost(buildPostEntity())
    expect(post.status).toBe('draft')
    expect(post.publishedAt).toBeNull()
  })

  it('preserva publishedAt preenchido de um post ja publicado', () => {
    const publishedAt = new Date('2026-03-01T12:00:00Z')
    const post = toDomainPost(
      buildPostEntity({ status: 'published', publishedAt }),
    )
    expect(post.status).toBe('published')
    expect(post.publishedAt).toEqual(publishedAt)
  })

  it('preserva deletedAt preenchido (soft delete)', () => {
    const deletedAt = new Date('2026-04-01T00:00:00Z')
    const post = toDomainPost(buildPostEntity({ deletedAt }))
    expect(post.deletedAt).toEqual(deletedAt)
  })

  it('preserva featured true de um post marcado como destaque', () => {
    const post = toDomainPost(buildPostEntity({ featured: true }))
    expect(post.featured).toBe(true)
  })
})

describe('toDomainCarouselImage', () => {
  it('mapeia todos os campos de CarouselImageEntity 1:1 para CarouselImage', () => {
    const image = toDomainCarouselImage(
      buildCarouselImageEntity({
        caption: 'Bazar 2026',
        linkedPostId: 'post-1',
        order: 2,
        isActive: false,
      }),
    )

    expect(image.id).toBe('carousel-1')
    expect(image.caption).toBe('Bazar 2026')
    expect(image.linkedPostId).toBe('post-1')
    expect(image.order).toBe(2)
    expect(image.isActive).toBe(false)
  })

  it('preserva linkedPostId nulo quando a imagem nao esta vinculada a um post', () => {
    const image = toDomainCarouselImage(
      buildCarouselImageEntity({ linkedPostId: null }),
    )
    expect(image.linkedPostId).toBeNull()
  })
})
