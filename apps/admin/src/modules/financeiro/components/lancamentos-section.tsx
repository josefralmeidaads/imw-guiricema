import { FileText, Inbox, Pencil, Trash2, Upload } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorFallback,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@imw/ui-kit'
import type { UseWorshipServicesResult } from '../hooks/use-worship-services'
import type { UseMonthlyReportResult } from '../hooks/use-monthly-report'
import { formatBRL } from '../lib/money'
import { useFinanceiroUiStore, type LancamentosSubTab } from '../store'

const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

function CultosTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 3 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <TableRow key={index}>
          {Array.from({ length: 7 }).map((__, cellIndex) => (
            // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
            <TableCell key={cellIndex}>
              <Skeleton className="h-4 w-16" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  )
}

interface LancamentosSectionProps {
  services: UseWorshipServicesResult
  report: UseMonthlyReportResult
}

/** Aba "Lançamentos" — Formulário A (cultos) e Formulário B (relatórios mensais), ver specs/lancamento-manual-financeiro.md. */
export function LancamentosSection({ services, report }: LancamentosSectionProps) {
  const lancamentosSubTab = useFinanceiroUiStore((state) => state.lancamentosSubTab)
  const setLancamentosSubTab = useFinanceiroUiStore((state) => state.setLancamentosSubTab)

  const openCreateCulto = useFinanceiroUiStore((state) => state.openCreateCulto)
  const openEditCulto = useFinanceiroUiStore((state) => state.openEditCulto)
  const requestDeleteCulto = useFinanceiroUiStore((state) => state.requestDeleteCulto)

  const openCreateRelatorio = useFinanceiroUiStore((state) => state.openCreateRelatorio)
  const openEditRelatorio = useFinanceiroUiStore((state) => state.openEditRelatorio)
  const requestDeleteRelatorio = useFinanceiroUiStore((state) => state.requestDeleteRelatorio)

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Lançamentos</h2>
          <p className="text-sm text-muted">
            Lance cultos e relatórios mensais manualmente — mesma regra de validação da importação de planilha.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled
            title="Em breve"
            className="flex items-center gap-2 rounded-sm border border-border bg-surface px-4 py-2.5 text-sm font-medium text-muted opacity-50"
          >
            <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
            Importar planilha
          </button>
          <Button type="button" onClick={openCreateCulto}>
            Lançamento de Culto
          </Button>
          <Button type="button" variant="secondary" onClick={openCreateRelatorio}>
            Relatório Mensal
          </Button>
        </div>
      </div>

      <Tabs value={lancamentosSubTab} onValueChange={(value) => setLancamentosSubTab(value as LancamentosSubTab)}>
        <TabsList>
          <TabsTrigger value="cultos">Cultos</TabsTrigger>
          <TabsTrigger value="relatorios">Relatórios mensais</TabsTrigger>
        </TabsList>
      </Tabs>

      {lancamentosSubTab === 'cultos' ? (
        <Card>
          {services.status === 'error' ? (
            <ErrorFallback
              title="Não foi possível carregar os cultos"
              description="Ocorreu um erro ao buscar os lançamentos de culto deste período. Tente novamente."
              onRetry={services.reload}
            />
          ) : services.status === 'success' && services.services.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="Nenhum culto lançado neste período"
              description="Lance o primeiro culto deste mês para começar a preencher o dashboard."
              action={
                <Button type="button" onClick={openCreateCulto}>
                  Lançar culto
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Origem</TableHead>
                  <TableHead className="text-right">Ofertas</TableHead>
                  <TableHead className="text-right">Dízimos</TableHead>
                  <TableHead className="text-right">Despesas</TableHead>
                  <TableHead className="text-right">Líquido</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              {services.status === 'loading' ? (
                <CultosTableSkeleton />
              ) : (
                <TableBody>
                  {services.services.map((service) => (
                    <TableRow key={service.id}>
                      <TableCell>{new Date(service.serviceDate).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</TableCell>
                      <TableCell>
                        <Badge variant={service.importJobId ? 'info' : 'neutral'}>
                          {service.importJobId ? 'Planilha' : 'Manual'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{formatBRL(service.totalOfferings)}</TableCell>
                      <TableCell className="text-right">{formatBRL(service.totalTithes)}</TableCell>
                      <TableCell className="text-right">{formatBRL(service.totalExpenses)}</TableCell>
                      <TableCell className="text-right font-semibold">{formatBRL(service.netTotal)}</TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditCulto(service)}
                            aria-label="Editar lançamento de culto"
                            className="flex h-8 w-8 items-center justify-center rounded-sm border border-border text-ink transition-colors hover:bg-subtle"
                          >
                            <Pencil size={18} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDeleteCulto(service)}
                            aria-label="Excluir lançamento de culto"
                            className="flex h-8 w-8 items-center justify-center rounded-sm border border-border text-ink transition-colors hover:border-danger/40 hover:bg-danger/10 hover:text-danger"
                          >
                            <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              )}
            </Table>
          )}
        </Card>
      ) : (
        <Card>
          {report.status === 'error' ? (
            <ErrorFallback
              title="Não foi possível carregar o relatório mensal"
              description="Ocorreu um erro ao buscar o relatório deste período. Tente novamente."
              onRetry={report.reload}
            />
          ) : report.status === 'loading' ? (
            <div className="flex flex-col gap-2 p-4">
              {Array.from({ length: 2 }).map((_, index) => (
                // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
                <Skeleton key={index} className="h-10 w-full" />
              ))}
            </div>
          ) : report.report === null ? (
            <EmptyState
              icon={FileText}
              title="Nenhum relatório mensal para este período"
              description="Feche o relatório mensal deste mês para consolidar entradas e saídas."
              action={
                <Button type="button" variant="secondary" onClick={openCreateRelatorio}>
                  Criar relatório mensal
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mês/Ano</TableHead>
                  <TableHead>Origem</TableHead>
                  <TableHead className="text-right">Total Entradas</TableHead>
                  <TableHead className="text-right">Total Saídas</TableHead>
                  <TableHead className="text-right">Saldo Final</TableHead>
                  <TableHead className="text-right">Cota</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>
                    {MONTHS[report.report.month - 1]}/{report.report.year}
                  </TableCell>
                  <TableCell>
                    <Badge variant={report.report.generatedFrom === 'manual' ? 'neutral' : 'info'}>
                      {report.report.generatedFrom === 'manual'
                        ? 'Manual'
                        : report.report.generatedFrom === 'imported'
                          ? 'Planilha'
                          : 'Agregado dos cultos'}
                    </Badge>
                    {report.report.isStale ? (
                      <Badge variant="warning" className="ml-1.5">
                        Dessincronizado
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-right">{formatBRL(report.report.totalIncome)}</TableCell>
                  <TableCell className="text-right">{formatBRL(report.report.totalExpenses)}</TableCell>
                  <TableCell className="text-right font-semibold">{formatBRL(report.report.finalBalance)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Badge variant={report.report.budgetQuoteRate === 0.19 ? 'warning' : 'neutral'}>
                        {report.report.budgetQuoteRate * 100}%
                      </Badge>
                      {formatBRL(report.report.budgetQuoteAmount)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => report.report && openEditRelatorio(report.report)}
                        aria-label="Editar relatório mensal"
                        className="flex h-8 w-8 items-center justify-center rounded-sm border border-border text-ink transition-colors hover:bg-subtle"
                      >
                        <Pencil size={18} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => report.report && requestDeleteRelatorio(report.report)}
                        aria-label="Excluir relatório mensal"
                        className="flex h-8 w-8 items-center justify-center rounded-sm border border-border text-ink transition-colors hover:border-danger/40 hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}
        </Card>
      )}
    </section>
  )
}
