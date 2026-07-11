import type {
  ScheduleFunction,
  ScheduleFunctionCapability,
} from '../entities/escalacoes.entities'
import { EmptyRotationPoolError } from '../errors/empty-rotation-pool.error'
import { InvalidInitialPairingError } from '../errors/invalid-initial-pairing.error'
import { createSeededRandom, hashSeed } from '../services/seeded-random'

export interface EscalaPersonInput {
  userId: string
  capability: ScheduleFunctionCapability
}

export interface LastAppearance {
  roundFridayDate: Date
  function: ScheduleFunction
}

export interface GerarEscalaMensalInput {
  month: number // 1-12
  year: number
  pool: readonly EscalaPersonInput[]
  /** Última rodada (e função) em que cada pessoa apareceu, em qualquer
   *  função, antes do início do mês — quem nunca apareceu não entra no
   *  mapa. Calculado pelo use case a partir do histórico persistido; esta
   *  função nunca lê banco. */
  lastAppearanceBefore: ReadonlyMap<string, LastAppearance>
  /** Datas de sábado excepcionais — ver
   *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Sábado excepcional". */
  extraSaturdayDates?: readonly Date[]
  /** Pareamento inicial opcional — quem faz cada função nas primeiras
   *  `initialPairingRoundCount` rodadas do mês gerado. Da rodada seguinte em
   *  diante o rodízio automático decide normalmente a partir do resultado
   *  real das rodadas pareadas, sem nenhum caso especial adicional — ver
   *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial". */
  initialPairing?: Partial<Record<ScheduleFunction, string>> | undefined
  /** Quantas rodadas do mês usam `initialPairing` — default 1 (só a 1ª
   *  rodada). As rodadas escolhidas ficam ESPALHADAS uniformemente ao
   *  longo do mês (não é um bloco consecutivo a partir da 1ª) — ver
   *  `calcularRodadasPareadas()` e
   *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial".
   *  Sem efeito se `initialPairing` não for informado. */
  initialPairingRoundCount?: number | undefined
}

export interface EscalaAssignment {
  roundFridayDate: Date
  serviceDate: Date
  userId: string
  function: ScheduleFunction
}

const FUNCTIONS: readonly ScheduleFunction[] = [
  'media_projection',
  'media_stories',
]

const ONE_DAY_MS = 24 * 60 * 60 * 1000

function capabilityAllows(
  capability: ScheduleFunctionCapability,
  scheduleFunction: ScheduleFunction,
): boolean {
  if (capability === 'both') return true
  if (capability === 'projection_only')
    return scheduleFunction === 'media_projection'
  return scheduleFunction === 'media_stories'
}

function listarSextasDoMes(month: number, year: number): Date[] {
  const fridays: Date[] = []
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(Date.UTC(year, month - 1, day))
    if (date.getUTCDay() === 5) fridays.push(date)
  }
  return fridays
}

function addDays(date: Date, days: number): Date {
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + days,
    ),
  )
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Rodadas são sempre sextas consecutivas (toda sexta é 7 dias após a
 *  anterior) — mesmo entre meses, então a checagem funciona sem precisar
 *  saber se `lastRoundFriday` é do mesmo mês que `currentFriday`. */
function isImmediatelyPreviousRound(
  lastRoundFriday: Date,
  currentFriday: Date,
): boolean {
  const diffDays = Math.round(
    (currentFriday.getTime() - lastRoundFriday.getTime()) / ONE_DAY_MS,
  )
  return diffDays === 7
}

/**
 * Prioriza quem serviu há mais tempo (nunca serviu = prioridade máxima).
 * Empate é resolvido em 2 passos: primeiro prefere quem NÃO fez esta MESMA
 * função na última aparição (é isso que produz a troca A/B/A/B natural
 * quando só há 2 pessoas, sem `if` especial — ver a skill
 * escala-rodizio-mensal); se ainda empatado, um PRNG seedado decide — nunca
 * `Math.random()` cru.
 */
function escolherCandidato(
  candidates: readonly EscalaPersonInput[],
  lastAppearance: ReadonlyMap<string, LastAppearance>,
  currentFunction: ScheduleFunction,
  seed: number,
): string {
  const withRecency = candidates.map((candidate) => {
    const last = lastAppearance.get(candidate.userId)
    return {
      userId: candidate.userId,
      lastSeenMs: last?.roundFridayDate.getTime() ?? -Infinity,
      servedSameFunctionLastTime: last?.function === currentFunction,
    }
  })
  const minLastSeenMs = Math.min(...withRecency.map((c) => c.lastSeenMs))
  let tied = withRecency.filter((c) => c.lastSeenMs === minLastSeenMs)

  if (tied.length > 1) {
    const preferDifferentFunction = tied.filter(
      (c) => !c.servedSameFunctionLastTime,
    )
    if (preferDifferentFunction.length > 0) tied = preferDifferentFunction
  }

  if (tied.length === 1) return tied[0]!.userId

  const random = createSeededRandom(seed)
  const index = Math.floor(random() * tied.length)
  return tied[Math.min(index, tied.length - 1)]!.userId
}

/**
 * Distribui `count` rodadas "pareadas" uniformemente entre as
 * `totalRounds` rodadas do mês (incluindo os dois extremos), em vez de
 * concentrar tudo num bloco consecutivo a partir da 1ª — é isso que faz o
 * pareamento inicial aparecer intercalado com o rodízio automático nas
 * rodadas "de folga" entre as aparições da dupla. Ver
 * .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial".
 */
function calcularRodadasPareadas(
  totalRounds: number,
  count: number,
): ReadonlySet<number> {
  const n = Math.min(Math.max(count, 0), totalRounds)
  if (n === 0) return new Set()
  if (n === 1) return new Set([0])

  const indices = new Set<number>()
  for (let i = 0; i < n; i += 1) {
    indices.add(Math.round((i * (totalRounds - 1)) / (n - 1)))
  }
  return indices
}

function encontrarRodadaDaSemana(
  saturday: Date,
  fridays: readonly Date[],
): Date | null {
  const expectedFriday = addDays(saturday, -1)
  return fridays.find((f) => isoDate(f) === isoDate(expectedFriday)) ?? null
}

/**
 * Regra pura do rodízio mensal — sem banco, sem framework. Ver
 * .claude/skills/escala-rodizio-mensal/SKILL.md para a especificação
 * completa: rodada = sexta+domingo, anti-repetição dentro da rodada (Projeção
 * ≠ Stories) e entre rodadas consecutivas, critério de recência com
 * desempate seedado, sábado excepcional como linha extra, pareamento inicial
 * opcional em N rodadas espalhadas pelo mês.
 */
export function gerarEscalaMensal(
  input: GerarEscalaMensalInput,
): EscalaAssignment[] {
  const fridays = listarSextasDoMes(input.month, input.year)
  const assignments: EscalaAssignment[] = []
  const lastAppearance = new Map(input.lastAppearanceBefore)
  const pinnedRoundIndices = calcularRodadasPareadas(
    fridays.length,
    input.initialPairingRoundCount ?? 1,
  )

  fridays.forEach((friday, roundIndex) => {
    const sunday = addDays(friday, 2)
    const assignedThisRound = new Set<string>()

    for (const scheduleFunction of FUNCTIONS) {
      const eligible = input.pool.filter((person) =>
        capabilityAllows(person.capability, scheduleFunction),
      )
      if (eligible.length === 0) {
        throw new EmptyRotationPoolError(scheduleFunction)
      }

      const pinnedUserId = pinnedRoundIndices.has(roundIndex)
        ? input.initialPairing?.[scheduleFunction]
        : undefined

      let userId: string
      if (pinnedUserId) {
        if (assignedThisRound.has(pinnedUserId)) {
          throw new InvalidInitialPairingError('same-person')
        }
        if (!eligible.some((person) => person.userId === pinnedUserId)) {
          throw new InvalidInitialPairingError('capability', scheduleFunction)
        }
        userId = pinnedUserId
      } else {
        const notInThisRound = eligible.filter(
          (person) => !assignedThisRound.has(person.userId),
        )
        const notInPreviousRound = notInThisRound.filter((person) => {
          const last = lastAppearance.get(person.userId)
          return (
            !last || !isImmediatelyPreviousRound(last.roundFridayDate, friday)
          )
        })

        // Fallback em cascata: relaxa primeiro "não repetir rodada
        // anterior", só relaxa "não repetir dentro da rodada" se não
        // sobrar mais ninguém (pool de 1 pessoa apta à função) — nunca
        // lança erro por repetição forçada, só por pool realmente vazio
        // (já checado acima).
        const candidates =
          notInPreviousRound.length > 0
            ? notInPreviousRound
            : notInThisRound.length > 0
              ? notInThisRound
              : eligible

        userId = escolherCandidato(
          candidates,
          lastAppearance,
          scheduleFunction,
          hashSeed(input.year, input.month, scheduleFunction, roundIndex),
        )
      }

      assignedThisRound.add(userId)
      lastAppearance.set(userId, {
        roundFridayDate: friday,
        function: scheduleFunction,
      })

      assignments.push({
        roundFridayDate: friday,
        serviceDate: friday,
        userId,
        function: scheduleFunction,
      })
      assignments.push({
        roundFridayDate: friday,
        serviceDate: sunday,
        userId,
        function: scheduleFunction,
      })
    }
  })

  for (const saturday of input.extraSaturdayDates ?? []) {
    const round = encontrarRodadaDaSemana(saturday, fridays)
    if (!round) continue

    // Só a linha da própria sexta de cada função (1 por função) — nunca a
    // de domingo também, senão duplicaria a mesma pessoa 2x no sábado.
    const roundFridayLines = assignments.filter(
      (assignment) =>
        isoDate(assignment.roundFridayDate) === isoDate(round) &&
        isoDate(assignment.serviceDate) === isoDate(round),
    )
    for (const line of roundFridayLines) {
      assignments.push({ ...line, serviceDate: saturday })
    }
  }

  return assignments
}
