import { describe, expect, it } from 'vitest'

import {
  FakeCarouselImageRepository,
  FakePostRepository,
} from '../../../../test-utils/fakes/posts-events.fakes'
import type { CreatePostInput } from '../../domain/repositories/posts-events.repository'
import { GetEventGalleryUseCase } from './get-event-gallery.use-case'

const baseEventInput: CreatePostInput = {
  type: 'event',
  title: 'Evento',
  subtitle: null,
  description: 'Descrição',
  coverImageUrl: null,
  eventDate: null,
  eventLocation: 'Templo',
  eventCategory: 'culto',
  authorId: 'author-1',
}

function daysAgo(days: number): Date {
  const date = new Date()
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCDate(date.getUTCDate() - days)
  return date
}

function daysFromNow(days: number): Date {
  const date = new Date()
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCDate(date.getUTCDate() + days)
  return date
}

describe('GetEventGalleryUseCase', () => {
  it('devolve event: null quando nenhuma foto está vinculada a um evento', async () => {
    const postRepository = new FakePostRepository()
    const carouselImageRepository = new FakeCarouselImageRepository()
    const useCase = new GetEventGalleryUseCase(
      postRepository,
      carouselImageRepository,
    )

    const result = await useCase.execute()

    expect(result).toEqual({ event: null, images: [] })
  })

  it('escolhe o evento JÁ REALIZADO mais recente entre os que têm foto vinculada', async () => {
    const postRepository = new FakePostRepository()
    const carouselImageRepository = new FakeCarouselImageRepository()
    const useCase = new GetEventGalleryUseCase(
      postRepository,
      carouselImageRepository,
    )

    const olderEvent = await postRepository.create({
      ...baseEventInput,
      title: 'Evento mais antigo',
      eventDate: daysAgo(10),
    })
    await postRepository.updateStatus(olderEvent.id, 'published', new Date())

    const recentEvent = await postRepository.create({
      ...baseEventInput,
      title: 'Evento mais recente',
      eventDate: daysAgo(1),
    })
    await postRepository.updateStatus(recentEvent.id, 'published', new Date())

    await carouselImageRepository.create({
      imageUrl: 'https://example.com/older-1.jpg',
      caption: null,
      linkedPostId: olderEvent.id,
      order: 0,
      isActive: true,
    })
    await carouselImageRepository.create({
      imageUrl: 'https://example.com/recent-1.jpg',
      caption: null,
      linkedPostId: recentEvent.id,
      order: 0,
      isActive: true,
    })
    await carouselImageRepository.create({
      imageUrl: 'https://example.com/recent-2.jpg',
      caption: null,
      linkedPostId: recentEvent.id,
      order: 1,
      isActive: true,
    })

    const result = await useCase.execute()

    expect(result.event?.id).toBe(recentEvent.id)
    expect(result.images).toHaveLength(2)
    expect(result.images.map((image) => image.imageUrl).sort()).toEqual([
      'https://example.com/recent-1.jpg',
      'https://example.com/recent-2.jpg',
    ])
  })

  it('ignora eventos que ainda vão acontecer (eventDate no futuro), mesmo com foto vinculada', async () => {
    const postRepository = new FakePostRepository()
    const carouselImageRepository = new FakeCarouselImageRepository()
    const useCase = new GetEventGalleryUseCase(
      postRepository,
      carouselImageRepository,
    )

    const futureEvent = await postRepository.create({
      ...baseEventInput,
      title: 'Evento futuro',
      eventDate: daysFromNow(5),
    })
    await postRepository.updateStatus(futureEvent.id, 'published', new Date())
    await carouselImageRepository.create({
      imageUrl: 'https://example.com/future.jpg',
      caption: null,
      linkedPostId: futureEvent.id,
      order: 0,
      isActive: true,
    })

    const result = await useCase.execute()

    expect(result).toEqual({ event: null, images: [] })
  })

  it('ignora foto vinculada a um evento não publicado (draft)', async () => {
    const postRepository = new FakePostRepository()
    const carouselImageRepository = new FakeCarouselImageRepository()
    const useCase = new GetEventGalleryUseCase(
      postRepository,
      carouselImageRepository,
    )

    const draftEvent = await postRepository.create({
      ...baseEventInput,
      title: 'Evento rascunho',
      eventDate: daysAgo(1),
    })
    await carouselImageRepository.create({
      imageUrl: 'https://example.com/draft.jpg',
      caption: null,
      linkedPostId: draftEvent.id,
      order: 0,
      isActive: true,
    })

    const result = await useCase.execute()

    expect(result).toEqual({ event: null, images: [] })
  })

  it('ignora foto inativa (isActive: false)', async () => {
    const postRepository = new FakePostRepository()
    const carouselImageRepository = new FakeCarouselImageRepository()
    const useCase = new GetEventGalleryUseCase(
      postRepository,
      carouselImageRepository,
    )

    const event = await postRepository.create({
      ...baseEventInput,
      title: 'Evento com foto inativa',
      eventDate: daysAgo(1),
    })
    await postRepository.updateStatus(event.id, 'published', new Date())
    await carouselImageRepository.create({
      imageUrl: 'https://example.com/inactive.jpg',
      caption: null,
      linkedPostId: event.id,
      order: 0,
      isActive: false,
    })

    const result = await useCase.execute()

    expect(result).toEqual({ event: null, images: [] })
  })
})
