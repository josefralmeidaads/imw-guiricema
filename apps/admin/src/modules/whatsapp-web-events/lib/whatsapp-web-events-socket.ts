import type { WhatsAppWebConnectionStatus } from '@imw/shared'

type WhatsAppWebEventsSocketMessage =
  | {
      type: 'status'
      status: WhatsAppWebConnectionStatus
      qr: string | null
      lastError: string | null
    }
  | { type: 'error'; message: string }

export interface WhatsAppWebEventsSocketCallbacks {
  onStatus: (snapshot: {
    status: WhatsAppWebConnectionStatus
    qr: string | null
    lastError: string | null
  }) => void
  onSocketIssue?: (message: string) => void
  onReconnectAttempt?: (attempt: number, maxAttempts: number) => void
  onReconnectExhausted?: () => void
}

export interface WhatsAppWebEventsSocketHandle {
  close: () => void
}

function buildWebSocketUrl(): string {
  const apiUrl = new URL(
    import.meta.env.VITE_API_URL || 'http://localhost:3000',
  )
  const protocol = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${apiUrl.host}/whatsapp-web-events/status/ws`
}

const MAX_RECONNECT_ATTEMPTS = 5
const BASE_RECONNECT_DELAY_MS = 1000

function reconnectDelayMs(attempt: number): number {
  return BASE_RECONNECT_DELAY_MS * 2 ** (attempt - 1)
}

/**
 * Sibling de whatsapp-web-louvor/lib/whatsapp-web-louvor-socket.ts -- sessao
 * TOTALMENTE separada (endpoint proprio), mesmo padrao de reconexao
 * automatica com backoff exponencial.
 */
export function openWhatsAppWebEventsStatusSocket(
  token: string,
  callbacks: WhatsAppWebEventsSocketCallbacks,
): WhatsAppWebEventsSocketHandle {
  let socket: WebSocket
  let disposed = false
  let reconnectAttempt = 0
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null

  function handleMessage(event: MessageEvent<string>): void {
    let message: WhatsAppWebEventsSocketMessage
    try {
      message = JSON.parse(event.data) as WhatsAppWebEventsSocketMessage
    } catch {
      return
    }

    if (message.type === 'status') {
      callbacks.onStatus({
        status: message.status,
        qr: message.qr,
        lastError: message.lastError,
      })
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
        'A conexao de status do WhatsApp Web (Agenda IA) foi encerrada.',
      )
    }

    socket.onerror = () => {
      handleUnexpectedDrop(
        'Nao foi possivel acompanhar o status do WhatsApp Web (Agenda IA) em tempo real.',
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
