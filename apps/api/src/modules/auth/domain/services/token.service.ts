import type { UserRole } from '../entities/auth.entities'

export interface AccessTokenPayload {
  sub: string
  role: UserRole | null
}

export interface GeneratedRefreshToken {
  /** Valor bruto — só existe em memória, enviado ao cliente via cookie httpOnly. Nunca persistido em texto puro. */
  value: string
  /** Hash persistido em RefreshTokenRepository — usado pra localizar o token no lookup de refresh/logout. */
  hash: string
}

export interface TokenService {
  signAccessToken(payload: AccessTokenPayload): string
  verifyAccessToken(token: string): AccessTokenPayload
  generateRefreshToken(): GeneratedRefreshToken
  hashRefreshTokenValue(value: string): string
}
