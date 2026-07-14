/**
 * Delta percentual entre o período atual e o anterior, para os KPIs
 * comparativos. Mesmo critério de
 * `modules/financeiro/lib/delta.ts#calculateDeltaPercent`, duplicado aqui
 * (não importado de outro módulo, ver specs/analytics-admin-dashboard.md).
 * Quando o período anterior é zero, não existe uma variação percentual bem
 * definida — retorna `null` e quem consome mostra "novo" em vez de uma
 * porcentagem (nunca Infinity%/NaN%).
 */
export function calculateDeltaPercent(
  current: number,
  previous: number,
): number | null {
  if (previous === 0) return null
  return ((current - previous) / previous) * 100
}
