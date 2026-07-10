/**
 * Mesma pegadinha do driver `pg` com colunas `type: 'date'` documentada em
 * apps/api/src/modules/financeiro/infrastructure/typeorm/date-only.ts —
 * cópia local pra manter o módulo Escalações sem depender de
 * modules/financeiro/infrastructure (ver apps/api/CLAUDE.md, limite de
 * módulo do Clean Architecture).
 */
export function toDateOnlyString(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function fromDateOnlyString(value: Date | string): Date {
  return value instanceof Date ? value : new Date(`${value}T00:00:00.000Z`)
}
