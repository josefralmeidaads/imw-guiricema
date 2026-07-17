import type {
  LouvorScheduleAssignment,
  LouvorScheduleFunction,
} from '../../domain/entities/louvor.entities'
import { LouvorMonthAlreadyGeneratedError } from '../../domain/errors/louvor-month-already-generated.error'
import type {
  LouvorCapabilityEntry,
  LouvorPersonCapabilityRepository,
} from '../../domain/repositories/louvor-person-capability.repository'
import type { LouvorScheduleAssignmentRepository } from '../../domain/repositories/louvor-schedule-assignment.repository'
import {
  gerarEscalaLouvor,
  type LouvorDateExclusion,
  type LouvorGenerationWarning,
  type LouvorLastAppearance,
} from '../../domain/rules/gerar-escala-louvor'
import type { LouvorUserDirectoryPort } from '../../domain/services/louvor-user-directory.port'

interface Input {
  month: number
  year: number
  requestedById: string
  capabilities: LouvorCapabilityEntry[]
  extraSaturdayDates: Date[]
  overwrite: boolean
  dateExclusions?: LouvorDateExclusion[] | undefined
  ministrantePinFirstSunday?: string | undefined
}

interface Output {
  assignments: LouvorScheduleAssignment[]
  warnings: LouvorGenerationWarning[]
}

function buildLastAppearanceMap(
  rows: {
    userId: string
    serviceDate: Date
    function: LouvorScheduleFunction
  }[],
): Map<string, LouvorLastAppearance> {
  const map = new Map<string, LouvorLastAppearance>()
  for (const row of rows) {
    const existing = map.get(row.userId)
    if (
      !existing ||
      row.serviceDate.getTime() > existing.serviceDate.getTime()
    ) {
      map.set(row.userId, { serviceDate: row.serviceDate, slot: row.function })
    }
  }
  return map
}

/**
 * Unico ponto de entrada pra geracao automatica de Louvor -- ver
 * specs/escalacoes-louvor-rodizio.md. Datas independentes (nunca acopla
 * sexta+domingo como Midia): cada data de culto e escalada isoladamente,
 * por posicao (vocal/back vocal/instrumento/ministrante).
 */
export class GenerateMonthlyLouvorScheduleUseCase {
  constructor(
    private readonly repository: LouvorScheduleAssignmentRepository,
    private readonly userDirectory: LouvorUserDirectoryPort,
    private readonly capabilityRepository: LouvorPersonCapabilityRepository,
  ) {}

  async execute(input: Input): Promise<Output> {
    if (input.overwrite) {
      await this.repository.softDeleteAllForMonth(input.month, input.year)
    } else {
      const alreadyExists = await this.repository.existsAnyForMonth(
        input.month,
        input.year,
      )
      if (alreadyExists) {
        throw new LouvorMonthAlreadyGeneratedError(input.month, input.year)
      }
    }

    if (input.capabilities.length > 0) {
      await this.capabilityRepository.upsertMany(input.capabilities)
    }

    const [activeMembers, savedCapabilities] = await Promise.all([
      this.userDirectory.listActiveLouvorMembers(),
      this.capabilityRepository.listAll(),
    ])
    const capabilityByUser = new Map(
      savedCapabilities.map((entry) => [entry.userId, entry]),
    )

    const pool = activeMembers.map((member) => {
      const capability = capabilityByUser.get(member.id)
      return {
        userId: member.id,
        functions: capability?.functions ?? [],
        instruments: capability?.instruments ?? [],
        isMinistrante: capability?.isMinistrante ?? false,
      }
    })

    const firstDayOfMonth = new Date(Date.UTC(input.year, input.month - 1, 1))
    const priorAppearances =
      await this.repository.listAppearancesBefore(firstDayOfMonth)
    const lastAppearanceBefore = buildLastAppearanceMap(priorAppearances)

    const { assignments, warnings } = gerarEscalaLouvor({
      month: input.month,
      year: input.year,
      pool,
      lastAppearanceBefore,
      extraSaturdayDates: input.extraSaturdayDates,
      dateExclusions: input.dateExclusions,
      ministrantePinFirstSunday: input.ministrantePinFirstSunday,
    })

    const created = await this.repository.createMany(
      assignments.map((assignment) => ({
        serviceDate: assignment.serviceDate,
        function: assignment.slot,
        userId: assignment.userId,
        source: 'generated' as const,
        createdById: input.requestedById,
      })),
    )

    return { assignments: created, warnings }
  }
}
