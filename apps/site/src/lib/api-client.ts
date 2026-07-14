import axios from 'axios'

import { getVisitorId } from './visitor-id'

/**
 * Instância única do cliente HTTP para a API pública. Sem auth — este app
 * só consome rotas públicas de leitura (`/posts`, `/carousel-images`) mais
 * as escritas anônimas de engajamento (curtir/comentar).
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
})

// Ver specs/visitor-identity.md — injeta o ID de visitante anônimo em toda
// chamada automaticamente, pra nenhuma chamada nova (tracking, curtir,
// comentar) esquecer de mandar o header manualmente. Exceção: chamadas via
// navigator.sendBeacon não passam por este interceptor (sendBeacon não
// aceita headers customizados) — ver specs/site-analytics-instrumentation.md.
apiClient.interceptors.request.use((config) => {
  config.headers['X-Visitor-Id'] = getVisitorId()
  return config
})
