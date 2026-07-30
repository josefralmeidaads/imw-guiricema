export type UserRole =
  | 'content_admin'
  | 'financial_manager'
  | 'super_admin'
  | 'user_music'
  // Escalações → Louvor (ver specs/escalacoes-louvor-rodizio.md) — mesmo
  // union espelhado em packages/shared/schemas/user.ts, ver comentário lá.
  | 'content_admin_louvor'
  | 'louvor_vocal'
  | 'louvor_back_vocal'
  | 'louvor_instrumental'

export type UserGender = 'masculino' | 'feminino'

export interface User {
  id: string
  name: string
  email: string
  passwordHash: string | null
  googleId: string | null
  // null = usuário novo via Google OAuth, ainda sem role atribuído por um
  // super_admin (ver specs/auth-rbac.md)
  role: UserRole | null
  isActive: boolean
  lastLoginAt: Date | null
  // E.164 BR (+55DDD9XXXXXXXX). Opcional — ver
  // specs/escalacoes-whatsapp-notificacao.md, "Campos novos em User".
  phone: string | null
  gender: UserGender | null
  // Exclusão COMPLETA/irreversível (ver specs/exclusao-completa-usuario.md) —
  // distinto de `isActive` (soft delete reversível, specs/exclusao-usuario-admin.md).
  deletedAt: Date | null
}

export interface RefreshToken {
  id: string
  userId: string
  tokenHash: string
  expiresAt: Date
  revoked: boolean
}

/**
 * Token de uso único do fluxo "esqueci minha senha" (ver
 * specs/esqueci-minha-senha.md). Mesmo racional de `RefreshToken`: só o
 * hash (sha256) existe fora da memória do processo que gerou o token —
 * `tokenHash` nunca é o valor bruto enviado por e-mail.
 */
export interface PasswordResetToken {
  id: string
  userId: string
  tokenHash: string
  expiresAt: Date
  used: boolean
  createdAt: Date
}

/**
 * Login biométrico (WebAuthn/Passkeys) — ver specs/webauthn-biometric-login.md
 * e a skill webauthn-passkeys. Cada credencial pertence a um usuário e a um
 * dispositivo/navegador específico (um usuário pode ter várias).
 * `credentialId`/`publicKey` são armazenados como string base64url (mesma
 * representação usada por @simplewebauthn/server) — nunca reimplementar a
 * codificação na mão fora do repositório de infra.
 */
export interface WebauthnCredential {
  id: string
  userId: string
  credentialId: string
  publicKey: string
  signCount: number
  transports: string[] | null
  label: string
  createdAt: Date
  lastUsedAt: Date | null
}
