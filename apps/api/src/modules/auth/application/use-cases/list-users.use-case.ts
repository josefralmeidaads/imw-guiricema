import type { User } from '../../domain/entities/auth.entities'
import type { UserRepository } from '../../domain/repositories/auth.repository'

/**
 * GET /admin/users (ver specs/cadastro-usuario-google-oauth.md) — usado
 * pela UsersPage do front pra enxergar quem está com role: null
 * ("pendente"). Devolve a entidade de domínio completa (com passwordHash);
 * quem garante que passwordHash nunca vaza pro HTTP é o mapper de
 * apresentação (ver presentation/mappers/to-http.ts, userToHttp), mesmo
 * padrão do posts-events.
 *
 * Nunca retorna usuário com exclusão COMPLETA (`deletedAt` preenchido, ver
 * specs/exclusao-completa-usuario.md) — diferente do soft delete
 * (`isActive: false`), que continua aparecendo com badge "Inativo".
 */
export class ListUsersUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(): Promise<User[]> {
    const users = await this.users.findAll()
    return users.filter((user) => !user.deletedAt)
  }
}
