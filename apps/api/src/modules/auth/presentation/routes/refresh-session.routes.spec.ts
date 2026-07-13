import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'
import type { RefreshToken, User } from '../../domain/entities/auth.entities'

/**
 * Testes de integração de POST /auth/refresh (ver specs/auth-rbac.md,
 * critério de aceite "Refresh token expirado ou revogado força novo login,
 * sem loop de erro silencioso"). Usa repositórios fake em memória — nenhuma
 * dependência de Postgres/Redis real.
 */
function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: randomUUID(),
    name: 'Tesoureira da Igreja',
    email: 'tesouraria@imwguiricema.org',
    passwordHash: null,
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

describe('POST /auth/refresh', () => {
  it('retorna 401 (sem exceção não tratada) quando o refresh token já está revogado', async () => {
    const user = buildUser()
    const { app, tokenService, refreshTokenRepository } = await buildTestApp({
      users: [user],
    })

    const rawValue = 'refresh-token-ja-revogado'
    const revokedToken: RefreshToken = {
      id: randomUUID(),
      userId: user.id,
      tokenHash: tokenService.hashRefreshTokenValue(rawValue),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      revoked: true,
    }
    refreshTokenRepository.add(revokedToken)

    const response = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      cookies: { refresh_token: rawValue },
    })

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ message: expect.any(String) })
  })

  it('retorna 401 (sem exceção não tratada) quando o refresh token está com expiresAt no passado', async () => {
    const user = buildUser()
    const { app, tokenService, refreshTokenRepository } = await buildTestApp({
      users: [user],
    })

    const rawValue = 'refresh-token-expirado'
    const expiredToken: RefreshToken = {
      id: randomUUID(),
      userId: user.id,
      tokenHash: tokenService.hashRefreshTokenValue(rawValue),
      expiresAt: new Date(Date.now() - 1000),
      revoked: false,
    }
    refreshTokenRepository.add(expiredToken)

    const response = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      cookies: { refresh_token: rawValue },
    })

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ message: expect.any(String) })
  })

  it('retorna 401 quando não existe cookie refresh_token', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({ method: 'POST', url: '/auth/refresh' })

    expect(response.statusCode).toBe(401)
  })

  it('rotaciona o token e retorna 200 quando o refresh token é válido e ativo', async () => {
    const user = buildUser()
    const { app, tokenService, refreshTokenRepository } = await buildTestApp({
      users: [user],
    })

    const rawValue = 'refresh-token-valido'
    const validToken: RefreshToken = {
      id: randomUUID(),
      userId: user.id,
      tokenHash: tokenService.hashRefreshTokenValue(rawValue),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      revoked: false,
    }
    refreshTokenRepository.add(validToken)

    const response = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      cookies: { refresh_token: rawValue },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json() as {
      accessToken: string
      user: { id: string; role: string | null }
    }
    expect(body.accessToken).toEqual(expect.any(String))
    expect(body.user.id).toBe(user.id)

    // Token antigo não pode mais ser reutilizado — reuso derruba a sessão
    // inteira (ver refresh-session.use-case.ts).
    const reuseResponse = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      cookies: { refresh_token: rawValue },
    })
    expect(reuseResponse.statusCode).toBe(401)
  })
})
