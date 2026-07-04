import { zodResolver } from '@hookform/resolvers/zod'
import { type LoginDto, loginSchema } from '@imw/shared'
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
import { LogIn } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from './auth-context'
import { GoogleAuthButton } from './google-auth-button'

interface LoginRedirectState {
  from?: string
  /** Setado pela RegisterPage após cadastro bem-sucedido (ver register-page.tsx). */
  registered?: boolean
}

export function LoginPage() {
  const { status, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginDto>({ resolver: zodResolver(loginSchema) })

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

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>IMW Guiricema</CardTitle>
          <CardDescription>
            Entre com sua conta para acessar o painel administrativo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {redirectState?.registered ? (
            <p className="mb-4 rounded-sm border border-border bg-subtle px-3 py-2 text-sm text-ink">
              Conta criada com sucesso! Entre com suas credenciais para
              continuar — um administrador ainda precisa aprovar seu acesso.
            </p>
          ) : null}
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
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
                autoComplete="current-password"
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
              <LogIn size={18} strokeWidth={1.75} aria-hidden="true" />
              {isSubmitting ? 'Entrando…' : 'Entrar'}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
            <span className="h-px flex-1 bg-border" />
            ou
            <span className="h-px flex-1 bg-border" />
          </div>

          <GoogleAuthButton label="Entrar com Google" />

          <p className="mt-4 text-center text-sm text-muted">
            Não tem conta?{' '}
            <Link
              to="/cadastro"
              className="font-medium text-ink underline underline-offset-2"
            >
              Cadastre-se
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
