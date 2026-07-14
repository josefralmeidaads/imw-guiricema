import { useEffect } from 'react'

/**
 * Beacon de tempo em página (ver specs/site-analytics-instrumentation.md).
 * Dispara via `navigator.sendBeacon` em `visibilitychange`/`beforeunload` —
 * mais confiável que um POST comum nesse momento (o navegador pode matar a
 * aba antes de uma requisição normal terminar).
 *
 * `sendBeacon` não aceita headers customizados, então esta é a única
 * chamada do site que não passa pelo interceptor de `X-Visitor-Id`
 * (ver apps/site/src/lib/api-client.ts) — sem problema pra contagem de
 * visitantes únicos, que já é capturada pelo pageview do mount
 * (`use-page-view-tracking.ts`), disparado via Axios com o header presente.
 */
export function useTimeOnPageBeacon(): void {
  useEffect(() => {
    const mountedAt = Date.now()

    function sendBeacon() {
      const timeSeconds = Math.round((Date.now() - mountedAt) / 1000)
      if (timeSeconds <= 0) return

      const payload = JSON.stringify({ path: '/', timeSeconds })
      const blob = new Blob([payload], { type: 'application/json' })
      navigator.sendBeacon(
        `${import.meta.env.VITE_API_URL}/analytics/track`,
        blob,
      )
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'hidden') sendBeacon()
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('beforeunload', sendBeacon)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('beforeunload', sendBeacon)
    }
  }, [])
}
