import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@imw/ui-kit'
import { Clock, LogOut } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'

import { useAuth } from './auth-context'

/**
 * Renderizada FORA do DashboardLayout (rota irmã em router.tsx, não filha) —
 * quem tem `role: null` nunca deve ver sidebar nem qualquer rota de módulo
 * (ver specs/cadastro-usuario-google-oauth.md). O `RoleGuard` já redireciona
 * pra cá automaticamente; esta página só cobre o caso de navegação direta.
 */
export function PendingApprovalPage() {
  const { status, user, logout } = useAuth()
  const navigate = useNavigate()

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace />
  }

  // Usuário já aprovado (role não-nulo) não tem motivo pra estar aqui.
  if (status === 'authenticated' && user?.role !== null) {
    return <Navigate to="/" replace />
  }

  const handleLogout = async (): Promise<void> => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4">
      {/* rounded-md explícito: preserva o radius original desta tela travada
          (specs/auth-visual-lock.md) mesmo com o default do Card (ui-kit)
          tendo mudado para rounded-xl na Fase 5.0 do redesign — ver
          specs/admin-redesign-fase-5-demais-paginas.md. */}
      <Card className="w-full max-w-sm rounded-md">
        <CardHeader>
          <Clock
            className="mb-2 h-9 w-9 text-muted"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <CardTitle>Conta aguardando aprovação</CardTitle>
          <CardDescription>
            {user ? `Olá, ${user.name}. ` : ''}
            Sua conta foi criada com sucesso, mas ainda não tem um perfil de
            acesso liberado. Um super-administrador precisa aprovar seu cadastro
            antes que você consiga acessar o painel.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="secondary"
            onClick={() => void handleLogout()}
            className="w-full"
          >
            <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
            Sair
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
