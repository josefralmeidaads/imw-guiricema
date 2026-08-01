import { z } from 'zod'

export const userRoleSchema = z.enum([
  'content_admin',
  'financial_manager',
  'super_admin',
  // Role de menor privilégio do sistema — acesso só ao menu Escalações
  // (submenu Mídia), ver specs/escalacoes-midia-rodizio.md.
  'user_music',
  // Escalações → Louvor (ver specs/escalacoes-louvor-rodizio.md). Gestor
  // isolado de Mídia: content_admin_louvor NÃO tem acesso a Mídia/posts/
  // carousel, e content_admin (Mídia) NÃO tem acesso a Louvor — só
  // super_admin acessa os dois. Os 2 roles de linha de frente abaixo são de
  // autovisualização só (leitura + download da própria escala), mesmo
  // espírito de `user_music`. "Ministrante" NÃO é um role — é uma marcação
  // combinável em cima de qualquer um deles (ver LouvorPersonCapability).
  //
  // `louvor_vocal` foi REMOVIDO em 2026-08-01 a pedido do usuário: na
  // prática a igreja só distingue "back vocal" na escala, o vocal principal
  // é a marcação de ministrante em cima do próprio back vocal. Quem já
  // estava cadastrado como `louvor_vocal` foi migrado pra
  // `louvor_back_vocal` (migration 1700000000028) — nunca reintroduzir esse
  // valor sem migrar os dados de volta.
  'content_admin_louvor',
  'louvor_back_vocal',
  'louvor_instrumental',
])
export type UserRole = z.infer<typeof userRoleSchema>

export const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(1, 'Senha é obrigatória'),
})
export type LoginDto = z.infer<typeof loginSchema>

// Formato armazenado (E.164 BR): +55 + DDD (2 dígitos) + 9 dígitos, sempre
// com o "9" do celular — ex. +5532998509807. O front converte a máscara
// (99) 9 9999-9999 pra este formato no submit (ver
// apps/admin/src/modules/users/lib/phone-mask.ts) — nunca duplicar essa
// regex lá, importar deste schema.
export const brazilianPhoneE164Schema = z
  .string()
  .regex(
    /^\+55\d{2}9\d{8}$/,
    'Telefone inválido — use o formato (99) 9 9999-9999',
  )
export type BrazilianPhoneE164 = z.infer<typeof brazilianPhoneE164Schema>

// Usado só pra escolher "meu querido"/"minha querida" no template da
// mensagem de WhatsApp da escala (ver specs/escalacoes-whatsapp-notificacao.md)
// — não é um dado de perfil amplo, é o mínimo necessário pra essa única
// funcionalidade.
export const userGenderSchema = z.enum(['masculino', 'feminino'])
export type UserGender = z.infer<typeof userGenderSchema>

export const createUserSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório'),
  email: z.string().email('E-mail inválido'),
  password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres'),
  role: userRoleSchema,
  // Opcionais — sem eles o cadastro funciona normalmente, só não é possível
  // mandar WhatsApp da escala pra essa pessoa (ver spec, "regra de skip").
  phone: brazilianPhoneE164Schema.optional(),
  gender: userGenderSchema.optional(),
})
export type CreateUserDto = z.infer<typeof createUserSchema>

// PATCH /admin/users/:id/profile — edição de telefone/gênero de um usuário
// já existente (só isso; nome/e-mail/role têm seus próprios fluxos, ver
// specs/escalacoes-whatsapp-notificacao.md, "Fora de escopo"). `null` limpa
// o campo.
export const updateUserProfileSchema = z.object({
  phone: brazilianPhoneE164Schema.nullable(),
  gender: userGenderSchema.nullable(),
})
export type UpdateUserProfileDto = z.infer<typeof updateUserProfileSchema>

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

// PATCH /admin/users/:id/password (ver specs/exclusao-completa-usuario.md) —
// super_admin define a senha nova de OUTRO usuário. Mesma regra de força de
// createUserSchema/registerUserSchema — nunca duplicar/reinventar aqui.
export const updateUserPasswordSchema = z.object({
  password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres'),
})
export type UpdateUserPasswordDto = z.infer<typeof updateUserPasswordSchema>

// POST /auth/forgot-password (ver specs/esqueci-minha-senha.md) — resposta
// HTTP é sempre idêntica exista ou não a conta com este e-mail (sem
// enumeração de e-mail), então este schema só valida formato, nunca
// existência.
export const forgotPasswordSchema = z.object({
  email: z.string().email('E-mail inválido'),
})
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>

// POST /auth/reset-password (ver specs/esqueci-minha-senha.md) — mesma
// regra de força de senha de registerUserSchema/updateUserPasswordSchema,
// nunca duplicar/reinventar aqui. `token` vem da query string do link de
// e-mail, repassado pelo front no body desta rota.
export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token é obrigatório'),
  password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres'),
})
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>
