import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import {
  BadRequestError,
  NotFoundError,
} from '../../../../shared-kernel/errors/domain-errors'
import { FakePostLikeRepository } from '../../../../test-utils/fakes/engagement.fakes'
import { FakePostRepository } from '../../../../test-utils/fakes/posts-events.fakes'
import type { Post } from '../../../posts-events/domain/entities/posts-events.entities'
import { ToggleLikeUseCase } from './toggle-like.use-case'

function buildPost(overrides: Partial<Post> = {}): Post {
  return {
    id: randomUUID(),
    type: 'news',
    title: 'Título',
    subtitle: null,
    description: 'Descrição',
    coverImageUrl: null,
    eventDate: null,
    eventLocation: null,
    eventCategory: null,
    status: 'published',
    featured: false,
    publishedAt: new Date(),
    authorId: randomUUID(),
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

describe('ToggleLikeUseCase', () => {
  it('lança BadRequestError (400) quando visitorId está ausente — diferente do tracking passivo', async () => {
    const postRepository = new FakePostRepository()
    const post = buildPost()
    postRepository.seed(post)
    const useCase = new ToggleLikeUseCase(
      postRepository,
      new FakePostLikeRepository(),
    )

    await expect(
      useCase.execute({ postId: post.id, visitorId: null }),
    ).rejects.toBeInstanceOf(BadRequestError)
  })

  it('lança NotFoundError (404) quando o post não existe — nunca cria registro órfão', async () => {
    const useCase = new ToggleLikeUseCase(
      new FakePostRepository(),
      new FakePostLikeRepository(),
    )

    await expect(
      useCase.execute({ postId: randomUUID(), visitorId: randomUUID() }),
    ).rejects.toBeInstanceOf(NotFoundError)
  })

  it('curte na 1ª chamada e descurte na 2ª chamada (toggle) do mesmo visitorId', async () => {
    const postRepository = new FakePostRepository()
    const post = buildPost()
    postRepository.seed(post)
    const visitorId = randomUUID()
    const useCase = new ToggleLikeUseCase(
      postRepository,
      new FakePostLikeRepository(),
    )

    const first = await useCase.execute({ postId: post.id, visitorId })
    const second = await useCase.execute({ postId: post.id, visitorId })

    expect(first).toEqual({ liked: true })
    expect(second).toEqual({ liked: false })
  })
})
