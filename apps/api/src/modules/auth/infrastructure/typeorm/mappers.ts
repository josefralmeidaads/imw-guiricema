import type { RefreshTokenEntity } from '../../../../database/entities/refresh-token.entity'
import type { UserEntity } from '../../../../database/entities/user.entity'
import type { RefreshToken, User } from '../../domain/entities/auth.entities'

export function toDomainUser(entity: UserEntity): User {
  return {
    id: entity.id,
    name: entity.name,
    email: entity.email,
    passwordHash: entity.passwordHash,
    googleId: entity.googleId,
    role: entity.role,
    isActive: entity.isActive,
    lastLoginAt: entity.lastLoginAt,
    phone: entity.phone,
    gender: entity.gender,
    deletedAt: entity.deletedAt,
  }
}

export function toDomainRefreshToken(entity: RefreshTokenEntity): RefreshToken {
  return {
    id: entity.id,
    userId: entity.userId,
    tokenHash: entity.tokenHash,
    expiresAt: entity.expiresAt,
    revoked: entity.revoked,
  }
}
