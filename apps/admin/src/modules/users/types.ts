import type { UserGender, UserRole } from '@imw/shared'

/**
 * Formato de resposta de `GET /admin/users` (ver
 * specs/cadastro-usuario-google-oauth.md) — todos os campos de `User` exceto
 * `passwordHash`. Não duplica schema Zod (é payload de LEITURA, mesma
 * convenção de PostDto em modules/content/types.ts): `role: null` é o estado
 * "pendente", aguardando um super_admin atribuir um dos três roles reais.
 */
export interface AdminUserDto {
  id: string
  name: string
  email: string
  googleId: string | null
  role: UserRole | null
  isActive: boolean
  lastLoginAt: string | null
  // E.164 BR — ver specs/escalacoes-whatsapp-notificacao.md.
  phone: string | null
  gender: UserGender | null
}
