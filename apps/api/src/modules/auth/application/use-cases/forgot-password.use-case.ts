import type { EmailSenderPort } from '../../../../shared-kernel/services/email-sender.port'
import type {
  PasswordResetTokenRepository,
  UserRepository,
} from '../../domain/repositories/auth.repository'
import { buildPasswordResetEmail } from '../../domain/rules/build-password-reset-email'
import type { TokenService } from '../../domain/services/token.service'
import { PASSWORD_RESET_TOKEN_TTL_MINUTES } from '../constants'

interface Input {
  email: string
}

/**
 * POST /auth/forgot-password (ver specs/esqueci-minha-senha.md) — NUNCA
 * lança: e-mail inexistente, inativo/removido ou conta só-Google
 * (`passwordHash === null`, nada pra resetar) recebem exatamente a mesma
 * resposta HTTP de sucesso que um e-mail válido (sem enumeração de
 * e-mail). O controller sempre responde 204 independente do resultado
 * deste use case.
 *
 * Envio de e-mail é best-effort (mesmo padrão de CreateCommentUseCase) —
 * falha de SMTP nunca propaga, só é logada.
 */
export class ForgotPasswordUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordResetTokens: PasswordResetTokenRepository,
    private readonly tokenService: TokenService,
    private readonly emailSender: EmailSenderPort,
    private readonly adminUrl: string,
  ) {}

  async execute({ email }: Input): Promise<void> {
    const user = await this.users.findByEmail(email)

    if (!user || !user.isActive || !user.passwordHash) {
      // Observabilidade interna apenas — nunca vira resposta HTTP
      // diferente (ver comentário da classe acima).
      console.info(
        `Pedido de reset de senha para e-mail sem conta local resetável: ${email}`,
      )
      return
    }

    // Invalida qualquer token anterior não usado do mesmo usuário — nunca
    // deixa 2 tokens válidos simultâneos para a mesma pessoa.
    await this.passwordResetTokens.invalidateAllForUser(user.id)

    const generated = this.tokenService.generatePasswordResetToken()
    const expiresAt = new Date(
      Date.now() + PASSWORD_RESET_TOKEN_TTL_MINUTES * 60 * 1000,
    )
    await this.passwordResetTokens.create({
      userId: user.id,
      tokenHash: generated.hash,
      expiresAt,
    })

    await this.sendResetEmail(user.name, user.email, generated.value)
  }

  private async sendResetEmail(
    name: string,
    email: string,
    tokenValue: string,
  ): Promise<void> {
    try {
      const resetUrl = `${this.adminUrl}/redefinir-senha?token=${tokenValue}`
      const { subject, html } = buildPasswordResetEmail({ name, resetUrl })
      await this.emailSender.send({ to: email, subject, html })
    } catch (error) {
      console.error('Falha ao enviar e-mail de reset de senha:', error)
    }
  }
}
