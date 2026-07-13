import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'
import type { User } from '../../domain/entities/auth.entities'

/**
 * Testes de integração de POST /auth/google (ver
 * specs/cadastro-usuario-google-oauth.md, critérios de aceite). O
 * OAuth2Client real nunca é chamado — GoogleLoginUseCase depende só da
 * porta GoogleIdTokenVerifier, substituída aqui por FakeGoogleIdTokenVerifier
 * (ver test-utils/fakes/auth.fakes.ts).
 */
function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: randomUUID(),
    name: 'Fulano de Tal',
    email: 'fulano@example.com',
    passwordHash: '$2b$10$hashvalidoquaiquer',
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

describe('POST /auth/google', () => {
  it('retorna 401 e nunca cria usuário quando o idToken é inválido/expirado', async () => {
    const { app, googleIdTokenVerifier, userRepository } = await buildTestApp()
    googleIdTokenVerifier.setNextInvalid()

    const response = await app.inject({
      method: 'POST',
      url: '/auth/google',
      payload: { idToken: 'token-invalido-ou-expirado' },
    })

    expect(response.statusCode).toBe(401)
    expect(await userRepository.findAll()).toHaveLength(0)
  })

  it('cria um usuário novo com role: null quando não existe conta por googleId nem por e-mail', async () => {
    const { app, googleIdTokenVerifier, userRepository } = await buildTestApp()
    googleIdTokenVerifier.setNextPayload({
      sub: 'google-sub-123',
      email: 'novo.via.google@example.com',
      name: 'Novo Via Google',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/auth/google',
      payload: { idToken: 'token-valido' },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json() as { user: { role: string | null } }
    expect(body.user.role).toBeNull()

    const created = await userRepository.findByGoogleId('google-sub-123')
    expect(created).not.toBeNull()
    expect(created?.email).toBe('novo.via.google@example.com')
    expect(created?.passwordHash).toBeNull()
  })

  it('linka a conta local existente ao Google (por e-mail) em vez de duplicar', async () => {
    const existing = buildUser({
      email: 'conta.local@example.com',
      googleId: null,
      role: 'financial_manager',
    })
    const { app, googleIdTokenVerifier, userRepository } = await buildTestApp({
      users: [existing],
    })
    googleIdTokenVerifier.setNextPayload({
      sub: 'google-sub-456',
      email: 'conta.local@example.com',
      name: 'Conta Local',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/auth/google',
      payload: { idToken: 'token-valido' },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json() as {
      user: { id: string; role: string | null }
    }
    expect(body.user.id).toBe(existing.id)
    // Manteve o role já existente — linkar não reseta aprovação já concedida.
    expect(body.user.role).toBe('financial_manager')

    const allUsers = await userRepository.findAll()
    expect(allUsers).toHaveLength(1)
    expect(allUsers[0]?.googleId).toBe('google-sub-456')
  })

  it('encontra o usuário direto por googleId quando já logou via Google antes', async () => {
    const existing = buildUser({
      googleId: 'google-sub-789',
      passwordHash: null,
    })
    const { app, googleIdTokenVerifier, userRepository } = await buildTestApp({
      users: [existing],
    })
    googleIdTokenVerifier.setNextPayload({
      sub: 'google-sub-789',
      email: 'email-pode-ter-mudado@example.com',
      name: existing.name,
    })

    const response = await app.inject({
      method: 'POST',
      url: '/auth/google',
      payload: { idToken: 'token-valido' },
    })

    expect(response.statusCode).toBe(200)
    const allUsers = await userRepository.findAll()
    expect(allUsers).toHaveLength(1)
  })
})
