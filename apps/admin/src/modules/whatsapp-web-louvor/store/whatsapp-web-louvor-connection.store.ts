import type { WhatsAppWebConnectionStatus as BackendConnectionStatus } from '@imw/shared'
import { create } from 'zustand'

/** Sibling do store de Midia (whatsapp-web/store/whatsapp-web-connection.store.ts)
 *  -- estado TOTALMENTE separado, nunca compartilhado. `'loading'` cobre a
 *  janela antes do 1o snapshot chegar (REST ou WS). Sem `sendProgress`
 *  aqui: o envio de Louvor e' sincrono (escopo reduzido, ver
 *  NotifyLouvorScheduleWhatsAppUseCase), nao precisa de progresso em tempo
 *  real por pessoa. */
export type WhatsAppWebConnectionStatus = BackendConnectionStatus | 'loading'

interface WhatsAppWebLouvorConnectionState {
  status: WhatsAppWebConnectionStatus
  qrCode: string | null
  lastError: string | null
  applyConnectionUpdate: (snapshot: {
    status: BackendConnectionStatus
    qr: string | null
    lastError: string | null
  }) => void
}

export const useWhatsAppWebLouvorConnectionStore =
  create<WhatsAppWebLouvorConnectionState>((set) => ({
    status: 'loading',
    qrCode: null,
    lastError: null,
    applyConnectionUpdate: ({ status, qr, lastError }) =>
      set({ status, qrCode: qr, lastError }),
  }))
