import type {
  CreateWorshipServiceDto,
  MonthYearQuery,
  UpdateWorshipServiceDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { CreateWorshipServiceUseCase } from '../../application/use-cases/create-worship-service.use-case'
import type { DeleteWorshipServiceUseCase } from '../../application/use-cases/delete-worship-service.use-case'
import type { ListWorshipServicesUseCase } from '../../application/use-cases/list-worship-services.use-case'
import type { UpdateWorshipServiceUseCase } from '../../application/use-cases/update-worship-service.use-case'
import type { CreateWorshipServiceInput } from '../../domain/repositories/financeiro.repository'
import { worshipServiceToHttp } from '../mappers/to-http'

export class WorshipServiceController {
  constructor(
    private readonly createUseCase: CreateWorshipServiceUseCase,
    private readonly updateUseCase: UpdateWorshipServiceUseCase,
    private readonly deleteUseCase: DeleteWorshipServiceUseCase,
    private readonly listUseCase: ListWorshipServicesUseCase,
  ) {}

  list = async (
    request: FastifyRequest<{ Querystring: MonthYearQuery }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const services = await this.listUseCase.execute(request.query)
    reply.send(services.map(worshipServiceToHttp))
  }

  create = async (
    request: FastifyRequest<{ Body: CreateWorshipServiceDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const service = await this.createUseCase.execute({
      ...request.body,
      importJobId: null,
      createdById: request.user!.id,
    })
    reply.status(201).send(worshipServiceToHttp(service))
  }

  update = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateWorshipServiceDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const result = await this.updateUseCase.execute({
      id: request.params.id,
      // zod .partial() tipa campos ausentes como `T | undefined` explícito;
      // Partial<CreateWorshipServiceInput> os tipa como opcionais simples —
      // estruturalmente equivalentes, exactOptionalPropertyTypes só não vê assim.
      changes: request.body as Partial<CreateWorshipServiceInput>,
      userId: request.user!.id,
    })
    reply.send({
      service: worshipServiceToHttp(result.service),
      affectedMonthlyReportId: result.affectedMonthlyReportId,
    })
  }

  delete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.deleteUseCase.execute({
      id: request.params.id,
      userId: request.user!.id,
    })
    reply.status(204).send()
  }
}
