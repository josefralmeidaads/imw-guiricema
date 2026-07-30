import type { CreateMinistryDto, UpdateMinistryDto } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { CreateMinistryUseCase } from '../../application/use-cases/create-ministry.use-case'
import type { DeleteMinistryUseCase } from '../../application/use-cases/delete-ministry.use-case'
import type { GetActiveMinistryBySlugUseCase } from '../../application/use-cases/get-active-ministry-by-slug.use-case'
import type { ListMinistriesUseCase } from '../../application/use-cases/list-ministries.use-case'
import type { UpdateMinistryUseCase } from '../../application/use-cases/update-ministry.use-case'
import type { UpdateMinistryInput } from '../../domain/repositories/ministry.repository'
import { ministryToHttp } from '../mappers/to-http'

export class MinistryController {
  constructor(
    private readonly listMinistriesUseCase: ListMinistriesUseCase,
    private readonly getActiveMinistryBySlugUseCase: GetActiveMinistryBySlugUseCase,
    private readonly createMinistryUseCase: CreateMinistryUseCase,
    private readonly updateMinistryUseCase: UpdateMinistryUseCase,
    private readonly deleteMinistryUseCase: DeleteMinistryUseCase,
  ) {}

  /** GET /ministries — só ativos, ordenados por `order`. */
  listPublic = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const ministries = await this.listMinistriesUseCase.execute({
      onlyActive: true,
    })
    reply.send(ministries.map(ministryToHttp))
  }

  /** GET /ministries/:slug — 404 tanto se não existir quanto se desativado. */
  getPublicBySlug = async (
    request: FastifyRequest<{ Params: { slug: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const ministry = await this.getActiveMinistryBySlugUseCase.execute({
      slug: request.params.slug,
    })
    reply.send(ministryToHttp(ministry))
  }

  /** GET /admin/ministries — vê todos, ativos e desativados. */
  listAdmin = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const ministries = await this.listMinistriesUseCase.execute({
      onlyActive: false,
    })
    reply.send(ministries.map(ministryToHttp))
  }

  create = async (
    request: FastifyRequest<{ Body: CreateMinistryDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const ministry = await this.createMinistryUseCase.execute(request.body)
    reply.status(201).send(ministryToHttp(ministry))
  }

  update = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateMinistryDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const ministry = await this.updateMinistryUseCase.execute({
      id: request.params.id,
      changes: request.body as UpdateMinistryInput,
    })
    reply.send(ministryToHttp(ministry))
  }

  delete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.deleteMinistryUseCase.execute({ id: request.params.id })
    reply.status(204).send()
  }
}
