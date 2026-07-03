import { z } from 'zod'

export const userRoleSchema = z.enum(['content_admin', 'financial_manager', 'super_admin'])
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

// Usuário novo via Google OAuth entra sem role — só um super_admin promove
// depois (ver specs/auth-rbac.md), daí este schema ser separado da criação.
export const updateUserRoleSchema = z.object({
  role: userRoleSchema,
})
export type UpdateUserRoleDto = z.infer<typeof updateUserRoleSchema>
