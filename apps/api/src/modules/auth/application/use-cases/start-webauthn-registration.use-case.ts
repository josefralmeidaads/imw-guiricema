import {
  generateRegistrationOptions,
  type PublicKeyCredentialCreationOptionsJSON,
} from '@simplewebauthn/server'

import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  UserRepository,
  WebauthnCredentialRepository,
} from '../../domain/repositories/auth.repository'
import type { WebauthnChallengeStore } from '../../domain/services/webauthn-challenge-store'
import { toCredentialDescriptor } from './webauthn-credential-descriptor'

interface Input {
  userId: string
}

/**
 * Passo 1 do cadastro de credencial (ver specs/webauthn-biometric-login.md,
 * "Fluxo de cadastro") — só chamado com o usuário JÁ autenticado (por outro
 * método). `excludeCredentials` evita que o mesmo autenticador seja
 * cadastrado duas vezes para a mesma pessoa.
 */
export class StartWebauthnRegistrationUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly credentials: WebauthnCredentialRepository,
    private readonly challengeStore: WebauthnChallengeStore,
    private readonly rpID: string,
    private readonly rpName: string,
  ) {}

  async execute({
    userId,
  }: Input): Promise<PublicKeyCredentialCreationOptionsJSON> {
    const user = await this.users.findById(userId)
    if (!user) {
      throw new NotFoundError('Usuário não encontrado')
    }

    const existingCredentials = await this.credentials.findByUserId(userId)

    const options = await generateRegistrationOptions({
      rpName: this.rpName,
      rpID: this.rpID,
      userName: user.email,
      userDisplayName: user.name,
      attestationType: 'none',
      excludeCredentials: existingCredentials.map((credential) =>
        toCredentialDescriptor(credential.credentialId, credential.transports),
      ),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    })

    // Chave por userId (usuário já autenticado, ver não-negociável na spec) —
    // consumido por VerifyWebauthnRegistrationUseCase.
    await this.challengeStore.save(`reg:${userId}`, options.challenge)

    return options
  }
}
