import type { NotifyLouvorScheduleWhatsAppResult } from '@imw/shared'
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
  Checkbox,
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@imw/ui-kit'
import {
  CalendarDays,
  CalendarPlus,
  Download,
  MessageCircleMore,
  Mic2,
  Pencil,
  Trash2,
  Upload,
  UserRoundX,
  Users,
  Wand2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { useAuth } from '../../auth/auth-context'
import { WhatsAppWebLouvorPairingCard } from '../../whatsapp-web-louvor/components/whatsapp-web-louvor-pairing-card'
import { WhatsAppWebLouvorStatusIndicator } from '../../whatsapp-web-louvor/components/whatsapp-web-louvor-status-indicator'
import { useWhatsAppWebLouvorStatus } from '../../whatsapp-web-louvor/hooks/use-whatsapp-web-louvor-status'
import { useWhatsAppWebLouvorConnectionStore } from '../../whatsapp-web-louvor/store/whatsapp-web-louvor-connection.store'
import type { NotifyScheduleWhatsAppOptions } from '../api'
import {
  LOUVOR_MODULE_ACCENT_COLOR,
  louvorSlotAccentColor,
} from '../lib/louvor-colors'
import {
  formatServiceDateWithWeekday,
  groupByServiceDate,
  initialsOf,
  louvorFunctionLabel,
} from '../lib/louvor-schedule-format'
import { MONTHS } from '../lib/months'
import {
  exportLouvorScheduleAssignmentsRequest,
  importLouvorScheduleAssignmentsRequest,
} from '../louvor-api'
import { useLouvorEscalacoesUiStore } from '../louvor-store'
import type { LouvorScheduleAssignmentDto } from '../louvor-types'
import { LouvorScheduleMobileList } from './louvor-schedule-mobile-list'
import { LouvorWhatsAppNotifyDialog } from './louvor-whatsapp-notify-dialog'
import { LouvorWhatsAppWebNotifyDialog } from './louvor-whatsapp-web-notify-dialog'
import { SectionCardHeader } from './section-card-header'

function slotKeyOf(fn: string): string {
  return fn.startsWith('instrumental:') ? 'instrumental' : fn
}

/** Dispara o download de um blob via link temporário -- duplicado de
 *  propósito (ver midia-schedule-table.tsx, mesmo racional). */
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

/** Sibling de TOOLBAR_BUTTON_CLASS (Mídia) -- duplicado de propósito, mesmo
 *  racional de downloadBlob acima. */
const TOOLBAR_BUTTON_CLASS =
  'flex h-10 items-center gap-2 rounded-lg border border-border bg-surface px-4 py-0 text-sm font-medium text-ink shadow-sm transition-all hover:-translate-y-0.5 hover:bg-subtle hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:translate-y-0 disabled:opacity-60 disabled:shadow-sm'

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

export interface LouvorScheduleTableProps {
  assignments: LouvorScheduleAssignmentDto[]
  status: 'loading' | 'success' | 'error'
  reload: () => void
  deleteManyAssignments: (ids: string[]) => Promise<void>
  notifyWhatsApp: (
    options: NotifyScheduleWhatsAppOptions,
  ) => Promise<NotifyLouvorScheduleWhatsAppResult[]>
  /** Canal alternativo -- igual a Midia desde 2026-08-01: resposta imediata
   *  (`202 { sendId }`), resultado por pessoa ao vivo via WebSocket. */
  notifyWhatsAppWeb: (
    options: NotifyScheduleWhatsAppOptions,
  ) => Promise<{ sendId: string }>
  month: number
  year: number
}

/**
 * Sibling de MidiaScheduleTable -- 1 linha por `Culto Data`, com todas as
 * posições escaladas naquele dia agrupadas na mesma linha.
 * `louvor_back_vocal`/`louvor_instrumental` só vêem a tabela,
 * o gráfico e o botão Download; `content_admin_louvor`/`super_admin` também
 * vêem Gerar/Importar/Adicionar/WhatsApp + seleção em lote pra excluir (ver
 * apps/api/src/modules/escalacoes/CLAUDE.md, RBAC assimétrico, e
 * specs/escalacoes-louvor-rodizio.md).
 */
export function LouvorScheduleTable({
  assignments,
  status,
  reload,
  deleteManyAssignments,
  notifyWhatsApp,
  notifyWhatsAppWeb,
  month,
  year,
}: LouvorScheduleTableProps) {
  const { user } = useAuth()
  const canEdit =
    user?.role === 'content_admin_louvor' || user?.role === 'super_admin'

  const [whatsAppDialogOpen, setWhatsAppDialogOpen] = useState(false)
  const [whatsAppWebDialogOpen, setWhatsAppWebDialogOpen] = useState(false)

  // Só abre o WS de status pra quem de fato pode acionar o canal
  // alternativo -- os roles de autovisualização nem têm RBAC pra GET
  // /whatsapp-web-louvor/status.
  const {
    status: whatsAppWebStatus,
    qrCode: whatsAppWebQrCode,
    lastError: whatsAppWebLastError,
    reconnect: reconnectWhatsAppWeb,
    isReconnecting: isReconnectingWhatsAppWeb,
    disconnect: disconnectWhatsAppWeb,
    isDisconnecting: isDisconnectingWhatsAppWeb,
    awaitingQr: isAwaitingWhatsAppWebQr,
  } = useWhatsAppWebLouvorStatus(canEdit)

  const sendProgress = useWhatsAppWebLouvorConnectionStore(
    (state) => state.sendProgress,
  )
  const startSendProgress = useWhatsAppWebLouvorConnectionStore(
    (state) => state.startSendProgress,
  )
  const startWhatsAppWebSending = useWhatsAppWebLouvorConnectionStore(
    (state) => state.startSending,
  )
  const finishWhatsAppWebSending = useWhatsAppWebLouvorConnectionStore(
    (state) => state.finishSending,
  )

  // Reflete no badge de status ("Enviando...") enquanto o envio pelo canal
  // alternativo esta' em andamento -- mesmo padrao de Midia: o sinal certo
  // e' `sendProgress` do store, populado pelas mensagens
  // `send_progress`/`send_completed` do WS.
  useEffect(() => {
    if (sendProgress && !sendProgress.done) {
      startWhatsAppWebSending()
    } else {
      finishWhatsAppWebSending()
    }
  }, [sendProgress, startWhatsAppWebSending, finishWhatsAppWebSending])

  const handleStartNotifyWhatsAppWeb = async (
    options: NotifyScheduleWhatsAppOptions,
  ): Promise<{ sendId: string }> => {
    const { sendId } = await notifyWhatsAppWeb(options)
    startSendProgress(sendId)
    return { sendId }
  }

  const openCreate = useLouvorEscalacoesUiStore((state) => state.openCreate)
  const openEdit = useLouvorEscalacoesUiStore((state) => state.openEdit)
  const requestDelete = useLouvorEscalacoesUiStore(
    (state) => state.requestDelete,
  )
  const openGenerateSheet = useLouvorEscalacoesUiStore(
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
  const someSelected = selectedIds.size > 0 && !allSelected

  const periodLabel = `${MONTHS[month - 1]}/${year}`

  // Cultos disponiveis pro seletor de escopo dos dialogos de envio --
  // derivado de `groups`, que a tabela ja' calculou; nunca uma chamada de
  // API nova so' pra popular um Select.
  const serviceDateOptions = useMemo(
    () =>
      groups.map((group) => ({
        value: group.serviceDate,
        label: formatServiceDateWithWeekday(group.serviceDate),
        peopleCount: new Set(group.rows.map((row) => row.userId)).size,
      })),
    [groups],
  )
  const headerDescription =
    status === 'loading'
      ? `Carregando escala de ${periodLabel}...`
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
      const blob = await exportLouvorScheduleAssignmentsRequest(month, year)
      downloadBlob(
        blob,
        `escala-louvor-${String(month).padStart(2, '0')}-${year}.xlsx`,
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
      const result = await importLouvorScheduleAssignmentsRequest(file)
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
          <h2 className="text-lg font-semibold text-ink">Louvor</h2>
          <p className="text-sm text-muted">
            Vocal, back vocal, instrumentos e ministração dos cultos do mês.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleExport()}
            disabled={isExporting}
            className={TOOLBAR_BUTTON_CLASS}
          >
            <Download size={18} strokeWidth={1.75} aria-hidden="true" />
            Baixar planilha
          </Button>
          {canEdit ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx"
                className="hidden"
                onChange={(event) => void handleImportFileSelected(event)}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isImporting}
                className={TOOLBAR_BUTTON_CLASS}
              >
                <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
                {isImporting ? 'Importando...' : 'Importar planilha'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={openGenerateSheet}
                className={TOOLBAR_BUTTON_CLASS}
              >
                <Wand2 size={18} strokeWidth={1.75} aria-hidden="true" />
                Gerar escala do mês
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setWhatsAppDialogOpen(true)}
                disabled={assignments.length === 0}
                className={TOOLBAR_BUTTON_CLASS}
              >
                <MessageCircleMore
                  size={18}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Enviar por WhatsApp
              </Button>
              <div className="flex h-10 items-center gap-1.5">
                {whatsAppWebStatus !== 'connected' ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-flex" tabIndex={0}>
                        <Button
                          type="button"
                          variant="outline"
                          disabled
                          className={`${TOOLBAR_BUTTON_CLASS} pointer-events-none`}
                        >
                          <MessageCircleMore
                            size={18}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          Enviar por WhatsApp (canal alternativo)
                        </Button>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      Conecte a sessão do canal alternativo de Louvor (escaneie
                      o QR) antes de enviar
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setWhatsAppWebDialogOpen(true)}
                    disabled={assignments.length === 0}
                    className={TOOLBAR_BUTTON_CLASS}
                  >
                    <MessageCircleMore
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Enviar por WhatsApp (canal alternativo)
                  </Button>
                )}
                <WhatsAppWebLouvorStatusIndicator
                  status={whatsAppWebStatus}
                  onReconnect={() => void reconnectWhatsAppWeb()}
                  isReconnecting={isReconnectingWhatsAppWeb}
                  onDisconnect={() => void disconnectWhatsAppWeb()}
                  isDisconnecting={isDisconnectingWhatsAppWeb}
                />
              </div>
              <Button
                type="button"
                onClick={openCreate}
                className="h-10 rounded-lg px-4 py-0 shadow-sm"
              >
                <CalendarPlus size={18} strokeWidth={1.75} aria-hidden="true" />
                Adicionar escalação
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {canEdit ? (
        <WhatsAppWebLouvorPairingCard
          status={whatsAppWebStatus}
          qrCode={whatsAppWebQrCode}
          lastError={whatsAppWebLastError}
          awaitingQr={isAwaitingWhatsAppWebQr}
        />
      ) : null}

      {canEdit && selectedIds.size > 0 ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 shadow-sm">
          <span className="text-sm font-medium text-ink">
            {selectedIds.size} escalação(ões) selecionada(s)
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="subtle"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-ink hover:bg-subtle"
            >
              Limpar seleção
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => setBulkDeleteOpen(true)}
              className="gap-1.5 rounded-md border-danger/40 bg-surface px-3 py-1.5 text-sm font-medium text-danger shadow-sm hover:bg-danger/10 hover:shadow-md"
            >
              <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
              Excluir selecionadas
            </Button>
          </div>
        </div>
      ) : null}

      <Card className="group overflow-hidden rounded-xl border-border shadow-sm transition-shadow hover:shadow-md">
        <SectionCardHeader
          icon={CalendarDays}
          accentColor={LOUVOR_MODULE_ACCENT_COLOR}
          title="Escala do mês"
          description={headerDescription}
        />
        {status === 'error' ? (
          <ErrorFallback
            title="Não foi possível carregar a escala"
            description="Ocorreu um erro ao buscar a escala de Louvor deste período. Tente novamente."
            onRetry={reload}
          />
        ) : status === 'success' && assignments.length === 0 ? (
          <EmptyState
            icon={Mic2}
            title="Nenhuma escalação neste período"
            description={
              canEdit
                ? 'Gere a escala do mês automaticamente ou adicione uma escalação manual.'
                : 'Ainda não há escala de Louvor lançada para este período.'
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
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-48">Culto Data</TableHead>
                    <TableHead>Escalação</TableHead>
                    {canEdit ? (
                      <TableHead className="w-32 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Checkbox
                            checked={
                              allSelected
                                ? true
                                : someSelected
                                  ? 'indeterminate'
                                  : false
                            }
                            onCheckedChange={toggleSelectAll}
                            aria-label={
                              allSelected
                                ? 'Limpar seleção'
                                : 'Selecionar todas as escalações'
                            }
                          />
                          <Button
                            type="button"
                            variant="subtle"
                            onClick={toggleSelectAll}
                            className="h-auto w-auto gap-0 bg-transparent p-0 text-xs font-medium normal-case text-muted underline-offset-2 hover:bg-transparent hover:text-ink hover:underline"
                          >
                            {allSelected ? 'Limpar' : 'Selecionar tudo'}
                          </Button>
                        </div>
                      </TableHead>
                    ) : null}
                  </TableRow>
                </TableHeader>
                {status === 'loading' ? (
                  <ScheduleTableSkeleton />
                ) : (
                  <TableBody>
                    {groups.map((group, groupIndex) => (
                      <TableRow
                        key={group.serviceDate}
                        className={
                          groupIndex % 2 === 1
                            ? 'bg-subtle/50 hover:bg-subtle'
                            : undefined
                        }
                      >
                        <TableCell className="align-top font-medium text-ink">
                          {formatServiceDateWithWeekday(group.serviceDate)}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-2.5">
                            {group.rows.map((assignment) => {
                              const accentColor = louvorSlotAccentColor(
                                slotKeyOf(assignment.function),
                              )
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
                                  {assignment.userRemoved ? (
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <span className="flex shrink-0 cursor-help items-center">
                                          <UserRoundX
                                            size={16}
                                            strokeWidth={1.75}
                                            className="text-muted"
                                            aria-hidden="true"
                                          />
                                        </span>
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        Usuário removido — o nome exibido é um
                                        registro histórico da escala
                                      </TooltipContent>
                                    </Tooltip>
                                  ) : null}
                                  <Badge
                                    className="rounded-full shadow-sm transition-colors"
                                    style={{
                                      backgroundColor: `${accentColor}1F`,
                                      color: accentColor,
                                    }}
                                  >
                                    {louvorFunctionLabel(assignment.function)}
                                  </Badge>
                                  <Badge
                                    className="rounded-full shadow-sm transition-colors"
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
                                  <Checkbox
                                    checked={selectedIds.has(assignment.id)}
                                    onCheckedChange={() =>
                                      toggleSelected(assignment.id)
                                    }
                                    aria-label={`Selecionar escalação de ${assignment.userName}`}
                                  />
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    onClick={() => openEdit(assignment)}
                                    aria-label="Editar escalação"
                                    className="h-7 w-7 rounded-md shadow-sm hover:shadow-md"
                                  >
                                    <Pencil
                                      size={16}
                                      strokeWidth={1.75}
                                      aria-hidden="true"
                                    />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="icon"
                                    onClick={() => requestDelete(assignment)}
                                    aria-label="Excluir escalação"
                                    className="h-7 w-7 rounded-md shadow-sm hover:shadow-md"
                                  >
                                    <Trash2
                                      size={16}
                                      strokeWidth={1.75}
                                      aria-hidden="true"
                                    />
                                  </Button>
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
            </div>

            <div className="md:hidden">
              <LouvorScheduleMobileList
                groups={groups}
                loading={status === 'loading'}
                canEdit={canEdit}
                selectedIds={selectedIds}
                toggleSelected={toggleSelected}
                allSelected={allSelected}
                someSelected={someSelected}
                toggleSelectAll={toggleSelectAll}
                openEdit={openEdit}
                requestDelete={requestDelete}
              />
            </div>

            {status === 'success' && assignments.length > 0 ? (
              <CardFooter className="flex items-center gap-1.5 border-t border-border pt-3.5 text-sm font-medium text-ink">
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
              respectivas datas e posições para novos lançamentos.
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
              {isBulkDeleting ? 'Excluindo...' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <LouvorWhatsAppNotifyDialog
        open={whatsAppDialogOpen}
        onOpenChange={setWhatsAppDialogOpen}
        periodLabel={periodLabel}
        serviceDateOptions={serviceDateOptions}
        notifyWhatsApp={notifyWhatsApp}
      />

      <LouvorWhatsAppWebNotifyDialog
        open={whatsAppWebDialogOpen}
        onOpenChange={setWhatsAppWebDialogOpen}
        periodLabel={periodLabel}
        serviceDateOptions={serviceDateOptions}
        expectedCount={distinctPeopleCount}
        startSend={handleStartNotifyWhatsAppWeb}
      />
    </section>
  )
}
