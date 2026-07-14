import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'
import type { User } from '../../domain/entities/auth.entities'

/**
 * Testes de integração das rotas de WebAuthn (ver
 * specs/webauthn-biometric-login.md e a skill webauthn-passkeys) — foco em
 * RBAC (cadastro/listagem/remoção exigem sessão, um usuário nunca mexe na
 * credencial de outro) e nas rotas públicas de autenticação. A cerimônia
 * completa (assinatura real de um autenticador físico) não é simulável em
 * CI — ver os specs de use case, que exercitam a verificação REAL de
 * @simplewebauthn/server com respostas propositalmente inválidas.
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

describe('POST /auth/webauthn/registration-options', () => {
  it('retorna 401 sem header Authorization (cadastro exige sessão)', async () => {
    const { app } = await buildTestApp()
    const response = await app.inject({
      method: 'POST',
      url: '/auth/webauthn/registration-options',
    })
    expect(response.statusCode).toBe(401)
  })

  it('retorna 200 com as options quando autenticado (qualquer role)', async () => {
    const user = buildUser()
    const { app, tokenService } = await buildTestApp({ users: [user] })
    const token = tokenService.signAccessToken({
      sub: user.id,
      role: user.role,
    })

    const response = await app.inject({
      method: 'POST',
      url: '/auth/webauthn/registration-options',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json() as { rp: { id: string }; challenge: string }
    expect(body.rp.id).toBe('localhost')
    expect(body.challenge).toBeTruthy()
  })
})

describe('POST /auth/webauthn/registration-verify', () => {
  it('retorna 401 sem header Authorization', async () => {
    const { app } = await buildTestApp()
    const response = await app.inject({
      method: 'POST',
      url: '/auth/webauthn/registration-verify',
      payload: {
        label: 'Notebook',
        response: {
          id: 'AAAA',
          rawId: 'AAAA',
          type: 'public-key',
          clientExtensionResults: {},
          response: { clientDataJSON: 'AAAA', attestationObject: 'AAAA' },
        },
      },
    })
    expect(response.statusCode).toBe(401)
  })
})

describe('GET /auth/webauthn/credentials', () => {
  it('retorna 401 sem header Authorization', async () => {
    const { app } = await buildTestApp()
    const response = await app.inject({
      method: 'GET',
      url: '/auth/webauthn/credentials',
    })
    expect(response.statusCode).toBe(401)
  })

  it('retorna só as credenciais do usuário autenticado, nunca de outra pessoa', async () => {
    const jose = buildUser({ email: 'jose@example.com' })
    const maria = buildUser({ email: 'maria@example.com' })
    const { app, tokenService, webauthnCredentialRepository } =
      await buildTestApp({ users: [jose, maria] })
    await webauthnCredentialRepository.create({
      userId: jose.id,
      credentialId: 'credencial-jose',
      publicKey: 'pk',
      signCount: 0,
      transports: null,
      label: 'Notebook do José',
    })
    await webauthnCredentialRepository.create({
      userId: maria.id,
      credentialId: 'credencial-maria',
      publicKey: 'pk',
      signCount: 0,
      transports: null,
      label: 'Celular da Maria',
    })
    const token = tokenService.signAccessToken({
      sub: jose.id,
      role: jose.role,
    })

    const response = await app.inject({
      method: 'GET',
      url: '/auth/webauthn/credentials',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json() as { label: string }[]
    expect(body).toHaveLength(1)
    expect(body[0]?.label).toBe('Notebook do José')
    // Nunca expõe credentialId/publicKey/signCount crus (ver a skill webauthn-passkeys).
    expect(body[0]).not.toHaveProperty('credentialId')
    expect(body[0]).not.toHaveProperty('publicKey')
  })
})

describe('DELETE /auth/webauthn/credentials/:id', () => {
  it('retorna 401 sem header Authorization', async () => {
    const { app } = await buildTestApp()
    const response = await app.inject({
      method: 'DELETE',
      url: `/auth/webauthn/credentials/${randomUUID()}`,
    })
    expect(response.statusCode).toBe(401)
  })

  it('retorna 404 quando o usuário autenticado tenta remover a credencial de OUTRA pessoa', async () => {
    const jose = buildUser({ email: 'jose@example.com' })
    const maria = buildUser({ email: 'maria@example.com' })
    const { app, tokenService, webauthnCredentialRepository } =
      await buildTestApp({ users: [jose, maria] })
    const mariaCredential = await webauthnCredentialRepository.create({
      userId: maria.id,
      credentialId: 'credencial-maria',
      publicKey: 'pk',
      signCount: 0,
      transports: null,
      label: 'Celular da Maria',
    })
    const joseToken = tokenService.signAccessToken({
      sub: jose.id,
      role: jose.role,
    })

    const response = await app.inject({
      method: 'DELETE',
      url: `/auth/webauthn/credentials/${mariaCredential.id}`,
      headers: { authorization: `Bearer ${joseToken}` },
    })

    expect(response.statusCode).toBe(404)
    expect(
      await webauthnCredentialRepository.findByUserId(maria.id),
    ).toHaveLength(1)
  })

  it('retorna 204 e remove quando a credencial pertence ao próprio usuário', async () => {
    const jose = buildUser({ email: 'jose@example.com' })
    const { app, tokenService, webauthnCredentialRepository } =
      await buildTestApp({ users: [jose] })
    const credential = await webauthnCredentialRepository.create({
      userId: jose.id,
      credentialId: 'credencial-jose',
      publicKey: 'pk',
      signCount: 0,
      transports: null,
      label: 'Notebook do José',
    })
    const token = tokenService.signAccessToken({
      sub: jose.id,
      role: jose.role,
    })

    const response = await app.inject({
      method: 'DELETE',
      url: `/auth/webauthn/credentials/${credential.id}`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(204)
    expect(
      await webauthnCredentialRepository.findByUserId(jose.id),
    ).toHaveLength(0)
  })
})

describe('POST /auth/webauthn/authentication-options', () => {
  it('é uma rota pública (nunca exige Authorization)', async () => {
    const { app } = await buildTestApp()
    const response = await app.inject({
      method: 'POST',
      url: '/auth/webauthn/authentication-options',
      payload: { email: 'inexistente@example.com' },
    })
    // 401 aqui é o erro de domínio (nenhuma credencial disponível), nunca o
    // 401 de "token ausente" do middleware `authenticate` — a rota não tem
    // esse preHandler.
    expect(response.statusCode).toBe(401)
  })

  it('retorna a MESMA mensagem genérica pra e-mail inexistente e pra e-mail sem credencial (nunca revela existência da conta)', async () => {
    const user = buildUser({ email: 'sem-biometria@example.com' })
    const { app } = await buildTestApp({ users: [user] })

    const noAccountResponse = await app.inject({
      method: 'POST',
      url: '/auth/webauthn/authentication-options',
      payload: { email: 'inexistente@example.com' },
    })
    const noCredentialResponse = await app.inject({
      method: 'POST',
      url: '/auth/webauthn/authentication-options',
      payload: { email: user.email },
    })

    expect(noAccountResponse.statusCode).toBe(401)
    expect(noCredentialResponse.statusCode).toBe(401)
    expect(noAccountResponse.json()).toEqual(noCredentialResponse.json())
  })

  it('retorna 200 com allowCredentials quando o e-mail tem credencial cadastrada', async () => {
    const user = buildUser({ email: 'com-biometria@example.com' })
    const { app, webauthnCredentialRepository } = await buildTestApp({
      users: [user],
    })
    await webauthnCredentialRepository.create({
      userId: user.id,
      credentialId: 'credencial-do-usuario',
      publicKey: 'pk',
      signCount: 0,
      transports: null,
      label: 'Notebook',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/auth/webauthn/authentication-options',
      payload: { email: user.email },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json() as {
      allowCredentials?: { id: string }[]
    }
    expect(body.allowCredentials?.map((c) => c.id)).toEqual([
      'credencial-do-usuario',
    ])
  })
})

describe('POST /auth/webauthn/authentication-verify', () => {
  it('é uma rota pública e retorna 401 quando não há challenge pendente (nunca chamou authentication-options antes)', async () => {
    const { app } = await buildTestApp()
    const response = await app.inject({
      method: 'POST',
      url: '/auth/webauthn/authentication-verify',
      payload: {
        email: 'qualquer@example.com',
        response: {
          id: 'AAAA',
          rawId: 'AAAA',
          type: 'public-key',
          clientExtensionResults: {},
          response: {
            clientDataJSON: 'AAAA',
            authenticatorData: 'AAAA',
            signature: 'AAAA',
          },
        },
      },
    })
    expect(response.statusCode).toBe(401)
  })
})
