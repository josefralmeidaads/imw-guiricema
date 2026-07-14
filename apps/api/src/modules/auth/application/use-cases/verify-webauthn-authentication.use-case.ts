import {
  type AuthenticationResponseJSON,
  verifyAuthenticationResponse,
  type WebAuthnCredential,
} from '@simplewebauthn/server'

import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import type { User } from '../../domain/entities/auth.entities'
import type {
  RefreshTokenRepository,
  UserRepository,
  WebauthnCredentialRepository,
} from '../../domain/repositories/auth.repository'
import type { TokenService } from '../../domain/services/token.service'
import type { WebauthnChallengeStore } from '../../domain/services/webauthn-challenge-store'
import { REFRESH_TOKEN_TTL_DAYS } from '../constants'
import { toCredentialDescriptor } from './webauthn-credential-descriptor'

interface Input {
  email: string
  response: AuthenticationResponseJSON
}

export interface WebauthnAuthenticationResult {
  user: User
  accessToken: string
  refreshToken: string
  refreshTokenExpiresAt: Date
}

/**
 * Passo 2 do login biométrico — devolve o MESMO shape de LoginUseCase
 * (accessToken + refresh token + user), reaproveitando TokenService e
 * RefreshTokenRepository já existentes (nunca duplicar emissão de token, ver
 * a skill webauthn-passkeys).
 *
 * `signCount` é verificado a cada autenticação: `verifyAuthenticationResponse`
 * já rejeita internamente um contador que não avançou (indício de
 * clonagem do autenticador) — aqui só traduzimos qualquer falha da lib
 * (challenge/assinatura/contador) num erro de domínio claro, nunca deixando
 * a exceção crua da lib vazar nem silenciando o problema.
 */
export class VerifyWebauthnAuthenticationUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly credentials: WebauthnCredentialRepository,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly tokenService: TokenService,
    private readonly challengeStore: WebauthnChallengeStore,
    private readonly rpID: string,
    private readonly origin: string,
  ) {}

  async execute({
    email,
    response,
  }: Input): Promise<WebauthnAuthenticationResult> {
    const expectedChallenge = await this.challengeStore.consume(`auth:${email}`)
    if (!expectedChallenge) {
      throw new UnauthorizedError('Login biométrico expirado — tente novamente')
    }

    const user = await this.users.findByEmail(email)
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Credenciais inválidas')
    }

    const credential = await this.credentials.findByCredentialId(response.id)
    if (!credential || credential.userId !== user.id) {
      throw new UnauthorizedError('Credencial biométrica não reconhecida')
    }

    const descriptor = toCredentialDescriptor(
      credential.credentialId,
      credential.transports,
    )
    const webAuthnCredential: WebAuthnCredential = {
      ...descriptor,
      publicKey: new Uint8Array(Buffer.from(credential.publicKey, 'base64url')),
      counter: credential.signCount,
    }

    let verification
    try {
      verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge,
        expectedOrigin: this.origin,
        expectedRPID: this.rpID,
        credential: webAuthnCredential,
      })
    } catch {
      // Cobre tanto assinatura/challenge inválidos quanto o contador de
      // assinatura não avançar (a lib rejeita ambos internamente) — ver
      // a skill webauthn-passkeys, "Contador de assinatura é proteção
      // contra clonagem". Nunca silenciar, sempre um erro claro.
      throw new UnauthorizedError(
        'Não foi possível verificar a credencial biométrica — se o problema persistir, cadastre o dispositivo novamente',
      )
    }

    if (!verification.verified) {
      throw new UnauthorizedError(
        'Não foi possível verificar a credencial biométrica',
      )
    }

    await this.credentials.updateSignCount(
      credential.id,
      verification.authenticationInfo.newCounter,
      new Date(),
    )

    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      role: user.role,
    })
    const refreshToken = this.tokenService.generateRefreshToken()
    const refreshTokenExpiresAt = new Date(
      Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    )

    await this.refreshTokens.create({
      userId: user.id,
      tokenHash: refreshToken.hash,
      expiresAt: refreshTokenExpiresAt,
    })
    await this.users.touchLastLogin(user.id)

    return {
      user,
      accessToken,
      refreshToken: refreshToken.value,
      refreshTokenExpiresAt,
    }
  }
}
