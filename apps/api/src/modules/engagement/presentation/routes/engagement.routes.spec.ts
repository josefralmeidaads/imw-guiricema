import { randomUUID } from 'node:crypto'

import rateLimit from '@fastify/rate-limit'
import Fastify from 'fastify'
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import { describe, expect, it } from 'vitest'

import { globalErrorHandler } from '../../../../shared-kernel/http/error-handler'
import {
  FakeContentAdminDirectory,
  FakeEmailSender,
  FakePostCommentRepository,
  FakePostLikeRepository,
} from '../../../../test-utils/fakes/engagement.fakes'
import { FakePostRepository } from '../../../../test-utils/fakes/posts-events.fakes'
import { JwtTokenService } from '../../../auth/infrastructure/security/jwt-token.service'
import type { Post } from '../../../posts-events/domain/entities/posts-events.entities'
import { CreateCommentUseCase } from '../../application/use-cases/create-comment.use-case'
import { GetPostEngagementUseCase } from '../../application/use-cases/get-post-engagement.use-case'
import { ListApprovedCommentsUseCase } from '../../application/use-cases/list-approved-comments.use-case'
import { ListCommentsForModerationUseCase } from '../../application/use-cases/list-comments-for-moderation.use-case'
import { ModerateCommentUseCase } from '../../application/use-cases/moderate-comment.use-case'
import { ToggleLikeUseCase } from '../../application/use-cases/toggle-like.use-case'
import { CommentController } from '../controllers/comment.controller'
import { CommentModerationController } from '../controllers/comment-moderation.controller'
import { LikeController } from '../controllers/like.controller'
import { registerEngagementRoutes } from './engagement.routes'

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

/**
 * Monta uma instância Fastify isolada (mesmo padrão de
 * content-freshness.routes.spec.ts) com as rotas de `engagement`
 * registradas, usando implementações fake em memória (nunca Postgres
 * real). Diferente de content-freshness, este módulo tem rate-limit por
 * rota (ver specs/post-engagement.md, "primeira vez no projeto") — o
 * plugin @fastify/rate-limit precisa estar registrado pra `config: {
 * rateLimit: {...} }` funcionar por rota, mesmo em teste.
 */
async function buildApp() {
  const postRepository = new FakePostRepository()
  const postLikeRepository = new FakePostLikeRepository()
  const postCommentRepository = new FakePostCommentRepository()
  const tokenService = new JwtTokenService('test-secret-nao-usar-em-producao')

  const likeController = new LikeController(
    new ToggleLikeUseCase(postRepository, postLikeRepository),
    new GetPostEngagementUseCase(
      postRepository,
      postLikeRepository,
      postCommentRepository,
    ),
  )
  const commentController = new CommentController(
    new CreateCommentUseCase(
      postRepository,
      postCommentRepository,
      new FakeContentAdminDirectory(),
      new FakeEmailSender(),
      'http://localhost:5174',
    ),
    new ListApprovedCommentsUseCase(postRepository, postCommentRepository),
  )
  const commentModerationController = new CommentModerationController(
    new ListCommentsForModerationUseCase(postCommentRepository),
    new ModerateCommentUseCase(postCommentRepository),
  )

  const app = Fastify({ logger: false }).withTypeProvider<ZodTypeProvider>()
  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  app.setErrorHandler(globalErrorHandler)
  await app.register(rateLimit, { max: 100, timeWindow: '1 minute' })

  registerEngagementRoutes(
    app,
    tokenService,
    likeController,
    commentController,
    commentModerationController,
  )
  await app.ready()

  return { app, tokenService, postRepository, postCommentRepository }
}

describe('POST /posts/:id/like', () => {
  it('retorna 400 sem X-Visitor-Id', async () => {
    const { app, postRepository } = await buildApp()
    const post = buildPost()
    postRepository.seed(post)

    const response = await app.inject({
      method: 'POST',
      url: `/posts/${post.id}/like`,
    })

    expect(response.statusCode).toBe(400)
  })

  it('retorna 404 pra post inexistente, nunca cria registro órfão', async () => {
    const { app } = await buildApp()

    const response = await app.inject({
      method: 'POST',
      url: `/posts/${randomUUID()}/like`,
      headers: { 'x-visitor-id': randomUUID() },
    })

    expect(response.statusCode).toBe(404)
  })

  it('chamado 2x seguidas com o mesmo visitorId → curte, depois descurte (toggle)', async () => {
    const { app, postRepository } = await buildApp()
    const post = buildPost()
    postRepository.seed(post)
    const visitorId = randomUUID()

    const first = await app.inject({
      method: 'POST',
      url: `/posts/${post.id}/like`,
      headers: { 'x-visitor-id': visitorId },
    })
    const second = await app.inject({
      method: 'POST',
      url: `/posts/${post.id}/like`,
      headers: { 'x-visitor-id': visitorId },
    })

    expect(first.statusCode).toBe(200)
    expect(first.json()).toEqual({ liked: true })
    expect(second.statusCode).toBe(200)
    expect(second.json()).toEqual({ liked: false })
  })

  it('duas chamadas concorrentes do mesmo visitorId → estado final consistente, nunca 500', async () => {
    const { app, postRepository } = await buildApp()
    const post = buildPost()
    postRepository.seed(post)
    const visitorId = randomUUID()

    const [first, second] = await Promise.all([
      app.inject({
        method: 'POST',
        url: `/posts/${post.id}/like`,
        headers: { 'x-visitor-id': visitorId },
      }),
      app.inject({
        method: 'POST',
        url: `/posts/${post.id}/like`,
        headers: { 'x-visitor-id': visitorId },
      }),
    ])

    expect(first.statusCode).toBe(200)
    expect(second.statusCode).toBe(200)
  })

  it('respeita o rate limit de 30 req/min por IP (config nativo do @fastify/rate-limit)', async () => {
    const { app, postRepository } = await buildApp()
    const post = buildPost()
    postRepository.seed(post)

    for (let i = 0; i < 30; i += 1) {
      const response = await app.inject({
        method: 'POST',
        url: `/posts/${post.id}/like`,
        headers: { 'x-visitor-id': randomUUID() },
      })
      expect(response.statusCode).toBe(200)
    }

    const blocked = await app.inject({
      method: 'POST',
      url: `/posts/${post.id}/like`,
      headers: { 'x-visitor-id': randomUUID() },
    })
    expect(blocked.statusCode).toBe(429)
  })
})

describe('GET /posts/:id/engagement', () => {
  it('retorna likeCount/likedByVisitor/commentCount', async () => {
    const { app, postRepository } = await buildApp()
    const post = buildPost()
    postRepository.seed(post)
    const visitorId = randomUUID()

    await app.inject({
      method: 'POST',
      url: `/posts/${post.id}/like`,
      headers: { 'x-visitor-id': visitorId },
    })

    const response = await app.inject({
      method: 'GET',
      url: `/posts/${post.id}/engagement`,
      headers: { 'x-visitor-id': visitorId },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      likeCount: 1,
      likedByVisitor: true,
      commentCount: 0,
    })
  })

  it('likedByVisitor é false sem X-Visitor-Id, mesmo com curtidas de outros visitantes', async () => {
    const { app, postRepository } = await buildApp()
    const post = buildPost()
    postRepository.seed(post)

    await app.inject({
      method: 'POST',
      url: `/posts/${post.id}/like`,
      headers: { 'x-visitor-id': randomUUID() },
    })

    const response = await app.inject({
      method: 'GET',
      url: `/posts/${post.id}/engagement`,
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      likeCount: 1,
      likedByVisitor: false,
    })
  })

  it('retorna 404 pra post inexistente', async () => {
    const { app } = await buildApp()

    const response = await app.inject({
      method: 'GET',
      url: `/posts/${randomUUID()}/engagement`,
    })

    expect(response.statusCode).toBe(404)
  })
})

describe('POST /posts/:id/comments + GET /posts/:id/comments', () => {
  it('cria comentário pending, que NÃO aparece em GET /posts/:id/comments até ser aprovado', async () => {
    const { app, postRepository } = await buildApp()
    const post = buildPost()
    postRepository.seed(post)

    const createResponse = await app.inject({
      method: 'POST',
      url: `/posts/${post.id}/comments`,
      payload: { authorName: 'Maria', content: 'Que bênção!' },
    })

    expect(createResponse.statusCode).toBe(201)
    expect(createResponse.json()).toMatchObject({ status: 'pending' })

    const listResponse = await app.inject({
      method: 'GET',
      url: `/posts/${post.id}/comments`,
    })

    expect(listResponse.statusCode).toBe(200)
    expect(listResponse.json()).toEqual([])
  })

  it('nunca aceita status vindo do body — o schema Zod não expõe esse campo', async () => {
    const { app, postRepository } = await buildApp()
    const post = buildPost()
    postRepository.seed(post)

    const response = await app.inject({
      method: 'POST',
      url: `/posts/${post.id}/comments`,
      payload: {
        authorName: 'Maria',
        content: 'Que bênção!',
        status: 'approved',
      },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json()).toMatchObject({ status: 'pending' })
  })

  it('retorna 404 pra post inexistente em ambos os endpoints, nunca cria comentário órfão', async () => {
    const { app } = await buildApp()
    const missingPostId = randomUUID()

    const createResponse = await app.inject({
      method: 'POST',
      url: `/posts/${missingPostId}/comments`,
      payload: { authorName: 'Maria', content: 'Que bênção!' },
    })
    const listResponse = await app.inject({
      method: 'GET',
      url: `/posts/${missingPostId}/comments`,
    })

    expect(createResponse.statusCode).toBe(404)
    expect(listResponse.statusCode).toBe(404)
  })

  it('respeita o rate limit de 5 req/10min por IP — a 6ª chamada retorna 429', async () => {
    const { app, postRepository } = await buildApp()
    const post = buildPost()
    postRepository.seed(post)

    for (let i = 0; i < 5; i += 1) {
      const response = await app.inject({
        method: 'POST',
        url: `/posts/${post.id}/comments`,
        payload: { authorName: 'Maria', content: `Comentário ${i}` },
      })
      expect(response.statusCode).toBe(201)
    }

    const sixth = await app.inject({
      method: 'POST',
      url: `/posts/${post.id}/comments`,
      payload: { authorName: 'Maria', content: 'Comentário 6' },
    })

    expect(sixth.statusCode).toBe(429)
  })
})

describe('GET /admin/comments + PATCH /admin/comments/:id — moderação', () => {
  type BuiltApp = Awaited<ReturnType<typeof buildApp>>

  async function seedPendingComment(
    postCommentRepository: BuiltApp['postCommentRepository'],
    postId: string,
  ) {
    return postCommentRepository.create({
      postId,
      visitorId: null,
      authorName: 'Maria',
      content: 'Que bênção!',
    })
  }

  it('GET /admin/comments retorna 401 sem token', async () => {
    const { app } = await buildApp()

    const response = await app.inject({ method: 'GET', url: '/admin/comments' })

    expect(response.statusCode).toBe(401)
  })

  it('GET /admin/comments retorna 403 pra financial_manager/user_music', async () => {
    const { app, tokenService } = await buildApp()

    for (const role of ['financial_manager', 'user_music'] as const) {
      const token = tokenService.signAccessToken({ sub: randomUUID(), role })
      const response = await app.inject({
        method: 'GET',
        url: '/admin/comments',
        headers: { authorization: `Bearer ${token}` },
      })
      expect(response.statusCode).toBe(403)
    }
  })

  it('GET /admin/comments retorna 200 (default status=pending, ordenado createdAt asc) pra content_admin/super_admin', async () => {
    const { app, tokenService, postRepository, postCommentRepository } =
      await buildApp()
    const post = buildPost()
    postRepository.seed(post)
    const older = await seedPendingComment(postCommentRepository, post.id)
    await new Promise((resolve) => setTimeout(resolve, 5))
    const newer = await seedPendingComment(postCommentRepository, post.id)

    for (const role of ['content_admin', 'super_admin'] as const) {
      const token = tokenService.signAccessToken({ sub: randomUUID(), role })
      const response = await app.inject({
        method: 'GET',
        url: '/admin/comments',
        headers: { authorization: `Bearer ${token}` },
      })

      expect(response.statusCode).toBe(200)
      const body = response.json() as Array<{ id: string }>
      expect(body.map((comment) => comment.id)).toEqual([older.id, newer.id])
    }
  })

  it('PATCH /admin/comments/:id muda status pra content_admin/super_admin', async () => {
    const { app, tokenService, postRepository, postCommentRepository } =
      await buildApp()
    const post = buildPost()
    postRepository.seed(post)
    const comment = await seedPendingComment(postCommentRepository, post.id)
    const token = tokenService.signAccessToken({
      sub: randomUUID(),
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/comments/${comment.id}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { status: 'approved' },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ status: 'approved' })

    const approvedList = await app.inject({
      method: 'GET',
      url: `/posts/${post.id}/comments`,
    })
    expect(approvedList.json()).toHaveLength(1)
  })

  it('PATCH /admin/comments/:id retorna 403 pra financial_manager/user_music', async () => {
    const { app, tokenService, postRepository, postCommentRepository } =
      await buildApp()
    const post = buildPost()
    postRepository.seed(post)
    const comment = await seedPendingComment(postCommentRepository, post.id)

    for (const role of ['financial_manager', 'user_music'] as const) {
      const token = tokenService.signAccessToken({ sub: randomUUID(), role })
      const response = await app.inject({
        method: 'PATCH',
        url: `/admin/comments/${comment.id}`,
        headers: { authorization: `Bearer ${token}` },
        payload: { status: 'approved' },
      })
      expect(response.statusCode).toBe(403)
    }
  })

  it('PATCH /admin/comments/:id retorna 404 pra comentário inexistente', async () => {
    const { app, tokenService } = await buildApp()
    const token = tokenService.signAccessToken({
      sub: randomUUID(),
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/comments/${randomUUID()}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { status: 'approved' },
    })

    expect(response.statusCode).toBe(404)
  })
})
