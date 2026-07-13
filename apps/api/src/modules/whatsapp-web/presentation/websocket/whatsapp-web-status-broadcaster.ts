import type {
  NotifyScheduleWhatsAppResult,
  WhatsAppWebSendProgressSnapshot,
  WhatsAppWebStatusResponse,
} from '@imw/shared'

import type { RegistrableSocket } from '../../../../shared-kernel/websocket/websocket-job-registry'

export interface WhatsAppWebStatusMessage extends WhatsAppWebStatusResponse {
  type: 'status'
}

export interface WhatsAppWebSendProgressMessage {
  type: 'send_progress'
  sendId: string
  result: NotifyScheduleWhatsAppResult
}

export interface WhatsAppWebSendCompletedMessage {
  type: 'send_completed'
  sendId: string
  results: NotifyScheduleWhatsAppResult[]
}

const IDLE_SEND_PROGRESS: WhatsAppWebSendProgressSnapshot = {
  sendId: null,
  status: 'idle',
  results: [],
}

/**
 * Broadcast simples pra todos os sockets inscritos em
 * `/whatsapp-web/status/ws` — mais simples que `WebSocketJobRegistry`
 * (genérico, por `jobId`) porque só existe UMA sessão WhatsApp-Web por
 * instância da API (ver specs/whatsapp-web-notificacao.md, "Fora de
 * escopo": múltiplas sessões simultâneas não são suportadas). Sem chave,
 * sem `Map` — só um `Set` de sockets.
 *
 * Também guarda o progresso do envio pelo canal alternativo (ver
 * `NotifyScheduleWhatsAppUseCase.execute`, parâmetro `onPersonResult`) —
 * reaproveita a MESMA conexão WS de status já aberta pela tela (nunca um
 * socket/rota novos, ver specs/whatsapp-web-notificacao.md, "Progresso em
 * tempo real do envio"). Só guarda o envio mais recente — é o fallback REST
 * (`GET /whatsapp-web/send-progress`) exigido pela skill
 * `websocket-progress-pattern` quando o WS cair, mesma simplicidade de "uma
 * sessão só por instância da API" do resto desta classe.
 */
export class WhatsAppWebStatusBroadcaster {
  private readonly sockets = new Set<RegistrableSocket>()
  private sendProgress: WhatsAppWebSendProgressSnapshot = IDLE_SEND_PROGRESS

  subscribe(socket: RegistrableSocket): void {
    this.sockets.add(socket)
  }

  unsubscribe(socket: RegistrableSocket): void {
    this.sockets.delete(socket)
  }

  broadcast(snapshot: WhatsAppWebStatusResponse): void {
    this.send({
      type: 'status',
      ...snapshot,
    } satisfies WhatsAppWebStatusMessage)
  }

  /** Início de um novo envio — reseta o progresso guardado em memória.
   *  Chamado pelo controller ANTES de responder `202 { sendId }`, então o
   *  fallback REST (`GET /whatsapp-web/send-progress`) já reflete
   *  `status: 'sending'` mesmo que a request original nem tenha voltado
   *  ainda. */
  startSend(sendId: string): void {
    this.sendProgress = { sendId, status: 'sending', results: [] }
  }

  /** Uma pessoa resolvida (sent/skipped/error) — granularidade por PESSOA de
   *  propósito, desvio deliberado da regra "sempre por lote" da skill
   *  `websocket-progress-pattern` (ver specs/whatsapp-web-notificacao.md,
   *  justificativa: uma escala mensal tem tipicamente < 10 pessoas
   *  distintas, "lote" aqui já é pequeno o suficiente). */
  reportSendResult(sendId: string, result: NotifyScheduleWhatsAppResult): void {
    if (this.sendProgress.sendId !== sendId) return
    this.sendProgress = {
      ...this.sendProgress,
      results: [...this.sendProgress.results, result],
    }
    this.send({
      type: 'send_progress',
      sendId,
      result,
    } satisfies WhatsAppWebSendProgressMessage)
  }

  /** Envio inteiro concluído (ou abortado por erro inesperado do use case) —
   *  `results` é o array completo, mesmo shape de hoje (síncrono no canal
   *  Twilio). Sempre transiciona o tracker pra `done` quando o `sendId`
   *  ainda bate com o envio guardado — se outro envio já começou no meio
   *  (não deveria acontecer no front, mas é defensivo), o broadcast WS
   *  ainda sai, só o tracker em memória não é sobrescrito por um envio
   *  velho. */
  completeSend(sendId: string, results: NotifyScheduleWhatsAppResult[]): void {
    if (this.sendProgress.sendId === sendId) {
      this.sendProgress = { sendId, status: 'done', results }
    }
    this.send({
      type: 'send_completed',
      sendId,
      results,
    } satisfies WhatsAppWebSendCompletedMessage)
  }

  getSendProgressSnapshot(): WhatsAppWebSendProgressSnapshot {
    return this.sendProgress
  }

  private send(
    message:
      | WhatsAppWebStatusMessage
      | WhatsAppWebSendProgressMessage
      | WhatsAppWebSendCompletedMessage,
  ): void {
    const payload = JSON.stringify(message)
    for (const socket of this.sockets) {
      if (socket.readyState === socket.OPEN) {
        socket.send(payload)
      }
    }
  }
}
