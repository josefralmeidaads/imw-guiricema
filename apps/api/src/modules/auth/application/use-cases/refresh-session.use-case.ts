import type { UserRepository, RefreshTokenRepository } from '../../domain/repositories/auth.repository'
import type { TokenService } from '../../domain/services/token.service'
import type { User } from '../../domain/entities/auth.entities'
import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'

const REFRESH_TOKEN_TTL_DAYS = 7

interface Input {
  refreshTokenValue: string
}

export interface RefreshSessionResult {
  user: User
  accessToken: string
  refreshToken: string
  refreshTokenExpiresAt: Date
}

/**
 * Refresh token rotation (ver specs/auth-rbac.md): cada uso revoga o
 * token antigo e emite um novo — reuso de um token já revogado invalida
 * a sessão inteira (indício de token roubado).
 */
export class RefreshSessionUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly tokenService: TokenService,
  ) {}

  async execute({ refreshTokenValue }: Input): Promise<RefreshSessionResult> {
    const tokenHash = this.tokenService.hashRefreshTokenValue(refreshTokenValue)
    const stored = await this.refreshTokens.findByTokenHash(tokenHash)

    if (!stored) {
      throw new UnauthorizedError('Sessão expirada, faça login novamente')
    }

    // Token já revogado sendo reapresentado — não é uma expiração normal,
    // é indício de token roubado. Derruba todas as sessões do usuário.
    if (stored.revoked) {
      await this.refreshTokens.revokeAllForUser(stored.userId)
      throw new UnauthorizedError('Sessão expirada, faça login novamente')
    }

    if (stored.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedError('Sessão expirada, faça login novamente')
    }

    const user = await this.users.findById(stored.userId)
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Sessão expirada, faça login novamente')
    }

    await this.refreshTokens.revoke(stored.id)

    const accessToken = this.tokenService.signAccessToken({ sub: user.id, role: user.role })
    const newRefreshToken = this.tokenService.generateRefreshToken()
    const refreshTokenExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000)

    await this.refreshTokens.create({
      userId: user.id,
      tokenHash: newRefreshToken.hash,
      expiresAt: refreshTokenExpiresAt,
    })

    return { user, accessToken, refreshToken: newRefreshToken.value, refreshTokenExpiresAt }
  }
}
