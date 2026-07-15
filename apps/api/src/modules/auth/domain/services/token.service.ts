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
  /**
   * Fluxo "esqueci minha senha" (ver specs/esqueci-minha-senha.md) — mesma
   * entropia/hash de generateRefreshToken/hashRefreshTokenValue
   * (randomBytes(40) + sha256), sem duplicar a decisão de algoritmo em
   * outro lugar. Reaproveita GeneratedRefreshToken como shape de retorno
   * (mesmo par valor bruto/hash, contexto diferente).
   */
  generatePasswordResetToken(): GeneratedRefreshToken
}
