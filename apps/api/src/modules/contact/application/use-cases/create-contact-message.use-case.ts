import type { ContentAdminDirectoryPort } from '../../../../shared-kernel/services/content-admin-directory.port'
import type { EmailSenderPort } from '../../../../shared-kernel/services/email-sender.port'
import type { ContactMessage } from '../../domain/entities/contact.entities'
import type { ContactMessageRepository } from '../../domain/repositories/contact.repository'
import { buildNewContactMessageNotificationEmail } from '../../domain/rules/build-new-contact-message-notification-email'

export interface CreateContactMessageInput {
  name: string
  email: string
  message: string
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
 */
export class CreateContactMessageUseCase {
  constructor(
    private readonly contactMessageRepository: ContactMessageRepository,
    private readonly contentAdminDirectory: ContentAdminDirectoryPort,
    private readonly emailSender: EmailSenderPort,
    private readonly adminUrl: string,
  ) {}

  async execute(input: CreateContactMessageInput): Promise<ContactMessage> {
    const message = await this.contactMessageRepository.create({
      name: input.name,
      email: input.email,
      message: input.message,
    })

    await this.notifyContentAdmins(input.name, input.email, input.message)

    return message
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
