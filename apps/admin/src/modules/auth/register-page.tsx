import { zodResolver } from '@hookform/resolvers/zod'
import { type RegisterUserDto, registerUserSchema } from '@imw/shared'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from '@imw/ui-kit'
import axios from 'axios'
import { UserPlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'

import { useAuth } from './auth-context'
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
    <div className="flex min-h-screen items-center justify-center bg-bg px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Criar conta</CardTitle>
          <CardDescription>
            Cadastre-se para solicitar acesso ao painel administrativo. Um
            administrador precisa aprovar sua conta antes que você consiga
            acessar qualquer módulo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">Nome</Label>
              <Input
                id="name"
                type="text"
                autoComplete="name"
                {...register('name')}
              />
              {errors.name ? (
                <p className="text-sm text-danger">{errors.name.message}</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                {...register('email')}
              />
              {errors.email ? (
                <p className="text-sm text-danger">{errors.email.message}</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                {...register('password')}
              />
              {errors.password ? (
                <p className="text-sm text-danger">{errors.password.message}</p>
              ) : null}
            </div>

            {formError ? (
              <p role="alert" className="text-sm text-danger">
                {formError}
              </p>
            ) : null}

            <Button
              type="submit"
              variant="secondary"
              disabled={isSubmitting}
              className="mt-1"
            >
              <UserPlus size={18} strokeWidth={1.75} aria-hidden="true" />
              {isSubmitting ? 'Criando conta…' : 'Criar conta'}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
            <span className="h-px flex-1 bg-border" />
            ou
            <span className="h-px flex-1 bg-border" />
          </div>

          <GoogleAuthButton
            label="Cadastrar com Google"
            onCredential={() => {
              justRegisteredRef.current = true
            }}
          />

          <p className="mt-4 text-center text-sm text-muted">
            Já tem conta?{' '}
            <Link
              to="/login"
              className="font-medium text-ink underline underline-offset-2"
            >
              Entrar
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
