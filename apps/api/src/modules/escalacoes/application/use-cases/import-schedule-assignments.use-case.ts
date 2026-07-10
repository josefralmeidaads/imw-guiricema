import type { ScheduleAssignment } from '../../domain/entities/escalacoes.entities'
import { ScheduleAssignmentConflictError } from '../../domain/errors/schedule-assignment-conflict.error'
import type { ScheduleAssignmentRepository } from '../../domain/repositories/schedule-assignment.repository'
import type { UserDirectoryPort } from '../../domain/services/user-directory.port'
import { parseScheduleAssignmentsWorkbook } from '../../infrastructure/parsers/excel-schedule-assignment.parser'

interface Input {
  buffer: Buffer
  createdById: string
}

export interface ImportError {
  row: number
  message: string
}

interface Output {
  created: ScheduleAssignment[]
  errors: ImportError[]
}

/**
 * Importação síncrona (arquivo pequeno, sem fila — diferente do financeiro,
 * ver specs/escalacoes-midia-rodizio.md, "Fora de escopo"). Nome resolvido
 * contra os `user_music` ativos (case-insensitive); linha com nome não
 * encontrado, função inválida ou conflito de data+função vira erro
 * ISOLADO daquela linha — nunca derruba o import inteiro (skill
 * excel-import-validation). `source: 'imported'`.
 */
export class ImportScheduleAssignmentsUseCase {
  constructor(
    private readonly repository: ScheduleAssignmentRepository,
    private readonly userDirectory: UserDirectoryPort,
  ) {}

  async execute({ buffer, createdById }: Input): Promise<Output> {
    const { rows, errors: parseErrors } =
      await parseScheduleAssignmentsWorkbook(buffer)
    const activeUsers = await this.userDirectory.listActiveUserMusic()
    const userIdByNameLower = new Map(
      activeUsers.map((user) => [user.name.trim().toLowerCase(), user.id]),
    )

    const created: ScheduleAssignment[] = []
    const errors: ImportError[] = [...parseErrors]

    for (const row of rows) {
      const userId = userIdByNameLower.get(row.userName.toLowerCase())
      if (!userId) {
        errors.push({
          row: row.row,
          message: `Pessoa "${row.userName}" não encontrada entre os usuários de Mídia ativos`,
        })
        continue
      }

      try {
        // eslint-disable-next-line no-await-in-loop -- import síncrono, linha a linha, precisa do erro de conflito isolado por linha
        const assignment = await this.repository.create({
          serviceDate: row.serviceDate,
          roundFridayDate: row.serviceDate,
          function: row.function,
          userId,
          source: 'imported',
          createdById,
        })
        created.push(assignment)
      } catch (error) {
        if (error instanceof ScheduleAssignmentConflictError) {
          errors.push({
            row: row.row,
            message: 'Já existe uma pessoa escalada para esta data e função',
          })
        } else {
          throw error
        }
      }
    }

    return { created, errors }
  }
}
