import type { ForgotPasswordDto, ResetPasswordDto } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { ForgotPasswordUseCase } from '../../application/use-cases/forgot-password.use-case'
import type { ResetPasswordUseCase } from '../../application/use-cases/reset-password.use-case'

/**
 * Fluxo "esqueci minha senha" (ver specs/esqueci-minha-senha.md) —
 * controller próprio, separado de AuthController: os dois use cases aqui
 * NUNCA emitem sessão (diferente de login/register/google/refresh, que
 * sempre respondem via sendSessionResponse), então não se encaixam na
 * mesma responsabilidade daquele controller.
 */
export class PasswordResetController {
  constructor(
    private readonly forgotPasswordUseCase: ForgotPasswordUseCase,
    private readonly resetPasswordUseCase: ResetPasswordUseCase,
  ) {}

  forgotPassword = async (
    request: FastifyRequest<{ Body: ForgotPasswordDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    // Resposta idêntica exista ou não a conta (ver ForgotPasswordUseCase,
    // que nunca lança) — sem enumeração de e-mail.
    await this.forgotPasswordUseCase.execute(request.body)
    reply.status(204).send()
  }

  resetPassword = async (
    request: FastifyRequest<{ Body: ResetPasswordDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.resetPasswordUseCase.execute(request.body)
    reply.status(204).send()
  }
}
