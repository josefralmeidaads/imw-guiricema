import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { openWhatsAppWebStatusSocket } from './whatsapp-web-socket'

/**
 * Mesmo princípio de modules/financeiro/lib/import-socket.spec.ts — prova a
 * regra dura da skill websocket-progress-pattern ("token na primeira
 * mensagem, nunca query string") pro WS de status do canal alternativo
 * whatsapp-web.js (ver specs/whatsapp-web-notificacao.md). `WebSocket`
 * global substituído por uma fake mínima, sem socket real nenhum.
 */
class FakeWebSocket {
  static instances: FakeWebSocket[] = []

  readonly url: string
  sent: string[] = []
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  private listeners: Record<string, ((event: unknown) => void)[]> = {}

  constructor(url: string) {
    this.url = url
    FakeWebSocket.instances.push(this)
  }

  addEventListener(type: string, handler: (event: unknown) => void): void {
    this.listeners[type] ??= []
    this.listeners[type]!.push(handler)
  }

  send(data: string): void {
    this.sent.push(data)
  }

  close(): void {
    // Fechamento intencional não deve, por si só, acionar o onclose.
  }

  emitOpen(): void {
    this.listeners.open?.forEach((handler) => handler({}))
  }

  emitMessage(data: unknown): void {
    this.listeners.message?.forEach((handler) =>
      handler({ data: JSON.stringify(data) }),
    )
  }
}

describe('openWhatsAppWebStatusSocket', () => {
  beforeEach(() => {
    FakeWebSocket.instances = []
    vi.stubGlobal('WebSocket', FakeWebSocket)
    // Reconexão automática (2026-07-13) agenda `setTimeout` real — os testes
    // de backoff abaixo precisam controlar o relógio manualmente.
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('envia o token de autenticação só na primeira mensagem (subscribe), nunca na URL de conexão', () => {
    openWhatsAppWebStatusSocket('token-secreto-123', { onStatus: vi.fn() })

    const socket = FakeWebSocket.instances[0]!
    expect(socket.url).not.toContain('token-secreto-123')

    socket.emitOpen()

    expect(socket.sent).toHaveLength(1)
    const message = JSON.parse(socket.sent[0]!) as Record<string, unknown>
    expect(message).toEqual({ type: 'subscribe', token: 'token-secreto-123' })
  })

  it('mensagem "status" repassa o snapshot completo pro callback onStatus', () => {
    const onStatus = vi.fn()
    openWhatsAppWebStatusSocket('token', { onStatus })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    socket.emitMessage({
      type: 'status',
      status: 'qr_pending',
      qr: '2@abc123...',
      lastError: null,
    })

    expect(onStatus).toHaveBeenCalledWith({
      status: 'qr_pending',
      qr: '2@abc123...',
      lastError: null,
    })
  })

  it('mensagem "error" (falha de autenticação da inscrição) aciona onSocketIssue', () => {
    const onSocketIssue = vi.fn()
    openWhatsAppWebStatusSocket('token-invalido', {
      onStatus: vi.fn(),
      onSocketIssue,
    })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    socket.emitMessage({ type: 'error', message: 'Token inválido' })

    expect(onSocketIssue).toHaveBeenCalledWith('Token inválido')
  })

  it('onclose intencional (via close()) NÃO aciona onSocketIssue — só queda real de conexão', () => {
    const onSocketIssue = vi.fn()
    const handle = openWhatsAppWebStatusSocket('token', {
      onStatus: vi.fn(),
      onSocketIssue,
    })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    handle.close()
    socket.onclose?.()

    expect(onSocketIssue).not.toHaveBeenCalled()
  })

  it('queda real de conexão (onclose sem close() prévio) aciona onSocketIssue', () => {
    const onSocketIssue = vi.fn()
    openWhatsAppWebStatusSocket('token', { onStatus: vi.fn(), onSocketIssue })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    socket.onclose?.()

    expect(onSocketIssue).toHaveBeenCalled()
  })

  it('mensagem "send_progress" repassa sendId + resultado da pessoa pro callback onSendProgress', () => {
    const onSendProgress = vi.fn()
    openWhatsAppWebStatusSocket('token', {
      onStatus: vi.fn(),
      onSendProgress,
    })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    socket.emitMessage({
      type: 'send_progress',
      sendId: 'send-1',
      result: { userId: 'user-a', userName: 'Ana', status: 'sent' },
    })

    expect(onSendProgress).toHaveBeenCalledWith('send-1', {
      userId: 'user-a',
      userName: 'Ana',
      status: 'sent',
    })
  })

  it('mensagem "send_completed" repassa sendId + array completo pro callback onSendCompleted', () => {
    const onSendCompleted = vi.fn()
    openWhatsAppWebStatusSocket('token', {
      onStatus: vi.fn(),
      onSendCompleted,
    })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    socket.emitMessage({
      type: 'send_completed',
      sendId: 'send-1',
      results: [{ userId: 'user-a', userName: 'Ana', status: 'sent' }],
    })

    expect(onSendCompleted).toHaveBeenCalledWith('send-1', [
      { userId: 'user-a', userName: 'Ana', status: 'sent' },
    ])
  })

  it('reconecta automaticamente após 1-2 quedas (backoff) e zera o contador ao ter sucesso', () => {
    const onReconnectAttempt = vi.fn()
    const onReconnectExhausted = vi.fn()
    openWhatsAppWebStatusSocket('token-abc', {
      onStatus: vi.fn(),
      onSocketIssue: vi.fn(),
      onReconnectAttempt,
      onReconnectExhausted,
    })

    const first = FakeWebSocket.instances[0]!
    first.emitOpen()
    first.onclose?.() // 1ª queda
    vi.advanceTimersByTime(1000)

    const second = FakeWebSocket.instances[1]!
    second.onclose?.() // 2ª queda, ainda sem sucesso
    vi.advanceTimersByTime(2000)

    const third = FakeWebSocket.instances[2]!
    third.emitOpen() // reconecta com sucesso na 2ª tentativa automática

    expect(third.sent).toHaveLength(1)
    const message = JSON.parse(third.sent[0]!) as Record<string, unknown>
    expect(message).toEqual({ type: 'subscribe', token: 'token-abc' })
    expect(onReconnectAttempt).toHaveBeenNthCalledWith(1, 1, 5)
    expect(onReconnectAttempt).toHaveBeenNthCalledWith(2, 2, 5)
    expect(onReconnectAttempt).toHaveBeenCalledTimes(2)
    expect(onReconnectExhausted).not.toHaveBeenCalled()

    // Uma queda NOVA depois do sucesso reinicia a contagem em 1 (nunca
    // continua de onde parou) — prova que o contador zera no open.
    third.onclose?.()
    expect(onReconnectAttempt).toHaveBeenNthCalledWith(3, 1, 5)
  })

  it('esgota as 5 tentativas de reconexão automática e aciona onReconnectExhausted (presume sessão expirada)', () => {
    const onReconnectAttempt = vi.fn()
    const onReconnectExhausted = vi.fn()
    const onSocketIssue = vi.fn()
    openWhatsAppWebStatusSocket('token', {
      onStatus: vi.fn(),
      onSocketIssue,
      onReconnectAttempt,
      onReconnectExhausted,
    })

    // Backoff exponencial: 1s, 2s, 4s, 8s, 16s — nenhuma das 5 tentativas
    // chega a emitir `open` (todas falham), então a 6ª queda esgota de vez.
    const delays = [1000, 2000, 4000, 8000, 16000]
    for (const delay of delays) {
      const current =
        FakeWebSocket.instances[FakeWebSocket.instances.length - 1]!
      current.onclose?.()
      vi.advanceTimersByTime(delay)
    }

    expect(onReconnectExhausted).not.toHaveBeenCalled()

    const last = FakeWebSocket.instances[FakeWebSocket.instances.length - 1]!
    last.onclose?.() // 6ª queda — nunca agenda uma 6ª tentativa

    expect(onReconnectAttempt).toHaveBeenCalledTimes(5)
    expect(onReconnectAttempt).toHaveBeenNthCalledWith(1, 1, 5)
    expect(onReconnectAttempt).toHaveBeenNthCalledWith(5, 5, 5)
    expect(onReconnectExhausted).toHaveBeenCalledTimes(1)
    // onSocketIssue (fallback REST) continua dispachando em toda queda,
    // inclusive as que também tentam reconectar automaticamente.
    expect(onSocketIssue).toHaveBeenCalledTimes(6)
    expect(FakeWebSocket.instances).toHaveLength(6) // inicial + 5 reconexões
  })

  it('close() intencional durante o backoff cancela o timer pendente — nunca reconecta depois de fechado de propósito', () => {
    const onReconnectAttempt = vi.fn()
    const handle = openWhatsAppWebStatusSocket('token', {
      onStatus: vi.fn(),
      onSocketIssue: vi.fn(),
      onReconnectAttempt,
    })

    const first = FakeWebSocket.instances[0]!
    first.onclose?.() // queda real — agenda reconexão em 1s
    expect(onReconnectAttempt).toHaveBeenCalledTimes(1)

    handle.close()
    vi.advanceTimersByTime(5000)

    // Sem novo WebSocket criado depois do close() intencional, mesmo tendo
    // avançado o relógio além do delay agendado.
    expect(FakeWebSocket.instances).toHaveLength(1)
  })
})
