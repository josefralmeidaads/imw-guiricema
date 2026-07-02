import type { RefreshToken, User } from '../entities/auth.entities'

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>
  findById(id: string): Promise<User | null>
  touchLastLogin(id: string): Promise<void>
}

export interface CreateRefreshTokenInput {
  userId: string
  tokenHash: string
  expiresAt: Date
}

export interface RefreshTokenRepository {
  create(input: CreateRefreshTokenInput): Promise<RefreshToken>
  findByTokenHash(tokenHash: string): Promise<RefreshToken | null>
  revoke(id: string): Promise<void>
  /** Usado quando um refresh token já revogado é reapresentado — indício de token roubado (ver RefreshSessionUseCase). */
  revokeAllForUser(userId: string): Promise<void>
}
