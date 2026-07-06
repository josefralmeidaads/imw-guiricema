/**
 * Delta percentual entre o período atual e o anterior, para os KPIs
 * comparativos do dashboard (ver specs/dashboard-financeiro-filtros.md,
 * "não pode gerar Infinity% ou NaN%"). Quando o período anterior é zero, não
 * existe uma variação percentual bem definida — retorna `null` e quem
 * consome mostra "novo" em vez de uma porcentagem.
 */
export function calculateDeltaPercent(
  current: number,
  previous: number,
): number | null {
  if (previous === 0) return null
  return ((current - previous) / previous) * 100
}
