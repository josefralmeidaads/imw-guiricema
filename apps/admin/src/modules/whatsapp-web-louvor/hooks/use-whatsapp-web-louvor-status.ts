import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useRef, useState } from 'react'

import { triggerSessionExpired } from '../../../lib/api-client'
import { useAuth } from '../../auth/auth-context'
import {
  disconnectWhatsAppWebLouvorRequest,
  fetchWhatsAppWebLouvorStatusRequest,
  reconnectWhatsAppWebLouvorRequest,
} from '../api'
import {
  openWhatsAppWebLouvorStatusSocket,
  type WhatsAppWebLouvorSocketHandle,
} from '../lib/whatsapp-web-louvor-socket'
import { useWhatsAppWebLouvorConnectionStore } from '../store/whatsapp-web-louvor-connection.store'

export interface UseWhatsAppWebLouvorStatusResult {
  status: ReturnType<
    typeof useWhatsAppWebLouvorConnectionStore.getState
  >['status']
  qrCode: string | null
  lastError: string | null
  reconnect: () => Promise<void>
  isReconnecting: boolean
  disconnect: () => Promise<void>
  isDisconnecting: boolean
  /** Ver `awaitingQr` no hook de Midia -- reconexao pedida e ainda sem
   *  desfecho (QR novo, conectado ou erro). */
  awaitingQr: boolean
}

/**
 * Sibling de whatsapp-web/hooks/use-whatsapp-web-status.ts (Midia) --
 * sessao TOTALMENTE separada (endpoints/WS proprios). So conecta quando
 * `enabled` (RBAC de escrita de Louvor: content_admin_louvor/super_admin).
 */
export function useWhatsAppWebLouvorStatus(
  enabled: boolean,
): UseWhatsAppWebLouvorStatusResult {
  const { accessToken } = useAuth()
  const applyConnectionUpdate = useWhatsAppWebLouvorConnectionStore(
    (state) => state.applyConnectionUpdate,
  )
  const appendSendResult = useWhatsAppWebLouvorConnectionStore(
    (state) => state.appendSendResult,
  )
  const completeSendProgress = useWhatsAppWebLouvorConnectionStore(
    (state) => state.completeSendProgress,
  )
  const markReconnectRequested = useWhatsAppWebLouvorConnectionStore(
    (state) => state.markReconnectRequested,
  )
  const clearAwaitingQr = useWhatsAppWebLouvorConnectionStore(
    (state) => state.clearAwaitingQr,
  )
  const status = useWhatsAppWebLouvorConnectionStore((state) => state.status)
  const qrCode = useWhatsAppWebLouvorConnectionStore((state) => state.qrCode)
  const lastError = useWhatsAppWebLouvorConnectionStore(
    (state) => state.lastError,
  )
  const awaitingQr = useWhatsAppWebLouvorConnectionStore(
    (state) => state.awaitingQr,
  )

  const socketRef = useRef<WhatsAppWebLouvorSocketHandle | null>(null)
  const cancelledRef = useRef(false)
  const [isReconnecting, setIsReconnecting] = useState(false)
  const [isDisconnecting, setIsDisconnecting] = useState(false)

  const refreshFromRest = useCallback((): void => {
    fetchWhatsAppWebLouvorStatusRequest()
      .then((snapshot) => {
        if (!cancelledRef.current) applyConnectionUpdate(snapshot)
      })
      .catch(() => {
        // Sem sinal nenhum -- status atual permanece.
      })
  }, [applyConnectionUpdate])

  const reconnect = useCallback(async (): Promise<void> => {
    setIsReconnecting(true)
    // Ver o hook de Midia: o 202 responde `disconnected` de proposito, o QR
    // novo so' chega depois pelo WS.
    markReconnectRequested()
    try {
      const snapshot = await reconnectWhatsAppWebLouvorRequest()
      applyConnectionUpdate(snapshot)
    } catch {
      refreshFromRest()
    } finally {
      setIsReconnecting(false)
    }
  }, [applyConnectionUpdate, markReconnectRequested, refreshFromRest])

  const disconnect = useCallback(async (): Promise<void> => {
    setIsDisconnecting(true)
    clearAwaitingQr()
    try {
      const snapshot = await disconnectWhatsAppWebLouvorRequest()
      applyConnectionUpdate(snapshot)
    } catch {
      refreshFromRest()
    } finally {
      setIsDisconnecting(false)
    }
  }, [applyConnectionUpdate, clearAwaitingQr, refreshFromRest])

  useEffect(() => {
    if (!enabled || !accessToken) return

    cancelledRef.current = false
    refreshFromRest()

    socketRef.current = openWhatsAppWebLouvorStatusSocket(accessToken, {
      onStatus: applyConnectionUpdate,
      onSendProgress: appendSendResult,
      onSendCompleted: completeSendProgress,
      onSocketIssue: refreshFromRest,
      onReconnectAttempt: (attempt) => {
        if (attempt !== 1) return
        toast({
          title: 'Conexao em tempo real perdida',
          description:
            'Tentando reconectar automaticamente ao canal alternativo do WhatsApp (Louvor)...',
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
  }, [
    enabled,
    accessToken,
    applyConnectionUpdate,
    appendSendResult,
    completeSendProgress,
    refreshFromRest,
  ])

  return {
    status,
    qrCode,
    lastError,
    reconnect,
    isReconnecting,
    disconnect,
    isDisconnecting,
    awaitingQr,
  }
}
