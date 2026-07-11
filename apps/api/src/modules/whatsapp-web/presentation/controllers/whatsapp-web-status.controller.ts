import type { FastifyReply, FastifyRequest } from 'fastify'

import type { WhatsAppWebStatusSource } from '../../infrastructure/client/whatsapp-web-client.service'

/**
 * `GET /whatsapp-web/status` — estado atual síncrono, consumido pelo front
 * antes do WS conectar (ver specs/whatsapp-web-notificacao.md, "estado
 * inicial + WS pra atualização"). Sem use case/domain — não há regra de
 * negócio nem entidade de banco aqui, só expõe o snapshot em memória do
 * singleton do client (mesma justificativa do módulo não ter camada
 * domain/application robusta). Depende só da interface enxuta
 * `WhatsAppWebStatusSource` — nunca da classe concreta
 * `WhatsAppWebClientService` (regra de que presentation só depende de
 * abstração, ver apps/api/CLAUDE.md), o que também permite testar este
 * controller com um fake em memória.
 */
export class WhatsAppWebStatusController {
  constructor(private readonly client: WhatsAppWebStatusSource) {}

  getStatus = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    reply.send(this.client.getSnapshot())
  }

  /** `POST /whatsapp-web/reconnect` — recuperação manual (ver
   *  specs/whatsapp-web-notificacao.md, "reconexão manual"). `reconnect()`
   *  só aguarda a parte síncrona (destruir client velho, apagar sessão,
   *  recriar client) — a nova sessão inicializa em background, o QR novo
   *  chega pelo WS de status como sempre. `202` porque a reconexão de fato
   *  (até `ready`/`qr`) continua em andamento quando esta resposta sai. */
  reconnect = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.client.reconnect()
    reply.status(202).send(this.client.getSnapshot())
  }
}
