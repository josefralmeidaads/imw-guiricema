import type { LouvorScheduleAssignment } from '../../domain/entities/louvor.entities'
import { LouvorAssignmentConflictError } from '../../domain/errors/louvor-assignment-conflict.error'
import type { LouvorScheduleAssignmentRepository } from '../../domain/repositories/louvor-schedule-assignment.repository'
import type { LouvorUserDirectoryPort } from '../../domain/services/louvor-user-directory.port'
import { parseLouvorScheduleAssignmentsWorkbook } from '../../infrastructure/parsers/excel-louvor-schedule-assignment.parser'

interface Input {
  buffer: Buffer
  createdById: string
}

export interface LouvorImportError {
  row: number
  message: string
}

interface Output {
  created: LouvorScheduleAssignment[]
  errors: LouvorImportError[]
}

/**
 * Importacao sincrona (mesmo padrao de Midia, sem fila -- ver
 * ImportScheduleAssignmentsUseCase). Nome resolvido contra os membros de
 * Louvor ativos; linha com erro isolado nunca derruba o import inteiro.
 */
export class ImportLouvorScheduleAssignmentsUseCase {
  constructor(
    private readonly repository: LouvorScheduleAssignmentRepository,
    private readonly userDirectory: LouvorUserDirectoryPort,
  ) {}

  async execute({ buffer, createdById }: Input): Promise<Output> {
    const { rows, errors: parseErrors } =
      await parseLouvorScheduleAssignmentsWorkbook(buffer)
    const activeMembers = await this.userDirectory.listActiveLouvorMembers()
    const userIdByNameLower = new Map(
      activeMembers.map((member) => [
        member.name.trim().toLowerCase(),
        member.id,
      ]),
    )

    const created: LouvorScheduleAssignment[] = []
    const errors: LouvorImportError[] = [...parseErrors]

    for (const row of rows) {
      const userId = userIdByNameLower.get(row.userName.toLowerCase())
      if (!userId) {
        errors.push({
          row: row.row,
          message: `Pessoa "${row.userName}" nao encontrada entre os membros de Louvor ativos`,
        })
        continue
      }

      try {
        // eslint-disable-next-line no-await-in-loop -- import sincrono, linha a linha, precisa do erro de conflito isolado por linha
        const assignment = await this.repository.create({
          serviceDate: row.serviceDate,
          function: row.function,
          userId,
          source: 'imported',
          createdById,
        })
        created.push(assignment)
      } catch (error) {
        if (error instanceof LouvorAssignmentConflictError) {
          errors.push({
            row: row.row,
            message:
              'Ja existe uma pessoa escalada para esta data e funcao/instrumento',
          })
        } else {
          throw error
        }
      }
    }

    return { created, errors }
  }
}
