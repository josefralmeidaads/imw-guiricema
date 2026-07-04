import { randomUUID } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'

/**
 * Testes de integração de POST /analytics/track e GET /analytics/summary
 * (ver specs/analytics-backend.md, critérios de aceite).
 */
describe('POST /analytics/track', () => {
  it('retorna 202 sem header Authorization (visitante anônimo)', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/analytics/track',
      payload: { path: '/eventos' },
    })

    expect(response.statusCode).toBe(202)
  })

  it('nunca retorna 401, mesmo com um Bearer token inválido/expirado — trata como anônimo', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/analytics/track',
      headers: { authorization: 'Bearer token-invalido-de-verdade' },
      payload: { path: '/eventos' },
    })

    expect(response.statusCode).toBe(202)
  })

  it('retorna 400 (validação Zod) quando path está ausente', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/analytics/track',
      payload: {},
    })

    expect(response.statusCode).toBe(400)
  })
})

describe('GET /analytics/summary', () => {
  it('retorna 401 sem header Authorization', async () => {
    const { app } = await buildTestApp()
    const response = await app.inject({
      method: 'GET',
      url: '/analytics/summary',
    })
    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 quando o token não é de um super_admin', async () => {
    const { app, tokenService } = await buildTestApp()

    for (const role of ['financial_manager', 'content_admin', null] as const) {
      const token = tokenService.signAccessToken({ sub: randomUUID(), role })
      const response = await app.inject({
        method: 'GET',
        url: '/analytics/summary',
        headers: { authorization: `Bearer ${token}` },
      })
      expect(response.statusCode).toBe(403)
    }
  })

  it('duas visitas anônimas ao mesmo path no mesmo dia viram uma única linha com visitCount: 2', async () => {
    const { app, tokenService } = await buildTestApp()
    const superAdminToken = tokenService.signAccessToken({
      sub: randomUUID(),
      role: 'super_admin',
    })

    await app.inject({
      method: 'POST',
      url: '/analytics/track',
      payload: { path: '/eventos' },
    })
    await app.inject({
      method: 'POST',
      url: '/analytics/track',
      payload: { path: '/eventos' },
    })

    const response = await app.inject({
      method: 'GET',
      url: '/analytics/summary',
      headers: { authorization: `Bearer ${superAdminToken}` },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json() as Array<{
      path: string
      visitCount: number
      userId: string | null
    }>
    expect(body).toHaveLength(1)
    expect(body[0]?.visitCount).toBe(2)
    expect(body[0]?.userId).toBeNull()
  })

  it('visitante anônimo e usuário autenticado no mesmo path/dia geram duas linhas distintas (nunca somadas)', async () => {
    const { app, tokenService } = await buildTestApp()
    const contentAdminId = randomUUID()
    const contentAdminToken = tokenService.signAccessToken({
      sub: contentAdminId,
      role: 'content_admin',
    })
    const superAdminToken = tokenService.signAccessToken({
      sub: randomUUID(),
      role: 'super_admin',
    })

    await app.inject({
      method: 'POST',
      url: '/analytics/track',
      payload: { path: '/admin/posts' },
    })
    await app.inject({
      method: 'POST',
      url: '/analytics/track',
      headers: { authorization: `Bearer ${contentAdminToken}` },
      payload: { path: '/admin/posts' },
    })

    const response = await app.inject({
      method: 'GET',
      url: '/analytics/summary',
      headers: { authorization: `Bearer ${superAdminToken}` },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json() as Array<{
      userId: string | null
      visitCount: number
    }>
    expect(body).toHaveLength(2)
    expect(
      body.some((row) => row.userId === null && row.visitCount === 1),
    ).toBe(true)
    expect(
      body.some((row) => row.userId === contentAdminId && row.visitCount === 1),
    ).toBe(true)
  })

  it('beacon de tempo (timeSeconds) incrementa totalTimeSeconds sem incrementar visitCount', async () => {
    const { app, tokenService } = await buildTestApp()
    const superAdminToken = tokenService.signAccessToken({
      sub: randomUUID(),
      role: 'super_admin',
    })

    await app.inject({
      method: 'POST',
      url: '/analytics/track',
      payload: { path: '/eventos' },
    })
    await app.inject({
      method: 'POST',
      url: '/analytics/track',
      payload: { path: '/eventos', timeSeconds: 42 },
    })

    const response = await app.inject({
      method: 'GET',
      url: '/analytics/summary',
      headers: { authorization: `Bearer ${superAdminToken}` },
    })

    const body = response.json() as Array<{
      visitCount: number
      totalTimeSeconds: number
    }>
    expect(body).toHaveLength(1)
    expect(body[0]?.visitCount).toBe(1)
    expect(body[0]?.totalTimeSeconds).toBe(42)
  })
})
