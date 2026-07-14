import { describe, expect, it } from 'vitest'

import {
  FakeAnalyticsSummaryRepository,
  FakeUniqueVisitorCounterAdapter,
  FakeVisitCounterAdapter,
} from '../../../../test-utils/fakes/analytics.fakes'
import { GetAnalyticsSummaryUseCase } from './get-analytics-summary.use-case'

/**
 * Teste unitário isolado (sem infra Redis/Postgres real, só os fakes em
 * memória) confirmando a semântica REPLACE-vs-INCREMENT descrita em
 * UniqueVisitorCounterPort e specs/analytics-engagement-tracking.md:
 * `visitCount`/`totalTimeSeconds` são deltas puros (somam a cada
 * drenagem), `uniqueVisitorCount` é sempre substituído pelo valor mais
 * recente de cardinalidade (nunca somado ao valor anterior).
 */
describe('GetAnalyticsSummaryUseCase — semântica replace (únicos) vs. increment (visitas)', () => {
  function buildUseCase() {
    const summaries = new FakeAnalyticsSummaryRepository()
    const visitCounter = new FakeVisitCounterAdapter()
    const uniqueVisitorCounter = new FakeUniqueVisitorCounterAdapter()
    return {
      useCase: new GetAnalyticsSummaryUseCase(
        summaries,
        visitCounter,
        uniqueVisitorCounter,
      ),
      summaries,
      visitCounter,
      uniqueVisitorCounter,
    }
  }

  it('duas drenagens de visitCount somam (increment), mas duas drenagens de uniqueVisitorCount não somam (replace)', async () => {
    const { useCase, visitCounter, uniqueVisitorCounter } = buildUseCase()

    // Primeira janela: 2 page views, 1 visitante único.
    await visitCounter.record({
      userId: null,
      path: '/eventos',
      date: '2026-07-14',
      visitCountDelta: 1,
      totalTimeSecondsDelta: 0,
    })
    await visitCounter.record({
      userId: null,
      path: '/eventos',
      date: '2026-07-14',
      visitCountDelta: 1,
      totalTimeSecondsDelta: 0,
    })
    await uniqueVisitorCounter.record({
      path: '/eventos',
      date: '2026-07-14',
      visitorId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    })

    const firstRead = await useCase.execute({
      from: undefined,
      to: undefined,
      path: undefined,
    })
    expect(firstRead).toHaveLength(1)
    expect(firstRead[0]?.visitCount).toBe(2)
    expect(firstRead[0]?.uniqueVisitorCount).toBe(1)

    // Segunda janela: mais 1 page view, MESMO visitorId de novo (nenhum
    // visitante novo) — visitCount deve continuar somando (increment),
    // uniqueVisitorCount deve continuar em 1 (replace, não 2).
    await visitCounter.record({
      userId: null,
      path: '/eventos',
      date: '2026-07-14',
      visitCountDelta: 1,
      totalTimeSecondsDelta: 0,
    })
    await uniqueVisitorCounter.record({
      path: '/eventos',
      date: '2026-07-14',
      visitorId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    })

    const secondRead = await useCase.execute({
      from: undefined,
      to: undefined,
      path: undefined,
    })
    expect(secondRead).toHaveLength(1)
    expect(secondRead[0]?.visitCount).toBe(3) // 2 + 1, delta puro somado
    expect(secondRead[0]?.uniqueVisitorCount).toBe(1) // replace, não 1 + 1

    // Terceira janela: um visitante NOVO aparece — uniqueVisitorCount vira
    // 2 (cardinalidade real do SET), não 1 + 2.
    await uniqueVisitorCounter.record({
      path: '/eventos',
      date: '2026-07-14',
      visitorId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    })

    const thirdRead = await useCase.execute({
      from: undefined,
      to: undefined,
      path: undefined,
    })
    expect(thirdRead[0]?.uniqueVisitorCount).toBe(2)
  })

  it('leitura sem nenhum contador pendente não altera uniqueVisitorCount já persistido', async () => {
    const { useCase, uniqueVisitorCounter } = buildUseCase()

    await uniqueVisitorCounter.record({
      path: '/home',
      date: '2026-07-14',
      visitorId: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
    })
    await useCase.execute({ from: undefined, to: undefined, path: undefined })

    // Nada de novo no Redis fake (drainAll não limpa o Set, mas nenhum
    // record() novo aconteceu) — segunda leitura repete o mesmo SCARD.
    const secondRead = await useCase.execute({
      from: undefined,
      to: undefined,
      path: undefined,
    })
    expect(secondRead[0]?.uniqueVisitorCount).toBe(1)
  })
})
