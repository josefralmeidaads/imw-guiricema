import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'

/**
 * Testes de integração de RBAC das rotas de Escalações (ver
 * specs/escalacoes-midia-rodizio.md e a skill rbac-guard-checklist). Usa
 * app.inject() com repositórios fake em memória — nenhuma dependência de
 * Postgres real.
 */
describe('GET /escalacoes/schedule-assignments — RBAC', () => {
  it('retorna 401 quando a requisição não tem header Authorization', async () => {
    const { app } = await buildTestApp()

    const response = await app.inject({
      method: 'GET',
      url: '/escalacoes/schedule-assignments?month=11&year=2026',
    })

    expect(response.statusCode).toBe(401)
  })

  it('retorna 403 quando o token é de um financial_manager', async () => {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })

    const response = await app.inject({
      method: 'GET',
      url: '/escalacoes/schedule-assignments?month=11&year=2026',
      headers: { authorization: `Bearer ${token}` },
    })

    expect(response.statusCode).toBe(403)
  })

  it.each(['content_admin', 'super_admin', 'user_music'] as const)(
    'retorna 200 quando o token é de um %s',
    async (role) => {
      const { app, tokenService } = await buildTestApp()
      const token = tokenService.signAccessToken({ sub: `user-${role}`, role })

      const response = await app.inject({
        method: 'GET',
        url: '/escalacoes/schedule-assignments?month=11&year=2026',
        headers: { authorization: `Bearer ${token}` },
      })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toEqual([])
    },
  )
})

describe('user_music bloqueado em qualquer rota de escrita de /escalacoes/*', () => {
  const writeRoutes: {
    method: 'POST' | 'PATCH' | 'DELETE'
    url: string
    payload?: Record<string, unknown>
  }[] = [
    {
      method: 'POST',
      url: '/escalacoes/schedule-assignments',
      payload: {
        serviceDate: '2026-11-06',
        function: 'media_projection',
        userId: '11111111-1111-1111-1111-111111111111',
      },
    },
    {
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      payload: { month: 11, year: 2026 },
    },
    {
      method: 'POST',
      url: '/escalacoes/schedule-assignments/import',
    },
    {
      method: 'POST',
      url: '/escalacoes/schedule-assignments/notify-whatsapp',
      payload: { month: 11, year: 2026 },
    },
    {
      method: 'POST',
      url: '/escalacoes/schedule-assignments/notify-whatsapp-web',
      payload: { month: 11, year: 2026 },
    },
  ]

  it.each(writeRoutes)(
    'retorna 403 em $method $url para um token de user_music',
    async ({ method, url, payload }) => {
      const { app, tokenService } = await buildTestApp()
      const token = tokenService.signAccessToken({
        sub: 'user-music',
        role: 'user_music',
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
})

describe('POST /escalacoes/schedule-assignments/generate', () => {
  const editorToken = (
    tokenService: Awaited<ReturnType<typeof buildTestApp>>['tokenService'],
  ) =>
    tokenService.signAccessToken({
      sub: 'user-super-admin',
      role: 'super_admin',
    })

  it('retorna 400 quando não há nenhum user_music ativo (pool vazio)', async () => {
    const { app, tokenService } = await buildTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: { month: 11, year: 2026 },
    })

    expect(response.statusCode).toBe(400)
  })

  it('gera a escala do mês e bloqueia com 409 se gerar de novo', async () => {
    const { app, tokenService, userDirectoryPort } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
    ])

    const first = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: { month: 11, year: 2026 },
    })
    expect(first.statusCode).toBe(201)
    // Novembro/2026 tem 4 sextas → 4 rodadas → 8 linhas por função → 16 no total.
    expect(first.json()).toHaveLength(16)

    const second = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: { month: 11, year: 2026 },
    })
    expect(second.statusCode).toBe(409)
  })

  it('overwrite:true limpa a escala existente (inclusive linha órfã de virada de mês) e gera de novo', async () => {
    const {
      app,
      tokenService,
      userDirectoryPort,
      scheduleAssignmentRepository,
    } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
    ])

    // Outubro/2026: última sexta 30/10, domingo 01/11 — a linha de domingo
    // "vaza" pro mês seguinte (roundFridayDate ainda é outubro).
    const first = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: { month: 10, year: 2026 },
    })
    expect(first.statusCode).toBe(201)

    // Sem overwrite, gerar de novo ainda bloqueia (mesmo caso do bug real).
    const blocked = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: { month: 10, year: 2026 },
    })
    expect(blocked.statusCode).toBe(409)

    const overwritten = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: { month: 10, year: 2026, overwrite: true },
    })
    expect(overwritten.statusCode).toBe(201)
    // outubro/2026 tem 5 sextas × 2 funções × 2 linhas = 20; sem isso dar
    // 409 de conflito na linha de domingo 01/11 (a mesma virada de mês do
    // bug real), a limpeza por roundFridayDate funcionou.
    expect(overwritten.json()).toHaveLength(20)

    // Só a linha órfã original (da 1ª geração) foi limpa — sobra exatamente
    // 1 linha de domingo 01/11 por função (a nova), não 2.
    const novemberRows = await scheduleAssignmentRepository.listByMonth(
      11,
      2026,
    )
    expect(novemberRows).toHaveLength(2)
  })

  it('respeita o pareamento inicial da 1ª rodada e continua o rodízio automático nas seguintes', async () => {
    const { app, tokenService, userDirectoryPort } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
      { id: '33333333-3333-3333-3333-333333333333', name: 'Ana' },
      { id: '44444444-4444-4444-4444-444444444444', name: 'Pedro' },
    ])

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: {
        month: 11,
        year: 2026,
        initialPairing: {
          media_projection: '33333333-3333-3333-3333-333333333333',
          media_stories: '44444444-4444-4444-4444-444444444444',
        },
      },
    })

    expect(response.statusCode).toBe(201)
    const assignments = response.json() as {
      userId: string
      function: string
      roundFridayDate: string
    }[]
    const firstRoundDate = assignments.map((a) => a.roundFridayDate).sort()[0]
    const firstRound = assignments.filter(
      (a) => a.roundFridayDate === firstRoundDate,
    )
    expect(
      firstRound.find((a) => a.function === 'media_projection')?.userId,
    ).toBe('33333333-3333-3333-3333-333333333333')
    expect(firstRound.find((a) => a.function === 'media_stories')?.userId).toBe(
      '44444444-4444-4444-4444-444444444444',
    )
  })

  it('initialPairingRoundCount > 1 espalha as rodadas pareadas pelo mês (1ª e última, não um bloco consecutivo)', async () => {
    const { app, tokenService, userDirectoryPort } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
      { id: '33333333-3333-3333-3333-333333333333', name: 'Ana' },
      { id: '44444444-4444-4444-4444-444444444444', name: 'Pedro' },
    ])

    // Novembro/2026 tem 4 sextas. count=2 -> pareado nos índices {0, 3}
    // (1ª e última rodada), com as 2 rodadas do meio decididas pelo
    // rodízio automático — nunca um bloco consecutivo a partir da 1ª.
    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: {
        month: 11,
        year: 2026,
        initialPairing: {
          media_projection: '33333333-3333-3333-3333-333333333333',
          media_stories: '44444444-4444-4444-4444-444444444444',
        },
        initialPairingRoundCount: 2,
      },
    })

    expect(response.statusCode).toBe(201)
    const assignments = response.json() as {
      userId: string
      function: string
      roundFridayDate: string
    }[]
    const roundDates = [
      ...new Set(assignments.map((a) => a.roundFridayDate)),
    ].sort()
    expect(roundDates).toHaveLength(4)

    const firstRound = assignments.filter(
      (a) => a.roundFridayDate === roundDates[0],
    )
    const lastRound = assignments.filter(
      (a) => a.roundFridayDate === roundDates[3],
    )
    for (const round of [firstRound, lastRound]) {
      expect(round.find((a) => a.function === 'media_projection')?.userId).toBe(
        '33333333-3333-3333-3333-333333333333',
      )
      expect(round.find((a) => a.function === 'media_stories')?.userId).toBe(
        '44444444-4444-4444-4444-444444444444',
      )
    }

    // As rodadas do meio (índices 1 e 2) não ficam presas ao pareamento —
    // pelo menos uma delas escala gente diferente da dupla fixa.
    const middleRounds = assignments.filter(
      (a) =>
        a.roundFridayDate === roundDates[1] ||
        a.roundFridayDate === roundDates[2],
    )
    expect(
      middleRounds.some(
        (a) =>
          a.userId !== '33333333-3333-3333-3333-333333333333' &&
          a.userId !== '44444444-4444-4444-4444-444444444444',
      ),
    ).toBe(true)
  })

  it('retorna 400 quando o pareamento inicial usa uma pessoa sem capacidade pra função', async () => {
    const { app, tokenService, userDirectoryPort } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
    ])

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: {
        month: 11,
        year: 2026,
        capabilities: [
          {
            userId: '11111111-1111-1111-1111-111111111111',
            capability: 'stories_only',
          },
        ],
        initialPairing: {
          media_projection: '11111111-1111-1111-1111-111111111111',
          media_stories: '22222222-2222-2222-2222-222222222222',
        },
      },
    })

    expect(response.statusCode).toBe(400)
  })

  it('retorna 400 (validação de schema) quando o pareamento inicial repete a mesma pessoa nas duas funções', async () => {
    const { app, tokenService, userDirectoryPort } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
    ])

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: {
        month: 11,
        year: 2026,
        initialPairing: {
          media_projection: '11111111-1111-1111-1111-111111111111',
          media_stories: '11111111-1111-1111-1111-111111111111',
        },
      },
    })

    expect(response.statusCode).toBe(400)
  })

  it('respeita a capacidade informada — projection_only nunca aparece em Stories', async () => {
    const { app, tokenService, userDirectoryPort } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
    ])

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: {
        month: 11,
        year: 2026,
        capabilities: [
          {
            userId: '11111111-1111-1111-1111-111111111111',
            capability: 'projection_only',
          },
          {
            userId: '22222222-2222-2222-2222-222222222222',
            capability: 'stories_only',
          },
        ],
      },
    })

    expect(response.statusCode).toBe(201)
    const assignments = response.json() as {
      userId: string
      function: string
    }[]
    const storiesRows = assignments.filter(
      (a) => a.function === 'media_stories',
    )
    const projectionRows = assignments.filter(
      (a) => a.function === 'media_projection',
    )
    expect(
      storiesRows.every(
        (a) => a.userId === '22222222-2222-2222-2222-222222222222',
      ),
    ).toBe(true)
    expect(
      projectionRows.every(
        (a) => a.userId === '11111111-1111-1111-1111-111111111111',
      ),
    ).toBe(true)
  })
})

describe('POST /escalacoes/schedule-assignments/notify-whatsapp', () => {
  it('retorna 200 com o resultado por pessoa — enviado pra quem tem telefone/gênero, pulado pra quem não tem', async () => {
    const { app, tokenService, userDirectoryPort, whatsAppSender } =
      await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
    ])
    userDirectoryPort.seedContacts([
      {
        id: '11111111-1111-1111-1111-111111111111',
        name: 'José',
        phone: '+5532998509807',
        gender: 'masculino',
      },
      {
        id: '22222222-2222-2222-2222-222222222222',
        name: 'Maria',
        phone: null,
        gender: null,
      },
    ])

    const generate = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: {
        authorization: `Bearer ${tokenService.signAccessToken({ sub: 'super-admin', role: 'super_admin' })}`,
      },
      payload: { month: 11, year: 2026 },
    })
    expect(generate.statusCode).toBe(201)

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/notify-whatsapp',
      headers: {
        authorization: `Bearer ${tokenService.signAccessToken({ sub: 'super-admin', role: 'super_admin' })}`,
      },
      payload: { month: 11, year: 2026 },
    })

    expect(response.statusCode).toBe(200)
    const results = response.json() as {
      userId: string
      status: string
      reason?: string
    }[]
    expect(results).toHaveLength(2)
    const forJose = results.find(
      (r) => r.userId === '11111111-1111-1111-1111-111111111111',
    )
    const forMaria = results.find(
      (r) => r.userId === '22222222-2222-2222-2222-222222222222',
    )
    expect(forJose?.status).toBe('sent')
    expect(forMaria?.status).toBe('skipped')
    expect(whatsAppSender.sent).toHaveLength(1)
  })
})

describe('POST /escalacoes/schedule-assignments/notify-whatsapp-web', () => {
  it('usa o canal alternativo (whatsapp-web.js) — mesmo resultado por pessoa, isolado do Twilio', async () => {
    const {
      app,
      tokenService,
      userDirectoryPort,
      whatsAppSender,
      whatsAppWebSender,
    } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
    ])
    userDirectoryPort.seedContacts([
      {
        id: '11111111-1111-1111-1111-111111111111',
        name: 'José',
        phone: '+5532998509807',
        gender: 'masculino',
      },
      {
        id: '22222222-2222-2222-2222-222222222222',
        name: 'Maria',
        phone: null,
        gender: null,
      },
    ])

    const generate = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: {
        authorization: `Bearer ${tokenService.signAccessToken({ sub: 'super-admin', role: 'super_admin' })}`,
      },
      payload: { month: 11, year: 2026 },
    })
    expect(generate.statusCode).toBe(201)

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/notify-whatsapp-web',
      headers: {
        authorization: `Bearer ${tokenService.signAccessToken({ sub: 'super-admin', role: 'super_admin' })}`,
      },
      payload: { month: 11, year: 2026 },
    })

    expect(response.statusCode).toBe(200)
    const results = response.json() as {
      userId: string
      status: string
      reason?: string
    }[]
    expect(results).toHaveLength(2)
    const forJose = results.find(
      (r) => r.userId === '11111111-1111-1111-1111-111111111111',
    )
    const forMaria = results.find(
      (r) => r.userId === '22222222-2222-2222-2222-222222222222',
    )
    expect(forJose?.status).toBe('sent')
    expect(forMaria?.status).toBe('skipped')
    // Foi pelo canal alternativo — nunca passa pelo sender do Twilio.
    expect(whatsAppWebSender.sent).toHaveLength(1)
    expect(whatsAppSender.sent).toHaveLength(0)
  })
})
