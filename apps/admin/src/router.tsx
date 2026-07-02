import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { DashboardLayout } from './components/layout/dashboard-layout'
import { useAuth } from './modules/auth/auth-context'
import { LoginPage } from './modules/auth/login-page'
import { RoleGuard } from './modules/auth/role-guard'
import { ContentPlaceholderPage } from './modules/content/content-page'
import { DashboardHomePage } from './pages/dashboard-home-page'

// `content_admin` nunca deve nem baixar o chunk do financeiro (Recharts é
// pesado) — ver .claude/skills/rbac-guard-checklist. `React.lazy` só dispara
// o `import()` quando o componente é de fato renderizado, e o `RoleGuard`
// abaixo faz um `return` antecipado (sem renderizar `children`) para quem
// não tem o role certo, então o import nunca chega a ser avaliado.
const FinanceiroPlaceholderPage = lazy(() => import('./modules/financeiro/financeiro-page'))

function RouteLoadingFallback() {
  return <div className="p-6 text-sm text-muted">Carregando…</div>
}

export function AppRouter() {
  const { status } = useAuth()

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        element={
          <RoleGuard allow={['content_admin', 'financial_manager', 'super_admin']}>
            <DashboardLayout />
          </RoleGuard>
        }
      >
        <Route path="/" element={<DashboardHomePage />} />

        <Route
          path="/conteudo"
          element={
            <RoleGuard allow={['content_admin', 'super_admin']}>
              <ContentPlaceholderPage />
            </RoleGuard>
          }
        />

        <Route
          path="/financeiro"
          element={
            <RoleGuard allow={['financial_manager', 'super_admin']}>
              <Suspense fallback={<RouteLoadingFallback />}>
                <FinanceiroPlaceholderPage />
              </Suspense>
            </RoleGuard>
          }
        />
      </Route>

      {/* Rota desconhecida ou sem permissão: dashboard se autenticado, login caso contrário. */}
      <Route path="*" element={<Navigate to={status === 'authenticated' ? '/' : '/login'} replace />} />
    </Routes>
  )
}
