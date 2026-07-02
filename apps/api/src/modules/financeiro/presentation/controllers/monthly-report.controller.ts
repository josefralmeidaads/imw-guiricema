import type { FastifyReply, FastifyRequest } from 'fastify'
import type { CreateMonthlyReportDto } from '@imw/shared'
import type { CreateMonthlyReportUseCase } from '../../application/use-cases/create-monthly-report.use-case'
import type { DeleteMonthlyReportUseCase } from '../../application/use-cases/delete-monthly-report.use-case'
import { monthlyReportToHttp } from '../mappers/to-http'

export class MonthlyReportController {
  constructor(
    private readonly createUseCase: CreateMonthlyReportUseCase,
    private readonly deleteUseCase: DeleteMonthlyReportUseCase,
  ) {}

  // Endpoint do formulário manual — importJobId sempre nulo aqui. O mesmo
  // CreateMonthlyReportUseCase é reusado pelo worker de importação de
  // planilha com importJobId preenchido (ver infrastructure/queue/import-worker.ts).
  createManual = async (
    request: FastifyRequest<{ Body: CreateMonthlyReportDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const report = await this.createUseCase.execute({
      ...request.body,
      importJobId: null,
      userId: request.user!.id,
    })
    reply.status(201).send(monthlyReportToHttp(report))
  }

  delete = async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply): Promise<void> => {
    await this.deleteUseCase.execute({ id: request.params.id, userId: request.user!.id })
    reply.status(204).send()
  }
}
