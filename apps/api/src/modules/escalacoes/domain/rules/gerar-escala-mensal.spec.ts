import { describe, expect, it } from 'vitest'

import { EmptyRotationPoolError } from '../errors/empty-rotation-pool.error'
import { InvalidInitialPairingError } from '../errors/invalid-initial-pairing.error'
import {
  type EscalaAssignment,
  gerarEscalaMensal,
  type LastAppearance,
} from './gerar-escala-mensal'

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function groupByRound(
  assignments: EscalaAssignment[],
): Map<string, EscalaAssignment[]> {
  const byRound = new Map<string, EscalaAssignment[]>()
  for (const assignment of assignments) {
    const key = isoDate(assignment.roundFridayDate)
    const bucket = byRound.get(key)
    if (bucket) bucket.push(assignment)
    else byRound.set(key, [assignment])
  }
  return byRound
}

function functionOf(
  rows: EscalaAssignment[],
  scheduleFunction: EscalaAssignment['function'],
): string {
  const row = rows.find((r) => r.function === scheduleFunction)
  if (!row) throw new Error(`Nenhuma linha de ${scheduleFunction} na rodada`)
  return row.userId
}

describe('gerarEscalaMensal', () => {
  it('com pool de 1 pessoa apta às duas funções, ela cobre tudo o mês inteiro', () => {
    const assignments = gerarEscalaMensal({
      month: 11,
      year: 2026,
      pool: [{ userId: 'user-1', capability: 'both' }],
      lastAppearanceBefore: new Map(),
    })

    expect(assignments.every((a) => a.userId === 'user-1')).toBe(true)
    // Novembro/2026: 4 sextas × 2 funções × 2 linhas (sexta+domingo) = 16.
    expect(assignments).toHaveLength(16)
  })

  it('com pool de 2 pessoas aptas às duas funções, alterna a função a cada rodada (A/B/A/B)', () => {
    const assignments = gerarEscalaMensal({
      month: 11,
      year: 2026,
      pool: [
        { userId: 'user-a', capability: 'both' },
        { userId: 'user-b', capability: 'both' },
      ],
      lastAppearanceBefore: new Map(),
    })

    const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
      a.localeCompare(b),
    )
    expect(rounds).toHaveLength(4) // 4 sextas em novembro/2026

    const pattern = rounds.map(([, rows]) => ({
      projection: functionOf(rows, 'media_projection'),
      stories: functionOf(rows, 'media_stories'),
    }))

    // Nunca a mesma pessoa nas duas funções da mesma rodada.
    for (const round of pattern) {
      expect(round.projection).not.toBe(round.stories)
    }

    // Troca estrita a cada rodada: quem fez Projeção na rodada N fez Stories
    // na rodada N+1 (emergente da regra de anti-repetição, sem caso especial).
    expect(pattern[0]!.projection).toBe(pattern[1]!.stories)
    expect(pattern[0]!.stories).toBe(pattern[1]!.projection)
    expect(pattern[1]!.projection).toBe(pattern[2]!.stories)
    expect(pattern[2]!.projection).toBe(pattern[0]!.projection)
  })

  it('ninguém é escalado em duas rodadas seguidas quando há alternativa (pool de 4+)', () => {
    // Pool de 4: cada rodada usa 2 pessoas, sobram 2 "frescas" pra rodada
    // seguinte — só com 4+ pessoas dá pra garantir ZERO overlap entre
    // rodadas consecutivas (com 3, a 3ª pessoa sozinha não cobre as 2 vagas
    // e o fallback precisa reaproveitar alguém da rodada anterior).
    const assignments = gerarEscalaMensal({
      month: 11,
      year: 2026,
      pool: [
        { userId: 'user-a', capability: 'both' },
        { userId: 'user-b', capability: 'both' },
        { userId: 'user-c', capability: 'both' },
        { userId: 'user-d', capability: 'both' },
      ],
      lastAppearanceBefore: new Map(),
    })

    const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
      a.localeCompare(b),
    )
    for (let i = 1; i < rounds.length; i += 1) {
      const previousRoundPeople = new Set(
        rounds[i - 1]![1].map((r) => r.userId),
      )
      const currentRoundPeople = new Set(rounds[i]![1].map((r) => r.userId))
      const overlap = [...currentRoundPeople].filter((id) =>
        previousRoundPeople.has(id),
      )
      expect(overlap).toHaveLength(0)
    }
  })

  it('capacidade restringe o pool — projection_only nunca aparece em Stories e vice-versa', () => {
    const assignments = gerarEscalaMensal({
      month: 11,
      year: 2026,
      pool: [
        { userId: 'user-proj', capability: 'projection_only' },
        { userId: 'user-stories', capability: 'stories_only' },
        { userId: 'user-both', capability: 'both' },
      ],
      lastAppearanceBefore: new Map(),
    })

    const projectionRows = assignments.filter(
      (a) => a.function === 'media_projection',
    )
    const storiesRows = assignments.filter(
      (a) => a.function === 'media_stories',
    )
    expect(projectionRows.some((r) => r.userId === 'user-stories')).toBe(false)
    expect(storiesRows.some((r) => r.userId === 'user-proj')).toBe(false)
  })

  it('lança EmptyRotationPoolError quando nenhum candidato é apto a uma função', () => {
    expect(() =>
      gerarEscalaMensal({
        month: 11,
        year: 2026,
        pool: [{ userId: 'user-1', capability: 'projection_only' }],
        lastAppearanceBefore: new Map(),
      }),
    ).toThrow(EmptyRotationPoolError)
  })

  it('sexta de fim de mês cujo domingo cai no mês seguinte: mesma pessoa, roundFridayDate correto', () => {
    // Outubro/2026: última sexta é 30/10, domingo correspondente é 01/11.
    const assignments = gerarEscalaMensal({
      month: 10,
      year: 2026,
      pool: [
        { userId: 'user-a', capability: 'both' },
        { userId: 'user-b', capability: 'both' },
      ],
      lastAppearanceBefore: new Map(),
    })

    const lastRoundRows = assignments.filter(
      (a) => isoDate(a.roundFridayDate) === '2026-10-30',
    )
    const projFriday = lastRoundRows.find(
      (a) =>
        a.function === 'media_projection' &&
        isoDate(a.serviceDate) === '2026-10-30',
    )
    const projSunday = lastRoundRows.find(
      (a) =>
        a.function === 'media_projection' &&
        isoDate(a.serviceDate) === '2026-11-01',
    )
    expect(projFriday).toBeDefined()
    expect(projSunday).toBeDefined()
    expect(projFriday!.userId).toBe(projSunday!.userId)

    const novemberRows = assignments.filter(
      (a) => a.serviceDate.getUTCMonth() + 1 === 11,
    )
    // Só as 2 linhas de domingo (projeção + stories) da última rodada de outubro.
    expect(novemberRows).toHaveLength(2)
  })

  it('sábado excepcional gera uma linha extra por função na rodada da semana, sem afetar quem foi escalado', () => {
    // Sexta 06/11/2026 → sábado excepcional 07/11/2026. Pool de 2 (both)
    // garante Projeção e Stories com pessoas diferentes nessa rodada.
    const assignments = gerarEscalaMensal({
      month: 11,
      year: 2026,
      pool: [
        { userId: 'user-a', capability: 'both' },
        { userId: 'user-b', capability: 'both' },
      ],
      lastAppearanceBefore: new Map(),
      extraSaturdayDates: [new Date(Date.UTC(2026, 10, 7))],
    })

    const saturdayRows = assignments.filter(
      (a) => isoDate(a.serviceDate) === '2026-11-07',
    )
    expect(saturdayRows).toHaveLength(2) // projeção + stories
    expect(
      saturdayRows.every((a) => isoDate(a.roundFridayDate) === '2026-11-06'),
    ).toBe(true)

    const fridayRows = assignments.filter(
      (a) => isoDate(a.serviceDate) === '2026-11-06',
    )
    // O sábado repete exatamente quem já estava escalado na sexta da mesma rodada.
    expect(functionOf(saturdayRows, 'media_projection')).toBe(
      functionOf(fridayRows, 'media_projection'),
    )
    expect(functionOf(saturdayRows, 'media_stories')).toBe(
      functionOf(fridayRows, 'media_stories'),
    )
  })

  it('é determinístico: mesmo input produz sempre o mesmo resultado', () => {
    const pool = [
      { userId: 'user-a', capability: 'both' as const },
      { userId: 'user-b', capability: 'both' as const },
      { userId: 'user-c', capability: 'both' as const },
      { userId: 'user-d', capability: 'both' as const },
    ]
    const input = {
      month: 11,
      year: 2026,
      pool,
      lastAppearanceBefore: new Map(),
    }

    const first = gerarEscalaMensal(input)
    const second = gerarEscalaMensal(input)

    expect(first).toEqual(second)
  })

  it('respeita o histórico entre meses: quem serviu na última rodada do mês anterior não repete na primeira rodada do mês seguinte', () => {
    // Outubro/2026 tem sexta em 30/10; novembro/2026 começa em 06/11 (7 dias depois).
    const lastAppearanceBefore = new Map<string, LastAppearance>([
      [
        'user-a',
        {
          roundFridayDate: new Date(Date.UTC(2026, 9, 30)),
          function: 'media_projection',
        },
      ],
    ])

    const assignments = gerarEscalaMensal({
      month: 11,
      year: 2026,
      pool: [
        { userId: 'user-a', capability: 'both' },
        { userId: 'user-b', capability: 'both' },
      ],
      lastAppearanceBefore,
    })

    const firstRound = assignments.filter(
      (a) => isoDate(a.roundFridayDate) === '2026-11-06',
    )
    // user-a serviu Projeção na rodada imediatamente anterior (30/10) — não
    // deveria repetir Projeção (a mesma função) na primeira rodada de
    // novembro, já que user-b está disponível como alternativa nessa vaga.
    // Como só existem 2 pessoas no pool, user-a acaba preenchendo Stories
    // (a OUTRA função) — é a mesma alternância emergente do caso de 2
    // pessoas, não uma ausência total de user-a na rodada.
    expect(functionOf(firstRound, 'media_projection')).toBe('user-b')
    expect(functionOf(firstRound, 'media_stories')).toBe('user-a')
  })

  describe('pareamento inicial (rodadas espalhadas pelo mês)', () => {
    it('com initialPairingRoundCount default (1), só a 1ª rodada respeita o pareamento — da 2ª em diante o rodízio automático decide sozinho', () => {
      const assignments = gerarEscalaMensal({
        month: 11,
        year: 2026,
        pool: [
          { userId: 'user-a', capability: 'both' },
          { userId: 'user-b', capability: 'both' },
          { userId: 'user-c', capability: 'both' },
          { userId: 'user-d', capability: 'both' },
        ],
        lastAppearanceBefore: new Map(),
        initialPairing: {
          media_projection: 'user-c',
          media_stories: 'user-d',
        },
      })

      const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      )

      // 1ª rodada respeita exatamente o pareamento informado.
      expect(functionOf(rounds[0]![1], 'media_projection')).toBe('user-c')
      expect(functionOf(rounds[0]![1], 'media_stories')).toBe('user-d')

      // 2ª rodada em diante: rodízio automático normal, sem repetir quem
      // serviu na rodada imediatamente anterior (pool de 4 garante zero
      // overlap, mesma regra da rodada sem pareamento).
      const round0People = new Set(rounds[0]![1].map((r) => r.userId))
      const round1People = new Set(rounds[1]![1].map((r) => r.userId))
      const overlap = [...round1People].filter((id) => round0People.has(id))
      expect(overlap).toHaveLength(0)
    })

    it('initialPairingRoundCount > 1 espalha as rodadas pareadas uniformemente pelo mês (1ª e última, não um bloco consecutivo)', () => {
      // Novembro/2026 tem 4 sextas. count=2 -> pareado nos índices {0, 3}
      // (1ª e última rodada do mês), com as rodadas do meio (1 e 2)
      // decididas pelo rodízio automático.
      const assignments = gerarEscalaMensal({
        month: 11,
        year: 2026,
        pool: [
          { userId: 'user-a', capability: 'both' },
          { userId: 'user-b', capability: 'both' },
          { userId: 'user-c', capability: 'both' },
          { userId: 'user-d', capability: 'both' },
        ],
        lastAppearanceBefore: new Map(),
        initialPairing: {
          media_projection: 'user-c',
          media_stories: 'user-d',
        },
        initialPairingRoundCount: 2,
      })

      const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      )
      expect(rounds).toHaveLength(4)

      // 1ª e última rodada respeitam exatamente o pareamento informado.
      expect(functionOf(rounds[0]![1], 'media_projection')).toBe('user-c')
      expect(functionOf(rounds[0]![1], 'media_stories')).toBe('user-d')
      expect(functionOf(rounds[3]![1], 'media_projection')).toBe('user-c')
      expect(functionOf(rounds[3]![1], 'media_stories')).toBe('user-d')

      // As rodadas do meio (índices 1 e 2) NÃO ficam presas ao pareamento —
      // pelo menos uma delas escala gente diferente da dupla fixa.
      const middlePeople = new Set([
        ...rounds[1]![1].map((r) => r.userId),
        ...rounds[2]![1].map((r) => r.userId),
      ])
      expect(
        [...middlePeople].some((id) => id !== 'user-c' && id !== 'user-d'),
      ).toBe(true)
    })

    it('cenário real do usuário: mês com 5 rodadas e initialPairingRoundCount=4 espalha a dupla com uma rodada de folga no meio (não fica tudo consecutivo)', () => {
      // Outubro/2026 tem 5 sextas. count=4 -> pareado nos índices
      // {0, 1, 3, 4} (buraco no meio, índice 2) — nunca as primeiras 4
      // rodadas em bloco consecutivo, que era o bug da v6.
      const assignments = gerarEscalaMensal({
        month: 10,
        year: 2026,
        pool: [
          { userId: 'user-a', capability: 'both' },
          { userId: 'user-b', capability: 'both' },
          { userId: 'user-c', capability: 'both' },
          { userId: 'user-d', capability: 'both' },
        ],
        lastAppearanceBefore: new Map(),
        initialPairing: {
          media_projection: 'user-c',
          media_stories: 'user-d',
        },
        initialPairingRoundCount: 4,
      })

      const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      )
      expect(rounds).toHaveLength(5)

      const pairedIndices = [0, 1, 3, 4]
      const gapIndex = 2

      for (const index of pairedIndices) {
        expect(functionOf(rounds[index]![1], 'media_projection')).toBe(
          'user-c',
        )
        expect(functionOf(rounds[index]![1], 'media_stories')).toBe('user-d')
      }

      // A rodada de folga (índice 2, no meio) não é a dupla fixa — o
      // rodízio automático escala outra combinação do pool ali,
      // confirmando que não ficou tudo consecutivo (bug corrigido).
      const gapPeople = new Set(rounds[gapIndex]![1].map((r) => r.userId))
      expect(gapPeople.has('user-c') && gapPeople.has('user-d')).toBe(false)
    })

    it('lança InvalidInitialPairingError quando a pessoa escolhida não tem capacidade pra função', () => {
      expect(() =>
        gerarEscalaMensal({
          month: 11,
          year: 2026,
          pool: [
            { userId: 'user-proj', capability: 'projection_only' },
            { userId: 'user-both', capability: 'both' },
          ],
          lastAppearanceBefore: new Map(),
          initialPairing: {
            media_projection: 'user-both',
            media_stories: 'user-proj', // sem capacidade pra Stories
          },
        }),
      ).toThrow(InvalidInitialPairingError)
    })

    it('lança InvalidInitialPairingError quando a mesma pessoa é indicada pras duas funções', () => {
      expect(() =>
        gerarEscalaMensal({
          month: 11,
          year: 2026,
          pool: [
            { userId: 'user-a', capability: 'both' },
            { userId: 'user-b', capability: 'both' },
          ],
          lastAppearanceBefore: new Map(),
          initialPairing: {
            media_projection: 'user-a',
            media_stories: 'user-a',
          },
        }),
      ).toThrow(InvalidInitialPairingError)
    })
  })
})
