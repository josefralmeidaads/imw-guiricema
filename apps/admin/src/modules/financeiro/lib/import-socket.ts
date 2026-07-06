import type { ImportJobStatusResponse } from '@imw/shared'

import type { AppDispatch } from '../../../store'
import {
  jobFailed,
  progressReceived,
  statusReceived,
} from '../store/import-jobs.slice'

type ImportSocketMessage =
  | ({ type: 'status' } & ImportJobStatusResponse)
  | {
      type: 'progress'
      jobId: string
      processedRows: number
      totalRows: number
    }
  | { type: 'completed'; jobId: string }
  | { type: 'failed'; jobId: string; failedReason: string }
  | { type: 'error'; message: string }

export interface ImportSocketCallbacks {
  /** O evento `completed` não traz o resumo final (errorCount/errorLog) — quem chama busca via REST (fallback de confiabilidade da skill websocket-progress-pattern). */
  onCompleted: (jobId: string) => void
  /** Socket caiu ou a inscrição falhou na autenticação — o chamador decide se tenta o fallback REST de status. */
  onSocketIssue?: (message: string) => void
}

export interface ImportSocketHandle {
  close: () => void
}

function buildWebSocketUrl(): string {
  // ws://ou wss:// a partir da mesma origem de VITE_API_URL — nunca query string com token (ver skill websocket-progress-pattern).
  const apiUrl = new URL(
    import.meta.env.VITE_API_URL || 'http://localhost:3000',
  )
  const protocol = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${apiUrl.host}/financeiro/imports/ws`
}

/**
 * Abre a conexão WebSocket de acompanhamento de um `ImportJob`, envia a
 * mensagem de inscrição (token na PRIMEIRA MENSAGEM, nunca na URL — regra
 * dura de `authenticate-import-socket.ts` no backend) e despacha as actions
 * do slice de fila conforme as mensagens chegam.
 *
 * Não faz reconexão automática — se a conexão cair, `onSocketIssue` avisa o
 * chamador, que pode cair pro fallback REST manualmente
 * (`fetchImportJobStatusRequest`) chamando `close()` deste handle antes.
 */
export function openImportJobSocket(
  jobId: string,
  token: string,
  dispatch: AppDispatch,
  callbacks: ImportSocketCallbacks,
): ImportSocketHandle {
  const socket = new WebSocket(buildWebSocketUrl())

  socket.addEventListener('open', () => {
    socket.send(JSON.stringify({ type: 'subscribe', jobId, token }))
  })

  socket.addEventListener('message', (event: MessageEvent<string>) => {
    let message: ImportSocketMessage
    try {
      message = JSON.parse(event.data) as ImportSocketMessage
    } catch {
      return
    }

    switch (message.type) {
      case 'status':
        dispatch(statusReceived(message))
        break
      case 'progress':
        dispatch(
          progressReceived({
            jobId: message.jobId,
            processedRows: message.processedRows,
            totalRows: message.totalRows,
          }),
        )
        break
      case 'completed':
        callbacks.onCompleted(message.jobId)
        break
      case 'failed':
        dispatch(
          jobFailed({
            jobId: message.jobId,
            failedReason: message.failedReason,
          }),
        )
        break
      case 'error':
        callbacks.onSocketIssue?.(message.message)
        break
    }
  })

  // `onclose`/`onerror` (não `addEventListener`) para poderem ser
  // desligados de propósito em `close()` — evita disparar `onSocketIssue`
  // como efeito colateral de um fechamento intencional do chamador.
  socket.onclose = () => {
    callbacks.onSocketIssue?.('A conexão de acompanhamento foi encerrada.')
  }

  socket.onerror = () => {
    callbacks.onSocketIssue?.(
      'Não foi possível acompanhar o progresso em tempo real.',
    )
  }

  return {
    close: () => {
      socket.onclose = null
      socket.onerror = null
      socket.close()
    },
  }
}
