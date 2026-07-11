import type { WhatsAppWebConnectionStatus as BackendConnectionStatus } from '@imw/shared'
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

interface WhatsAppWebConnectionState {
  status: WhatsAppWebConnectionStatus
  qrCode: string | null
  lastError: string | null
  /** Último status de CONEXÃO conhecido (nunca 'sending') — guardado à
   *  parte pra `finishSending()` restaurar o valor certo em vez de assumir
   *  'connected' às cegas quando o envio termina (a sessão pode ter caído
   *  durante o envio). */
  connectionStatus: BackendConnectionStatus
  applyConnectionUpdate: (snapshot: {
    status: BackendConnectionStatus
    qr: string | null
    lastError: string | null
  }) => void
  startSending: () => void
  finishSending: () => void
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
    applyConnectionUpdate: ({ status, qr, lastError }) =>
      set({
        connectionStatus: status,
        // Se um envio estiver em andamento, não deixa o snapshot de conexão
        // "roubar" o indicador — o botão continua mostrando 'sending' até o
        // próprio envio terminar (ver finishSending).
        status: get().status === 'sending' ? 'sending' : status,
        qrCode: qr,
        lastError,
      }),
    startSending: () => set({ status: 'sending' }),
    finishSending: () => set((state) => ({ status: state.connectionStatus })),
  }),
)
