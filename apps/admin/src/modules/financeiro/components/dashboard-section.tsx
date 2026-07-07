import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorFallback,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@imw/ui-kit'
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Equal,
  HandCoins,
  Inbox,
  type LucideIcon,
  Percent,
  PieChart as PieChartIcon,
  Receipt,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Label,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { useThemeStore } from '../../../store/theme.store'
import { fetchMonthlyReport, fetchWorshipServices } from '../api'
import type { UseMonthlyReportResult } from '../hooks/use-monthly-report'
import { useMonthlyTrend } from '../hooks/use-monthly-trend'
import type { UseWorshipServicesResult } from '../hooks/use-worship-services'
import {
  EXPENSE_ACCENT_COLOR,
  getExpenseSliceColor,
  getIncomeSliceColor,
  HIGHLIGHT_ACCENT_COLOR,
  INCOME_ACCENT_COLOR,
  NEUTRAL_ACCENT_COLOR,
} from '../lib/category-colors'
import { previewCotaOrcamentaria } from '../lib/cota-preview'
import { calculateDeltaPercent } from '../lib/delta'
import { formatCount } from '../lib/format-count'
import { formatDateBR, formatMonthYearBR } from '../lib/format-date'
import { formatBRL } from '../lib/money'
import { useFinanceiroUiStore } from '../store'
import type {
  MonthlyReportDto,
  MonthlyReportExpenseBreakdownDto,
  WorshipServiceDto,
} from '../types'
import { TitheRevealList } from './tithe-reveal-list'

const EXPENSE_FIELDS: (keyof MonthlyReportExpenseBreakdownDto)[] = [
  'lightBill',
  'pastoralSubsidy',
  'pastoralCaw',
  'pastoralInss',
  'pastoralGas',
  'pastoralAnuenio11',
  'pastoralExpedient10',
  'missionaryOffering',
  'constructionMaterials',
  'water',
  'internet',
  'others',
]

const EXPENSE_LABELS: Record<keyof MonthlyReportExpenseBreakdownDto, string> = {
  lightBill: 'Luz da Igreja',
  pastoralSubsidy: 'Subsídio Pastoral',
  pastoralCaw: 'CAW Pastor',
  pastoralInss: 'INSS Pastoral',
  pastoralGas: 'Gasolina Pastor',
  pastoralAnuenio11: 'Anuênio Pastor (11%)',
  pastoralExpedient10: 'Expediente Pastor (10%)',
  missionaryOffering: 'Oferta Missionária',
  constructionMaterials: 'Materiais de Construção',
  water: 'Água',
  internet: 'Internet',
  others: 'Outras',
}

export function getPreviousPeriod(
  month: number,
  year: number,
): { month: number; year: number } {
  return month === 1
    ? { month: 12, year: year - 1 }
    : { month: month - 1, year }
}

/** Comparativo "ano a ano" (ver specs/dashboard-financeiro-filtros.md): mesmo mês, ano anterior. */
export function getPreviousYearPeriod(
  month: number,
  year: number,
): { month: number; year: number } {
  return { month, year: year - 1 }
}

interface EffectiveTotals {
  isLive: boolean
  totalIncome: number
  totalExpenses: number
  finalBalance: number
  cotaRate: 0.15 | 0.19
  cotaAmount: number
  previousBalance: number
  tithesTotal: number
  offeringsTotal: number
  specialOfferingTotal: number
  missionsOfferingTotal: number
  /**
   * Detalhamento de `offeringsTotal` (Culto/Construção/Outras) — `null`
   * quando a fonte não tem esse dado (relatório fechado antes do
   * detalhamento existir, ou `generatedFrom: 'manual' | 'imported'`). Nunca
   * tratar `null` como `0`: significa "sem detalhe", não "detalhe zero" (ver
   * apps/api/src/database/entities/monthly-report.entity.ts e
   * specs/financeiro-dashboard-redesign.md). No caminho "ao vivo"
   * (`isLive`), sempre vem preenchido — é a mesma soma que já compõe
   * `offeringsTotal`, calculada direto do WorshipService do mês.
   */
  offeringsCultoTotal: number | null
  offeringsConstructionTotal: number | null
  offeringsOtherTotal: number | null
  expenseLines: { label: string; amount: number }[]
}

/**
 * Quando não existe `MonthlyReport` salvo para o período, agrega os
 * `WorshipService` lançados para exibir um cálculo "ao vivo" (ver
 * specs/dashboard-financeiro-filtros.md). A cota orçamentária ao vivo é só
 * uma prévia (mesma regra de `lib/cota-preview.ts`) — o valor oficial só
 * existe quando o relatório mensal é de fato fechado.
 */
export function computeEffectiveTotals(
  report: MonthlyReportDto | null,
  services: WorshipServiceDto[],
): EffectiveTotals {
  if (report) {
    return {
      isLive: false,
      totalIncome: report.totalIncome,
      totalExpenses: report.totalExpenses,
      finalBalance: report.finalBalance,
      cotaRate: report.budgetQuoteRate,
      cotaAmount: report.budgetQuoteAmount,
      previousBalance: report.previousBalance,
      tithesTotal: report.tithesTotal,
      offeringsTotal: report.offeringsTotal,
      specialOfferingTotal: report.specialOfferingTotal,
      missionsOfferingTotal: report.missionsOfferingTotal,
      offeringsCultoTotal: report.offeringsCultoTotal,
      offeringsConstructionTotal: report.offeringsConstructionTotal,
      offeringsOtherTotal: report.offeringsOtherTotal,
      expenseLines: EXPENSE_FIELDS.map((key) => ({
        label: EXPENSE_LABELS[key],
        amount: report.expenseBreakdown[key],
      })).concat([
        { label: 'Cota Orçamentária', amount: report.budgetQuoteAmount },
      ]),
    }
  }

  const tithesTotal = services.reduce(
    (sum, service) => sum + service.totalTithes,
    0,
  )
  // Detalhamento por subtipo — sempre disponível no caminho "ao vivo" (soma
  // direta do WorshipService, que nunca perde essa granularidade), ao
  // contrário de um MonthlyReport fechado antigo (ver comentário de
  // `EffectiveTotals.offeringsCultoTotal` acima).
  const offeringsCultoTotal = services.reduce(
    (sum, service) => sum + service.offeringsCulto,
    0,
  )
  const offeringsConstructionTotal = services.reduce(
    (sum, service) => sum + service.offeringsConstruction,
    0,
  )
  const offeringsOtherTotal = services.reduce(
    (sum, service) => sum + service.offeringsOther,
    0,
  )
  const offeringsTotal =
    offeringsCultoTotal + offeringsConstructionTotal + offeringsOtherTotal
  const specialOfferingTotal = services.reduce(
    (sum, service) => sum + service.offeringsSpecial,
    0,
  )
  const missionsOfferingTotal = services.reduce(
    (sum, service) => sum + service.offeringsMissions,
    0,
  )
  const serviceExpensesTotal = services.reduce(
    (sum, service) => sum + service.totalExpenses,
    0,
  )
  const cota = previewCotaOrcamentaria(tithesTotal, offeringsTotal)
  const totalIncome =
    tithesTotal + offeringsTotal + specialOfferingTotal + missionsOfferingTotal
  const totalExpenses = serviceExpensesTotal + cota.amount

  return {
    isLive: true,
    totalIncome,
    totalExpenses,
    finalBalance: totalIncome - totalExpenses,
    cotaRate: cota.rate,
    cotaAmount: cota.amount,
    previousBalance: 0,
    tithesTotal,
    offeringsTotal,
    specialOfferingTotal,
    missionsOfferingTotal,
    offeringsCultoTotal,
    offeringsConstructionTotal,
    offeringsOtherTotal,
    expenseLines: [
      { label: 'Despesas de cultos lançados', amount: serviceExpensesTotal },
      { label: 'Cota Orçamentária (prévia)', amount: cota.amount },
    ],
  }
}

function DeltaIndicator({
  current,
  previous,
}: {
  current: number
  previous: number
}) {
  const delta = calculateDeltaPercent(current, previous)
  if (delta === null) {
    return (
      <span className="rounded-full bg-subtle px-1.5 py-0.5 text-xs font-medium text-muted dark:bg-zinc-800 dark:text-zinc-400">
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
          ? ' bg-success/10 text-success dark:bg-emerald-500/15 dark:text-emerald-400'
          : ' bg-danger/10 text-danger dark:bg-rose-500/15 dark:text-rose-400')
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

/** Um item já normalizado para o tooltip customizado — nunca depende dos
 * tipos genéricos internos do Recharts (`Payload<TValue,TName>`), só de
 * campos primitivos que o card de tooltip realmente usa. */
interface ChartTooltipItem {
  name: string
  value: number
  color?: string | undefined
}

/**
 * Tooltip customizado (ver spec `financeiro-dashboard-redesign.md`): mostra
 * valor em BRL e, quando `total` é informado (gráficos de composição),
 * também o percentual da fatia — nunca o tooltip cru do Recharts.
 */
function ChartTooltipContent({
  active,
  label,
  items,
  total,
}: {
  active?: boolean | undefined
  label?: string | undefined
  items: ChartTooltipItem[]
  total?: number | undefined
}) {
  if (!active || items.length === 0) return null
  return (
    <div className="min-w-[11rem] rounded-lg border border-border bg-white/95 px-3 py-2 shadow-lg backdrop-blur-sm dark:border-zinc-700 dark:bg-zinc-900/95">
      {label ? (
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted dark:text-zinc-400">
          {label}
        </p>
      ) : null}
      <ul className="flex flex-col gap-1">
        {items.map((item, index) => {
          const percent = total && total > 0 ? (item.value / total) * 100 : null
          return (
            // eslint-disable-next-line react/no-array-index-key -- payload do Recharts não expõe um id estável por fatia/barra
            <li
              key={`${item.name}-${index}`}
              className="flex items-center justify-between gap-3 text-xs"
            >
              <span className="flex items-center gap-1.5 text-ink dark:text-zinc-300">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                {item.name}
              </span>
              <span className="whitespace-nowrap font-semibold tabular-nums text-ink dark:text-zinc-50">
                {formatBRL(item.value)}
                {percent !== null ? (
                  <span className="ml-1 font-normal text-muted dark:text-zinc-400">
                    ({percent.toFixed(1)}%)
                  </span>
                ) : null}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

interface SparklinePoint {
  value: number
}

/**
 * Mini-tendência dos últimos 6 meses embutida em cada card de KPI (ver
 * referência visual "Remos" na spec) — reaproveita a MESMA série já buscada
 * por `useMonthlyTrend` para o gráfico "Entradas x Saídas", sem nenhuma
 * chamada de API extra.
 */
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
  headerBadge?: React.ReactNode
}

/** Card de KPI padronizado — ícone + acento de cor semântica + delta +
 * mini-sparkline (ver skill `shadcn-dashboard-conventions`, "Cards"). */
function KpiCard({
  icon: Icon,
  accentColor,
  title,
  subtitle,
  valueLabel,
  delta,
  sparklineData,
  headerBadge,
}: KpiCardProps) {
  return (
    <Card
      className="rounded-xl border-t-[3px] border-border shadow-sm transition hover:-translate-y-0.5 hover:shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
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
          <CardTitle className="text-sm font-medium text-muted dark:text-zinc-400">
            {title}
          </CardTitle>
        </div>
        {headerBadge}
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xl font-bold tabular-nums text-ink dark:text-zinc-50">
            {valueLabel}
          </span>
          {delta ? (
            <DeltaIndicator current={delta.current} previous={delta.previous} />
          ) : null}
        </div>
        <p className="mt-1 text-xs text-muted dark:text-zinc-500">{subtitle}</p>
        <KpiSparkline data={sparklineData} color={accentColor} />
      </CardContent>
    </Card>
  )
}

/**
 * Header padronizado de card de dado (tabela ou gráfico) — mesmo badge de
 * ícone que `KpiCard` já usa, mas com um divisor entre o bloco do título e a
 * descrição (ver skill `shadcn-dashboard-conventions`, checklist "Título vs.
 * subtítulo do card").
 */
function SectionCardHeader({
  icon: Icon,
  accentColor,
  title,
  description,
}: {
  icon: LucideIcon
  accentColor: string
  title: string
  description: ReactNode
}) {
  return (
    <CardHeader className="gap-0">
      <div className="flex items-center gap-2 border-b border-border pb-3 dark:border-zinc-800">
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
          style={{ backgroundColor: `${accentColor}1F`, color: accentColor }}
        >
          <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <CardTitle className="text-ink dark:text-zinc-50">{title}</CardTitle>
      </div>
      <CardDescription className="pt-2 dark:text-zinc-400">
        {description}
      </CardDescription>
    </CardHeader>
  )
}

interface TrendChartStat {
  label: string
  value: string
  icon: LucideIcon
  color: string
}

/**
 * Header do card "Entradas x Saídas" — título/descrição à esquerda, caixas de
 * total (6 meses) à direita separadas por borda, inspirado no padrão
 * "Bar Chart - Interactive" do shadcn/ui (referência do usuário). Renderizado
 * como filho direto de `Card`, sem `CardHeader` (que teria padding fixo
 * incompatível com este layout de 2 colunas).
 */
function TrendChartHeader({
  title,
  description,
  stats,
  loading,
}: {
  title: string
  description: ReactNode
  stats: TrendChartStat[]
  loading: boolean
}) {
  return (
    <div className="flex flex-col border-b border-border dark:border-zinc-800 sm:flex-row sm:items-stretch">
      <div className="flex flex-1 flex-col justify-center gap-1 px-6 py-4">
        <CardTitle className="text-ink dark:text-zinc-50">{title}</CardTitle>
        <CardDescription className="dark:text-zinc-400">
          {description}
        </CardDescription>
      </div>
      <div className="flex border-t border-border dark:border-zinc-800 sm:border-t-0">
        {loading
          ? stats.map((stat) => (
              <div
                key={stat.label}
                className="flex flex-1 flex-col justify-center gap-2 border-l border-border px-6 py-4 first:border-l-0 dark:border-zinc-800 sm:min-w-[9rem]"
              >
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-6 w-20" />
              </div>
            ))
          : stats.map((stat) => (
              <div
                key={stat.label}
                className="flex flex-1 flex-col justify-center gap-1 border-l border-border px-6 py-4 first:border-l-0 dark:border-zinc-800 sm:min-w-[9rem]"
              >
                <span className="flex items-center gap-1.5 text-xs text-muted dark:text-zinc-500">
                  <stat.icon
                    size={12}
                    strokeWidth={1.75}
                    style={{ color: stat.color }}
                    aria-hidden="true"
                  />
                  {stat.label}
                </span>
                <span className="text-lg font-bold tabular-nums text-ink dark:text-zinc-50">
                  {stat.value}
                </span>
              </div>
            ))}
      </div>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
          <Card key={index} className="rounded-xl">
            <CardHeader>
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-7 w-32" />
              <Skeleton className="mt-3 h-10 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="rounded-xl dark:border-zinc-800 dark:bg-zinc-900">
          <CardContent className="flex flex-col gap-2 pt-4">
            {Array.from({ length: 5 }).map((_, index) => (
              // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
              <Skeleton key={index} className="h-5 w-full" />
            ))}
          </CardContent>
        </Card>
        <Card className="rounded-xl dark:border-zinc-800 dark:bg-zinc-900">
          <CardContent className="flex flex-col gap-2 pt-4">
            {Array.from({ length: 5 }).map((_, index) => (
              // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
              <Skeleton key={index} className="h-5 w-full" />
            ))}
          </CardContent>
        </Card>
      </div>
      <Card className="rounded-xl dark:border-zinc-800 dark:bg-zinc-900">
        <CardContent className="pt-4">
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="rounded-xl dark:border-zinc-800 dark:bg-zinc-900">
          <CardContent className="pt-4">
            <Skeleton className="h-64 w-full" />
          </CardContent>
        </Card>
        <Card className="rounded-xl dark:border-zinc-800 dark:bg-zinc-900">
          <CardContent className="pt-4">
            <Skeleton className="h-64 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

interface DashboardSectionProps {
  services: UseWorshipServicesResult
  report: UseMonthlyReportResult
}

/** Aba "Visão geral" — KPIs, breakdowns, tendência de 6 meses e dízimos do culto mais recente. */
export function DashboardSection({ services, report }: DashboardSectionProps) {
  const selectedMonth = useFinanceiroUiStore((state) => state.selectedMonth)
  const selectedYear = useFinanceiroUiStore((state) => state.selectedYear)
  const comparisonMode = useFinanceiroUiStore((state) => state.comparisonMode)
  // Sinal de recarregar após um import de planilha terminar (ver store.ts) —
  // força o refetch do período comparativo abaixo sem precisar de F5.
  const dataVersion = useFinanceiroUiStore((state) => state.dataVersion)
  const compareEnabled = comparisonMode !== 'none'
  // Contraste dos gráficos Recharts em dark mode (grid/eixos/legenda não
  // herdam `dark:` do Tailwind — são atributos SVG/inline style do próprio
  // Recharts, ver skill `shadcn-dashboard-conventions`).
  const theme = useThemeStore((state) => state.theme)
  const chartAxisColor = theme === 'dark' ? '#A1A1AA' : '#52525B'
  const chartGridColor = theme === 'dark' ? '#3F3F46' : '#E4E4E7'

  const { month: comparedMonth, year: comparedYear } =
    comparisonMode === 'previous_year'
      ? getPreviousYearPeriod(selectedMonth, selectedYear)
      : getPreviousPeriod(selectedMonth, selectedYear)

  const [previousReport, setPreviousReport] = useState<MonthlyReportDto | null>(
    null,
  )
  const [previousServices, setPreviousServices] = useState<WorshipServiceDto[]>(
    [],
  )

  useEffect(() => {
    if (!compareEnabled) {
      setPreviousReport(null)
      setPreviousServices([])
      return
    }
    let cancelled = false
    Promise.all([
      fetchMonthlyReport(comparedMonth, comparedYear),
      fetchWorshipServices(comparedMonth, comparedYear),
    ])
      .then(([reportData, servicesData]) => {
        if (cancelled) return
        setPreviousReport(reportData)
        setPreviousServices(servicesData)
      })
      .catch(() => {
        // Falha ao buscar o período comparativo não deve derrubar o dashboard
        // inteiro — só o comparativo fica indisponível (mostra "novo").
      })
    return () => {
      cancelled = true
    }
  }, [compareEnabled, comparedMonth, comparedYear, dataVersion])

  const trend = useMonthlyTrend(selectedMonth, selectedYear)

  const isLoading = services.status === 'loading' || report.status === 'loading'
  const isError = services.status === 'error' || report.status === 'error'
  const isEmpty =
    services.status === 'success' &&
    report.status === 'success' &&
    services.services.length === 0 &&
    report.report === null

  if (isError) {
    return (
      <Card className="rounded-xl dark:border-zinc-800 dark:bg-zinc-900">
        <ErrorFallback
          title="Não foi possível carregar o dashboard"
          description="Ocorreu um erro ao buscar os dados financeiros do período. Tente novamente."
          onRetry={() => {
            services.reload()
            report.reload()
          }}
        />
      </Card>
    )
  }

  if (isLoading) {
    return <DashboardSkeleton />
  }

  if (isEmpty) {
    return (
      <Card className="rounded-xl dark:border-zinc-800 dark:bg-zinc-900">
        <EmptyState
          icon={Inbox}
          title="Nenhum lançamento neste período"
          description="Lance um culto ou um relatório mensal para este mês para ver o dashboard preenchido."
        />
      </Card>
    )
  }

  const totals = computeEffectiveTotals(report.report, services.services)
  const previousTotals = computeEffectiveTotals(
    previousReport,
    previousServices,
  )
  const periodLabel = formatMonthYearBR(selectedMonth, selectedYear)

  // Detalha "Ofertas" em Culto/Construção/Outras quando o dado existe (ver
  // `EffectiveTotals.offeringsCultoTotal`) — relatórios fechados antes desse
  // detalhamento existir (ou gerados de forma manual/importada) continuam
  // mostrando só a fatia combinada "Ofertas", sem quebrar (nunca tratar
  // `null` como `0`).
  const hasOfferingsBreakdown =
    totals.offeringsCultoTotal !== null &&
    totals.offeringsConstructionTotal !== null &&
    totals.offeringsOtherTotal !== null
  const offeringsEntries = hasOfferingsBreakdown
    ? [
        { name: 'Ofertas de Culto', value: totals.offeringsCultoTotal ?? 0 },
        {
          name: 'Ofertas Construção e Reforma',
          value: totals.offeringsConstructionTotal ?? 0,
        },
        { name: 'Ofertas Outras', value: totals.offeringsOtherTotal ?? 0 },
      ]
    : [{ name: 'Ofertas', value: totals.offeringsTotal }]

  const compositionData = [
    { name: 'Dízimos', value: totals.tithesTotal },
    ...offeringsEntries,
    { name: 'Oferta Especial', value: totals.specialOfferingTotal },
    { name: 'Oferta Missões', value: totals.missionsOfferingTotal },
  ].filter((entry) => entry.value > 0)

  const expenseCompositionData = totals.expenseLines.filter(
    (line) => line.amount > 0,
  )

  const incomeLines = [
    { label: 'Saldo Anterior', amount: totals.previousBalance },
    { label: 'Dízimos', amount: totals.tithesTotal },
    { label: 'Ofertas', amount: totals.offeringsTotal },
    { label: 'Oferta Especial', amount: totals.specialOfferingTotal },
    { label: 'Oferta Missões', amount: totals.missionsOfferingTotal },
  ]

  const recentServices = [...services.services]
    .sort(
      (a, b) =>
        new Date(b.serviceDate).getTime() - new Date(a.serviceDate).getTime(),
    )
    .slice(0, 5)

  const mostRecentService = recentServices[0] ?? null

  // Mini-sparklines dos cards de KPI: reaproveita a série de 6 meses já
  // buscada por `useMonthlyTrend`, substituindo só o último ponto (mês
  // selecionado) pelo total "ao vivo" já calculado acima quando o relatório
  // do mês ainda não foi fechado — sem isso, o sparkline cairia pra zero no
  // último ponto e destoaria do KPI ao lado (ver `computeEffectiveTotals`).
  const trendReady = trend.status === 'success' && trend.points.length > 1
  function withLiveOverride(
    points: SparklinePoint[],
    liveValue: number,
  ): SparklinePoint[] {
    if (!totals.isLive || points.length === 0) return points
    return [...points.slice(0, -1), { value: liveValue }]
  }
  const balanceSparkline = trendReady
    ? withLiveOverride(
        trend.points.map((point) => ({ value: point.finalBalance })),
        totals.finalBalance,
      )
    : []
  const incomeSparkline = trendReady
    ? withLiveOverride(
        trend.points.map((point) => ({ value: point.income })),
        totals.totalIncome,
      )
    : []
  const expenseSparkline = trendReady
    ? withLiveOverride(
        trend.points.map((point) => ({ value: point.expense })),
        totals.totalExpenses,
      )
    : []
  const cotaSparkline = trendReady
    ? withLiveOverride(
        trend.points.map((point) => ({ value: point.cotaAmount })),
        totals.cotaAmount,
      )
    : []

  const sixMonthIncomeTotal = trend.points.reduce(
    (sum, point) => sum + point.income,
    0,
  )
  const sixMonthExpenseTotal = trend.points.reduce(
    (sum, point) => sum + point.expense,
    0,
  )

  const trendInsight = (() => {
    if (!trendReady) return null
    const last = trend.points.at(-1)
    const previous = trend.points.at(-2)
    if (!last || !previous) return null
    const delta = calculateDeltaPercent(last.income, previous.income)
    if (delta === null) return null
    return { delta, isPositive: delta >= 0 }
  })()

  return (
    <div className="flex flex-col gap-6">
      {totals.isLive ? (
        <Badge variant="warning" className="w-fit">
          Cálculo ao vivo — relatório do mês ainda não fechado
        </Badge>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          icon={Wallet}
          accentColor={NEUTRAL_ACCENT_COLOR}
          title="Saldo para o mês seguinte"
          subtitle={`Entradas − saídas de ${periodLabel}.`}
          valueLabel={formatBRL(totals.finalBalance)}
          delta={
            compareEnabled
              ? {
                  current: totals.finalBalance,
                  previous: previousTotals.finalBalance,
                }
              : undefined
          }
          sparklineData={balanceSparkline}
        />
        <KpiCard
          icon={TrendingUp}
          accentColor={INCOME_ACCENT_COLOR}
          title="Total entradas"
          subtitle={`Dízimos + ofertas de ${periodLabel}.`}
          valueLabel={formatBRL(totals.totalIncome)}
          delta={
            compareEnabled
              ? {
                  current: totals.totalIncome,
                  previous: previousTotals.totalIncome,
                }
              : undefined
          }
          sparklineData={incomeSparkline}
        />
        <KpiCard
          icon={TrendingDown}
          accentColor={EXPENSE_ACCENT_COLOR}
          title="Total saídas"
          subtitle={`Despesas administrativas + Cota de ${periodLabel}.`}
          valueLabel={formatBRL(totals.totalExpenses)}
          delta={
            compareEnabled
              ? {
                  current: totals.totalExpenses,
                  previous: previousTotals.totalExpenses,
                }
              : undefined
          }
          sparklineData={expenseSparkline}
        />
        <KpiCard
          icon={Percent}
          accentColor={HIGHLIGHT_ACCENT_COLOR}
          title="Cota orçamentária"
          subtitle="Sobre dízimos + ofertas: acima de R$10.000 aplica 19%, senão 15%."
          valueLabel={formatBRL(totals.cotaAmount)}
          delta={
            compareEnabled
              ? {
                  current: totals.cotaAmount,
                  previous: previousTotals.cotaAmount,
                }
              : undefined
          }
          sparklineData={cotaSparkline}
          headerBadge={
            <Badge variant={totals.cotaRate === 0.19 ? 'warning' : 'neutral'}>
              {totals.cotaRate * 100}%
            </Badge>
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="rounded-xl border-border shadow-sm transition hover:shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          <SectionCardHeader
            icon={TrendingUp}
            accentColor={INCOME_ACCENT_COLOR}
            title="Entradas Detalhadas"
            description={`Composição das entradas de ${periodLabel}.`}
          />
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow className="dark:border-zinc-800">
                  <TableHead className="dark:text-zinc-500">Entradas</TableHead>
                  <TableHead className="text-right dark:text-zinc-500">
                    Valor R$
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {incomeLines.map((line) => (
                  <TableRow
                    key={line.label}
                    className="dark:border-zinc-800 dark:hover:bg-zinc-800/50"
                  >
                    <TableCell className="text-ink dark:text-zinc-300">
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: getIncomeSliceColor(line.label),
                          }}
                          aria-hidden="true"
                        />
                        {line.label}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums text-ink dark:text-zinc-50">
                      {formatBRL(line.amount)}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 border-border font-semibold dark:border-zinc-700">
                  <TableCell className="flex items-center gap-1.5 text-ink dark:text-zinc-50">
                    <Equal size={14} strokeWidth={1.75} aria-hidden="true" />
                    Total
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-ink dark:text-zinc-50">
                    {formatBRL(
                      incomeLines.reduce((sum, line) => sum + line.amount, 0),
                    )}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
          <CardFooter className="flex items-center gap-1.5 border-t border-border pt-3 text-sm font-medium text-ink dark:border-zinc-800 dark:text-zinc-200">
            <TrendingUp
              size={14}
              strokeWidth={1.75}
              className="text-success dark:text-emerald-400"
              aria-hidden="true"
            />
            Total de entradas:{' '}
            {formatBRL(incomeLines.reduce((sum, line) => sum + line.amount, 0))}
          </CardFooter>
        </Card>
        <Card className="rounded-xl border-border shadow-sm transition hover:shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          <SectionCardHeader
            icon={TrendingDown}
            accentColor={EXPENSE_ACCENT_COLOR}
            title="Saídas Detalhadas"
            description={`Despesas administrativas + Cota Orçamentária de ${periodLabel}.`}
          />
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow className="dark:border-zinc-800">
                  <TableHead className="dark:text-zinc-500">Despesas</TableHead>
                  <TableHead className="text-right dark:text-zinc-500">
                    Valor R$
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {totals.expenseLines.map((line, index) => (
                  <TableRow
                    key={line.label}
                    className="dark:border-zinc-800 dark:hover:bg-zinc-800/50"
                  >
                    <TableCell className="text-ink dark:text-zinc-300">
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: getExpenseSliceColor(
                              line.label,
                              index,
                              totals.expenseLines.length,
                            ),
                          }}
                          aria-hidden="true"
                        />
                        {line.label}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums text-ink dark:text-zinc-50">
                      {formatBRL(line.amount)}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="border-t-2 border-border font-semibold dark:border-zinc-700">
                  <TableCell className="flex items-center gap-1.5 text-ink dark:text-zinc-50">
                    <Equal size={14} strokeWidth={1.75} aria-hidden="true" />
                    Total
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-ink dark:text-zinc-50">
                    {formatBRL(
                      totals.expenseLines.reduce(
                        (sum, line) => sum + line.amount,
                        0,
                      ),
                    )}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
          <CardFooter className="flex items-center gap-1.5 border-t border-border pt-3 text-sm font-medium text-ink dark:border-zinc-800 dark:text-zinc-200">
            <TrendingDown
              size={14}
              strokeWidth={1.75}
              className="text-danger dark:text-rose-400"
              aria-hidden="true"
            />
            Total de saídas:{' '}
            {formatBRL(
              totals.expenseLines.reduce((sum, line) => sum + line.amount, 0),
            )}
          </CardFooter>
        </Card>
      </div>

      <Card className="rounded-xl border-border shadow-sm transition hover:shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <TrendChartHeader
          title="Entradas x Saídas — últimos 6 meses"
          description={
            <>
              Comparativo mensal a partir dos relatórios fechados, terminando em{' '}
              {periodLabel}.
            </>
          }
          loading={trend.status === 'loading'}
          stats={[
            {
              label: 'Total entradas',
              value: formatBRL(sixMonthIncomeTotal),
              icon: TrendingUp,
              color: INCOME_ACCENT_COLOR,
            },
            {
              label: 'Total saídas',
              value: formatBRL(sixMonthExpenseTotal),
              icon: TrendingDown,
              color: EXPENSE_ACCENT_COLOR,
            },
          ]}
        />
        <CardContent>
          {trend.status === 'loading' ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={trend.points}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={chartGridColor}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: chartAxisColor }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: chartAxisColor }}
                  width={80}
                  tickFormatter={(value: number) => formatBRL(value)}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(113, 113, 122, 0.08)' }}
                  content={(tooltipProps) => (
                    <ChartTooltipContent
                      active={tooltipProps.active}
                      label={
                        typeof tooltipProps.label === 'string'
                          ? tooltipProps.label
                          : undefined
                      }
                      items={(tooltipProps.payload ?? []).map((entry) => ({
                        name:
                          typeof entry.name === 'string'
                            ? entry.name
                            : String(entry.name ?? ''),
                        value:
                          typeof entry.value === 'number'
                            ? entry.value
                            : Number(entry.value ?? 0),
                        color: entry.color,
                      }))}
                    />
                  )}
                />
                <Legend
                  iconType="circle"
                  wrapperStyle={{ fontSize: 12, color: chartAxisColor }}
                />
                <Bar
                  dataKey="income"
                  name="Entradas"
                  fill={INCOME_ACCENT_COLOR}
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="expense"
                  name="Saídas"
                  fill={EXPENSE_ACCENT_COLOR}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
        {trendInsight ? (
          <CardFooter className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border pt-3 dark:border-zinc-800">
            <p className="flex items-center gap-1 text-sm font-medium text-ink dark:text-zinc-200">
              {trendInsight.isPositive ? (
                <TrendingUp
                  size={14}
                  strokeWidth={1.75}
                  className="text-success dark:text-emerald-400"
                  aria-hidden="true"
                />
              ) : (
                <TrendingDown
                  size={14}
                  strokeWidth={1.75}
                  className="text-danger dark:text-rose-400"
                  aria-hidden="true"
                />
              )}
              {trendInsight.isPositive ? 'Alta' : 'Queda'} de{' '}
              {Math.abs(trendInsight.delta).toFixed(1)}% nas entradas em relação
              ao mês anterior
            </p>
            <span className="text-muted dark:text-zinc-600" aria-hidden="true">
              •
            </span>
            <p className="flex items-center gap-1 text-xs text-muted dark:text-zinc-500">
              <Calendar size={12} strokeWidth={1.75} aria-hidden="true" />
              {trend.points[0]?.label} – {trend.points.at(-1)?.label}
            </p>
          </CardFooter>
        ) : null}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="rounded-xl border-border shadow-sm transition hover:shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          <SectionCardHeader
            icon={PieChartIcon}
            accentColor={INCOME_ACCENT_COLOR}
            title="Composição das Entradas"
            description={`Proporção de cada fonte de entrada em ${periodLabel}.`}
          />
          <CardContent>
            {compositionData.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted dark:text-zinc-500">
                Sem dados de composição neste período.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={compositionData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={2}
                  >
                    {compositionData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={getIncomeSliceColor(entry.name)}
                      />
                    ))}
                    <Label
                      position="center"
                      content={(labelProps) => {
                        const viewBox = labelProps.viewBox
                        const cx =
                          viewBox && 'cx' in viewBox ? viewBox.cx : undefined
                        const cy =
                          viewBox && 'cy' in viewBox ? viewBox.cy : undefined
                        if (cx === undefined || cy === undefined) return null
                        return (
                          <text x={cx} y={cy} textAnchor="middle">
                            <tspan
                              x={cx}
                              dy="-0.4em"
                              className="fill-ink text-base font-bold dark:fill-zinc-50"
                            >
                              {formatBRL(totals.totalIncome)}
                            </tspan>
                            <tspan
                              x={cx}
                              dy="1.4em"
                              className="fill-muted text-xs dark:fill-zinc-500"
                            >
                              Total
                            </tspan>
                          </text>
                        )
                      }}
                    />
                  </Pie>
                  <Tooltip
                    content={(tooltipProps) => (
                      <ChartTooltipContent
                        active={tooltipProps.active}
                        total={totals.totalIncome}
                        items={(tooltipProps.payload ?? []).map((entry) => ({
                          name:
                            typeof entry.name === 'string'
                              ? entry.name
                              : String(entry.name ?? ''),
                          value:
                            typeof entry.value === 'number'
                              ? entry.value
                              : Number(entry.value ?? 0),
                          color: entry.color,
                        }))}
                      />
                    )}
                  />
                  <Legend
                    iconType="circle"
                    wrapperStyle={{ fontSize: 12, color: chartAxisColor }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border shadow-sm transition hover:shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          <SectionCardHeader
            icon={PieChartIcon}
            accentColor={EXPENSE_ACCENT_COLOR}
            title="Composição das Saídas"
            description={
              <>
                Proporção de cada categoria de despesa (destaque em dourado para
                a Cota Orçamentária) em {periodLabel}.
              </>
            }
          />
          <CardContent>
            {expenseCompositionData.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted dark:text-zinc-500">
                Sem dados de composição neste período.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={expenseCompositionData}
                    dataKey="amount"
                    nameKey="label"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={2}
                  >
                    {expenseCompositionData.map((entry, index) => (
                      <Cell
                        key={entry.label}
                        fill={getExpenseSliceColor(
                          entry.label,
                          index,
                          expenseCompositionData.length,
                        )}
                      />
                    ))}
                    <Label
                      position="center"
                      content={(labelProps) => {
                        const viewBox = labelProps.viewBox
                        const cx =
                          viewBox && 'cx' in viewBox ? viewBox.cx : undefined
                        const cy =
                          viewBox && 'cy' in viewBox ? viewBox.cy : undefined
                        if (cx === undefined || cy === undefined) return null
                        return (
                          <text x={cx} y={cy} textAnchor="middle">
                            <tspan
                              x={cx}
                              dy="-0.4em"
                              className="fill-ink text-base font-bold dark:fill-zinc-50"
                            >
                              {formatBRL(totals.totalExpenses)}
                            </tspan>
                            <tspan
                              x={cx}
                              dy="1.4em"
                              className="fill-muted text-xs dark:fill-zinc-500"
                            >
                              Total
                            </tspan>
                          </text>
                        )
                      }}
                    />
                  </Pie>
                  <Tooltip
                    content={(tooltipProps) => (
                      <ChartTooltipContent
                        active={tooltipProps.active}
                        total={totals.totalExpenses}
                        items={(tooltipProps.payload ?? []).map((entry) => ({
                          name:
                            typeof entry.name === 'string'
                              ? entry.name
                              : String(entry.name ?? ''),
                          value:
                            typeof entry.value === 'number'
                              ? entry.value
                              : Number(entry.value ?? 0),
                          color: entry.color,
                        }))}
                      />
                    )}
                  />
                  <Legend
                    iconType="circle"
                    wrapperStyle={{ fontSize: 12, color: chartAxisColor }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-xl border-border shadow-sm transition hover:shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <SectionCardHeader
          icon={Receipt}
          accentColor={NEUTRAL_ACCENT_COLOR}
          title="Lançamentos de Culto Recentes"
          description={
            <>
              Mostrando os {formatCount(recentServices.length)} mais recentes de{' '}
              {formatCount(services.services.length)} cultos lançados em{' '}
              {periodLabel}.
            </>
          }
        />
        <CardContent>
          {recentServices.length === 0 ? (
            <p className="py-4 text-sm text-muted dark:text-zinc-500">
              Nenhum culto lançado neste período.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="dark:border-zinc-800">
                  <TableHead className="dark:text-zinc-400">Data</TableHead>
                  <TableHead className="text-right dark:text-zinc-400">
                    Ofertas
                  </TableHead>
                  <TableHead className="text-right dark:text-zinc-400">
                    Dízimos
                  </TableHead>
                  <TableHead className="text-right dark:text-zinc-400">
                    Despesas
                  </TableHead>
                  <TableHead className="text-right dark:text-zinc-400">
                    Líquido
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentServices.map((service) => (
                  <TableRow
                    key={service.id}
                    className="dark:border-zinc-800 dark:hover:bg-zinc-800/50"
                  >
                    <TableCell className="dark:text-zinc-300">
                      {formatDateBR(service.serviceDate)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums dark:text-zinc-300">
                      {formatBRL(service.totalOfferings)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums dark:text-zinc-300">
                      {formatBRL(service.totalTithes)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums dark:text-zinc-300">
                      {formatBRL(service.totalExpenses)}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-ink dark:text-zinc-50">
                      {formatBRL(service.netTotal)}
                    </TableCell>
                  </TableRow>
                ))}
                {recentServices.length > 0 ? (
                  <TableRow className="border-t-2 border-border font-semibold dark:border-zinc-700">
                    <TableCell className="flex items-center gap-1.5 text-ink dark:text-zinc-50">
                      <Equal size={14} strokeWidth={1.75} aria-hidden="true" />
                      Total
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-ink dark:text-zinc-50">
                      {formatBRL(
                        recentServices.reduce(
                          (sum, service) => sum + service.totalOfferings,
                          0,
                        ),
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-ink dark:text-zinc-50">
                      {formatBRL(
                        recentServices.reduce(
                          (sum, service) => sum + service.totalTithes,
                          0,
                        ),
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-ink dark:text-zinc-50">
                      {formatBRL(
                        recentServices.reduce(
                          (sum, service) => sum + service.totalExpenses,
                          0,
                        ),
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-ink dark:text-zinc-50">
                      {formatBRL(
                        recentServices.reduce(
                          (sum, service) => sum + service.netTotal,
                          0,
                        ),
                      )}
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {recentServices.length > 0 ? (
          <CardFooter className="flex items-center gap-1.5 border-t border-border pt-3 text-sm font-medium text-ink dark:border-zinc-800 dark:text-zinc-200">
            <Wallet size={14} strokeWidth={1.75} aria-hidden="true" />
            Total líquido no período mostrado:{' '}
            {formatBRL(
              recentServices.reduce(
                (sum, service) => sum + service.netTotal,
                0,
              ),
            )}
          </CardFooter>
        ) : null}
      </Card>

      <Card className="rounded-xl border-border shadow-sm transition hover:shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <SectionCardHeader
          icon={HandCoins}
          accentColor={INCOME_ACCENT_COLOR}
          title={`Dízimos do Culto Mais Recente${mostRecentService ? ` (${formatDateBR(mostRecentService.serviceDate)})` : ''}`}
          description={
            mostRecentService
              ? `${formatCount(mostRecentService.tithes.length)} dizimista(s) lançado(s) neste culto — nomes ocultos por padrão.`
              : 'Nenhum culto lançado neste período.'
          }
        />
        <CardContent>
          {mostRecentService ? (
            <TitheRevealList tithes={mostRecentService.tithes} />
          ) : (
            <p className="py-4 text-sm text-muted dark:text-zinc-500">
              Nenhum culto lançado neste período.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
