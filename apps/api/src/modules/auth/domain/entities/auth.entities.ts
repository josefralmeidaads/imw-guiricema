export type UserRole =
  'content_admin' | 'financial_manager' | 'super_admin' | 'user_music'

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
}

export interface RefreshToken {
  id: string
  userId: string
  tokenHash: string
  expiresAt: Date
  revoked: boolean
}
