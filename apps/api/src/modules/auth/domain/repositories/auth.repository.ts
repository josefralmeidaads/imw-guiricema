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
  /**
   * Revoga atomicamente (`UPDATE ... WHERE id = ? AND revoked = false`) e
   * devolve se esta chamada foi quem de fato revogou (`true`) ou se o token
   * já estava revogado por outra chamada concorrente (`false`) — ver
   * RefreshSessionUseCase. Nunca fazer "ler revoked, decidir, depois revogar"
   * em passos separados: duas requisições de refresh concorrentes com o
   * mesmo token (ex.: StrictMode do React chamando o efeito de boot duas
   * vezes) veriam ambas `revoked: false` na leitura e emitiriam dois tokens
   * novos, ou pior, uma delas dispararia `revokeAllForUser` derrubando o
   * token que a outra acabou de emitir legitimamente.
   */
  revokeIfActive(id: string): Promise<boolean>
  /** Usado quando um refresh token já revogado é reapresentado — indício de token roubado (ver RefreshSessionUseCase). */
  revokeAllForUser(userId: string): Promise<void>
}
