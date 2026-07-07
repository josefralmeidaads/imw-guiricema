import { useEffect, useState } from 'react'

import { fetchMonthlyReport } from '../api'
import { useFinanceiroUiStore } from '../store'

export type FetchStatus = 'loading' | 'success' | 'error'

export interface MonthlyTrendPoint {
  label: string
  income: number
  expense: number
  /** `0` quando o mês ainda não tem `MonthlyReport` fechado (mesma simplificação de `income`/`expense` abaixo) — alimenta o mini-sparkline dos cards de KPI. */
  finalBalance: number
  cotaAmount: number
}

const MONTH_ABBREVIATIONS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
]

function formatLabel(month: number, year: number): string {
  return `${MONTH_ABBREVIATIONS[month - 1]}/${String(year).slice(-2)}`
}

/** Volta `count` pares (mês, ano) terminando em (month, year), do mais antigo para o mais recente. */
function buildPeriods(
  month: number,
  year: number,
  count: number,
): { month: number; year: number }[] {
  const periods: { month: number; year: number }[] = []
  let m = month
  let y = year
  for (let i = 0; i < count; i += 1) {
    periods.unshift({ month: m, year: y })
    m -= 1
    if (m < 1) {
      m = 12
      y -= 1
    }
  }
  return periods
}

export interface UseMonthlyTrendResult {
  points: MonthlyTrendPoint[]
  status: FetchStatus
}

/**
 * Série "Entradas x Saídas — últimos 6 meses" para o gráfico do dashboard.
 * Quando o relatório de algum mês do período é `null` (ainda não fechado),
 * usa `income: 0, expense: 0` para esse ponto — é uma simplificação aceitável
 * para este gráfico secundário (o KPI "ao vivo" do mês corrente já mostra o
 * total agregado dos WorshipService com destaque em outro lugar do dashboard).
 */
export function useMonthlyTrend(
  month: number,
  year: number,
): UseMonthlyTrendResult {
  const [points, setPoints] = useState<MonthlyTrendPoint[]>([])
  const [status, setStatus] = useState<FetchStatus>('loading')
  // Sinal de recarregar após um import de planilha terminar (ver store.ts) —
  // não muda o formato do array retornado, só força um novo fetch.
  const dataVersion = useFinanceiroUiStore((state) => state.dataVersion)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')

    const periods = buildPeriods(month, year, 6)
    Promise.all(
      periods.map((period) => fetchMonthlyReport(period.month, period.year)),
    )
      .then((reports) => {
        if (cancelled) return
        setPoints(
          reports.map((report, index) => {
            const period = periods[index]!
            return {
              label: formatLabel(period.month, period.year),
              income: report?.totalIncome ?? 0,
              expense: report?.totalExpenses ?? 0,
              finalBalance: report?.finalBalance ?? 0,
              cotaAmount: report?.budgetQuoteAmount ?? 0,
            }
          }),
        )
        setStatus('success')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [month, year, dataVersion])

  return { points, status }
}
