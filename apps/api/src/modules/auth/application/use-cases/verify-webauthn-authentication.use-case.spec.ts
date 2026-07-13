import type { AuthenticationResponseJSON } from '@simplewebauthn/server'
import { describe, expect, it } from 'vitest'

import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import {
  FakeRefreshTokenRepository,
  FakeUserRepository,
  FakeWebauthnChallengeStore,
  FakeWebauthnCredentialRepository,
} from '../../../../test-utils/fakes/auth.fakes'
import type { User } from '../../domain/entities/auth.entities'
import { JwtTokenService } from '../../infrastructure/security/jwt-token.service'
import { VerifyWebauthnAuthenticationUseCase } from './verify-webauthn-authentication.use-case'

function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    name: 'José da Silva',
    email: 'jose@igreja.org',
    passwordHash: 'hash',
    googleId: null,
    role: 'content_admin',
    isActive: true,
    lastLoginAt: null,
    phone: null,
    gender: null,
    deletedAt: null,
    ...overrides,
  }
}

// Ver comentário equivalente em verify-webauthn-registration.use-case.spec.ts
// — blob opaco, nunca uma assinatura real (impossível de gerar em CI sem
// dispositivo físico).
function buildGarbageResponse(
  credentialId: string,
): AuthenticationResponseJSON {
  return {
    id: credentialId,
    rawId: credentialId,
    type: 'public-key',
    clientExtensionResults: {},
    response: {
      clientDataJSON: 'AAAA',
      authenticatorData: 'AAAA',
      signature: 'AAAA',
    },
  }
}

function buildUseCase(
  users: FakeUserRepository,
  credentials: FakeWebauthnCredentialRepository,
  challengeStore: FakeWebauthnChallengeStore,
): VerifyWebauthnAuthenticationUseCase {
  return new VerifyWebauthnAuthenticationUseCase(
    users,
    credentials,
    new FakeRefreshTokenRepository(),
    new JwtTokenService('test-secret'),
    challengeStore,
    'localhost',
    'http://localhost:5174',
  )
}

describe('VerifyWebauthnAuthenticationUseCase', () => {
  it('lança UnauthorizedError quando não há challenge salvo (expirado ou nunca solicitado)', async () => {
    const users = new FakeUserRepository([buildUser()])
    const credentials = new FakeWebauthnCredentialRepository()
    const challengeStore = new FakeWebauthnChallengeStore()
    const useCase = buildUseCase(users, credentials, challengeStore)

    await expect(
      useCase.execute({
        email: 'jose@igreja.org',
        response: buildGarbageResponse('credencial-qualquer'),
      }),
    ).rejects.toThrow(UnauthorizedError)
  })

  it('lança UnauthorizedError quando a credencial do response.id não existe', async () => {
    const users = new FakeUserRepository([buildUser()])
    const credentials = new FakeWebauthnCredentialRepository()
    const challengeStore = new FakeWebauthnChallengeStore()
    await challengeStore.save('auth:jose@igreja.org', 'challenge-qualquer')
    const useCase = buildUseCase(users, credentials, challengeStore)

    await expect(
      useCase.execute({
        email: 'jose@igreja.org',
        response: buildGarbageResponse('credencial-inexistente'),
      }),
    ).rejects.toThrow(UnauthorizedError)
  })

  it('lança UnauthorizedError quando a credencial existe mas pertence a OUTRO usuário (nunca autentica com credencial alheia)', async () => {
    const jose = buildUser()
    const maria = buildUser({
      id: 'user-2',
      email: 'maria@igreja.org',
      name: 'Maria',
    })
    const users = new FakeUserRepository([jose, maria])
    const credentials = new FakeWebauthnCredentialRepository()
    const mariaCredential = await credentials.create({
      userId: maria.id,
      credentialId: 'credencial-da-maria',
      publicKey: Buffer.from('chave-publica-fake').toString('base64url'),
      signCount: 0,
      transports: null,
      label: 'Notebook da Maria',
    })
    const challengeStore = new FakeWebauthnChallengeStore()
    // José tenta autenticar (e-mail dele), mas a credencial usada no response
    // pertence à Maria — nunca deveria passar.
    await challengeStore.save('auth:jose@igreja.org', 'challenge-qualquer')
    const useCase = buildUseCase(users, credentials, challengeStore)

    await expect(
      useCase.execute({
        email: jose.email,
        response: buildGarbageResponse(mariaCredential.credentialId),
      }),
    ).rejects.toThrow(UnauthorizedError)
  })

  it('lança UnauthorizedError (nunca deixa o erro cru da lib vazar) quando a resposta não passa na verificação real de @simplewebauthn/server, e não avança o signCount', async () => {
    const jose = buildUser()
    const users = new FakeUserRepository([jose])
    const credentials = new FakeWebauthnCredentialRepository()
    const credential = await credentials.create({
      userId: jose.id,
      credentialId: 'credencial-do-jose',
      publicKey: Buffer.from('chave-publica-fake').toString('base64url'),
      signCount: 5,
      transports: null,
      label: 'Notebook do José',
    })
    const challengeStore = new FakeWebauthnChallengeStore()
    await challengeStore.save('auth:jose@igreja.org', 'challenge-qualquer')
    const useCase = buildUseCase(users, credentials, challengeStore)

    await expect(
      useCase.execute({
        email: jose.email,
        response: buildGarbageResponse(credential.credentialId),
      }),
    ).rejects.toThrow(UnauthorizedError)

    const persisted = await credentials.findByCredentialId(
      credential.credentialId,
    )
    expect(persisted?.signCount).toBe(5)
    expect(persisted?.lastUsedAt).toBeNull()
  })
})
