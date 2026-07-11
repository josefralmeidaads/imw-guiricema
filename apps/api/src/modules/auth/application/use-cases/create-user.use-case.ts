import { ConflictError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  User,
  UserGender,
  UserRole,
} from '../../domain/entities/auth.entities'
import type { UserRepository } from '../../domain/repositories/auth.repository'
import type { PasswordHasher } from '../../domain/services/password-hasher'

interface Input {
  name: string
  email: string
  password: string
  role: UserRole
  phone?: string | undefined
  gender?: UserGender | undefined
}

/**
 * POST /admin/users (ver specs/criacao-usuarios-admin.md) — a rota já exige
 * requireRole('super_admin') no preHandler, então quem chama já decidiu
 * conscientemente o role. Diferente de RegisterUserUseCase (cadastro público,
 * sempre role: null), aqui o usuário nasce já aprovado, com o role do
 * payload. Não gera sessão/token: quem cria é o super_admin logado, não a
 * conta nova.
 */
export class CreateUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute({
    name,
    email,
    password,
    role,
    phone,
    gender,
  }: Input): Promise<User> {
    const existing = await this.users.findByEmail(email)
    if (existing) {
      throw new ConflictError('Já existe uma conta com este e-mail')
    }

    const passwordHash = await this.passwordHasher.hash(password)
    return this.users.create({
      name,
      email,
      passwordHash,
      googleId: null,
      role,
      phone: phone ?? null,
      gender: gender ?? null,
    })
  }
}
