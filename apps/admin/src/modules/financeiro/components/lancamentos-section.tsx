import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorFallback,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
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
  toast,
} from '@imw/ui-kit'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Inbox,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { exportMonthlyReportRequest, exportWorshipServiceRequest } from '../api'
import type { UseMonthlyReportResult } from '../hooks/use-monthly-report'
import type { UseWorshipServicesResult } from '../hooks/use-worship-services'
import { formatBRL } from '../lib/money'
import { type LancamentosSubTab, useFinanceiroUiStore } from '../store'
import type { MonthlyReportDto, WorshipServiceDto } from '../types'
import { ImportPanel } from './import-panel'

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

type OriginFilter = 'all' | 'manual' | 'imported'
type PageSize = 10 | 25

const ORIGIN_FILTER_LABELS: Record<OriginFilter, string> = {
  all: 'Todas',
  manual: 'Manual',
  imported: 'Planilha',
}

/** Classe compartilhada pelas ações secundárias da toolbar ("Importar
 * planilha", "Relatório Mensal") — mesmo padrão de `TOOLBAR_BUTTON_CLASS` em
 * `modules/escalacoes/components/midia-schedule-table.tsx` (Fase 4): mesma
 * altura (`h-10`) e raio (`rounded-lg`) da ação primária, largura livre por
 * conteúdo. "Lançamento de Culto" continua o `Button` do ui-kit (é a ação
 * primária/mais frequente do módulo — um culto é lançado toda semana, um
 * relatório mensal só uma vez por mês), recebendo `h-10` via className pra
 * bater com a mesma altura das secundárias. Usada em cima de `variant="outline"`
 * do ui-kit `Button` (ver specs/admin-native-controls-to-shadcn.md, Fase 2) —
 * só as diferenças (tamanho, raio, sombra/hover) precisam estar aqui, o resto
 * (borda/fundo/texto/hover:bg-subtle/foco) já vem da variante. */
const TOOLBAR_BUTTON_CLASS =
  'h-10 gap-2 rounded-lg px-4 text-sm font-medium shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md disabled:translate-y-0 disabled:opacity-60 disabled:shadow-sm'

/** Ações de linha (exportar/editar/excluir) e navegação de página — mesma
 * forma de `midia-schedule-table.tsx` (Fase 4): `h-7 w-7 rounded-md`, nunca
 * mais o `h-8 w-8 rounded-sm` antigo. Usadas em cima de `variant="outline"`/
 * `variant="destructive"` + `size="icon"` do ui-kit `Button`. */
const ICON_BUTTON_CLASS =
  'h-7 w-7 rounded-md shadow-sm transition-all hover:shadow-md disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-sm'
const ICON_BUTTON_DANGER_CLASS =
  'h-7 w-7 rounded-md shadow-sm transition-all hover:shadow-md'

/** Dispara o download de um blob via link temporário — padrão simples sem dependências extras. */
function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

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
export function LancamentosSection({
  services,
  report,
}: LancamentosSectionProps) {
  const lancamentosSubTab = useFinanceiroUiStore(
    (state) => state.lancamentosSubTab,
  )
  const setLancamentosSubTab = useFinanceiroUiStore(
    (state) => state.setLancamentosSubTab,
  )

  const openCreateCulto = useFinanceiroUiStore((state) => state.openCreateCulto)
  const openEditCulto = useFinanceiroUiStore((state) => state.openEditCulto)
  const requestDeleteCulto = useFinanceiroUiStore(
    (state) => state.requestDeleteCulto,
  )

  const openCreateRelatorio = useFinanceiroUiStore(
    (state) => state.openCreateRelatorio,
  )
  const openEditRelatorio = useFinanceiroUiStore(
    (state) => state.openEditRelatorio,
  )
  const requestDeleteRelatorio = useFinanceiroUiStore(
    (state) => state.requestDeleteRelatorio,
  )

  const openImportPanel = useFinanceiroUiStore((state) => state.openImportPanel)

  // Filtro por origem e paginação da tabela de cultos são 100% client-side —
  // a lista já chega escopada por mês/período (ver `MonthYearFilter`), então
  // não vale a pena mexer na API/servidor para um volume naturalmente pequeno.
  const [cultoOriginFilter, setCultoOriginFilter] =
    useState<OriginFilter>('all')
  const [cultoPage, setCultoPage] = useState(1)
  const [cultoPageSize, setCultoPageSize] = useState<PageSize>(10)

  const filteredCultos = services.services.filter((service) => {
    if (cultoOriginFilter === 'manual') return !service.importJobId
    if (cultoOriginFilter === 'imported') return Boolean(service.importJobId)
    return true
  })

  const cultoTotalPages = Math.max(
    1,
    Math.ceil(filteredCultos.length / cultoPageSize),
  )
  const cultoCurrentPage = Math.min(cultoPage, cultoTotalPages)
  const cultoStartIndex = (cultoCurrentPage - 1) * cultoPageSize
  const paginatedCultos = filteredCultos.slice(
    cultoStartIndex,
    cultoStartIndex + cultoPageSize,
  )

  // Sempre volta pra primeira página quando o filtro muda ou quando o
  // tamanho da lista original muda (ex: novo período, exclusão) — evita
  // ficar preso numa página que deixou de existir.
  useEffect(() => {
    setCultoPage(1)
  }, [cultoOriginFilter, services.services.length])

  const handleExportCulto = async (
    service: WorshipServiceDto,
  ): Promise<void> => {
    try {
      const blob = await exportWorshipServiceRequest(service.id)
      const dateLabel = new Date(service.serviceDate).toISOString().slice(0, 10)
      downloadBlob(blob, `culto-${dateLabel}.xlsx`)
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao exportar culto',
        description: 'Não foi possível gerar a planilha. Tente novamente.',
      })
    }
  }

  const handleExportRelatorio = async (
    target: MonthlyReportDto,
  ): Promise<void> => {
    try {
      const blob = await exportMonthlyReportRequest(target.id)
      downloadBlob(
        blob,
        `relatorio-${String(target.month).padStart(2, '0')}-${target.year}.xlsx`,
      )
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao exportar relatório',
        description: 'Não foi possível gerar a planilha. Tente novamente.',
      })
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Lançamentos</h2>
          <p className="text-sm text-muted">
            Lance cultos e relatórios mensais manualmente — mesma regra de
            validação da importação de planilha.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={openImportPanel}
            className={TOOLBAR_BUTTON_CLASS}
          >
            <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
            Importar planilha
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={openCreateRelatorio}
            className={TOOLBAR_BUTTON_CLASS}
          >
            <FileText size={18} strokeWidth={1.75} aria-hidden="true" />
            Relatório Mensal
          </Button>
          <Button
            type="button"
            onClick={openCreateCulto}
            className="h-10 rounded-lg px-4 py-0 shadow-sm"
          >
            <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
            Lançamento de Culto
          </Button>
        </div>
      </div>

      <ImportPanel
        onWorshipServicesChanged={services.reload}
        onMonthlyReportChanged={report.reload}
      />

      <Tabs
        value={lancamentosSubTab}
        onValueChange={(value) =>
          setLancamentosSubTab(value as LancamentosSubTab)
        }
      >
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
          ) : services.status === 'success' &&
            services.services.length === 0 ? (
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
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
                <span className="text-sm font-medium text-ink">Origem</span>
                <Select
                  value={cultoOriginFilter}
                  onValueChange={(value) =>
                    setCultoOriginFilter(value as OriginFilter)
                  }
                  disabled={services.status === 'loading'}
                >
                  <SelectTrigger
                    className="w-40"
                    aria-label="Filtrar cultos por origem"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ORIGIN_FILTER_LABELS) as OriginFilter[]).map(
                      (option) => (
                        <SelectItem key={option} value={option}>
                          {ORIGIN_FILTER_LABELS[option]}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>
              {/* Desktop: tabela completa. Mobile (<md): cards empilhados —
               * mesmo padrão de `MidiaScheduleMobileList` (Fase 4,
               * modules/escalacoes), evitando uma tabela de 7 colunas com
               * scroll horizontal ilegível em telas pequenas (ver
               * specs/data-tables.md). */}
              <div className="hidden md:block">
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
                  ) : paginatedCultos.length === 0 ? (
                    <TableBody>
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="py-8 text-center text-sm text-muted"
                        >
                          Nenhum culto encontrado para esta origem.
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  ) : (
                    <TableBody>
                      {paginatedCultos.map((service) => (
                        <TableRow key={service.id}>
                          <TableCell>
                            {new Date(service.serviceDate).toLocaleDateString(
                              'pt-BR',
                              { timeZone: 'UTC' },
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={service.importJobId ? 'info' : 'neutral'}
                            >
                              {service.importJobId ? 'Planilha' : 'Manual'}
                            </Badge>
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
                          <TableCell>
                            <div className="flex justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={() => void handleExportCulto(service)}
                                aria-label="Exportar lançamento de culto para planilha"
                                className={ICON_BUTTON_CLASS}
                              >
                                <Download
                                  size={18}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                onClick={() => openEditCulto(service)}
                                aria-label="Editar lançamento de culto"
                                className={ICON_BUTTON_CLASS}
                              >
                                <Pencil
                                  size={18}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="icon"
                                onClick={() => requestDeleteCulto(service)}
                                aria-label="Excluir lançamento de culto"
                                className={ICON_BUTTON_DANGER_CLASS}
                              >
                                <Trash2
                                  size={18}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  )}
                </Table>
              </div>

              <div className="flex flex-col gap-3 p-4 md:hidden">
                {services.status === 'loading' ? (
                  Array.from({ length: 3 }).map((_, index) => (
                    // eslint-disable-next-line react/no-array-index-key -- cards de skeleton não têm identidade própria
                    <div
                      key={index}
                      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-5 w-16" />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {Array.from({ length: 4 }).map((__, cellIndex) => (
                          // eslint-disable-next-line react/no-array-index-key -- cards de skeleton não têm identidade própria
                          <Skeleton key={cellIndex} className="h-8 w-full" />
                        ))}
                      </div>
                    </div>
                  ))
                ) : paginatedCultos.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted">
                    Nenhum culto encontrado para esta origem.
                  </p>
                ) : (
                  paginatedCultos.map((service) => (
                    <div
                      key={service.id}
                      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-ink">
                          {new Date(service.serviceDate).toLocaleDateString(
                            'pt-BR',
                            { timeZone: 'UTC' },
                          )}
                        </span>
                        <Badge
                          variant={service.importJobId ? 'info' : 'neutral'}
                        >
                          {service.importJobId ? 'Planilha' : 'Manual'}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                        <div className="flex flex-col">
                          <span className="text-xs text-muted">Ofertas</span>
                          <span className="tabular-nums text-ink">
                            {formatBRL(service.totalOfferings)}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs text-muted">Dízimos</span>
                          <span className="tabular-nums text-ink">
                            {formatBRL(service.totalTithes)}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs text-muted">Despesas</span>
                          <span className="tabular-nums text-ink">
                            {formatBRL(service.totalExpenses)}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs text-muted">Líquido</span>
                          <span className="font-semibold tabular-nums text-ink">
                            {formatBRL(service.netTotal)}
                          </span>
                        </div>
                      </div>
                      <div className="flex justify-end gap-1.5 border-t border-border pt-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => void handleExportCulto(service)}
                          aria-label="Exportar lançamento de culto para planilha"
                          className={ICON_BUTTON_CLASS}
                        >
                          <Download
                            size={18}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => openEditCulto(service)}
                          aria-label="Editar lançamento de culto"
                          className={ICON_BUTTON_CLASS}
                        >
                          <Pencil
                            size={18}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          onClick={() => requestDeleteCulto(service)}
                          aria-label="Excluir lançamento de culto"
                          className={ICON_BUTTON_DANGER_CLASS}
                        >
                          <Trash2
                            size={18}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
              {services.status === 'success' ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4">
                  <div className="flex items-center gap-2 text-sm text-muted">
                    <span>Linhas por página</span>
                    <Select
                      value={String(cultoPageSize)}
                      onValueChange={(value) =>
                        setCultoPageSize(Number(value) as PageSize)
                      }
                    >
                      <SelectTrigger
                        className="w-20"
                        aria-label="Linhas por página"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="25">25</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-ink">
                    <span>
                      Página {cultoCurrentPage} de {cultoTotalPages}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() =>
                          setCultoPage((prev) => Math.max(1, prev - 1))
                        }
                        disabled={cultoCurrentPage <= 1}
                        aria-label="Página anterior"
                        className={ICON_BUTTON_CLASS}
                      >
                        <ChevronLeft
                          size={18}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() =>
                          setCultoPage((prev) =>
                            Math.min(cultoTotalPages, prev + 1),
                          )
                        }
                        disabled={cultoCurrentPage >= cultoTotalPages}
                        aria-label="Próxima página"
                        className={ICON_BUTTON_CLASS}
                      >
                        <ChevronRight
                          size={18}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}
            </>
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
                <Button
                  type="button"
                  variant="secondary"
                  onClick={openCreateRelatorio}
                >
                  Criar relatório mensal
                </Button>
              }
            />
          ) : (
            <>
              {/* Desktop: tabela. Mobile (<md): card único — mesmo raciocínio
               * da tabela de Cultos acima (ver specs/data-tables.md). Só um
               * relatório por período, mas as 7 colunas ainda não cabem numa
               * tela de 320px sem scroll horizontal. */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Mês/Ano</TableHead>
                      <TableHead>Origem</TableHead>
                      <TableHead className="text-right">
                        Total Entradas
                      </TableHead>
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
                        <Badge
                          variant={
                            report.report.generatedFrom === 'manual'
                              ? 'neutral'
                              : 'info'
                          }
                        >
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
                      <TableCell className="text-right">
                        {formatBRL(report.report.totalIncome)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatBRL(report.report.totalExpenses)}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatBRL(report.report.finalBalance)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Badge
                            variant={
                              report.report.budgetQuoteRate === 0.19
                                ? 'warning'
                                : 'neutral'
                            }
                          >
                            {report.report.budgetQuoteRate * 100}%
                          </Badge>
                          {formatBRL(report.report.budgetQuoteAmount)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => {
                              if (report.report)
                                void handleExportRelatorio(report.report)
                            }}
                            aria-label="Exportar relatório mensal para planilha"
                            className={ICON_BUTTON_CLASS}
                          >
                            <Download
                              size={18}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() =>
                              report.report && openEditRelatorio(report.report)
                            }
                            aria-label="Editar relatório mensal"
                            className={ICON_BUTTON_CLASS}
                          >
                            <Pencil
                              size={18}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            onClick={() =>
                              report.report &&
                              requestDeleteRelatorio(report.report)
                            }
                            aria-label="Excluir relatório mensal"
                            className={ICON_BUTTON_DANGER_CLASS}
                          >
                            <Trash2
                              size={18}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>

              <div className="p-4 md:hidden">
                <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-ink">
                      {MONTHS[report.report.month - 1]}/{report.report.year}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={
                          report.report.generatedFrom === 'manual'
                            ? 'neutral'
                            : 'info'
                        }
                      >
                        {report.report.generatedFrom === 'manual'
                          ? 'Manual'
                          : report.report.generatedFrom === 'imported'
                            ? 'Planilha'
                            : 'Agregado dos cultos'}
                      </Badge>
                      {report.report.isStale ? (
                        <Badge variant="warning">Dessincronizado</Badge>
                      ) : null}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                    <div className="flex flex-col">
                      <span className="text-xs text-muted">Total Entradas</span>
                      <span className="tabular-nums text-ink">
                        {formatBRL(report.report.totalIncome)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs text-muted">Total Saídas</span>
                      <span className="tabular-nums text-ink">
                        {formatBRL(report.report.totalExpenses)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs text-muted">Saldo Final</span>
                      <span className="font-semibold tabular-nums text-ink">
                        {formatBRL(report.report.finalBalance)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs text-muted">Cota</span>
                      <span className="flex items-center gap-1.5 tabular-nums text-ink">
                        <Badge
                          variant={
                            report.report.budgetQuoteRate === 0.19
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {report.report.budgetQuoteRate * 100}%
                        </Badge>
                        {formatBRL(report.report.budgetQuoteAmount)}
                      </span>
                    </div>
                  </div>
                  <div className="flex justify-end gap-1.5 border-t border-border pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => {
                        if (report.report)
                          void handleExportRelatorio(report.report)
                      }}
                      aria-label="Exportar relatório mensal para planilha"
                      className={ICON_BUTTON_CLASS}
                    >
                      <Download
                        size={18}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() =>
                        report.report && openEditRelatorio(report.report)
                      }
                      aria-label="Editar relatório mensal"
                      className={ICON_BUTTON_CLASS}
                    >
                      <Pencil size={18} strokeWidth={1.75} aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      onClick={() =>
                        report.report && requestDeleteRelatorio(report.report)
                      }
                      aria-label="Excluir relatório mensal"
                      className={ICON_BUTTON_DANGER_CLASS}
                    >
                      <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </Card>
      )}
    </section>
  )
}
