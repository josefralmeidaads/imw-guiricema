import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import type { User } from '../../domain/entities/auth.entities'
import type {
  RefreshTokenRepository,
  UserRepository,
} from '../../domain/repositories/auth.repository'
import type { GoogleIdTokenVerifier } from '../../domain/services/google-id-token-verifier'
import type { TokenService } from '../../domain/services/token.service'
import { REFRESH_TOKEN_TTL_DAYS } from '../constants'

interface Input {
  idToken: string
}

export interface GoogleLoginResult {
  user: User
  accessToken: string
  refreshToken: string
  refreshTokenExpiresAt: Date
}

/**
 * Login/cadastro via Google (POST /auth/google, ver
 * specs/cadastro-usuario-google-oauth.md). `googleIdTokenVerifier.verify`
 * já traduz idToken inválido/expirado em UnauthorizedError (401) — nunca
 * confiar em payload decodificado sem essa verificação de assinatura.
 *
 * Resolução de usuário, em ordem:
 * 1. Por googleId (claim `sub`) — caminho comum de quem já logou via Google antes.
 * 2. Por e-mail — linka a conta local existente ao Google em vez de duplicar.
 * 3. Nenhum dos dois — cria usuário novo com role: null (pendente).
 */
export class GoogleLoginUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly tokenService: TokenService,
    private readonly googleIdTokenVerifier: GoogleIdTokenVerifier,
  ) {}

  async execute({ idToken }: Input): Promise<GoogleLoginResult> {
    const payload = await this.googleIdTokenVerifier.verify(idToken)

    let user = await this.users.findByGoogleId(payload.sub)

    if (!user) {
      const existingByEmail = await this.users.findByEmail(payload.email)
      if (existingByEmail) {
        user = await this.users.linkGoogleId(existingByEmail.id, payload.sub)
      } else {
        user = await this.users.create({
          name: payload.name,
          email: payload.email,
          passwordHash: null,
          googleId: payload.sub,
          role: null,
        })
      }
    }

    if (!user.isActive) {
      throw new UnauthorizedError('Conta desativada')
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
