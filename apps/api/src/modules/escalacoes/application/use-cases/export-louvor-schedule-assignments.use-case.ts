import type { LouvorScheduleAssignmentRepository } from '../../domain/repositories/louvor-schedule-assignment.repository'
import { writeLouvorScheduleAssignmentsWorkbook } from '../../infrastructure/export/louvor-schedule-workbook-writer'

interface Input {
  month: number
  year: number
}

interface Output {
  buffer: Buffer
  fileName: string
}

export class ExportLouvorScheduleAssignmentsUseCase {
  constructor(
    private readonly repository: LouvorScheduleAssignmentRepository,
  ) {}

  async execute({ month, year }: Input): Promise<Output> {
    const assignments = await this.repository.listByMonth(month, year)
    const buffer = await writeLouvorScheduleAssignmentsWorkbook(assignments)

    return {
      buffer,
      fileName: `escala-louvor-${String(month).padStart(2, '0')}-${year}.xlsx`,
    }
  }
}
