import axios from 'axios'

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
