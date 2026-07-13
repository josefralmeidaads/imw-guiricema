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

describe('GET /escalacoes/schedule-assignments — selo "Usuário removido"', () => {
  it('marca userRemoved: true só pra linhas de usuário com exclusão completa (ver specs/exclusao-completa-usuario.md)', async () => {
    const { app, tokenService, userDirectoryPort } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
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

    // José foi excluído por completo depois de já ter sido escalado — o
    // userId da linha (userName é um snapshot histórico e não depende deste
    // flag) só ganha o selo, não afeta as demais pessoas.
    userDirectoryPort.seedRemoved('11111111-1111-1111-1111-111111111111')

    const response = await app.inject({
      method: 'GET',
      url: '/escalacoes/schedule-assignments?month=11&year=2026',
      headers: {
        authorization: `Bearer ${tokenService.signAccessToken({ sub: 'super-admin', role: 'super_admin' })}`,
      },
    })

    expect(response.statusCode).toBe(200)
    const rows = response.json() as {
      userId: string
      userName: string
      userRemoved: boolean
    }[]
    const forJose = rows.filter(
      (r) => r.userId === '11111111-1111-1111-1111-111111111111',
    )
    const forMaria = rows.filter(
      (r) => r.userId === '22222222-2222-2222-2222-222222222222',
    )
    expect(forJose.length).toBeGreaterThan(0)
    expect(forJose.every((r) => r.userRemoved)).toBe(true)
    expect(forMaria.every((r) => !r.userRemoved)).toBe(true)
  })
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
        pairings: [
          {
            projectionUserId: '33333333-3333-3333-3333-333333333333',
            storiesUserId: '44444444-4444-4444-4444-444444444444',
            roundCount: 1,
          },
        ],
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

  it('roundCount > 1 espalha as rodadas pareadas pelo mês (1ª e última, não um bloco consecutivo)', async () => {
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
        pairings: [
          {
            projectionUserId: '33333333-3333-3333-3333-333333333333',
            storiesUserId: '44444444-4444-4444-4444-444444444444',
            roundCount: 2,
          },
        ],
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
        pairings: [
          {
            projectionUserId: '11111111-1111-1111-1111-111111111111',
            storiesUserId: '22222222-2222-2222-2222-222222222222',
            roundCount: 1,
          },
        ],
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
        pairings: [
          {
            projectionUserId: '11111111-1111-1111-1111-111111111111',
            storiesUserId: '11111111-1111-1111-1111-111111111111',
            roundCount: 1,
          },
        ],
      },
    })

    expect(response.statusCode).toBe(400)
  })

  it('múltiplas duplas fixas simultâneas: a 2ª dupla é deslocada quando colide com a rodada já ocupada pela 1ª', async () => {
    const { app, tokenService, userDirectoryPort } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Larissa' },
      { id: '33333333-3333-3333-3333-333333333333', name: 'Gabriel' },
      { id: '44444444-4444-4444-4444-444444444444', name: 'Camila' },
      { id: '55555555-5555-5555-5555-555555555555', name: 'Ana' },
      { id: '66666666-6666-6666-6666-666666666666', name: 'Pedro' },
    ])

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: {
        month: 11,
        year: 2026,
        pairings: [
          {
            projectionUserId: '11111111-1111-1111-1111-111111111111',
            storiesUserId: '22222222-2222-2222-2222-222222222222',
            roundCount: 1,
          },
          {
            projectionUserId: '33333333-3333-3333-3333-333333333333',
            storiesUserId: '44444444-4444-4444-4444-444444444444',
            roundCount: 1,
          },
        ],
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

    const firstRound = assignments.filter(
      (a) => a.roundFridayDate === roundDates[0],
    )
    const secondRound = assignments.filter(
      (a) => a.roundFridayDate === roundDates[1],
    )
    // Dupla 1 (José/Larissa) na 1ª rodada.
    expect(
      firstRound.find((a) => a.function === 'media_projection')?.userId,
    ).toBe('11111111-1111-1111-1111-111111111111')
    expect(firstRound.find((a) => a.function === 'media_stories')?.userId).toBe(
      '22222222-2222-2222-2222-222222222222',
    )
    // Dupla 2 (Gabriel/Camila) deslocada pra 2ª rodada, já que a 1ª estava ocupada.
    expect(
      secondRound.find((a) => a.function === 'media_projection')?.userId,
    ).toBe('33333333-3333-3333-3333-333333333333')
    expect(
      secondRound.find((a) => a.function === 'media_stories')?.userId,
    ).toBe('44444444-4444-4444-4444-444444444444')
  })

  it('retorna 400 quando a mesma pessoa aparece em duas duplas fixas diferentes', async () => {
    const { app, tokenService, userDirectoryPort } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Larissa' },
      { id: '33333333-3333-3333-3333-333333333333', name: 'Gabriel' },
    ])

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: {
        month: 11,
        year: 2026,
        pairings: [
          {
            projectionUserId: '11111111-1111-1111-1111-111111111111',
            storiesUserId: '22222222-2222-2222-2222-222222222222',
            roundCount: 1,
          },
          {
            // José repete numa dupla diferente — inválido.
            projectionUserId: '11111111-1111-1111-1111-111111111111',
            storiesUserId: '33333333-3333-3333-3333-333333333333',
            roundCount: 1,
          },
        ],
      },
    })

    expect(response.statusCode).toBe(400)
  })

  describe('pairingExclusions (exclusão de pareamento no rodízio livre)', () => {
    it('gera o mês com pairingExclusions de ponta a ponta e nunca escala as duas pessoas excluídas juntas na mesma rodada', async () => {
      const { app, tokenService, userDirectoryPort } = await buildTestApp()
      const gabriel = '11111111-1111-1111-1111-111111111111'
      const joseAlmeida = '22222222-2222-2222-2222-222222222222'
      const camilaToledo = '33333333-3333-3333-3333-333333333333'
      const larissaToledo = '44444444-4444-4444-4444-444444444444'
      const otaveio = '55555555-5555-5555-5555-555555555555'

      userDirectoryPort.seed([
        { id: gabriel, name: 'Gabriel' },
        { id: joseAlmeida, name: 'José Almeida' },
        { id: camilaToledo, name: 'Camila Toledo' },
        { id: larissaToledo, name: 'Larissa Toledo' },
        { id: otaveio, name: 'Otáveio' },
      ])

      const response = await app.inject({
        method: 'POST',
        url: '/escalacoes/schedule-assignments/generate',
        headers: { authorization: `Bearer ${editorToken(tokenService)}` },
        payload: {
          month: 7,
          year: 2026,
          capabilities: [
            { userId: gabriel, capability: 'both' },
            { userId: joseAlmeida, capability: 'projection_only' },
            { userId: camilaToledo, capability: 'stories_only' },
            { userId: larissaToledo, capability: 'stories_only' },
            { userId: otaveio, capability: 'projection_only' },
          ],
          pairings: [
            {
              projectionUserId: joseAlmeida,
              storiesUserId: larissaToledo,
              roundCount: 1,
            },
            {
              projectionUserId: gabriel,
              storiesUserId: camilaToledo,
              roundCount: 1,
            },
          ],
          pairingExclusions: [{ userIdA: otaveio, userIdB: larissaToledo }],
        },
      })

      expect(response.statusCode).toBe(201)
      const assignments = response.json() as {
        userId: string
        function: string
        roundFridayDate: string
      }[]

      const byRound = new Map<string, Set<string>>()
      for (const assignment of assignments) {
        const bucket = byRound.get(assignment.roundFridayDate) ?? new Set()
        bucket.add(assignment.userId)
        byRound.set(assignment.roundFridayDate, bucket)
      }

      for (const people of byRound.values()) {
        expect(people.has(otaveio) && people.has(larissaToledo)).toBe(false)
      }
    })

    it('retorna 400 quando a exclusão contradiz uma dupla fixa já existente', async () => {
      const { app, tokenService, userDirectoryPort } = await buildTestApp()
      userDirectoryPort.seed([
        { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
        { id: '22222222-2222-2222-2222-222222222222', name: 'Larissa' },
      ])

      const response = await app.inject({
        method: 'POST',
        url: '/escalacoes/schedule-assignments/generate',
        headers: { authorization: `Bearer ${editorToken(tokenService)}` },
        payload: {
          month: 11,
          year: 2026,
          pairings: [
            {
              projectionUserId: '11111111-1111-1111-1111-111111111111',
              storiesUserId: '22222222-2222-2222-2222-222222222222',
              roundCount: 1,
            },
          ],
          pairingExclusions: [
            {
              userIdA: '22222222-2222-2222-2222-222222222222',
              userIdB: '11111111-1111-1111-1111-111111111111',
            },
          ],
        },
      })

      expect(response.statusCode).toBe(400)
    })

    it('retorna 400 (validação de schema) quando a exclusão repete a mesma pessoa duas vezes', async () => {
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
          pairingExclusions: [
            {
              userIdA: '11111111-1111-1111-1111-111111111111',
              userIdB: '11111111-1111-1111-1111-111111111111',
            },
          ],
        },
      })

      expect(response.statusCode).toBe(400)
    })

    it('retorna 400 quando a exclusão zera o pool de uma função numa rodada livre', async () => {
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
          pairingExclusions: [
            {
              userIdA: '11111111-1111-1111-1111-111111111111',
              userIdB: '22222222-2222-2222-2222-222222222222',
            },
          ],
        },
      })

      expect(response.statusCode).toBe(400)
    })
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

  it('fromToday:true persiste só as linhas com serviceDate >= hoje, sem afetar a detecção de conflito (existsAnyForMonth/overwrite continuam no mês inteiro)', async () => {
    const { app, tokenService, userDirectoryPort } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
    ])

    // Mês/ano de um ano inteiro no passado (independente de quando o teste
    // rodar) — toda `serviceDate` fica < hoje, então `fromToday: true` deve
    // zerar o que é persistido, mesmo o rodízio tendo calculado o mês
    // inteiro internamente.
    const pastYear = new Date().getUTCFullYear() - 1
    const pastMonth = 6

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: { month: pastMonth, year: pastYear, fromToday: true },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json()).toHaveLength(0)

    // A checagem de conflito olhou pro mês inteiro (não pro que foi
    // persistido) — como nada foi persistido, gerar de novo sem overwrite
    // não deveria bloquear.
    const again = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editorToken(tokenService)}` },
      payload: { month: pastMonth, year: pastYear },
    })
    expect(again.statusCode).toBe(201)
    expect((again.json() as unknown[]).length).toBeGreaterThan(0)
  })
})

describe('DELETE /escalacoes/schedule-assignments/:id — cascade de rodada', () => {
  it('excluir a linha de sexta apaga também a linha irmã de domingo da mesma rodada/pessoa/função', async () => {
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
    const editor = tokenService.signAccessToken({
      sub: 'user-super-admin',
      role: 'super_admin',
    })

    const generate = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editor}` },
      payload: { month: 11, year: 2026 },
    })
    expect(generate.statusCode).toBe(201)
    const assignments = generate.json() as {
      id: string
      function: string
      userId: string
      roundFridayDate: string
      serviceDate: string
    }[]

    const firstRoundDate = assignments.map((a) => a.roundFridayDate).sort()[0]
    const fridayLine = assignments.find(
      (a) =>
        a.roundFridayDate === firstRoundDate &&
        a.function === 'media_projection' &&
        a.serviceDate === firstRoundDate,
    )!

    const del = await app.inject({
      method: 'DELETE',
      url: `/escalacoes/schedule-assignments/${fridayLine.id}`,
      headers: { authorization: `Bearer ${editor}` },
    })
    expect(del.statusCode).toBe(204)

    const remaining = await scheduleAssignmentRepository.listByMonth(11, 2026)
    // Nenhuma linha remanescente da MESMA rodada/pessoa/função (sexta E
    // domingo foram removidas juntas) — outras rodadas do mês em que essa
    // pessoa reaparece em Projeção continuam intactas, só a rodada excluída
    // some por completo.
    const sameRoundSamePerson = remaining.filter(
      (a) =>
        a.roundFridayDate.toISOString().slice(0, 10) ===
          fridayLine.roundFridayDate.slice(0, 10) &&
        a.userId === fridayLine.userId &&
        a.function === 'media_projection',
    )
    expect(sameRoundSamePerson).toHaveLength(0)
  })

  it('reproduz e corrige o bug real: excluir a linha visível de um mês some com a linha órfã de virada de mês, deixando de bloquear generate com 409', async () => {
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
    const editor = tokenService.signAccessToken({
      sub: 'user-super-admin',
      role: 'super_admin',
    })

    // Outubro/2026: última sexta 30/10, domingo 01/11 (vaza pro mês
    // seguinte) — mesmo cenário da "Pegadinha real" documentada.
    const generate = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editor}` },
      payload: { month: 10, year: 2026 },
    })
    expect(generate.statusCode).toBe(201)
    const assignments = generate.json() as {
      id: string
      function: string
      roundFridayDate: string
      serviceDate: string
    }[]

    // Exclui todas as linhas VISÍVEIS em outubro (serviceDate em outubro) —
    // nunca a linha de domingo que só aparece na listagem de novembro.
    const octoberVisibleIds = assignments
      .filter((a) => a.serviceDate.startsWith('2026-10'))
      .map((a) => a.id)
    for (const id of octoberVisibleIds) {
      const del = await app.inject({
        method: 'DELETE',
        url: `/escalacoes/schedule-assignments/${id}`,
        headers: { authorization: `Bearer ${editor}` },
      })
      expect(del.statusCode).toBe(204)
    }

    // Outubro está vazio na listagem...
    const octoberRows = await scheduleAssignmentRepository.listByMonth(10, 2026)
    expect(octoberRows).toHaveLength(0)

    // ...e diferente do bug original, gerar outubro de novo NÃO bloqueia
    // mais com 409 — o cascade já removeu a linha órfã de domingo (01/11)
    // junto com a sexta visível.
    const regenerate = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editor}` },
      payload: { month: 10, year: 2026 },
    })
    expect(regenerate.statusCode).toBe(201)
  })

  it('exclusão em lote de sexta+domingo da MESMA rodada — bug real: a segunda chamada não retorna mais 404 (idempotente)', async () => {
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
    const editor = tokenService.signAccessToken({
      sub: 'user-super-admin',
      role: 'super_admin',
    })

    const generate = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editor}` },
      payload: { month: 11, year: 2026 },
    })
    expect(generate.statusCode).toBe(201)
    const assignments = generate.json() as {
      id: string
      function: string
      userId: string
      roundFridayDate: string
      serviceDate: string
    }[]

    const firstRoundDate = assignments.map((a) => a.roundFridayDate).sort()[0]
    // As duas linhas (sexta e domingo) da mesma rodada/pessoa/função — ids
    // diferentes na tabela, exatamente como o front seleciona ao marcar
    // ambas as linhas de uma rodada pra "Excluir selecionadas".
    const sameRoundIds = assignments
      .filter(
        (a) =>
          a.roundFridayDate === firstRoundDate &&
          a.function === 'media_projection',
      )
      .map((a) => a.id)
    expect(sameRoundIds.length).toBeGreaterThanOrEqual(2)

    // deleteManyAssignments (front) dispara um DELETE por id em paralelo via
    // Promise.all — a chamada que processa primeiro já cascateia
    // (softDeleteRound) e apaga a linha irmã antes da segunda chamada
    // chegar no repositório. Nenhuma das duas deve retornar erro.
    const responses = await Promise.all(
      sameRoundIds.map((id) =>
        app.inject({
          method: 'DELETE',
          url: `/escalacoes/schedule-assignments/${id}`,
          headers: { authorization: `Bearer ${editor}` },
        }),
      ),
    )
    for (const response of responses) {
      expect(response.statusCode).toBe(204)
    }

    const remaining = await scheduleAssignmentRepository.listByMonth(11, 2026)
    const sameRoundRemaining = remaining.filter(
      (a) =>
        a.roundFridayDate.toISOString().slice(0, 10) === firstRoundDate &&
        a.function === 'media_projection',
    )
    expect(sameRoundRemaining).toHaveLength(0)
  })

  it('bug real (2026-07-13, investigação de 409 com tabela vazia): múltiplas duplas + exclusão de pareamento + fromToday — 409 só enquanto houver linha real; excluir tudo em lote libera novo generate sem overwrite', async () => {
    const {
      app,
      tokenService,
      userDirectoryPort,
      scheduleAssignmentRepository,
    } = await buildTestApp()
    const both = '11111111-1111-1111-1111-111111111111'
    const projA = '22222222-2222-2222-2222-222222222222'
    const storiesA = '33333333-3333-3333-3333-333333333333'
    const storiesB = '44444444-4444-4444-4444-444444444444'
    const projB = '55555555-5555-5555-5555-555555555555'
    userDirectoryPort.seed([
      { id: both, name: 'Both' },
      { id: projA, name: 'ProjA' },
      { id: storiesA, name: 'StoriesA' },
      { id: storiesB, name: 'StoriesB' },
      { id: projB, name: 'ProjB' },
    ])
    const editor = tokenService.signAccessToken({
      sub: 'user-super-admin',
      role: 'super_admin',
    })
    const payload = {
      month: 9,
      year: 2026,
      capabilities: [
        { userId: both, capability: 'both' },
        { userId: projA, capability: 'projection_only' },
        { userId: storiesA, capability: 'stories_only' },
        { userId: storiesB, capability: 'stories_only' },
        { userId: projB, capability: 'projection_only' },
      ],
      extraSaturdayDates: [],
      overwrite: false,
      pairings: [
        {
          projectionUserId: both,
          storiesUserId: storiesA,
          roundCount: 1,
        },
        {
          projectionUserId: projA,
          storiesUserId: storiesB,
          roundCount: 1,
        },
      ],
      pairingExclusions: [{ userIdA: projB, userIdB: storiesB }],
      fromToday: true,
    }

    // Primeira geração: mês está vazio, deve funcionar (201) e
    // persistir linha(s) reais (fromToday true, mas mês inteiro é futuro
    // em relação a "hoje" no ambiente de teste).
    const first = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editor}` },
      payload,
    })
    expect(first.statusCode).toBe(201)
    const createdRows = first.json() as { id: string }[]
    expect(createdRows.length).toBeGreaterThan(0)

    // Repetir o MESMO payload (overwrite: false) com linhas reais já
    // persistidas — 409 é o comportamento correto (nunca "table vazia,
    // mas 409 por engano" — existsAnyForMonth/listByMonth concordam aqui).
    const conflict = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editor}` },
      payload,
    })
    expect(conflict.statusCode).toBe(409)
    const stillListed = await scheduleAssignmentRepository.listByMonth(9, 2026)
    expect(stillListed.length).toBeGreaterThan(0)

    // "Excluir em lote" (N DELETE em paralelo, um por id, exatamente como o
    // front faz) — deve esvaziar o mês por completo, cascateando cada
    // rodada (sexta+domingo) via softDeleteRound.
    await Promise.all(
      createdRows.map((row) =>
        app.inject({
          method: 'DELETE',
          url: `/escalacoes/schedule-assignments/${row.id}`,
          headers: { authorization: `Bearer ${editor}` },
        }),
      ),
    )
    const afterDelete = await scheduleAssignmentRepository.listByMonth(9, 2026)
    expect(afterDelete).toHaveLength(0)

    // Com o mês genuinamente vazio, gerar de novo (mesmo payload,
    // overwrite: false) deve funcionar — nunca mais 409 com dado órfão.
    const regenerate = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/generate',
      headers: { authorization: `Bearer ${editor}` },
      payload,
    })
    expect(regenerate.statusCode).toBe(201)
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

describe('POST /escalacoes/schedule-assignments/notify-whatsapp — 3 modos de envio', () => {
  it('mode: full-to-number renderiza o PDF consolidado uma vez e manda pro número informado', async () => {
    const { app, tokenService, userDirectoryPort, whatsAppSender } =
      await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
      { id: '22222222-2222-2222-2222-222222222222', name: 'Maria' },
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
      payload: {
        month: 11,
        year: 2026,
        mode: 'full-to-number',
        phone: '+5532999999999',
      },
    })

    expect(response.statusCode).toBe(200)
    const results = response.json() as { userId: string; status: string }[]
    expect(results).toHaveLength(1)
    expect(results[0]?.status).toBe('sent')
    expect(whatsAppSender.sent).toHaveLength(1)
    expect(whatsAppSender.sent[0]!.to).toBe('+5532999999999')
  })

  it('mode: full-to-number sem phone é rejeitado com 400', async () => {
    const { app, tokenService } = await buildTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/notify-whatsapp',
      headers: {
        authorization: `Bearer ${tokenService.signAccessToken({ sub: 'super-admin', role: 'super_admin' })}`,
      },
      payload: { month: 11, year: 2026, mode: 'full-to-number' },
    })

    expect(response.statusCode).toBe(400)
  })

  it('mode: full-to-group é rejeitado — grupo é EXCLUSIVO do canal alternativo, nunca do Twilio', async () => {
    const { app, tokenService } = await buildTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/notify-whatsapp',
      headers: {
        authorization: `Bearer ${tokenService.signAccessToken({ sub: 'super-admin', role: 'super_admin' })}`,
      },
      payload: {
        month: 11,
        year: 2026,
        mode: 'full-to-group',
        groupId: '123456789@g.us',
      },
    })

    expect(response.statusCode).toBe(400)
  })

  it('mode: full-to-all manda o mesmo PDF consolidado pra cada pessoa com escala no mês', async () => {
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
        phone: '+5532998509808',
        gender: 'feminino',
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
      payload: { month: 11, year: 2026, mode: 'full-to-all' },
    })

    expect(response.statusCode).toBe(200)
    const results = response.json() as { userId: string; status: string }[]
    expect(results).toHaveLength(2)
    expect(results.every((r) => r.status === 'sent')).toBe(true)
    expect(whatsAppSender.sent).toHaveLength(2)
    expect(whatsAppSender.sent[0]!.mediaUrl).toBe(
      whatsAppSender.sent[1]!.mediaUrl,
    )
  })
})

describe('POST /escalacoes/schedule-assignments/notify-whatsapp-web', () => {
  /** Espera o envio em background (disparado sem `await` pelo controller,
   *  ver notify-whatsapp-web) terminar — os fakes resolvem sincronamente,
   *  então algumas voltas do microtask queue já bastam (mesmo padrão de
   *  "esperar uma Promise pendente resolver sem expor um setTimeout mágico
   *  no teste"). */
  async function waitForSendCompletion(
    broadcaster: Awaited<
      ReturnType<typeof buildTestApp>
    >['whatsAppWebStatusBroadcaster'],
    sendId: string,
  ): Promise<void> {
    for (let i = 0; i < 50; i++) {
      if (broadcaster.getSendProgressSnapshot().status === 'done') return
      await new Promise((resolve) => setImmediate(resolve))
    }
    throw new Error(
      `Envio ${sendId} não concluiu a tempo — snapshot: ${JSON.stringify(broadcaster.getSendProgressSnapshot())}`,
    )
  }

  it('usa o canal alternativo (whatsapp-web.js) — responde 202 com sendId e conclui em background com o mesmo resultado por pessoa, isolado do Twilio', async () => {
    const {
      app,
      tokenService,
      userDirectoryPort,
      whatsAppSender,
      whatsAppWebSender,
      whatsAppWebStatusBroadcaster,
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

    // Responde imediatamente com o sendId — o envio de fato roda em
    // background (nunca síncrono, diferente do canal Twilio).
    expect(response.statusCode).toBe(202)
    const { sendId } = response.json() as { sendId: string }
    expect(sendId).toBeTruthy()

    await waitForSendCompletion(whatsAppWebStatusBroadcaster, sendId)

    const results = whatsAppWebStatusBroadcaster.getSendProgressSnapshot()
      .results as { userId: string; status: string; reason?: string }[]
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

  it('mode: full-to-all reaproveita o MESMO fluxo assíncrono (202 + progresso via WS) do modo individual', async () => {
    const {
      app,
      tokenService,
      userDirectoryPort,
      whatsAppWebSender,
      whatsAppWebStatusBroadcaster,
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
        phone: '+5532998509808',
        gender: 'feminino',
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
      payload: { month: 11, year: 2026, mode: 'full-to-all' },
    })

    expect(response.statusCode).toBe(202)
    const { sendId } = response.json() as { sendId: string }

    await waitForSendCompletion(whatsAppWebStatusBroadcaster, sendId)

    const results = whatsAppWebStatusBroadcaster.getSendProgressSnapshot()
      .results as { userId: string; status: string }[]
    expect(results).toHaveLength(2)
    expect(results.every((r) => r.status === 'sent')).toBe(true)
    expect(whatsAppWebSender.sent).toHaveLength(2)
  })

  it('mode: full-to-group manda o PDF/planilha consolidado pro grupo informado — EXCLUSIVO do canal alternativo', async () => {
    const {
      app,
      tokenService,
      userDirectoryPort,
      whatsAppWebGroupSender,
      whatsAppWebStatusBroadcaster,
    } = await buildTestApp()
    userDirectoryPort.seed([
      { id: '11111111-1111-1111-1111-111111111111', name: 'José' },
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
      payload: {
        month: 11,
        year: 2026,
        mode: 'full-to-group',
        groupId: '123456789@g.us',
      },
    })

    expect(response.statusCode).toBe(202)
    const { sendId } = response.json() as { sendId: string }

    await waitForSendCompletion(whatsAppWebStatusBroadcaster, sendId)

    const results = whatsAppWebStatusBroadcaster.getSendProgressSnapshot()
      .results as { userId: string; status: string }[]
    expect(results).toEqual([
      { userId: '123456789@g.us', userName: '123456789@g.us', status: 'sent' },
    ])
    expect(whatsAppWebGroupSender.sentMessages).toHaveLength(1)
    expect(whatsAppWebGroupSender.sentMessages[0]!.groupId).toBe(
      '123456789@g.us',
    )
  })

  it('mode: full-to-group sem groupId é rejeitado com 400', async () => {
    const { app, tokenService } = await buildTestApp()

    const response = await app.inject({
      method: 'POST',
      url: '/escalacoes/schedule-assignments/notify-whatsapp-web',
      headers: {
        authorization: `Bearer ${tokenService.signAccessToken({ sub: 'super-admin', role: 'super_admin' })}`,
      },
      payload: { month: 11, year: 2026, mode: 'full-to-group' },
    })

    expect(response.statusCode).toBe(400)
  })
})
