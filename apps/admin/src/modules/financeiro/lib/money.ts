const formatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

/** Formatação monetária pt-BR — nunca hardcodear `R$` em nenhuma tela (ver
 * apps/admin/src/modules/financeiro/CLAUDE.md, "Regras de exibição de dado sensível"). */
export function formatBRL(value: number): string {
  return formatter.format(value)
}
