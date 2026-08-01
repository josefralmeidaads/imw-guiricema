import { toast } from '@imw/ui-kit'
import { useCallback, useEffect, useRef, useState } from 'react'

import { triggerSessionExpired } from '../../../lib/api-client'
import { useAuth } from '../../auth/auth-context'
import {
  disconnectWhatsAppWebRequest,
  fetchWhatsAppWebStatusRequest,
  reconnectWhatsAppWebRequest,
} from '../api'
import {
  openWhatsAppWebStatusSocket,
  type WhatsAppWebSocketHandle,
} from '../lib/whatsapp-web-socket'
import { useWhatsAppWebConnectionStore } from '../store/whatsapp-web-connection.store'

export interface UseWhatsAppWebStatusResult {
  status: ReturnType<typeof useWhatsAppWebConnectionStore.getState>['status']
  qrCode: string | null
  lastError: string | null
  /** Aciona `POST /whatsapp-web/reconnect` (ver
   *  specs/whatsapp-web-notificacao.md, "reconexão manual") — só a UI que já
   *  tem RBAC pra `GET /whatsapp-web/status` deve oferecer isso
   *  (`content_admin`/`super_admin`). Nunca lança: falha vira silêncio, o
   *  botão volta a ficar clicável e o WS/REST seguem reportando o último
   *  status conhecido. */
  reconnect: () => Promise<void>
  /** `true` enquanto a chamada de `reconnect()` está em andamento — cobre só
   *  a ida-e-volta da requisição (não a reconexão de fato, que continua em
   *  background e chega pelo WS como um novo snapshot). */
  isReconnecting: boolean
  /** Aciona `POST /whatsapp-web/disconnect` (logout de verdade — ver
   *  specs/whatsapp-web-notificacao.md, "botão desconectar"). Mesmo padrão
   *  de silêncio em erro que `reconnect()`: o indicador já reporta o
   *  estado real via REST/WS. */
  disconnect: () => Promise<void>
  /** `true` enquanto a chamada de `disconnect()` está em andamento. */
  isDisconnecting: boolean
  /** `true` entre pedir a reconexão e o backend confirmar um desfecho (QR
   *  novo, conectado ou erro) — ver `awaitingQr` no store. Diferente de
   *  `isReconnecting`, que cobre só a ida-e-volta HTTP (milissegundos). */
  awaitingQr: boolean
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
  const appendSendResult = useWhatsAppWebConnectionStore(
    (state) => state.appendSendResult,
  )
  const completeSendProgress = useWhatsAppWebConnectionStore(
    (state) => state.completeSendProgress,
  )
  const markReconnectRequested = useWhatsAppWebConnectionStore(
    (state) => state.markReconnectRequested,
  )
  const clearAwaitingQr = useWhatsAppWebConnectionStore(
    (state) => state.clearAwaitingQr,
  )
  const status = useWhatsAppWebConnectionStore((state) => state.status)
  const qrCode = useWhatsAppWebConnectionStore((state) => state.qrCode)
  const lastError = useWhatsAppWebConnectionStore((state) => state.lastError)
  const awaitingQr = useWhatsAppWebConnectionStore((state) => state.awaitingQr)

  const socketRef = useRef<WhatsAppWebSocketHandle | null>(null)
  const cancelledRef = useRef(false)
  const [isReconnecting, setIsReconnecting] = useState(false)
  const [isDisconnecting, setIsDisconnecting] = useState(false)

  // Extraído do useEffect abaixo pra ser reaproveitável dentro de
  // reconnect()/disconnect() — se a chamada de reconexão/desconexão falhar
  // por CORS/rede antes mesmo de chegar no backend, o front ainda
  // resincroniza com o estado real em vez de ficar preso no último snapshot
  // conhecido silenciosamente.
  const refreshFromRest = useCallback((): void => {
    fetchWhatsAppWebStatusRequest()
      .then((snapshot) => {
        if (!cancelledRef.current) applyConnectionUpdate(snapshot)
      })
      .catch(() => {
        // Sem sinal nenhum (nem WS, nem REST) — status atual permanece
        // (pode continuar em 'loading' se essa foi a 1ª tentativa); o
        // indicador nunca finge saber um estado que não foi confirmado.
      })
  }, [applyConnectionUpdate])

  const reconnect = useCallback(async (): Promise<void> => {
    setIsReconnecting(true)
    // Marcado ANTES da chamada: o `202` responde `disconnected` de propósito
    // (o QR novo só chega depois, pelo WS), então sem isso a tela voltaria a
    // dizer "desconectado, use Reconectar" no instante seguinte ao clique.
    markReconnectRequested()
    try {
      const snapshot = await reconnectWhatsAppWebRequest()
      applyConnectionUpdate(snapshot)
    } catch {
      // A chamada pode ter falhado antes mesmo de chegar no backend (CORS,
      // rede) — o snapshot local não reflete isso sozinho, então força um
      // refetch REST em vez de só ficar em silêncio (bug real: sem isso, o
      // indicador ficava preso no último status conhecido mesmo quando a
      // reconexão nem chegou a rodar no servidor).
      refreshFromRest()
    } finally {
      setIsReconnecting(false)
    }
  }, [applyConnectionUpdate, markReconnectRequested, refreshFromRest])

  const disconnect = useCallback(async (): Promise<void> => {
    setIsDisconnecting(true)
    clearAwaitingQr()
    try {
      const snapshot = await disconnectWhatsAppWebRequest()
      applyConnectionUpdate(snapshot)
    } catch {
      // Mesmo racional de reconnect() acima.
      refreshFromRest()
    } finally {
      setIsDisconnecting(false)
    }
  }, [applyConnectionUpdate, clearAwaitingQr, refreshFromRest])

  useEffect(() => {
    if (!enabled || !accessToken) return

    cancelledRef.current = false
    refreshFromRest()

    // Reconexão automática do WS (mudança de decisão 2026-07-13, ver
    // lib/whatsapp-web-socket.ts — antes era DE PROPÓSITO sem reconexão).
    // O fallback REST (onSocketIssue → refreshFromRest) continua rodando em
    // paralelo como rede de segurança durante as tentativas, não é mais a
    // ÚNICA saída quando o socket cai.
    socketRef.current = openWhatsAppWebStatusSocket(accessToken, {
      onStatus: applyConnectionUpdate,
      onSendProgress: appendSendResult,
      onSendCompleted: completeSendProgress,
      onSocketIssue: refreshFromRest,
      onReconnectAttempt: (attempt) => {
        // Só avisa na 1ª tentativa de cada queda — um toast por queda,
        // nunca um por tentativa (evitar spam durante o backoff de até 5
        // tentativas).
        if (attempt !== 1) return
        toast({
          title: 'Conexão em tempo real perdida',
          description:
            'Tentando reconectar automaticamente ao canal alternativo do WhatsApp…',
        })
      },
      onReconnectExhausted: () => {
        // Todas as tentativas automáticas esgotaram — presume-se sessão
        // expirada. Reaproveita o MESMO fluxo do interceptor 401
        // (api-client.ts), nunca um logout paralelo: limpa a sessão, mostra
        // o toast padrão "Sessão expirada" e o RoleGuard redireciona pro
        // /login sozinho.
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
