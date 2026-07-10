import type { ScheduleMonthYearQuery } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { ExportScheduleAssignmentsUseCase } from '../../application/use-cases/export-schedule-assignments.use-case'

const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export class ExportController {
  constructor(
    private readonly exportUseCase: ExportScheduleAssignmentsUseCase,
  ) {}

  export = async (
    request: FastifyRequest<{ Querystring: ScheduleMonthYearQuery }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const { buffer, fileName } = await this.exportUseCase.execute(request.query)
    reply
      .header('Content-Type', XLSX_CONTENT_TYPE)
      .header('Content-Disposition', `attachment; filename="${fileName}"`)
      .send(buffer)
  }
}
