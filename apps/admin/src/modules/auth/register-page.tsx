import { zodResolver } from '@hookform/resolvers/zod'
import { type RegisterUserDto, registerUserSchema } from '@imw/shared'
import axios from 'axios'
import { Mail, User, UserPlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'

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

export function RegisterPage() {
  const { status, registerLocal, logout } = useAuth()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterUserDto>({ resolver: zodResolver(registerUserSchema) })

  // Cadastro (local ou Google) deixa a sessão autenticada por baixo dos panos
  // (mesmo shape de resposta do login), mas não queremos manter essa sessão:
  // o usuário deve ver a confirmação e entrar de propósito depois (ver
  // specs/criacao-usuarios-admin.md). `justRegisteredRef` marca que a
  // transição pra "authenticated" foi causada por uma submissão NESTA
  // página — distingue de uma sessão pré-existente restaurada ao montar
  // (ex.: alguém navega direto pra /cadastro já logado), caso em que o early
  // return abaixo deve mandar pra "/" normalmente, sem deslogar ninguém.
  const justRegisteredRef = useRef(false)

  useEffect(() => {
    if (status !== 'authenticated' || !justRegisteredRef.current) return
    justRegisteredRef.current = false
    void logout().then(() =>
      navigate('/login', { replace: true, state: { registered: true } }),
    )
  }, [status, logout, navigate])

  if (status === 'authenticated' && !justRegisteredRef.current) {
    return <Navigate to="/" replace />
  }

  const onSubmit = handleSubmit(async (data) => {
    setFormError(null)
    try {
      justRegisteredRef.current = true
      await registerLocal(data)
      // Redirecionamento acontece no efeito acima, assim que `status` virar
      // "authenticated" (o logout precisa terminar antes de navegar).
    } catch (error) {
      justRegisteredRef.current = false
      if (!axios.isAxiosError(error)) {
        setFormError(
          'Não foi possível criar a conta. Tente novamente em instantes.',
        )
      } else if (!error.response) {
        setFormError(
          'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.',
        )
      } else if (error.response.status === 409) {
        setFormError(
          'Já existe uma conta com este e-mail. Tente entrar em vez de cadastrar.',
        )
      } else if (error.response.status === 429) {
        setFormError(
          'Muitas tentativas seguidas. Aguarde um instante e tente novamente.',
        )
      } else {
        setFormError(
          'Não foi possível criar a conta. Tente novamente em instantes.',
        )
      }
    }
  })

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-neutral-950 px-4">
      <AuthBackgroundVideo />

      <AuthCard className="relative w-full max-w-sm">
        <div className="px-8 pt-8">
          <div className="inline-flex rounded-full border border-white/10 bg-white/5 p-1 text-sm font-medium">
            <Link
              to="/login"
              className="rounded-full px-4 py-1.5 text-white/50 transition-colors hover:text-white/80"
            >
              Entrar
            </Link>
            <span className="rounded-full bg-white/10 px-4 py-1.5 text-white">
              Cadastre-se
            </span>
          </div>
        </div>

        <AuthCardHeader>
          <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/5">
            <ChurchCrestIcon className="h-6 w-6 text-[#f7c96b]" />
          </span>
          <AuthCardTitle>Criar conta</AuthCardTitle>
          <AuthCardDescription>
            Cadastre-se para solicitar acesso ao painel administrativo. Um
            administrador precisa aprovar sua conta antes que você consiga
            acessar qualquer módulo.
          </AuthCardDescription>
        </AuthCardHeader>

        <AuthCardContent>
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <AuthLabel htmlFor="name">Nome</AuthLabel>
              <AuthInput
                id="name"
                type="text"
                autoComplete="name"
                icon={<User size={16} strokeWidth={1.75} aria-hidden="true" />}
                {...register('name')}
              />
              {errors.name ? (
                <p className="text-sm text-red-400">{errors.name.message}</p>
              ) : null}
            </div>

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
              <AuthLabel htmlFor="password">Senha</AuthLabel>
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

            {formError ? (
              <p role="alert" className="text-sm text-red-400">
                {formError}
              </p>
            ) : null}

            <AuthButton type="submit" disabled={isSubmitting} className="mt-1">
              <UserPlus size={18} strokeWidth={1.75} aria-hidden="true" />
              {isSubmitting ? 'Criando conta…' : 'Criar conta'}
            </AuthButton>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs uppercase tracking-wide text-white/40">
            <span className="h-px flex-1 bg-white/10" />
            ou entre com
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <GoogleAuthButton
            label="Cadastrar com Google"
            theme="glass"
            onCredential={() => {
              justRegisteredRef.current = true
            }}
          />
        </AuthCardContent>
      </AuthCard>
    </div>
  )
}
