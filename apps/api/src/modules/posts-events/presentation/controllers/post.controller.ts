import type {
  CreatePostDto,
  PostStatus,
  PostType,
  PublishPostDto,
  UpdatePostDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { CreatePostUseCase } from '../../application/use-cases/create-post.use-case'
import type { DeletePostUseCase } from '../../application/use-cases/delete-post.use-case'
import type { GetPublishedPostUseCase } from '../../application/use-cases/get-published-post.use-case'
import type { ListPostsUseCase } from '../../application/use-cases/list-posts.use-case'
import type { PublishPostUseCase } from '../../application/use-cases/publish-post.use-case'
import type { UpdatePostUseCase } from '../../application/use-cases/update-post.use-case'
import type { UpdatePostInput } from '../../domain/repositories/posts-events.repository'
import { postToHttp } from '../mappers/to-http'

export class PostController {
  constructor(
    private readonly listPostsUseCase: ListPostsUseCase,
    private readonly getPublishedPostUseCase: GetPublishedPostUseCase,
    private readonly createPostUseCase: CreatePostUseCase,
    private readonly updatePostUseCase: UpdatePostUseCase,
    private readonly publishPostUseCase: PublishPostUseCase,
    private readonly deletePostUseCase: DeletePostUseCase,
  ) {}

  /** GET /posts — nunca aceita `status` do cliente, sempre força 'published'
   *  (ver specs/posts-eventos-crud.md). `date=today` alimenta o card
   *  "Agenda hoje" do mini-widget (ver specs/site-v2-content-expansion.md,
   *  Fase 5c). */
  listPublic = async (
    request: FastifyRequest<{
      Querystring: { type?: PostType; date?: 'today' }
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const posts = await this.listPostsUseCase.execute({
      type: request.query.type,
      status: 'published',
      eventDate: request.query.date,
    })
    reply.send(posts.map(postToHttp))
  }

  /** GET /posts/:id — 404 (não 403) tanto se não existir quanto se não estiver published. */
  getPublic = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const post = await this.getPublishedPostUseCase.execute({
      id: request.params.id,
    })
    reply.send(postToHttp(post))
  }

  /** GET /admin/posts — vê todos os status, filtro opcional por type/status. */
  listAdmin = async (
    request: FastifyRequest<{
      Querystring: { type?: PostType; status?: PostStatus }
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const posts = await this.listPostsUseCase.execute({
      type: request.query.type,
      status: request.query.status,
    })
    reply.send(posts.map(postToHttp))
  }

  create = async (
    request: FastifyRequest<{ Body: CreatePostDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const post = await this.createPostUseCase.execute({
      ...request.body,
      authorId: request.user!.id,
    })
    reply.status(201).send(postToHttp(post))
  }

  update = async (
    request: FastifyRequest<{ Params: { id: string }; Body: UpdatePostDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const post = await this.updatePostUseCase.execute({
      id: request.params.id,
      // zod .partial() tipa campos ausentes como `T | undefined` explícito;
      // UpdatePostInput os tipa como opcionais simples — estruturalmente
      // equivalentes, exactOptionalPropertyTypes só não vê assim (mesmo
      // padrão de worship-service.controller.ts em financeiro).
      changes: request.body as UpdatePostInput,
    })
    reply.send(postToHttp(post))
  }

  publish = async (
    request: FastifyRequest<{ Params: { id: string }; Body: PublishPostDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const post = await this.publishPostUseCase.execute({
      id: request.params.id,
      status: request.body.status,
    })
    reply.send(postToHttp(post))
  }

  delete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.deletePostUseCase.execute({ id: request.params.id })
    reply.status(204).send()
  }
}
