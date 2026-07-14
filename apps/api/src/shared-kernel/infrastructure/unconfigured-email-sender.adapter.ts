import type {
  EmailMessageInput,
  EmailSenderPort,
} from '../services/email-sender.port'

/**
 * Usado quando SMTP_HOST/SMTP_USER/SMTP_PASSWORD não estão no `.env` (ver
 * specs/comment-moderation-notification.md) — mesmo racional de
 * UnconfiguredWhatsAppSenderAdapter: construir um transporter SMTP sem
 * credenciais válidas não deve derrubar a aplicação inteira no boot. Este
 * stub deixa o resto da API subir normalmente; só a própria notificação
 * falha, isolada, quando de fato usada.
 */
export class UnconfiguredEmailSenderAdapter implements EmailSenderPort {
  async send(_input: EmailMessageInput): Promise<void> {
    throw new Error(
      'Integração de e-mail não configurada — defina SMTP_HOST, SMTP_USER e SMTP_PASSWORD no .env',
    )
  }
}
