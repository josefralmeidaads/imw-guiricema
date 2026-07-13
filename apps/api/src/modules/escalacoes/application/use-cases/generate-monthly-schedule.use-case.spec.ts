import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  FakeScheduleAssignmentRepository,
  FakeSchedulePersonCapabilityRepository,
  FakeUserDirectoryPort,
} from '../../../../test-utils/fakes/escalacoes.fakes'
import { GenerateMonthlyScheduleUseCase } from './generate-monthly-schedule.use-case'

function buildDeps() {
  const repository = new FakeScheduleAssignmentRepository()
  const userDirectory = new FakeUserDirectoryPort()
  const capabilityRepository = new FakeSchedulePersonCapabilityRepository()
  const useCase = new GenerateMonthlyScheduleUseCase(
    repository,
    userDirectory,
    capabilityRepository,
  )
  return { repository, userDirectory, capabilityRepository, useCase }
}

describe('GenerateMonthlyScheduleUseCase — pareamento inicial + fromToday (bug real, ver specs/escalacoes-midia-rodizio.md "Validação v9")', () => {
  beforeEach(() => {
    // "Hoje" fixado em 2026-07-13 — mesmo cenário relatado pelo usuário:
    // julho/2026 tem 5 sextas (03, 10, 17, 24, 31), o cutoff cai entre a 2ª
    // e a 3ª rodada.
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2026, 6, 13)))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('persiste as duas duplas fixas juntas quando fromToday:true é usado com o pool/pareamento do cenário relatado', async () => {
    const { repository, userDirectory, useCase } = buildDeps()

    const gabriel = 'gabriel'
    const joseAlmeida = 'jose-almeida'
    const camilaToledo = 'camila-toledo'
    const larissaToledo = 'larissa-toledo'
    const otaveio = 'otaveio'

    userDirectory.seed([
      { id: gabriel, name: 'Gabriel' },
      { id: joseAlmeida, name: 'José Almeida' },
      { id: camilaToledo, name: 'Camila Toledo' },
      { id: larissaToledo, name: 'Larissa Toledo' },
      { id: otaveio, name: 'Otáveio' },
    ])

    const assignments = await useCase.execute({
      month: 7,
      year: 2026,
      requestedById: 'editor-1',
      capabilities: [
        { userId: gabriel, capability: 'both' },
        { userId: joseAlmeida, capability: 'projection_only' },
        { userId: camilaToledo, capability: 'stories_only' },
        { userId: larissaToledo, capability: 'stories_only' },
        { userId: otaveio, capability: 'projection_only' },
      ],
      extraSaturdayDates: [],
      overwrite: false,
      fromToday: true,
      pairings: [
        {
          projectionUserId: joseAlmeida,
          storiesUserId: larissaToledo,
          roundCount: 1,
        },
        {
          projectionUserId: gabriel,
          storiesUserId: camilaToledo,
          roundCount: 1,
        },
      ],
    })

    // Agrupa os assignments PERSISTIDOS por roundFridayDate e monta o par
    // (projeção, stories) de cada rodada.
    const byRound = new Map<string, { projection?: string; stories?: string }>()
    for (const assignment of assignments) {
      const key = assignment.roundFridayDate.toISOString().slice(0, 10)
      const bucket = byRound.get(key) ?? {}
      if (assignment.function === 'media_projection') {
        bucket.projection = assignment.userId
      } else {
        bucket.stories = assignment.userId
      }
      byRound.set(key, bucket)
    }

    const dupla1Round = [...byRound.entries()].find(
      ([, pair]) =>
        pair.projection === joseAlmeida && pair.stories === larissaToledo,
    )
    const dupla2Round = [...byRound.entries()].find(
      ([, pair]) =>
        pair.projection === gabriel && pair.stories === camilaToledo,
    )

    expect(dupla1Round).toBeDefined()
    expect(dupla2Round).toBeDefined()

    // Nenhuma das duas duplas caiu nas rodadas descartadas (03/07 e 10/07,
    // já passadas em relação ao cutoff de 13/07 — bug real reportado).
    expect(dupla1Round![0]).not.toBe('2026-07-03')
    expect(dupla1Round![0]).not.toBe('2026-07-10')
    expect(dupla2Round![0]).not.toBe('2026-07-03')
    expect(dupla2Round![0]).not.toBe('2026-07-10')

    // Confirma também via listagem persistida (não só o retorno do execute).
    const persisted = await repository.listByMonth(7, 2026)
    const persistedHasDupla1 = persisted.some(
      (row) =>
        row.roundFridayDate.toISOString().slice(0, 10) === dupla1Round![0] &&
        ((row.function === 'media_projection' && row.userId === joseAlmeida) ||
          (row.function === 'media_stories' && row.userId === larissaToledo)),
    )
    const persistedHasDupla2 = persisted.some(
      (row) =>
        row.roundFridayDate.toISOString().slice(0, 10) === dupla2Round![0] &&
        ((row.function === 'media_projection' && row.userId === gabriel) ||
          (row.function === 'media_stories' && row.userId === camilaToledo)),
    )
    expect(persistedHasDupla1).toBe(true)
    expect(persistedHasDupla2).toBe(true)
  })
})
