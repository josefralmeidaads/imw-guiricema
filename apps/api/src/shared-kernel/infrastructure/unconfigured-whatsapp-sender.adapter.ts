import type {
  WhatsAppMessageInput,
  WhatsAppSenderPort,
} from '../services/whatsapp-sender.port'

/**
 * Usado quando TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_WHATSAPP_FROM não
 * estão no `.env` (ver specs/escalacoes-whatsapp-notificacao.md) — construir
 * `TwilioWhatsAppAdapter` sem credenciais válidas derruba a aplicação
 * inteira no boot (o SDK do Twilio valida o formato do Account SID no
 * construtor). Este stub deixa o resto da API subir normalmente; só a
 * própria feature de notificação falha, com uma mensagem clara, quando de
 * fato usada — NotifyScheduleWhatsAppUseCase captura isso como resultado
 * `error` por pessoa, nunca derruba a request inteira.
 */
export class UnconfiguredWhatsAppSenderAdapter implements WhatsAppSenderPort {
  async sendMessage(_input: WhatsAppMessageInput): Promise<void> {
    throw new Error(
      'Integração com WhatsApp não configurada — defina TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN e TWILIO_WHATSAPP_FROM no .env',
    )
  }
}
