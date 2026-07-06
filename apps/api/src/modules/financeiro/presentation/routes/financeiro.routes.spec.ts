import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'

/**
 * Testes de integração de RBAC da rota financeira (ver specs/auth-rbac.md,
 * critérios de aceite 1-3 e 5). Usa app.inject() com repositórios fake em
 * memória — nenhuma dependência de Postgres/Redis real.
 */
describe('GET /financeiro/worship-services — RBAC', () => {
  it('retorna 401 quando a requisição não tem header Authorization', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'GET',
      url: '/financeiro/worship-services?month=2&year=2026',
    })

    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 quando o token é de um content_admin', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-content-admin',
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/financeiro/worship-services?month=2&year=2026',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(403)
  })

  it('retorna 200 quando o token é de um financial_manager', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/financeiro/worship-services?month=2&year=2026',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual([])
  })

  it('retorna 200 quando o token é de um super_admin (mesmo requireRole da rota)', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-super-admin',
      role: 'super_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/financeiro/worship-services?month=2&year=2026',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
  })

  // Ver specs/auth-rbac.md — "Usuário novo via Google OAuth não acessa
  // nenhum módulo restrito até ter role atribuído": não existe estado
  // "pending" separado, é só `role: null` (ver auth.entities.ts) — o mesmo
  // requireRole que barra content_admin barra também esse caso.
  it('retorna 403 para um usuário com role null (conta OAuth nova, sem role atribuído)', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-oauth-novo',
      role: null,
    })

    const response = await app.inject({
      method: 'GET',
      url: '/financeiro/worship-services?month=2&year=2026',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(403)
  })

  it('retorna 401 quando o header Authorization não usa o esquema Bearer', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/financeiro/worship-services?month=2&year=2026',
      headers: { authorization: token },
    })

    expect(response.statusCode).toBe(401)
  })

  it('retorna 401 quando o token é inválido/malformado', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'GET',
      url: '/financeiro/worship-services?month=2&year=2026',
      headers: { authorization: 'Bearer token-invalido-nao-assinado' },
    })

    expect(response.statusCode).toBe(401)
  })
})

/**
 * Ver specs/posts-eventos-crud.md, critério de aceite 4: "content_admin não
 * consegue acessar nenhuma rota de /financeiro/* (nem UI, nem API — 403 do
 * backend)". Reaproveita buildTestApp() + os mesmos fakes em memória já
 * usados acima (specs/auth-rbac.md) — só adiciona cobertura explícita em
 * mais rotas de /financeiro/* para provar que o bloqueio não é um acidente
 * de uma única rota, e sim do preHandler compartilhado
 * (requireRole('financial_manager', 'super_admin')) — ver
 * registerFinanceiroRoutes em financeiro.routes.ts.
 */
describe('content_admin bloqueado em qualquer rota de /financeiro/* (specs/posts-eventos-crud.md)', () => {
  // Fastify valida o schema do body ANTES do preHandler rodar (validation
  // vem antes de preHandler no lifecycle) — por isso os payloads de POST
  // aqui precisam ser válidos pelo schema Zod da rota; senão o teste
  // provaria só "400 antes de chegar no requireRole", não o 403 do RBAC.
  const financeiroRoutes: {
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE'
    url: string
    payload?: Record<string, unknown>
  }[] = [
    { method: 'GET', url: '/financeiro/worship-services?month=2&year=2026' },
    {
      method: 'POST',
      url: '/financeiro/worship-services',
      payload: { serviceDate: '2026-02-08' },
    },
    { method: 'GET', url: '/financeiro/monthly-reports?month=2&year=2026' },
    {
      method: 'POST',
      url: '/financeiro/monthly-reports',
      payload: { month: 2, year: 2026, expenseBreakdown: {} },
    },
  ]

  it.each(financeiroRoutes)(
    'retorna 403 em $method $url para um token de content_admin',
    async ({ method, url, payload }) => {
      const { app, tokenService } = await buildTestApp()
      const token = tokenService.signAccessToken({
        sub: 'user-content-admin',
        role: 'content_admin',
      })

      // exactOptionalPropertyTypes: `payload` só entra no objeto quando existe
      // (rotas GET não têm body) — passar `payload: undefined` explícito não é
      // o mesmo que omitir a propriedade.
      const response = await app.inject({
        method,
        url,
        headers: { authorization: `Bearer ${token}` },
        ...(payload ? { payload } : {}),
      })

      expect(response.statusCode).toBe(403)
    },
  )
})
