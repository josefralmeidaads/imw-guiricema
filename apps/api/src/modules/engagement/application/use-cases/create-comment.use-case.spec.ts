import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import { FakePostCommentRepository } from '../../../../test-utils/fakes/engagement.fakes'
import { FakePostRepository } from '../../../../test-utils/fakes/posts-events.fakes'
import type { Post } from '../../../posts-events/domain/entities/posts-events.entities'
import { CreateCommentUseCase } from './create-comment.use-case'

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
    status: 'published',
    publishedAt: new Date(),
    authorId: randomUUID(),
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

describe('CreateCommentUseCase', () => {
  it('cria comentário sempre com status pending, mesmo sem visitorId — pré-moderação obrigatória', async () => {
    const postRepository = new FakePostRepository()
    const post = buildPost()
    postRepository.seed(post)
    const useCase = new CreateCommentUseCase(
      postRepository,
      new FakePostCommentRepository(),
    )

    const comment = await useCase.execute({
      postId: post.id,
      visitorId: null,
      authorName: 'Maria',
      content: 'Que bênção!',
    })

    expect(comment.status).toBe('pending')
    expect(comment.postId).toBe(post.id)
    expect(comment.moderatedAt).toBeNull()
    expect(comment.moderatedBy).toBeNull()
  })

  it('lança NotFoundError (404) quando o post não existe — nunca cria comentário órfão', async () => {
    const useCase = new CreateCommentUseCase(
      new FakePostRepository(),
      new FakePostCommentRepository(),
    )

    await expect(
      useCase.execute({
        postId: randomUUID(),
        visitorId: null,
        authorName: 'Maria',
        content: 'Que bênção!',
      }),
    ).rejects.toBeInstanceOf(NotFoundError)
  })
})
