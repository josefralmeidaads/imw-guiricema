import type { FastifyReply, FastifyRequest } from 'fastify'
import type { CreateMonthlyReportDto } from '@imw/shared'
import type { CreateMonthlyReportManualUseCase } from '../../application/use-cases/create-monthly-report-manual.use-case'
import type { DeleteMonthlyReportUseCase } from '../../application/use-cases/delete-monthly-report.use-case'
import { monthlyReportToHttp } from '../mappers/to-http'

export class MonthlyReportController {
  constructor(
    private readonly createManualUseCase: CreateMonthlyReportManualUseCase,
    private readonly deleteUseCase: DeleteMonthlyReportUseCase,
  ) {}

  createManual = async (
    request: FastifyRequest<{ Body: CreateMonthlyReportDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const report = await this.createManualUseCase.execute({
      ...request.body,
      userId: request.user!.id,
    })
    reply.status(201).send(monthlyReportToHttp(report))
  }

  delete = async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply): Promise<void> => {
    await this.deleteUseCase.execute({ id: request.params.id, userId: request.user!.id })
    reply.status(204).send()
  }
}
