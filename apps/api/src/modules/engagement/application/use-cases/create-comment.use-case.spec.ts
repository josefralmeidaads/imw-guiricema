import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import {
  FakeContentAdminDirectory,
  FakeEmailSender,
  FakePostCommentRepository,
} from '../../../../test-utils/fakes/engagement.fakes'
import { FakePostRepository } from '../../../../test-utils/fakes/posts-events.fakes'
import type { Post } from '../../../posts-events/domain/entities/posts-events.entities'
import { CreateCommentUseCase } from './create-comment.use-case'

const ADMIN_URL = 'http://localhost:5174'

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

describe('CreateCommentUseCase', () => {
  it('cria comentário sempre com status pending, mesmo sem visitorId — pré-moderação obrigatória', async () => {
    const postRepository = new FakePostRepository()
    const post = buildPost()
    postRepository.seed(post)
    const useCase = new CreateCommentUseCase(
      postRepository,
      new FakePostCommentRepository(),
      new FakeContentAdminDirectory(),
      new FakeEmailSender(),
      ADMIN_URL,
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
      new FakeContentAdminDirectory(),
      new FakeEmailSender(),
      ADMIN_URL,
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

  it('notifica por e-mail cada content_admin ativo quando um comentário pending é criado', async () => {
    const postRepository = new FakePostRepository()
    const post = buildPost({ title: 'Culto de domingo' })
    postRepository.seed(post)
    const emailSender = new FakeEmailSender()
    const contentAdminDirectory = new FakeContentAdminDirectory([
      'admin1@imwguiricema.com.br',
      'admin2@imwguiricema.com.br',
    ])
    const useCase = new CreateCommentUseCase(
      postRepository,
      new FakePostCommentRepository(),
      contentAdminDirectory,
      emailSender,
      ADMIN_URL,
    )

    await useCase.execute({
      postId: post.id,
      visitorId: null,
      authorName: 'Maria',
      content: 'Que bênção!',
    })

    expect(emailSender.sent).toHaveLength(2)
    expect(emailSender.sent.map((email) => email.to).sort()).toEqual([
      'admin1@imwguiricema.com.br',
      'admin2@imwguiricema.com.br',
    ])
    expect(emailSender.sent[0]?.subject).toContain('Culto de domingo')
    expect(emailSender.sent[0]?.html).toContain('Maria')
  })

  it('nunca dispara e-mail quando não há content_admin ativo cadastrado', async () => {
    const postRepository = new FakePostRepository()
    const post = buildPost()
    postRepository.seed(post)
    const emailSender = new FakeEmailSender()
    const useCase = new CreateCommentUseCase(
      postRepository,
      new FakePostCommentRepository(),
      new FakeContentAdminDirectory([]),
      emailSender,
      ADMIN_URL,
    )

    await useCase.execute({
      postId: post.id,
      visitorId: null,
      authorName: 'Maria',
      content: 'Que bênção!',
    })

    expect(emailSender.sent).toHaveLength(0)
  })

  it('falha de envio pra um destinatário nunca impede o envio pros demais nem quebra a criação do comentário', async () => {
    const postRepository = new FakePostRepository()
    const post = buildPost()
    postRepository.seed(post)
    const emailSender = new FakeEmailSender()
    emailSender.setFailFor(['falha@imwguiricema.com.br'])
    const contentAdminDirectory = new FakeContentAdminDirectory([
      'falha@imwguiricema.com.br',
      'ok@imwguiricema.com.br',
    ])
    const useCase = new CreateCommentUseCase(
      postRepository,
      new FakePostCommentRepository(),
      contentAdminDirectory,
      emailSender,
      ADMIN_URL,
    )

    const comment = await useCase.execute({
      postId: post.id,
      visitorId: null,
      authorName: 'Maria',
      content: 'Que bênção!',
    })

    expect(comment.status).toBe('pending')
    expect(emailSender.sent.map((email) => email.to)).toEqual([
      'ok@imwguiricema.com.br',
    ])
  })
})
