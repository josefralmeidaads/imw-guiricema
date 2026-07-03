import { randomUUID } from 'node:crypto'
import type {
  CreateRefreshTokenInput,
  RefreshTokenRepository,
  UserRepository,
} from '../../modules/auth/domain/repositories/auth.repository'
import type { RefreshToken, User } from '../../modules/auth/domain/entities/auth.entities'

/**
 * Implementação em memória de UserRepository — usada só em testes de
 * integração (ver apps/api/src/test-utils/build-test-app.ts). Implementa a
 * interface do domain, nunca um mock genérico (ver CLAUDE.md do agente de
 * testes).
 */
export class FakeUserRepository implements UserRepository {
  private readonly users: Map<string, User>

  constructor(seed: User[] = []) {
    this.users = new Map(seed.map((user) => [user.id, user]))
  }

  async findByEmail(email: string): Promise<User | null> {
    for (const user of this.users.values()) {
      if (user.email === email) return user
    }
    return null
  }

  async findById(id: string): Promise<User | null> {
    return this.users.get(id) ?? null
  }

  async touchLastLogin(id: string): Promise<void> {
    const user = this.users.get(id)
    if (user) {
      this.users.set(id, { ...user, lastLoginAt: new Date() })
    }
  }

  add(user: User): void {
    this.users.set(user.id, user)
  }
}

export class FakeRefreshTokenRepository implements RefreshTokenRepository {
  private readonly tokens: Map<string, RefreshToken>

  constructor(seed: RefreshToken[] = []) {
    this.tokens = new Map(seed.map((token) => [token.id, token]))
  }

  async create(input: CreateRefreshTokenInput): Promise<RefreshToken> {
    const token: RefreshToken = {
      id: randomUUID(),
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      revoked: false,
    }
    this.tokens.set(token.id, token)
    return token
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    for (const token of this.tokens.values()) {
      if (token.tokenHash === tokenHash) return token
    }
    return null
  }

  // Mesma semântica atômica do repositório real (ver auth.repository.ts) —
  // só o primeiro chamador para um dado token recebe `true`.
  async revokeIfActive(id: string): Promise<boolean> {
    const token = this.tokens.get(id)
    if (!token || token.revoked) return false
    this.tokens.set(id, { ...token, revoked: true })
    return true
  }

  async revokeAllForUser(userId: string): Promise<void> {
    for (const token of this.tokens.values()) {
      if (token.userId === userId) {
        this.tokens.set(token.id, { ...token, revoked: true })
      }
    }
  }

  add(token: RefreshToken): void {
    this.tokens.set(token.id, token)
  }
}
