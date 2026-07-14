import {
  type WebauthnAuthenticationOptionsDto,
  webauthnAuthenticationOptionsSchema,
  type WebauthnAuthenticationVerifyDto,
  webauthnAuthenticationVerifySchema,
  type WebauthnRegistrationVerifyDto,
  webauthnRegistrationVerifySchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import type { TokenService } from '../../domain/services/token.service'
import type { WebauthnController } from '../controllers/webauthn.controller'

const idParamSchema = z.object({ id: z.string().uuid() })

/**
 * Login biométrico (WebAuthn/Passkeys) — ver specs/webauthn-biometric-login.md
 * e a skill webauthn-passkeys. Cadastro/listagem/remoção exigem sessão
 * válida (qualquer role — cada usuário só mexe nas próprias credenciais,
 * sem exceção nem para super_admin mexer nas de outra pessoa).
 * Authentication (login em si) é pública, como POST /auth/login — o e-mail
 * no body é quem decide quais credenciais oferecer.
 */
export function registerWebauthnRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  controller: WebauthnController,
): void {
  const authenticatedPreHandler = [createAuthenticate(tokenService)]

  app.post(
    '/auth/webauthn/registration-options',
    { preHandler: authenticatedPreHandler },
    (request, reply) => controller.registrationOptions(request, reply),
  )

  app.post<{ Body: WebauthnRegistrationVerifyDto }>(
    '/auth/webauthn/registration-verify',
    {
      preHandler: authenticatedPreHandler,
      schema: { body: webauthnRegistrationVerifySchema },
    },
    (request, reply) => controller.registrationVerify(request, reply),
  )

  app.post<{ Body: WebauthnAuthenticationOptionsDto }>(
    '/auth/webauthn/authentication-options',
    { schema: { body: webauthnAuthenticationOptionsSchema } },
    (request, reply) => controller.authenticationOptions(request, reply),
  )

  app.post<{ Body: WebauthnAuthenticationVerifyDto }>(
    '/auth/webauthn/authentication-verify',
    { schema: { body: webauthnAuthenticationVerifySchema } },
    (request, reply) => controller.authenticationVerify(request, reply),
  )

  app.get(
    '/auth/webauthn/credentials',
    { preHandler: authenticatedPreHandler },
    (request, reply) => controller.list(request, reply),
  )

  app.delete<{ Params: { id: string } }>(
    '/auth/webauthn/credentials/:id',
    { preHandler: authenticatedPreHandler, schema: { params: idParamSchema } },
    (request, reply) => controller.delete(request, reply),
  )
}
