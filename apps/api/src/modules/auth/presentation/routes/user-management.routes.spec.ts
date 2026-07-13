import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'
import type { User } from '../../domain/entities/auth.entities'

/**
 * Testes de integração de GET /admin/users e PATCH /admin/users/:id/role
 * (ver specs/cadastro-usuario-google-oauth.md, critérios de aceite).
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

describe('GET /admin/users', () => {
  it('retorna 401 sem header Authorization', async () => {
    const { app } = await buildTestApp()
    const response = await app.inject({ method: 'GET', url: '/admin/users' })
    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 quando o token não é de um super_admin (financial_manager, content_admin ou role null)', async () => {
    const { app, tokenService } = await buildTestApp()

    for (const role of ['financial_manager', 'content_admin', null] as const) {
      const token = tokenService.signAccessToken({ sub: randomUUID(), role })
      const response = await app.inject({
        method: 'GET',
        url: '/admin/users',
        headers: { authorization: `Bearer ${token}` },
      })
      expect(response.statusCode).toBe(403)
    }
  })

  it('retorna 200 com a lista de usuários, sem expor passwordHash, quando o token é de um super_admin', async () => {
    const pending = buildUser({ email: 'pendente@example.com', role: null })
    const superAdmin = buildUser({
      email: 'super@example.com',
      role: 'super_admin',
    })
    const { app, tokenService } = await buildTestApp({
      users: [pending, superAdmin],
    })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/admin/users',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json() as Array<Record<string, unknown>>
    expect(body).toHaveLength(2)
    for (const user of body) {
      expect(user.passwordHash).toBeUndefined()
    }
    expect(
      body.some(
        (user) => user.email === 'pendente@example.com' && user.role === null,
      ),
    ).toBe(true)
  })
})

describe('POST /admin/users', () => {
  it('retorna 401 sem header Authorization', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/admin/users',
      payload: {
        name: 'Tesoureiro Novo',
        email: 'tesoureiro@example.com',
        password: 'senha12345',
        role: 'financial_manager',
      },
    })

    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 quando quem chama não é super_admin', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: randomUUID(),
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/admin/users',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: 'Tesoureiro Novo',
        email: 'tesoureiro@example.com',
        password: 'senha12345',
        role: 'financial_manager',
      },
    })

    expect(response.statusCode).toBe(403)
  })

  it('cria o usuário já com o role do payload (não null), sem devolver sessão', async () => {
    const superAdmin = buildUser({ role: 'super_admin' })
    const { app, tokenService, userRepository } = await buildTestApp({
      users: [superAdmin],
    })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/admin/users',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: 'Tesoureiro Novo',
        email: 'tesoureiro@example.com',
        password: 'senha12345',
        role: 'financial_manager',
      },
    })

    expect(response.statusCode).toBe(201)
    const body = response.json() as {
      role: string | null
      passwordHash?: string
    }
    expect(body.role).toBe('financial_manager')
    expect(body.passwordHash).toBeUndefined()
    expect(
      response.cookies.some((cookie) => cookie.name === 'refresh_token'),
    ).toBe(false)

    const stored = await userRepository.findByEmail('tesoureiro@example.com')
    expect(stored?.role).toBe('financial_manager')
  })

  it('retorna 409 e não cria duplicata quando o e-mail já está cadastrado', async () => {
    const superAdmin = buildUser({ role: 'super_admin' })
    const existing = buildUser({ email: 'ja.existe@example.com' })
    const { app, tokenService, userRepository } = await buildTestApp({
      users: [superAdmin, existing],
    })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'POST',
      url: '/admin/users',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: 'Outra Pessoa',
        email: 'ja.existe@example.com',
        password: 'senha12345',
        role: 'content_admin',
      },
    })

    expect(response.statusCode).toBe(409)
    const allUsers = await userRepository.findAll()
    expect(
      allUsers.filter((user) => user.email === 'ja.existe@example.com'),
    ).toHaveLength(1)
  })
})

describe('PATCH /admin/users/:id/role', () => {
  it('retorna 403 quando quem chama não é super_admin', async () => {
    const pending = buildUser({ role: null })
    const { app, tokenService } = await buildTestApp({ users: [pending] })
    const token = tokenService.signAccessToken({
      sub: randomUUID(),
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${pending.id}/role`,
      headers: { authorization: `Bearer ${token}` },
      payload: { role: 'content_admin' },
    })

    expect(response.statusCode).toBe(403)
  })

  it('promove um usuário pendente (role: null) para content_admin quando chamado por um super_admin', async () => {
    const pending = buildUser({ role: null })
    const superAdmin = buildUser({ role: 'super_admin' })
    const { app, tokenService, userRepository } = await buildTestApp({
      users: [pending, superAdmin],
    })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${pending.id}/role`,
      headers: { authorization: `Bearer ${token}` },
      payload: { role: 'content_admin' },
    })

    expect(response.statusCode).toBe(200)
    const updated = await userRepository.findById(pending.id)
    expect(updated?.role).toBe('content_admin')
  })

  it('retorna 400 quando um super_admin tenta rebaixar o próprio role', async () => {
    const superAdmin = buildUser({ role: 'super_admin' })
    const { app, tokenService, userRepository } = await buildTestApp({
      users: [superAdmin],
    })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${superAdmin.id}/role`,
      headers: { authorization: `Bearer ${token}` },
      payload: { role: 'content_admin' },
    })

    expect(response.statusCode).toBe(400)
    const stillSuperAdmin = await userRepository.findById(superAdmin.id)
    expect(stillSuperAdmin?.role).toBe('super_admin')
  })

  it('permite um super_admin "rebaixar" o próprio role pra super_admin (no-op, não é um demote de verdade)', async () => {
    const superAdmin = buildUser({ role: 'super_admin' })
    const { app, tokenService } = await buildTestApp({ users: [superAdmin] })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${superAdmin.id}/role`,
      headers: { authorization: `Bearer ${token}` },
      payload: { role: 'super_admin' },
    })

    expect(response.statusCode).toBe(200)
  })

  it('permite um super_admin rebaixar OUTRO super_admin (só o self-demote é bloqueado)', async () => {
    const superAdminA = buildUser({ role: 'super_admin' })
    const superAdminB = buildUser({ role: 'super_admin' })
    const { app, tokenService, userRepository } = await buildTestApp({
      users: [superAdminA, superAdminB],
    })
    const token = tokenService.signAccessToken({
      sub: superAdminA.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${superAdminB.id}/role`,
      headers: { authorization: `Bearer ${token}` },
      payload: { role: 'content_admin' },
    })

    expect(response.statusCode).toBe(200)
    const updated = await userRepository.findById(superAdminB.id)
    expect(updated?.role).toBe('content_admin')
  })
})

describe('PATCH /admin/users/:id/profile', () => {
  it('retorna 403 quando quem chama não é super_admin', async () => {
    const target = buildUser({ role: 'user_music' })
    const { app, tokenService } = await buildTestApp({ users: [target] })
    const token = tokenService.signAccessToken({
      sub: randomUUID(),
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${target.id}/profile`,
      headers: { authorization: `Bearer ${token}` },
      payload: { phone: '+5532998509807', gender: 'masculino' },
    })

    expect(response.statusCode).toBe(403)
  })

  it('atualiza telefone e gênero quando chamado por um super_admin', async () => {
    const target = buildUser({ role: 'user_music' })
    const superAdmin = buildUser({ role: 'super_admin' })
    const { app, tokenService, userRepository } = await buildTestApp({
      users: [target, superAdmin],
    })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${target.id}/profile`,
      headers: { authorization: `Bearer ${token}` },
      payload: { phone: '+5532998509807', gender: 'masculino' },
    })

    expect(response.statusCode).toBe(200)
    const updated = await userRepository.findById(target.id)
    expect(updated?.phone).toBe('+5532998509807')
    expect(updated?.gender).toBe('masculino')
  })

  it('retorna 400 quando o telefone não está no formato BR válido', async () => {
    const target = buildUser({ role: 'user_music' })
    const superAdmin = buildUser({ role: 'super_admin' })
    const { app, tokenService } = await buildTestApp({
      users: [target, superAdmin],
    })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${target.id}/profile`,
      headers: { authorization: `Bearer ${token}` },
      payload: { phone: '32998509807', gender: 'masculino' },
    })

    expect(response.statusCode).toBe(400)
  })

  it('permite limpar telefone/gênero enviando null', async () => {
    const target = buildUser({
      role: 'user_music',
      phone: '+5532998509807',
      gender: 'masculino',
    })
    const superAdmin = buildUser({ role: 'super_admin' })
    const { app, tokenService, userRepository } = await buildTestApp({
      users: [target, superAdmin],
    })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${target.id}/profile`,
      headers: { authorization: `Bearer ${token}` },
      payload: { phone: null, gender: null },
    })

    expect(response.statusCode).toBe(200)
    const updated = await userRepository.findById(target.id)
    expect(updated?.phone).toBeNull()
    expect(updated?.gender).toBeNull()
  })
})

describe('DELETE /admin/users/:id', () => {
  it('retorna 401 sem header Authorization', async () => {
    const target = buildUser({ role: 'content_admin' })
    const { app } = await buildTestApp({ users: [target] })

    const response = await app.inject({
      method: 'DELETE',
      url: `/admin/users/${target.id}`,
    })

    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 quando quem chama não é super_admin (content_admin, financial_manager ou user_music)', async () => {
    const target = buildUser({ role: 'content_admin' })
    const { app, tokenService } = await buildTestApp({ users: [target] })

    for (const role of [
      'financial_manager',
      'content_admin',
      'user_music',
    ] as const) {
      const token = tokenService.signAccessToken({ sub: randomUUID(), role })
      const response = await app.inject({
        method: 'DELETE',
        url: `/admin/users/${target.id}`,
        headers: { authorization: `Bearer ${token}` },
      })
      expect(response.statusCode).toBe(403)
    }
  })

  it('desativa o usuário e revoga todos os seus refresh tokens quando chamado por um super_admin', async () => {
    const target = buildUser({ role: 'user_music' })
    const superAdmin = buildUser({ role: 'super_admin' })
    const activeToken = {
      id: randomUUID(),
      userId: target.id,
      tokenHash: 'hash-1',
      expiresAt: new Date(Date.now() + 60_000),
      revoked: false,
    }
    const { app, tokenService, userRepository, refreshTokenRepository } =
      await buildTestApp({
        users: [target, superAdmin],
        refreshTokens: [activeToken],
      })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'DELETE',
      url: `/admin/users/${target.id}`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json() as { isActive: boolean }
    expect(body.isActive).toBe(false)

    const updated = await userRepository.findById(target.id)
    expect(updated?.isActive).toBe(false)

    const storedToken = await refreshTokenRepository.findByTokenHash('hash-1')
    expect(storedToken?.revoked).toBe(true)
  })

  it('retorna 400 quando um super_admin tenta excluir a própria conta', async () => {
    const superAdmin = buildUser({ role: 'super_admin' })
    const { app, tokenService, userRepository } = await buildTestApp({
      users: [superAdmin],
    })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'DELETE',
      url: `/admin/users/${superAdmin.id}`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(400)
    const stillActive = await userRepository.findById(superAdmin.id)
    expect(stillActive?.isActive).toBe(true)
  })

  it('retorna 400 ao tentar excluir o último super_admin ativo do sistema', async () => {
    const superAdminA = buildUser({ role: 'super_admin' })
    const superAdminB = buildUser({ role: 'super_admin' })
    const { app, tokenService, userRepository } = await buildTestApp({
      users: [superAdminA, superAdminB],
    })
    const token = tokenService.signAccessToken({
      sub: superAdminA.id,
      role: 'super_admin',
    })

    // Primeiro exclui um dos dois — ainda resta um super_admin ativo, então
    // deve funcionar.
    const firstResponse = await app.inject({
      method: 'DELETE',
      url: `/admin/users/${superAdminB.id}`,
      headers: { authorization: `Bearer ${token}` },
    })
    expect(firstResponse.statusCode).toBe(200)

    // Agora só superAdminA está ativo — tentar excluí-lo por um token de
    // outro super_admin (simulando um segundo operador) deve ser bloqueado.
    const secondResponse = await app.inject({
      method: 'DELETE',
      url: `/admin/users/${superAdminA.id}`,
      headers: {
        authorization: `Bearer ${tokenService.signAccessToken({
          sub: randomUUID(),
          role: 'super_admin',
        })}`,
      },
    })

    expect(secondResponse.statusCode).toBe(400)
    const stillActive = await userRepository.findById(superAdminA.id)
    expect(stillActive?.isActive).toBe(true)
  })

  it('é idempotente ao excluir um usuário que já está inativo', async () => {
    const target = buildUser({ role: 'content_admin', isActive: false })
    const superAdmin = buildUser({ role: 'super_admin' })
    const { app, tokenService } = await buildTestApp({
      users: [target, superAdmin],
    })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'DELETE',
      url: `/admin/users/${target.id}`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json() as { isActive: boolean }
    expect(body.isActive).toBe(false)
  })
})

describe('PATCH /admin/users/:id/reactivate', () => {
  it('retorna 401 sem header Authorization', async () => {
    const target = buildUser({ role: 'content_admin', isActive: false })
    const { app } = await buildTestApp({ users: [target] })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${target.id}/reactivate`,
    })

    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 quando quem chama não é super_admin (content_admin, financial_manager ou user_music)', async () => {
    const target = buildUser({ role: 'content_admin', isActive: false })
    const { app, tokenService } = await buildTestApp({ users: [target] })

    for (const role of [
      'financial_manager',
      'content_admin',
      'user_music',
    ] as const) {
      const token = tokenService.signAccessToken({ sub: randomUUID(), role })
      const response = await app.inject({
        method: 'PATCH',
        url: `/admin/users/${target.id}/reactivate`,
        headers: { authorization: `Bearer ${token}` },
      })
      expect(response.statusCode).toBe(403)
    }
  })

  it('reativa um usuário excluído quando chamado por um super_admin', async () => {
    const target = buildUser({ role: 'user_music', isActive: false })
    const superAdmin = buildUser({ role: 'super_admin' })
    const { app, tokenService, userRepository } = await buildTestApp({
      users: [target, superAdmin],
    })
    const token = tokenService.signAccessToken({
      sub: superAdmin.id,
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'PATCH',
      url: `/admin/users/${target.id}/reactivate`,
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json() as { isActive: boolean }
    expect(body.isActive).toBe(true)

    const updated = await userRepository.findById(target.id)
    expect(updated?.isActive).toBe(true)
  })
})
