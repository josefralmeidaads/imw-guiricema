import type { RefreshTokenRepository } from '../../domain/repositories/auth.repository'
import type { TokenService } from '../../domain/services/token.service'

interface Input {
  refreshTokenValue: string
}

/** Idempotente por design — logout de uma sessão já expirada/revogada não é erro. */
export class LogoutUseCase {
  constructor(
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly tokenService: TokenService,
  ) {}

  async execute({ refreshTokenValue }: Input): Promise<void> {
    const tokenHash = this.tokenService.hashRefreshTokenValue(refreshTokenValue)
    const stored = await this.refreshTokens.findByTokenHash(tokenHash)
    if (stored && !stored.revoked) {
      await this.refreshTokens.revoke(stored.id)
    }
  }
}
