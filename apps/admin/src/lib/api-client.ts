import axios, { type AxiosRequestConfig } from 'axios'

/**
 * Instância única do cliente HTTP do admin. `withCredentials: true` é
 * obrigatório para que o cookie httpOnly `refresh_token` seja enviado em
 * `/auth/refresh` e `/auth/logout` (ver specs/auth-rbac.md).
 *
 * O access token NUNCA fica em localStorage/sessionStorage (evita XSS) — ele
 * vive só em memória, dentro do `AuthContext`. Como este axios instance é
 * criado fora da árvore React, o `AuthProvider` injeta um "getter" mutável
 * (`setAccessTokenGetter`) que o interceptor de request consulta a cada call.
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
})

type AccessTokenGetter = () => string | null

let getAccessToken: AccessTokenGetter = () => null

/** Chamado pelo `AuthProvider` sempre que o access token em memória muda. */
export function setAccessTokenGetter(getter: AccessTokenGetter): void {
  getAccessToken = getter
}

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

/**
 * Rotas que nunca devem disparar o fluxo de refresh automático abaixo — um
 * 401 nelas já É o resultado final (credenciais erradas, refresh token
 * inválido/expirado, cadastro), nunca um access token vencido no meio de uma
 * sessão válida.
 */
const AUTH_ROUTES_WITHOUT_RETRY = [
  '/auth/refresh',
  '/auth/login',
  '/auth/register',
  '/auth/google',
  '/auth/logout',
  // Login biométrico (ver specs/webauthn-biometric-login.md) — rotas
  // PÚBLICAS chamadas antes de existir sessão; um 401 aqui (nenhuma
  // credencial cadastrada, challenge expirado, assinatura inválida) é o
  // resultado final da tentativa, nunca um access token vencido no meio de
  // uma sessão já autenticada (diferente de registration-options/
  // registration-verify, que exigem sessão e por isso NÃO entram nesta
  // lista — um 401 ali deve, sim, disparar o refresh automático).
  '/auth/webauthn/authentication-options',
  '/auth/webauthn/authentication-verify',
]

interface RetryableRequestConfig extends AxiosRequestConfig {
  _retry?: boolean
}

type TokenRefreshedHandler = (accessToken: string) => void
type SessionExpiredHandler = () => void

let onTokenRefreshed: TokenRefreshedHandler = () => {}
let onSessionExpired: SessionExpiredHandler = () => {}

/** Chamado pelo `AuthProvider` — ver auth-context.tsx, "refresh automático em 401". */
export function setSessionHandlers(handlers: {
  onTokenRefreshed: TokenRefreshedHandler
  onSessionExpired: SessionExpiredHandler
}): void {
  onTokenRefreshed = handlers.onTokenRefreshed
  onSessionExpired = handlers.onSessionExpired
}

/**
 * Aciona manualmente o MESMO fluxo de "sessão expirada" que o interceptor de
 * resposta abaixo usa em 401 (limpa `AuthProvider`, mostra o toast "Sessão
 * expirada", `RoleGuard` redireciona pro /login sozinho) — reaproveitado por
 * outros pontos do app que concluem, por conta própria, que a sessão não é
 * mais confiável, mesmo sem um 401 explícito. Hoje usado só por
 * `modules/whatsapp-web/hooks/use-whatsapp-web-status.ts` quando a
 * reconexão automática do WS de status esgota todas as tentativas (ver
 * `lib/whatsapp-web-socket.ts`, `onReconnectExhausted`). Nunca inventar um
 * fluxo de logout paralelo — sempre este mesmo caminho único.
 */
export function triggerSessionExpired(): void {
  onSessionExpired()
}

/**
 * "Single-flight": se várias chamadas tomarem 401 ao mesmo tempo (várias
 * seções da tela buscando dado em paralelo), só a PRIMEIRA dispara
 * `/auth/refresh` de verdade — as demais reaproveitam a mesma Promise em
 * andamento, em vez de rotacionar o refresh token várias vezes (que
 * invalidaria as chamadas concorrentes, ver comentário sobre rotação em
 * auth-context.tsx).
 */
let refreshPromise: Promise<string> | null = null

function requestNewAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post<{ accessToken: string }>(
        '/auth/refresh',
        {},
        {
          baseURL: import.meta.env.VITE_API_URL,
          withCredentials: true,
        },
      )
      .then((response) => response.data.accessToken)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

/**
 * Access token vive só em memória (nunca localStorage) e expira rápido — sem
 * este interceptor, qualquer chamada feita depois da expiração falhava com
 * 401 pra sempre (a única tentativa de refresh acontecia no boot do app, ver
 * `restoreSession` em auth-context.tsx). Aqui: 401 numa rota autenticada
 * tenta renovar o token UMA vez e reenvia a requisição original; se o
 * refresh também falhar (refresh token expirado/revogado), a sessão é
 * encerrada de verdade e `RoleGuard` redireciona pro /login sozinho (ver
 * role-guard.tsx, já reage a `status === 'unauthenticated'`).
 */
apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) {
      throw error
    }

    const config = error.config as RetryableRequestConfig | undefined
    const url = config?.url ?? ''
    const isAuthRoute = AUTH_ROUTES_WITHOUT_RETRY.some((route) =>
      url.includes(route),
    )
    if (!config || isAuthRoute || config._retry) {
      if (!isAuthRoute) onSessionExpired()
      throw error
    }

    config._retry = true
    try {
      const accessToken = await requestNewAccessToken()
      onTokenRefreshed(accessToken)
      config.headers = config.headers ?? {}
      config.headers.Authorization = `Bearer ${accessToken}`
      return apiClient(config)
    } catch (refreshError) {
      onSessionExpired()
      throw refreshError
    }
  },
)
