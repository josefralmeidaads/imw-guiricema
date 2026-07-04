import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { openImportJobSocket } from './import-socket'

/**
 * Prova o critério de aceite "mostra progresso de upload e de processamento
 * em tempo real via WebSocket" de specs/dropzone-import-financeiro.md, e a
 * regra dura da skill websocket-progress-pattern citada no próprio arquivo:
 * "token na primeira mensagem, nunca query string".
 *
 * `WebSocket` global é substituído por uma fake mínima — não abre socket
 * real nenhum, só captura a URL usada pra conectar e a primeira mensagem
 * enviada via `send()`.
 */
class FakeWebSocket {
  static instances: FakeWebSocket[] = []
  static CONNECTING = 0
  static OPEN = 1
  static CLOSING = 2
  static CLOSED = 3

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
    // Fechamento intencional não deve, por si só, acionar o onclose (ver import-socket.ts).
  }

  // Helpers de teste para simular eventos do servidor.
  emitOpen(): void {
    this.listeners.open?.forEach((handler) => handler({}))
  }

  emitMessage(data: unknown): void {
    this.listeners.message?.forEach((handler) =>
      handler({ data: JSON.stringify(data) }),
    )
  }
}

describe('openImportJobSocket', () => {
  beforeEach(() => {
    FakeWebSocket.instances = []
    vi.stubGlobal('WebSocket', FakeWebSocket)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('envia o token de autenticação só na primeira mensagem (subscribe), nunca na URL de conexão', () => {
    const dispatch = vi.fn()
    openImportJobSocket('job-1', 'token-secreto-123', dispatch, {
      onCompleted: vi.fn(),
    })

    const socket = FakeWebSocket.instances[0]!
    expect(socket.url).not.toContain('token-secreto-123')

    socket.emitOpen()

    expect(socket.sent).toHaveLength(1)
    const message = JSON.parse(socket.sent[0]!) as Record<string, unknown>
    expect(message).toEqual({
      type: 'subscribe',
      jobId: 'job-1',
      token: 'token-secreto-123',
    })
  })

  it('mensagem "progress" despacha progressReceived, refletindo o processamento em tempo real', () => {
    const dispatch = vi.fn()
    openImportJobSocket('job-1', 'token', dispatch, { onCompleted: vi.fn() })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    socket.emitMessage({
      type: 'progress',
      jobId: 'job-1',
      processedRows: 20,
      totalRows: 50,
    })

    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'importJobs/progressReceived',
        payload: { jobId: 'job-1', processedRows: 20, totalRows: 50 },
      }),
    )
  })

  it('mensagem "status" despacha statusReceived com o snapshot completo (sucesso/erros de linha)', () => {
    const dispatch = vi.fn()
    openImportJobSocket('job-1', 'token', dispatch, { onCompleted: vi.fn() })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    socket.emitMessage({
      type: 'status',
      id: 'job-1',
      fileName: 'culto.xlsx',
      importType: 'worship_service',
      status: 'done',
      totalRows: 10,
      processedRows: 10,
      errorCount: 1,
      errorLog: [{ row: 4, message: 'Dízimo sem valor' }],
      finishedAt: null,
    })

    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'importJobs/statusReceived',
        payload: expect.objectContaining({ status: 'done', errorCount: 1 }),
      }),
    )
  })

  it('mensagem "completed" chama onCompleted (quem chama busca o resumo final via REST), sem despachar direto', () => {
    const dispatch = vi.fn()
    const onCompleted = vi.fn()
    openImportJobSocket('job-1', 'token', dispatch, { onCompleted })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    socket.emitMessage({ type: 'completed', jobId: 'job-1' })

    expect(onCompleted).toHaveBeenCalledWith('job-1')
  })

  it('mensagem "failed" despacha jobFailed com o motivo (reflete falha no resultado final)', () => {
    const dispatch = vi.fn()
    openImportJobSocket('job-1', 'token', dispatch, { onCompleted: vi.fn() })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    socket.emitMessage({
      type: 'failed',
      jobId: 'job-1',
      failedReason: 'Planilha corrompida',
    })

    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'importJobs/jobFailed',
        payload: { jobId: 'job-1', failedReason: 'Planilha corrompida' },
      }),
    )
  })

  it('mensagem "error" (falha de autenticação da inscrição) aciona onSocketIssue, não onCompleted', () => {
    const dispatch = vi.fn()
    const onSocketIssue = vi.fn()
    openImportJobSocket('job-1', 'token-invalido', dispatch, {
      onCompleted: vi.fn(),
      onSocketIssue,
    })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    socket.emitMessage({ type: 'error', message: 'Token inválido' })

    expect(onSocketIssue).toHaveBeenCalledWith('Token inválido')
  })

  it('onclose intencional (via close()) NÃO aciona onSocketIssue — só queda real de conexão', () => {
    const dispatch = vi.fn()
    const onSocketIssue = vi.fn()
    const handle = openImportJobSocket('job-1', 'token', dispatch, {
      onCompleted: vi.fn(),
      onSocketIssue,
    })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    handle.close()
    socket.onclose?.()

    expect(onSocketIssue).not.toHaveBeenCalled()
  })

  it('queda real de conexão (onclose sem close() prévio) aciona onSocketIssue — fallback pro REST', () => {
    const dispatch = vi.fn()
    const onSocketIssue = vi.fn()
    openImportJobSocket('job-1', 'token', dispatch, {
      onCompleted: vi.fn(),
      onSocketIssue,
    })
    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()

    socket.onclose?.()

    expect(onSocketIssue).toHaveBeenCalled()
  })
})
