import { randomUUID } from 'node:crypto'

import type {
  PasswordResetToken,
  RefreshToken,
  User,
  UserRole,
  WebauthnCredential,
} from '../../modules/auth/domain/entities/auth.entities'
import type {
  CreatePasswordResetTokenInput,
  CreateRefreshTokenInput,
  CreateUserInput,
  CreateWebauthnCredentialInput,
  HardDeleteUserInput,
  PasswordResetTokenRepository,
  RefreshTokenRepository,
  UpdateUserProfileInput,
  UserRepository,
  WebauthnCredentialRepository,
} from '../../modules/auth/domain/repositories/auth.repository'
import type {
  GoogleIdTokenPayload,
  GoogleIdTokenVerifier,
} from '../../modules/auth/domain/services/google-id-token-verifier'
import type { WebauthnChallengeStore } from '../../modules/auth/domain/services/webauthn-challenge-store'
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../../shared-kernel/errors/domain-errors'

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

  async findByGoogleId(googleId: string): Promise<User | null> {
    for (const user of this.users.values()) {
      if (user.googleId === googleId) return user
    }
    return null
  }

  async findAll(): Promise<User[]> {
    return Array.from(this.users.values())
  }

  async create(input: CreateUserInput): Promise<User> {
    // Mesma checagem de unicidade que o unique index real de UserEntity —
    // ver isUniqueViolation em UserTypeOrmRepository.create().
    const emailTaken = await this.findByEmail(input.email)
    if (emailTaken) {
      throw new ConflictError('Já existe uma conta com este e-mail')
    }
    if (input.googleId) {
      const googleIdTaken = await this.findByGoogleId(input.googleId)
      if (googleIdTaken) {
        throw new ConflictError('Já existe uma conta com este e-mail')
      }
    }

    const user: User = {
      id: randomUUID(),
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
      googleId: input.googleId,
      role: input.role,
      isActive: true,
      lastLoginAt: null,
      phone: input.phone ?? null,
      gender: input.gender ?? null,
      deletedAt: null,
    }
    this.users.set(user.id, user)
    return user
  }

  async linkGoogleId(id: string, googleId: string): Promise<User> {
    const user = this.users.get(id)
    if (!user) {
      throw new NotFoundError(`Usuário ${id} não encontrado`)
    }
    const updated = { ...user, googleId }
    this.users.set(id, updated)
    return updated
  }

  async updateRole(id: string, role: UserRole): Promise<User> {
    const user = this.users.get(id)
    if (!user) {
      throw new NotFoundError(`Usuário ${id} não encontrado`)
    }
    const updated = { ...user, role }
    this.users.set(id, updated)
    return updated
  }

  async updateProfile(
    id: string,
    input: UpdateUserProfileInput,
  ): Promise<User> {
    const user = this.users.get(id)
    if (!user) {
      throw new NotFoundError(`Usuário ${id} não encontrado`)
    }
    const updated = { ...user, phone: input.phone, gender: input.gender }
    this.users.set(id, updated)
    return updated
  }

  async setActive(id: string, isActive: boolean): Promise<User> {
    const user = this.users.get(id)
    if (!user) {
      throw new NotFoundError(`Usuário ${id} não encontrado`)
    }
    const updated = { ...user, isActive }
    this.users.set(id, updated)
    return updated
  }

  async updatePassword(id: string, passwordHash: string): Promise<User> {
    const user = this.users.get(id)
    if (!user) {
      throw new NotFoundError(`Usuário ${id} não encontrado`)
    }
    const updated = { ...user, passwordHash }
    this.users.set(id, updated)
    return updated
  }

  async hardDelete(id: string, input: HardDeleteUserInput): Promise<User> {
    const user = this.users.get(id)
    if (!user) {
      throw new NotFoundError(`Usuário ${id} não encontrado`)
    }
    const updated: User = {
      ...user,
      name: input.name,
      email: input.email,
      phone: null,
      googleId: null,
      passwordHash: null,
      gender: null,
      isActive: false,
      deletedAt: input.deletedAt,
    }
    this.users.set(id, updated)
    return updated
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

/**
 * Implementação em memória de PasswordResetTokenRepository — mesmo espírito
 * de FakeRefreshTokenRepository acima. `consumeIfActive` replica a MESMA
 * semântica atômica do repositório TypeORM real (ver
 * password-reset-token.typeorm-repository.ts): só o primeiro chamador para
 * um dado token não-usado-e-não-expirado recebe `true`.
 */
export class FakePasswordResetTokenRepository implements PasswordResetTokenRepository {
  private readonly tokens: Map<string, PasswordResetToken>

  constructor(seed: PasswordResetToken[] = []) {
    this.tokens = new Map(seed.map((token) => [token.id, token]))
  }

  async create(
    input: CreatePasswordResetTokenInput,
  ): Promise<PasswordResetToken> {
    const token: PasswordResetToken = {
      id: randomUUID(),
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      used: false,
      createdAt: new Date(),
    }
    this.tokens.set(token.id, token)
    return token
  }

  async findByTokenHash(tokenHash: string): Promise<PasswordResetToken | null> {
    for (const token of this.tokens.values()) {
      if (token.tokenHash === tokenHash) return token
    }
    return null
  }

  async consumeIfActive(id: string): Promise<boolean> {
    const token = this.tokens.get(id)
    if (!token || token.used || token.expiresAt.getTime() <= Date.now()) {
      return false
    }
    this.tokens.set(id, { ...token, used: true })
    return true
  }

  async invalidateAllForUser(userId: string): Promise<void> {
    for (const token of this.tokens.values()) {
      if (token.userId === userId && !token.used) {
        this.tokens.set(token.id, { ...token, used: true })
      }
    }
  }

  add(token: PasswordResetToken): void {
    this.tokens.set(token.id, token)
  }
}

/**
 * Fake de GoogleIdTokenVerifier — evita mockar OAuth2Client (classe de
 * terceiro) diretamente nos testes; a camada de application já depende só
 * da porta de domínio (ver google-id-token-verifier.ts), então testar contra
 * essa porta com uma implementação fake é o caminho mais simples e mais
 * alinhado ao resto do módulo (mesmo espírito de FakeImportQueuePort em
 * financeiro.fakes.ts, que evita mockar bullmq diretamente).
 *
 * `setNextPayload`/`setNextError` configuram o resultado da PRÓXIMA chamada
 * a `verify()` — suficiente pros testes de rota, que fazem uma chamada por
 * vez.
 */
export class FakeGoogleIdTokenVerifier implements GoogleIdTokenVerifier {
  private nextPayload: GoogleIdTokenPayload | null = null
  private nextError: Error | null = null

  setNextPayload(payload: GoogleIdTokenPayload): void {
    this.nextPayload = payload
    this.nextError = null
  }

  setNextInvalid(): void {
    this.nextError = new UnauthorizedError(
      'Token do Google inválido ou expirado',
    )
    this.nextPayload = null
  }

  async verify(_idToken: string): Promise<GoogleIdTokenPayload> {
    if (this.nextError) {
      throw this.nextError
    }
    if (!this.nextPayload) {
      throw new UnauthorizedError('Token do Google inválido ou expirado')
    }
    return this.nextPayload
  }
}

/**
 * Implementação em memória de WebauthnCredentialRepository — mesmo espírito
 * de FakeUserRepository acima (ver test-utils/build-test-app.ts). `delete`
 * replica a mesma garantia da versão TypeORM real: só remove quando `id` E
 * `userId` batem (ver webauthn-credential.typeorm-repository.ts).
 */
export class FakeWebauthnCredentialRepository implements WebauthnCredentialRepository {
  private readonly credentials: Map<string, WebauthnCredential>

  constructor(seed: WebauthnCredential[] = []) {
    this.credentials = new Map(
      seed.map((credential) => [credential.id, credential]),
    )
  }

  async create(
    input: CreateWebauthnCredentialInput,
  ): Promise<WebauthnCredential> {
    const credential: WebauthnCredential = {
      id: randomUUID(),
      userId: input.userId,
      credentialId: input.credentialId,
      publicKey: input.publicKey,
      signCount: input.signCount,
      transports: input.transports,
      label: input.label,
      createdAt: new Date(),
      lastUsedAt: null,
    }
    this.credentials.set(credential.id, credential)
    return credential
  }

  async findByCredentialId(
    credentialId: string,
  ): Promise<WebauthnCredential | null> {
    for (const credential of this.credentials.values()) {
      if (credential.credentialId === credentialId) return credential
    }
    return null
  }

  async findByUserId(userId: string): Promise<WebauthnCredential[]> {
    return Array.from(this.credentials.values()).filter(
      (credential) => credential.userId === userId,
    )
  }

  async updateSignCount(
    id: string,
    signCount: number,
    lastUsedAt: Date,
  ): Promise<WebauthnCredential> {
    const credential = this.credentials.get(id)
    if (!credential) {
      throw new NotFoundError(`Credencial ${id} não encontrada`)
    }
    const updated = { ...credential, signCount, lastUsedAt }
    this.credentials.set(id, updated)
    return updated
  }

  async delete(id: string, userId: string): Promise<boolean> {
    const credential = this.credentials.get(id)
    if (!credential || credential.userId !== userId) return false
    this.credentials.delete(id)
    return true
  }

  add(credential: WebauthnCredential): void {
    this.credentials.set(credential.id, credential)
  }
}

/**
 * Implementação em memória de WebauthnChallengeStore — evita depender de
 * Redis real nos testes (ver RedisWebauthnChallengeStore, único autorizado a
 * importar ioredis pra este port).
 */
export class FakeWebauthnChallengeStore implements WebauthnChallengeStore {
  private readonly challenges = new Map<string, string>()

  async save(key: string, challenge: string): Promise<void> {
    this.challenges.set(key, challenge)
  }

  async consume(key: string): Promise<string | null> {
    const challenge = this.challenges.get(key) ?? null
    this.challenges.delete(key)
    return challenge
  }
}
