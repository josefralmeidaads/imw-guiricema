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
  })

  afterEach(() => {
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
})
