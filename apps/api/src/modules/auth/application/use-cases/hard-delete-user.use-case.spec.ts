import { describe, expect, it } from 'vitest'

import {
  BadRequestError,
  NotFoundError,
} from '../../../../shared-kernel/errors/domain-errors'
import {
  FakeRefreshTokenRepository,
  FakeUserRepository,
} from '../../../../test-utils/fakes/auth.fakes'
import type { User } from '../../domain/entities/auth.entities'
import { HardDeleteUserUseCase } from './hard-delete-user.use-case'

function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-alvo',
    name: 'Joao da Silva',
    email: 'joao@igreja.org',
    passwordHash: 'hash-qualquer',
    googleId: 'google-id-qualquer',
    role: 'content_admin',
    isActive: true,
    lastLoginAt: null,
    phone: '+5532999990000',
    gender: 'masculino',
    deletedAt: null,
    ...overrides,
  }
}

describe('HardDeleteUserUseCase', () => {
  it('lanca BadRequestError quando targetUserId === actingUserId', async () => {
    const target = buildUser()
    const users = new FakeUserRepository([target])
    const refreshTokens = new FakeRefreshTokenRepository()
    const useCase = new HardDeleteUserUseCase(users, refreshTokens)

    await expect(
      useCase.execute({ targetUserId: 'user-alvo', actingUserId: 'user-alvo' }),
    ).rejects.toThrow(BadRequestError)
  })

  it('lanca NotFoundError quando o usuario alvo nao existe', async () => {
    const users = new FakeUserRepository([])
    const refreshTokens = new FakeRefreshTokenRepository()
    const useCase = new HardDeleteUserUseCase(users, refreshTokens)

    await expect(
      useCase.execute({
        targetUserId: 'id-inexistente',
        actingUserId: 'user-super-admin',
      }),
    ).rejects.toThrow(NotFoundError)
  })

  it('e idempotente quando deletedAt ja esta preenchido, retornando o usuario como esta sem revogar tokens de novo', async () => {
    const alreadyDeletedAt = new Date('2026-01-01T00:00:00.000Z')
    const target = buildUser({
      role: 'content_admin',
      name: 'Usuário removido',
      email: 'deleted-user-alvo@removido.local',
      deletedAt: alreadyDeletedAt,
    })
    const users = new FakeUserRepository([target])
    const refreshTokens = new FakeRefreshTokenRepository()
    const useCase = new HardDeleteUserUseCase(users, refreshTokens)

    const result = await useCase.execute({
      targetUserId: 'user-alvo',
      actingUserId: 'user-super-admin',
    })

    expect(result).toEqual(target)

    const tokens = await refreshTokens.findByTokenHash('qualquer')
    expect(tokens).toBeNull()
  })

  it('bloqueia remover o ultimo super_admin ativo do sistema', async () => {
    const onlySuperAdmin = buildUser({
      id: 'user-super-admin-unico',
      role: 'super_admin',
      isActive: true,
    })
    const users = new FakeUserRepository([onlySuperAdmin])
    const refreshTokens = new FakeRefreshTokenRepository()
    const useCase = new HardDeleteUserUseCase(users, refreshTokens)

    await expect(
      useCase.execute({
        targetUserId: 'user-super-admin-unico',
        actingUserId: 'user-outro-super-admin',
      }),
    ).rejects.toThrow(BadRequestError)

    const persisted = await users.findById('user-super-admin-unico')
    expect(persisted?.deletedAt).toBeNull()
  })

  it('permite remover um super_admin quando existe outro super_admin ativo no sistema', async () => {
    const targetSuperAdmin = buildUser({
      id: 'user-super-admin-1',
      name: 'Pastor Antigo',
      role: 'super_admin',
      isActive: true,
    })
    const otherSuperAdmin = buildUser({
      id: 'user-super-admin-2',
      role: 'super_admin',
      isActive: true,
    })
    const users = new FakeUserRepository([targetSuperAdmin, otherSuperAdmin])
    const refreshTokens = new FakeRefreshTokenRepository()
    const useCase = new HardDeleteUserUseCase(users, refreshTokens)

    const updated = await useCase.execute({
      targetUserId: 'user-super-admin-1',
      actingUserId: 'user-super-admin-2',
    })

    expect(updated.deletedAt).not.toBeNull()
    expect(updated.name).toBe('Pastor Antigo')
  })

  it('preserva o name original quando o role e financial_manager (acesso financeiro)', async () => {
    const target = buildUser({
      id: 'user-tesoureiro',
      name: 'Maria Tesoureira',
      role: 'financial_manager',
    })
    const users = new FakeUserRepository([target])
    const refreshTokens = new FakeRefreshTokenRepository()
    const useCase = new HardDeleteUserUseCase(users, refreshTokens)

    const updated = await useCase.execute({
      targetUserId: 'user-tesoureiro',
      actingUserId: 'user-super-admin',
    })

    expect(updated.name).toBe('Maria Tesoureira')
    expect(updated.email).toBe('deleted-user-tesoureiro@removido.local')
    expect(updated.deletedAt).not.toBeNull()
    expect(updated.phone).toBeNull()
    expect(updated.googleId).toBeNull()
    expect(updated.passwordHash).toBeNull()
    expect(updated.gender).toBeNull()
  })

  it('apaga o name para Usuario removido quando o role e content_admin (sem acesso financeiro)', async () => {
    const target = buildUser({
      id: 'user-content',
      name: 'Carlos Divulgacao',
      role: 'content_admin',
    })
    const users = new FakeUserRepository([target])
    const refreshTokens = new FakeRefreshTokenRepository()
    const useCase = new HardDeleteUserUseCase(users, refreshTokens)

    const updated = await useCase.execute({
      targetUserId: 'user-content',
      actingUserId: 'user-super-admin',
    })

    expect(updated.name).toBe('Usuário removido')
    expect(updated.email).toBe('deleted-user-content@removido.local')
  })

  it('apaga o name para Usuario removido quando o role e user_music (sem acesso financeiro)', async () => {
    const target = buildUser({
      id: 'user-musico',
      name: 'Pedro Musico',
      role: 'user_music',
    })
    const users = new FakeUserRepository([target])
    const refreshTokens = new FakeRefreshTokenRepository()
    const useCase = new HardDeleteUserUseCase(users, refreshTokens)

    const updated = await useCase.execute({
      targetUserId: 'user-musico',
      actingUserId: 'user-super-admin',
    })

    expect(updated.name).toBe('Usuário removido')
  })

  it('revoga todos os refresh tokens do usuario alvo exatamente uma vez, sem afetar tokens de outro usuario', async () => {
    const target = buildUser({ id: 'user-alvo', role: 'content_admin' })
    const users = new FakeUserRepository([target])
    const refreshTokens = new FakeRefreshTokenRepository()

    const activeToken = await refreshTokens.create({
      userId: 'user-alvo',
      tokenHash: 'token-hash-1',
      expiresAt: new Date('2099-01-01T00:00:00.000Z'),
    })
    const otherUserToken = await refreshTokens.create({
      userId: 'outro-usuario',
      tokenHash: 'token-hash-2',
      expiresAt: new Date('2099-01-01T00:00:00.000Z'),
    })

    const useCase = new HardDeleteUserUseCase(users, refreshTokens)
    await useCase.execute({
      targetUserId: 'user-alvo',
      actingUserId: 'user-super-admin',
    })

    const revokedTarget = await refreshTokens.findByTokenHash('token-hash-1')
    expect(revokedTarget?.revoked).toBe(true)
    expect(activeToken.revoked).toBe(false)

    const untouchedOther = await refreshTokens.findByTokenHash('token-hash-2')
    expect(untouchedOther?.revoked).toBe(false)
    expect(otherUserToken.revoked).toBe(false)
  })
})
