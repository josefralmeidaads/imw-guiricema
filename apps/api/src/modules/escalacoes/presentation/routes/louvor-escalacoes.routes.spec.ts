import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'

/**
 * Testes de integracao de RBAC + fluxo basico das rotas de Escalacoes ->
 * Louvor (ver specs/escalacoes-louvor-rodizio.md e a skill
 * rbac-guard-checklist). Usa app.inject() com repositorios fake em
 * memoria -- nenhuma dependencia de Postgres real.
 */
describe('GET /escalacoes-louvor/schedule-assignments -- RBAC', () => {
  it('retorna 401 sem Authorization', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'GET',
      url: '/escalacoes-louvor/schedule-assignments?month=11&year=2026',
    })

    expect(response.statusCode).toBe(401)
  })

  it.each(['content_admin', 'financial_manager', 'user_music'] as const)(
    'retorna 403 para %s (nunca tem acesso a Louvor)',
    async (role) => {
      const { app, tokenService } = await buildTestApp()
      const token = tokenService.signAccessToken({ sub: `user-${role}`, role })

      const response = await app.inject({
        method: 'GET',
        url: '/escalacoes-louvor/schedule-assignments?month=11&year=2026',
        headers: { authorization: `Bearer ${token}` },
      })

      expect(response.statusCode).toBe(403)
    },
  )

  it.each([
    'content_admin_louvor',
    'super_admin',
    'louvor_vocal',
    'louvor_back_vocal',
    'louvor_instrumental',
  ] as const)('retorna 200 para %s', async (role) => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({ sub: `user-${role}`, role })

    const response = await app.inject({
      method: 'GET',
      url: '/escalacoes-louvor/schedule-assignments?month=11&year=2026',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual([])
  })
})

describe('rotas de escrita de /escalacoes-louvor/* -- so content_admin_louvor/super_admin', () => {
  const writeRoutes: {
    method: 'POST' | 'PATCH' | 'DELETE'
    url: string
    payload?: Record<string, unknown>
  }[] = [
    {
      method: 'POST',
      url: '/escalacoes-louvor/schedule-assignments',
      payload: {
        serviceDate: '2026-11-06',
        function: 'vocal',
        userId: '11111111-1111-1111-1111-111111111111',
      },
    },
    {
      method: 'POST',
      url: '/escalacoes-louvor/schedule-assignments/generate',
      payload: { month: 11, year: 2026 },
    },
    {
      method: 'POST',
      url: '/escalacoes-louvor/schedule-assignments/import',
    },
    {
      method: 'POST',
      url: '/escalacoes-louvor/schedule-assignments/notify-whatsapp',
      payload: { month: 11, year: 2026 },
    },
    {
      method: 'POST',
      url: '/escalacoes-louvor/schedule-assignments/notify-whatsapp-web',
      payload: { month: 11, year: 2026 },
    },
  ]

  it.each(writeRoutes)(
    '$method $url retorna 403 para content_admin (Midia nunca tem escrita em Louvor)',
    async ({ method, url, payload }) => {
      const { app, tokenService } = await buildTestApp()
      const token = tokenService.signAccessToken({
        sub: 'user-content-admin',
        role: 'content_admin',
      })

      const response = await app.inject({
        method,
        url,
        headers: { authorization: `Bearer ${token}` },
        ...(payload ? { payload } : {}),
      })

      expect(response.statusCode).toBe(403)
    },
  )

  it.each([
    'louvor_vocal',
    'louvor_back_vocal',
    'louvor_instrumental',
  ] as const)(
    'POST /escalacoes-louvor/schedule-assignments/generate retorna 403 para %s (autovisualizacao so)',
    async (role) => {
      const { app, tokenService } = await buildTestApp()
      const token = tokenService.signAccessToken({ sub: `user-${role}`, role })

      const response = await app.inject({
        method: 'POST',
        url: '/escalacoes-louvor/schedule-assignments/generate',
        headers: { authorization: `Bearer ${token}` },
        payload: { month: 11, year: 2026 },
      })

      expect(response.statusCode).toBe(403)
    },
  )
})

describe('POST /escalacoes-louvor/schedule-assignments/generate -- fluxo basico', () => {
  it('gera a escala do mes, bloqueia 409 sem overwrite, e o CRUD manual funciona', async () => {
    const { app, tokenService, louvorUserDirectoryPort } = await buildTestApp()
    louvorUserDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'Jose' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
    ])
    const token = tokenService.signAccessToken({
      sub: 'gestor-louvor',
      role: 'content_admin_louvor',
    })

    const generate = await app.inject({
      method: 'POST',
      url: '/escalacoes-louvor/schedule-assignments/generate',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        month: 11,
        year: 2026,
        capabilities: [
          {
            userId: '11111111-1111-1111-1111-111111111111',
            functions: ['vocal'],
          },
          {
            userId: '22222222-2222-2222-2222-222222222222',
            functions: ['vocal'],
          },
        ],
      },
    })
    expect(generate.statusCode).toBe(201)
    const generateBody = generate.json() as { assignments: unknown[] }
    expect(generateBody.assignments.length).toBeGreaterThan(0)

    const conflict = await app.inject({
      method: 'POST',
      url: '/escalacoes-louvor/schedule-assignments/generate',
      headers: { authorization: `Bearer ${token}` },
      payload: { month: 11, year: 2026 },
    })
    expect(conflict.statusCode).toBe(409)

    const create = await app.inject({
      method: 'POST',
      url: '/escalacoes-louvor/schedule-assignments',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        serviceDate: '2026-11-01',
        function: 'back_vocal',
        userId: '11111111-1111-1111-1111-111111111111',
      },
    })
    expect(create.statusCode).toBe(201)
    const created = create.json() as { id: string; source: string }
    expect(created.source).toBe('manual')

    const update = await app.inject({
      method: 'PATCH',
      url: `/escalacoes-louvor/schedule-assignments/${created.id}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { userId: '22222222-2222-2222-2222-222222222222' },
    })
    expect(update.statusCode).toBe(200)

    const del = await app.inject({
      method: 'DELETE',
      url: `/escalacoes-louvor/schedule-assignments/${created.id}`,
      headers: { authorization: `Bearer ${token}` },
    })
    expect(del.statusCode).toBe(204)
  })

  it('exclusao de pessoa+data especifica impede a pessoa naquela data, sem afetar as demais', async () => {
    const { app, tokenService, louvorUserDirectoryPort } = await buildTestApp()
    louvorUserDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'Jose' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
    ])
    const token = tokenService.signAccessToken({
      sub: 'gestor-louvor',
      role: 'content_admin_louvor',
    })

    const generate = await app.inject({
      method: 'POST',
      url: '/escalacoes-louvor/schedule-assignments/generate',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        month: 11,
        year: 2026,
        capabilities: [
          {
            userId: '11111111-1111-1111-1111-111111111111',
            functions: ['vocal'],
          },
          {
            userId: '22222222-2222-2222-2222-222222222222',
            functions: ['vocal'],
          },
        ],
        dateExclusions: [
          {
            userId: '22222222-2222-2222-2222-222222222222',
            date: '2026-11-06',
          },
        ],
      },
    })
    expect(generate.statusCode).toBe(201)
    const body = generate.json() as {
      assignments: { serviceDate: string; userId: string }[]
    }
    const rowOnExcludedDate = body.assignments.find((a) =>
      a.serviceDate.startsWith('2026-11-06'),
    )
    expect(rowOnExcludedDate?.userId).toBe(
      '11111111-1111-1111-1111-111111111111',
    )
  })
})

describe('canal alternativo (whatsapp-web-louvor) -- sessao independente da de Midia', () => {
  it('desconectar a sessao de Louvor nao afeta o status da sessao de Midia', async () => {
    const {
      app,
      tokenService,
      whatsAppWebStatusSource,
      whatsAppWebLouvorStatusSource,
    } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'gestor-louvor',
      role: 'content_admin_louvor',
    })

    whatsAppWebStatusSource.setSnapshot({ status: 'connected' })
    whatsAppWebLouvorStatusSource.setSnapshot({ status: 'connected' })

    const disconnect = await app.inject({
      method: 'POST',
      url: '/whatsapp-web-louvor/disconnect',
      headers: { authorization: `Bearer ${token}` },
    })
    expect(disconnect.statusCode).toBe(202)

    const midiaStatus = await app.inject({
      method: 'GET',
      url: '/whatsapp-web/status',
      headers: {
        authorization: `Bearer ${tokenService.signAccessToken({ sub: 'gestor-midia', role: 'content_admin' })}`,
      },
    })
    expect((midiaStatus.json() as { status: string }).status).toBe('connected')
  })

  it('content_admin (Midia) recebe 403 nas rotas de status de Louvor', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'gestor-midia',
      role: 'content_admin',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/whatsapp-web-louvor/status',
      headers: { authorization: `Bearer ${token}` },
    })
    expect(response.statusCode).toBe(403)
  })
})
