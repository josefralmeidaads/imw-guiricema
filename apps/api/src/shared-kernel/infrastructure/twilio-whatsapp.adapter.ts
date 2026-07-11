import twilio from 'twilio'

import type {
  WhatsAppMessageInput,
  WhatsAppSenderPort,
} from '../services/whatsapp-sender.port'

/**
 * Implementação real via Twilio WhatsApp API (ver
 * specs/escalacoes-whatsapp-notificacao.md, "Decisão: por que Twilio").
 * Credenciais só via variável de ambiente — nunca hardcoded/versionadas.
 *
 * `TWILIO_WHATSAPP_FROM` é o número já provisionado (sandbox em
 * desenvolvimento, número de produção aprovado depois) SEM o prefixo
 * "whatsapp:" — este adapter adiciona o prefixo, quem configura o `.env`
 * não precisa saber desse detalhe do protocolo do Twilio.
 */
export class TwilioWhatsAppAdapter implements WhatsAppSenderPort {
  private readonly client: twilio.Twilio
  private readonly from: string

  constructor(accountSid: string, authToken: string, from: string) {
    this.client = twilio(accountSid, authToken)
    this.from = from
  }

  async sendMessage({
    to,
    body,
    mediaUrl,
  }: WhatsAppMessageInput): Promise<void> {
    await this.client.messages.create({
      from: `whatsapp:${this.from}`,
      to: `whatsapp:${to}`,
      body,
      ...(mediaUrl ? { mediaUrl: [mediaUrl] } : {}),
    })
  }
}
