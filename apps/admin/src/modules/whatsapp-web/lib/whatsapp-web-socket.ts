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
  /** Socket caiu ou a inscrição falhou na autenticação — disparado em TODA
   *  queda (inclusive as que ainda vão tentar reconectar), pra quem
   *  consome continuar caindo pro fallback REST (GET /whatsapp-web/status)
   *  como rede de segurança enquanto a reconexão automática (abaixo) roda
   *  em paralelo. */
  onSocketIssue?: (message: string) => void
  /** Nova tentativa de reconexão automática iniciada (`attempt` começa em
   *  1, nunca chamado pro fallback REST). Útil pra indicador visual
   *  ("Tentando reconectar…") — quem consome decide se mostra algo, não é
   *  obrigatório. */
  onReconnectAttempt?: (attempt: number, maxAttempts: number) => void
  /** Todas as `MAX_RECONNECT_ATTEMPTS` tentativas de reconexão automática
   *  falharam — presume-se sessão expirada (o token enviado na 1ª
   *  mensagem pode não ser mais válido). Quem consome decide o que fazer
   *  (ver hooks/use-whatsapp-web-status.ts, que aciona o mesmo fluxo de
   *  `onSessionExpired` já usado pelo interceptor 401 do api-client, nunca
   *  um fluxo de logout paralelo). */
  onReconnectExhausted?: () => void
}

export interface WhatsAppWebSocketHandle {
  close: () => void
}

function buildWebSocketUrl(): string {
  // ws:// ou wss:// a partir da mesma origem de VITE_API_URL — nunca query
  // string com token (ver skill websocket-progress-pattern), mesmo padrão
  // de modules/financeiro/lib/import-socket.ts.
  const apiUrl = new URL(
    import.meta.env.VITE_API_URL || 'http://localhost:3001',
  )
  const protocol = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${apiUrl.host}/whatsapp-web/status/ws`
}

/** Máximo de tentativas automáticas antes de desistir e assumir sessão
 *  expirada — nunca reconectar em loop infinito sem parar. */
const MAX_RECONNECT_ATTEMPTS = 5
const BASE_RECONNECT_DELAY_MS = 1000

/** Backoff exponencial: 1s, 2s, 4s, 8s, 16s (tentativas 1 a 5). */
function reconnectDelayMs(attempt: number): number {
  return BASE_RECONNECT_DELAY_MS * 2 ** (attempt - 1)
}

/**
 * Espelha `modules/financeiro/lib/import-socket.ts`: token só na PRIMEIRA
 * MENSAGEM depois do `open` (nunca na URL). `onclose`/`onerror` via
 * propriedade (não `addEventListener`) pra poderem ser desligados de
 * propósito em `close()`.
 *
 * **Mudança de decisão (2026-07-13)**: esta função já foi DE PROPÓSITO sem
 * reconexão automática (só delegava pro fallback REST via `onSocketIssue`,
 * ver `hooks/use-whatsapp-web-status.ts`). O usuário pediu pra mudar isso
 * depois de um teste ao vivo: agora, toda queda não-intencional
 * (onclose/onerror) tenta reconectar sozinha com backoff exponencial
 * (`MAX_RECONNECT_ATTEMPTS` tentativas, 1s/2s/4s/8s/16s) — o fallback REST
 * continua rodando em paralelo como rede de segurança (`onSocketIssue`
 * ainda dispara em toda queda, não só na primeira). Se todas as tentativas
 * esgotarem, `onReconnectExhausted` avisa quem consome pra tratar como
 * possível sessão expirada, em vez de deixar o indicador de status travado
 * pra sempre no último snapshot conhecido.
 */
export function openWhatsAppWebStatusSocket(
  token: string,
  callbacks: WhatsAppWebSocketCallbacks,
): WhatsAppWebSocketHandle {
  let socket: WebSocket
  let disposed = false
  let reconnectAttempt = 0
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null

  function handleMessage(event: MessageEvent<string>): void {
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
      // Conexão de transporte confirmada — zera o contador pra próxima
      // queda voltar a ter as MAX_RECONNECT_ATTEMPTS tentativas completas.
      reconnectAttempt = 0
      socket.send(JSON.stringify({ type: 'subscribe', token }))
    })

    socket.addEventListener('message', handleMessage)

    socket.onclose = () => {
      handleUnexpectedDrop('A conexão de status do WhatsApp Web foi encerrada.')
    }

    socket.onerror = () => {
      handleUnexpectedDrop(
        'Não foi possível acompanhar o status do WhatsApp Web em tempo real.',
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
