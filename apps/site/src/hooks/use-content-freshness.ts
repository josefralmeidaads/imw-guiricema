import { useCallback, useEffect, useRef, useState } from 'react'

import { apiClient } from '../lib/api-client'
import type { ContentFreshnessResponse } from '../types/api'

export interface UseContentFreshnessResult {
  hasNewContent: boolean
}

const POLL_INTERVAL_MS = 30_000

/**
 * Compara a marca d'água anterior com a recém-buscada. `null` no valor
 * guardado ainda não é uma referência válida para comparar — só conta como
 * "mais recente" se o valor novo já tiver chegado com data.
 */
function isNewer(previous: string | null, incoming: string | null): boolean {
  if (incoming === null) return false
  if (previous === null) return true
  return new Date(incoming).getTime() > new Date(previous).getTime()
}

/**
 * Polling silencioso de `/content/freshness` para acusar que existe
 * conteúdo novo publicado desde que a página carregou — sem exigir F5.
 * Estado local a este hook (não é domínio compartilhado entre módulos
 * distantes), por isso `useState`/`useRef` puro, sem Zustand/Redux (ver
 * CLAUDE.md raiz "Gerenciamento de estado").
 */
export function useContentFreshness(): UseContentFreshnessResult {
  const [hasNewContent, setHasNewContent] = useState(false)
  const latestKnownRef = useRef<string | null>(null)
  const detectedRef = useRef(false)

  const fetchFreshness = useCallback(async () => {
    try {
      const { data } =
        await apiClient.get<ContentFreshnessResponse>('/content/freshness')
      return data.latestUpdatedAt
    } catch {
      // Falha de rede em qualquer tick é ignorada silenciosamente — o
      // próximo tick de 30s tenta de novo, sem estado de erro aqui.
      return undefined
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    void fetchFreshness().then((value) => {
      if (cancelled || value === undefined || detectedRef.current) return
      latestKnownRef.current = value
    })

    const intervalId = setInterval(() => {
      void fetchFreshness().then((value) => {
        if (cancelled || value === undefined || detectedRef.current) return

        if (isNewer(latestKnownRef.current, value)) {
          detectedRef.current = true
          setHasNewContent(true)
          return
        }

        latestKnownRef.current = value
      })
    }, POLL_INTERVAL_MS)

    return () => {
      cancelled = true
      clearInterval(intervalId)
    }
  }, [fetchFreshness])

  return { hasNewContent }
}
