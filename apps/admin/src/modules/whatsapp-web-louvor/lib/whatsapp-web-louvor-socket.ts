import type {
  NotifyScheduleWhatsAppResult,
  WhatsAppWebConnectionStatus,
} from '@imw/shared'

type WhatsAppWebLouvorSocketMessage =
  | {
      type: 'status'
      status: WhatsAppWebConnectionStatus
      qr: string | null
      lastError: string | null
    }
  | {
      type: 'send_progress'
      sendId: string
      result: NotifyScheduleWhatsAppResult
    }
  | {
      type: 'send_completed'
      sendId: string
      results: NotifyScheduleWhatsAppResult[]
    }
  | { type: 'error'; message: string }

export interface WhatsAppWebLouvorSocketCallbacks {
  onStatus: (snapshot: {
    status: WhatsAppWebConnectionStatus
    qr: string | null
    lastError: string | null
  }) => void
  /** Uma pessoa/grupo resolvido (sent/skipped/error) durante um envio --
   *  MESMA conexao WS do status, nunca um socket novo (mesmo padrao de
   *  Midia, ver whatsapp-web/lib/whatsapp-web-socket.ts). */
  onSendProgress?: (
    sendId: string,
    result: NotifyScheduleWhatsAppResult,
  ) => void
  onSendCompleted?: (
    sendId: string,
    results: NotifyScheduleWhatsAppResult[],
  ) => void
  onSocketIssue?: (message: string) => void
  onReconnectAttempt?: (attempt: number, maxAttempts: number) => void
  onReconnectExhausted?: () => void
}

export interface WhatsAppWebLouvorSocketHandle {
  close: () => void
}

function buildWebSocketUrl(): string {
  const apiUrl = new URL(
    import.meta.env.VITE_API_URL || 'http://localhost:3001',
  )
  const protocol = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${apiUrl.host}/whatsapp-web-louvor/status/ws`
}

const MAX_RECONNECT_ATTEMPTS = 5
const BASE_RECONNECT_DELAY_MS = 1000

function reconnectDelayMs(attempt: number): number {
  return BASE_RECONNECT_DELAY_MS * 2 ** (attempt - 1)
}

/**
 * Sibling de whatsapp-web/lib/whatsapp-web-socket.ts (Midia) -- sessao
 * TOTALMENTE separada (endpoint proprio), mesmo padrao de reconexao
 * automatica com backoff exponencial.
 */
export function openWhatsAppWebLouvorStatusSocket(
  token: string,
  callbacks: WhatsAppWebLouvorSocketCallbacks,
): WhatsAppWebLouvorSocketHandle {
  let socket: WebSocket
  let disposed = false
  let reconnectAttempt = 0
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null

  function handleMessage(event: MessageEvent<string>): void {
    let message: WhatsAppWebLouvorSocketMessage
    try {
      message = JSON.parse(event.data) as WhatsAppWebLouvorSocketMessage
    } catch {
      return
    }

    if (message.type === 'status') {
      callbacks.onStatus({
        status: message.status,
        qr: message.qr,
        lastError: message.lastError,
      })
    } else if (message.type === 'send_progress') {
      callbacks.onSendProgress?.(message.sendId, message.result)
    } else if (message.type === 'send_completed') {
      callbacks.onSendCompleted?.(message.sendId, message.results)
    } else if (message.type === 'error') {
      callbacks.onSocketIssue?.(message.message)
    }
  }

  function handleUnexpectedDrop(message: string): void {
    if (disposed) return
    callbacks.onSocketIssue?.(message)

    if (reconnectAttempt >= MAX_RECONNECT_ATTEMPTS) {
      callbacks.onReconnectExhausted?.()
      return
    }

    reconnectAttempt += 1
    callbacks.onReconnectAttempt?.(reconnectAttempt, MAX_RECONNECT_ATTEMPTS)
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      if (!disposed) connect()
    }, reconnectDelayMs(reconnectAttempt))
  }

  function connect(): void {
    socket = new WebSocket(buildWebSocketUrl())

    socket.addEventListener('open', () => {
      reconnectAttempt = 0
      socket.send(JSON.stringify({ type: 'subscribe', token }))
    })

    socket.addEventListener('message', handleMessage)

    socket.onclose = () => {
      handleUnexpectedDrop(
        'A conexao de status do WhatsApp Web (Louvor) foi encerrada.',
      )
    }

    socket.onerror = () => {
      handleUnexpectedDrop(
        'Nao foi possivel acompanhar o status do WhatsApp Web (Louvor) em tempo real.',
      )
    }
  }

  connect()

  return {
    close: () => {
      disposed = true
      if (reconnectTimer) {
        clearTimeout(reconnectTimer)
        reconnectTimer = null
      }
      socket.onclose = null
      socket.onerror = null
      socket.close()
    },
  }
}
