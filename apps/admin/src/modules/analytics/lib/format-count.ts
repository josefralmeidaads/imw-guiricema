const countFormatter = new Intl.NumberFormat('pt-BR')

/**
 * Formatação de quantidades (contagens simples) com separador de milhar
 * `pt-BR`. Mesmo critério de `modules/financeiro/lib/format-count.ts`,
 * duplicado aqui (não importado de outro módulo, ver
 * specs/analytics-admin-dashboard.md).
 */
export function formatCount(value: number): string {
  return countFormatter.format(value)
}
