import type { PasswordResetTokenEntity } from '../../../../database/entities/password-reset-token.entity'
import type { RefreshTokenEntity } from '../../../../database/entities/refresh-token.entity'
import type { UserEntity } from '../../../../database/entities/user.entity'
import type { WebauthnCredentialEntity } from '../../../../database/entities/webauthn-credential.entity'
import type {
  PasswordResetToken,
  RefreshToken,
  User,
  WebauthnCredential,
} from '../../domain/entities/auth.entities'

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

export function toDomainPasswordResetToken(
  entity: PasswordResetTokenEntity,
): PasswordResetToken {
  return {
    id: entity.id,
    userId: entity.userId,
    tokenHash: entity.tokenHash,
    expiresAt: entity.expiresAt,
    used: entity.used,
    createdAt: entity.createdAt,
  }
}

export function toDomainWebauthnCredential(
  entity: WebauthnCredentialEntity,
): WebauthnCredential {
  return {
    id: entity.id,
    userId: entity.userId,
    credentialId: entity.credentialId,
    publicKey: entity.publicKey,
    signCount: entity.signCount,
    transports: entity.transports,
    label: entity.label,
    createdAt: entity.createdAt,
    lastUsedAt: entity.lastUsedAt,
  }
}
