import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { DashboardLayout } from './components/layout/dashboard-layout'
import { useAuth } from './modules/auth/auth-context'
import { ForgotPasswordPage } from './modules/auth/forgot-password-page'
import { LoginPage } from './modules/auth/login-page'
import { PendingApprovalPage } from './modules/auth/pending-approval-page'
import { RegisterPage } from './modules/auth/register-page'
import { ResetPasswordPage } from './modules/auth/reset-password-page'
import { RoleGuard } from './modules/auth/role-guard'
import { SecurityPage } from './modules/auth/security-page'
import { ContentPage } from './modules/content/content-page'
import { UsersPage } from './modules/users/users-page'
import { DashboardHomePage } from './pages/dashboard-home-page'

// `content_admin` nunca deve nem baixar o chunk do financeiro (Recharts é
// pesado) — ver .claude/skills/rbac-guard-checklist. `React.lazy` só dispara
// o `import()` quando o componente é de fato renderizado, e o `RoleGuard`
// abaixo faz um `return` antecipado (sem renderizar `children`) para quem
// não tem o role certo, então o import nunca chega a ser avaliado.
const FinanceiroPlaceholderPage = lazy(
  () => import('./modules/financeiro/financeiro-page'),
)

// `content_admin`/`financial_manager`/`user_music` nunca devem baixar o
// chunk de analytics (Recharts é pesado, mesmo raciocínio do financeiro
// acima) — só `super_admin` passa no `RoleGuard` abaixo, e o `React.lazy`
// só dispara o `import()` quando o componente é de fato renderizado.
const AnalyticsPage = lazy(() => import('./modules/analytics/analytics-page'))

// `content_admin`/`super_admin` só chega aqui pelo `RoleGuard` abaixo — o
// chunk (incluindo o QR/pareamento do WhatsApp, mesmo raciocínio de
// Financeiro/Analytics acima) só baixa quando a rota é de fato renderizada.
const AgendaIaPage = lazy(() =>
  import('./modules/agenda-ia/agenda-ia-page').then((module) => ({
    default: module.AgendaIaPage,
  })),
)

const MidiaSchedulePage = lazy(
  () => import('./modules/escalacoes/midia-schedule-page'),
)
const LouvorSchedulePage = lazy(
  () => import('./modules/escalacoes/louvor-schedule-page'),
)

function RouteLoadingFallback() {
  return <div className="p-6 text-sm text-muted">Carregando…</div>
}

export function AppRouter() {
  const { status } = useAuth()

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/cadastro" element={<RegisterPage />} />
      <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
      <Route path="/redefinir-senha" element={<ResetPasswordPage />} />

      {/* Rota irmã do DashboardLayout (não filha) — quem tem role: null nunca
          deve ver sidebar nem qualquer rota de módulo (ver
          specs/cadastro-usuario-google-oauth.md). RoleGuard redireciona pra cá
          automaticamente; não precisa de guard extra aqui. */}
      <Route path="/pendente" element={<PendingApprovalPage />} />

      <Route
        element={
          <RoleGuard
            allow={[
              'content_admin',
              'financial_manager',
              'super_admin',
              'user_music',
              // Roles de Louvor (ver specs/escalacoes-louvor-rodizio.md) --
              // precisam passar por este guard de nível de rota (que envolve
              // o DashboardLayout inteiro) antes mesmo de chegar no
              // RoleGuard aninhado de `/escalacoes/louvor` abaixo.
              'content_admin_louvor',
              'louvor_vocal',
              'louvor_back_vocal',
              'louvor_instrumental',
            ]}
          >
            <DashboardLayout />
          </RoleGuard>
        }
      >
        <Route path="/" element={<DashboardHomePage />} />

        {/* Segurança (login biométrico/Passkeys) — acessível a QUALQUER role
            autenticado, sem RoleGuard extra (mesmo espírito de "/", cada
            pessoa só mexe nas próprias credenciais, ver
            specs/webauthn-biometric-login.md). */}
        <Route path="/seguranca" element={<SecurityPage />} />

        <Route
          path="/conteudo"
          element={
            <RoleGuard allow={['content_admin', 'super_admin']}>
              <ContentPage />
            </RoleGuard>
          }
        />

        <Route
          path="/agenda-ia"
          element={
            <RoleGuard allow={['content_admin', 'super_admin']}>
              <Suspense fallback={<RouteLoadingFallback />}>
                <AgendaIaPage />
              </Suspense>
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

        <Route
          path="/usuarios"
          element={
            <RoleGuard allow={['super_admin']}>
              <UsersPage />
            </RoleGuard>
          }
        />

        <Route
          path="/analytics"
          element={
            <RoleGuard allow={['super_admin']}>
              <Suspense fallback={<RouteLoadingFallback />}>
                <AnalyticsPage />
              </Suspense>
            </RoleGuard>
          }
        />

        <Route
          path="/escalacoes/midia"
          element={
            <RoleGuard allow={['content_admin', 'super_admin', 'user_music']}>
              <Suspense fallback={<RouteLoadingFallback />}>
                <MidiaSchedulePage />
              </Suspense>
            </RoleGuard>
          }
        />

        <Route
          path="/escalacoes/louvor"
          element={
            <RoleGuard
              allow={[
                'content_admin_louvor',
                'super_admin',
                'louvor_vocal',
                'louvor_back_vocal',
                'louvor_instrumental',
              ]}
            >
              <Suspense fallback={<RouteLoadingFallback />}>
                <LouvorSchedulePage />
              </Suspense>
            </RoleGuard>
          }
        />
      </Route>

      {/* Rota desconhecida ou sem permissão: dashboard se autenticado, login caso contrário. */}
      <Route
        path="*"
        element={
          <Navigate to={status === 'authenticated' ? '/' : '/login'} replace />
        }
      />
    </Routes>
  )
}
