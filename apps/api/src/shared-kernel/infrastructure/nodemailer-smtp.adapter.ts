import nodemailer, { type Transporter } from 'nodemailer'

import type {
  EmailMessageInput,
  EmailSenderPort,
} from '../services/email-sender.port'

/**
 * Implementação real via SMTP puro (conta de e-mail já existente no plano de
 * hospedagem Hostinger — ver specs/comment-moderation-notification.md,
 * "Decisão: e-mail via SMTP"). Credenciais só via variável de ambiente,
 * nunca hardcoded/versionadas.
 */
export class NodemailerSmtpAdapter implements EmailSenderPort {
  private readonly transporter: Transporter
  private readonly from: string

  constructor(
    host: string,
    port: number,
    user: string,
    password: string,
    from: string,
  ) {
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass: password },
    })
    this.from = from
  }

  async send({ to, subject, html }: EmailMessageInput): Promise<void> {
    await this.transporter.sendMail({ from: this.from, to, subject, html })
  }
}
