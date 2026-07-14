import { useEffect } from 'react'

import { apiClient } from '../lib/api-client'

/**
 * Dispara POST /analytics/track uma vez no mount (ver
 * specs/site-analytics-instrumentation.md). `path: '/'` fixo — o site é uma
 * landing page única sem roteamento, não há path variável a rastrear ainda.
 * Fire-and-forget: falha de rede nunca deve aparecer pro visitante.
 */
export function usePageViewTracking(): void {
  useEffect(() => {
    apiClient.post('/analytics/track', { path: '/' }).catch(() => {})
  }, [])
}
