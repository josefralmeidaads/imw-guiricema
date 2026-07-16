const EXCERPT_MAX_LENGTH = 200

function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength).trimEnd()}…`
}

export interface BuildNewContactMessageNotificationEmailInput {
  name: string
  email: string
  message: string
  adminUrl: string
}

export interface NotificationEmailContent {
  subject: string
  html: string
}

/**
 * Regra pura — só monta assunto/corpo, nenhuma chamada de rede aqui (mesmo
 * padrão de build-pending-comment-notification-email.ts, do módulo
 * engagement). Ver specs/site-contact-form.md, "Notificação por e-mail".
 */
export function buildNewContactMessageNotificationEmail({
  name,
  email,
  message,
  adminUrl,
}: BuildNewContactMessageNotificationEmailInput): NotificationEmailContent {
  const excerpt = truncate(message, EXCERPT_MAX_LENGTH)
  const inboxUrl = `${adminUrl}/conteudo`

  return {
    subject: `Nova mensagem de contato — ${name}`,
    html: `
      <p>Olá! <strong>${name}</strong> (${email}) enviou uma mensagem pelo formulário "Planeje sua visita" do site:</p>
      <blockquote>${excerpt}</blockquote>
      <p><a href="${inboxUrl}">Acesse o painel para ver a mensagem completa</a></p>
    `.trim(),
  }
}
