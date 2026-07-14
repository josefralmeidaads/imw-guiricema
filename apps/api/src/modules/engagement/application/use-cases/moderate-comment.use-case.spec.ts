import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import { FakePostCommentRepository } from '../../../../test-utils/fakes/engagement.fakes'
import type { PostComment } from '../../domain/entities/engagement.entities'
import { ModerateCommentUseCase } from './moderate-comment.use-case'

function buildComment(overrides: Partial<PostComment> = {}): PostComment {
  return {
    id: randomUUID(),
    postId: randomUUID(),
    visitorId: null,
    authorName: 'Maria',
    content: 'Que bênção!',
    status: 'pending',
    createdAt: new Date(),
    moderatedAt: null,
    moderatedBy: null,
    ...overrides,
  }
}

describe('ModerateCommentUseCase', () => {
  it('transiciona pending → approved e grava moderatedAt/moderatedBy', async () => {
    const repository = new FakePostCommentRepository()
    const comment = buildComment()
    repository.seed(comment)
    const moderatorId = randomUUID()
    const useCase = new ModerateCommentUseCase(repository)

    const result = await useCase.execute({
      id: comment.id,
      status: 'approved',
      moderatedBy: moderatorId,
    })

    expect(result.status).toBe('approved')
    expect(result.moderatedBy).toBe(moderatorId)
    expect(result.moderatedAt).not.toBeNull()
  })

  it('transiciona pending → rejected', async () => {
    const repository = new FakePostCommentRepository()
    const comment = buildComment()
    repository.seed(comment)
    const useCase = new ModerateCommentUseCase(repository)

    const result = await useCase.execute({
      id: comment.id,
      status: 'rejected',
      moderatedBy: randomUUID(),
    })

    expect(result.status).toBe('rejected')
  })

  it('lança NotFoundError (404) quando o comentário não existe', async () => {
    const useCase = new ModerateCommentUseCase(new FakePostCommentRepository())

    await expect(
      useCase.execute({
        id: randomUUID(),
        status: 'approved',
        moderatedBy: randomUUID(),
      }),
    ).rejects.toBeInstanceOf(NotFoundError)
  })
})
