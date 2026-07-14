import { Breadcrumbs } from '../../components/breadcrumbs'
import { KpiCardsSection } from './components/kpi-cards-section'
import { PeriodFilter } from './components/period-filter'
import { TopClicksTable } from './components/top-clicks-table'
import { VisitsTrendChart } from './components/visits-trend-chart'
import { useAnalyticsSummary } from './hooks/use-analytics-summary'
import { useTopClicks } from './hooks/use-top-clicks'
import { useAnalyticsUiStore } from './store'

/**
 * `/analytics` — dashboard de tráfego (KPIs + série temporal + mais
 * clicado), restrito a `super_admin` (ver specs/analytics-admin-dashboard.md
 * e apps/admin/src/router.tsx). `useAnalyticsSummary`/`useTopClicks` são
 * chamados uma única vez aqui (não dentro de cada bloco) e passados como
 * props — mesmo padrão de `financeiro-page.tsx` chamando
 * `useWorshipServices`/`useMonthlyReport` uma vez só, evitando 2 fetches
 * duplicados de `GET /analytics/summary` (KPIs e gráfico consomem o MESMO
 * resultado).
 *
 * Cada um dos 3 blocos (KPIs, gráfico, tabela) resolve seu próprio
 * skeleton/empty/erro de forma independente (ver
 * `lib/view-state.ts#resolveViewState`) — trocar o período em
 * `PeriodFilter` dispara os 2 hooks de novo (dependem de `selectedMonth`/
 * `selectedYear`), e cada bloco mostra o skeleton correspondente enquanto
 * recarrega, sem travar a tela inteira.
 */
export function AnalyticsPage() {
  const selectedMonth = useAnalyticsUiStore((state) => state.selectedMonth)
  const selectedYear = useAnalyticsUiStore((state) => state.selectedYear)

  const summary = useAnalyticsSummary(selectedMonth, selectedYear)
  const topClicks = useTopClicks(selectedMonth, selectedYear)

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs
        items={[{ label: 'Painel', href: '/' }, { label: 'Analytics' }]}
      />

      <PeriodFilter />

      <KpiCardsSection
        summary={summary}
        month={selectedMonth}
        year={selectedYear}
      />

      <VisitsTrendChart summary={summary} />

      <TopClicksTable topClicks={topClicks} />
    </div>
  )
}

export default AnalyticsPage
