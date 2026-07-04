import {
  Badge,
  Card,
  CardContent,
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
import { ArrowDown, ArrowUp, Inbox } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { fetchMonthlyReport, fetchWorshipServices } from '../api'
import type { UseMonthlyReportResult } from '../hooks/use-monthly-report'
import { useMonthlyTrend } from '../hooks/use-monthly-trend'
import type { UseWorshipServicesResult } from '../hooks/use-worship-services'
import { previewCotaOrcamentaria } from '../lib/cota-preview'
import { calculateDeltaPercent } from '../lib/delta'
import { formatBRL } from '../lib/money'
import { useFinanceiroUiStore } from '../store'
import type {
  MonthlyReportDto,
  MonthlyReportExpenseBreakdownDto,
  WorshipServiceDto,
} from '../types'
import { TitheRevealList } from './tithe-reveal-list'

const INCOME_COLOR = '#16A34A'
const EXPENSE_COLOR = '#DC2626'
const COMPOSITION_COLORS = ['#2563EB', '#16A34A', '#D97706', '#7C3AED']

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
  const offeringsTotal = services.reduce(
    (sum, service) =>
      sum +
      service.offeringsCulto +
      service.offeringsConstruction +
      service.offeringsOther,
    0,
  )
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
    return <span className="text-xs font-medium text-muted">novo</span>
  }
  const isPositive = delta >= 0
  return (
    <span
      className={
        'flex items-center gap-0.5 text-xs font-medium' +
        (isPositive ? ' text-success' : ' text-danger')
      }
    >
      {isPositive ? (
        <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
      )}
      {Math.abs(delta).toFixed(1)}%
    </span>
  )
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
          <Card key={index}>
            <CardHeader>
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-7 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="flex flex-col gap-2 pt-4">
            {Array.from({ length: 5 }).map((_, index) => (
              // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
              <Skeleton key={index} className="h-5 w-full" />
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col gap-2 pt-4">
            {Array.from({ length: 5 }).map((_, index) => (
              // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
              <Skeleton key={index} className="h-5 w-full" />
            ))}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardContent className="pt-4">
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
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
      <Card>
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
      <Card>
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

  const compositionData = [
    { name: 'Dízimos', value: totals.tithesTotal },
    { name: 'Ofertas', value: totals.offeringsTotal },
    { name: 'Oferta Especial', value: totals.specialOfferingTotal },
    { name: 'Oferta Missões', value: totals.missionsOfferingTotal },
  ].filter((entry) => entry.value > 0)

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

  return (
    <div className="flex flex-col gap-6">
      {totals.isLive ? (
        <Badge variant="warning" className="w-fit">
          Cálculo ao vivo — relatório do mês ainda não fechado
        </Badge>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted">
              Saldo para o mês seguinte
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-xl font-bold text-ink">
              {formatBRL(totals.finalBalance)}
            </span>
            {compareEnabled ? (
              <DeltaIndicator
                current={totals.finalBalance}
                previous={previousTotals.finalBalance}
              />
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted">Total entradas</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-xl font-bold text-ink">
              {formatBRL(totals.totalIncome)}
            </span>
            {compareEnabled ? (
              <DeltaIndicator
                current={totals.totalIncome}
                previous={previousTotals.totalIncome}
              />
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted">Total saídas</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-xl font-bold text-ink">
              {formatBRL(totals.totalExpenses)}
            </span>
            {compareEnabled ? (
              <DeltaIndicator
                current={totals.totalExpenses}
                previous={previousTotals.totalExpenses}
              />
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-sm text-muted">
              Cota orçamentária
            </CardTitle>
            <Badge variant={totals.cotaRate === 0.19 ? 'warning' : 'neutral'}>
              {totals.cotaRate * 100}%
            </Badge>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-xl font-bold text-ink">
              {formatBRL(totals.cotaAmount)}
            </span>
            {compareEnabled ? (
              <DeltaIndicator
                current={totals.cotaAmount}
                previous={previousTotals.cotaAmount}
              />
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Entradas detalhadas</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableBody>
                {incomeLines.map((line) => (
                  <TableRow key={line.label}>
                    <TableCell className="text-ink">{line.label}</TableCell>
                    <TableCell className="text-right font-medium text-ink">
                      {formatBRL(line.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Saídas detalhadas</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableBody>
                {totals.expenseLines.map((line) => (
                  <TableRow key={line.label}>
                    <TableCell className="text-ink">{line.label}</TableCell>
                    <TableCell className="text-right font-medium text-ink">
                      {formatBRL(line.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Entradas x Saídas — últimos 6 meses</CardTitle>
          </CardHeader>
          <CardContent>
            {trend.status === 'loading' ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={trend.points}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E4E4E7"
                  />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    width={80}
                    tickFormatter={(value: number) => formatBRL(value)}
                  />
                  <Tooltip formatter={(value: number) => formatBRL(value)} />
                  <Legend />
                  <Bar
                    dataKey="income"
                    name="Entradas"
                    fill={INCOME_COLOR}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="expense"
                    name="Saídas"
                    fill={EXPENSE_COLOR}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Composição das entradas</CardTitle>
          </CardHeader>
          <CardContent>
            {compositionData.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted">
                Sem dados de composição neste período.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={compositionData}
                    dataKey="value"
                    nameKey="name"
                    outerRadius={90}
                    label
                  >
                    {compositionData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={
                          COMPOSITION_COLORS[index % COMPOSITION_COLORS.length]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => formatBRL(value)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Lançamentos de culto recentes</CardTitle>
        </CardHeader>
        <CardContent>
          {recentServices.length === 0 ? (
            <p className="py-4 text-sm text-muted">
              Nenhum culto lançado neste período.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead className="text-right">Ofertas</TableHead>
                  <TableHead className="text-right">Dízimos</TableHead>
                  <TableHead className="text-right">Despesas</TableHead>
                  <TableHead className="text-right">Líquido</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentServices.map((service) => (
                  <TableRow key={service.id}>
                    <TableCell>
                      {new Date(service.serviceDate).toLocaleDateString(
                        'pt-BR',
                        { timeZone: 'UTC' },
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatBRL(service.totalOfferings)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatBRL(service.totalTithes)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatBRL(service.totalExpenses)}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatBRL(service.netTotal)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Dízimos do culto mais recente
            {mostRecentService
              ? ` (${new Date(mostRecentService.serviceDate).toLocaleDateString('pt-BR', { timeZone: 'UTC' })})`
              : ''}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {mostRecentService ? (
            <TitheRevealList tithes={mostRecentService.tithes} />
          ) : (
            <p className="py-4 text-sm text-muted">
              Nenhum culto lançado neste período.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
