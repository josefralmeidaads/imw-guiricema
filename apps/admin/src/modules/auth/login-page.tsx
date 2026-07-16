import { zodResolver } from '@hookform/resolvers/zod'
import { type LoginDto, loginSchema } from '@imw/shared'
import axios from 'axios'
import { Fingerprint, LogIn, Mail } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from './auth-context'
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
import { ChurchCrestIcon } from './components/church-crest-icon'
import { AuthInput } from './components/input'
import { AuthLabel } from './components/label'
import { GoogleAuthButton } from './google-auth-button'
import { useWebauthnAvailability } from './use-webauthn-availability'

// window.PublicKeyCredential existe = o navegador suporta WebAuthn (ver
// specs/webauthn-biometric-login.md, "Fluxo de login") — não há polyfill
// nem fallback, é uma checagem de capacidade nativa do navegador.
const supportsWebauthn =
  typeof window !== 'undefined' && 'PublicKeyCredential' in window

interface LoginRedirectState {
  from?: string
  /** Setado pela RegisterPage após cadastro bem-sucedido (ver register-page.tsx). */
  registered?: boolean
}

export function LoginPage() {
  const { status, login, loginWithWebauthn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [formError, setFormError] = useState<string | null>(null)
  const [isAuthenticatingWithBiometrics, setIsAuthenticatingWithBiometrics] =
    useState(false)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginDto>({ resolver: zodResolver(loginSchema) })

  const email = watch('email') ?? ''
  const webauthnAvailable = useWebauthnAvailability(email, supportsWebauthn)

  const redirectState = location.state as LoginRedirectState | null

  // Já autenticado (ex.: sessão restaurada via refresh token) não deve ver
  // a tela de login — manda direto pro dashboard.
  if (status === 'authenticated') {
    return <Navigate to="/" replace />
  }

  const onSubmit = handleSubmit(async (data) => {
    setFormError(null)
    try {
      await login(data)
      navigate(redirectState?.from ?? '/', { replace: true })
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        setFormError('E-mail ou senha inválidos.')
      } else {
        setFormError('Não foi possível entrar. Tente novamente em instantes.')
      }
    }
  })

  // Método A MAIS, nunca substitui o formulário de senha (ver
  // specs/webauthn-biometric-login.md e a skill webauthn-passkeys).
  const handleWebauthnLogin = async (): Promise<void> => {
    setFormError(null)
    setIsAuthenticatingWithBiometrics(true)
    try {
      await loginWithWebauthn(email.trim())
      navigate(redirectState?.from ?? '/', { replace: true })
    } catch {
      setFormError(
        'Não foi possível entrar com biometria. Tente novamente ou use e-mail e senha.',
      )
    } finally {
      setIsAuthenticatingWithBiometrics(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-neutral-950 px-4">
      <AuthBackgroundVideo />

      <AuthCard className="relative w-full max-w-sm">
        <div className="px-8 pt-8">
          <div className="inline-flex rounded-full border border-white/10 bg-white/5 p-1 text-sm font-medium">
            <span className="rounded-full bg-white/10 px-4 py-1.5 text-white">
              Entrar
            </span>
            <Link
              to="/cadastro"
              className="rounded-full px-4 py-1.5 text-white/50 transition-colors hover:text-white/80"
            >
              Cadastre-se
            </Link>
          </div>
        </div>

        <AuthCardHeader>
          <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/5">
            <ChurchCrestIcon className="h-6 w-6 text-[#f7c96b]" />
          </span>
          <AuthCardTitle>IMW Guiricema</AuthCardTitle>
          <AuthCardDescription>
            Entre com sua conta para acessar o painel administrativo.
          </AuthCardDescription>
        </AuthCardHeader>

        <AuthCardContent>
          {redirectState?.registered ? (
            <p className="mb-4 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/80">
              Conta criada com sucesso! Entre com suas credenciais para
              continuar — um administrador ainda precisa aprovar seu acesso.
            </p>
          ) : null}

          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <AuthLabel htmlFor="email">E-mail</AuthLabel>
              <AuthInput
                id="email"
                type="email"
                autoComplete="email"
                icon={<Mail size={16} strokeWidth={1.75} aria-hidden="true" />}
                {...register('email')}
              />
              {errors.email ? (
                <p className="text-sm text-red-400">{errors.email.message}</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <AuthLabel htmlFor="password">Senha</AuthLabel>
                <Link
                  to="/esqueci-senha"
                  className="text-xs text-white/50 transition-colors hover:text-white/80"
                >
                  Esqueci minha senha
                </Link>
              </div>
              <AuthPasswordInput
                id="password"
                autoComplete="current-password"
                {...register('password')}
              />
              {errors.password ? (
                <p className="text-sm text-red-400">
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            {formError ? (
              <p role="alert" className="text-sm text-red-400">
                {formError}
              </p>
            ) : null}

            <AuthButton type="submit" disabled={isSubmitting} className="mt-1">
              <LogIn size={18} strokeWidth={1.75} aria-hidden="true" />
              {isSubmitting ? 'Entrando…' : 'Entrar'}
            </AuthButton>

            {webauthnAvailable ? (
              <button
                type="button"
                disabled={isAuthenticatingWithBiometrics}
                onClick={() => void handleWebauthnLogin()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 disabled:pointer-events-none disabled:opacity-50"
              >
                <Fingerprint size={18} strokeWidth={1.75} aria-hidden="true" />
                {isAuthenticatingWithBiometrics
                  ? 'Verificando…'
                  : 'Entrar com biometria'}
              </button>
            ) : null}
          </form>

          <div className="my-4 flex items-center gap-3 text-xs uppercase tracking-wide text-white/40">
            <span className="h-px flex-1 bg-white/10" />
            ou entre com
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <GoogleAuthButton label="Entrar com Google" theme="glass" />
        </AuthCardContent>
      </AuthCard>
    </div>
  )
}
