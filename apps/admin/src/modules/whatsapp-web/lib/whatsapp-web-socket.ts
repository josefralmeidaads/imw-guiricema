import type {
  NotifyScheduleWhatsAppResult,
  WhatsAppWebConnectionStatus,
} from '@imw/shared'

type WhatsAppWebSocketMessage =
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

export interface WhatsAppWebSocketCallbacks {
  onStatus: (snapshot: {
    status: WhatsAppWebConnectionStatus
    qr: string | null
    lastError: string | null
  }) => void
  /** Progresso do envio pelo canal alternativo (ver
   *  specs/whatsapp-web-notificacao.md, "Progresso em tempo real do
   *  envio") — reaproveita esta MESMA conexão WS de status, nunca um
   *  socket novo. Só o canal alternativo emite isso; o Twilio continua
   *  100% síncrono, sem nenhuma dessas mensagens. */
  onSendProgress?: (
    sendId: string,
    result: NotifyScheduleWhatsAppResult,
  ) => void
  onSendCompleted?: (
    sendId: string,
    results: NotifyScheduleWhatsAppResult[],
  ) => void
  /** Socket caiu ou a inscrição falhou na autenticação — o chamador decide
   *  se cai pro fallback REST (GET /whatsapp-web/status). */
  onSocketIssue?: (message: string) => void
}

export interface WhatsAppWebSocketHandle {
  close: () => void
}

function buildWebSocketUrl(): string {
  // ws:// ou wss:// a partir da mesma origem de VITE_API_URL — nunca query
  // string com token (ver skill websocket-progress-pattern), mesmo padrão
  // de modules/financeiro/lib/import-socket.ts.
  const apiUrl = new URL(
    import.meta.env.VITE_API_URL || 'http://localhost:3000',
  )
  const protocol = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${apiUrl.host}/whatsapp-web/status/ws`
}

/**
 * Espelha `modules/financeiro/lib/import-socket.ts`: token só na PRIMEIRA
 * MENSAGEM depois do `open` (nunca na URL), `onclose`/`onerror` via
 * propriedade (não `addEventListener`) pra poderem ser desligados de
 * propósito em `close()`, sem reconexão automática — quem cair recorre ao
 * fallback REST (`GET /whatsapp-web/status`, ver
 * hooks/use-whatsapp-web-status.ts).
 */
export function openWhatsAppWebStatusSocket(
  token: string,
  callbacks: WhatsAppWebSocketCallbacks,
): WhatsAppWebSocketHandle {
  const socket = new WebSocket(buildWebSocketUrl())

  socket.addEventListener('open', () => {
    socket.send(JSON.stringify({ type: 'subscribe', token }))
  })

  socket.addEventListener('message', (event: MessageEvent<string>) => {
    let message: WhatsAppWebSocketMessage
    try {
      message = JSON.parse(event.data) as WhatsAppWebSocketMessage
    } catch {
      return
    }

    switch (message.type) {
      case 'status':
        callbacks.onStatus({
          status: message.status,
          qr: message.qr,
          lastError: message.lastError,
        })
        break
      case 'send_progress':
        callbacks.onSendProgress?.(message.sendId, message.result)
        break
      case 'send_completed':
        callbacks.onSendCompleted?.(message.sendId, message.results)
        break
      case 'error':
        callbacks.onSocketIssue?.(message.message)
        break
    }
  })

  socket.onclose = () => {
    callbacks.onSocketIssue?.(
      'A conexão de status do WhatsApp Web foi encerrada.',
    )
  }

  socket.onerror = () => {
    callbacks.onSocketIssue?.(
      'Não foi possível acompanhar o status do WhatsApp Web em tempo real.',
    )
  }

  return {
    close: () => {
      socket.onclose = null
      socket.onerror = null
      socket.close()
    },
  }
}
