import { zodResolver } from '@hookform/resolvers/zod'
import { resetPasswordSchema } from '@imw/shared'
import { KeyRound } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'
import { z } from 'zod'

import { AuthBackgroundVideo } from './components/auth-background-video'
import { AuthPasswordInput } from './components/auth-password-input'
import { AuthButton } from './components/button'
import {
  AuthCard,
  AuthCardContent,
  AuthCardDescription,
  AuthCardHeader,
  AuthCardTitle,
} from './components/card'
import { AuthLabel } from './components/label'
import { resetPassword } from './password-reset-api'

// `token` vem da URL (query string), não é digitado pelo usuário — o
// formulário só coleta senha + confirmação. Reaproveita a regra de força de
// `resetPasswordSchema` (fonte única em packages/shared), nunca reinventada.
const resetPasswordFormSchema = resetPasswordSchema
  .omit({ token: true })
  .extend({ confirmPassword: z.string().min(1, 'Confirme a senha') })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmPassword'],
  })

type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>

/**
 * Arquivo NOVO, fora da Lista A da trava visual (ver specs/auth-visual-lock.md)
 * — compõe só os componentes `Auth*` já travados.
 */
export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [formError, setFormError] = useState<string | null>(null)
  // Confirmação fica nesta própria tela (em vez de redirecionar com state
  // pro /login) pra não precisar de uma segunda alteração em login-page.tsx
  // — o único toque nesse arquivo travado é o link "Esqueci minha senha".
  const [succeeded, setSucceeded] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
  })

  const onSubmit = handleSubmit(async (data) => {
    if (!token) return
    setFormError(null)
    try {
      await resetPassword(token, data.password)
      setSucceeded(true)
    } catch {
      setFormError('Link inválido ou expirado. Solicite um novo.')
    }
  })

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-neutral-950 px-4">
      <AuthBackgroundVideo />

      <AuthCard className="relative w-full max-w-sm">
        <AuthCardHeader>
          <AuthCardTitle>Redefinir senha</AuthCardTitle>
          <AuthCardDescription>
            Escolha uma nova senha para sua conta.
          </AuthCardDescription>
        </AuthCardHeader>

        <AuthCardContent>
          {succeeded ? (
            <div className="flex flex-col gap-3">
              <p className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/80">
                Senha redefinida com sucesso! Você já pode entrar com a nova
                senha.
              </p>
              <Link
                to="/login"
                className="text-xs text-white/50 transition-colors hover:text-white/80"
              >
                Ir para o login
              </Link>
            </div>
          ) : !token ? (
            <div className="flex flex-col gap-3">
              <p className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/80">
                Link inválido ou incompleto. Solicite um novo link de
                redefinição.
              </p>
              <Link
                to="/esqueci-senha"
                className="text-xs text-white/50 transition-colors hover:text-white/80"
              >
                Solicitar novo link
              </Link>
            </div>
          ) : (
            <form
              onSubmit={onSubmit}
              noValidate
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <AuthLabel htmlFor="password">Nova senha</AuthLabel>
                <AuthPasswordInput
                  id="password"
                  autoComplete="new-password"
                  {...register('password')}
                />
                {errors.password ? (
                  <p className="text-sm text-red-400">
                    {errors.password.message}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <AuthLabel htmlFor="confirmPassword">
                  Confirme a nova senha
                </AuthLabel>
                <AuthPasswordInput
                  id="confirmPassword"
                  autoComplete="new-password"
                  {...register('confirmPassword')}
                />
                {errors.confirmPassword ? (
                  <p className="text-sm text-red-400">
                    {errors.confirmPassword.message}
                  </p>
                ) : null}
              </div>

              {formError ? (
                <p role="alert" className="text-sm text-red-400">
                  {formError}
                </p>
              ) : null}

              <AuthButton
                type="submit"
                disabled={isSubmitting}
                className="mt-1"
              >
                <KeyRound size={18} strokeWidth={1.75} aria-hidden="true" />
                {isSubmitting ? 'Salvando…' : 'Salvar nova senha'}
              </AuthButton>
            </form>
          )}
        </AuthCardContent>
      </AuthCard>
    </div>
  )
}
