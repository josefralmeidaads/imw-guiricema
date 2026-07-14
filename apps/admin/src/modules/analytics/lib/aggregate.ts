import type { AnalyticsSummaryDto } from '../types'

export interface DailyVisitPoint {
  /** `YYYY-MM-DD`, usado só para ordenação — o rótulo exibido é `label`. */
  date: string
  /** `DD/MM`, formato compacto pro eixo X do gráfico de série temporal. */
  label: string
  visitCount: number
  totalTimeSeconds: number
  uniqueVisitorCount: number
}

function formatDayLabel(isoDate: string): string {
  const [, month, day] = isoDate.split('-')
  return `${day}/${month}`
}

/**
 * Agrupa as linhas de `GET /analytics/summary` (uma por combinação
 * userId+path+date) por dia, somando visitas/tempo/visitantes únicos de
 * todos os `path`/usuários daquele dia — alimenta o gráfico "visitas por dia"
 * e os sparklines dos KPIs (mesmo dado, sem call de API extra, ver
 * `modules/escalacoes/components/schedule-summary-cards.tsx`). Ordenado do
 * dia mais antigo para o mais recente.
 */
export function buildDailySeries(
  rows: AnalyticsSummaryDto[],
): DailyVisitPoint[] {
  const byDate = new Map<string, DailyVisitPoint>()
  for (const row of rows) {
    const key = row.date.slice(0, 10)
    const existing = byDate.get(key)
    if (existing) {
      existing.visitCount += row.visitCount
      existing.totalTimeSeconds += row.totalTimeSeconds
      existing.uniqueVisitorCount += row.uniqueVisitorCount ?? 0
    } else {
      byDate.set(key, {
        date: key,
        label: formatDayLabel(key),
        visitCount: row.visitCount,
        totalTimeSeconds: row.totalTimeSeconds,
        uniqueVisitorCount: row.uniqueVisitorCount ?? 0,
      })
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

/** Total de visitas no período (soma de `visitCount` — KPI "Total de visitas"). */
export function sumVisitCount(rows: AnalyticsSummaryDto[]): number {
  return rows.reduce((sum, row) => sum + row.visitCount, 0)
}

/**
 * Visitantes únicos no período (KPI "Visitantes únicos"). `null` por linha
 * (SET ainda não drenado, ver `AnalyticsSummaryDto.uniqueVisitorCount`) conta
 * como `0` aqui — simplificação aceitável para este rollup agregado, mesmo
 * critério de `useMonthlyTrend` no financeiro para relatório ainda não
 * fechado.
 */
export function sumUniqueVisitors(rows: AnalyticsSummaryDto[]): number {
  return rows.reduce((sum, row) => sum + (row.uniqueVisitorCount ?? 0), 0)
}

/**
 * Tempo médio em página (KPI "Tempo médio em página") — soma de
 * `totalTimeSeconds` dividido pela soma de `visitCount` do período. `0`
 * quando não há nenhuma visita (nunca `NaN`/`Infinity`, mesmo critério de
 * `calculateDeltaPercent` no financeiro).
 */
export function averageTimeSeconds(rows: AnalyticsSummaryDto[]): number {
  const totalVisits = sumVisitCount(rows)
  if (totalVisits === 0) return 0
  const totalTime = rows.reduce((sum, row) => sum + row.totalTimeSeconds, 0)
  return totalTime / totalVisits
}
