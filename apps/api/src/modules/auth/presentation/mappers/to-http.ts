import type { User } from '../../domain/entities/auth.entities'

/**
 * Shape seguro de User pra HTTP — nunca inclui passwordHash (ver
 * ListUsersUseCase e UserManagementController). Mesmo padrão de
 * posts-events/presentation/mappers/to-http.ts.
 */
export function userToHttp(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    googleId: user.googleId,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    phone: user.phone,
    gender: user.gender,
  }
}
