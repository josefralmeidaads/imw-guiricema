import type { ContentAdminDirectoryPort } from '../../../../shared-kernel/services/content-admin-directory.port'
import type { EmailSenderPort } from '../../../../shared-kernel/services/email-sender.port'
import type { WhatsAppSenderPort } from '../../../../shared-kernel/services/whatsapp-sender.port'
import type { ContactMessage } from '../../domain/entities/contact.entities'
import type { ContactMessageRepository } from '../../domain/repositories/contact.repository'
import { buildNewContactMessageNotificationEmail } from '../../domain/rules/build-new-contact-message-notification-email'
import { buildVisitRequestWhatsAppMessage } from '../../domain/rules/build-visit-request-whatsapp-message'
import type { VisitRequestLogPort } from '../../domain/services/visit-request-log.port'

export interface CreateContactMessageInput {
  name: string
  email: string
  message: string
  /** `X-Visitor-Id` (ver specs/visitor-identity.md) — opcional, header
   *  ausente/malformado vira `null`, nunca bloqueia o envio do formulário. */
  visitorId: string | null
}

/**
 * POST /contact — pública, sem auth (ver specs/site-contact-form.md).
 * Sempre grava `status: 'new'` (o repositório nem aceita outro valor no
 * input, ver ContactMessageRepository.create).
 *
 * Notificação por e-mail é best-effort: `Promise.allSettled` nunca
 * `Promise.all`, e qualquer falha (SMTP indisponível, zero destinatário) é
 * só logada — o visitante sempre recebe sucesso ao enviar a mensagem, a
 * notificação nunca bloqueia nem aparece na resposta HTTP. Mesmo padrão de
 * CreateCommentUseCase (módulo engagement).
 *
 * Fase 6 (ver specs/site-v2-content-expansion.md): TODA submissão deste
 * formulário — não só o CTA "Planeje sua visita", também "Quero participar"
 * (Cultos) e "Enviar pedido de oração" (Fallbacks de produção), já que os
 * três abrem o MESMO `ContactModal`/`POST /contact` — loga em Redis
 * (auditoria de "quem pediu visita") e avisa o Pr. Cláudio Flores por
 * WhatsApp. Ambos best-effort, mesmo racional do e-mail acima: falha aqui
 * nunca impede o visitante de ver sucesso.
 */
export class CreateContactMessageUseCase {
  constructor(
    private readonly contactMessageRepository: ContactMessageRepository,
    private readonly contentAdminDirectory: ContentAdminDirectoryPort,
    private readonly emailSender: EmailSenderPort,
    private readonly adminUrl: string,
    private readonly visitRequestLog: VisitRequestLogPort,
    private readonly whatsAppSender: WhatsAppSenderPort,
    private readonly pastorWhatsAppNumber: string,
  ) {}

  async execute(input: CreateContactMessageInput): Promise<ContactMessage> {
    const message = await this.contactMessageRepository.create({
      name: input.name,
      email: input.email,
      message: input.message,
    })

    await this.notifyContentAdmins(input.name, input.email, input.message)
    await this.logAndNotifyPastor(input.name, input.email, input.visitorId)

    return message
  }

  private async logAndNotifyPastor(
    name: string,
    email: string,
    visitorId: string | null,
  ): Promise<void> {
    try {
      await this.visitRequestLog.record({
        visitorId,
        name,
        email,
        at: new Date().toISOString(),
      })
    } catch (error) {
      console.error('Falha ao registrar pedido de visita no Redis:', error)
    }

    try {
      const body = buildVisitRequestWhatsAppMessage({
        visitorName: name,
        hour: new Date().getHours(),
      })
      await this.whatsAppSender.sendMessage({
        to: this.pastorWhatsAppNumber,
        body,
      })
    } catch (error) {
      console.error(
        'Falha ao avisar o pastor por WhatsApp sobre pedido de visita:',
        error,
      )
    }
  }

  private async notifyContentAdmins(
    name: string,
    email: string,
    message: string,
  ): Promise<void> {
    try {
      const emails =
        await this.contentAdminDirectory.listActiveContentAdminEmails()
      if (emails.length === 0) return

      const { subject, html } = buildNewContactMessageNotificationEmail({
        name,
        email,
        message,
        adminUrl: this.adminUrl,
      })

      const results = await Promise.allSettled(
        emails.map((to) => this.emailSender.send({ to, subject, html })),
      )
      for (const result of results) {
        if (result.status === 'rejected') {
          console.error(
            'Falha ao notificar content_admin de nova mensagem de contato:',
            result.reason,
          )
        }
      }
    } catch (error) {
      console.error(
        'Falha ao buscar destinatários de notificação de mensagem de contato:',
        error,
      )
    }
  }
}
