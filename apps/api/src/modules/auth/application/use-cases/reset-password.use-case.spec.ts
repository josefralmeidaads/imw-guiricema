import { describe, expect, it } from 'vitest'

import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import {
  FakePasswordResetTokenRepository,
  FakeRefreshTokenRepository,
  FakeUserRepository,
} from '../../../../test-utils/fakes/auth.fakes'
import type {
  PasswordResetToken,
  RefreshToken,
  User,
} from '../../domain/entities/auth.entities'
import type { PasswordHasher } from '../../domain/services/password-hasher'
import type {
  GeneratedRefreshToken,
  TokenService,
} from '../../domain/services/token.service'
import { ResetPasswordUseCase } from './reset-password.use-case'

/**
 * Fake determinístico de TokenService — só o hashRefreshTokenValue importa
 * pra este use case (o valor bruto recebido do front vira hash pra
 * lookup). Mesmo espírito do fake em forgot-password.use-case.spec.ts.
 */
class FakeTokenService implements TokenService {
  signAccessToken(): string {
    throw new Error('não usado neste teste')
  }

  verifyAccessToken(): never {
    throw new Error('não usado neste teste')
  }

  generateRefreshToken(): GeneratedRefreshToken {
    throw new Error('não usado neste teste')
  }

  hashRefreshTokenValue(value: string): string {
    return `hash:${value}`
  }

  generatePasswordResetToken(): GeneratedRefreshToken {
    throw new Error('não usado neste teste')
  }
}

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
    id: 'user-1',
    name: 'Maria',
    email: 'maria@igreja.org',
    passwordHash: 'senha-antiga-hash',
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

function buildToken(
  overrides: Partial<PasswordResetToken> = {},
): PasswordResetToken {
  return {
    id: 'token-1',
    userId: 'user-1',
    tokenHash: 'hash:raw-token',
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    used: false,
    createdAt: new Date(),
    ...overrides,
  }
}

function buildUseCase(
  users: FakeUserRepository,
  passwordResetTokens: FakePasswordResetTokenRepository,
  refreshTokens: FakeRefreshTokenRepository = new FakeRefreshTokenRepository(),
) {
  const tokenService = new FakeTokenService()
  const passwordHasher = new FakePasswordHasher()
  const useCase = new ResetPasswordUseCase(
    passwordResetTokens,
    users,
    refreshTokens,
    passwordHasher,
    tokenService,
  )
  return { useCase, passwordHasher, refreshTokens }
}

describe('ResetPasswordUseCase', () => {
  it('token válido: consome o token, troca a senha e revoga todos os refresh tokens do usuário', async () => {
    const user = buildUser()
    const users = new FakeUserRepository([user])
    const passwordResetTokens = new FakePasswordResetTokenRepository([
      buildToken(),
    ])
    const activeRefreshToken: RefreshToken = {
      id: 'rt-1',
      userId: user.id,
      tokenHash: 'rt-hash',
      expiresAt: new Date(Date.now() + 1000 * 60 * 60),
      revoked: false,
    }
    const refreshTokens = new FakeRefreshTokenRepository([activeRefreshToken])
    const { useCase, passwordHasher } = buildUseCase(
      users,
      passwordResetTokens,
      refreshTokens,
    )

    await useCase.execute({ token: 'raw-token', password: 'senhaNova123' })

    expect(passwordHasher.hashedPlains).toEqual(['senhaNova123'])
    const updatedUser = await users.findById(user.id)
    expect(updatedUser?.passwordHash).toBe('hashed:senhaNova123')

    const consumedToken =
      await passwordResetTokens.findByTokenHash('hash:raw-token')
    expect(consumedToken?.used).toBe(true)

    const revokedRefreshToken = await refreshTokens.findByTokenHash('rt-hash')
    expect(revokedRefreshToken?.revoked).toBe(true)
  })

  it('token não encontrado: erro genérico, nunca troca senha', async () => {
    const user = buildUser()
    const users = new FakeUserRepository([user])
    const passwordResetTokens = new FakePasswordResetTokenRepository()
    const { useCase, passwordHasher } = buildUseCase(users, passwordResetTokens)

    await expect(
      useCase.execute({ token: 'token-inexistente', password: 'senhaNova123' }),
    ).rejects.toThrow(UnauthorizedError)

    expect(passwordHasher.hashedPlains).toHaveLength(0)
    expect((await users.findById(user.id))?.passwordHash).toBe(
      'senha-antiga-hash',
    )
  })

  it('token expirado: mesmo erro genérico de token não encontrado', async () => {
    const user = buildUser()
    const users = new FakeUserRepository([user])
    const passwordResetTokens = new FakePasswordResetTokenRepository([
      buildToken({ expiresAt: new Date(Date.now() - 1000) }),
    ])
    const { useCase, passwordHasher } = buildUseCase(users, passwordResetTokens)

    await expect(
      useCase.execute({ token: 'raw-token', password: 'senhaNova123' }),
    ).rejects.toThrow(UnauthorizedError)

    expect(passwordHasher.hashedPlains).toHaveLength(0)
  })

  it('token já usado: mesmo erro genérico, não reaproveitável', async () => {
    const user = buildUser()
    const users = new FakeUserRepository([user])
    const passwordResetTokens = new FakePasswordResetTokenRepository([
      buildToken({ used: true }),
    ])
    const { useCase, passwordHasher } = buildUseCase(users, passwordResetTokens)

    await expect(
      useCase.execute({ token: 'raw-token', password: 'senhaNova123' }),
    ).rejects.toThrow(UnauthorizedError)

    expect(passwordHasher.hashedPlains).toHaveLength(0)
  })

  it('token pertencente a outro usuário: consome normalmente, troca a senha do dono do token (nunca do chamador)', async () => {
    const owner = buildUser({ id: 'user-dono', email: 'dono@igreja.org' })
    const other = buildUser({ id: 'user-outro', email: 'outro@igreja.org' })
    const users = new FakeUserRepository([owner, other])
    const passwordResetTokens = new FakePasswordResetTokenRepository([
      buildToken({ userId: owner.id }),
    ])
    const { useCase } = buildUseCase(users, passwordResetTokens)

    await useCase.execute({ token: 'raw-token', password: 'senhaNova123' })

    expect((await users.findById(owner.id))?.passwordHash).toBe(
      'hashed:senhaNova123',
    )
    expect((await users.findById(other.id))?.passwordHash).toBe(
      'senha-antiga-hash',
    )
  })

  it('duas requisições concorrentes com o mesmo token: só uma tem sucesso, a outra recebe o erro genérico', async () => {
    const user = buildUser()
    const users = new FakeUserRepository([user])
    const passwordResetTokens = new FakePasswordResetTokenRepository([
      buildToken(),
    ])
    const { useCase } = buildUseCase(users, passwordResetTokens)

    const results = await Promise.allSettled([
      useCase.execute({ token: 'raw-token', password: 'senhaA12345' }),
      useCase.execute({ token: 'raw-token', password: 'senhaB12345' }),
    ])

    const fulfilled = results.filter((r) => r.status === 'fulfilled')
    const rejected = results.filter((r) => r.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(
      UnauthorizedError,
    )
  })
})
