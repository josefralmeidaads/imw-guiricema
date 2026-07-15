export interface BuildPasswordResetEmailInput {
  name: string
  resetUrl: string
}

export interface PasswordResetEmailContent {
  subject: string
  html: string
}

/**
 * Regra pura — só monta assunto/corpo, nenhuma chamada de rede aqui (mesmo
 * padrão de build-pending-comment-notification-email.ts). Ver
 * specs/esqueci-minha-senha.md, "Conteúdo do e-mail".
 */
export function buildPasswordResetEmail({
  name,
  resetUrl,
}: BuildPasswordResetEmailInput): PasswordResetEmailContent {
  return {
    subject: 'Redefinição de senha — IMW Guiricema',
    html: `
      <p>Olá, <strong>${name}</strong>!</p>
      <p>Recebemos um pedido para redefinir sua senha. Se foi você, clique no link abaixo (válido por 30 minutos):</p>
      <p><a href="${resetUrl}">${resetUrl}</a></p>
      <p>Se você não pediu isso, pode ignorar este e-mail — sua senha continua a mesma.</p>
    `.trim(),
  }
}
