import type { LoginDto, RegisterUserDto, UserRole } from '@imw/shared'
import { toast } from '@imw/ui-kit'
import { startAuthentication } from '@simplewebauthn/browser'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  apiClient,
  setAccessTokenGetter,
  setSessionHandlers,
} from '../../lib/api-client'
import {
  fetchWebauthnAuthenticationOptions,
  verifyWebauthnAuthentication,
} from './webauthn-api'

export interface AuthUser {
  id: string
  name: string
  email: string
  // `null` = cadastro (local ou Google) ainda não aprovado por um
  // super_admin (ver specs/cadastro-usuario-google-oauth.md). Não é um bug do
  // backend fingir que não existe — o front precisa tratar esse estado em
  // todo lugar que hoje assume `UserRole` não-nulo (RoleGuard, DashboardLayout).
  role: UserRole | null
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
  registerLocal: (data: RegisterUserDto) => Promise<void>
  loginWithGoogle: (idToken: string) => Promise<void>
  /** Login biométrico (WebAuthn/Passkeys) — ver specs/webauthn-biometric-login.md e a skill webauthn-passkeys. Nunca substitui login/loginWithGoogle, é mais uma opção. */
  loginWithWebauthn: (email: string) => Promise<void>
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

  // Refresh automático em 401 (ver api-client.ts, "single-flight") — sem
  // isso, um access token vencido no MEIO de uma sessão (não só no boot)
  // deixava toda chamada subsequente falhando pra sempre, sem nunca
  // redirecionar pro login. `onSessionExpired` só limpa o estado local;
  // quem redireciona de fato é o `RoleGuard` já existente, reagindo a
  // `status === 'unauthenticated'` (ver role-guard.tsx).
  useEffect(() => {
    setSessionHandlers({
      onTokenRefreshed: (token) => setAccessToken(token),
      onSessionExpired: () => {
        setUser(null)
        setAccessToken(null)
        setStatus('unauthenticated')
        toast({
          variant: 'destructive',
          title: 'Sessão expirada',
          description: 'Faça login novamente para continuar.',
        })
      },
    })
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
    const { data } = await apiClient.post<AuthResponse>(
      '/auth/login',
      credentials,
    )
    setUser(data.user)
    setAccessToken(data.accessToken)
    setStatus('authenticated')
  }, [])

  // Mesmo shape de resposta de /auth/login (accessToken + cookie httpOnly de
  // refresh + user) — cadastro já deixa a pessoa logada, só que com
  // `role: null` (ver PendingApprovalPage).
  const registerLocal = useCallback(async (registerData: RegisterUserDto) => {
    const { data } = await apiClient.post<AuthResponse>(
      '/auth/register',
      registerData,
    )
    setUser(data.user)
    setAccessToken(data.accessToken)
    setStatus('authenticated')
  }, [])

  const loginWithGoogle = useCallback(async (idToken: string) => {
    const { data } = await apiClient.post<AuthResponse>('/auth/google', {
      idToken,
    })
    setUser(data.user)
    setAccessToken(data.accessToken)
    setStatus('authenticated')
  }, [])

  // Login biométrico (WebAuthn/Passkeys) — ver
  // specs/webauthn-biometric-login.md e a skill webauthn-passkeys. Mesmos 3
  // passos documentados na spec: challenge -> startAuthentication (aciona o
  // prompt nativo, digital/Face ID/Windows Hello) -> verify, terminando no
  // MESMO setUser/setAccessToken/setStatus de login/loginWithGoogle acima —
  // nunca duplicar essa lógica de sessão.
  const loginWithWebauthn = useCallback(async (email: string) => {
    const options = await fetchWebauthnAuthenticationOptions(email)
    const response = await startAuthentication({ optionsJSON: options })
    const data = await verifyWebauthnAuthentication(email, response)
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
    () => ({
      user,
      accessToken,
      status,
      login,
      registerLocal,
      loginWithGoogle,
      loginWithWebauthn,
      logout,
    }),
    [
      user,
      accessToken,
      status,
      login,
      registerLocal,
      loginWithGoogle,
      loginWithWebauthn,
      logout,
    ],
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
