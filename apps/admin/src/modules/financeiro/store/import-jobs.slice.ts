import type { ImportJobStatusResponse, ImportJobType } from '@imw/shared'
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

/**
 * Fila de importação de planilha em andamento — estado de DOMÍNIO
 * compartilhado (pode haver mais de um upload simultâneo, e cada item é
 * atualizado por eventos assíncronos de WebSocket que chegam fora do fluxo
 * de clique do usuário), por isso Redux e não Zustand (ver
 * apps/admin/CLAUDE.md e apps/admin/src/modules/financeiro/store.ts).
 *
 * Duas fases distintas, nunca misturadas num "progresso" só (ver skill
 * websocket-progress-pattern):
 * - "uploading": bytes do arquivo trafegando (`uploadProgress`, via
 *   `onUploadProgress` do Axios). Não tem `jobId` ainda — por isso todo item
 *   nasce com um `clientId` gerado no front, estável como key de UI mesmo
 *   antes do backend responder.
 * - "queued"/"processing"/"done"/"failed": o job já existe no backend
 *   (`jobId` preenchido), progresso vem de `processedRows`/`totalRows` via
 *   WebSocket (ou do fallback REST `GET /financeiro/imports/:jobId/status`).
 */
export type ImportJobPhase =
  'uploading' | 'queued' | 'processing' | 'done' | 'failed'

export interface ImportJobErrorEntry {
  row: number
  message: string
}

export interface ImportJobQueueItem {
  /** Chave estável de UI, gerada no client — único identificador disponível durante a fase "uploading". */
  clientId: string
  /** `null` até o backend responder ao POST /financeiro/imports com o jobId. */
  jobId: string | null
  fileName: string
  importType: ImportJobType
  status: ImportJobPhase
  /** 0-100, só relevante durante `status === 'uploading'`. */
  uploadProgress: number
  processedRows: number
  totalRows: number
  errorCount: number
  errorLog: ImportJobErrorEntry[] | null
  /** `true` = este arquivo (mesmo hash) já tinha sido importado antes — não é erro, é aviso. */
  duplicate: boolean
  finishedAt: string | null
  /** Motivo de falha do BullMQ (evento `failed`) ou de falha do upload em si (erro de rede/axios). */
  failedReason: string | null
}

export interface ImportJobsState {
  items: ImportJobQueueItem[]
}

const initialState: ImportJobsState = { items: [] }

function findByClientId(
  state: ImportJobsState,
  clientId: string,
): ImportJobQueueItem | undefined {
  return state.items.find((item) => item.clientId === clientId)
}

function findByJobId(
  state: ImportJobsState,
  jobId: string,
): ImportJobQueueItem | undefined {
  return state.items.find((item) => item.jobId === jobId)
}

const importJobsSlice = createSlice({
  name: 'importJobs',
  initialState,
  reducers: {
    /** Upload iniciado — item entra na fila antes mesmo do backend confirmar o recebimento. */
    uploadStarted(
      state,
      action: PayloadAction<{
        clientId: string
        fileName: string
        importType: ImportJobType
      }>,
    ) {
      state.items.unshift({
        clientId: action.payload.clientId,
        jobId: null,
        fileName: action.payload.fileName,
        importType: action.payload.importType,
        status: 'uploading',
        uploadProgress: 0,
        processedRows: 0,
        totalRows: 0,
        errorCount: 0,
        errorLog: null,
        duplicate: false,
        finishedAt: null,
        failedReason: null,
      })
    },

    /** Progresso de transferência de bytes (`onUploadProgress` do Axios). */
    uploadProgressChanged(
      state,
      action: PayloadAction<{ clientId: string; progress: number }>,
    ) {
      const item = findByClientId(state, action.payload.clientId)
      if (item) item.uploadProgress = action.payload.progress
    },

    /** A própria chamada HTTP de upload falhou (rede, 4xx/5xx) — nunca chegou a existir um `ImportJob` no backend. */
    uploadFailed(
      state,
      action: PayloadAction<{ clientId: string; message: string }>,
    ) {
      const item = findByClientId(state, action.payload.clientId)
      if (item) {
        item.status = 'failed'
        item.failedReason = action.payload.message
      }
    },

    /** 202 do POST /financeiro/imports — upload novo, job enfileirado. */
    uploadAccepted(
      state,
      action: PayloadAction<{ clientId: string; jobId: string }>,
    ) {
      const item = findByClientId(state, action.payload.clientId)
      if (item) {
        item.jobId = action.payload.jobId
        item.status = 'queued'
        item.uploadProgress = 100
      }
    },

    /** 200 do POST /financeiro/imports com `duplicate: true` — mesmo hash já importado antes, não reprocessa. */
    uploadDuplicateDetected(
      state,
      action: PayloadAction<{ clientId: string } & ImportJobStatusResponse>,
    ) {
      const item = findByClientId(state, action.payload.clientId)
      if (item) {
        item.jobId = action.payload.id
        item.fileName = action.payload.fileName
        item.importType = action.payload.importType
        item.status = action.payload.status
        item.uploadProgress = 100
        item.totalRows = action.payload.totalRows
        item.processedRows = action.payload.processedRows
        item.errorCount = action.payload.errorCount
        item.errorLog = action.payload.errorLog
        item.finishedAt = action.payload.finishedAt
          ? action.payload.finishedAt.toString()
          : null
        item.duplicate = true
      }
    },

    /** Mensagem `progress` do WebSocket — granularidade por lote, nunca por linha individual (ver skill websocket-progress-pattern). */
    progressReceived(
      state,
      action: PayloadAction<{
        jobId: string
        processedRows: number
        totalRows: number
      }>,
    ) {
      const item = findByJobId(state, action.payload.jobId)
      if (item) {
        item.status = 'processing'
        item.processedRows = action.payload.processedRows
        item.totalRows = action.payload.totalRows
      }
    },

    /**
     * Snapshot completo de status — usado tanto pela mensagem `status` inicial do WebSocket
     * (job já tinha terminado antes de inscrever) quanto pelo fallback REST
     * (`GET .../status`, chamado manualmente após `completed` ou se o socket cair).
     */
    statusReceived(state, action: PayloadAction<ImportJobStatusResponse>) {
      const item = findByJobId(state, action.payload.id)
      if (item) {
        item.fileName = action.payload.fileName
        item.importType = action.payload.importType
        item.status = action.payload.status
        item.totalRows = action.payload.totalRows
        item.processedRows = action.payload.processedRows
        item.errorCount = action.payload.errorCount
        item.errorLog = action.payload.errorLog
        item.finishedAt = action.payload.finishedAt
          ? action.payload.finishedAt.toString()
          : null
      }
    },

    /** Mensagem `failed` do WebSocket (job do BullMQ falhou) ou `error` de autenticação da inscrição. */
    jobFailed(
      state,
      action: PayloadAction<{ jobId: string; failedReason: string }>,
    ) {
      const item = findByJobId(state, action.payload.jobId)
      if (item) {
        item.status = 'failed'
        item.failedReason = action.payload.failedReason
      }
    },

    /** Dispensa um item da fila (fechar o card de resumo) — sempre por `clientId`, estável em todas as fases. */
    jobDismissed(state, action: PayloadAction<{ clientId: string }>) {
      state.items = state.items.filter(
        (item) => item.clientId !== action.payload.clientId,
      )
    },
  },
})

export const {
  uploadStarted,
  uploadProgressChanged,
  uploadFailed,
  uploadAccepted,
  uploadDuplicateDetected,
  progressReceived,
  statusReceived,
  jobFailed,
  jobDismissed,
} = importJobsSlice.actions

export const importJobsReducer = importJobsSlice.reducer
