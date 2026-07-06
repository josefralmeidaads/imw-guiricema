/**
 * Código de erro do Postgres pra "unique_violation" — compartilhado entre
 * todos os repositories TypeORM deste módulo que precisam distinguir uma
 * violação de constraint única (corrida de hash duplicado em `import_job`,
 * corrida de período duplicado em `monthly_report`) de qualquer outro erro
 * inesperado de banco (ver ImportJobTypeOrmRepository.create() e
 * MonthlyReportTypeOrmRepository.create()).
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
