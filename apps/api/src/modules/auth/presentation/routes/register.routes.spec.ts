import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'
import type { User } from '../../domain/entities/auth.entities'

/**
 * Testes de integração de POST /auth/register (ver
 * specs/cadastro-usuario-google-oauth.md, critérios de aceite). Usa
 * repositórios fake em memória — nenhuma dependência de Postgres real.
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

describe('POST /auth/register', () => {
  it('cria o usuário com role: null e devolve accessToken + refresh cookie (201)', async () => {
    const { app, userRepository } = await buildTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        name: 'Nova Pessoa',
        email: 'nova.pessoa@example.com',
        password: 'senha12345',
      },
    })

    expect(response.statusCode).toBe(201)
    const body = response.json() as {
      accessToken: string
      user: { id: string; role: string | null }
    }
    expect(body.accessToken).toEqual(expect.any(String))
    expect(body.user.role).toBeNull()
    expect(
      response.cookies.some((cookie) => cookie.name === 'refresh_token'),
    ).toBe(true)

    const stored = await userRepository.findByEmail('nova.pessoa@example.com')
    expect(stored?.role).toBeNull()
    expect(stored?.passwordHash).not.toBeNull()
    expect(stored?.googleId).toBeNull()
  })

  it('retorna 409 e nunca cria duplicata quando o e-mail já está cadastrado', async () => {
    const existing = buildUser({ email: 'ja.existe@example.com' })
    const { app, userRepository } = await buildTestApp({ users: [existing] })

    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        name: 'Outra Pessoa',
        email: 'ja.existe@example.com',
        password: 'outrasenha123',
      },
    })

    expect(response.statusCode).toBe(409)
    const allUsers = await userRepository.findAll()
    expect(
      allUsers.filter((user) => user.email === 'ja.existe@example.com'),
    ).toHaveLength(1)
  })

  it('nunca aceita role vindo do body — nasce null mesmo se o cliente mandar role', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        name: 'Tentando Ser Admin',
        email: 'tentando.admin@example.com',
        password: 'senha12345',
        role: 'super_admin',
      },
    })

    expect(response.statusCode).toBe(201)
    const body = response.json() as { user: { role: string | null } }
    expect(body.user.role).toBeNull()
  })

  it('retorna 400 (validação Zod) quando a senha é menor que 8 caracteres', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { name: 'Alguém', email: 'alguem@example.com', password: '123' },
    })

    expect(response.statusCode).toBe(400)
  })
})
