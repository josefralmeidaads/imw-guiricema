import { describe, expect, it } from 'vitest'

import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import {
  FakeUserRepository,
  FakeWebauthnChallengeStore,
  FakeWebauthnCredentialRepository,
} from '../../../../test-utils/fakes/auth.fakes'
import type { User } from '../../domain/entities/auth.entities'
import { StartWebauthnAuthenticationUseCase } from './start-webauthn-authentication.use-case'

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

describe('StartWebauthnAuthenticationUseCase', () => {
  it('lança UnauthorizedError com mensagem genérica quando o e-mail não existe (nunca revela se a conta existe)', async () => {
    const users = new FakeUserRepository([])
    const credentials = new FakeWebauthnCredentialRepository()
    const challengeStore = new FakeWebauthnChallengeStore()
    const useCase = new StartWebauthnAuthenticationUseCase(
      users,
      credentials,
      challengeStore,
      'localhost',
    )

    await expect(
      useCase.execute({ email: 'inexistente@igreja.org' }),
    ).rejects.toThrow(UnauthorizedError)
  })

  it('lança a MESMA mensagem genérica quando o e-mail existe mas não tem credencial cadastrada', async () => {
    const user = buildUser()
    const users = new FakeUserRepository([user])
    const credentials = new FakeWebauthnCredentialRepository()
    const challengeStore = new FakeWebauthnChallengeStore()
    const useCase = new StartWebauthnAuthenticationUseCase(
      users,
      credentials,
      challengeStore,
      'localhost',
    )

    const noAccountError = await useCase
      .execute({ email: 'inexistente@igreja.org' })
      .catch((error: Error) => error)
    const noCredentialError = await useCase
      .execute({ email: user.email })
      .catch((error: Error) => error)

    expect(noAccountError).toBeInstanceOf(UnauthorizedError)
    expect(noCredentialError).toBeInstanceOf(UnauthorizedError)
    expect((noAccountError as Error).message).toBe(
      (noCredentialError as Error).message,
    )
  })

  it('gera as options de autenticação com allowCredentials do usuário e salva o challenge por e-mail', async () => {
    const user = buildUser()
    const users = new FakeUserRepository([user])
    const credentials = new FakeWebauthnCredentialRepository()
    await credentials.create({
      userId: user.id,
      credentialId: 'credencial-do-jose',
      publicKey: 'chave-publica-qualquer',
      signCount: 0,
      transports: ['internal'],
      label: 'Notebook do José',
    })
    const challengeStore = new FakeWebauthnChallengeStore()
    const useCase = new StartWebauthnAuthenticationUseCase(
      users,
      credentials,
      challengeStore,
      'localhost',
    )

    const options = await useCase.execute({ email: user.email })

    expect(options.rpId).toBe('localhost')
    expect(options.allowCredentials?.map((c) => c.id)).toEqual([
      'credencial-do-jose',
    ])

    const savedChallenge = await challengeStore.consume(`auth:${user.email}`)
    expect(savedChallenge).toBe(options.challenge)
  })
})
