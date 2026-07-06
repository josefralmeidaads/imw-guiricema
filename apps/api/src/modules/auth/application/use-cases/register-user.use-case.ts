import { ConflictError } from '../../../../shared-kernel/errors/domain-errors'
import type { User } from '../../domain/entities/auth.entities'
import type {
  RefreshTokenRepository,
  UserRepository,
} from '../../domain/repositories/auth.repository'
import type { PasswordHasher } from '../../domain/services/password-hasher'
import type { TokenService } from '../../domain/services/token.service'
import { REFRESH_TOKEN_TTL_DAYS } from '../constants'

interface Input {
  name: string
  email: string
  password: string
}

export interface RegisterUserResult {
  user: User
  accessToken: string
  refreshToken: string
  refreshTokenExpiresAt: Date
}

/**
 * Cadastro local (POST /auth/register, ver
 * specs/cadastro-usuario-google-oauth.md). Nasce sempre com role: null
 * ("pendente") — só um super_admin promove depois via
 * UpdateUserRoleUseCase. `registerUserSchema` nem expõe o campo `role`, mas
 * mesmo assim este use case nunca aceita um valor vindo de fora: o `role:
 * null` é hardcoded aqui.
 *
 * Devolve o mesmo shape de LoginResult — o usuário já sai logado (sem role),
 * pra ver a tela de "aguardando aprovação" no front. Não há infra de e-mail
 * neste projeto pra um fluxo de "verifique seu e-mail" antes disso.
 */
export class RegisterUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async execute({ name, email, password }: Input): Promise<RegisterUserResult> {
    // Pré-checagem: evita gastar um bcrypt.hash (custoso de propósito) numa
    // tentativa óbvia de e-mail duplicado. Ainda existe uma corrida entre
    // esta leitura e o INSERT abaixo — coberta pelo unique index em
    // UserEntity.email + o catch de isUniqueViolation em
    // UserTypeOrmRepository.create() (tráfego baixo o bastante pra não
    // justificar transação com lock aqui).
    const existing = await this.users.findByEmail(email)
    if (existing) {
      throw new ConflictError('Já existe uma conta com este e-mail')
    }

    const passwordHash = await this.passwordHasher.hash(password)
    const user = await this.users.create({
      name,
      email,
      passwordHash,
      googleId: null,
      role: null,
    })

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

    return {
      user,
      accessToken,
      refreshToken: refreshToken.value,
      refreshTokenExpiresAt,
    }
  }
}
