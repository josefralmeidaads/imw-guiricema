import type { ImportJobType } from '@imw/shared'
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from '@imw/ui-kit'
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  UploadCloud,
  X,
} from 'lucide-react'
import {
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import { useAppDispatch, useAppSelector } from '../../../store'
import { useAuth } from '../../auth/auth-context'
import { fetchImportJobStatusRequest, uploadSpreadsheetRequest } from '../api'
import {
  type ImportSocketHandle,
  openImportJobSocket,
} from '../lib/import-socket'
import { useFinanceiroUiStore } from '../store'
import {
  type ImportJobQueueItem,
  jobDismissed,
  statusReceived,
  uploadAccepted,
  uploadDuplicateDetected,
  uploadFailed,
  uploadProgressChanged,
  uploadStarted,
} from '../store/import-jobs.slice'

const ACCEPTED_EXTENSION = '.xlsx'
const ACCEPTED_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const IMPORT_TYPE_LABEL: Record<ImportJobType, string> = {
  worship_service: 'Movimento diário de culto',
  monthly_report: 'Relatório financeiro mensal',
}

export function statusLabel(job: ImportJobQueueItem): string {
  if (job.duplicate) return 'Arquivo já importado anteriormente'
  switch (job.status) {
    case 'uploading':
      return 'Enviando arquivo... ' + job.uploadProgress + '%'
    case 'queued':
      return 'Na fila de processamento...'
    case 'processing':
      return job.totalRows > 0
        ? 'Processando planilha... ' +
            job.processedRows +
            '/' +
            job.totalRows +
            ' linhas'
        : 'Processando planilha...'
    case 'done':
      return job.errorCount > 0
        ? 'Concluído com ' +
            job.errorCount +
            ' erro(s) - ' +
            job.processedRows +
            ' linha(s) processada(s)'
        : 'Concluído - ' + job.processedRows + ' linha(s) processada(s)'
    case 'failed':
      return job.failedReason
        ? 'Falha na importação: ' + job.failedReason
        : 'Falha na importação'
  }
}

export function progressPercent(job: ImportJobQueueItem): number {
  if (job.status === 'uploading') return job.uploadProgress
  if (job.status === 'done') return 100
  if (job.totalRows > 0)
    return Math.round((job.processedRows / job.totalRows) * 100)
  return job.status === 'processing' || job.status === 'queued' ? 10 : 0
}

interface ImportJobRowProps {
  job: ImportJobQueueItem
  onDismiss: () => void
}

function ImportJobRow({ job, onDismiss }: ImportJobRowProps) {
  const isSettled = job.status === 'done' || job.status === 'failed'
  const badgeVariant =
    job.status === 'failed'
      ? 'warning'
      : job.duplicate
        ? 'neutral'
        : job.status === 'done'
          ? 'success'
          : 'info'

  return (
    <li className="flex flex-col gap-2 rounded-sm border border-border bg-surface p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="truncate text-sm font-medium text-ink">
            {job.fileName}
          </p>
          <p className="text-xs text-muted">
            {IMPORT_TYPE_LABEL[job.importType]}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant={badgeVariant}>{statusLabel(job)}</Badge>
          {isSettled ? (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dispensar da fila"
              className="flex h-6 w-6 items-center justify-center rounded-sm text-muted transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X size={14} strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : (
            <Loader2
              size={16}
              strokeWidth={1.75}
              className="animate-spin text-muted"
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      {!isSettled ? (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
          <div
            className="h-1.5 rounded-full bg-ink transition-all"
            style={{ width: progressPercent(job) + '%' }}
          />
        </div>
      ) : null}

      {job.status === 'done' &&
      !job.duplicate &&
      job.errorLog &&
      job.errorLog.length > 0 ? (
        <ul className="flex flex-col gap-1 rounded-sm bg-warning/10 p-2 text-xs text-warning">
          {job.errorLog.slice(0, 5).map((entry) => (
            <li key={entry.row} className="flex items-start gap-1.5">
              <AlertTriangle
                size={14}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                Linha {entry.row}: {entry.message}
              </span>
            </li>
          ))}
          {job.errorLog.length > 5 ? (
            <li>+ {job.errorLog.length - 5} outro(s) erro(s)</li>
          ) : null}
        </ul>
      ) : null}

      {job.status === 'done' && !job.duplicate && job.errorCount === 0 ? (
        <p className="flex items-center gap-1.5 text-xs text-success">
          <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
          Importado sem erros.
        </p>
      ) : null}
    </li>
  )
}

interface ImportPanelProps {
  onWorshipServicesChanged: () => void
  onMonthlyReportChanged: () => void
}

export function ImportPanel({
  onWorshipServicesChanged,
  onMonthlyReportChanged,
}: ImportPanelProps) {
  const open = useFinanceiroUiStore((state) => state.importPanelOpen)
  const closeImportPanel = useFinanceiroUiStore(
    (state) => state.closeImportPanel,
  )
  const bumpDataVersion = useFinanceiroUiStore((state) => state.bumpDataVersion)

  const [importType, setImportType] = useState<ImportJobType>('worship_service')
  const [isDragActive, setIsDragActive] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { accessToken } = useAuth()
  const dispatch = useAppDispatch()
  const jobs = useAppSelector((state) => state.importJobs.items)

  const socketsRef = useRef<Map<string, ImportSocketHandle>>(new Map())

  useEffect(() => {
    const sockets = socketsRef.current
    return () => {
      sockets.forEach((handle) => handle.close())
      sockets.clear()
    }
  }, [])

  const refreshListFor = useCallback(
    (type: ImportJobType) => {
      if (type === 'worship_service') onWorshipServicesChanged()
      else onMonthlyReportChanged()
      // Sinaliza pro dashboard (gráfico de tendência + comparativo) recarregar
      // sem precisar de F5 — ver store.ts, `dataVersion`/`bumpDataVersion`.
      bumpDataVersion()
    },
    [onWorshipServicesChanged, onMonthlyReportChanged, bumpDataVersion],
  )

  const settleJob = useCallback(
    (jobId: string, type: ImportJobType) => {
      socketsRef.current.get(jobId)?.close()
      socketsRef.current.delete(jobId)
      refreshListFor(type)
    },
    [refreshListFor],
  )

  const subscribeToJob = useCallback(
    (jobId: string, type: ImportJobType) => {
      if (!accessToken) return
      const handle = openImportJobSocket(jobId, accessToken, dispatch, {
        onCompleted: (completedJobId) => {
          fetchImportJobStatusRequest(completedJobId)
            .then((status) => {
              dispatch(statusReceived(status))
              settleJob(completedJobId, type)
            })
            .catch(() => {
              toast({
                variant: 'destructive',
                title: 'Erro ao buscar o resultado da importação',
                description:
                  'O processamento terminou, mas não foi possível ler o resumo. Recarregue a lista manualmente.',
              })
            })
        },
        onSocketIssue: () => {
          fetchImportJobStatusRequest(jobId)
            .then((status) => {
              dispatch(statusReceived(status))
              if (status.status === 'done' || status.status === 'failed') {
                settleJob(jobId, type)
              }
            })
            .catch(() => {
              // Sem sinal nenhum (nem WS, nem REST) - o job continua na fila como "processing".
            })
        },
      })
      socketsRef.current.set(jobId, handle)
    },
    [accessToken, dispatch, settleJob],
  )

  const handleFileSelected = useCallback(
    (file: File) => {
      const clientId = crypto.randomUUID()
      dispatch(uploadStarted({ clientId, fileName: file.name, importType }))

      uploadSpreadsheetRequest(file, importType, (percent) => {
        dispatch(uploadProgressChanged({ clientId, progress: percent }))
      })
        .then((response) => {
          if (response.duplicate) {
            dispatch(uploadDuplicateDetected({ clientId, ...response }))
            toast({
              title: 'Este arquivo já foi importado antes',
              description:
                'O sistema não reprocessa a mesma planilha duas vezes: veja o resumo do import original na fila abaixo.',
            })
            refreshListFor(importType)
            return
          }
          dispatch(uploadAccepted({ clientId, jobId: response.jobId }))
          subscribeToJob(response.jobId, importType)
        })
        .catch(() => {
          dispatch(
            uploadFailed({
              clientId,
              message: 'Não foi possível enviar o arquivo.',
            }),
          )
          toast({
            variant: 'destructive',
            title: 'Erro ao enviar planilha',
            description: 'Verifique o arquivo e tente novamente.',
          })
        })
    },
    [dispatch, importType, refreshListFor, subscribeToJob],
  )

  const openFileDialog = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) handleFileSelected(file)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragActive(false)
    const file = event.dataTransfer.files?.[0]
    if (file) handleFileSelected(file)
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragActive(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragActive(false)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openFileDialog()
    }
  }

  if (!open) return null

  const dropzoneClassName = isDragActive
    ? 'flex min-h-[8rem] cursor-pointer flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-ink/50 bg-subtle px-4 py-6 text-center transition-colors'
    : 'flex min-h-[8rem] cursor-pointer flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-border bg-surface px-4 py-6 text-center transition-colors hover:border-ink/40 hover:bg-subtle'

  return (
    <Card className="w-full max-w-xl">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle>Importar planilha</CardTitle>
        <button
          type="button"
          onClick={closeImportPanel}
          aria-label="Fechar painel de importação"
          className="flex h-8 w-8 items-center justify-center rounded-sm text-muted transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="import-type" className="text-sm font-medium text-ink">
            Tipo de planilha
          </label>
          <Select
            value={importType}
            onValueChange={(value) => setImportType(value as ImportJobType)}
          >
            <SelectTrigger id="import-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="worship_service">
                {IMPORT_TYPE_LABEL.worship_service}
              </SelectItem>
              <SelectItem value="monthly_report">
                {IMPORT_TYPE_LABEL.monthly_report}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={openFileDialog}
          onKeyDown={handleKeyDown}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={dropzoneClassName}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_EXTENSION + ',' + ACCEPTED_MIME}
            className="hidden"
            onChange={handleInputChange}
          />
          <FileSpreadsheet
            size={28}
            strokeWidth={1.75}
            className="text-muted"
            aria-hidden="true"
          />
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <UploadCloud size={16} strokeWidth={1.75} aria-hidden="true" />
            Clique ou arraste um arquivo .xlsx
          </p>
          <p className="text-xs text-muted/70">
            {IMPORT_TYPE_LABEL[importType]} - mesma regra de validação do
            lançamento manual
          </p>
        </div>

        {jobs.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {jobs.map((job) => (
              <ImportJobRow
                key={job.clientId}
                job={job}
                onDismiss={() =>
                  dispatch(jobDismissed({ clientId: job.clientId }))
                }
              />
            ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  )
}
