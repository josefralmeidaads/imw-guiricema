import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorFallback,
  Skeleton,
} from '@imw/ui-kit'
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Eye,
  Inbox,
  type LucideIcon,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'

import { fetchAnalyticsSummary } from '../api'
import type { UseAnalyticsSummaryResult } from '../hooks/use-analytics-summary'
import {
  averageTimeSeconds,
  buildDailySeries,
  sumUniqueVisitors,
  sumVisitCount,
} from '../lib/aggregate'
import {
  TIME_ACCENT_COLOR,
  VISITORS_ACCENT_COLOR,
  VISITS_ACCENT_COLOR,
} from '../lib/colors'
import { calculateDeltaPercent } from '../lib/delta'
import { formatCount } from '../lib/format-count'
import { formatDurationSeconds } from '../lib/format-duration'
import { getPreviousPeriod, monthRange } from '../lib/period'
import { resolveViewState } from '../lib/view-state'
import type { AnalyticsSummaryDto } from '../types'

interface DeltaIndicatorProps {
  current: number
  previous: number
}

/** Mesmo critério visual de `modules/financeiro/components/dashboard-section.tsx#DeltaIndicator`
 * — "novo" quando não há período anterior pra comparar (nunca Infinity%/NaN%). */
function DeltaIndicator({ current, previous }: DeltaIndicatorProps) {
  const delta = calculateDeltaPercent(current, previous)
  if (delta === null) {
    return (
      <span className="rounded-full bg-subtle px-1.5 py-0.5 text-xs font-medium text-muted">
        novo
      </span>
    )
  }
  const isPositive = delta >= 0
  return (
    <span
      className={
        'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-semibold' +
        (isPositive
          ? ' bg-success/10 text-success'
          : ' bg-danger/10 text-danger')
      }
    >
      {isPositive ? (
        <ArrowUp size={12} strokeWidth={2} aria-hidden="true" />
      ) : (
        <ArrowDown size={12} strokeWidth={2} aria-hidden="true" />
      )}
      {Math.abs(delta).toFixed(1)}%
    </span>
  )
}

interface SparklinePoint {
  value: number
}

/** Mini-tendência diária embutida no card — reaproveita a MESMA série diária
 * do período (`buildDailySeries`), sem nenhuma chamada de API extra (mesmo
 * critério de `modules/financeiro/components/dashboard-section.tsx#KpiSparkline`). */
function KpiSparkline({
  data,
  color,
}: {
  data: SparklinePoint[]
  color: string
}) {
  if (data.length < 2) return null
  return (
    <div className="mt-3 h-10 w-full" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 2, right: 0, bottom: 0, left: 0 }}
        >
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.75}
            fill={color}
            fillOpacity={0.15}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

interface KpiCardProps {
  icon: LucideIcon
  accentColor: string
  title: string
  subtitle: string
  valueLabel: string
  delta?: { current: number; previous: number } | undefined
  sparklineData: SparklinePoint[]
}

/** Card de KPI local do módulo — ícone + acento de cor + delta + mini-sparkline,
 * mesma convenção de cada módulo definir o próprio `KpiCard` (ver
 * apps/admin/CLAUDE.md, "Design system" e specs/analytics-admin-dashboard.md —
 * não existe versão genérica em packages/ui-kit, duplicação intencional). */
function KpiCard({
  icon: Icon,
  accentColor,
  title,
  subtitle,
  valueLabel,
  delta,
  sparklineData,
}: KpiCardProps) {
  return (
    <Card
      className="rounded-xl border-t-[3px] border-border shadow-sm transition hover:-translate-y-0.5 hover:shadow-2xl motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      style={{ borderTopColor: accentColor }}
    >
      <CardHeader className="flex-row items-start justify-between gap-2 pb-1">
        <div className="flex items-center gap-2">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
            style={{ backgroundColor: `${accentColor}1F`, color: accentColor }}
          >
            <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <CardTitle className="text-sm font-medium text-muted">
            {title}
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xl font-bold tabular-nums text-ink">
            {valueLabel}
          </span>
          {delta ? (
            <DeltaIndicator current={delta.current} previous={delta.previous} />
          ) : null}
        </div>
        <p className="mt-1 text-xs text-muted">{subtitle}</p>
        <KpiSparkline data={sparklineData} color={accentColor} />
      </CardContent>
    </Card>
  )
}

function KpiCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {Array.from({ length: 3 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <Card key={index} className="rounded-xl">
          <CardHeader>
            <Skeleton className="h-4 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-7 w-24" />
            <Skeleton className="mt-3 h-10 w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export interface KpiCardsSectionProps {
  summary: UseAnalyticsSummaryResult
  month: number
  year: number
}

/**
 * Os 3 KPIs da v1 (ver specs/analytics-admin-dashboard.md): total de visitas,
 * tempo médio em página, visitantes únicos. Delta sempre contra o mês
 * imediatamente anterior (`getPreviousPeriod`) — fetch dedicado, silencioso
 * em caso de erro (o comparativo simplesmente vira "novo"), mesmo padrão de
 * `modules/financeiro/components/dashboard-section.tsx` (fetch do período
 * comparativo isolado do resultado principal).
 */
export function KpiCardsSection({
  summary,
  month,
  year,
}: KpiCardsSectionProps) {
  const [previousRows, setPreviousRows] = useState<AnalyticsSummaryDto[]>([])

  useEffect(() => {
    let cancelled = false
    const previous = getPreviousPeriod(month, year)
    const { from, to } = monthRange(previous.month, previous.year)
    fetchAnalyticsSummary({ from, to })
      .then((data) => {
        if (!cancelled) setPreviousRows(data)
      })
      .catch(() => {
        // Falha ao buscar o período comparativo não derruba os KPIs — só o
        // delta fica indisponível (mostra "novo").
        if (!cancelled) setPreviousRows([])
      })
    return () => {
      cancelled = true
    }
  }, [month, year])

  const viewState = resolveViewState(summary.status, summary.rows.length === 0)

  if (viewState === 'skeleton') return <KpiCardsSkeleton />

  if (viewState === 'error') {
    return (
      <Card className="rounded-xl">
        <ErrorFallback
          title="Não foi possível carregar os indicadores"
          description="Ocorreu um erro ao buscar os dados de tráfego do período. Tente novamente."
          onRetry={summary.reload}
        />
      </Card>
    )
  }

  if (viewState === 'empty') {
    return (
      <Card className="rounded-xl">
        <EmptyState
          icon={Inbox}
          title="Nenhum dado de tráfego no período selecionado"
        />
      </Card>
    )
  }

  const dailySeries = buildDailySeries(summary.rows)

  const totalVisits = sumVisitCount(summary.rows)
  const avgTime = averageTimeSeconds(summary.rows)
  const uniqueVisitors = sumUniqueVisitors(summary.rows)

  const previousTotalVisits = sumVisitCount(previousRows)
  const previousAvgTime = averageTimeSeconds(previousRows)
  const previousUniqueVisitors = sumUniqueVisitors(previousRows)

  const hasPreviousData = previousRows.length > 0

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <KpiCard
        icon={Eye}
        accentColor={VISITS_ACCENT_COLOR}
        title="Total de visitas"
        subtitle="Soma de visitas registradas no período."
        valueLabel={formatCount(totalVisits)}
        delta={
          hasPreviousData
            ? { current: totalVisits, previous: previousTotalVisits }
            : undefined
        }
        sparklineData={dailySeries.map((point) => ({
          value: point.visitCount,
        }))}
      />
      <KpiCard
        icon={Clock}
        accentColor={TIME_ACCENT_COLOR}
        title="Tempo médio em página"
        subtitle="Tempo total em página dividido pelo total de visitas."
        valueLabel={formatDurationSeconds(avgTime)}
        delta={
          hasPreviousData
            ? { current: avgTime, previous: previousAvgTime }
            : undefined
        }
        sparklineData={dailySeries.map((point) => ({
          value:
            point.visitCount > 0
              ? point.totalTimeSeconds / point.visitCount
              : 0,
        }))}
      />
      <KpiCard
        icon={Users}
        accentColor={VISITORS_ACCENT_COLOR}
        title="Visitantes únicos"
        subtitle="Soma de visitantes únicos por dia no período."
        valueLabel={formatCount(uniqueVisitors)}
        delta={
          hasPreviousData
            ? { current: uniqueVisitors, previous: previousUniqueVisitors }
            : undefined
        }
        sparklineData={dailySeries.map((point) => ({
          value: point.uniqueVisitorCount,
        }))}
      />
    </div>
  )
}
