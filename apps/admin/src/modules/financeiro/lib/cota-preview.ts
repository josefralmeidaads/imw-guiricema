export interface CotaPreview {
  rate: 0.15 | 0.19
  amount: number
}

/**
 * Réplica em ponto flutuante da regra de
 * `apps/api/src/modules/financeiro/domain/rules/calcular-cota-orcamentaria.ts`,
 * usada SÓ para uma prévia em tempo real no formulário (ver skill
 * `cota-orcamentaria-rule`): base = dízimos + ofertas; base estritamente
 * maior que R$10.000,00 → 19%, caso contrário → 15%.
 *
 * Este cálculo nunca é enviado no payload da requisição (o schema de
 * `createMonthlyReportSchema` nem aceita `budgetQuoteRate`/`budgetQuoteAmount`)
 * e nunca deve ser tratado como fonte de verdade — o backend recalcula em
 * `Money` (centavos inteiros) e o valor que conta é sempre o que volta na
 * resposta da API depois de salvar.
 */
export function previewCotaOrcamentaria(
  tithesTotal: number,
  offeringsTotal: number,
): CotaPreview {
  const base = tithesTotal + offeringsTotal
  const rate: 0.15 | 0.19 = base > 10_000 ? 0.19 : 0.15
  return { rate, amount: base * rate }
}
