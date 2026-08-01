import type {
  NotifyScheduleWhatsAppResult,
  WhatsAppWebConnectionStatus as BackendConnectionStatus,
} from '@imw/shared'
import { create } from 'zustand'

/** Sibling do store de Midia (whatsapp-web/store/whatsapp-web-connection.store.ts)
 *  -- estado TOTALMENTE separado, nunca compartilhado. `'loading'` cobre a
 *  janela antes do 1o snapshot chegar (REST ou WS); `'sending'` cobre o
 *  envio em andamento pelo canal alternativo. */
export type WhatsAppWebConnectionStatus =
  BackendConnectionStatus | 'sending' | 'loading'

/** Progresso de um envio pelo canal alternativo de Louvor -- mesmo shape do
 *  store de Midia, populado pelas mensagens `send_progress`/`send_completed`
 *  do MESMO WS de status (nunca um socket novo). `null` ate' o primeiro
 *  envio desta sessao de tela comecar. */
export interface WhatsAppWebLouvorSendProgressState {
  sendId: string
  results: NotifyScheduleWhatsAppResult[]
  done: boolean
}

interface WhatsAppWebLouvorConnectionState {
  status: WhatsAppWebConnectionStatus
  qrCode: string | null
  lastError: string | null
  /** Ultimo status de CONEXAO conhecido (nunca 'sending') -- ver
   *  `finishSending`, mesmo racional do store de Midia. */
  connectionStatus: BackendConnectionStatus
  sendProgress: WhatsAppWebLouvorSendProgressState | null
  /** Ver `awaitingQr` no store de Midia -- reconexao pedida e ainda sem
   *  desfecho (o 202 responde `disconnected` de proposito). */
  awaitingQr: boolean
  applyConnectionUpdate: (snapshot: {
    status: BackendConnectionStatus
    qr: string | null
    lastError: string | null
  }) => void
  markReconnectRequested: () => void
  clearAwaitingQr: () => void
  startSending: () => void
  finishSending: () => void
  startSendProgress: (sendId: string) => void
  appendSendResult: (
    sendId: string,
    result: NotifyScheduleWhatsAppResult,
  ) => void
  completeSendProgress: (
    sendId: string,
    results: NotifyScheduleWhatsAppResult[],
  ) => void
}

export const useWhatsAppWebLouvorConnectionStore =
  create<WhatsAppWebLouvorConnectionState>((set, get) => ({
    status: 'loading',
    qrCode: null,
    lastError: null,
    connectionStatus: 'disconnected',
    sendProgress: null,
    awaitingQr: false,
    applyConnectionUpdate: ({ status, qr, lastError }) =>
      set({
        connectionStatus: status,
        status: get().status === 'sending' ? 'sending' : status,
        qrCode: qr,
        lastError,
        awaitingQr: status === 'disconnected' ? get().awaitingQr : false,
      }),
    markReconnectRequested: () => set({ awaitingQr: true }),
    clearAwaitingQr: () => set({ awaitingQr: false }),
    startSending: () => set({ status: 'sending' }),
    finishSending: () => set((state) => ({ status: state.connectionStatus })),
    startSendProgress: (sendId) =>
      set({ sendProgress: { sendId, results: [], done: false } }),
    appendSendResult: (sendId, result) =>
      set((state) => {
        if (state.sendProgress?.sendId !== sendId) return state
        return {
          sendProgress: {
            ...state.sendProgress,
            results: [...state.sendProgress.results, result],
          },
        }
      }),
    completeSendProgress: (sendId, results) =>
      set((state) => {
        if (state.sendProgress?.sendId !== sendId) return state
        return { sendProgress: { sendId, results, done: true } }
      }),
  }))
