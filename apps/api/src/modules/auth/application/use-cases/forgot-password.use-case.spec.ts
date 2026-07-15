import { describe, expect, it } from 'vitest'

import {
  FakePasswordResetTokenRepository,
  FakeUserRepository,
} from '../../../../test-utils/fakes/auth.fakes'
import { FakeEmailSender } from '../../../../test-utils/fakes/engagement.fakes'
import type { User } from '../../domain/entities/auth.entities'
import type {
  GeneratedRefreshToken,
  TokenService,
} from '../../domain/services/token.service'
import { ForgotPasswordUseCase } from './forgot-password.use-case'

const ADMIN_URL = 'http://localhost:5174'

/**
 * Fake determinístico de TokenService — só o suficiente pra
 * ForgotPasswordUseCase (gera um par valor/hash previsível, sem depender
 * de crypto real). Mesmo espírito de FakePasswordHasher em
 * update-user-password.use-case.spec.ts.
 */
class FakeTokenService implements TokenService {
  private counter = 0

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
    this.counter += 1
    const value = `raw-token-${this.counter}`
    return { value, hash: this.hashRefreshTokenValue(value) }
  }
}

function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    name: 'Maria',
    email: 'maria@igreja.org',
    passwordHash: 'senha-hash',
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

function buildUseCase(users: FakeUserRepository) {
  const passwordResetTokens = new FakePasswordResetTokenRepository()
  const tokenService = new FakeTokenService()
  const emailSender = new FakeEmailSender()
  const useCase = new ForgotPasswordUseCase(
    users,
    passwordResetTokens,
    tokenService,
    emailSender,
    ADMIN_URL,
  )
  return { useCase, passwordResetTokens, tokenService, emailSender }
}

describe('ForgotPasswordUseCase', () => {
  it('e-mail existente com senha local: gera token, persiste com expiração de 30min e envia o e-mail', async () => {
    const user = buildUser()
    const users = new FakeUserRepository([user])
    const { useCase, passwordResetTokens, emailSender } = buildUseCase(users)

    const before = Date.now()
    await useCase.execute({ email: user.email })
    const after = Date.now()

    expect(emailSender.sent).toHaveLength(1)
    expect(emailSender.sent[0]?.to).toBe(user.email)
    expect(emailSender.sent[0]?.html).toContain(
      'redefinir-senha?token=raw-token-1',
    )

    const stored = await passwordResetTokens.findByTokenHash('hash:raw-token-1')
    expect(stored).not.toBeNull()
    expect(stored?.userId).toBe(user.id)
    expect(stored?.used).toBe(false)
    const expectedMin = before + 30 * 60 * 1000
    const expectedMax = after + 30 * 60 * 1000
    expect(stored!.expiresAt.getTime()).toBeGreaterThanOrEqual(expectedMin)
    expect(stored!.expiresAt.getTime()).toBeLessThanOrEqual(expectedMax)
  })

  it('e-mail inexistente: não gera token, não envia e-mail, retorna normalmente (sem lançar)', async () => {
    const users = new FakeUserRepository([])
    const { useCase, emailSender } = buildUseCase(users)

    await expect(
      useCase.execute({ email: 'ninguem@igreja.org' }),
    ).resolves.toBeUndefined()

    expect(emailSender.sent).toHaveLength(0)
  })

  it('conta só-Google (passwordHash null): não gera token, não envia e-mail, retorna normalmente', async () => {
    const user = buildUser({ passwordHash: null, googleId: 'google-123' })
    const users = new FakeUserRepository([user])
    const { useCase, emailSender } = buildUseCase(users)

    await expect(
      useCase.execute({ email: user.email }),
    ).resolves.toBeUndefined()

    expect(emailSender.sent).toHaveLength(0)
  })

  it('pedido repetido invalida (used: true) qualquer token anterior não usado do mesmo usuário', async () => {
    const user = buildUser()
    const users = new FakeUserRepository([user])
    const { useCase, passwordResetTokens } = buildUseCase(users)

    await useCase.execute({ email: user.email })
    const firstTokenStillFindable =
      await passwordResetTokens.findByTokenHash('hash:raw-token-1')
    expect(firstTokenStillFindable?.used).toBe(false)

    await useCase.execute({ email: user.email })

    const firstTokenAfterSecondRequest =
      await passwordResetTokens.findByTokenHash('hash:raw-token-1')
    expect(firstTokenAfterSecondRequest?.used).toBe(true)

    const secondToken =
      await passwordResetTokens.findByTokenHash('hash:raw-token-2')
    expect(secondToken?.used).toBe(false)
  })

  it('falha de e-mail (SMTP indisponível) não propaga — use case resolve normalmente', async () => {
    const user = buildUser()
    const users = new FakeUserRepository([user])
    const { useCase, emailSender, passwordResetTokens } = buildUseCase(users)
    emailSender.setFailFor([user.email])

    await expect(
      useCase.execute({ email: user.email }),
    ).resolves.toBeUndefined()

    // Token já foi persistido antes da tentativa de envio — falha de SMTP
    // não desfaz o que já foi gravado.
    const stored = await passwordResetTokens.findByTokenHash('hash:raw-token-1')
    expect(stored).not.toBeNull()
  })

  it('usuário inativo (soft-deleted) com senha local: mesmo tratamento silencioso de conta inexistente', async () => {
    const user = buildUser({ isActive: false })
    const users = new FakeUserRepository([user])
    const { useCase, emailSender } = buildUseCase(users)

    await expect(
      useCase.execute({ email: user.email }),
    ).resolves.toBeUndefined()

    expect(emailSender.sent).toHaveLength(0)
  })
})
