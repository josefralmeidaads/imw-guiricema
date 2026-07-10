import { z } from 'zod'

export const userRoleSchema = z.enum([
  'content_admin',
  'financial_manager',
  'super_admin',
  // Role de menor privilégio do sistema — acesso só ao menu Escalações
  // (submenu Mídia), ver specs/escalacoes-midia-rodizio.md.
  'user_music',
])
export type UserRole = z.infer<typeof userRoleSchema>

export const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(1, 'Senha é obrigatória'),
})
export type LoginDto = z.infer<typeof loginSchema>

export const createUserSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório'),
  email: z.string().email('E-mail inválido'),
  password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres'),
  role: userRoleSchema,
})
export type CreateUserDto = z.infer<typeof createUserSchema>

// Cadastro público (POST /auth/register, ver
// specs/cadastro-usuario-google-oauth.md) — mesmos campos/regras de
// createUserSchema, mas SEM `role`: nunca aceitar role vindo do cliente numa
// rota pública. Usuário nasce sempre com role: null ("pendente"), atribuído
// depois por um super_admin via updateUserRoleSchema.
export const registerUserSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório'),
  email: z.string().email('E-mail inválido'),
  password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres'),
})
export type RegisterUserDto = z.infer<typeof registerUserSchema>

// POST /auth/google (ver specs/cadastro-usuario-google-oauth.md) — o front
// manda só o idToken do Google Identity Services; o backend verifica a
// assinatura com google-auth-library antes de confiar em qualquer claim.
export const googleLoginSchema = z.object({
  idToken: z.string().min(1, 'idToken é obrigatório'),
})
export type GoogleLoginDto = z.infer<typeof googleLoginSchema>

// Usuário novo via Google OAuth entra sem role — só um super_admin promove
// depois (ver specs/auth-rbac.md), daí este schema ser separado da criação.
export const updateUserRoleSchema = z.object({
  role: userRoleSchema,
})
export type UpdateUserRoleDto = z.infer<typeof updateUserRoleSchema>
