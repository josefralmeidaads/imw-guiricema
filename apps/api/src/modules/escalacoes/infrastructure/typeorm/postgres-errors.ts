/**
 * Cópia local de
 * modules/financeiro/infrastructure/typeorm/postgres-errors.ts — mesma
 * razão da cópia de date-only.ts: módulo não depende de infra de outro
 * módulo.
 */
export const POSTGRES_UNIQUE_VIOLATION = '23505'

export function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const driverError = (error as { driverError?: { code?: unknown } })
    .driverError
  return (
    typeof driverError === 'object' &&
    driverError !== null &&
    driverError.code === POSTGRES_UNIQUE_VIOLATION
  )
}
