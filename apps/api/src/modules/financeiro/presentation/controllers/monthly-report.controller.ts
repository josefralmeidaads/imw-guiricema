import type {
  CreateMonthlyReportDto,
  MonthYearQuery,
  UpdateMonthlyReportDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { CreateMonthlyReportUseCase } from '../../application/use-cases/create-monthly-report.use-case'
import type { DeleteMonthlyReportUseCase } from '../../application/use-cases/delete-monthly-report.use-case'
import type { GetMonthlyReportUseCase } from '../../application/use-cases/get-monthly-report.use-case'
import type { UpdateMonthlyReportUseCase } from '../../application/use-cases/update-monthly-report.use-case'
import type { CreateMonthlyReportInput } from '../../domain/repositories/financeiro.repository'
import { monthlyReportToHttp } from '../mappers/to-http'

export class MonthlyReportController {
  constructor(
    private readonly createUseCase: CreateMonthlyReportUseCase,
    private readonly deleteUseCase: DeleteMonthlyReportUseCase,
    private readonly getUseCase: GetMonthlyReportUseCase,
    private readonly updateUseCase: UpdateMonthlyReportUseCase,
  ) {}

  update = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateMonthlyReportDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const report = await this.updateUseCase.execute({
      id: request.params.id,
      // Mesmo ajuste de tipagem de UpdateWorshipServiceUseCase — .partial()
      // do Zod e Partial<T> são estruturalmente equivalentes aqui.
      changes: request.body as Partial<
        Omit<
          CreateMonthlyReportInput,
          'generatedFrom' | 'budgetQuoteRate' | 'budgetQuoteAmount'
        >
      >,
      userId: request.user!.id,
    })
    reply.send(monthlyReportToHttp(report))
  }

  // `null` quando o relatório do período ainda não foi gerado — não é erro
  // (ver specs/dashboard-financeiro-filtros.md, cálculo "ao vivo" a partir
  // dos WorshipService enquanto não houver relatório fechado).
  getByMonth = async (
    request: FastifyRequest<{ Querystring: MonthYearQuery }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const report = await this.getUseCase.execute(request.query)
    reply.send(report ? monthlyReportToHttp(report) : null)
  }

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
