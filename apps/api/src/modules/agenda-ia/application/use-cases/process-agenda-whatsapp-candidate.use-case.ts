import type { ContentAdminDirectoryPort } from '../../../../shared-kernel/services/content-admin-directory.port'
import type { EmailSenderPort } from '../../../../shared-kernel/services/email-sender.port'
import type { PostRepository } from '../../../posts-events/domain/repositories/posts-events.repository'
import { EventClassifierUnavailableError } from '../../domain/errors/event-classifier-unavailable.error'
import type {
  AgendaApprovalTokenRepository,
  AgendaApprovedSenderRepository,
} from '../../domain/repositories/agenda-ia.repository'
import { buildAgendaApprovalNotificationEmail } from '../../domain/rules/build-agenda-approval-notification-email'
import type { EventMessageClassifierPort } from '../../domain/services/event-message-classifier.port'
import type { OpaqueTokenService } from '../../domain/services/opaque-token.service'
import { AGENDA_APPROVAL_TOKEN_TTL_HOURS } from '../constants'

export interface ProcessAgendaWhatsAppCandidateInput {
  /** JID (`xxxxx@g.us`) do chat de origem — comparado com o grupo monitorado configurado no composition-root. */
  chatId: string
  /** Telefone E.164 de quem enviou a mensagem dentro do grupo — comparado
   *  contra AgendaApprovedSenderRepository, nunca contra o chatId (que é o
   *  grupo, não a pessoa). */
  senderPhone: string
  text: string | null
  imageBuffer: Buffer | null
  imageMimeType: string | null
  receivedAt: Date
}

export type ProcessAgendaWhatsAppCandidateResult =
  | { outcome: 'ignored' }
  | { outcome: 'unauthorized-sender' }
  | { outcome: 'not-event' }
  | { outcome: 'classifier-unavailable' }
  | { outcome: 'created'; postId: string }

/**
 * Substitui ProcessAgendaWhatsAppMessageUseCase (Fase 5c, ver
 * specs/agenda-whatsapp-ia-eventos.md) — lida com mensagens reais (flyer
 * de imagem, texto livre) em vez de um formato `AGENDA:` combinado. Fluxo:
 * chat errado → 'ignored' (sem log); remetente não autorizado → sem log
 * (custo zero, nunca chama IA); classificador diz "não é evento" (ou está
 * indisponível, ex. sem ANTHROPIC_API_KEY) → descarta sem criar post;
 * "é evento" → cria Post draft + AgendaApprovalToken + notifica
 * content_admin/super_admin por e-mail com link de aprovar/rejeitar
 * (best-effort, mesmo padrão de CreateCommentUseCase — falha de notificação
 * nunca desfaz o draft já criado).
 */
export class ProcessAgendaWhatsAppCandidateUseCase {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly approvedSenderRepository: AgendaApprovedSenderRepository,
    private readonly classifier: EventMessageClassifierPort,
    private readonly approvalTokenRepository: AgendaApprovalTokenRepository,
    private readonly opaqueTokenService: OpaqueTokenService,
    private readonly contentAdminDirectory: ContentAdminDirectoryPort,
    private readonly emailSender: EmailSenderPort,
    private readonly apiUrl: string,
    private readonly monitoredChatId: string,
    private readonly authorId: string,
  ) {}

  async execute(
    input: ProcessAgendaWhatsAppCandidateInput,
  ): Promise<ProcessAgendaWhatsAppCandidateResult> {
    if (input.chatId !== this.monitoredChatId) {
      return { outcome: 'ignored' }
    }

    const sender = await this.approvedSenderRepository.findActiveByPhone(
      input.senderPhone,
    )
    if (!sender) {
      return { outcome: 'unauthorized-sender' }
    }

    let classification
    try {
      classification = await this.classifier.classify({
        text: input.text,
        imageBuffer: input.imageBuffer,
        imageMimeType: input.imageMimeType,
        receivedAt: input.receivedAt,
      })
    } catch (error) {
      if (error instanceof EventClassifierUnavailableError) {
        return { outcome: 'classifier-unavailable' }
      }
      throw error
    }

    if (!classification.isEvent) {
      return { outcome: 'not-event' }
    }

    const post = await this.postRepository.create({
      type: 'event',
      title: classification.title,
      subtitle: null,
      description: classification.description,
      coverImageUrl: null,
      eventDate: classification.eventDate,
      eventLocation: classification.eventLocation,
      eventCategory: classification.eventCategory,
      authorId: this.authorId,
    })

    await this.createApprovalTokenAndNotify(post)

    return { outcome: 'created', postId: post.id }
  }

  private async createApprovalTokenAndNotify(post: {
    id: string
    title: string
    description: string
    eventDate: Date | null
    eventLocation: string | null
  }): Promise<void> {
    const generated = this.opaqueTokenService.generate()
    const expiresAt = new Date(
      Date.now() + AGENDA_APPROVAL_TOKEN_TTL_HOURS * 60 * 60 * 1000,
    )
    await this.approvalTokenRepository.create({
      postId: post.id,
      tokenHash: generated.hash,
      expiresAt,
    })

    try {
      const emails =
        await this.contentAdminDirectory.listActiveContentAdminEmails()
      if (emails.length === 0) return

      const approveUrl = `${this.apiUrl}/agenda-ia/approval/${generated.value}?action=approve`
      const rejectUrl = `${this.apiUrl}/agenda-ia/approval/${generated.value}?action=reject`

      const { subject, html } = buildAgendaApprovalNotificationEmail({
        title: post.title,
        description: post.description,
        // eventDate nunca é null aqui — todo Post type:'event' criado por
        // este use case sempre vem com data extraída pela IA.
        eventDate: post.eventDate as Date,
        eventLocation: post.eventLocation,
        approveUrl,
        rejectUrl,
      })

      const results = await Promise.allSettled(
        emails.map((to) => this.emailSender.send({ to, subject, html })),
      )
      for (const result of results) {
        if (result.status === 'rejected') {
          console.error(
            'Falha ao notificar content_admin de evento identificado por IA:',
            result.reason,
          )
        }
      }
    } catch (error) {
      console.error(
        'Falha ao buscar destinatários de notificação de evento identificado por IA:',
        error,
      )
    }
  }
}
