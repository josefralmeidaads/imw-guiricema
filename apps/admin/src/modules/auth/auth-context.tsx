import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { LoginDto, UserRole } from '@imw/shared'
import { apiClient, setAccessTokenGetter } from '../../lib/api-client'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
}

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

interface AuthResponse {
  accessToken: string
  user: AuthUser
}

interface AuthContextValue {
  user: AuthUser | null
  accessToken: string | null
  status: AuthStatus
  login: (credentials: LoginDto) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  // O axios instance vive fora do React — expomos sempre o valor mais recente
  // do token via ref para o interceptor de `api-client.ts` ler sem precisar
  // de contexto (ver comentário em api-client.ts).
  const accessTokenRef = useRef<string | null>(null)
  accessTokenRef.current = accessToken

  useEffect(() => {
    setAccessTokenGetter(() => accessTokenRef.current)
  }, [])

  // No mount: tenta restaurar a sessão a partir do refresh token (cookie
  // httpOnly). 401 aqui é o caminho normal de "ninguém logado ainda", não um
  // erro para mostrar ao usuário (ver specs/auth-rbac.md).
  //
  // Guard com ref (não só a limpeza padrão de efeito): `/auth/refresh` ROTACIONA
  // o token a cada chamada (ver refresh-session.use-case.ts), então não é
  // idempotente. Em dev, o StrictMode do React invoca este efeito duas vezes
  // ao montar — sem este guard, duas requisições reais e concorrentes saem
  // pro backend, e a segunda (usando o cookie antigo, já rotacionado pela
  // primeira) é lida como reuso de token roubado, derrubando a sessão que a
  // primeira acabara de criar. O guard garante só UMA chamada de verdade por
  // boot do app; a árvore de auth nunca desmonta de verdade durante a vida do
  // app, então não precisamos de lógica de cancelamento aqui.
  const hasStartedRestoreRef = useRef(false)
  useEffect(() => {
    if (hasStartedRestoreRef.current) return
    hasStartedRestoreRef.current = true

    async function restoreSession(): Promise<void> {
      try {
        const { data } = await apiClient.post<AuthResponse>('/auth/refresh')
        setUser(data.user)
        setAccessToken(data.accessToken)
        setStatus('authenticated')
      } catch {
        setUser(null)
        setAccessToken(null)
        setStatus('unauthenticated')
      }
    }

    void restoreSession()
  }, [])

  const login = useCallback(async (credentials: LoginDto) => {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', credentials)
    setUser(data.user)
    setAccessToken(data.accessToken)
    setStatus('authenticated')
  }, [])

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout')
    } catch {
      // Mesmo se a call falhar (rede fora do ar, sessão já expirada), o
      // estado local precisa ser limpo do mesmo jeito.
    } finally {
      setUser(null)
      setAccessToken(null)
      setStatus('unauthenticated')
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, accessToken, status, login, logout }),
    [user, accessToken, status, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/** Único Context real do app (ver apps/admin/CLAUDE.md) — qualquer outro
 * estado compartilhado vai para Zustand ou Redux, não para mais um Context. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth precisa ser usado dentro de <AuthProvider>')
  }
  return ctx
}
