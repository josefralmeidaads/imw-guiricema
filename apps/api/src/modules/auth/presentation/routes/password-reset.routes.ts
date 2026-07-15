import {
  type ForgotPasswordDto,
  forgotPasswordSchema,
  type ResetPasswordDto,
  resetPasswordSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'

import type { PasswordResetController } from '../controllers/password-reset.controller'

/**
 * Fluxo "esqueci minha senha" (ver specs/esqueci-minha-senha.md) — rotas
 * públicas, sem autenticação. Rate limit por rota (config.rateLimit do
 * @fastify/rate-limit, já registrado globalmente em build-app.ts) mais
 * restritivo que o global (100/min): forgot-password é mais sensível a
 * abuso (dispara e-mail) que reset-password (só consome um token que o
 * atacante já precisaria ter em mãos).
 */
export function registerPasswordResetRoutes(
  app: FastifyInstance,
  controller: PasswordResetController,
): void {
  app.post<{ Body: ForgotPasswordDto }>(
    '/auth/forgot-password',
    {
      schema: { body: forgotPasswordSchema },
      config: { rateLimit: { max: 5, timeWindow: '15 minutes' } },
    },
    (request, reply) => controller.forgotPassword(request, reply),
  )

  app.post<{ Body: ResetPasswordDto }>(
    '/auth/reset-password',
    {
      schema: { body: resetPasswordSchema },
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    },
    (request, reply) => controller.resetPassword(request, reply),
  )
}
