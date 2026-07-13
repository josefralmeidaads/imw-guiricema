import type { WhatsAppWebConnectionStatus } from '@imw/shared'

import type {
  WhatsAppWebStatusSnapshot,
  WhatsAppWebStatusSource,
} from '../../modules/whatsapp-web/infrastructure/client/whatsapp-web-client.service'

/**
 * Fake em memória de `WhatsAppWebStatusSource` — nunca instancia
 * `Client`/puppeteer de verdade (mesmo princípio dos demais fakes deste
 * diretório). Usado por `buildTestApp` pra registrar as rotas de
 * `whatsapp-web` sem depender de uma sessão real.
 */
export class FakeWhatsAppWebStatusSource implements WhatsAppWebStatusSource {
  private status: WhatsAppWebConnectionStatus = 'disconnected'
  private qr: string | null = null
  private lastError: string | null = null

  reconnectCalls = 0
  disconnectCalls = 0
  private nextReconnectError: Error | null = null

  /** Simula o `reconnect()` real rejeitando — usado pelo teste que garante
   *  que o controller nunca deixa isso virar um 500 cru (ver
   *  whatsapp-web.routes.spec.ts). */
  setNextReconnectError(message: string): void {
    this.nextReconnectError = new Error(message)
  }

  setSnapshot(snapshot: Partial<WhatsAppWebStatusSnapshot>): void {
    if (snapshot.status !== undefined) this.status = snapshot.status
    if (snapshot.qr !== undefined) this.qr = snapshot.qr
    if (snapshot.lastError !== undefined) this.lastError = snapshot.lastError
  }

  getSnapshot(): WhatsAppWebStatusSnapshot {
    return { status: this.status, qr: this.qr, lastError: this.lastError }
  }

  async reconnect(): Promise<void> {
    this.reconnectCalls += 1
    if (this.nextReconnectError) {
      const error = this.nextReconnectError
      this.nextReconnectError = null
      this.status = 'auth_failure'
      this.lastError = error.message
      throw error
    }
    this.status = 'disconnected'
    this.qr = null
    this.lastError = null
  }

  async disconnect(): Promise<void> {
    this.disconnectCalls += 1
    this.status = 'disconnected'
    this.qr = null
    this.lastError = null
  }
}
