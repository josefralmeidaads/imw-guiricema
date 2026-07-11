import type { WhatsAppWebStatusResponse } from '@imw/shared'

import type { RegistrableSocket } from '../../../../shared-kernel/websocket/websocket-job-registry'

export interface WhatsAppWebStatusMessage extends WhatsAppWebStatusResponse {
  type: 'status'
}

/**
 * Broadcast simples pra todos os sockets inscritos em
 * `/whatsapp-web/status/ws` — mais simples que `WebSocketJobRegistry`
 * (genérico, por `jobId`) porque só existe UMA sessão WhatsApp-Web por
 * instância da API (ver specs/whatsapp-web-notificacao.md, "Fora de
 * escopo": múltiplas sessões simultâneas não são suportadas). Sem chave,
 * sem `Map` — só um `Set` de sockets.
 */
export class WhatsAppWebStatusBroadcaster {
  private readonly sockets = new Set<RegistrableSocket>()

  subscribe(socket: RegistrableSocket): void {
    this.sockets.add(socket)
  }

  unsubscribe(socket: RegistrableSocket): void {
    this.sockets.delete(socket)
  }

  broadcast(snapshot: WhatsAppWebStatusResponse): void {
    const payload = JSON.stringify({
      type: 'status',
      ...snapshot,
    } satisfies WhatsAppWebStatusMessage)
    for (const socket of this.sockets) {
      if (socket.readyState === socket.OPEN) {
        socket.send(payload)
      }
    }
  }
}
