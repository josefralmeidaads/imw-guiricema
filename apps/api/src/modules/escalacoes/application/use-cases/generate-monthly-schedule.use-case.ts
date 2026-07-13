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
  type FixedPairing,
  gerarEscalaMensal,
  type LastAppearance,
  type PairingExclusion,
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
  /** Pareamento inicial opcional — uma ou mais duplas fixas, cada uma com
   *  sua própria contagem de rodadas — ver
   *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial —
   *  múltiplas duplas". */
  pairings?: FixedPairing[] | undefined
  /** Exclusões de pareamento opcionais — ver
   *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Exclusões de
   *  pareamento". Repassado direto pra `gerarEscalaMensal`, sem lógica
   *  extra aqui (mesmo padrão de `pairings`/`fromToday`). */
  pairingExclusions?: PairingExclusion[] | undefined
  /** true = calcula o mês inteiro em memória (preserva a matemática de
   *  anti-repetição) mas persiste só as linhas com `serviceDate >= hoje`
   *  (UTC, início do dia) — nunca afeta a detecção de conflito
   *  (`existsAnyForMonth`/`overwrite`), que continua olhando pro mês
   *  inteiro. Ver spec, "Gerar a partir de hoje". */
  fromToday?: boolean | undefined
}

const FUNCTIONS: readonly ScheduleFunction[] = [
  'media_projection',
  'media_stories',
]

/** Início do dia corrente em UTC — mesma convenção de datas do resto do
 *  arquivo/domínio (ver gerar-escala-mensal.ts). Usado só pra filtrar o que
 *  é persistido quando `fromToday: true`; nunca afeta o cálculo do rodízio
 *  em si (ver spec, "Gerar a partir de hoje"). */
function startOfTodayUtc(): Date {
  const now = new Date()
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  )
}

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
    pairings,
    pairingExclusions,
    fromToday,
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
      pairings,
      pairingExclusions,
      // Mesmo cutoff usado abaixo pra filtrar o que é persistido — sem isso,
      // uma dupla fixa podia ser alocada inteiramente numa rodada que
      // `fromToday` descarta na hora de persistir, sumindo da escala
      // visível mesmo o algoritmo tendo "reservado" o índice certo (bug
      // real, ver specs/escalacoes-midia-rodizio.md, "Validação v9").
      pairingsNotBefore: fromToday ? startOfTodayUtc() : undefined,
    })

    // O algoritmo sempre calcula o mês inteiro em memória (preserva a
    // matemática de anti-repetição, que depende do histórico completo) —
    // `fromToday` só filtra o que é PERSISTIDO, nunca o que é gerado. Nunca
    // afeta existsAnyForMonth/overwrite acima, que continuam vendo o mês
    // inteiro pra detectar conflito (ver spec, "Gerar a partir de hoje").
    const assignmentsToPersist = fromToday
      ? assignments.filter(
          (assignment) =>
            assignment.serviceDate.getTime() >= startOfTodayUtc().getTime(),
        )
      : assignments

    return this.repository.createMany(
      assignmentsToPersist.map((assignment) => ({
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
