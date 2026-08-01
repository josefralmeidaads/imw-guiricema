import type {
  NotifyScheduleWhatsAppResult,
  WhatsAppWebConnectionStatus as BackendConnectionStatus,
} from '@imw/shared'
import { create } from 'zustand'

/** `'sending'` e `'loading'` são estados LOCAIS de UI, nunca reportados
 *  pelo backend — o backend só conhece os 4 valores de
 *  `BackendConnectionStatus` (`@imw/shared`). `'sending'` cobre o clique de
 *  "Enviar por WhatsApp (canal alternativo)"; `'loading'` cobre a janela
 *  entre montar a tela e o PRIMEIRO dado chegar (REST ou WS) — sem ele o
 *  indicador mostraria "Desconectado" como se fosse um fato confirmado
 *  antes mesmo da primeira resposta do backend (viola "Estados de UI
 *  obrigatórios" do CLAUDE.md raiz: skeleton até o primeiro dado real). Ver
 *  specs/whatsapp-web-notificacao.md, "store". */
export type WhatsAppWebConnectionStatus =
  BackendConnectionStatus | 'sending' | 'loading'

/** Progresso de um envio pelo canal alternativo (ver
 *  specs/whatsapp-web-notificacao.md, "Progresso em tempo real do envio")
 *  — populado pelas mensagens `send_progress`/`send_completed` do MESMO WS
 *  de status (nunca um socket novo). `null` até o primeiro envio desta
 *  sessão de tela começar. */
export interface WhatsAppWebSendProgressState {
  sendId: string
  results: NotifyScheduleWhatsAppResult[]
  done: boolean
}

interface WhatsAppWebConnectionState {
  status: WhatsAppWebConnectionStatus
  qrCode: string | null
  lastError: string | null
  /** Último status de CONEXÃO conhecido (nunca 'sending') — guardado à
   *  parte pra `finishSending()` restaurar o valor certo em vez de assumir
   *  'connected' às cegas quando o envio termina (a sessão pode ter caído
   *  durante o envio). */
  connectionStatus: BackendConnectionStatus
  sendProgress: WhatsAppWebSendProgressState | null
  /** `true` entre pedir uma reconexão e o backend confirmar um desfecho
   *  (QR novo, sessão conectada ou erro de sessão). Existe porque o `202`
   *  de `POST /whatsapp-web/reconnect` responde `disconnected` de
   *  propósito — o QR só chega depois, pelo WS. Sem esta flag a tela
   *  mostrava "Canal alternativo desconectado — use Reconectar" logo
   *  DEPOIS de reconectar, como se o clique não tivesse feito nada (bug
   *  real relatado em 2026-08-01). */
  awaitingQr: boolean
  applyConnectionUpdate: (snapshot: {
    status: BackendConnectionStatus
    qr: string | null
    lastError: string | null
  }) => void
  /** Chamado ao disparar a reconexão, antes da resposta do backend. */
  markReconnectRequested: () => void
  /** Desconexão explícita nunca fica "esperando QR" — ver `disconnect()`. */
  clearAwaitingQr: () => void
  startSending: () => void
  finishSending: () => void
  /** Início de um novo envio (ver `notifyScheduleWhatsAppWebRequest`, que
   *  devolve o `sendId` assim que o backend responde `202`) — reseta o
   *  progresso guardado, mesmo se um envio anterior ainda estivesse
   *  marcado como "done" (a tela só permite 1 envio por vez, ver
   *  `midia-schedule-table.tsx`). */
  startSendProgress: (sendId: string) => void
  /** Uma pessoa resolvida (sent/skipped/error) chegou via `send_progress` —
   *  ignorado se não bater com o `sendId` em andamento (proteção contra
   *  mensagem de um envio anterior chegando atrasada). */
  appendSendResult: (
    sendId: string,
    result: NotifyScheduleWhatsAppResult,
  ) => void
  /** Envio concluído via `send_completed` — troca `results` pelo array
   *  final (fonte da verdade) e marca `done: true`. */
  completeSendProgress: (
    sendId: string,
    results: NotifyScheduleWhatsAppResult[],
  ) => void
}

/**
 * Estado de UI local do módulo whatsapp-web — Zustand porque é estado de UI
 * (indicador de status + QR), não fila multi-item (ver "Gerenciamento de
 * estado" no apps/admin/CLAUDE.md e a skill front-architecture-patterns).
 * Populado por `hooks/use-whatsapp-web-status.ts` a partir do `GET
 * /whatsapp-web/status` inicial + eventos de `/whatsapp-web/status/ws`.
 */
export const useWhatsAppWebConnectionStore = create<WhatsAppWebConnectionState>(
  (set, get) => ({
    // 'loading' até o primeiro snapshot real chegar (REST ou WS) — ver
    // comentário do tipo acima. `connectionStatus` já começa em
    // 'disconnected' porque é tipado como `BackendConnectionStatus` (sem
    // 'loading'); só é lido de fato por `finishSending`, que nunca roda
    // antes de um `applyConnectionUpdate` real (o botão de envio só habilita
    // com status === 'connected').
    status: 'loading',
    qrCode: null,
    lastError: null,
    connectionStatus: 'disconnected',
    sendProgress: null,
    awaitingQr: false,
    applyConnectionUpdate: ({ status, qr, lastError }) =>
      set({
        connectionStatus: status,
        // Se um envio estiver em andamento, não deixa o snapshot de conexão
        // "roubar" o indicador — o botão continua mostrando 'sending' até o
        // próprio envio terminar (ver finishSending).
        status: get().status === 'sending' ? 'sending' : status,
        qrCode: qr,
        lastError,
        // `disconnected` é o estado esperado ENQUANTO a sessão reinicia (o
        // próprio 202 de reconnect devolve isso), então só um desfecho de
        // verdade encerra a espera.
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
  }),
)
