/**
 * Shape mínimo de socket que o registry precisa — estruturalmente compatível
 * com `WebSocket` de `ws` (usado por @fastify/websocket) sem precisar
 * importar o pacote `ws` diretamente aqui (que não é uma dependência direta
 * deste workspace, só transitiva via @fastify/websocket).
 */
export interface RegistrableSocket {
  readonly readyState: number
  readonly OPEN: number
  send(data: string): void
}

/**
 * Registry em memória de sockets inscritos por jobId (ver skill
 * websocket-progress-pattern). Genérico o suficiente pra qualquer módulo
 * futuro que precise de progresso em tempo real via WebSocket — hoje só o
 * import de planilha financeira usa (ver
 * apps/api/src/modules/financeiro/infrastructure/queue/import-queue-events.ts).
 *
 * Aceitável em memória nesta fase do projeto (processo único). Se escalar
 * pra múltiplas instâncias da API, trocar o armazenamento interno por Redis
 * Pub/Sub sem vazar essa mudança pra interface pública (`subscribe` /
 * `unsubscribe` / `emitToJob`) — nenhum chamador deve depender de como o
 * registry guarda os sockets internamente.
 */
export class WebSocketJobRegistry<TMessage> {
  private readonly socketsByJobId = new Map<string, Set<RegistrableSocket>>()

  subscribe(jobId: string, socket: RegistrableSocket): void {
    const bucket = this.socketsByJobId.get(jobId)
    if (bucket) {
      bucket.add(socket)
    } else {
      this.socketsByJobId.set(jobId, new Set([socket]))
    }
  }

  unsubscribe(jobId: string, socket: RegistrableSocket): void {
    const bucket = this.socketsByJobId.get(jobId)
    if (!bucket) return
    bucket.delete(socket)
    if (bucket.size === 0) {
      this.socketsByJobId.delete(jobId)
    }
  }

  emitToJob(jobId: string, message: TMessage): void {
    const bucket = this.socketsByJobId.get(jobId)
    if (!bucket) return
    const payload = JSON.stringify(message)
    for (const socket of bucket) {
      if (socket.readyState === socket.OPEN) {
        socket.send(payload)
      }
    }
  }
}

