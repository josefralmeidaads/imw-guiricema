import type {
  WhatsAppMessageInput,
  WhatsAppSenderPort,
} from '../../../shared-kernel/services/whatsapp-sender.port'
import type { WhatsAppWebSenderClient } from './client/whatsapp-web-client.service'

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
