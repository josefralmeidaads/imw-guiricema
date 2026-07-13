import type {
  ScheduleFunction,
  ScheduleFunctionCapability,
} from '../entities/escalacoes.entities'
import { EmptyRotationPoolError } from '../errors/empty-rotation-pool.error'
import { InvalidInitialPairingError } from '../errors/invalid-initial-pairing.error'
import { UnsatisfiablePairingExclusionError } from '../errors/unsatisfiable-pairing-exclusion.error'
import { createSeededRandom, hashSeed } from '../services/seeded-random'

export interface EscalaPersonInput {
  userId: string
  capability: ScheduleFunctionCapability
}

export interface LastAppearance {
  roundFridayDate: Date
  function: ScheduleFunction
}

/** Uma dupla fixa: quem faz Projeção e quem faz Stories, em quantas rodadas
 *  do mês essa dupla aparece — ver
 *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial —
 *  múltiplas duplas". Várias duplas podem coexistir na mesma geração, cada
 *  uma com seu próprio `roundCount`; a MESMA dupla nunca é escalada em duas
 *  rodadas consecutivas. */
export interface FixedPairing {
  projectionUserId: string
  storiesUserId: string
  roundCount: number
}

/** Exclusão de pareamento: o OPOSTO semântico de `FixedPairing` — em vez de
 *  forçar duas pessoas sempre juntas, impede que estas duas apareçam juntas
 *  na mesma rodada pelo rodízio automático LIVRE (nunca afeta rodadas
 *  pareadas por `FixedPairing`). Par não-ordenado/simétrico — ver
 *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Exclusões de
 *  pareamento". */
export interface PairingExclusion {
  userIdA: string
  userIdB: string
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
  /** Pareamento inicial opcional — uma ou mais duplas fixas, cada uma com
   *  sua própria contagem de rodadas, espalhadas uniformemente pelo mês. Nas
   *  rodadas "de folga" (nem de nenhuma dupla), o rodízio automático decide
   *  normalmente a partir do resultado real das rodadas pareadas, sem
   *  nenhum caso especial adicional — ver
   *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial —
   *  múltiplas duplas". */
  pairings?: readonly FixedPairing[] | undefined
  /** Exclusões de pareamento opcionais — ver `PairingExclusion` acima e
   *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Exclusões de
   *  pareamento". Hard constraint aplicado só na seleção livre (rodadas sem
   *  `pairings`): nunca relaxado, mesmo quando as regras de anti-repetição
   *  (essas sim relaxáveis) precisariam relaxar pra manter o pool não
   *  vazio. */
  pairingExclusions?: readonly PairingExclusion[] | undefined
  /** Cutoff opcional (normalmente "hoje", UTC, início do dia) usado só pra
   *  restringir ONDE o pareamento inicial pode cair — nunca afeta o cálculo
   *  do rodízio em si (o mês inteiro continua sendo calculado, preservando a
   *  matemática de anti-repetição/`lastAppearance`). Uma rodada só é
   *  elegível pra receber pareamento quando ela sobrevive inteira ao cutoff
   *  (domingo da rodada >= cutoff) — sem isso, uma dupla fixa podia ser
   *  alocada inteiramente numa rodada que `fromToday` descarta na hora de
   *  persistir, fazendo a dupla "sumir" da escala visível (bug real, ver
   *  specs/escalacoes-midia-rodizio.md, "Validação v9"). Passado pelo use
   *  case só quando `fromToday: true` — sem isso, `undefined` e o
   *  comportamento é idêntico ao de antes. */
  pairingsNotBefore?: Date | undefined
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
 * Aplica o hard constraint de exclusão de pareamento (nunca relaxado) sobre
 * `notInThisRound` (o pool já sem quem foi escalado NESTA rodada em outra
 * função — a parte NÃO relaxável da regra "dentro da rodada"), ANTES da
 * cascata de anti-repetição ENTRE rodadas (essa sim relaxável) — ver
 * .claude/skills/escala-rodizio-mensal/SKILL.md, "Exclusões de pareamento".
 * Elimina todo candidato que tenha uma exclusão registrada com alguém já
 * escalado nesta rodada. Se `notInThisRound` não estava vazio (havia
 * alternativa) mas fica vazio depois do filtro, a ÚNICA saída seria
 * repetir, na mesma rodada, quem já foi escalado — o que a exclusão de
 * pareamento nunca aceita silenciosamente: lança
 * `UnsatisfiablePairingExclusionError` citando a rodada, a função e o par
 * em conflito. Se `notInThisRound` já chegava vazio ANTES do filtro (pool
 * de exatamente 1 pessoa apta no total, sem relação com exclusão), a
 * exclusão não se aplica — o fallback pra `eligible` (repetir a mesma
 * pessoa) continua sendo decidido no laço principal, como sempre foi.
 */
function applyPairingExclusions(
  notInThisRound: readonly EscalaPersonInput[],
  assignedThisRound: ReadonlySet<string>,
  exclusionLookup: ReadonlyMap<string, ReadonlySet<string>>,
  scheduleFunction: ScheduleFunction,
  roundFridayDate: Date,
): EscalaPersonInput[] {
  if (
    exclusionLookup.size === 0 ||
    assignedThisRound.size === 0 ||
    notInThisRound.length === 0
  ) {
    return [...notInThisRound]
  }

  const excludedIds = new Set<string>()
  const conflictByExcludedId = new Map<string, string>()
  for (const assignedId of assignedThisRound) {
    const excludedForAssigned = exclusionLookup.get(assignedId)
    if (!excludedForAssigned) continue
    for (const person of notInThisRound) {
      if (excludedForAssigned.has(person.userId)) {
        excludedIds.add(person.userId)
        if (!conflictByExcludedId.has(person.userId)) {
          conflictByExcludedId.set(person.userId, assignedId)
        }
      }
    }
  }

  if (excludedIds.size === 0) return [...notInThisRound]

  const remaining = notInThisRound.filter(
    (person) => !excludedIds.has(person.userId),
  )
  if (remaining.length === 0) {
    const [excludedUserId, assignedUserId] = [
      ...conflictByExcludedId.entries(),
    ][0]!
    throw new UnsatisfiablePairingExclusionError(
      scheduleFunction,
      roundFridayDate,
      assignedUserId,
      excludedUserId,
    )
  }
  return remaining
}

/**
 * Distribui `count` rodadas "pareadas" uniformemente entre os índices de
 * `eligibleIndices` (incluindo os dois extremos DESSE conjunto, não do mês
 * inteiro), em vez de concentrar tudo num bloco consecutivo a partir do
 * 1º — é isso que faz o pareamento inicial aparecer intercalado com o
 * rodízio automático nas rodadas "de folga" entre as aparições da dupla.
 * `eligibleIndices` já vem ordenado; sem cutoff (`pairingsNotBefore`),
 * `alocarRodadasPareadas` passa TODOS os índices do mês (`[0,
 * totalRounds)`), reproduzindo exatamente o comportamento de antes. Ver
 * .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial".
 */
function calcularRodadasPareadas(
  count: number,
  eligibleIndices: readonly number[],
): ReadonlySet<number> {
  const n = Math.min(Math.max(count, 0), eligibleIndices.length)
  if (n === 0) return new Set()
  if (n === 1) return new Set([eligibleIndices[0]!])

  const indices = new Set<number>()
  for (let i = 0; i < n; i += 1) {
    const posInEligible = Math.round(
      (i * (eligibleIndices.length - 1)) / (n - 1),
    )
    indices.add(eligibleIndices[posInEligible]!)
  }
  return indices
}

/**
 * Índices de rodada (0-based) cuja rodada INTEIRA sobrevive ao cutoff —
 * usa o domingo da rodada (`addDays(fridays[i], 2)`), não a sexta, porque a
 * dupla só aparece "completa" (sexta E domingo) se as duas datas sobreviverem
 * à filtragem de persistência do use case (`fromToday`). Sem cutoff, todos
 * os índices `[0, totalRounds)` são elegíveis — comportamento idêntico ao de
 * antes do fix. Ver specs/escalacoes-midia-rodizio.md, "Validação v9".
 */
function calcularIndicesElegiveis(
  fridays: readonly Date[],
  totalRounds: number,
  cutoff: Date | undefined,
): number[] {
  if (!cutoff) return Array.from({ length: totalRounds }, (_, i) => i)

  const eligible: number[] = []
  for (let i = 0; i < totalRounds; i += 1) {
    const roundSunday = addDays(fridays[i]!, 2)
    if (roundSunday.getTime() >= cutoff.getTime()) eligible.push(i)
  }
  return eligible
}

function encontrarRodadaDaSemana(
  saturday: Date,
  fridays: readonly Date[],
): Date | null {
  const expectedFriday = addDays(saturday, -1)
  return fridays.find((f) => isoDate(f) === isoDate(expectedFriday)) ?? null
}

/** Valida a lista de duplas ANTES de alocar rodadas: mesma pessoa nas duas
 *  funções da MESMA dupla (`same-person`, checado primeiro pra dar a
 *  mensagem mais específica) e a mesma pessoa aparecendo em DUAS duplas
 *  diferentes (`duplicate-person`) — ver .claude/skills/escala-rodizio-
 *  mensal/SKILL.md, "Pareamento inicial — múltiplas duplas". */
function validarDuplasFixas(pairings: readonly FixedPairing[]): void {
  const seen = new Set<string>()
  for (const pairing of pairings) {
    if (pairing.projectionUserId === pairing.storiesUserId) {
      throw new InvalidInitialPairingError('same-person')
    }
    if (seen.has(pairing.projectionUserId) || seen.has(pairing.storiesUserId)) {
      throw new InvalidInitialPairingError('duplicate-person')
    }
    seen.add(pairing.projectionUserId)
    seen.add(pairing.storiesUserId)
  }
}

function fixedPairKey(userIdA: string, userIdB: string): string {
  return [userIdA, userIdB].sort().join('::')
}

/** Valida a lista de exclusões de pareamento ANTES de gerar: mesma pessoa
 *  duas vezes na mesma exclusão (`self-exclusion`) e as duas pessoas de uma
 *  exclusão já formarem uma dupla fixa (`contradicts-exclusion`,
 *  configuração contraditória — dupla fixa força as duas juntas, exclusão
 *  proibiria exatamente isso) — ver
 *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Exclusões de
 *  pareamento". */
function validarExclusoesPareamento(
  exclusions: readonly PairingExclusion[],
  pairings: readonly FixedPairing[],
): void {
  if (exclusions.length === 0) return

  const fixedPairKeys = new Set(
    pairings.map((pairing) =>
      fixedPairKey(pairing.projectionUserId, pairing.storiesUserId),
    ),
  )

  for (const exclusion of exclusions) {
    if (exclusion.userIdA === exclusion.userIdB) {
      throw new InvalidInitialPairingError('self-exclusion')
    }
    if (fixedPairKeys.has(fixedPairKey(exclusion.userIdA, exclusion.userIdB))) {
      throw new InvalidInitialPairingError('contradicts-exclusion')
    }
  }
}

/** Lookup simétrico construído uma única vez, fora do laço de rodadas — A
 *  exclui B tanto quanto B exclui A. Consultado só na seleção livre (nunca
 *  em rodada pareada). */
function construirExclusionLookup(
  exclusions: readonly PairingExclusion[],
): ReadonlyMap<string, ReadonlySet<string>> {
  const lookup = new Map<string, Set<string>>()
  const addPair = (from: string, to: string): void => {
    const existing = lookup.get(from)
    if (existing) existing.add(to)
    else lookup.set(from, new Set([to]))
  }
  for (const exclusion of exclusions) {
    addPair(exclusion.userIdA, exclusion.userIdB)
    addPair(exclusion.userIdB, exclusion.userIdA)
  }
  return lookup
}

/** Duas rodadas (por índice) são "consecutivas" quando as sextas
 *  correspondentes têm 7 dias de diferença — mesma checagem de
 *  `isImmediatelyPreviousRound`, só que entre dois índices quaisquer (não
 *  necessariamente adjacentes na lista de sextas do mês, já que uma dupla
 *  pode ter índices deslocados por colisão). */
function rodadasSaoConsecutivas(
  fridays: readonly Date[],
  indexA: number,
  indexB: number,
): boolean {
  const [lower, higher] = indexA < indexB ? [indexA, indexB] : [indexB, indexA]
  return isImmediatelyPreviousRound(fridays[lower]!, fridays[higher]!)
}

/** Acha o índice ELEGÍVEL e livre mais próximo de `candidate` dentro de
 *  `[0, totalRounds)`, preferindo o menor delta; em empate de delta entre as
 *  duas direções, prefere sempre o índice menor (determinístico). Nunca
 *  devolve um índice fora de `eligible` — resolver uma colisão empurrando a
 *  dupla pra uma rodada inelegível (ex.: já passada, quando há cutoff)
 *  reproduziria o bug real de "dupla cai numa rodada descartada" — ver
 *  .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial —
 *  múltiplas duplas". `null` quando não sobra nenhum índice elegível livre. */
function encontrarIndiceLivreMaisProximo(
  candidate: number,
  totalRounds: number,
  used: ReadonlySet<number>,
  eligible: ReadonlySet<number>,
): number | null {
  if (!used.has(candidate)) return candidate

  for (let delta = 1; delta < totalRounds; delta += 1) {
    const lower = candidate - delta
    const upper = candidate + delta
    const lowerFree = lower >= 0 && eligible.has(lower) && !used.has(lower)
    const upperFree =
      upper < totalRounds && eligible.has(upper) && !used.has(upper)
    // Ambos livres no mesmo delta: `lower` é sempre o menor índice dos dois.
    if (lowerFree) return lower
    if (upperFree) return upper
  }
  return null
}

/**
 * Aloca, pra cada dupla fixa (na ordem informada), os índices de rodada em
 * que ela aparece — reaproveitando `calcularRodadasPareadas` por dupla,
 * nunca duplicando o espalhamento uniforme. Resolve colisão com índices já
 * ocupados por uma dupla anterior deslocando pro índice livre mais próximo
 * (determinístico); valida ao final de cada dupla que nenhum par dos seus
 * próprios índices fica em rodadas consecutivas — ver
 * .claude/skills/escala-rodizio-mensal/SKILL.md, "Pareamento inicial —
 * múltiplas duplas". `pairingsNotBefore`, quando informado, restringe TANTO
 * o espalhamento uniforme quanto a resolução de colisão ao subconjunto de
 * rodadas elegíveis (cuja rodada inteira sobrevive ao cutoff) — nunca aloca
 * nem desloca uma dupla pra uma rodada que já passou.
 */
function alocarRodadasPareadas(
  totalRounds: number,
  fridays: readonly Date[],
  pairings: readonly FixedPairing[],
  pairingsNotBefore?: Date,
): ReadonlyMap<number, Partial<Record<ScheduleFunction, string>>> {
  const result = new Map<number, Partial<Record<ScheduleFunction, string>>>()
  const usedIndices = new Set<number>()
  const eligibleIndices = calcularIndicesElegiveis(
    fridays,
    totalRounds,
    pairingsNotBefore,
  )
  const eligibleSet = new Set(eligibleIndices)

  for (const pairing of pairings) {
    const rawIndices = [
      ...calcularRodadasPareadas(pairing.roundCount, eligibleIndices),
    ].sort((a, b) => a - b)

    const finalIndices: number[] = []
    for (const rawIndex of rawIndices) {
      const index = usedIndices.has(rawIndex)
        ? encontrarIndiceLivreMaisProximo(
            rawIndex,
            totalRounds,
            usedIndices,
            eligibleSet,
          )
        : rawIndex
      if (index === null) {
        throw new InvalidInitialPairingError('unschedulable')
      }
      usedIndices.add(index)
      finalIndices.push(index)
    }
    finalIndices.sort((a, b) => a - b)

    for (let i = 1; i < finalIndices.length; i += 1) {
      if (
        rodadasSaoConsecutivas(fridays, finalIndices[i - 1]!, finalIndices[i]!)
      ) {
        throw new InvalidInitialPairingError('unschedulable')
      }
    }

    for (const index of finalIndices) {
      result.set(index, {
        media_projection: pairing.projectionUserId,
        media_stories: pairing.storiesUserId,
      })
    }
  }

  return result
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
  const pairings = input.pairings ?? []
  validarDuplasFixas(pairings)
  const pairingExclusions = input.pairingExclusions ?? []
  validarExclusoesPareamento(pairingExclusions, pairings)
  const exclusionLookup = construirExclusionLookup(pairingExclusions)
  const pinnedByRoundIndex = alocarRodadasPareadas(
    fridays.length,
    fridays,
    pairings,
    input.pairingsNotBefore,
  )

  fridays.forEach((friday, roundIndex) => {
    const sunday = addDays(friday, 2)
    const assignedThisRound = new Set<string>()
    const pinnedThisRound = pinnedByRoundIndex.get(roundIndex)

    for (const scheduleFunction of FUNCTIONS) {
      const eligible = input.pool.filter((person) =>
        capabilityAllows(person.capability, scheduleFunction),
      )
      if (eligible.length === 0) {
        throw new EmptyRotationPoolError(scheduleFunction)
      }

      const pinnedUserId = pinnedThisRound?.[scheduleFunction]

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
        const notInThisRoundRaw = eligible.filter(
          (person) => !assignedThisRound.has(person.userId),
        )

        // Exclusão de pareamento: hard constraint aplicado sobre quem NÃO
        // foi escalado nesta rodada — quem já foi escalado (nesta rodada,
        // em outra função) elimina, da lista de alternativas, todo mundo
        // com quem tem exclusão. Nunca relaxado: se isso zerar as
        // alternativas (havia alguma antes do filtro), é erro de domínio
        // (ver .claude/skills/escala-rodizio-mensal/SKILL.md, "Exclusões de
        // pareamento") em vez de forçar repetição da mesma pessoa na
        // rodada só por causa da exclusão. Se não havia alternativa alguma
        // ANTES do filtro (pool de exatamente 1 pessoa no total, sem
        // relação com exclusão), a função é no-op — o fallback pra
        // `eligible` segue decidido abaixo, como sempre foi.
        const notInThisRound = applyPairingExclusions(
          notInThisRoundRaw,
          assignedThisRound,
          exclusionLookup,
          scheduleFunction,
          friday,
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
