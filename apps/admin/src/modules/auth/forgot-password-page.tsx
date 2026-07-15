import { zodResolver } from '@hookform/resolvers/zod'
import { type ForgotPasswordDto, forgotPasswordSchema } from '@imw/shared'
import { ArrowLeft, Mail, Send } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'

import { AuthBackgroundVideo } from './components/auth-background-video'
import { AuthButton } from './components/button'
import {
  AuthCard,
  AuthCardContent,
  AuthCardDescription,
  AuthCardHeader,
  AuthCardTitle,
} from './components/card'
import { AuthInput } from './components/input'
import { AuthLabel } from './components/label'
import { requestPasswordReset } from './password-reset-api'

/**
 * Arquivo NOVO, fora da Lista A da trava visual (ver specs/auth-visual-lock.md)
 * — compõe só os componentes `Auth*` já travados, sem inventar nada visual
 * novo, pra ficar indistinguível do resto do fluxo de auth.
 */
export function ForgotPasswordPage() {
  const [formError, setFormError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordDto>({
    resolver: zodResolver(forgotPasswordSchema),
  })

  const onSubmit = handleSubmit(async (data) => {
    setFormError(null)
    try {
      await requestPasswordReset(data.email)
      // Mensagem sempre genérica, exista ou não a conta — reforça no front
      // a mesma garantia de não-enumeração que o backend já implementa.
      setSubmitted(true)
    } catch {
      setFormError('Não foi possível enviar. Tente novamente em instantes.')
    }
  })

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-neutral-950 px-4">
      <AuthBackgroundVideo />

      <AuthCard className="relative w-full max-w-sm">
        <AuthCardHeader>
          <AuthCardTitle>Esqueci minha senha</AuthCardTitle>
          <AuthCardDescription>
            Informe o e-mail cadastrado — se ele existir, você vai receber um
            link para redefinir sua senha.
          </AuthCardDescription>
        </AuthCardHeader>

        <AuthCardContent>
          {submitted ? (
            <p className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/80">
              Se este e-mail estiver cadastrado, você vai receber um link para
              redefinir sua senha em instantes. Confira também a caixa de spam.
            </p>
          ) : (
            <form
              onSubmit={onSubmit}
              noValidate
              className="flex flex-col gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <AuthLabel htmlFor="email">E-mail</AuthLabel>
                <AuthInput
                  id="email"
                  type="email"
                  autoComplete="email"
                  icon={
                    <Mail size={16} strokeWidth={1.75} aria-hidden="true" />
                  }
                  {...register('email')}
                />
                {errors.email ? (
                  <p className="text-sm text-red-400">{errors.email.message}</p>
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
                <Send size={18} strokeWidth={1.75} aria-hidden="true" />
                {isSubmitting ? 'Enviando…' : 'Enviar link'}
              </AuthButton>
            </form>
          )}

          <Link
            to="/login"
            className="mt-4 inline-flex items-center gap-1.5 text-xs text-white/50 transition-colors hover:text-white/80"
          >
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
            Voltar para o login
          </Link>
        </AuthCardContent>
      </AuthCard>
    </div>
  )
}
