import { describe, expect, it, vi } from 'vitest'

import { calculateDeltaPercent } from '../lib/delta'
import type {
  MonthlyReportDto,
  MonthlyReportExpenseBreakdownDto,
  WorshipServiceDto,
} from '../types'
import {
  computeEffectiveTotals,
  getPreviousPeriod,
  getPreviousYearPeriod,
} from './dashboard-section'

// `dashboard-section.tsx` importa `useThemeStore` (só usado no componente de
// UI, pra contraste do gráfico Recharts em dark mode — ver skill
// `shadcn-dashboard-conventions`). O `create()` do Zustand real lê
// `window.localStorage` já na carga do módulo, o que quebra neste arquivo de
// spec (ambiente `node`, sem `window` — só as funções puras de domínio são
// testadas aqui, nunca o componente renderizado). Mock leve só pra permitir
// o import, sem tocar no store real.
vi.mock('../../../store/theme.store', () => ({
  useThemeStore: () => 'light',
}))

const expenseBreakdown: MonthlyReportExpenseBreakdownDto = {
  lightBill: 120,
  pastoralSubsidy: 2_000,
  pastoralCaw: 100,
  pastoralInss: 220,
  pastoralGas: 150,
  pastoralAnuenio11: 80,
  pastoralExpedient10: 70,
  missionaryOffering: 50,
  constructionMaterials: 300,
  water: 60,
  internet: 90,
  others: 40,
}

function buildReport(
  overrides: Partial<MonthlyReportDto> = {},
): MonthlyReportDto {
  return {
    id: 'report-1',
    month: 2,
    year: 2026,
    previousBalance: 1_000,
    tithesTotal: 10_500,
    offeringsTotal: 500,
    specialOfferingTotal: 50,
    missionsOfferingTotal: 20,
    offeringsCultoTotal: null,
    offeringsConstructionTotal: null,
    offeringsOtherTotal: null,
    expenseBreakdown,
    budgetQuoteRate: 0.19,
    budgetQuoteAmount: 2_090,
    generatedFrom: 'manual',
    importJobId: null,
    isStale: false,
    totalIncome: 11_070,
    totalExpenses: 5_370,
    finalBalance: 5_700,
    createdAt: '2026-02-28T00:00:00.000Z',
    ...overrides,
  }
}

function buildService(
  overrides: Partial<WorshipServiceDto> = {},
): WorshipServiceDto {
  return {
    id: 'service-1',
    serviceDate: '2026-02-01T00:00:00.000Z',
    offeringsCulto: 0,
    offeringsSpecial: 0,
    offeringsConstruction: 0,
    offeringsMissions: 0,
    offeringsOther: 0,
    tithes: [],
    expenses: [],
    totalOfferings: 0,
    totalTithes: 0,
    totalExpenses: 0,
    netTotal: 0,
    importJobId: null,
    createdById: 'user-1',
    createdAt: '2026-02-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('computeEffectiveTotals', () => {
  it('usa os totais direto do MonthlyReport quando ele existe (isLive = false)', () => {
    const report = buildReport()
    const totals = computeEffectiveTotals(report, [])

    expect(totals.isLive).toBe(false)
    expect(totals.totalIncome).toBe(report.totalIncome)
    expect(totals.totalExpenses).toBe(report.totalExpenses)
    expect(totals.finalBalance).toBe(report.finalBalance)
    expect(totals.cotaRate).toBe(0.19)
    expect(totals.cotaAmount).toBe(2_090)
    expect(totals.previousBalance).toBe(1_000)
    expect(totals.tithesTotal).toBe(10_500)
    expect(totals.offeringsTotal).toBe(500)
    // Relatório sem detalhamento (ver buildReport) — nunca vira 0, fica null
    // pra distinguir "sem dado" de "detalhe zerado" (ver
    // specs/financeiro-dashboard-redesign.md).
    expect(totals.offeringsCultoTotal).toBeNull()
    expect(totals.offeringsConstructionTotal).toBeNull()
    expect(totals.offeringsOtherTotal).toBeNull()
    // 12 categorias fixas da planilha + a linha de Cota Orçamentária
    expect(totals.expenseLines).toHaveLength(13)
    expect(totals.expenseLines.at(-1)).toEqual({
      label: 'Cota Orçamentária',
      amount: 2_090,
    })
  })

  it('repassa o detalhamento de ofertas do MonthlyReport quando ele existe (gerado via aggregated_from_services)', () => {
    const report = buildReport({
      generatedFrom: 'aggregated_from_services',
      offeringsCultoTotal: 350,
      offeringsConstructionTotal: 150,
      offeringsOtherTotal: 0,
    })
    const totals = computeEffectiveTotals(report, [])

    expect(totals.offeringsCultoTotal).toBe(350)
    expect(totals.offeringsConstructionTotal).toBe(150)
    expect(totals.offeringsOtherTotal).toBe(0)
  })

  it('agrega WorshipService "ao vivo" (isLive = true) — caso real de fev/2026: dízimos R$10.500 + ofertas R$500 → cota 19% → R$2.090', () => {
    const serviceA = buildService({
      id: 'service-a',
      totalTithes: 6_000,
      offeringsCulto: 200,
      offeringsConstruction: 100,
      offeringsSpecial: 50,
      offeringsMissions: 20,
      totalExpenses: 300,
    })
    const serviceB = buildService({
      id: 'service-b',
      totalTithes: 4_500,
      offeringsCulto: 150,
      offeringsConstruction: 50,
      totalExpenses: 200,
    })

    const totals = computeEffectiveTotals(null, [serviceA, serviceB])

    expect(totals.isLive).toBe(true)
    expect(totals.tithesTotal).toBe(10_500)
    expect(totals.offeringsTotal).toBe(500)
    expect(totals.specialOfferingTotal).toBe(50)
    expect(totals.missionsOfferingTotal).toBe(20)
    // Caminho "ao vivo" sempre tem o detalhamento (soma direta do
    // WorshipService), nunca null.
    expect(totals.offeringsCultoTotal).toBe(350)
    expect(totals.offeringsConstructionTotal).toBe(150)
    expect(totals.offeringsOtherTotal).toBe(0)
    expect(totals.cotaRate).toBe(0.19)
    expect(totals.cotaAmount).toBeCloseTo(2_090)
    expect(totals.totalIncome).toBeCloseTo(11_070)
    expect(totals.totalExpenses).toBeCloseTo(2_590)
    expect(totals.finalBalance).toBeCloseTo(8_480)
    expect(totals.previousBalance).toBe(0)
    expect(totals.expenseLines).toEqual([
      { label: 'Despesas de cultos lançados', amount: 500 },
      { label: 'Cota Orçamentária (prévia)', amount: 2_090 },
    ])
  })

  it('não lança exceção e retorna totais zerados quando não há report nem services', () => {
    const totals = computeEffectiveTotals(null, [])

    expect(totals.isLive).toBe(true)
    expect(totals.totalIncome).toBe(0)
    expect(totals.totalExpenses).toBe(0)
    expect(totals.finalBalance).toBe(0)
    expect(totals.cotaRate).toBe(0.15)
    expect(totals.cotaAmount).toBe(0)
    expect(totals.tithesTotal).toBe(0)
    expect(totals.offeringsTotal).toBe(0)
    expect(totals.specialOfferingTotal).toBe(0)
    expect(totals.missionsOfferingTotal).toBe(0)
    expect(totals.offeringsCultoTotal).toBe(0)
    expect(totals.offeringsConstructionTotal).toBe(0)
    expect(totals.offeringsOtherTotal).toBe(0)
  })
})

describe('getPreviousPeriod', () => {
  it('retorna o mês anterior dentro do mesmo ano', () => {
    expect(getPreviousPeriod(2, 2026)).toEqual({ month: 1, year: 2026 })
  })

  it('vira o ano quando o mês atual é janeiro', () => {
    expect(getPreviousPeriod(1, 2026)).toEqual({ month: 12, year: 2025 })
  })
})

describe('getPreviousYearPeriod', () => {
  it('mantém o mesmo mês e volta um ano — comparativo ano a ano', () => {
    expect(getPreviousYearPeriod(2, 2026)).toEqual({ month: 2, year: 2025 })
  })

  it('funciona também para janeiro e dezembro (não é o mesmo cálculo de mês anterior)', () => {
    expect(getPreviousYearPeriod(1, 2026)).toEqual({ month: 1, year: 2025 })
    expect(getPreviousYearPeriod(12, 2026)).toEqual({ month: 12, year: 2025 })
  })
})

describe('comparativo ano a ano (mesmo mês, ano atual vs. ano anterior)', () => {
  it('calcula o delta percentual corretamente quando o ano anterior tem dado (fevereiro/2026 vs. fevereiro/2025)', () => {
    const currentYearReport = buildReport({
      month: 2,
      year: 2026,
      finalBalance: 5_700,
      totalIncome: 11_070,
    })
    const previousYearReport = buildReport({
      month: 2,
      year: 2025,
      finalBalance: 4_750,
      totalIncome: 9_500,
    })

    const currentTotals = computeEffectiveTotals(currentYearReport, [])
    const previousTotals = computeEffectiveTotals(previousYearReport, [])

    expect(currentTotals.isLive).toBe(false)
    expect(previousTotals.isLive).toBe(false)

    const balanceDelta = calculateDeltaPercent(
      currentTotals.finalBalance,
      previousTotals.finalBalance,
    )
    const incomeDelta = calculateDeltaPercent(
      currentTotals.totalIncome,
      previousTotals.totalIncome,
    )

    expect(balanceDelta).toBeCloseTo(20)
    expect(incomeDelta).toBeCloseTo(16.526315789473685)
  })

  it('não gera Infinity%/NaN% quando não há dado histórico do ano anterior (nem MonthlyReport, nem WorshipService)', () => {
    // Ano anterior sem nenhum lançamento: nem relatório mensal, nem cultos.
    const previousTotals = computeEffectiveTotals(null, [])

    expect(previousTotals.isLive).toBe(true)
    expect(previousTotals.finalBalance).toBe(0)
    expect(previousTotals.totalIncome).toBe(0)

    const currentTotals = computeEffectiveTotals(
      buildReport({ month: 2, year: 2026 }),
      [],
    )

    const balanceDelta = calculateDeltaPercent(
      currentTotals.finalBalance,
      previousTotals.finalBalance,
    )
    const incomeDelta = calculateDeltaPercent(
      currentTotals.totalIncome,
      previousTotals.totalIncome,
    )

    expect(balanceDelta).toBeNull()
    expect(incomeDelta).toBeNull()
    expect(balanceDelta).not.toBe(Infinity)
    expect(Number.isNaN(incomeDelta)).toBe(false)
  })
})
