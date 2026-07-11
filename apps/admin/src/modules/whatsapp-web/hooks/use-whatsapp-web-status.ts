import { useEffect, useRef } from 'react'

import { useAuth } from '../../auth/auth-context'
import { fetchWhatsAppWebStatusRequest } from '../api'
import {
  openWhatsAppWebStatusSocket,
  type WhatsAppWebSocketHandle,
} from '../lib/whatsapp-web-socket'
import { useWhatsAppWebConnectionStore } from '../store/whatsapp-web-connection.store'

export interface UseWhatsAppWebStatusResult {
  status: ReturnType<typeof useWhatsAppWebConnectionStore.getState>['status']
  qrCode: string | null
  lastError: string | null
}

/**
 * Abre o socket de status (`/whatsapp-web/status/ws`) só enquanto `enabled`
 * for `true` — a tela de Mídia passa `canEdit` aqui (ver
 * specs/whatsapp-web-notificacao.md, "só quando a tela relevante está
 * visível, não global no shell"; `user_music` nem tem RBAC pra `GET
 * /whatsapp-web/status`, então nunca deve tentar conectar). Busca o estado
 * inicial via REST primeiro (skeleton antes do WS confirmar), depois
 * dispacha pro store Zustand conforme os eventos chegam.
 */
export function useWhatsAppWebStatus(
  enabled: boolean,
): UseWhatsAppWebStatusResult {
  const { accessToken } = useAuth()
  const applyConnectionUpdate = useWhatsAppWebConnectionStore(
    (state) => state.applyConnectionUpdate,
  )
  const status = useWhatsAppWebConnectionStore((state) => state.status)
  const qrCode = useWhatsAppWebConnectionStore((state) => state.qrCode)
  const lastError = useWhatsAppWebConnectionStore((state) => state.lastError)

  const socketRef = useRef<WhatsAppWebSocketHandle | null>(null)

  useEffect(() => {
    if (!enabled || !accessToken) return

    let cancelled = false
    const refreshFromRest = (): void => {
      fetchWhatsAppWebStatusRequest()
        .then((snapshot) => {
          if (!cancelled) applyConnectionUpdate(snapshot)
        })
        .catch(() => {
          // Sem sinal nenhum (nem WS, nem REST) — status atual permanece
          // (pode continuar em 'loading' se essa foi a 1ª tentativa); o
          // indicador nunca finge saber um estado que não foi confirmado.
        })
    }

    refreshFromRest()

    // Sem reconexão automática do WS (ver specs/whatsapp-web-notificacao.md,
    // "Fora de escopo") — mesmo padrão de
    // modules/financeiro/components/import-panel.tsx: quando o socket cai
    // ou a inscrição falha, cai pro fallback REST em vez de deixar o
    // indicador travado no último status conhecido silenciosamente.
    socketRef.current = openWhatsAppWebStatusSocket(accessToken, {
      onStatus: applyConnectionUpdate,
      onSocketIssue: refreshFromRest,
    })

    return () => {
      cancelled = true
      socketRef.current?.close()
      socketRef.current = null
    }
  }, [enabled, accessToken, applyConnectionUpdate])

  return { status, qrCode, lastError }
}
