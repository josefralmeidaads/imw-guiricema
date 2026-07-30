import { describe, expect, it } from 'vitest'

import {
  FakeAgendaApprovalTokenRepository,
  FakeOpaqueTokenService,
} from '../../../../test-utils/fakes/agenda-ia.fakes'
import { FakePostRepository } from '../../../../test-utils/fakes/posts-events.fakes'
import type { Post } from '../../../posts-events/domain/entities/posts-events.entities'
import { ResolveAgendaApprovalUseCase } from './resolve-agenda-approval.use-case'

function buildPost(overrides: Partial<Post> = {}): Post {
  const now = new Date()
  return {
    id: 'post-1',
    type: 'event',
    title: 'Culto especial',
    subtitle: null,
    description: 'Descrição',
    coverImageUrl: null,
    eventDate: new Date('2026-07-23T19:30:00-03:00'),
    eventLocation: 'Templo sede',
    eventCategory: 'culto',
    status: 'draft',
    featured: false,
    publishedAt: null,
    authorId: 'author-1',
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

function buildUseCase() {
  const approvalTokenRepository = new FakeAgendaApprovalTokenRepository()
  const postRepository = new FakePostRepository()
  const opaqueTokenService = new FakeOpaqueTokenService()
  const useCase = new ResolveAgendaApprovalUseCase(
    approvalTokenRepository,
    postRepository,
    opaqueTokenService,
  )
  return {
    useCase,
    approvalTokenRepository,
    postRepository,
    opaqueTokenService,
  }
}

describe('ResolveAgendaApprovalUseCase', () => {
  it('action=approve com token válido: publica o post e consome o token', async () => {
    const { useCase, approvalTokenRepository, postRepository } = buildUseCase()
    const post = buildPost()
    postRepository.seed(post)
    approvalTokenRepository.seed({
      id: 'token-1',
      postId: post.id,
      tokenHash: 'hash:raw-token-1',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      usedAt: null,
      createdAt: new Date(),
    })

    const outcome = await useCase.execute({
      token: 'raw-token-1',
      action: 'approve',
    })

    expect(outcome).toBe('published')
    const updated = await postRepository.findById(post.id)
    expect(updated?.status).toBe('published')
    expect(updated?.publishedAt).not.toBeNull()
    expect(approvalTokenRepository.get('token-1')?.usedAt).not.toBeNull()
  })

  it('action=reject com token válido: soft-deleta o post e consome o token', async () => {
    const { useCase, approvalTokenRepository, postRepository } = buildUseCase()
    const post = buildPost()
    postRepository.seed(post)
    approvalTokenRepository.seed({
      id: 'token-1',
      postId: post.id,
      tokenHash: 'hash:raw-token-1',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      usedAt: null,
      createdAt: new Date(),
    })

    const outcome = await useCase.execute({
      token: 'raw-token-1',
      action: 'reject',
    })

    expect(outcome).toBe('rejected')
    const updated = await postRepository.findById(post.id)
    expect(updated?.deletedAt).not.toBeNull()
    expect(updated?.status).toBe('draft')
  })

  it('token inexistente: erro genérico, nunca revela se o token existiu', async () => {
    const { useCase } = buildUseCase()

    await expect(
      useCase.execute({ token: 'token-que-nunca-existiu', action: 'approve' }),
    ).rejects.toThrow('Link de aprovação inválido, já usado ou expirado.')
  })

  it('token expirado: mesmo erro genérico, nunca publica nem rejeita', async () => {
    const { useCase, approvalTokenRepository, postRepository } = buildUseCase()
    const post = buildPost()
    postRepository.seed(post)
    approvalTokenRepository.seed({
      id: 'token-1',
      postId: post.id,
      tokenHash: 'hash:raw-token-1',
      expiresAt: new Date(Date.now() - 1000),
      usedAt: null,
      createdAt: new Date(),
    })

    await expect(
      useCase.execute({ token: 'raw-token-1', action: 'approve' }),
    ).rejects.toThrow('Link de aprovação inválido, já usado ou expirado.')

    const untouched = await postRepository.findById(post.id)
    expect(untouched?.status).toBe('draft')
    expect(untouched?.deletedAt).toBeNull()
  })

  it('token já usado (2ª tentativa): idempotente, mesmo erro genérico, nunca republica/re-rejeita', async () => {
    const { useCase, approvalTokenRepository, postRepository } = buildUseCase()
    const post = buildPost()
    postRepository.seed(post)
    approvalTokenRepository.seed({
      id: 'token-1',
      postId: post.id,
      tokenHash: 'hash:raw-token-1',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      usedAt: null,
      createdAt: new Date(),
    })

    const firstOutcome = await useCase.execute({
      token: 'raw-token-1',
      action: 'approve',
    })
    expect(firstOutcome).toBe('published')

    await expect(
      useCase.execute({ token: 'raw-token-1', action: 'reject' }),
    ).rejects.toThrow('Link de aprovação inválido, já usado ou expirado.')

    // Continua publicado — a 2ª tentativa (reject) nunca teve efeito.
    const stillPublished = await postRepository.findById(post.id)
    expect(stillPublished?.status).toBe('published')
    expect(stillPublished?.deletedAt).toBeNull()
  })
})
