import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import type { User } from '../../domain/entities/auth.entities'
import type {
  RefreshTokenRepository,
  UserRepository,
} from '../../domain/repositories/auth.repository'
import type { PasswordHasher } from '../../domain/services/password-hasher'
import type { TokenService } from '../../domain/services/token.service'
import { REFRESH_TOKEN_TTL_DAYS } from '../constants'

interface Input {
  email: string
  password: string
}

export interface LoginResult {
  user: User
  accessToken: string
  refreshToken: string
  refreshTokenExpiresAt: Date
}

/**
 * Login local (e-mail + senha) — ver specs/auth-rbac.md. Usuários criados
 * via Google OAuth não têm passwordHash e não conseguem logar por aqui.
 */
export class LoginUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async execute({ email, password }: Input): Promise<LoginResult> {
    const user = await this.users.findByEmail(email)

    // Mensagem genérica de propósito — não revelar se o e-mail existe ou
    // se foi a senha que errou.
    if (!user || !user.isActive || !user.passwordHash) {
      throw new UnauthorizedError('Credenciais inválidas')
    }

    const passwordMatches = await this.passwordHasher.compare(
      password,
      user.passwordHash,
    )
    if (!passwordMatches) {
      throw new UnauthorizedError('Credenciais inválidas')
    }

    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      role: user.role,
    })
    const refreshToken = this.tokenService.generateRefreshToken()
    const refreshTokenExpiresAt = new Date(
      Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    )

    await this.refreshTokens.create({
      userId: user.id,
      tokenHash: refreshToken.hash,
      expiresAt: refreshTokenExpiresAt,
    })
    await this.users.touchLastLogin(user.id)

    return {
      user,
      accessToken,
      refreshToken: refreshToken.value,
      refreshTokenExpiresAt,
    }
  }
}
