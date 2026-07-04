import { Money } from '../value-objects/money.vo'

export interface CotaOrcamentariaResult {
  rate: 0.15 | 0.19
  amount: Money
  base: Money
}

/**
 * Regra extraída da planilha oficial da igreja (relatorio_financeiro_imw_guiricema.xlsx):
 * "a COTA ORÇAMENTÁRIA é calculada sobre DÍZIMOS + OFERTAS;
 *  acima de R$ 10.000,00 aplica 19%, caso contrário aplica 15%."
 *
 * "Acima de" é estrito (>), não "a partir de" (>=).
 * Base == R$10.000,00 exato permanece em 15%.
 *
 * Ver specs/cota-orcamentaria.md e skill cota-orcamentaria-rule.
 */
export function calcularCotaOrcamentaria(
  dizimos: Money,
  ofertas: Money,
): CotaOrcamentariaResult {
  const base = dizimos.add(ofertas)
  const limite = Money.fromReais(10_000)
  const rate: 0.15 | 0.19 = base.isGreaterThan(limite) ? 0.19 : 0.15
  return { rate, amount: base.multiply(rate), base }
}
