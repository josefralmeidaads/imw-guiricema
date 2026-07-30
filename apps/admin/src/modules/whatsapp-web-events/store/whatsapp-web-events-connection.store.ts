import type { WhatsAppWebConnectionStatus as BackendConnectionStatus } from '@imw/shared'
import { create } from 'zustand'

/** Sibling do store de Louvor (whatsapp-web-louvor/store/whatsapp-web-louvor-connection.store.ts)
 *  -- estado TOTALMENTE separado, nunca compartilhado. `'loading'` cobre a
 *  janela antes do 1o snapshot chegar (REST ou WS). */
export type WhatsAppWebConnectionStatus = BackendConnectionStatus | 'loading'

interface WhatsAppWebEventsConnectionState {
  status: WhatsAppWebConnectionStatus
  qrCode: string | null
  lastError: string | null
  applyConnectionUpdate: (snapshot: {
    status: BackendConnectionStatus
    qr: string | null
    lastError: string | null
  }) => void
}

export const useWhatsAppWebEventsConnectionStore =
  create<WhatsAppWebEventsConnectionState>((set) => ({
    status: 'loading',
    qrCode: null,
    lastError: null,
    applyConnectionUpdate: ({ status, qr, lastError }) =>
      set({ status, qrCode: qr, lastError }),
  }))
