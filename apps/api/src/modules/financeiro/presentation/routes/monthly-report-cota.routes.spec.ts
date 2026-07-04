import { describe, expect, it } from 'vitest'

import { buildTestApp } from '../../../../test-utils/build-test-app'

/**
 * Ver specs/lancamento-manual-financeiro.md, critério de aceite 2: "Tentar
 * salvar o Formulário B com o campo de cota alterado manualmente no payload
 * da requisição é ignorado pelo backend — valor recalculado sempre
 * prevalece". Ver também skill cota-orcamentaria-rule e
 * apps/api/src/modules/financeiro/CLAUDE.md.
 *
 * Testado no nível de rota HTTP (app.inject, sem Postgres real) para provar
 * a cadeia inteira: schema Zod (que nem sequer declara budgetQuoteAmount,
 * ver packages/shared/schemas/financeiro.ts) + CreateMonthlyReportUseCase /
 * UpdateMonthlyReportUseCase (que sempre recalculam via
 * calcularCotaOrcamentaria e sobrescrevem qualquer valor que porventura
 * tivesse vazado do body).
 */
describe('POST/PATCH /financeiro/monthly-reports — cota orçamentária nunca vem do body', () => {
  const validPayload = {
    month: 2,
    year: 2026,
    previousBalance: 0,
    tithesTotal: 10_500,
    offeringsTotal: 500,
    specialOfferingTotal: 0,
    missionsOfferingTotal: 0,
    expenseBreakdown: {},
  }

  // base = 10.500 + 500 = 11.000 > 10.000 → 19% → cota = 2.090,00 (mesmo
  // caso de referência da skill cota-orcamentaria-rule).
  const expectedRate = 0.19
  const expectedAmount = 2_090

  async function authHeader(): Promise<{
    headers: { authorization: string }
    app: Awaited<ReturnType<typeof buildTestApp>>['app']
  }> {
    const { app, tokenService } = await buildTestApp()
    const token = tokenService.signAccessToken({
      sub: 'user-financial-manager',
      role: 'financial_manager',
    })
    return { app, headers: { authorization: `Bearer ${token}` } }
  }

  it('POST ignora budgetQuoteAmount/budgetQuoteRate injetados no payload — usa sempre o valor recalculado', async () => {
    const { app, headers } = await authHeader()

    const response = await app.inject({
      method: 'POST',
      url: '/financeiro/monthly-reports',
      headers,
      payload: {
        ...validPayload,
        // Tentativa de fraude: injeta uma cota muito menor que a real.
        budgetQuoteAmount: 1,
        budgetQuoteRate: 0.15,
      },
    })

    expect(response.statusCode).toBe(201)
    const body = response.json() as {
      budgetQuoteAmount: number
      budgetQuoteRate: number
    }
    expect(body.budgetQuoteRate).toBe(expectedRate)
    expect(body.budgetQuoteAmount).toBe(expectedAmount)
  })

  it('PATCH ignora budgetQuoteAmount/budgetQuoteRate injetados no payload — recalcula a partir dos totais resultantes', async () => {
    const { app, headers } = await authHeader()

    const created = await app.inject({
      method: 'POST',
      url: '/financeiro/monthly-reports',
      headers,
      payload: { ...validPayload, tithesTotal: 1_000, offeringsTotal: 500 }, // base 1.500 → 15%
    })
    expect(created.statusCode).toBe(201)
    const { id } = created.json() as { id: string }

    const updated = await app.inject({
      method: 'PATCH',
      url: `/financeiro/monthly-reports/${id}`,
      headers,
      payload: {
        tithesTotal: 10_500,
        offeringsTotal: 500, // base 11.000 → deveria virar 19%
        // Tentativa de fraude: tenta manter a cota antiga (15%) mesmo com a nova base.
        budgetQuoteAmount: 225,
        budgetQuoteRate: 0.15,
      },
    })

    expect(updated.statusCode).toBe(200)
    const body = updated.json() as {
      budgetQuoteAmount: number
      budgetQuoteRate: number
    }
    expect(body.budgetQuoteRate).toBe(expectedRate)
    expect(body.budgetQuoteAmount).toBe(expectedAmount)
  })
})
