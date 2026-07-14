import {
  Card,
  CardContent,
  EmptyState,
  ErrorFallback,
  Skeleton,
} from '@imw/ui-kit'
import { Inbox, TrendingUp } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { useThemeStore } from '../../../store/theme.store'
import type { UseAnalyticsSummaryResult } from '../hooks/use-analytics-summary'
import { buildDailySeries } from '../lib/aggregate'
import {
  VISITS_ACCENT_COLOR,
  VISITS_CHART_COLOR_DARK,
  VISITS_CHART_COLOR_LIGHT,
} from '../lib/colors'
import { resolveViewState } from '../lib/view-state'
import { SectionCardHeader } from './section-card-header'

/** Um item já normalizado para o tooltip customizado — nunca depende dos
 * tipos genéricos internos do Recharts (mesmo critério de
 * `modules/financeiro/components/dashboard-section.tsx#ChartTooltipContent`). */
interface ChartTooltipItem {
  name: string
  value: number
}

function ChartTooltipContent({
  active,
  label,
  items,
}: {
  active?: boolean | undefined
  label?: string | undefined
  items: ChartTooltipItem[]
}) {
  if (!active || items.length === 0) return null
  return (
    <div className="min-w-[9rem] rounded-lg border border-border bg-surface/95 px-3 py-2 shadow-lg backdrop-blur-sm">
      {label ? (
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
          {label}
        </p>
      ) : null}
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li
            key={item.name}
            className="flex items-center justify-between gap-3 text-xs"
          >
            <span className="text-ink">{item.name}</span>
            <span className="whitespace-nowrap font-semibold tabular-nums text-ink">
              {item.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export interface VisitsTrendChartProps {
  summary: UseAnalyticsSummaryResult
}

/**
 * Gráfico "Visitas por dia" — série temporal agregada de
 * `GET /analytics/summary` (ver `lib/aggregate.ts#buildDailySeries`). Mesmo
 * dado já usado pelos sparklines dos KPIs (`KpiCardsSection`), sem call de
 * API extra.
 */
export function VisitsTrendChart({ summary }: VisitsTrendChartProps) {
  const theme = useThemeStore((state) => state.theme)
  // Slate (--muted/--border, ver src/index.css) — Recharts não herda `.dark`
  // (SVG/inline style), então o valor por tema é explícito (mesmo critério
  // de `modules/escalacoes/components/schedule-distribution-chart.tsx`).
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0' // --border
  const axisColor = theme === 'dark' ? '#94A3B8' : '#64748B' // --muted
  const barColor =
    theme === 'dark' ? VISITS_CHART_COLOR_DARK : VISITS_CHART_COLOR_LIGHT

  const viewState = resolveViewState(summary.status, summary.rows.length === 0)

  return (
    <Card className="rounded-xl border-border shadow-sm transition hover:shadow-xl">
      <SectionCardHeader
        icon={TrendingUp}
        accentColor={VISITS_ACCENT_COLOR}
        title="Visitas por dia"
        description="Total de visitas registradas por dia no período filtrado."
      />
      <CardContent className="pt-4">
        {viewState === 'skeleton' ? <Skeleton className="h-64 w-full" /> : null}

        {viewState === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar o gráfico"
            description="Ocorreu um erro ao buscar os dados de tráfego do período. Tente novamente."
            onRetry={summary.reload}
          />
        ) : null}

        {viewState === 'empty' ? (
          <EmptyState
            icon={Inbox}
            title="Nenhum dado de tráfego no período selecionado"
          />
        ) : null}

        {viewState === 'ready' ? (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={buildDailySeries(summary.rows)}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={gridColor}
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: axisColor }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12, fill: axisColor }}
                tickLine={false}
                axisLine={false}
                width={40}
              />
              <Tooltip
                cursor={{ fill: 'rgba(100, 116, 139, 0.08)' }}
                content={(tooltipProps) => (
                  <ChartTooltipContent
                    active={tooltipProps.active}
                    label={
                      typeof tooltipProps.label === 'string'
                        ? tooltipProps.label
                        : undefined
                    }
                    items={(tooltipProps.payload ?? []).map((entry) => ({
                      name: 'Visitas',
                      value:
                        typeof entry.value === 'number'
                          ? entry.value
                          : Number(entry.value ?? 0),
                    }))}
                  />
                )}
              />
              <Bar
                dataKey="visitCount"
                name="Visitas"
                fill={barColor}
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : null}
      </CardContent>
    </Card>
  )
}
