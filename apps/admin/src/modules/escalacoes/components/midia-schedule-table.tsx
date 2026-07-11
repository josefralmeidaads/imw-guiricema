import type {
  NotifyScheduleWhatsAppResult,
  ScheduleFunction,
} from '@imw/shared'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  CardFooter,
  EmptyState,
  ErrorFallback,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@imw/ui-kit'
import {
  CalendarDays,
  CalendarPlus,
  Camera,
  Download,
  MessageCircle,
  MessageCircleMore,
  Pencil,
  Projector,
  Trash2,
  Upload,
  Users,
  Wand2,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'

import { useAuth } from '../../auth/auth-context'
import { WhatsAppQrCode } from '../../whatsapp-web/components/whatsapp-qr-code'
import { WhatsAppWebStatusIndicator } from '../../whatsapp-web/components/whatsapp-web-status-indicator'
import { useWhatsAppWebStatus } from '../../whatsapp-web/hooks/use-whatsapp-web-status'
import { useWhatsAppWebConnectionStore } from '../../whatsapp-web/store/whatsapp-web-connection.store'
import {
  exportScheduleAssignmentsRequest,
  importScheduleAssignmentsRequest,
} from '../api'
import { FUNCTION_ACCENT_COLORS, MODULE_ACCENT_COLOR } from '../lib/colors'
import { MONTHS } from '../lib/months'
import { useEscalacoesUiStore } from '../store'
import type { ScheduleAssignmentDto } from '../types'
import { SectionCardHeader } from './section-card-header'
import { WhatsAppNotifyDialog } from './whatsapp-notify-dialog'

const FUNCTION_LABELS: Record<ScheduleFunction, string> = {
  media_projection: 'Mídia (Projeção)',
  media_stories: 'Mídia (Stories)',
}

const FUNCTION_ICONS: Record<ScheduleFunction, typeof Projector> = {
  media_projection: Projector,
  media_stories: Camera,
}

const WEEKDAY_LABELS: Record<number, string> = {
  0: 'Domingo',
  1: 'Segunda',
  2: 'Terça',
  3: 'Quarta',
  4: 'Quinta',
  5: 'Sexta',
  6: 'Sábado',
}

/** Dispara o download de um blob via link temporário — mesmo padrão de
 * lancamentos-section.tsx (modules/financeiro), duplicado de propósito: cada
 * módulo tem o seu (ver apps/admin/CLAUDE.md). */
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

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

function formatServiceDate(iso: string): string {
  const date = new Date(iso)
  const day = date.toLocaleDateString('pt-BR', { timeZone: 'UTC' })
  const weekday = WEEKDAY_LABELS[date.getUTCDay()] ?? ''
  return `${day} — ${weekday}`
}

interface DateGroup {
  serviceDate: string
  rows: ScheduleAssignmentDto[]
}

/** Uma linha da tabela por `Culto Data` — antes eram 2 linhas idênticas na
 * data (uma por função), o que confundia (parecia a mesma data duplicada em
 * vez de 1 culto com 2 pessoas escaladas). Assume que `assignments` já vem
 * ordenado por `serviceDate` (contrato de `listByMonth` no backend). */
function groupByServiceDate(assignments: ScheduleAssignmentDto[]): DateGroup[] {
  const groups: DateGroup[] = []
  for (const assignment of assignments) {
    const last = groups[groups.length - 1]
    if (last && last.serviceDate === assignment.serviceDate) {
      last.rows.push(assignment)
    } else {
      groups.push({ serviceDate: assignment.serviceDate, rows: [assignment] })
    }
  }
  return groups
}

function ScheduleTableSkeleton() {
  return (
    <TableBody>
      {Array.from({ length: 4 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- linhas de skeleton não têm identidade própria
        <TableRow key={index}>
          <TableCell>
            <Skeleton className="h-4 w-32" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-52" />
          </TableCell>
          <TableCell>
            <Skeleton className="ml-auto h-8 w-24" />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  )
}

export interface MidiaScheduleTableProps {
  assignments: ScheduleAssignmentDto[]
  status: 'loading' | 'success' | 'error'
  reload: () => void
  deleteManyAssignments: (ids: string[]) => Promise<void>
  notifyWhatsApp: () => Promise<NotifyScheduleWhatsAppResult[]>
  /** Canal alternativo whatsapp-web.js (ver
   *  specs/whatsapp-web-notificacao.md) — coexiste com `notifyWhatsApp`
   *  (Twilio) acima, nunca o substitui. */
  notifyWhatsAppWeb: () => Promise<NotifyScheduleWhatsAppResult[]>
  month: number
  year: number
}

/**
 * Tabela de escala de Mídia — 1 linha por `Culto Data` (dia + dia da
 * semana), com todas as pessoas/funções escaladas naquele dia agrupadas na
 * mesma linha. `user_music` só vê a coluna de leitura e o botão Download;
 * `content_admin`/`super_admin` também veem Gerar/Importar/Adicionar +
 * seleção em lote pra excluir (ver
 * apps/api/src/modules/escalacoes/CLAUDE.md, RBAC assimétrico).
 */
export function MidiaScheduleTable({
  assignments,
  status,
  reload,
  deleteManyAssignments,
  notifyWhatsApp,
  notifyWhatsAppWeb,
  month,
  year,
}: MidiaScheduleTableProps) {
  const { user } = useAuth()
  const canEdit = user?.role === 'content_admin' || user?.role === 'super_admin'
  const [whatsAppDialogOpen, setWhatsAppDialogOpen] = useState(false)
  const [whatsAppWebDialogOpen, setWhatsAppWebDialogOpen] = useState(false)

  // Só abre o WS de status pra quem de fato pode acionar o canal
  // alternativo — user_music nem tem RBAC pra GET /whatsapp-web/status (ver
  // apps/api/src/modules/whatsapp-web/presentation/routes/whatsapp-web.routes.ts).
  const {
    status: whatsAppWebStatus,
    qrCode: whatsAppWebQrCode,
    reconnect: reconnectWhatsAppWeb,
    isReconnecting: isReconnectingWhatsAppWeb,
  } = useWhatsAppWebStatus(canEdit)
  const startWhatsAppWebSending = useWhatsAppWebConnectionStore(
    (state) => state.startSending,
  )
  const finishWhatsAppWebSending = useWhatsAppWebConnectionStore(
    (state) => state.finishSending,
  )
  const handleNotifyWhatsAppWeb = async (): Promise<
    NotifyScheduleWhatsAppResult[]
  > => {
    startWhatsAppWebSending()
    try {
      return await notifyWhatsAppWeb()
    } finally {
      finishWhatsAppWebSending()
    }
  }

  const openCreate = useEscalacoesUiStore((state) => state.openCreate)
  const openEdit = useEscalacoesUiStore((state) => state.openEdit)
  const requestDelete = useEscalacoesUiStore((state) => state.requestDelete)
  const openGenerateSheet = useEscalacoesUiStore(
    (state) => state.openGenerateSheet,
  )

  const [isExporting, setIsExporting] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)

  const groups = useMemo(() => groupByServiceDate(assignments), [assignments])
  const allIds = useMemo(() => assignments.map((a) => a.id), [assignments])
  const allSelected = allIds.length > 0 && selectedIds.size === allIds.length

  const periodLabel = `${MONTHS[month - 1]}/${year}`
  const headerDescription =
    status === 'loading'
      ? `Carregando escala de ${periodLabel}…`
      : status === 'error'
        ? `Não foi possível carregar a escala de ${periodLabel}.`
        : assignments.length > 0
          ? `${assignments.length} escalação(ões) em ${groups.length} culto(s) de ${periodLabel}.`
          : `Nenhuma escalação lançada em ${periodLabel} ainda.`
  const distinctPeopleCount = useMemo(
    () => new Set(assignments.map((a) => a.userId)).size,
    [assignments],
  )

  const toggleSelected = (id: string): void => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = (): void => {
    setSelectedIds(allSelected ? new Set() : new Set(allIds))
  }

  const handleExport = async (): Promise<void> => {
    setIsExporting(true)
    try {
      const blob = await exportScheduleAssignmentsRequest(month, year)
      downloadBlob(
        blob,
        `escala-midia-${String(month).padStart(2, '0')}-${year}.xlsx`,
      )
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao exportar escala',
        description: 'Não foi possível gerar a planilha. Tente novamente.',
      })
    } finally {
      setIsExporting(false)
    }
  }

  const handleImportFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setIsImporting(true)
    try {
      const result = await importScheduleAssignmentsRequest(file)
      reload()
      if (result.errors.length === 0) {
        toast({
          title: 'Planilha importada',
          description: `${result.created.length} escalação(ões) lançada(s) com sucesso.`,
        })
      } else {
        toast({
          variant: 'destructive',
          title: `${result.created.length} lançada(s), ${result.errors.length} com erro`,
          description: result.errors
            .slice(0, 3)
            .map((e) => `Linha ${e.row}: ${e.message}`)
            .join(' · '),
        })
      }
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao importar planilha',
        description: 'Não foi possível processar o arquivo. Tente novamente.',
      })
    } finally {
      setIsImporting(false)
    }
  }

  const handleBulkDelete = async (): Promise<void> => {
    setIsBulkDeleting(true)
    try {
      await deleteManyAssignments([...selectedIds])
      setSelectedIds(new Set())
      setBulkDeleteOpen(false)
    } finally {
      setIsBulkDeleting(false)
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Mídia</h2>
          <p className="text-sm text-muted">
            Projeção e Stories dos cultos de sexta e domingo do mês.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={isExporting}
            className="flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-subtle hover:shadow-md disabled:pointer-events-none disabled:translate-y-0 disabled:opacity-60 disabled:shadow-sm"
          >
            <Download size={18} strokeWidth={1.75} aria-hidden="true" />
            Baixar planilha
          </button>
          {canEdit ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx"
                className="hidden"
                onChange={(event) => void handleImportFileSelected(event)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isImporting}
                className="flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-subtle hover:shadow-md disabled:pointer-events-none disabled:translate-y-0 disabled:opacity-60 disabled:shadow-sm"
              >
                <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
                {isImporting ? 'Importando…' : 'Importar planilha'}
              </button>
              <button
                type="button"
                onClick={openGenerateSheet}
                className="flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-subtle hover:shadow-md"
              >
                <Wand2 size={18} strokeWidth={1.75} aria-hidden="true" />
                Gerar escala do mês
              </button>
              <button
                type="button"
                onClick={() => setWhatsAppDialogOpen(true)}
                disabled={assignments.length === 0}
                className="flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-subtle hover:shadow-md disabled:pointer-events-none disabled:translate-y-0 disabled:opacity-60 disabled:shadow-sm"
              >
                <MessageCircle
                  size={18}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Enviar por WhatsApp
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setWhatsAppWebDialogOpen(true)}
                  disabled={
                    assignments.length === 0 ||
                    whatsAppWebStatus !== 'connected'
                  }
                  title={
                    whatsAppWebStatus !== 'connected'
                      ? 'Conecte a sessão do canal alternativo (escaneie o QR) antes de enviar'
                      : undefined
                  }
                  className="flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-subtle hover:shadow-md disabled:pointer-events-none disabled:translate-y-0 disabled:opacity-60 disabled:shadow-sm"
                >
                  <MessageCircleMore
                    size={18}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  Enviar por WhatsApp (canal alternativo)
                </button>
                <WhatsAppWebStatusIndicator
                  status={whatsAppWebStatus}
                  onReconnect={() => void reconnectWhatsAppWeb()}
                  isReconnecting={isReconnectingWhatsAppWeb}
                />
              </div>
              <Button
                type="button"
                onClick={openCreate}
                className="rounded-lg shadow-sm"
              >
                <CalendarPlus size={18} strokeWidth={1.75} aria-hidden="true" />
                Adicionar escalação
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {canEdit && whatsAppWebStatus === 'qr_pending' && whatsAppWebQrCode ? (
        <WhatsAppQrCode value={whatsAppWebQrCode} />
      ) : null}

      {canEdit && selectedIds.size > 0 ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 shadow-sm">
          <span className="text-sm font-medium text-ink">
            {selectedIds.size} escalação(ões) selecionada(s)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-subtle"
            >
              Limpar seleção
            </button>
            <button
              type="button"
              onClick={() => setBulkDeleteOpen(true)}
              className="flex items-center gap-1.5 rounded-md border border-danger/40 bg-surface px-3 py-1.5 text-sm font-medium text-danger shadow-sm transition-all hover:bg-danger/10 hover:shadow-md"
            >
              <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
              Excluir selecionadas
            </button>
          </div>
        </div>
      ) : null}

      <Card className="overflow-hidden rounded-xl border-border shadow-sm transition-shadow hover:shadow-md">
        <SectionCardHeader
          icon={CalendarDays}
          accentColor={MODULE_ACCENT_COLOR}
          title="Escala do mês"
          description={headerDescription}
        />
        {status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar a escala"
            description="Ocorreu um erro ao buscar a escala de Mídia deste período. Tente novamente."
            onRetry={reload}
          />
        ) : status === 'success' && assignments.length === 0 ? (
          <EmptyState
            icon={Projector}
            title="Nenhuma escalação neste período"
            description={
              canEdit
                ? 'Gere a escala do mês automaticamente ou adicione uma escalação manual.'
                : 'Ainda não há escala de Mídia lançada para este período.'
            }
            action={
              canEdit ? (
                <Button type="button" onClick={openCreate}>
                  Adicionar escalação
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-48">Culto Data</TableHead>
                  <TableHead>Escalação</TableHead>
                  {canEdit ? (
                    <TableHead className="w-24 text-right">
                      <button
                        type="button"
                        onClick={toggleSelectAll}
                        className="text-xs font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
                      >
                        {allSelected ? 'Limpar' : 'Selecionar tudo'}
                      </button>
                    </TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              {status === 'loading' ? (
                <ScheduleTableSkeleton />
              ) : (
                <TableBody>
                  {groups.map((group) => (
                    <TableRow key={group.serviceDate}>
                      <TableCell className="align-top font-medium text-ink">
                        {formatServiceDate(group.serviceDate)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-2.5">
                          {group.rows.map((assignment) => {
                            const FunctionIcon =
                              FUNCTION_ICONS[assignment.function]
                            return (
                              <div
                                key={assignment.id}
                                className="flex items-center gap-2.5"
                              >
                                <span
                                  aria-hidden="true"
                                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-subtle text-xs font-semibold text-ink"
                                >
                                  {initialsOf(assignment.userName)}
                                </span>
                                <span className="font-medium text-ink">
                                  {assignment.userName}
                                </span>
                                <Badge
                                  className="rounded-full"
                                  style={{
                                    backgroundColor: `${FUNCTION_ACCENT_COLORS[assignment.function]}1F`,
                                    color:
                                      FUNCTION_ACCENT_COLORS[
                                        assignment.function
                                      ],
                                  }}
                                >
                                  <FunctionIcon
                                    size={14}
                                    strokeWidth={1.75}
                                    className="mr-1 inline-block"
                                    aria-hidden="true"
                                  />
                                  {FUNCTION_LABELS[assignment.function]}
                                </Badge>
                                <Badge
                                  className="rounded-full"
                                  variant={
                                    assignment.source === 'generated'
                                      ? 'info'
                                      : assignment.source === 'imported'
                                        ? 'warning'
                                        : 'neutral'
                                  }
                                >
                                  {assignment.source === 'generated'
                                    ? 'Gerado'
                                    : assignment.source === 'imported'
                                      ? 'Importado'
                                      : 'Manual'}
                                </Badge>
                              </div>
                            )
                          })}
                        </div>
                      </TableCell>
                      {canEdit ? (
                        <TableCell>
                          <div className="flex flex-col items-end gap-2.5">
                            {group.rows.map((assignment) => (
                              <div
                                key={assignment.id}
                                className="flex h-7 items-center gap-1.5"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedIds.has(assignment.id)}
                                  onChange={() => toggleSelected(assignment.id)}
                                  aria-label={`Selecionar escalação de ${assignment.userName}`}
                                  className="h-4 w-4 accent-danger"
                                />
                                <button
                                  type="button"
                                  onClick={() => openEdit(assignment)}
                                  aria-label="Editar escalação"
                                  className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-ink shadow-sm transition-all hover:bg-subtle hover:shadow-md"
                                >
                                  <Pencil
                                    size={16}
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => requestDelete(assignment)}
                                  aria-label="Excluir escalação"
                                  className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-ink shadow-sm transition-all hover:border-danger/40 hover:bg-danger/10 hover:text-danger hover:shadow-md"
                                >
                                  <Trash2
                                    size={16}
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                            ))}
                          </div>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              )}
            </Table>
            {status === 'success' && assignments.length > 0 ? (
              <CardFooter className="flex items-center gap-1.5 border-t border-border pt-3 text-sm font-medium text-ink">
                <Users size={14} strokeWidth={1.75} aria-hidden="true" />
                {distinctPeopleCount} pessoa(s) distintas escaladas em{' '}
                {periodLabel}.
              </CardFooter>
            ) : null}
          </>
        )}
      </Card>

      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir {selectedIds.size} escalação(ões)?
            </AlertDialogTitle>
            <AlertDialogDescription>
              As escalações selecionadas saem da listagem e liberam as
              respectivas datas e funções para novos lançamentos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBulkDeleting}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={isBulkDeleting}
              onClick={() => void handleBulkDelete()}
            >
              {isBulkDeleting ? 'Excluindo…' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <WhatsAppNotifyDialog
        open={whatsAppDialogOpen}
        onOpenChange={setWhatsAppDialogOpen}
        periodLabel={periodLabel}
        notifyWhatsApp={notifyWhatsApp}
      />

      {/* Mesmo componente de diálogo do canal Twilio acima — genérico o
          suficiente (só recebe qual função disparar), sem nenhum texto
          acoplado ao Twilio, então reaproveitado tal como está (ver
          specs/whatsapp-web-notificacao.md). */}
      <WhatsAppNotifyDialog
        open={whatsAppWebDialogOpen}
        onOpenChange={setWhatsAppWebDialogOpen}
        periodLabel={periodLabel}
        notifyWhatsApp={handleNotifyWhatsAppWeb}
      />
    </section>
  )
}
