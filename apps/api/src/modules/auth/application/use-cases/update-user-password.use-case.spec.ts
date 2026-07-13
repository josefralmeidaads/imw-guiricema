import { describe, expect, it } from 'vitest'

import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import { FakeUserRepository } from '../../../../test-utils/fakes/auth.fakes'
import type { User } from '../../domain/entities/auth.entities'
import type { PasswordHasher } from '../../domain/services/password-hasher'
import { UpdateUserPasswordUseCase } from './update-user-password.use-case'

/**
 * Fake simples de PasswordHasher — evita mockar bcrypt diretamente (mesmo
 * espírito de FakeGoogleIdTokenVerifier em test-utils/fakes/auth.fakes.ts).
 * `hash` é determinístico (prefixo) só para permitir asserção sem acoplar o
 * teste a um algoritmo real.
 */
class FakePasswordHasher implements PasswordHasher {
  public readonly hashedPlains: string[] = []

  async hash(plain: string): Promise<string> {
    this.hashedPlains.push(plain)
    return `hashed:${plain}`
  }

  async compare(plain: string, hash: string): Promise<boolean> {
    return hash === `hashed:${plain}`
  }
}

function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-alvo',
    name: 'Maria Tesoureira',
    email: 'maria@igreja.org',
    passwordHash: 'senha-antiga-hash',
    googleId: null,
    role: 'financial_manager',
    isActive: true,
    lastLoginAt: null,
    phone: null,
    gender: null,
    deletedAt: null,
    ...overrides,
  }
}

describe('UpdateUserPasswordUseCase', () => {
  it('hasheia a senha nova e atualiza o usuário alvo, retornando o usuário atualizado', async () => {
    const target = buildUser()
    const repository = new FakeUserRepository([target])
    const hasher = new FakePasswordHasher()
    const useCase = new UpdateUserPasswordUseCase(repository, hasher)

    const updated = await useCase.execute({
      targetUserId: 'user-alvo',
      actingUserId: 'user-super-admin',
      newPassword: 'senhaNova123',
    })

    expect(hasher.hashedPlains).toEqual(['senhaNova123'])
    expect(updated.passwordHash).toBe('hashed:senhaNova123')

    const persisted = await repository.findById('user-alvo')
    expect(persisted?.passwordHash).toBe('hashed:senhaNova123')
  })

  it('lança BadRequestError quando targetUserId === actingUserId (não pode trocar a própria senha por este fluxo)', async () => {
    const target = buildUser()
    const repository = new FakeUserRepository([target])
    const hasher = new FakePasswordHasher()
    const useCase = new UpdateUserPasswordUseCase(repository, hasher)

    await expect(
      useCase.execute({
        targetUserId: 'user-alvo',
        actingUserId: 'user-alvo',
        newPassword: 'senhaNova123',
      }),
    ).rejects.toThrow(BadRequestError)

    // Guard falha antes de qualquer hash/persistência.
    expect(hasher.hashedPlains).toHaveLength(0)
    const persisted = await repository.findById('user-alvo')
    expect(persisted?.passwordHash).toBe('senha-antiga-hash')
  })
})
