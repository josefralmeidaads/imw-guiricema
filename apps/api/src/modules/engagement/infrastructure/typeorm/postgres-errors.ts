/**
 * Código de erro do Postgres pra "unique_violation" — usado por
 * PostLikeTypeOrmRepository.toggle() pra distinguir uma corrida real entre
 * duas transações concorrentes (constraint única post_id/visitor_id) de
 * qualquer outro erro inesperado de banco. Mesma cópia local existente em
 * auth/financeiro/escalacoes (ver
 * apps/api/src/modules/financeiro/infrastructure/typeorm/postgres-errors.ts)
 * — cada módulo mantém a sua pra não criar acoplamento cruzado só por
 * causa de uma constante.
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
