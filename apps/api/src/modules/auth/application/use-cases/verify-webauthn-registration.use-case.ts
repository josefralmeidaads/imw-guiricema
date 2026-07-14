import {
  type RegistrationResponseJSON,
  verifyRegistrationResponse,
} from '@simplewebauthn/server'

import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import type { WebauthnCredential } from '../../domain/entities/auth.entities'
import type { WebauthnCredentialRepository } from '../../domain/repositories/auth.repository'
import type { WebauthnChallengeStore } from '../../domain/services/webauthn-challenge-store'

interface Input {
  userId: string
  response: RegistrationResponseJSON
  label: string
}

/**
 * Passo 2 do cadastro de credencial — verifica a resposta do autenticador
 * (assinatura, challenge, origin/rpID) usando @simplewebauthn/server (nunca
 * reimplementado na mão, ver a skill webauthn-passkeys) e persiste a
 * credencial nova.
 */
export class VerifyWebauthnRegistrationUseCase {
  constructor(
    private readonly credentials: WebauthnCredentialRepository,
    private readonly challengeStore: WebauthnChallengeStore,
    private readonly rpID: string,
    private readonly origin: string,
  ) {}

  async execute({
    userId,
    response,
    label,
  }: Input): Promise<WebauthnCredential> {
    const expectedChallenge = await this.challengeStore.consume(`reg:${userId}`)
    if (!expectedChallenge) {
      throw new UnauthorizedError(
        'Cadastro de biometria expirado — tente novamente',
      )
    }

    let verification
    try {
      verification = await verifyRegistrationResponse({
        response,
        expectedChallenge,
        expectedOrigin: this.origin,
        expectedRPID: this.rpID,
      })
    } catch {
      throw new UnauthorizedError(
        'Não foi possível verificar a credencial biométrica',
      )
    }

    if (!verification.verified || !verification.registrationInfo) {
      throw new UnauthorizedError(
        'Não foi possível verificar a credencial biométrica',
      )
    }

    const { credential } = verification.registrationInfo

    return this.credentials.create({
      userId,
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey).toString('base64url'),
      signCount: credential.counter,
      transports: credential.transports ?? null,
      label,
    })
  }
}
