import type {
  WhatsAppMessageInput,
  WhatsAppSenderPort,
} from '../../../shared-kernel/services/whatsapp-sender.port'
import type {
  WhatsAppGroupInfo,
  WhatsAppGroupSenderPort,
} from '../../escalacoes/domain/services/whatsapp-group-sender.port'
import type {
  WhatsAppWebGroupClient,
  WhatsAppWebSenderClient,
} from './client/whatsapp-web-client.service'

/**
 * `WhatsAppWebJsAdapter implements WhatsAppSenderPort` — segundo canal,
 * independente do Twilio (ver specs/whatsapp-web-notificacao.md). Delega ao
 * singleton `WhatsAppWebClientService`, injetado aqui só pela interface
 * enxuta `WhatsAppWebSenderClient` (permite testar com um fake, sem
 * instanciar puppeteer de verdade).
 *
 * Se a sessão não estiver `ready` (nunca pareada, ou caiu), rejeita com uma
 * mensagem clara ANTES de tentar `client.send` — `NotifyScheduleWhatsAppUseCase`
 * (reaproveitado tal como está, 0 linhas alteradas) já captura essa rejeição
 * como um resultado `error` isolado por pessoa, nunca deixa a exceção
 * "não tratada" subir e derrubar o lote inteiro.
 */
export class WhatsAppWebJsAdapter implements WhatsAppSenderPort {
  constructor(private readonly client: WhatsAppWebSenderClient) {}

  async sendMessage({
    to,
    body,
    mediaUrl,
  }: WhatsAppMessageInput): Promise<void> {
    if (!this.client.isReady()) {
      throw new Error(
        'Sessão do WhatsApp Web (canal alternativo) não está conectada — escaneie o QR code na tela de Mídia antes de enviar.',
      )
    }

    await this.client.send(to, body, mediaUrl)
  }
}

/**
 * `WhatsAppWebGroupSenderAdapter implements WhatsAppGroupSenderPort` —
 * capacidade EXCLUSIVA do canal alternativo (grupos de terceiros não são
 * suportados pela API oficial do WhatsApp/Twilio, ver skill
 * whatsapp-schedule-notification, "Envio pra grupo do WhatsApp"). Mesmo
 * racional de `WhatsAppWebJsAdapter` acima: rejeita com mensagem clara ANTES
 * de chegar em `client.listGroups()`/`client.sendToGroupChat()` se a sessão
 * não estiver `ready`.
 */
export class WhatsAppWebGroupSenderAdapter implements WhatsAppGroupSenderPort {
  constructor(
    private readonly client: WhatsAppWebSenderClient & WhatsAppWebGroupClient,
  ) {}

  private ensureReady(): void {
    if (!this.client.isReady()) {
      throw new Error(
        'Sessão do WhatsApp Web (canal alternativo) não está conectada — escaneie o QR code na tela de Mídia antes de continuar.',
      )
    }
  }

  async listGroups(): Promise<WhatsAppGroupInfo[]> {
    this.ensureReady()
    return this.client.listGroups()
  }

  async sendToGroup(
    groupId: string,
    body: string,
    mediaUrl?: string,
  ): Promise<void> {
    this.ensureReady()
    await this.client.sendToGroupChat(groupId, body, mediaUrl)
  }
}
