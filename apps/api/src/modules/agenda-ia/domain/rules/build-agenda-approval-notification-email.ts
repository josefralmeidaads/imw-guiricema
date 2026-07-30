export interface BuildAgendaApprovalNotificationEmailInput {
  title: string
  description: string
  eventDate: Date
  eventLocation: string | null
  approveUrl: string
  rejectUrl: string
}

export interface NotificationEmailContent {
  subject: string
  html: string
}

/**
 * Regra pura — só monta assunto/corpo, nenhuma chamada de rede aqui (mesmo
 * padrão de build-pending-comment-notification-email.ts). Ver
 * specs/agenda-whatsapp-ia-eventos.md, "Aprovação pela própria notificação".
 */
export function buildAgendaApprovalNotificationEmail({
  title,
  description,
  eventDate,
  eventLocation,
  approveUrl,
  rejectUrl,
}: BuildAgendaApprovalNotificationEmailInput): NotificationEmailContent {
  const formattedDate = eventDate.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    dateStyle: 'short',
    timeStyle: 'short',
  })

  return {
    subject: `Novo evento identificado por IA no WhatsApp — ${title}`,
    html: `
      <p>A automação de Agenda por IA identificou um possível evento a partir de uma mensagem do grupo monitorado no WhatsApp:</p>
      <p><strong>${title}</strong><br/>
      ${formattedDate}${eventLocation ? ` — ${eventLocation}` : ''}</p>
      <blockquote>${description}</blockquote>
      <p>
        <a href="${approveUrl}">Aprovar e publicar</a>
        &nbsp;|&nbsp;
        <a href="${rejectUrl}">Rejeitar</a>
      </p>
      <p>Este link expira em algumas horas. Depois disso, o rascunho continua disponível para revisão manual no painel administrativo.</p>
    `.trim(),
  }
}
