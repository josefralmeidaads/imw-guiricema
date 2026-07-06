import { LayoutDashboard } from 'lucide-react'

import { useAuth } from '../modules/auth/auth-context'

/** Dashboard "/" — acessível a qualquer role autenticado. Indicadores de
 * verdade chegam em uma rodada futura; por ora só valida sessão + shell. */
export function DashboardHomePage() {
  const { user } = useAuth()

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-md border border-border bg-surface p-6">
        <p className="text-sm text-muted">Bem-vindo(a),</p>
        <p className="text-lg font-semibold text-ink">{user?.name}</p>
      </div>

      <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-border bg-surface py-16 text-center">
        <LayoutDashboard
          size={34}
          strokeWidth={1.75}
          className="text-muted"
          aria-hidden="true"
        />
        <p className="max-w-sm text-sm text-muted">
          Indicadores gerais chegam em uma próxima etapa. Use o menu lateral
          para navegar pelos módulos liberados para o seu perfil.
        </p>
      </div>
    </div>
  )
}
