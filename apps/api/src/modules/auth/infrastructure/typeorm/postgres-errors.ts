/**
 * Código de erro do Postgres pra "unique_violation" — usado por
 * UserTypeOrmRepository.create() pra distinguir uma corrida de e-mail/
 * googleId duplicado (ver RegisterUserUseCase/GoogleLoginUseCase) de
 * qualquer outro erro inesperado de banco.
 *
 * Cópia intencional de
 * apps/api/src/modules/financeiro/infrastructure/typeorm/postgres-errors.ts
 * — cada módulo só importa TypeORM/infra de dentro de si mesmo (ver
 * apps/api/CLAUDE.md), então este utilitário genérico não é compartilhado
 * entre módulos hoje. Se um terceiro módulo precisar da mesma checagem, vale
 * extrair pra shared-kernel; não fizemos isso aqui pra não tocar no módulo
 * financeiro fora do escopo desta mudança.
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
