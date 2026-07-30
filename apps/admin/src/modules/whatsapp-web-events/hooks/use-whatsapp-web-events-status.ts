import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useRef, useState } from 'react'

import { triggerSessionExpired } from '../../../lib/api-client'
import { useAuth } from '../../auth/auth-context'
import {
  disconnectWhatsAppWebEventsRequest,
  fetchWhatsAppWebEventsStatusRequest,
  reconnectWhatsAppWebEventsRequest,
} from '../api'
import {
  openWhatsAppWebEventsStatusSocket,
  type WhatsAppWebEventsSocketHandle,
} from '../lib/whatsapp-web-events-socket'
import { useWhatsAppWebEventsConnectionStore } from '../store/whatsapp-web-events-connection.store'

export interface UseWhatsAppWebEventsStatusResult {
  status: ReturnType<
    typeof useWhatsAppWebEventsConnectionStore.getState
  >['status']
  qrCode: string | null
  lastError: string | null
  reconnect: () => Promise<void>
  isReconnecting: boolean
  disconnect: () => Promise<void>
  isDisconnecting: boolean
}

/**
 * Sibling de whatsapp-web-louvor/hooks/use-whatsapp-web-louvor-status.ts --
 * sessao TOTALMENTE separada (endpoints/WS proprios). So conecta quando
 * `enabled` (RBAC de escrita da Agenda IA: content_admin/super_admin).
 */
export function useWhatsAppWebEventsStatus(
  enabled: boolean,
): UseWhatsAppWebEventsStatusResult {
  const { accessToken } = useAuth()
  const applyConnectionUpdate = useWhatsAppWebEventsConnectionStore(
    (state) => state.applyConnectionUpdate,
  )
  const status = useWhatsAppWebEventsConnectionStore((state) => state.status)
  const qrCode = useWhatsAppWebEventsConnectionStore((state) => state.qrCode)
  const lastError = useWhatsAppWebEventsConnectionStore(
    (state) => state.lastError,
  )

  const socketRef = useRef<WhatsAppWebEventsSocketHandle | null>(null)
  const cancelledRef = useRef(false)
  const [isReconnecting, setIsReconnecting] = useState(false)
  const [isDisconnecting, setIsDisconnecting] = useState(false)

  const refreshFromRest = useCallback((): void => {
    fetchWhatsAppWebEventsStatusRequest()
      .then((snapshot) => {
        if (!cancelledRef.current) applyConnectionUpdate(snapshot)
      })
      .catch(() => {
        // Sem sinal nenhum -- status atual permanece.
      })
  }, [applyConnectionUpdate])

  const reconnect = useCallback(async (): Promise<void> => {
    setIsReconnecting(true)
    try {
      const snapshot = await reconnectWhatsAppWebEventsRequest()
      applyConnectionUpdate(snapshot)
    } catch {
      refreshFromRest()
    } finally {
      setIsReconnecting(false)
    }
  }, [applyConnectionUpdate, refreshFromRest])

  const disconnect = useCallback(async (): Promise<void> => {
    setIsDisconnecting(true)
    try {
      const snapshot = await disconnectWhatsAppWebEventsRequest()
      applyConnectionUpdate(snapshot)
    } catch {
      refreshFromRest()
    } finally {
      setIsDisconnecting(false)
    }
  }, [applyConnectionUpdate, refreshFromRest])

  useEffect(() => {
    if (!enabled || !accessToken) return

    cancelledRef.current = false
    refreshFromRest()

    socketRef.current = openWhatsAppWebEventsStatusSocket(accessToken, {
      onStatus: applyConnectionUpdate,
      onSocketIssue: refreshFromRest,
      onReconnectAttempt: (attempt) => {
        if (attempt !== 1) return
        toast({
          title: 'Conexao em tempo real perdida',
          description:
            'Tentando reconectar automaticamente ao canal do WhatsApp (Agenda IA)...',
        })
      },
      onReconnectExhausted: () => {
        triggerSessionExpired()
      },
    })

    return () => {
      cancelledRef.current = true
      socketRef.current?.close()
      socketRef.current = null
    }
  }, [enabled, accessToken, applyConnectionUpdate, refreshFromRest])

  return {
    status,
    qrCode,
    lastError,
    reconnect,
    isReconnecting,
    disconnect,
    isDisconnecting,
  }
}
