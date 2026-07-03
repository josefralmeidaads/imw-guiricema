import { zodResolver } from '@hookform/resolvers/zod'
import { registerUserSchema, type RegisterUserDto } from '@imw/shared'
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from '@imw/ui-kit'
import axios from 'axios'
import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from './auth-context'
import { GoogleAuthButton } from './google-auth-button'

export function RegisterPage() {
  const { status, registerLocal } = useAuth()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterUserDto>({ resolver: zodResolver(registerUserSchema) })

  // Já autenticado (mesmo pendente, com role: null) não deve ver o cadastro
  // de novo — o RoleGuard já cuida de mandar quem tem role: null pra
  // /pendente, então "/" é sempre o destino certo daqui.
  if (status === 'authenticated') {
    return <Navigate to="/" replace />
  }

  const onSubmit = handleSubmit(async (data) => {
    setFormError(null)
    try {
      await registerLocal(data)
      navigate('/', { replace: true })
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        setFormError('Já existe uma conta com este e-mail.')
      } else {
        setFormError('Não foi possível criar a conta. Tente novamente em instantes.')
      }
    }
  })

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Criar conta</CardTitle>
          <CardDescription>
            Cadastre-se para solicitar acesso ao painel administrativo. Um administrador precisa aprovar sua
            conta antes que você consiga acessar qualquer módulo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">Nome</Label>
              <Input id="name" type="text" autoComplete="name" {...register('name')} />
              {errors.name ? <p className="text-sm text-danger">{errors.name.message}</p> : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" autoComplete="email" {...register('email')} />
              {errors.email ? <p className="text-sm text-danger">{errors.email.message}</p> : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Senha</Label>
              <Input id="password" type="password" autoComplete="new-password" {...register('password')} />
              {errors.password ? <p className="text-sm text-danger">{errors.password.message}</p> : null}
            </div>

            {formError ? (
              <p role="alert" className="text-sm text-danger">
                {formError}
              </p>
            ) : null}

            <Button type="submit" variant="secondary" disabled={isSubmitting} className="mt-1">
              <UserPlus size={18} strokeWidth={1.75} aria-hidden="true" />
              {isSubmitting ? 'Criando conta…' : 'Criar conta'}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
            <span className="h-px flex-1 bg-border" />
            ou
            <span className="h-px flex-1 bg-border" />
          </div>

          <GoogleAuthButton label="Cadastrar com Google" />

          <p className="mt-4 text-center text-sm text-muted">
            Já tem conta?{' '}
            <Link to="/login" className="font-medium text-ink underline underline-offset-2">
              Entrar
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
