import type { LouvorScheduleMonthYearQuery } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { ExportLouvorScheduleAssignmentsUseCase } from '../../application/use-cases/export-louvor-schedule-assignments.use-case'

const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export class LouvorExportController {
  constructor(
    private readonly exportUseCase: ExportLouvorScheduleAssignmentsUseCase,
  ) {}

  export = async (
    request: FastifyRequest<{ Querystring: LouvorScheduleMonthYearQuery }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const { buffer, fileName } = await this.exportUseCase.execute(request.query)
    reply
      .header('Content-Type', XLSX_CONTENT_TYPE)
      .header('Content-Disposition', `attachment; filename="${fileName}"`)
      .send(buffer)
  }
}
