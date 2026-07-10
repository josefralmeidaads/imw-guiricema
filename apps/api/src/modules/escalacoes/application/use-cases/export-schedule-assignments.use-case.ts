import type { ScheduleAssignmentRepository } from '../../domain/repositories/schedule-assignment.repository'
import { writeScheduleAssignmentsWorkbook } from '../../infrastructure/export/schedule-workbook-writer'

interface Input {
  month: number
  year: number
}

interface Output {
  buffer: Buffer
  fileName: string
}

/**
 * Diferente do financeiro: aqui é correto gerar o `.xlsx` do zero — não há
 * planilha física oficial da igreja pra este dado (ver
 * specs/escalacoes-midia-rodizio.md).
 */
export class ExportScheduleAssignmentsUseCase {
  constructor(private readonly repository: ScheduleAssignmentRepository) {}

  async execute({ month, year }: Input): Promise<Output> {
    const assignments = await this.repository.listByMonth(month, year)
    const buffer = await writeScheduleAssignmentsWorkbook(assignments)

    return {
      buffer,
      fileName: `escala-midia-${String(month).padStart(2, '0')}-${year}.xlsx`,
    }
  }
}
