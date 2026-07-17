import { describe, expect, it } from 'vitest'

import { LouvorEmptyRotationPoolError } from '../errors/louvor-empty-rotation-pool.error'
import {
  gerarEscalaLouvor,
  type LouvorLastAppearance,
  type LouvorPersonInput,
} from './gerar-escala-louvor'

function person(
  userId: string,
  overrides: Partial<LouvorPersonInput> = {},
): LouvorPersonInput {
  return {
    userId,
    functions: ['vocal'],
    instruments: [],
    isMinistrante: false,
    ...overrides,
  }
}

describe('gerarEscalaLouvor', () => {
  it('gera uma linha por sexta e por domingo do mes (datas independentes)', () => {
    const pool = [person('a'), person('b')]
    const { assignments } = gerarEscalaLouvor({
      month: 7,
      year: 2026,
      pool,
      lastAppearanceBefore: new Map(),
    })

    expect(assignments).toHaveLength(9)
    expect(assignments.every((a) => a.slot === 'vocal')).toBe(true)
  })

  it('permite pessoas diferentes na sexta e no domingo da MESMA semana', () => {
    const pool = [person('a'), person('b'), person('c')]
    const { assignments } = gerarEscalaLouvor({
      month: 7,
      year: 2026,
      pool,
      lastAppearanceBefore: new Map(),
    })

    const sorted = assignments
      .slice()
      .sort((x, y) => x.serviceDate.getTime() - y.serviceDate.getTime())

    const hasDifferentPersonAcrossAdjacentDates = sorted.some(
      (assignment, index) =>
        index > 0 && assignment.userId !== sorted[index - 1]!.userId,
    )
    expect(hasDifferentPersonAcrossAdjacentDates).toBe(true)
  })

  it('ninguem repete a mesma posicao na data de culto seguinte quando ha alternativa', () => {
    const pool = [person('a'), person('b')]
    const { assignments } = gerarEscalaLouvor({
      month: 7,
      year: 2026,
      pool,
      lastAppearanceBefore: new Map(),
    })

    const sorted = assignments
      .slice()
      .sort((x, y) => x.serviceDate.getTime() - y.serviceDate.getTime())

    for (let i = 1; i < sorted.length; i += 1) {
      expect(sorted[i]!.userId).not.toBe(sorted[i - 1]!.userId)
    }
  })

  it('exclusao por pessoa+data especifica bloqueia so aquela data, sem afetar as demais', () => {
    const pool = [person('a'), person('b')]
    const excludedDate = new Date(Date.UTC(2026, 6, 3))

    const { assignments, warnings } = gerarEscalaLouvor({
      month: 7,
      year: 2026,
      pool,
      lastAppearanceBefore: new Map(),
      dateExclusions: [{ userId: 'b', date: excludedDate }],
    })

    const rowOnExcludedDate = assignments.find(
      (a) => a.serviceDate.getTime() === excludedDate.getTime(),
    )
    expect(rowOnExcludedDate?.userId).toBe('a')
    expect(warnings).toHaveLength(0)

    const otherDatesHaveB = assignments.some(
      (a) =>
        a.serviceDate.getTime() !== excludedDate.getTime() && a.userId === 'b',
    )
    expect(otherDatesHaveB).toBe(true)
  })

  it('pool vazio numa posicao+data especifica (por exclusao) vira warning isolado, nunca aborta a geracao', () => {
    const pool = [person('a')]
    const excludedDate = new Date(Date.UTC(2026, 6, 3))

    const { assignments, warnings } = gerarEscalaLouvor({
      month: 7,
      year: 2026,
      pool,
      lastAppearanceBefore: new Map(),
      dateExclusions: [{ userId: 'a', date: excludedDate }],
    })

    const rowOnExcludedDate = assignments.find(
      (a) => a.serviceDate.getTime() === excludedDate.getTime(),
    )
    expect(rowOnExcludedDate).toBeUndefined()
    expect(warnings).toHaveLength(1)
    expect(warnings[0]!.slot).toBe('vocal')
    expect(assignments).toHaveLength(8)
  })

  it('pin de ministrante do 1o domingo do mes e respeitado quando informado', () => {
    const pool = [
      person('a', { isMinistrante: true }),
      person('b', { isMinistrante: true }),
    ]
    const { assignments } = gerarEscalaLouvor({
      month: 7,
      year: 2026,
      pool,
      lastAppearanceBefore: new Map(),
      ministrantePinFirstSunday: 'b',
    })

    const firstSunday = new Date(Date.UTC(2026, 6, 5))
    const ministranteRow = assignments.find(
      (a) =>
        a.slot === 'ministrante' &&
        a.serviceDate.getTime() === firstSunday.getTime(),
    )
    expect(ministranteRow?.userId).toBe('b')
  })

  it('sem pin, a posicao de ministrante decide pelo rodizio normal entre quem e isMinistrante', () => {
    const pool = [
      person('a', { isMinistrante: true }),
      person('b', { isMinistrante: false }),
    ]
    const { assignments } = gerarEscalaLouvor({
      month: 7,
      year: 2026,
      pool,
      lastAppearanceBefore: new Map(),
    })

    const ministranteRows = assignments.filter((a) => a.slot === 'ministrante')
    expect(ministranteRows.length).toBeGreaterThan(0)
    expect(ministranteRows.every((row) => row.userId === 'a')).toBe(true)
  })

  it('ministrante e uma posicao adicional -- a mesma pessoa pode ser vocal e ministrante na mesma data', () => {
    const pool = [person('a', { isMinistrante: true })]
    const { assignments } = gerarEscalaLouvor({
      month: 7,
      year: 2026,
      pool,
      lastAppearanceBefore: new Map(),
    })

    const firstDate = assignments
      .map((a) => a.serviceDate.getTime())
      .sort((x, y) => x - y)[0]
    const rowsOnFirstDate = assignments.filter(
      (a) => a.serviceDate.getTime() === firstDate,
    )
    expect(rowsOnFirstDate.map((r) => r.slot).sort()).toEqual([
      'ministrante',
      'vocal',
    ])
    expect(rowsOnFirstDate.every((r) => r.userId === 'a')).toBe(true)
  })

  it('instrumento e multi-selecao -- cada instrumento presente no pool vira uma posicao propria', () => {
    const pool = [
      person('a', {
        functions: ['instrumental'],
        instruments: ['guitarra', 'bateria'],
      }),
    ]
    const { assignments } = gerarEscalaLouvor({
      month: 7,
      year: 2026,
      pool,
      lastAppearanceBefore: new Map(),
    })

    const slots = new Set(assignments.map((a) => a.slot))
    expect(slots.has('instrumental:guitarra')).toBe(true)
    expect(slots.has('instrumental:bateria')).toBe(true)
  })

  it('lanca LouvorEmptyRotationPoolError quando ninguem do pool tem funcao/instrumento algum', () => {
    expect(() =>
      gerarEscalaLouvor({
        month: 7,
        year: 2026,
        pool: [
          { userId: 'a', functions: [], instruments: [], isMinistrante: false },
        ],
        lastAppearanceBefore: new Map(),
      }),
    ).toThrow(LouvorEmptyRotationPoolError)
  })

  it('respeita o historico anterior ao mes (lastAppearanceBefore) na primeira data gerada', () => {
    const pool = [person('a'), person('b')]
    const lastAppearanceBefore = new Map<string, LouvorLastAppearance>([
      ['a', { serviceDate: new Date(Date.UTC(2026, 5, 28)), slot: 'vocal' }],
    ])

    const { assignments } = gerarEscalaLouvor({
      month: 7,
      year: 2026,
      pool,
      lastAppearanceBefore,
    })

    const sorted = assignments
      .slice()
      .sort((x, y) => x.serviceDate.getTime() - y.serviceDate.getTime())
    expect(sorted[0]!.userId).toBe('b')
  })
})
