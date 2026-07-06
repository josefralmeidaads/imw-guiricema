import type { FastifyReply, FastifyRequest } from 'fastify'

import type { ExportMonthlyReportUseCase } from '../../application/use-cases/export-monthly-report.use-case'
import type { ExportWorshipServiceUseCase } from '../../application/use-cases/export-worship-service.use-case'

const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export class ExportController {
  constructor(
    private readonly exportWorshipServiceUseCase: ExportWorshipServiceUseCase,
    private readonly exportMonthlyReportUseCase: ExportMonthlyReportUseCase,
  ) {}

  exportWorshipService = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const { buffer, fileName } = await this.exportWorshipServiceUseCase.execute(
      { id: request.params.id },
    )
    reply
      .header('Content-Type', XLSX_CONTENT_TYPE)
      .header('Content-Disposition', `attachment; filename="${fileName}"`)
      .send(buffer)
  }

  exportMonthlyReport = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const { buffer, fileName } = await this.exportMonthlyReportUseCase.execute({
      id: request.params.id,
    })
    reply
      .header('Content-Type', XLSX_CONTENT_TYPE)
      .header('Content-Disposition', `attachment; filename="${fileName}"`)
      .send(buffer)
  }
}
