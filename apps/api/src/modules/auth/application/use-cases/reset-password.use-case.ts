import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  PasswordResetTokenRepository,
  RefreshTokenRepository,
  UserRepository,
} from '../../domain/repositories/auth.repository'
import type { PasswordHasher } from '../../domain/services/password-hasher'
import type { TokenService } from '../../domain/services/token.service'

interface Input {
  token: string
  password: string
}

const GENERIC_TOKEN_ERROR_MESSAGE =
  'Link de redefinição inválido ou expirado. Solicite um novo.'

/**
 * POST /auth/reset-password (ver specs/esqueci-minha-senha.md) — token não
 * encontrado, já usado ou expirado recebem o MESMO erro genérico (nunca
 * diferencia o motivo, pra não vazar informação sobre tentativas
 * anteriores de outro usuário).
 *
 * `consumeIfActive` é chamado ANTES de trocar a senha — se outra
 * requisição concorrente já consumiu o mesmo token, esta recebe o mesmo
 * erro genérico (sem corrida, mesmo padrão de RefreshSessionUseCase).
 */
export class ResetPasswordUseCase {
  constructor(
    private readonly passwordResetTokens: PasswordResetTokenRepository,
    private readonly users: UserRepository,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async execute({ token, password }: Input): Promise<void> {
    const tokenHash = this.tokenService.hashRefreshTokenValue(token)
    const stored = await this.passwordResetTokens.findByTokenHash(tokenHash)
    if (!stored) {
      throw new UnauthorizedError(GENERIC_TOKEN_ERROR_MESSAGE)
    }

    // Atômico: já usado OU expirado (checado no próprio UPDATE, ver
    // password-reset-token.typeorm-repository.ts) devolve `false` aqui —
    // nunca ler `used`/`expiresAt` e decidir a partir daí (TOCTOU).
    const consumedNow = await this.passwordResetTokens.consumeIfActive(
      stored.id,
    )
    if (!consumedNow) {
      throw new UnauthorizedError(GENERIC_TOKEN_ERROR_MESSAGE)
    }

    const passwordHash = await this.passwordHasher.hash(password)
    await this.users.updatePassword(stored.userId, passwordHash)

    // Força logout em todos os dispositivos — boa prática padrão pra troca
    // de senha (ver specs/esqueci-minha-senha.md).
    await this.refreshTokens.revokeAllForUser(stored.userId)
  }
}
