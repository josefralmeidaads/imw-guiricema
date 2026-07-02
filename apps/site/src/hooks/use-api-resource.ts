import { useCallback, useEffect, useState, type DependencyList } from 'react'

export type ApiResourceStatus = 'loading' | 'error' | 'empty' | 'success'

export interface UseApiResourceResult<T> {
  status: ApiResourceStatus
  data: T[]
  refetch: () => void
}

/**
 * Hook mínimo para leitura pública assíncrona (sem cache, sem estado de
 * domínio compartilhado — por isso não usa Zustand/Redux, ver CLAUDE.md
 * raiz "Gerenciamento de estado"). Cobre os 4 estados obrigatórios:
 * loading / error / empty / success.
 */
export function useApiResource<T>(
  fetcher: () => Promise<T[]>,
  deps: DependencyList = [],
): UseApiResourceResult<T> {
  const [status, setStatus] = useState<ApiResourceStatus>('loading')
  const [data, setData] = useState<T[]>([])
  const [tick, setTick] = useState(0)

  const load = useCallback(() => {
    let cancelled = false
    setStatus('loading')

    fetcher()
      .then((result) => {
        if (cancelled) return
        setData(result)
        setStatus(result.length === 0 ? 'empty' : 'success')
      })
      .catch(() => {
        if (cancelled) return
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    const cancel = load()
    return cancel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, tick])

  const refetch = useCallback(() => setTick((n) => n + 1), [])

  return { status, data, refetch }
}
