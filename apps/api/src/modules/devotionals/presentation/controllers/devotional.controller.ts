import type { CreateDevotionalDto, UpdateDevotionalDto } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { CreateDevotionalUseCase } from '../../application/use-cases/create-devotional.use-case'
import type { DeleteDevotionalUseCase } from '../../application/use-cases/delete-devotional.use-case'
import type { GetRandomDevotionalUseCase } from '../../application/use-cases/get-random-devotional.use-case'
import type { ListDevotionalsUseCase } from '../../application/use-cases/list-devotionals.use-case'
import type { UpdateDevotionalUseCase } from '../../application/use-cases/update-devotional.use-case'
import type { UpdateDevotionalInput } from '../../domain/repositories/devotional.repository'
import { devotionalToHttp } from '../mappers/to-http'

export class DevotionalController {
  constructor(
    private readonly listDevotionalsUseCase: ListDevotionalsUseCase,
    private readonly getRandomDevotionalUseCase: GetRandomDevotionalUseCase,
    private readonly createDevotionalUseCase: CreateDevotionalUseCase,
    private readonly updateDevotionalUseCase: UpdateDevotionalUseCase,
    private readonly deleteDevotionalUseCase: DeleteDevotionalUseCase,
  ) {}

  /** GET /devotionals/random — um devocional ativo aleatório. */
  getRandom = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const devotional = await this.getRandomDevotionalUseCase.execute()
    reply.send(devotionalToHttp(devotional))
  }

  /** GET /admin/devotionals — vê todos, ativos e desativados. */
  listAdmin = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const devotionals = await this.listDevotionalsUseCase.execute({
      onlyActive: false,
    })
    reply.send(devotionals.map(devotionalToHttp))
  }

  create = async (
    request: FastifyRequest<{ Body: CreateDevotionalDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const devotional = await this.createDevotionalUseCase.execute(request.body)
    reply.status(201).send(devotionalToHttp(devotional))
  }

  update = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateDevotionalDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const devotional = await this.updateDevotionalUseCase.execute({
      id: request.params.id,
      changes: request.body as UpdateDevotionalInput,
    })
    reply.send(devotionalToHttp(devotional))
  }

  delete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.deleteDevotionalUseCase.execute({ id: request.params.id })
    reply.status(204).send()
  }
}
