const countFormatter = new Intl.NumberFormat('pt-BR')

/**
 * Formatação de quantidades (contagens simples — nunca valor monetário) com
 * separador de milhar `pt-BR` (ver skill `shadcn-dashboard-conventions`,
 * "Formatação"). Não usar para `Money`/valor em reais — isso é sempre
 * `formatBRL` (`./money.ts`).
 */
export function formatCount(value: number): string {
  return countFormatter.format(value)
}
