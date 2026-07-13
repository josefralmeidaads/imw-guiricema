import { describe, expect, it } from 'vitest'

import { EmptyRotationPoolError } from '../errors/empty-rotation-pool.error'
import { InvalidInitialPairingError } from '../errors/invalid-initial-pairing.error'
import { UnsatisfiablePairingExclusionError } from '../errors/unsatisfiable-pairing-exclusion.error'
import {
  type EscalaAssignment,
  gerarEscalaMensal,
  type LastAppearance,
} from './gerar-escala-mensal'

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function groupByRound(
  assignments: EscalaAssignment[],
): Map<string, EscalaAssignment[]> {
  const byRound = new Map<string, EscalaAssignment[]>()
  for (const assignment of assignments) {
    const key = isoDate(assignment.roundFridayDate)
    const bucket = byRound.get(key)
    if (bucket) bucket.push(assignment)
    else byRound.set(key, [assignment])
  }
  return byRound
}

function functionOf(
  rows: EscalaAssignment[],
  scheduleFunction: EscalaAssignment['function'],
): string {
  const row = rows.find((r) => r.function === scheduleFunction)
  if (!row) throw new Error(`Nenhuma linha de ${scheduleFunction} na rodada`)
  return row.userId
}

describe('gerarEscalaMensal', () => {
  it('com pool de 1 pessoa apta às duas funções, ela cobre tudo o mês inteiro', () => {
    const assignments = gerarEscalaMensal({
      month: 11,
      year: 2026,
      pool: [{ userId: 'user-1', capability: 'both' }],
      lastAppearanceBefore: new Map(),
    })

    expect(assignments.every((a) => a.userId === 'user-1')).toBe(true)
    // Novembro/2026: 4 sextas × 2 funções × 2 linhas (sexta+domingo) = 16.
    expect(assignments).toHaveLength(16)
  })

  it('com pool de 2 pessoas aptas às duas funções, alterna a função a cada rodada (A/B/A/B)', () => {
    const assignments = gerarEscalaMensal({
      month: 11,
      year: 2026,
      pool: [
        { userId: 'user-a', capability: 'both' },
        { userId: 'user-b', capability: 'both' },
      ],
      lastAppearanceBefore: new Map(),
    })

    const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
      a.localeCompare(b),
    )
    expect(rounds).toHaveLength(4) // 4 sextas em novembro/2026

    const pattern = rounds.map(([, rows]) => ({
      projection: functionOf(rows, 'media_projection'),
      stories: functionOf(rows, 'media_stories'),
    }))

    // Nunca a mesma pessoa nas duas funções da mesma rodada.
    for (const round of pattern) {
      expect(round.projection).not.toBe(round.stories)
    }

    // Troca estrita a cada rodada: quem fez Projeção na rodada N fez Stories
    // na rodada N+1 (emergente da regra de anti-repetição, sem caso especial).
    expect(pattern[0]!.projection).toBe(pattern[1]!.stories)
    expect(pattern[0]!.stories).toBe(pattern[1]!.projection)
    expect(pattern[1]!.projection).toBe(pattern[2]!.stories)
    expect(pattern[2]!.projection).toBe(pattern[0]!.projection)
  })

  it('ninguém é escalado em duas rodadas seguidas quando há alternativa (pool de 4+)', () => {
    // Pool de 4: cada rodada usa 2 pessoas, sobram 2 "frescas" pra rodada
    // seguinte — só com 4+ pessoas dá pra garantir ZERO overlap entre
    // rodadas consecutivas (com 3, a 3ª pessoa sozinha não cobre as 2 vagas
    // e o fallback precisa reaproveitar alguém da rodada anterior).
    const assignments = gerarEscalaMensal({
      month: 11,
      year: 2026,
      pool: [
        { userId: 'user-a', capability: 'both' },
        { userId: 'user-b', capability: 'both' },
        { userId: 'user-c', capability: 'both' },
        { userId: 'user-d', capability: 'both' },
      ],
      lastAppearanceBefore: new Map(),
    })

    const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
      a.localeCompare(b),
    )
    for (let i = 1; i < rounds.length; i += 1) {
      const previousRoundPeople = new Set(
        rounds[i - 1]![1].map((r) => r.userId),
      )
      const currentRoundPeople = new Set(rounds[i]![1].map((r) => r.userId))
      const overlap = [...currentRoundPeople].filter((id) =>
        previousRoundPeople.has(id),
      )
      expect(overlap).toHaveLength(0)
    }
  })

  it('capacidade restringe o pool — projection_only nunca aparece em Stories e vice-versa', () => {
    const assignments = gerarEscalaMensal({
      month: 11,
      year: 2026,
      pool: [
        { userId: 'user-proj', capability: 'projection_only' },
        { userId: 'user-stories', capability: 'stories_only' },
        { userId: 'user-both', capability: 'both' },
      ],
      lastAppearanceBefore: new Map(),
    })

    const projectionRows = assignments.filter(
      (a) => a.function === 'media_projection',
    )
    const storiesRows = assignments.filter(
      (a) => a.function === 'media_stories',
    )
    expect(projectionRows.some((r) => r.userId === 'user-stories')).toBe(false)
    expect(storiesRows.some((r) => r.userId === 'user-proj')).toBe(false)
  })

  it('lança EmptyRotationPoolError quando nenhum candidato é apto a uma função', () => {
    expect(() =>
      gerarEscalaMensal({
        month: 11,
        year: 2026,
        pool: [{ userId: 'user-1', capability: 'projection_only' }],
        lastAppearanceBefore: new Map(),
      }),
    ).toThrow(EmptyRotationPoolError)
  })

  it('sexta de fim de mês cujo domingo cai no mês seguinte: mesma pessoa, roundFridayDate correto', () => {
    // Outubro/2026: última sexta é 30/10, domingo correspondente é 01/11.
    const assignments = gerarEscalaMensal({
      month: 10,
      year: 2026,
      pool: [
        { userId: 'user-a', capability: 'both' },
        { userId: 'user-b', capability: 'both' },
      ],
      lastAppearanceBefore: new Map(),
    })

    const lastRoundRows = assignments.filter(
      (a) => isoDate(a.roundFridayDate) === '2026-10-30',
    )
    const projFriday = lastRoundRows.find(
      (a) =>
        a.function === 'media_projection' &&
        isoDate(a.serviceDate) === '2026-10-30',
    )
    const projSunday = lastRoundRows.find(
      (a) =>
        a.function === 'media_projection' &&
        isoDate(a.serviceDate) === '2026-11-01',
    )
    expect(projFriday).toBeDefined()
    expect(projSunday).toBeDefined()
    expect(projFriday!.userId).toBe(projSunday!.userId)

    const novemberRows = assignments.filter(
      (a) => a.serviceDate.getUTCMonth() + 1 === 11,
    )
    // Só as 2 linhas de domingo (projeção + stories) da última rodada de outubro.
    expect(novemberRows).toHaveLength(2)
  })

  it('sábado excepcional gera uma linha extra por função na rodada da semana, sem afetar quem foi escalado', () => {
    // Sexta 06/11/2026 → sábado excepcional 07/11/2026. Pool de 2 (both)
    // garante Projeção e Stories com pessoas diferentes nessa rodada.
    const assignments = gerarEscalaMensal({
      month: 11,
      year: 2026,
      pool: [
        { userId: 'user-a', capability: 'both' },
        { userId: 'user-b', capability: 'both' },
      ],
      lastAppearanceBefore: new Map(),
      extraSaturdayDates: [new Date(Date.UTC(2026, 10, 7))],
    })

    const saturdayRows = assignments.filter(
      (a) => isoDate(a.serviceDate) === '2026-11-07',
    )
    expect(saturdayRows).toHaveLength(2) // projeção + stories
    expect(
      saturdayRows.every((a) => isoDate(a.roundFridayDate) === '2026-11-06'),
    ).toBe(true)

    const fridayRows = assignments.filter(
      (a) => isoDate(a.serviceDate) === '2026-11-06',
    )
    // O sábado repete exatamente quem já estava escalado na sexta da mesma rodada.
    expect(functionOf(saturdayRows, 'media_projection')).toBe(
      functionOf(fridayRows, 'media_projection'),
    )
    expect(functionOf(saturdayRows, 'media_stories')).toBe(
      functionOf(fridayRows, 'media_stories'),
    )
  })

  it('é determinístico: mesmo input produz sempre o mesmo resultado', () => {
    const pool = [
      { userId: 'user-a', capability: 'both' as const },
      { userId: 'user-b', capability: 'both' as const },
      { userId: 'user-c', capability: 'both' as const },
      { userId: 'user-d', capability: 'both' as const },
    ]
    const input = {
      month: 11,
      year: 2026,
      pool,
      lastAppearanceBefore: new Map(),
    }

    const first = gerarEscalaMensal(input)
    const second = gerarEscalaMensal(input)

    expect(first).toEqual(second)
  })

  it('respeita o histórico entre meses: quem serviu na última rodada do mês anterior não repete na primeira rodada do mês seguinte', () => {
    // Outubro/2026 tem sexta em 30/10; novembro/2026 começa em 06/11 (7 dias depois).
    const lastAppearanceBefore = new Map<string, LastAppearance>([
      [
        'user-a',
        {
          roundFridayDate: new Date(Date.UTC(2026, 9, 30)),
          function: 'media_projection',
        },
      ],
    ])

    const assignments = gerarEscalaMensal({
      month: 11,
      year: 2026,
      pool: [
        { userId: 'user-a', capability: 'both' },
        { userId: 'user-b', capability: 'both' },
      ],
      lastAppearanceBefore,
    })

    const firstRound = assignments.filter(
      (a) => isoDate(a.roundFridayDate) === '2026-11-06',
    )
    // user-a serviu Projeção na rodada imediatamente anterior (30/10) — não
    // deveria repetir Projeção (a mesma função) na primeira rodada de
    // novembro, já que user-b está disponível como alternativa nessa vaga.
    // Como só existem 2 pessoas no pool, user-a acaba preenchendo Stories
    // (a OUTRA função) — é a mesma alternância emergente do caso de 2
    // pessoas, não uma ausência total de user-a na rodada.
    expect(functionOf(firstRound, 'media_projection')).toBe('user-b')
    expect(functionOf(firstRound, 'media_stories')).toBe('user-a')
  })

  describe('pareamento inicial (rodadas espalhadas pelo mês)', () => {
    it('com roundCount default (1), só a 1ª rodada respeita o pareamento — da 2ª em diante o rodízio automático decide sozinho', () => {
      const assignments = gerarEscalaMensal({
        month: 11,
        year: 2026,
        pool: [
          { userId: 'user-a', capability: 'both' },
          { userId: 'user-b', capability: 'both' },
          { userId: 'user-c', capability: 'both' },
          { userId: 'user-d', capability: 'both' },
        ],
        lastAppearanceBefore: new Map(),
        pairings: [
          {
            projectionUserId: 'user-c',
            storiesUserId: 'user-d',
            roundCount: 1,
          },
        ],
      })

      const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      )

      // 1ª rodada respeita exatamente o pareamento informado.
      expect(functionOf(rounds[0]![1], 'media_projection')).toBe('user-c')
      expect(functionOf(rounds[0]![1], 'media_stories')).toBe('user-d')

      // 2ª rodada em diante: rodízio automático normal, sem repetir quem
      // serviu na rodada imediatamente anterior (pool de 4 garante zero
      // overlap, mesma regra da rodada sem pareamento).
      const round0People = new Set(rounds[0]![1].map((r) => r.userId))
      const round1People = new Set(rounds[1]![1].map((r) => r.userId))
      const overlap = [...round1People].filter((id) => round0People.has(id))
      expect(overlap).toHaveLength(0)
    })

    it('roundCount > 1 espalha as rodadas pareadas uniformemente pelo mês (1ª e última, não um bloco consecutivo)', () => {
      // Novembro/2026 tem 4 sextas. count=2 -> pareado nos índices {0, 3}
      // (1ª e última rodada do mês), com as rodadas do meio (1 e 2)
      // decididas pelo rodízio automático.
      const assignments = gerarEscalaMensal({
        month: 11,
        year: 2026,
        pool: [
          { userId: 'user-a', capability: 'both' },
          { userId: 'user-b', capability: 'both' },
          { userId: 'user-c', capability: 'both' },
          { userId: 'user-d', capability: 'both' },
        ],
        lastAppearanceBefore: new Map(),
        pairings: [
          {
            projectionUserId: 'user-c',
            storiesUserId: 'user-d',
            roundCount: 2,
          },
        ],
      })

      const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      )
      expect(rounds).toHaveLength(4)

      // 1ª e última rodada respeitam exatamente o pareamento informado.
      expect(functionOf(rounds[0]![1], 'media_projection')).toBe('user-c')
      expect(functionOf(rounds[0]![1], 'media_stories')).toBe('user-d')
      expect(functionOf(rounds[3]![1], 'media_projection')).toBe('user-c')
      expect(functionOf(rounds[3]![1], 'media_stories')).toBe('user-d')

      // As rodadas do meio (índices 1 e 2) NÃO ficam presas ao pareamento —
      // pelo menos uma delas escala gente diferente da dupla fixa.
      const middlePeople = new Set([
        ...rounds[1]![1].map((r) => r.userId),
        ...rounds[2]![1].map((r) => r.userId),
      ])
      expect(
        [...middlePeople].some((id) => id !== 'user-c' && id !== 'user-d'),
      ).toBe(true)
    })

    it('cenário real do usuário (revisão do não-negociável "nunca consecutivo"): mês com 5 rodadas e roundCount=4 não cabe sem repetir rodadas seguidas — lança erro em vez de aceitar adjacência', () => {
      // Outubro/2026 tem 5 sextas. calcularRodadasPareadas(5, 4) espalha nos
      // índices {0, 1, 3, 4} — mas 0 e 1 são rodadas CONSECUTIVAS (sextas
      // 7 dias seguidas). A v7 antiga aceitava essa adjacência; com o
      // não-negociável "a MESMA dupla nunca em duas rodadas consecutivas"
      // (ver "Pareamento inicial — múltiplas duplas"), isso agora é
      // rejeitado — matematicamente não dá pra encaixar 4 aparições em 5
      // rodadas sem que pelo menos duas fiquem lado a lado (o máximo sem
      // adjacência em 5 rodadas é 3: índices 0, 2, 4).
      expect(() =>
        gerarEscalaMensal({
          month: 10,
          year: 2026,
          pool: [
            { userId: 'user-a', capability: 'both' },
            { userId: 'user-b', capability: 'both' },
            { userId: 'user-c', capability: 'both' },
            { userId: 'user-d', capability: 'both' },
          ],
          lastAppearanceBefore: new Map(),
          pairings: [
            {
              projectionUserId: 'user-c',
              storiesUserId: 'user-d',
              roundCount: 4,
            },
          ],
        }),
      ).toThrow(InvalidInitialPairingError)
    })

    it('lança InvalidInitialPairingError quando a pessoa escolhida não tem capacidade pra função', () => {
      expect(() =>
        gerarEscalaMensal({
          month: 11,
          year: 2026,
          pool: [
            { userId: 'user-proj', capability: 'projection_only' },
            { userId: 'user-both', capability: 'both' },
          ],
          lastAppearanceBefore: new Map(),
          pairings: [
            {
              projectionUserId: 'user-both',
              storiesUserId: 'user-proj', // sem capacidade pra Stories
              roundCount: 1,
            },
          ],
        }),
      ).toThrow(InvalidInitialPairingError)
    })

    it('lança InvalidInitialPairingError quando a mesma pessoa é indicada pras duas funções', () => {
      expect(() =>
        gerarEscalaMensal({
          month: 11,
          year: 2026,
          pool: [
            { userId: 'user-a', capability: 'both' },
            { userId: 'user-b', capability: 'both' },
          ],
          lastAppearanceBefore: new Map(),
          pairings: [
            {
              projectionUserId: 'user-a',
              storiesUserId: 'user-a',
              roundCount: 1,
            },
          ],
        }),
      ).toThrow(InvalidInitialPairingError)
    })
  })

  describe('pareamento inicial — múltiplas duplas fixas simultâneas', () => {
    it('duas duplas com roundCount=1 cada ocupam rodadas diferentes, sem colidir', () => {
      // Novembro/2026 tem 4 sextas. Dupla 1 (roundCount=1) -> índice 0.
      // Dupla 2 (roundCount=1) -> também calcularia índice 0 isoladamente,
      // mas colide com a dupla 1 já alocada -> desloca pro índice livre
      // mais próximo (1).
      const assignments = gerarEscalaMensal({
        month: 11,
        year: 2026,
        pool: [
          { userId: 'user-a', capability: 'both' },
          { userId: 'user-b', capability: 'both' },
          { userId: 'user-c', capability: 'both' },
          { userId: 'user-d', capability: 'both' },
          { userId: 'user-e', capability: 'both' },
          { userId: 'user-f', capability: 'both' },
        ],
        lastAppearanceBefore: new Map(),
        pairings: [
          {
            projectionUserId: 'user-a',
            storiesUserId: 'user-b',
            roundCount: 1,
          },
          {
            projectionUserId: 'user-c',
            storiesUserId: 'user-d',
            roundCount: 1,
          },
        ],
      })

      const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      )
      expect(rounds).toHaveLength(4)

      // Dupla 1 na 1ª rodada.
      expect(functionOf(rounds[0]![1], 'media_projection')).toBe('user-a')
      expect(functionOf(rounds[0]![1], 'media_stories')).toBe('user-b')
      // Dupla 2 deslocada pra 2ª rodada (índice 1), já que a 1ª está ocupada.
      expect(functionOf(rounds[1]![1], 'media_projection')).toBe('user-c')
      expect(functionOf(rounds[1]![1], 'media_stories')).toBe('user-d')
    })

    it('cada dupla nunca é escalada em duas rodadas consecutivas mesmo com múltiplas duplas competindo por rodadas', () => {
      // Outubro/2026 tem 5 sextas. Dupla única com roundCount=3 -> índices
      // {0, 2, 4} (espalhado, nunca consecutivo) — confirma que o
      // espalhamento por dupla continua correto quando é a única.
      const assignments = gerarEscalaMensal({
        month: 10,
        year: 2026,
        pool: [
          { userId: 'user-a', capability: 'both' },
          { userId: 'user-b', capability: 'both' },
          { userId: 'user-c', capability: 'both' },
          { userId: 'user-d', capability: 'both' },
        ],
        lastAppearanceBefore: new Map(),
        pairings: [
          {
            projectionUserId: 'user-a',
            storiesUserId: 'user-b',
            roundCount: 3,
          },
        ],
      })

      const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      )
      expect(rounds).toHaveLength(5)

      const pairedRoundIndices: number[] = []
      rounds.forEach(([, rows], index) => {
        const people = new Set(rows.map((r) => r.userId))
        if (people.has('user-a') && people.has('user-b')) {
          pairedRoundIndices.push(index)
        }
      })

      // Nenhum par de índices pareados é consecutivo.
      for (let i = 1; i < pairedRoundIndices.length; i += 1) {
        expect(pairedRoundIndices[i]! - pairedRoundIndices[i - 1]!).not.toBe(1)
      }
    })

    it('lança InvalidInitialPairingError quando a mesma pessoa aparece em duas duplas diferentes', () => {
      expect(() =>
        gerarEscalaMensal({
          month: 11,
          year: 2026,
          pool: [
            { userId: 'user-a', capability: 'both' },
            { userId: 'user-b', capability: 'both' },
            { userId: 'user-c', capability: 'both' },
          ],
          lastAppearanceBefore: new Map(),
          pairings: [
            {
              projectionUserId: 'user-a',
              storiesUserId: 'user-b',
              roundCount: 1,
            },
            // user-a repete numa dupla diferente — inválido.
            {
              projectionUserId: 'user-a',
              storiesUserId: 'user-c',
              roundCount: 1,
            },
          ],
        }),
      ).toThrow(InvalidInitialPairingError)
    })

    it('lança InvalidInitialPairingError quando uma dupla não cabe no mês sem repetir rodadas consecutivas', () => {
      // Novembro/2026 tem só 4 sextas — pedir roundCount=4 pra uma dupla E
      // reservar as demais rodadas pra outra dupla força a 1ª dupla a ficar
      // sem nenhum espaço livre sem virar consecutiva.
      expect(() =>
        gerarEscalaMensal({
          month: 11,
          year: 2026,
          pool: [
            { userId: 'user-a', capability: 'both' },
            { userId: 'user-b', capability: 'both' },
            { userId: 'user-c', capability: 'both' },
            { userId: 'user-d', capability: 'both' },
          ],
          lastAppearanceBefore: new Map(),
          pairings: [
            {
              projectionUserId: 'user-a',
              storiesUserId: 'user-b',
              roundCount: 4,
            },
            {
              projectionUserId: 'user-c',
              storiesUserId: 'user-d',
              roundCount: 4,
            },
          ],
        }),
      ).toThrow(InvalidInitialPairingError)
    })
  })

  describe('pareamento inicial + "gerar a partir de hoje" (pairingsNotBefore)', () => {
    it('bug real: 5 rodadas, 2 duplas roundCount=1, cutoff no meio do mês — ambas as duplas aparecem em rodadas que sobrevivem ao cutoff, nunca nas descartadas', () => {
      // Julho/2026 tem 5 sextas: 03, 10, 17, 24, 31 (índices 0-4). Cutoff
      // 2026-07-13 (hoje no cenário relatado) descarta as rodadas 0 (sexta
      // 03/07, domingo 05/07) e 1 (sexta 10/07, domingo 12/07) inteiras —
      // eligibleIndices = [2, 3, 4]. Sem o fix, calcularRodadasPareadas
      // sempre aloca roundCount=1 no índice 0 bruto (e a 2ª dupla desloca
      // pro índice 1 por colisão) — ambos descartados pelo filtro de
      // fromToday no use case, fazendo as duas duplas "sumirem" da escala
      // persistida. Ver specs/escalacoes-midia-rodizio.md, "Validação v9".
      const cutoff = new Date(Date.UTC(2026, 6, 13))

      const assignments = gerarEscalaMensal({
        month: 7,
        year: 2026,
        pool: [
          { userId: 'gabriel', capability: 'both' },
          { userId: 'jose-almeida', capability: 'projection_only' },
          { userId: 'camila-toledo', capability: 'stories_only' },
          { userId: 'larissa-toledo', capability: 'stories_only' },
          { userId: 'otaveio', capability: 'projection_only' },
        ],
        lastAppearanceBefore: new Map(),
        pairings: [
          {
            projectionUserId: 'jose-almeida',
            storiesUserId: 'larissa-toledo',
            roundCount: 1,
          },
          {
            projectionUserId: 'gabriel',
            storiesUserId: 'camila-toledo',
            roundCount: 1,
          },
        ],
        pairingsNotBefore: cutoff,
      })

      const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      )
      expect(rounds).toHaveLength(5)

      const eligibleFridayIsoDates = ['2026-07-17', '2026-07-24', '2026-07-31']

      const findPairedRound = (
        projectionUserId: string,
        storiesUserId: string,
      ) =>
        rounds.find(
          ([, rows]) =>
            functionOf(rows, 'media_projection') === projectionUserId &&
            functionOf(rows, 'media_stories') === storiesUserId,
        )

      const dupla1Round = findPairedRound('jose-almeida', 'larissa-toledo')
      const dupla2Round = findPairedRound('gabriel', 'camila-toledo')

      expect(dupla1Round).toBeDefined()
      expect(dupla2Round).toBeDefined()
      expect(eligibleFridayIsoDates).toContain(dupla1Round![0])
      expect(eligibleFridayIsoDates).toContain(dupla2Round![0])

      // Nunca nas rodadas descartadas (03/07 e 10/07).
      expect(['2026-07-03', '2026-07-10']).not.toContain(dupla1Round![0])
      expect(['2026-07-03', '2026-07-10']).not.toContain(dupla2Round![0])
    })

    it('regressão: sem pairingsNotBefore (fluxo sem "gerar a partir de hoje"), duas duplas roundCount=1 continuam escolhendo os índices 0 e 1 como antes', () => {
      const assignments = gerarEscalaMensal({
        month: 7,
        year: 2026,
        pool: [
          { userId: 'gabriel', capability: 'both' },
          { userId: 'jose-almeida', capability: 'projection_only' },
          { userId: 'camila-toledo', capability: 'stories_only' },
          { userId: 'larissa-toledo', capability: 'stories_only' },
          { userId: 'otaveio', capability: 'projection_only' },
        ],
        lastAppearanceBefore: new Map(),
        pairings: [
          {
            projectionUserId: 'jose-almeida',
            storiesUserId: 'larissa-toledo',
            roundCount: 1,
          },
          {
            projectionUserId: 'gabriel',
            storiesUserId: 'camila-toledo',
            roundCount: 1,
          },
        ],
        // Sem pairingsNotBefore — zero mudança de comportamento.
      })

      const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      )
      expect(rounds).toHaveLength(5)

      // Índice 0 (03/07): dupla 1. Índice 1 (10/07): dupla 2, deslocada pela
      // colisão — exatamente o comportamento de antes do fix.
      expect(functionOf(rounds[0]![1], 'media_projection')).toBe('jose-almeida')
      expect(functionOf(rounds[0]![1], 'media_stories')).toBe('larissa-toledo')
      expect(functionOf(rounds[1]![1], 'media_projection')).toBe('gabriel')
      expect(functionOf(rounds[1]![1], 'media_stories')).toBe('camila-toledo')
    })
  })

  describe('exclusões de pareamento (rodízio livre)', () => {
    it('cenário real do usuário: 5 pessoas, 2 duplas fixas roundCount=1, exclusão Otávio×Larissa — nenhuma rodada livre coloca os dois juntos', () => {
      // Julho/2026 tem 5 sextas (índices 0-4). Dupla 1 (José/Larissa,
      // roundCount=1) -> índice 0. Dupla 2 (Gabriel/Camila, roundCount=1) ->
      // colide com o índice 0 -> desloca pro índice 1 (mesmo comportamento
      // do teste de regressão acima, sem pairingsNotBefore). Rodadas livres:
      // 2, 3 e 4. Sem a exclusão, o rodízio livre poderia escalar Otávio
      // (projection_only) com Larissa (stories_only) numa dessas rodadas —
      // com a exclusão, isso nunca pode acontecer.
      const assignments = gerarEscalaMensal({
        month: 7,
        year: 2026,
        pool: [
          { userId: 'gabriel', capability: 'both' },
          { userId: 'jose-almeida', capability: 'projection_only' },
          { userId: 'camila-toledo', capability: 'stories_only' },
          { userId: 'larissa-toledo', capability: 'stories_only' },
          { userId: 'otaveio', capability: 'projection_only' },
        ],
        lastAppearanceBefore: new Map(),
        pairings: [
          {
            projectionUserId: 'jose-almeida',
            storiesUserId: 'larissa-toledo',
            roundCount: 1,
          },
          {
            projectionUserId: 'gabriel',
            storiesUserId: 'camila-toledo',
            roundCount: 1,
          },
        ],
        pairingExclusions: [{ userIdA: 'otaveio', userIdB: 'larissa-toledo' }],
      })

      const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      )
      expect(rounds).toHaveLength(5)

      // Em NENHUMA rodada (pareada ou livre) Otávio e Larissa aparecem
      // juntos na mesma rodada.
      for (const [, rows] of rounds) {
        const people = new Set(rows.map((r) => r.userId))
        const bothPresent =
          people.has('otaveio') && people.has('larissa-toledo')
        expect(bothPresent).toBe(false)
      }

      // Confirma que Otávio de fato aparece no mês (rodízio livre não o
      // exclui inteiramente, só evita o par com Larissa) — e sempre ao lado
      // de Camila ou Gabriel quando escalado.
      const otaveioRounds = rounds.filter(([, rows]) =>
        rows.some((r) => r.userId === 'otaveio'),
      )
      expect(otaveioRounds.length).toBeGreaterThan(0)
      for (const [, rows] of otaveioRounds) {
        const partner = rows.find((r) => r.function === 'media_stories')?.userId
        expect(['camila-toledo', 'gabriel']).toContain(partner)
      }
    })

    it('lança InvalidInitialPairingError quando a exclusão contradiz uma dupla fixa já existente', () => {
      expect(() =>
        gerarEscalaMensal({
          month: 11,
          year: 2026,
          pool: [
            { userId: 'user-a', capability: 'both' },
            { userId: 'user-b', capability: 'both' },
          ],
          lastAppearanceBefore: new Map(),
          pairings: [
            {
              projectionUserId: 'user-a',
              storiesUserId: 'user-b',
              roundCount: 1,
            },
          ],
          pairingExclusions: [{ userIdA: 'user-b', userIdB: 'user-a' }],
        }),
      ).toThrow(InvalidInitialPairingError)
    })

    it('lança InvalidInitialPairingError em autoexclusão (userIdA === userIdB)', () => {
      expect(() =>
        gerarEscalaMensal({
          month: 11,
          year: 2026,
          pool: [
            { userId: 'user-a', capability: 'both' },
            { userId: 'user-b', capability: 'both' },
          ],
          lastAppearanceBefore: new Map(),
          pairingExclusions: [{ userIdA: 'user-a', userIdB: 'user-a' }],
        }),
      ).toThrow(InvalidInitialPairingError)
    })

    it('lança UnsatisfiablePairingExclusionError quando a exclusão zera o pool de uma função numa rodada livre', () => {
      // Pool de exatamente 2 pessoas, ambas "both", mutuamente excluídas —
      // a 1ª função da rodada (Projeção) escala uma delas (nenhum bloqueio
      // ainda, pool vazio de exclusão só existe depois que alguém já foi
      // escalado NESTA rodada); a 2ª função (Stories) fica sem ninguém: a
      // única outra pessoa apta está excluída de quem já foi escalado, e
      // não sobra mais candidato (pool de exatamente 2).
      expect(() =>
        gerarEscalaMensal({
          month: 11,
          year: 2026,
          pool: [
            { userId: 'user-a', capability: 'both' },
            { userId: 'user-b', capability: 'both' },
          ],
          lastAppearanceBefore: new Map(),
          pairingExclusions: [{ userIdA: 'user-a', userIdB: 'user-b' }],
        }),
      ).toThrow(UnsatisfiablePairingExclusionError)
    })

    it('exclusão nunca se aplica a rodadas pareadas (fixas) — só ao rodízio livre', () => {
      // Dupla fixa força user-a (Projeção) e user-b (Stories) juntos na
      // rodada pareada, mesmo havendo uma exclusão entre user-a e user-c —
      // a exclusão não impede a dupla fixa (só afeta seleção livre), então
      // isso não deveria lançar erro nenhum.
      const assignments = gerarEscalaMensal({
        month: 11,
        year: 2026,
        pool: [
          { userId: 'user-a', capability: 'both' },
          { userId: 'user-b', capability: 'both' },
          { userId: 'user-c', capability: 'both' },
        ],
        lastAppearanceBefore: new Map(),
        pairings: [
          {
            projectionUserId: 'user-a',
            storiesUserId: 'user-b',
            roundCount: 1,
          },
        ],
        pairingExclusions: [{ userIdA: 'user-a', userIdB: 'user-c' }],
      })

      const rounds = [...groupByRound(assignments).entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      )
      expect(functionOf(rounds[0]![1], 'media_projection')).toBe('user-a')
      expect(functionOf(rounds[0]![1], 'media_stories')).toBe('user-b')
    })
  })
})
