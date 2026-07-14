import { describe, expect, it } from 'vitest'

import type { AnalyticsSummaryDto } from '../types'
import {
  averageTimeSeconds,
  buildDailySeries,
  sumUniqueVisitors,
  sumVisitCount,
} from './aggregate'

function buildRow(
  overrides: Partial<AnalyticsSummaryDto> = {},
): AnalyticsSummaryDto {
  return {
    id: 'row-1',
    userId: null,
    path: '/',
    visitCount: 10,
    totalTimeSeconds: 300,
    uniqueVisitorCount: 5,
    date: '2026-02-01',
    ...overrides,
  }
}

describe('buildDailySeries', () => {
  it('agrupa múltiplas linhas (paths/usuários diferentes) do MESMO dia, somando os totais', () => {
    const rows = [
      buildRow({
        id: '1',
        path: '/',
        visitCount: 10,
        totalTimeSeconds: 100,
        uniqueVisitorCount: 4,
      }),
      buildRow({
        id: '2',
        path: '/sobre',
        visitCount: 5,
        totalTimeSeconds: 50,
        uniqueVisitorCount: 2,
      }),
    ]

    const series = buildDailySeries(rows)

    expect(series).toHaveLength(1)
    expect(series[0]).toEqual({
      date: '2026-02-01',
      label: '01/02',
      visitCount: 15,
      totalTimeSeconds: 150,
      uniqueVisitorCount: 6,
    })
  })

  it('ordena os pontos do dia mais antigo para o mais recente', () => {
    const rows = [
      buildRow({ id: '1', date: '2026-02-03' }),
      buildRow({ id: '2', date: '2026-02-01' }),
      buildRow({ id: '3', date: '2026-02-02' }),
    ]

    const series = buildDailySeries(rows)

    expect(series.map((point) => point.date)).toEqual([
      '2026-02-01',
      '2026-02-02',
      '2026-02-03',
    ])
  })

  it('trata uniqueVisitorCount null como 0 (SET ainda não drenado), nunca quebra a soma', () => {
    const rows = [buildRow({ uniqueVisitorCount: null })]

    const series = buildDailySeries(rows)

    expect(series[0]?.uniqueVisitorCount).toBe(0)
  })

  it('retorna array vazio quando não há linhas', () => {
    expect(buildDailySeries([])).toEqual([])
  })
})

describe('sumVisitCount', () => {
  it('soma visitCount de todas as linhas', () => {
    const rows = [buildRow({ visitCount: 10 }), buildRow({ visitCount: 7 })]
    expect(sumVisitCount(rows)).toBe(17)
  })

  it('retorna 0 para array vazio', () => {
    expect(sumVisitCount([])).toBe(0)
  })
})

describe('sumUniqueVisitors', () => {
  it('soma uniqueVisitorCount, tratando null como 0', () => {
    const rows = [
      buildRow({ uniqueVisitorCount: 4 }),
      buildRow({ uniqueVisitorCount: null }),
      buildRow({ uniqueVisitorCount: 2 }),
    ]
    expect(sumUniqueVisitors(rows)).toBe(6)
  })
})

describe('averageTimeSeconds', () => {
  it('calcula a média ponderada por visita (totalTimeSeconds / visitCount)', () => {
    const rows = [
      buildRow({ visitCount: 10, totalTimeSeconds: 100 }),
      buildRow({ visitCount: 5, totalTimeSeconds: 50 }),
    ]
    // (100+50) / (10+5) = 10
    expect(averageTimeSeconds(rows)).toBe(10)
  })

  it('retorna 0 sem lançar exceção quando não há visitas (nunca NaN/Infinity)', () => {
    const result = averageTimeSeconds([])
    expect(result).toBe(0)
    expect(Number.isNaN(result)).toBe(false)
  })
})
