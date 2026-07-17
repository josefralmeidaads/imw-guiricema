import type {
  LouvorBaseFunction,
  LouvorInstrument,
  LouvorScheduleFunction,
} from '../entities/louvor.entities'
import { LouvorEmptyRotationPoolError } from '../errors/louvor-empty-rotation-pool.error'
import { createSeededRandom, hashSeed } from '../services/seeded-random'

export interface LouvorPersonInput {
  userId: string
  functions: readonly LouvorBaseFunction[]
  instruments: readonly LouvorInstrument[]
  isMinistrante: boolean
}

export interface LouvorLastAppearance {
  serviceDate: Date
  slot: LouvorScheduleFunction
}

export interface LouvorDateExclusion {
  userId: string
  date: Date
}

export interface GerarEscalaLouvorInput {
  month: number
  year: number
  pool: readonly LouvorPersonInput[]
  lastAppearanceBefore: ReadonlyMap<string, LouvorLastAppearance>
  extraSaturdayDates?: readonly Date[] | undefined
  dateExclusions?: readonly LouvorDateExclusion[] | undefined
  ministrantePinFirstSunday?: string | undefined
}

export interface LouvorAssignment {
  serviceDate: Date
  slot: LouvorScheduleFunction
  userId: string
}

export interface LouvorGenerationWarning {
  date: Date
  slot: LouvorScheduleFunction
  message: string
}

export interface GerarEscalaLouvorResult {
  assignments: LouvorAssignment[]
  warnings: LouvorGenerationWarning[]
}

const ALL_INSTRUMENTS: readonly LouvorInstrument[] = [
  'bateria',
  'guitarra',
  'contra_baixo',
  'teclado',
  'violao',
  'violao_aux',
]

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function listarDatasDeCulto(
  month: number,
  year: number,
  extraSaturdayDates: readonly Date[],
): Date[] {
  const dates: Date[] = []
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(Date.UTC(year, month - 1, day))
    const weekday = date.getUTCDay()
    if (weekday === 5 || weekday === 0) dates.push(date)
  }
  for (const saturday of extraSaturdayDates) dates.push(saturday)

  dates.sort((a, b) => a.getTime() - b.getTime())
  return dates
}

function primeiroDomingoDoMes(month: number, year: number): Date | null {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(Date.UTC(year, month - 1, day))
    if (date.getUTCDay() === 0) return date
  }
  return null
}

function computeSlots(
  pool: readonly LouvorPersonInput[],
): LouvorScheduleFunction[] {
  const slots: LouvorScheduleFunction[] = []
  if (pool.some((person) => person.functions.includes('vocal'))) {
    slots.push('vocal')
  }
  if (pool.some((person) => person.functions.includes('back_vocal'))) {
    slots.push('back_vocal')
  }

  const instrumentsPresent = new Set<LouvorInstrument>()
  for (const person of pool) {
    if (!person.functions.includes('instrumental')) continue
    for (const instrument of person.instruments)
      instrumentsPresent.add(instrument)
  }
  for (const instrument of ALL_INSTRUMENTS) {
    if (instrumentsPresent.has(instrument)) {
      slots.push(`instrumental:${instrument}`)
    }
  }

  if (pool.some((person) => person.isMinistrante)) {
    slots.push('ministrante')
  }

  return slots
}

function capabilityAllows(
  person: LouvorPersonInput,
  slot: LouvorScheduleFunction,
): boolean {
  if (slot === 'vocal') return person.functions.includes('vocal')
  if (slot === 'back_vocal') return person.functions.includes('back_vocal')
  if (slot === 'ministrante') return person.isMinistrante
  const instrument = slot.slice('instrumental:'.length) as LouvorInstrument
  return (
    person.functions.includes('instrumental') &&
    person.instruments.includes(instrument)
  )
}

function buildDateExclusionLookup(
  exclusions: readonly LouvorDateExclusion[],
): ReadonlyMap<string, ReadonlySet<string>> {
  const lookup = new Map<string, Set<string>>()
  for (const exclusion of exclusions) {
    const key = isoDate(exclusion.date)
    const existing = lookup.get(key)
    if (existing) existing.add(exclusion.userId)
    else lookup.set(key, new Set([exclusion.userId]))
  }
  return lookup
}

function escolherCandidato(
  candidates: readonly LouvorPersonInput[],
  lastAppearance: ReadonlyMap<string, LouvorLastAppearance>,
  slot: LouvorScheduleFunction,
  seed: number,
): string {
  const withRecency = candidates.map((candidate) => {
    const last = lastAppearance.get(candidate.userId)
    return {
      userId: candidate.userId,
      lastSeenMs: last?.serviceDate.getTime() ?? -Infinity,
      servedSameSlotLastTime: last?.slot === slot,
    }
  })
  const minLastSeenMs = Math.min(...withRecency.map((c) => c.lastSeenMs))
  let tied = withRecency.filter((c) => c.lastSeenMs === minLastSeenMs)

  if (tied.length > 1) {
    const preferDifferentSlot = tied.filter((c) => !c.servedSameSlotLastTime)
    if (preferDifferentSlot.length > 0) tied = preferDifferentSlot
  }

  if (tied.length === 1) return tied[0]!.userId

  const random = createSeededRandom(seed)
  const index = Math.floor(random() * tied.length)
  return tied[Math.min(index, tied.length - 1)]!.userId
}

function resolverCandidatoNormal(
  eligibleToday: readonly LouvorPersonInput[],
  assignedThisDate: ReadonlySet<string>,
  slot: LouvorScheduleFunction,
  lastAppearance: ReadonlyMap<string, LouvorLastAppearance>,
  previousDate: Date | undefined,
  seed: number,
): string {
  const notAssignedToday =
    slot === 'ministrante'
      ? eligibleToday
      : eligibleToday.filter((person) => !assignedThisDate.has(person.userId))
  const candidatesAfterSameDate =
    notAssignedToday.length > 0 ? notAssignedToday : eligibleToday

  const notPreviousDate = previousDate
    ? candidatesAfterSameDate.filter((person) => {
        const last = lastAppearance.get(person.userId)
        return !last || isoDate(last.serviceDate) !== isoDate(previousDate)
      })
    : candidatesAfterSameDate
  const finalCandidates =
    notPreviousDate.length > 0 ? notPreviousDate : candidatesAfterSameDate

  return escolherCandidato(finalCandidates, lastAppearance, slot, seed)
}

export function gerarEscalaLouvor(
  input: GerarEscalaLouvorInput,
): GerarEscalaLouvorResult {
  const slots = computeSlots(input.pool)
  if (slots.length === 0) {
    throw new LouvorEmptyRotationPoolError()
  }

  const dates = listarDatasDeCulto(
    input.month,
    input.year,
    input.extraSaturdayDates ?? [],
  )
  const lastAppearance = new Map(input.lastAppearanceBefore)
  const dateExclusionLookup = buildDateExclusionLookup(
    input.dateExclusions ?? [],
  )
  const firstSunday = primeiroDomingoDoMes(input.month, input.year)

  const assignments: LouvorAssignment[] = []
  const warnings: LouvorGenerationWarning[] = []

  dates.forEach((date, dateIndex) => {
    const assignedThisDate = new Set<string>()
    const previousDate = dateIndex > 0 ? dates[dateIndex - 1] : undefined
    const isFirstSunday = firstSunday && isoDate(date) === isoDate(firstSunday)
    const excludedToday = dateExclusionLookup.get(isoDate(date)) ?? new Set()

    for (const slot of slots) {
      const eligibleToday = input.pool.filter(
        (person) =>
          capabilityAllows(person, slot) && !excludedToday.has(person.userId),
      )

      if (eligibleToday.length === 0) {
        warnings.push({
          date,
          slot,
          message: `Ninguem disponivel para a posicao ${slot} em ${isoDate(date)}: todas as pessoas aptas estao excluidas nesta data.`,
        })
        continue
      }

      let userId: string
      const pinnedUserId = input.ministrantePinFirstSunday
      if (slot === 'ministrante' && isFirstSunday && pinnedUserId) {
        const pinnedIsEligible = eligibleToday.some(
          (person) => person.userId === pinnedUserId,
        )
        if (pinnedIsEligible) {
          userId = pinnedUserId
        } else {
          warnings.push({
            date,
            slot,
            message:
              'Pin de ministrante do primeiro domingo do mes nao pode ser aplicado (pessoa excluida nesta data): o rodizio decidiu normalmente.',
          })
          userId = resolverCandidatoNormal(
            eligibleToday,
            assignedThisDate,
            slot,
            lastAppearance,
            previousDate,
            hashSeed(input.year, input.month, slot, dateIndex),
          )
        }
      } else {
        userId = resolverCandidatoNormal(
          eligibleToday,
          assignedThisDate,
          slot,
          lastAppearance,
          previousDate,
          hashSeed(input.year, input.month, slot, dateIndex),
        )
      }

      if (slot !== 'ministrante') assignedThisDate.add(userId)
      lastAppearance.set(userId, { serviceDate: date, slot })
      assignments.push({ serviceDate: date, slot, userId })
    }
  })

  return { assignments, warnings }
}
