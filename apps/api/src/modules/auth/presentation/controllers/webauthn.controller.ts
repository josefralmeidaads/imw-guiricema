import type {
  WebauthnAuthenticationOptionsDto,
  WebauthnAuthenticationVerifyDto,
  WebauthnRegistrationVerifyDto,
} from '@imw/shared'
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/server'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import type { DeleteWebauthnCredentialUseCase } from '../../application/use-cases/delete-webauthn-credential.use-case'
import type { ListWebauthnCredentialsUseCase } from '../../application/use-cases/list-webauthn-credentials.use-case'
import type { StartWebauthnAuthenticationUseCase } from '../../application/use-cases/start-webauthn-authentication.use-case'
import type { StartWebauthnRegistrationUseCase } from '../../application/use-cases/start-webauthn-registration.use-case'
import type { VerifyWebauthnAuthenticationUseCase } from '../../application/use-cases/verify-webauthn-authentication.use-case'
import type { VerifyWebauthnRegistrationUseCase } from '../../application/use-cases/verify-webauthn-registration.use-case'
import { sendSessionResponse } from '../http/session-response'
import { toHttpWebauthnCredential } from '../mappers/webauthn-to-http'

/**
 * Login biométrico (WebAuthn/Passkeys) — ver specs/webauthn-biometric-login.md
 * e a skill webauthn-passkeys. `registrationOptions`/`registrationVerify`/
 * `list`/`delete` exigem sessão (preHandler `createAuthenticate`, ver
 * webauthn.routes.ts) — sempre operam sobre `request.user.id`, nunca um id
 * vindo do body/params pra outra conta.
 */
export class WebauthnController {
  constructor(
    private readonly startRegistrationUseCase: StartWebauthnRegistrationUseCase,
    private readonly verifyRegistrationUseCase: VerifyWebauthnRegistrationUseCase,
    private readonly startAuthenticationUseCase: StartWebauthnAuthenticationUseCase,
    private readonly verifyAuthenticationUseCase: VerifyWebauthnAuthenticationUseCase,
    private readonly listCredentialsUseCase: ListWebauthnCredentialsUseCase,
    private readonly deleteCredentialUseCase: DeleteWebauthnCredentialUseCase,
  ) {}

  private requireUserId(request: FastifyRequest): string {
    if (!request.user) {
      throw new UnauthorizedError('Token de acesso ausente')
    }
    return request.user.id
  }

  registrationOptions = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const options = await this.startRegistrationUseCase.execute({
      userId: this.requireUserId(request),
    })
    reply.send(options)
  }

  registrationVerify = async (
    request: FastifyRequest<{ Body: WebauthnRegistrationVerifyDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const credential = await this.verifyRegistrationUseCase.execute({
      userId: this.requireUserId(request),
      response: request.body.response as unknown as RegistrationResponseJSON,
      label: request.body.label,
    })
    reply.status(201).send(toHttpWebauthnCredential(credential))
  }

  authenticationOptions = async (
    request: FastifyRequest<{ Body: WebauthnAuthenticationOptionsDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const options = await this.startAuthenticationUseCase.execute({
      email: request.body.email,
    })
    reply.send(options)
  }

  authenticationVerify = async (
    request: FastifyRequest<{ Body: WebauthnAuthenticationVerifyDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const result = await this.verifyAuthenticationUseCase.execute({
      email: request.body.email,
      response: request.body.response as unknown as AuthenticationResponseJSON,
    })
    sendSessionResponse(reply, result)
  }

  list = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const credentials = await this.listCredentialsUseCase.execute({
      userId: this.requireUserId(request),
    })
    reply.send(credentials.map(toHttpWebauthnCredential))
  }

  delete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.deleteCredentialUseCase.execute({
      id: request.params.id,
      userId: this.requireUserId(request),
    })
    reply.status(204).send()
  }
}
