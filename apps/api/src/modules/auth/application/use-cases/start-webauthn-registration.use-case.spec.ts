import { describe, expect, it } from 'vitest'

import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import {
  FakeUserRepository,
  FakeWebauthnChallengeStore,
  FakeWebauthnCredentialRepository,
} from '../../../../test-utils/fakes/auth.fakes'
import type { User } from '../../domain/entities/auth.entities'
import { StartWebauthnRegistrationUseCase } from './start-webauthn-registration.use-case'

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

describe('StartWebauthnRegistrationUseCase', () => {
  it('lança NotFoundError quando o usuário não existe', async () => {
    const users = new FakeUserRepository([])
    const credentials = new FakeWebauthnCredentialRepository()
    const challengeStore = new FakeWebauthnChallengeStore()
    const useCase = new StartWebauthnRegistrationUseCase(
      users,
      credentials,
      challengeStore,
      'localhost',
      'IMW Guiricema',
    )

    await expect(
      useCase.execute({ userId: 'usuario-inexistente' }),
    ).rejects.toThrow(NotFoundError)
  })

  it('gera as options de cadastro com rpID/userName corretos, exclui credenciais já cadastradas e salva o challenge por userId', async () => {
    const user = buildUser()
    const users = new FakeUserRepository([user])
    const credentials = new FakeWebauthnCredentialRepository()
    await credentials.create({
      userId: user.id,
      credentialId: 'credencial-existente',
      publicKey: 'chave-publica-qualquer',
      signCount: 0,
      transports: ['internal'],
      label: 'Notebook do José',
    })
    const challengeStore = new FakeWebauthnChallengeStore()
    const useCase = new StartWebauthnRegistrationUseCase(
      users,
      credentials,
      challengeStore,
      'localhost',
      'IMW Guiricema',
    )

    const options = await useCase.execute({ userId: user.id })

    expect(options.rp.id).toBe('localhost')
    expect(options.rp.name).toBe('IMW Guiricema')
    expect(options.user.name).toBe(user.email)
    expect(options.user.displayName).toBe(user.name)
    expect(options.excludeCredentials?.map((c) => c.id)).toEqual([
      'credencial-existente',
    ])

    const savedChallenge = await challengeStore.consume(`reg:${user.id}`)
    expect(savedChallenge).toBe(options.challenge)
  })
})
