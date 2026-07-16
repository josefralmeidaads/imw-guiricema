import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { ContentAdminDirectoryPort } from '../../../../shared-kernel/services/content-admin-directory.port'
import type { EmailSenderPort } from '../../../../shared-kernel/services/email-sender.port'
import type { PostRepository } from '../../../posts-events/domain/repositories/posts-events.repository'
import type { PostComment } from '../../domain/entities/engagement.entities'
import type { PostCommentRepository } from '../../domain/repositories/engagement.repository'
import { buildPendingCommentNotificationEmail } from '../../domain/rules/build-pending-comment-notification-email'

export interface CreateCommentInput {
  postId: string
  visitorId: string | null
  authorName: string
  content: string
}

/**
 * POST /posts/:id/comments — sempre cria `pending` (pré-moderação
 * obrigatória, ver specs/post-engagement.md). O schema Zod de borda
 * (createCommentSchema) já não expõe `status` no body; aqui reforçamos de
 * novo nunca repassar nada além dos 2 campos esperados pro repositório,
 * pra nenhum caminho futuro (ex. um novo controller) conseguir forçar
 * outro status na criação.
 *
 * Notificação por e-mail (ver specs/comment-moderation-notification.md) é
 * best-effort: `Promise.allSettled` nunca `Promise.all`, e qualquer falha
 * (SMTP indisponível, zero destinatário) é só logada — o visitante sempre
 * recebe sucesso ao comentar, a notificação nunca bloqueia nem aparece na
 * resposta HTTP.
 */
export class CreateCommentUseCase {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly postCommentRepository: PostCommentRepository,
    private readonly contentAdminDirectory: ContentAdminDirectoryPort,
    private readonly emailSender: EmailSenderPort,
    private readonly adminUrl: string,
  ) {}

  async execute(input: CreateCommentInput): Promise<PostComment> {
    const post = await this.postRepository.findById(input.postId)
    if (!post) {
      throw new NotFoundError(`Post ${input.postId} não encontrado`)
    }

    const comment = await this.postCommentRepository.create({
      postId: input.postId,
      visitorId: input.visitorId,
      authorName: input.authorName,
      content: input.content,
    })

    await this.notifyContentAdmins(post.title, input.authorName, input.content)

    return comment
  }

  private async notifyContentAdmins(
    postTitle: string,
    authorName: string,
    commentContent: string,
  ): Promise<void> {
    try {
      const emails =
        await this.contentAdminDirectory.listActiveContentAdminEmails()
      if (emails.length === 0) return

      const { subject, html } = buildPendingCommentNotificationEmail({
        postTitle,
        authorName,
        commentContent,
        adminUrl: this.adminUrl,
      })

      const results = await Promise.allSettled(
        emails.map((to) => this.emailSender.send({ to, subject, html })),
      )
      for (const result of results) {
        if (result.status === 'rejected') {
          console.error(
            'Falha ao notificar content_admin de comentário pendente:',
            result.reason,
          )
        }
      }
    } catch (error) {
      console.error(
        'Falha ao buscar destinatários de notificação de comentário pendente:',
        error,
      )
    }
  }
}
