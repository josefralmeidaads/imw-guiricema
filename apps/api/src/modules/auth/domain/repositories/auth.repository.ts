import type {
  PasswordResetToken,
  RefreshToken,
  User,
  UserGender,
  UserRole,
  WebauthnCredential,
} from '../entities/auth.entities'

export interface CreateUserInput {
  name: string
  email: string
  /** null = usuário nasceu via Google OAuth (sem senha local). */
  passwordHash: string | null
  /** null = usuário nasceu via cadastro local (ainda não linkado ao Google). */
  googleId: string | null
  /**
   * `null` quando vem do cadastro público (RegisterUserUseCase/
   * GoogleLoginUseCase, ver specs/cadastro-usuario-google-oauth.md — nunca
   * aceitar role vindo do cliente numa rota pública). Não-null quando vem de
   * CreateUserUseCase (ver specs/criacao-usuarios-admin.md — só super_admin
   * chega lá, decidindo o role conscientemente). A responsabilidade de nunca
   * aceitar role de cliente numa rota pública é do use case/schema chamador,
   * não deste repositório.
   */
  role: UserRole | null
  /** Opcionais — ver specs/escalacoes-whatsapp-notificacao.md. */
  phone?: string | null
  gender?: UserGender | null
}

export interface UpdateUserProfileInput {
  phone: string | null
  gender: UserGender | null
}

/**
 * HardDeleteUserUseCase (ver specs/exclusao-completa-usuario.md) — `name`/
 * `email` já vêm calculados pelo use case (regra do nome preservado só para
 * quem tinha acesso ao financeiro); o repositório só aplica, nunca decide.
 * `phone`/`googleId`/`passwordHash`/`gender` são sempre nulados, `isActive`
 * sempre `false` — por isso não fazem parte deste input, o método já sabe.
 */
export interface HardDeleteUserInput {
  name: string
  email: string
  deletedAt: Date
}

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>
  findById(id: string): Promise<User | null>
  findByGoogleId(googleId: string): Promise<User | null>
  /** Usado por GET /admin/users (ver ListUsersUseCase) — sem paginação, volume de usuários é baixo neste sistema. */
  findAll(): Promise<User[]>
  /**
   * Cria com isActive: true (default da coluna, ver UserEntity). Deve
   * traduzir violação de unique constraint (email ou googleId) num
   * ConflictError de domínio — nunca deixar QueryFailedError cru vazar (ver
   * RegisterUserUseCase/GoogleLoginUseCase, que fazem uma pré-checagem via
   * findByEmail mas dependem deste catch pra corrida concorrente).
   */
  create(input: CreateUserInput): Promise<User>
  /** Linka uma conta local existente a uma conta Google (GoogleLoginUseCase) — nunca cria usuário duplicado quando o e-mail já bate. */
  linkGoogleId(id: string, googleId: string): Promise<User>
  /** UpdateUserRoleUseCase — só chamado depois de validar a regra de self-demote no domain, nunca no controller. */
  updateRole(id: string, role: UserRole): Promise<User>
  /** UpdateUserProfileUseCase — só phone/gender (ver
   *  specs/escalacoes-whatsapp-notificacao.md, "Fora de escopo": nome/e-mail
   *  não são editáveis por esta rota). */
  updateProfile(id: string, input: UpdateUserProfileInput): Promise<User>
  /**
   * DeleteUserUseCase/ReactivateUserUseCase (ver
   * specs/exclusao-usuario-admin.md) — soft delete: nunca remove a linha,
   * só liga/desliga `isActive`. Guards de domínio (auto-exclusão, último
   * super_admin ativo, idempotência) vivem nos use cases, nunca aqui.
   */
  setActive(id: string, isActive: boolean): Promise<User>
  /** UpdateUserPasswordUseCase (ver specs/exclusao-completa-usuario.md) — só
   *  para a conta de OUTRO usuário, o guard de auto-alteração vive no use
   *  case, nunca aqui. `passwordHash` já vem hasheado (PasswordHasher). */
  updatePassword(id: string, passwordHash: string): Promise<User>
  /**
   * HardDeleteUserUseCase (ver specs/exclusao-completa-usuario.md) —
   * exclusão COMPLETA/irreversível: apaga PII (nunca a linha), marca
   * `deletedAt`. Distinto de `setActive` (soft delete reversível).
   */
  hardDelete(id: string, input: HardDeleteUserInput): Promise<User>
  touchLastLogin(id: string): Promise<void>
}

export interface CreateRefreshTokenInput {
  userId: string
  tokenHash: string
  expiresAt: Date
}

export interface RefreshTokenRepository {
  create(input: CreateRefreshTokenInput): Promise<RefreshToken>
  findByTokenHash(tokenHash: string): Promise<RefreshToken | null>
  /**
   * Revoga atomicamente (`UPDATE ... WHERE id = ? AND revoked = false`) e
   * devolve se esta chamada foi quem de fato revogou (`true`) ou se o token
   * já estava revogado por outra chamada concorrente (`false`) — ver
   * RefreshSessionUseCase. Nunca fazer "ler revoked, decidir, depois revogar"
   * em passos separados: duas requisições de refresh concorrentes com o
   * mesmo token (ex.: StrictMode do React chamando o efeito de boot duas
   * vezes) veriam ambas `revoked: false` na leitura e emitiriam dois tokens
   * novos, ou pior, uma delas dispararia `revokeAllForUser` derrubando o
   * token que a outra acabou de emitir legitimamente.
   */
  revokeIfActive(id: string): Promise<boolean>
  /** Usado quando um refresh token já revogado é reapresentado — indício de token roubado (ver RefreshSessionUseCase). */
  revokeAllForUser(userId: string): Promise<void>
}

export interface CreatePasswordResetTokenInput {
  userId: string
  tokenHash: string
  expiresAt: Date
}

/**
 * Fluxo "esqueci minha senha" (ver specs/esqueci-minha-senha.md).
 */
export interface PasswordResetTokenRepository {
  create(input: CreatePasswordResetTokenInput): Promise<PasswordResetToken>
  findByTokenHash(tokenHash: string): Promise<PasswordResetToken | null>
  /**
   * Consome atomicamente (`UPDATE ... WHERE id = ? AND used = false AND
   * expires_at > now()`) e devolve se esta chamada foi quem de fato
   * consumiu (`true`) — mesmo padrão de
   * `RefreshTokenRepository.revokeIfActive`. Nunca fazer "ler used/expiresAt,
   * decidir, depois marcar used" em passos separados: duas requisições de
   * reset concorrentes com o mesmo token veriam ambas `used: false` na
   * leitura e ambas trocariam a senha (ver ResetPasswordUseCase).
   */
  consumeIfActive(id: string): Promise<boolean>
  /** ForgotPasswordUseCase — invalida qualquer token anterior não usado do
   *  mesmo usuário antes de gerar um novo (nunca deixa 2 tokens válidos
   *  simultâneos para a mesma pessoa). */
  invalidateAllForUser(userId: string): Promise<void>
}

export interface CreateWebauthnCredentialInput {
  userId: string
  credentialId: string
  publicKey: string
  signCount: number
  transports: string[] | null
  label: string
}

/**
 * Login biométrico (WebAuthn/Passkeys) — ver specs/webauthn-biometric-login.md
 * e a skill webauthn-passkeys.
 */
export interface WebauthnCredentialRepository {
  create(input: CreateWebauthnCredentialInput): Promise<WebauthnCredential>
  findByCredentialId(credentialId: string): Promise<WebauthnCredential | null>
  /** Usado por ListWebauthnCredentialsUseCase e pelas telas de "Segurança" — sem paginação, mesmo espírito de `UserRepository.findAll`. */
  findByUserId(userId: string): Promise<WebauthnCredential[]>
  /** Chamado após toda autenticação bem-sucedida (ver VerifyWebauthnAuthenticationUseCase) — persiste o novo `signCount` e `lastUsedAt`. */
  updateSignCount(
    id: string,
    signCount: number,
    lastUsedAt: Date,
  ): Promise<WebauthnCredential>
  /**
   * DeleteWebauthnCredentialUseCase — a query já filtra por `id` E `userId`
   * (nunca só `id`) pra garantir, no próprio banco, que um usuário nunca
   * remove a credencial de outra pessoa (nem super_admin faz isso por outra
   * conta, ver a skill webauthn-passkeys). Devolve `false` se nada foi
   * encontrado pra essa combinação — mesmo padrão de
   * `RefreshTokenRepository.revokeIfActive`.
   */
  delete(id: string, userId: string): Promise<boolean>
}
