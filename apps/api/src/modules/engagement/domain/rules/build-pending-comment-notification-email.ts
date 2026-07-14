const EXCERPT_MAX_LENGTH = 200

function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength).trimEnd()}…`
}

export interface BuildPendingCommentNotificationEmailInput {
  postTitle: string
  authorName: string
  commentContent: string
  adminUrl: string
}

export interface NotificationEmailContent {
  subject: string
  html: string
}

/**
 * Regra pura — só monta assunto/corpo, nenhuma chamada de rede aqui (mesmo
 * padrão de build-whatsapp-message.ts). Ver
 * specs/comment-moderation-notification.md, "Conteúdo do e-mail".
 */
export function buildPendingCommentNotificationEmail({
  postTitle,
  authorName,
  commentContent,
  adminUrl,
}: BuildPendingCommentNotificationEmailInput): NotificationEmailContent {
  const excerpt = truncate(commentContent, EXCERPT_MAX_LENGTH)
  const moderationUrl = `${adminUrl}/conteudo`

  return {
    subject: `Novo comentário aguardando moderação — ${postTitle}`,
    html: `
      <p>Olá! <strong>${authorName}</strong> comentou no post "<strong>${postTitle}</strong>":</p>
      <blockquote>${excerpt}</blockquote>
      <p><a href="${moderationUrl}">Acesse o painel para aprovar ou rejeitar</a></p>
    `.trim(),
  }
}
