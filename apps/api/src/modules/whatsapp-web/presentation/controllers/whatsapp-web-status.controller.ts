import type { FastifyReply, FastifyRequest } from 'fastify'

import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { WhatsAppGroupSenderPort } from '../../../escalacoes/domain/services/whatsapp-group-sender.port'
import type { WhatsAppWebStatusSource } from '../../infrastructure/client/whatsapp-web-client.service'
import type { WhatsAppWebStatusBroadcaster } from '../websocket/whatsapp-web-status-broadcaster'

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
  constructor(
    private readonly client: WhatsAppWebStatusSource,
    private readonly sendProgressBroadcaster: WhatsAppWebStatusBroadcaster,
    // Grupos do canal alternativo (ver
    // specs/whatsapp-web-notificacao.md, "Envio pra grupo do WhatsApp") —
    // porta EXCLUSIVA deste canal, nunca implementada pelo Twilio.
    private readonly groupSender: WhatsAppGroupSenderPort,
  ) {}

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
   *  (até `ready`/`qr`) continua em andamento quando esta resposta sai.
   *
   *  Envolvido em try/catch: `reconnect()` já é tolerante às falhas internas
   *  esperadas (destroy()/rm() do client), mas nunca deixamos NENHUM erro
   *  inesperado escapar como 500 cru pro front — se algo mesmo assim
   *  escapar, o snapshot atual (que reflete o estado real do client,
   *  incluindo `auth_failure` com `lastError` preenchido) é o que volta,
   *  pra o front sempre ter um estado válido pra continuar tentando. */
  reconnect = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    try {
      await this.client.reconnect()
    } catch {
      // Ver comentário acima — nunca vira 500, o snapshot é a fonte de
      // verdade de qualquer jeito.
    }
    reply.status(202).send(this.client.getSnapshot())
  }

  /** `POST /whatsapp-web/disconnect` — desconexão explícita (ver
   *  `WhatsAppWebStatusSource.disconnect`, "botão desconectar"), mesmo
   *  formato de resposta de `reconnect` acima. Mesmo racional de
   *  try/catch — nunca 500 cru, o snapshot sempre reflete o estado real. */
  disconnect = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    try {
      await this.client.disconnect()
    } catch {
      // Ver comentário de reconnect acima.
    }
    reply.status(202).send(this.client.getSnapshot())
  }

  /** `GET /whatsapp-web/send-progress` — fallback REST do progresso do
   *  envio pelo canal alternativo (ver
   *  `WhatsAppWebStatusBroadcaster.getSendProgressSnapshot`), exigido pela
   *  skill `websocket-progress-pattern` pro caso do WS cair no meio de um
   *  envio. `idle` (sendId null) quando nenhum envio nunca rodou nesta
   *  instância da API. */
  getSendProgress = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    reply.send(this.sendProgressBroadcaster.getSendProgressSnapshot())
  }

  /** `GET /whatsapp-web/groups` — lista os grupos que a sessão conectada do
   *  canal alternativo participa (ver `WhatsAppGroupSenderPort.listGroups`),
   *  pro seletor de modo "Grupo" no front (EXCLUSIVO do canal alternativo —
   *  a API oficial do WhatsApp/Twilio nem tem essa rota). Sessão não pronta
   *  (ou qualquer outra falha do client) nunca vira 500 cru — sempre um 400
   *  com mensagem clara, mesma filosofia de reconnect/disconnect acima. */
  listGroups = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    try {
      const groups = await this.groupSender.listGroups()
      reply.send(groups)
    } catch (error) {
      throw new BadRequestError(
        error instanceof Error
          ? error.message
          : 'Não foi possível listar os grupos do canal alternativo.',
      )
    }
  }
}
