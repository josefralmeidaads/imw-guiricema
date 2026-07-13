import {
  generateAuthenticationOptions,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/server'

import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  UserRepository,
  WebauthnCredentialRepository,
} from '../../domain/repositories/auth.repository'
import type { WebauthnChallengeStore } from '../../domain/services/webauthn-challenge-store'
import { toCredentialDescriptor } from './webauthn-credential-descriptor'

interface Input {
  email: string
}

const GENERIC_ERROR_MESSAGE =
  'Nenhuma credencial biométrica disponível para este e-mail'

/**
 * Passo 1 do login biométrico (ver specs/webauthn-biometric-login.md,
 * "Fluxo de login") — rota pública, mas precisa do e-mail pra montar
 * `allowCredentials` com só os dispositivos daquela pessoa. Mensagem de erro
 * genérica de propósito (mesmo padrão de LoginUseCase) — nunca revelar se o
 * e-mail existe ou só não tem biometria cadastrada.
 */
export class StartWebauthnAuthenticationUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly credentials: WebauthnCredentialRepository,
    private readonly challengeStore: WebauthnChallengeStore,
    private readonly rpID: string,
  ) {}

  async execute({
    email,
  }: Input): Promise<PublicKeyCredentialRequestOptionsJSON> {
    const user = await this.users.findByEmail(email)
    if (!user || !user.isActive) {
      throw new UnauthorizedError(GENERIC_ERROR_MESSAGE)
    }

    const userCredentials = await this.credentials.findByUserId(user.id)
    if (userCredentials.length === 0) {
      throw new UnauthorizedError(GENERIC_ERROR_MESSAGE)
    }

    const options = await generateAuthenticationOptions({
      rpID: this.rpID,
      allowCredentials: userCredentials.map((credential) =>
        toCredentialDescriptor(credential.credentialId, credential.transports),
      ),
      userVerification: 'preferred',
    })

    // Chave por e-mail (usuário ainda sem sessão) — consumido por
    // VerifyWebauthnAuthenticationUseCase.
    await this.challengeStore.save(`auth:${email}`, options.challenge)

    return options
  }
}
