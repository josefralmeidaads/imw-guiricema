import type {
  ScheduleAssignment,
  ScheduleFunction,
  ScheduleFunctionCapability,
} from '../../domain/entities/escalacoes.entities'
import { ScheduleMonthAlreadyGeneratedError } from '../../domain/errors/schedule-month-already-generated.error'
import type { ScheduleAssignmentRepository } from '../../domain/repositories/schedule-assignment.repository'
import type {
  ScheduleCapabilityEntry,
  SchedulePersonCapabilityRepository,
} from '../../domain/repositories/schedule-person-capability.repository'
import {
  gerarEscalaMensal,
  type LastAppearance,
} from '../../domain/rules/gerar-escala-mensal'
import type { UserDirectoryPort } from '../../domain/services/user-directory.port'

interface Input {
  month: number
  year: number
  requestedById: string
  /** Capacidades confirmadas pelo editor no passo prévio à geração — upsert
   *  antes de rodar o algoritmo (ver spec, "Capacidade por pessoa"). */
  capabilities: ScheduleCapabilityEntry[]
  extraSaturdayDates: Date[]
  /** true = limpa (soft delete) tudo que já existe pra esse mês antes de
   *  gerar, em vez de bloquear com 409 (ver spec, "Regenerar
   *  sobrescrevendo"). Ação explícita e opt-in, nunca automática. */
  overwrite: boolean
  /** Pareamento inicial opcional — ver
   *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial". */
  initialPairing?: Partial<Record<ScheduleFunction, string>> | undefined
  /** Quantas rodadas consecutivas repetem `initialPairing` — default 1. */
  initialPairingRoundCount?: number | undefined
}

const FUNCTIONS: readonly ScheduleFunction[] = [
  'media_projection',
  'media_stories',
]

function buildLastAppearanceMap(
  rows: { userId: string; roundFridayDate: Date; function: ScheduleFunction }[],
): Map<string, LastAppearance> {
  const map = new Map<string, LastAppearance>()
  for (const row of rows) {
    const existing = map.get(row.userId)
    if (
      !existing ||
      row.roundFridayDate.getTime() > existing.roundFridayDate.getTime()
    ) {
      map.set(row.userId, {
        roundFridayDate: row.roundFridayDate,
        function: row.function,
      })
    }
  }
  return map
}

/**
 * Único ponto de entrada pra geração automática de escala — ver
 * .claude/skills/escala-rodizio-mensal/SKILL.md. Gera as duas funções
 * (Projeção e Stories) numa única chamada, respeitando capacidade por
 * pessoa e as duas regras de anti-repetição (dentro/entre rodadas).
 */
export class GenerateMonthlyScheduleUseCase {
  constructor(
    private readonly repository: ScheduleAssignmentRepository,
    private readonly userDirectory: UserDirectoryPort,
    private readonly capabilityRepository: SchedulePersonCapabilityRepository,
  ) {}

  async execute({
    month,
    year,
    requestedById,
    capabilities,
    extraSaturdayDates,
    overwrite,
    initialPairing,
    initialPairingRoundCount,
  }: Input): Promise<ScheduleAssignment[]> {
    if (overwrite) {
      // Limpa por roundFridayDate, não serviceDate — remove inclusive a
      // linha de domingo que "vaza" pro mês seguinte (ver
      // .claude/skills/escala-rodizio-mensal/SKILL.md), que de outra forma
      // ficaria órfã (invisível na tabela do mês, mas ainda bloqueando
      // existsAnyForMonth).
      await this.repository.softDeleteAllForRoundMonth(month, year)
    } else {
      for (const scheduleFunction of FUNCTIONS) {
        const alreadyExists = await this.repository.existsAnyForMonth(
          month,
          year,
          scheduleFunction,
        )
        if (alreadyExists) {
          throw new ScheduleMonthAlreadyGeneratedError(
            month,
            year,
            scheduleFunction,
          )
        }
      }
    }

    if (capabilities.length > 0) {
      await this.capabilityRepository.upsertMany(capabilities)
    }

    const [activeUsers, savedCapabilities] = await Promise.all([
      this.userDirectory.listActiveUserMusic(),
      this.capabilityRepository.listAll(),
    ])
    const capabilityByUser = new Map<string, ScheduleFunctionCapability>(
      savedCapabilities.map((entry) => [entry.userId, entry.capability]),
    )

    const pool = activeUsers.map((user) => ({
      userId: user.id,
      capability: capabilityByUser.get(user.id) ?? ('both' as const),
    }))

    const firstDayOfMonth = new Date(Date.UTC(year, month - 1, 1))
    const priorRounds = await this.repository.listRoundsBefore(firstDayOfMonth)
    const lastAppearanceBefore = buildLastAppearanceMap(priorRounds)

    const assignments = gerarEscalaMensal({
      month,
      year,
      pool,
      lastAppearanceBefore,
      extraSaturdayDates,
      initialPairing,
      initialPairingRoundCount,
    })

    return this.repository.createMany(
      assignments.map((assignment) => ({
        serviceDate: assignment.serviceDate,
        roundFridayDate: assignment.roundFridayDate,
        function: assignment.function,
        userId: assignment.userId,
        source: 'generated',
        createdById: requestedById,
      })),
    )
  }
}
