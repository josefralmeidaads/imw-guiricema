import { Skeleton, Toaster, TooltipProvider } from '@imw/ui-kit'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'

import { AuthProvider, useAuth } from './modules/auth/auth-context'
import { AppRouter } from './router'
import { store } from './store'

function FullScreenLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg">
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-md border border-border bg-surface p-6 shadow-sm">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    </div>
  )
}

function AppShell() {
  const { status } = useAuth()

  // Enquanto a sessão está sendo restaurada via refresh token, mostra um
  // skeleton em vez de piscar a tela de login (ver CLAUDE.md raiz, "Estados
  // de UI obrigatórios").
  if (status === 'loading') {
    return <FullScreenLoading />
  }

  return <AppRouter />
}

export function App() {
  return (
    <Provider store={store}>
      <TooltipProvider delayDuration={300}>
        <BrowserRouter>
          <AuthProvider>
            <AppShell />
          </AuthProvider>
          <Toaster />
        </BrowserRouter>
      </TooltipProvider>
    </Provider>
  )
}
